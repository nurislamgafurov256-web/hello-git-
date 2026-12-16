"""Build the silent production-page loop from the owner's restored factory clips."""
import argparse
from pathlib import Path
import subprocess


def run(args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'warning', '-y', *args], check=True)


def build(clips, work, output):
    work.mkdir(parents=True, exist_ok=True)
    output.mkdir(parents=True, exist_ok=True)
    order = [0, 1, 2, 3, 4, 7, 8, 9, 10]
    for index, clip in enumerate(order):
        vf = ("eq=contrast=1.025:brightness=0.018:saturation=0.94:gamma=1.025,"
              "colorbalance=rh=0.012:bh=-0.009,scale=2560:1440:flags=lanczos,"
              "zoompan=z='1+0.025*(1-cos(PI*on/134))/2':"
              "x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1280x720:fps=30,"
              "setsar=1,format=yuv420p")
        run(['-threads', '2', '-ss', '0.3', '-i', str(clips / f'clip_{clip:02d}.mkv'),
             '-an', '-filter_threads', '1', '-vf', vf, '-frames:v', '135',
             '-c:v', 'ffv1', '-threads', '2', str(work / f'shot_{index}.mkv')])
    inputs = []
    for index in range(len(order)):
        inputs += ['-i', str(work / f'shot_{index}.mkv')]
    filters = []
    previous = '0:v'
    for index in range(1, len(order)):
        label = f'join{index}'
        filters.append(f'[{previous}][{index}:v]xfade=transition=fade:duration=0.5:offset={index*4}[{label}]')
        previous = label
    # Linear master: 36.5 s. Rotate it by 0.5 s, blending the tail into the head.
    filters += [f'[{previous}]split=3[body0][tail0][head0]',
                '[body0]trim=start=0.5:end=36,setpts=PTS-STARTPTS[body]',
                '[tail0]trim=start=36:end=36.5,setpts=PTS-STARTPTS[tail]',
                '[head0]trim=start=0:end=0.5,setpts=PTS-STARTPTS[head]',
                '[tail][head]blend=all_expr=A*(1-T/0.5)+B*(T/0.5)[seam]',
                '[body][seam]concat=n=2:v=1:a=0,format=yuv420p[loop]']
    master = work / 'production_master.mkv'
    run([*inputs, '-filter_complex_threads', '1', '-filter_complex', ';'.join(filters),
         '-map', '[loop]', '-an', '-frames:v', '1080', '-c:v', 'ffv1', '-threads', '2', str(master)])
    run(['-i', str(master), '-an', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow',
         '-crf', '24', '-maxrate', '1600k', '-bufsize', '3200k', '-pix_fmt', 'yuv420p',
         '-threads', '4', '-movflags', '+faststart', str(output / 'production_loop.mp4')])
    run(['-i', str(master), '-an', '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '1200k',
         '-maxrate', '1600k', '-bufsize', '3200k',
         '-row-mt', '1', '-cpu-used', '3', '-threads', '4', '-pix_fmt', 'yuv420p',
         str(output / 'production_loop.webm')])
    run(['-ss', '8', '-i', str(master), '-frames:v', '1', '-q:v', '3',
         str(output / 'production_poster.jpg')])
    print('Production loop: 36 s / 1280x720 / 30 fps / 0.5 s dissolves / silent.')
    for path in sorted(output.glob('production_*')):
        print(f'{path.name}: {path.stat().st_size:,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--clips', type=Path, required=True)
    parser.add_argument('--work', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[2] / 'static/video')
    args = parser.parse_args()
    build(args.clips, args.work, args.output)
