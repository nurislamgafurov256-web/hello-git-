"""Cache pinned CC0 Poly Haven surface maps outside the repository."""

import argparse
import hashlib
import json
from pathlib import Path

from fetch_hdri import fetch


PINS = {
    'plastered_wall_04': {'diff': '895416a6d0f0b41c8a53a3436bed5a05',
                          'rough': 'f471836a79416eecb11b9863e7f79160',
                          'disp': 'dc7ad321cad1a5db2c9e03f763921525'},
    'concrete_floor_worn_001': {'diff': '6a3645f19f2ac4b7f60f43419c5d09ec',
                               'rough': '169cac76d6499d7d70d1dbb237fcc976',
                               'disp': '6e46161e741bf9a18e8f96d1def46f03'},
    'wood_table_001': {'diff': 'a36483628b915dabf82961ab2a62a85c',
                       'rough': 'a291ec6bc35b9827175cdd1592c62e03',
                       'disp': '1535c704973db0eec7edade7f08de64c'},
}
KEYS = {'diff': 'Diffuse', 'rough': 'Rough', 'disp': 'Displacement'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    args = parser.parse_args()
    if not args.directory.is_dir():
        parser.error('Create the destination outside the repository first')
    for asset, pins in PINS.items():
        metadata = fetch(f'https://api.polyhaven.com/files/{asset}')
        info = fetch(f'https://api.polyhaven.com/info/{asset}')
        files = json.loads(metadata)
        payloads = {}
        for suffix, expected in pins.items():
            entry = files[KEYS[suffix]]['2k']['jpg']
            if entry['md5'] != expected:
                parser.error(f'Upstream pin changed for {asset}/{suffix}')
            target = args.directory / f'{asset}_{suffix}_2k.jpg'
            data = target.read_bytes() if target.exists() else fetch(entry['url'])
            if hashlib.md5(data).hexdigest() != expected or len(data) != entry['size']:
                parser.error(f'Corrupt surface map: {target}')
            payloads[target] = data
        for target, data in payloads.items():
            target.write_bytes(data)
        (args.directory / f'{asset}_files.json').write_bytes(metadata)
        (args.directory / f'{asset}_info.json').write_bytes(info)
        print(f'CC0 surface verified: {asset}; diffuse/roughness/height, 2K JPG')


if __name__ == '__main__':
    main()
