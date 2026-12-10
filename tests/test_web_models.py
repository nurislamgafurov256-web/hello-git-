import gzip
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'static/models'


def building():
    data = (ROOT / 'garage_building.glb').read_bytes()
    assert struct.unpack_from('<4sII', data) == (b'glTF', 2, len(data))
    length, chunk = struct.unpack_from('<I4s', data, 12)
    assert chunk == b'JSON'
    return data, json.loads(data[20:20 + length])


def test_fixed_architecture_and_native_pbr_budget():
    data, doc = building()
    assert not doc.get('animations')
    assert not any(node.get('name', '').startswith('Moving_') for node in doc['nodes'])
    metadata = json.loads((ROOT / 'garage_building.json').read_text())
    assert metadata['fixed_building'] is True
    assert metadata['opening_maximum'] == [6.24, 3.66]
    assert metadata['ceiling_height'] >= 3.9
    assert metadata['blender'].startswith('4.2.')
    images = {image['uri'] for image in doc['images']}
    assert all('/' not in image and '..' not in image for image in images)
    images |= {'oak_color.jpg', 'powder_normal.jpg', 'wood_table_001_normal.jpg',
               'powder_roughness.jpg', 'wood_table_001_roughness.jpg'}
    total = len(gzip.compress(data, compresslevel=5, mtime=0))
    total += sum(len(gzip.compress((ROOT / image).read_bytes(), compresslevel=5, mtime=0)) for image in images)
    lighting = metadata['lighting']
    assert lighting['engine'] == 'Cycles' and lighting['uv_channel'] == 1
    for path in lighting['lightmaps']:
        assert '/' not in path and '..' not in path
        total += len(gzip.compress((ROOT / path).read_bytes(), compresslevel=5, mtime=0))
    assert total <= 3_500_000, total
    assert any('TEXCOORD_1' in primitive['attributes'] for mesh in doc['meshes'] for primitive in mesh['primitives'])
    for mesh in doc['meshes']:
        for primitive in mesh['primitives']:
            if 'TEXCOORD_1' in primitive['attributes']:
                uv = doc['accessors'][primitive['attributes']['TEXCOORD_1']]
                assert uv['componentType'] == 5123 and uv['normalized']
    assert any(mat['name'] == 'FacadePlaster' and 'normalTexture' in mat for mat in doc['materials'])
    assert all(mat.get('name') != 'BakedStaticSet' for mat in doc['materials'])


def test_inhabited_architectural_set_has_real_depth():
    _, doc = building()
    names = {node.get('name', '') for node in doc['nodes']}
    for family in ('FacadePlaster', 'Interior mineral render', 'Garage concrete',
                   'Standing seam charcoal', 'Thermowood', 'Warm opal luminaire', 'Meadow lawn'):
        assert f'Building_{family}' in names
    positions = [accessor for accessor in doc['accessors'] if accessor.get('type') == 'VEC3' and 'min' in accessor]
    assert min(a['min'][2] for a in positions) <= -7.5
    assert max(a['max'][1] for a in positions) >= 6
