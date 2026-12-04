"""Sequential, restartable CPU render/encode queue. Logs and frames stay outside git."""

import argparse
import datetime
import json
import subprocess
import sys
import time
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blender', required=True, type=Path)
    parser.add_argument('--root', required=True, type=Path)
    parser.add_argument('--assets', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    if not args.blender.is_file() or any(not p.is_dir() for p in [args.root, args.assets, args.output]):
        parser.error('Executable and all parent directories must already exist')
    scripts = Path(__file__).resolve().parent
    started = time.monotonic()
    status = {'started_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'types': {}}
    for kind in ['garage', 'sliding', 'swing']:
        directory = args.root/kind
        directory.mkdir(exist_ok=True)
        status['types'][kind] = 'rendering'
        print('QUEUE', kind, 'rendering', flush=True)
        (args.root/'queue_status.json').write_text(json.dumps(status, indent=2)+'\n')
        with (args.root/f'{kind}_render.log').open('a') as log:
            subprocess.run([str(args.blender), '--background', '--factory-startup', '--python-exit-code', '1',
                            '--python', str(scripts/'render_loop.py'), '--', '--type', kind, '--directory', str(directory),
                            '--hdri', str(args.assets/'kloppenheim_06_puresky_4k.hdr'), '--surfaces', str(args.assets)],
                           stdout=log, stderr=subprocess.STDOUT, check=True)
        status['types'][kind] = 'encoding'
        print('QUEUE', kind, 'encoding', flush=True)
        with (args.root/f'{kind}_encode.log').open('a') as log:
            subprocess.run([sys.executable, str(scripts/'encode_loop.py'), '--directory', str(directory),
                            '--output', str(args.output), '--name', f'blender_{kind}'],
                           stdout=log, stderr=subprocess.STDOUT, check=True)
        status['types'][kind] = 'complete'
        status['elapsed_seconds'] = round(time.monotonic()-started, 3)
        (args.root/'queue_status.json').write_text(json.dumps(status, indent=2)+'\n')
        print('QUEUE', kind, 'complete', status['elapsed_seconds'], flush=True)
    print('QUEUE_COMPLETE', json.dumps(status), flush=True)


if __name__ == '__main__':
    main()
