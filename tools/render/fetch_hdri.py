"""Fetch the pinned CC0 lighting asset; keep large assets outside git."""

import argparse
import hashlib
import json
import urllib.request
from pathlib import Path


ASSET = 'kloppenheim_06_puresky'
MD5 = '63e9826c43b973f8b6ecb07cb6a89227'


def fetch(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'TatTech-render-approval/1.0'})
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    args = parser.parse_args()
    if not args.directory.is_dir():
        parser.error('Create the destination directory outside the repository first')
    info = fetch(f'https://api.polyhaven.com/info/{ASSET}')
    files = fetch(f'https://api.polyhaven.com/files/{ASSET}')
    entry = json.loads(files)['hdri']['4k']['hdr']
    if entry['md5'] != MD5:
        parser.error('Upstream HDRI changed; review the licence and hash before updating the pin')
    target = args.directory / f'{ASSET}_4k.hdr'
    data = target.read_bytes() if target.exists() else fetch(entry['url'])
    if hashlib.md5(data).hexdigest() != MD5 or len(data) != entry['size']:
        parser.error('HDRI checksum/length mismatch; no cache file was written')
    target.write_bytes(data)
    (args.directory / f'{ASSET}_info.json').write_bytes(info)
    (args.directory / f'{ASSET}_files.json').write_bytes(files)
    print(f'CC0 HDRI verified: {target} ({len(data)} bytes; MD5 {MD5})')


if __name__ == '__main__':
    main()
