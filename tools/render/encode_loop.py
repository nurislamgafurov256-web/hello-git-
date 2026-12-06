"""Encode a seamless 144-frame loop from 55 rendered poses; no site changes."""

import argparse
import json
import subprocess
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    Image = None

from loop_timeline import FPS, OPEN_STEPS, valid_png


def run(arguments):
    subprocess.run(arguments, check=True)


def probe(path):
    return json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', str(path)]))


def encode(directory, output, name):
    if not directory.is_dir() or not output.is_dir():
        raise ValueError('Frame and output directories must exist')
    if not name or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789_-' for c in name):
        raise ValueError('name must be nonempty lowercase ASCII letters/digits/_/-')
    for i in range(OPEN_STEPS+1):
        if not valid_png(directory/f'frame_{i:04d}.png', 1280, 800):
            raise ValueError(f'Missing or corrupt frame {i}')
    if Image is None:
        raise RuntimeError('Pillow >=9.1 is required for posters; use the render environment, not the app environment')
    base = ['ffmpeg', '-hide_banner', '-loglevel', 'warning', '-y', '-threads', '4', '-framerate', str(FPS),
            '-start_number', '0', '-i', str(directory/'frame_%04d.png')]
    # Opening poses 1..54; a reversed copy excludes the duplicated open pose.
    graph = ('[0:v]split=4[c][o][h][r];'
             '[c]trim=start_frame=0:end_frame=1,setpts=PTS-STARTPTS,loop=loop=11:size=1:start=0[c0];'
             '[o]trim=start_frame=1:end_frame=55,setpts=PTS-STARTPTS[o0];'
             '[h]trim=start_frame=54:end_frame=55,setpts=PTS-STARTPTS,loop=loop=23:size=1:start=0[h0];'
             '[r]trim=start_frame=0:end_frame=54,reverse,setpts=PTS-STARTPTS[r0];'
             '[c0][o0][h0][r0]concat=n=4:v=1:a=0,settb=1/24,setpts=N,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[loop]')
    master = output/f'{name}_loop.mp4'
    passlog = output/f'{name}_h264_pass'
    common = base + ['-filter_complex_threads', '1', '-filter_complex', graph, '-map', '[loop]', '-an',
                     '-r', '24', '-frames:v', '144', '-c:v', 'libx264', '-preset', 'slow', '-b:v', '2500k',
                     '-pix_fmt', 'yuv420p', '-threads', '4', '-passlogfile', str(passlog)]
    run(common + ['-pass', '1', '-f', 'null', '/dev/null'])
    temporary = master.with_suffix('.part.mp4')
    run(common + ['-pass', '2', '-movflags', '+faststart', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                  '-colorspace', 'bt709', str(temporary)])
    temporary.replace(master)
    webm = output/f'{name}_loop.webm'
    temporary = webm.with_suffix('.part.webm')
    run(base + ['-filter_complex_threads', '1', '-filter_complex', graph, '-map', '[loop]', '-an',
                '-r', '24', '-frames:v', '144', '-c:v', 'libvpx-vp9', '-crf', '32', '-b:v', '0', '-deadline', 'good',
                '-cpu-used', '2', '-row-mt', '1', '-threads', '4', '-pix_fmt', 'yuv420p',
                '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', str(temporary)])
    temporary.replace(webm)
    mobile = output/f'{name}_loop_720.mp4'
    run(['ffmpeg', '-hide_banner', '-loglevel', 'warning', '-y', '-i', str(master), '-an',
         '-vf', 'scale=720:450:flags=lanczos', '-c:v', 'libx264', '-crf', '25', '-preset', 'slow',
         '-threads', '4', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(mobile)])
    mobile_webm = output/f'{name}_loop_720.webm'
    run(['ffmpeg', '-hide_banner', '-loglevel', 'warning', '-y', '-i', str(webm), '-an',
         '-vf', 'scale=720:450:flags=lanczos', '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0',
         '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1', '-threads', '4', str(mobile_webm)])
    poster = output/f'{name}_poster.jpg'
    first = Image.open(directory/'frame_0000.png').convert('RGB')
    first.save(poster, quality=92, optimize=True)
    first.resize((720, 450), Image.Resampling.LANCZOS).save(output/f'{name}_poster_720.jpg', quality=88, optimize=True)
    for index, label in [(0, 'closed'), (38, 'half'), (80, 'open')]:
        shot = output/f'{name}_{label}.png'
        run(['ffmpeg', '-hide_banner', '-loglevel', 'warning', '-y', '-i', str(master),
             '-vf', f'select=eq(n\\,{index})', '-frames:v', '1', '-threads', '2', str(shot)])
        Image.open(shot).convert('RGB').save(output/f'{name}_{label}.jpg', quality=92, optimize=True)
    sizes = {}
    for path in [master, webm, mobile, mobile_webm]:
        info = probe(path)
        assert len(info['streams']) == 1 and info['streams'][0]['codec_type'] == 'video'
        stream = info['streams'][0]
        assert stream['r_frame_rate'] == '24/1' and stream['pix_fmt'] == 'yuv420p'
        assert int(stream['nb_read_frames']) == 144
        assert (stream['width'], stream['height']) == ((720, 450) if '_720.' in path.name else (1280, 800))
        assert abs(float(info['format']['duration'])-6) < .02
        if path.suffix == '.mp4':
            data = path.read_bytes()
            assert data.index(b'moov') < data.index(b'mdat'), 'MP4 is not faststart'
        run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path), '-f', 'null', '-'])
        sizes[path.name] = path.stat().st_size
    sizes[poster.name] = poster.stat().st_size
    records = [json.loads(p.read_text()) for p in directory.glob('frame_*.json')]
    report = {'type': name, 'fps': FPS, 'loop_frames': 144, 'unique_rendered_poses': 55,
              'render_seconds': round(sum(r['seconds'] for r in records), 3), 'sizes_bytes': sizes}
    (output/f'{name}_video.json').write_text(json.dumps(report, indent=2)+'\n')
    print('VIDEO_RESULT '+json.dumps(report), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--name', required=True)
    args = parser.parse_args()
    encode(args.directory.resolve(), args.output.resolve(), args.name)


if __name__ == '__main__':
    main()
