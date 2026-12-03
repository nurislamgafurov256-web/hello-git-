"""Check eight consecutive garage frames before the full queue (Pillow required)."""

import argparse
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageStat


def check(directory, output):
    frames = [Image.open(directory/f'frame_{i:04d}.png').convert('RGB') for i in range(23, 31)]
    assert all(im.size == (1280, 800) for im in frames)
    regions = [(16, 120, 110, 550), (1130, 120, 1260, 530)]
    means, percentiles = [], []
    for a, b in zip(frames, frames[1:]):
        for region in regions:
            diff = ImageChops.difference(a.crop(region).convert('L'), b.crop(region).convert('L'))
            means.append(ImageStat.Stat(diff).mean[0])
            histogram = diff.histogram()
            total, threshold = 0, diff.width*diff.height*.95
            for level, count in enumerate(histogram):
                total += count
                if total >= threshold:
                    percentiles.append(level)
                    break
    result = {'frames': list(range(23, 31)), 'fps': 24, 'duration_seconds': 8/24,
              'static_regions': regions, 'max_static_mean_abs_8bit': round(max(means), 4),
              'max_static_p95_abs_8bit': max(percentiles)}
    (output/'blender_temporal_test.json').write_text(json.dumps(result, indent=2)+'\n')
    assert max(means) <= 1.5 and max(percentiles) <= 6, 'Static-region temporal noise exceeds tolerance'
    sheet = Image.new('RGB', (1280, 440), '#20242a')
    draw = ImageDraw.Draw(sheet)
    for i, im in enumerate(frames):
        x, y = (i % 4)*320, (i//4)*220
        sheet.paste(im.resize((320, 200), Image.Resampling.LANCZOS), (x, y))
        draw.text((x+8, y+203), f'pose {23+i}', fill='white')
    sheet.save(output/'blender_temporal_contact.png')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', '24', '-start_number', '23',
                    '-i', str(directory/'frame_%04d.png'), '-frames:v', '8', '-an', '-c:v', 'libx264',
                    '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '2', '-movflags', '+faststart',
                    str(output/'blender_temporal_test.mp4')], check=True)
    print('TEMPORAL_CHECK '+json.dumps(result))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    check(args.directory, args.output)


if __name__ == '__main__':
    main()
