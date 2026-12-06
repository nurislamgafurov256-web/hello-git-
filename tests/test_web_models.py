import gzip
import json
import struct
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1] / 'static/models'


@pytest.mark.parametrize('kind,count', [('sliding', 1), ('garage', 4), ('swing', 2)])
def test_native_models_and_budget(kind, count):
    data = (ROOT / f'{kind}.glb').read_bytes()
    assert struct.unpack_from('<4sII', data) == (b'glTF', 2, len(data))
    length, chunk = struct.unpack_from('<I4s', data, 12)
    assert chunk == b'JSON'
    doc = json.loads(data[20:20+length])
    assert sum(node.get('name', '').startswith('Moving_') for node in doc['nodes']) == count
    assert len(doc['animations']) == count
    images = {image['uri'] for image in doc['images']}
    assert all('/' not in image and '..' not in image for image in images)
    total = len(gzip.compress(data, compresslevel=5, mtime=0))
    total += sum(len(gzip.compress((ROOT / image).read_bytes(), compresslevel=5, mtime=0)) for image in images)
    assert total <= (2_700_000 if kind == 'sliding' else 3_000_000), total
    for material in doc['materials']:
        assert material.get('name') != 'BakedStaticSet'
    if kind == 'garage':
        contact = next(mat for mat in doc['materials'] if mat['name'] == 'ContactOcclusion')
        assert contact['alphaMode'] == 'BLEND'
