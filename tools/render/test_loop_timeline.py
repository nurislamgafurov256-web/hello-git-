import math
import struct
import tempfile
import unittest
import zlib
from pathlib import Path
from unittest.mock import patch

import encode_loop
from loop_timeline import loop_indices, motor_ease, sectional_panels, sectional_pose, valid_png


def png(width=1280, height=800):
    def chunk(kind, payload):
        return struct.pack('>I', len(payload)) + kind + payload + struct.pack('>I', zlib.crc32(kind+payload) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(b'\x00' * (height*(1+width*3)))) + chunk(b'IEND', b''))


class TimelineTests(unittest.TestCase):
    def test_six_second_loop_has_no_pose_jump_or_audio_dependency(self):
        indices = loop_indices()
        self.assertEqual(len(indices), 144)
        self.assertEqual(indices[0], indices[-1])
        self.assertEqual(set(indices), set(range(55)))
        self.assertTrue(all(abs(a-b) <= 1 for a, b in zip(indices, indices[1:])))
        self.assertEqual(indices[12:66], list(range(1, 55)))
        self.assertEqual(indices[90:], list(range(53, -1, -1)))

    def test_motor_has_constant_cruise_and_smooth_endpoints(self):
        self.assertEqual(motor_ease(0), 0)
        self.assertEqual(motor_ease(1), 1)
        values = [motor_ease(i/1000) for i in range(1001)]
        self.assertEqual(values, sorted(values))
        self.assertLess(values[1], .00001)
        self.assertAlmostEqual(motor_ease(.4)-motor_ease(.3), motor_ease(.7)-motor_ease(.6))
        for p in [.1, .3, .6]:
            self.assertAlmostEqual(motor_ease(p), 1-motor_ease(1-p))

    def test_invalid_progress_rejected(self):
        for p in [-1, 1.01, float('nan')]:
            with self.assertRaises(ValueError):
                motor_ease(p)

    def test_track_is_continuous(self):
        for distance in [2.3, 2.3+.3*math.pi/2]:
            a, b = sectional_pose(distance-1e-8), sectional_pose(distance+1e-8)
            for x, y in zip(a, b):
                self.assertAlmostEqual(x, y, places=6)

    def test_all_linked_panel_poses_clear_lintel_and_ceiling(self):
        for index in range(551):
            panels = sectional_panels(motor_ease(index/550))
            for i, (y, z, angle) in enumerate(panels):
                for end in [-.275, .275]:
                    py, pz = y-math.sin(angle)*end, z+math.cos(angle)*end
                    self.assertLess(pz+.04, 2.90)
                    self.assertTrue(pz < 2.31 or py-.04 > .40)
                if i:
                    prev_y, prev_z, prev_angle = panels[i-1]
                    self.assertAlmostEqual(prev_y-math.sin(prev_angle)*.275, y+math.sin(angle)*.275)
                    self.assertAlmostEqual(prev_z+math.cos(prev_angle)*.275, z-math.cos(angle)*.275)
        for y, z, angle in sectional_panels(0):
            self.assertAlmostEqual(y, .57)
            self.assertAlmostEqual(angle, 0)
        for y, z, angle in sectional_panels(1):
            self.assertAlmostEqual(z, 2.60)
            self.assertAlmostEqual(angle, -math.pi/2)

    def test_valid_png_and_resume_corruption_detection(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'frame.png'
            self.assertFalse(valid_png(path, 1280, 800))
            path.write_bytes(b'')
            self.assertFalse(valid_png(path, 1280, 800))
            data = png()
            path.write_bytes(data)
            self.assertTrue(valid_png(path, 1280, 800))
            self.assertFalse(valid_png(path, 720, 450))
            for bad in [data[:-9], data[:50]+b'BAD'+data[53:], data+b'junk']:
                path.write_bytes(bad)
                self.assertFalse(valid_png(path, 1280, 800))

    def test_encoder_rejects_missing_frames_before_ffmpeg(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(encode_loop, 'run') as run:
            path = Path(directory)
            with self.assertRaisesRegex(ValueError, 'Missing or corrupt frame 0'):
                encode_loop.encode(path, path, 'sliding')
            with self.assertRaises(ValueError):
                encode_loop.encode(path, path, '')
            with self.assertRaises(ValueError):
                encode_loop.encode(path/'absent', path, 'sliding')
            run.assert_not_called()

    def test_ffmpeg_failure_is_not_swallowed(self):
        import subprocess
        with patch.object(encode_loop.subprocess, 'run', side_effect=subprocess.CalledProcessError(1, 'ffmpeg')):
            with self.assertRaises(subprocess.CalledProcessError):
                encode_loop.run(['ffmpeg'])

    def test_missing_optional_pillow_fails_before_ffmpeg(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(encode_loop, 'Image', None), \
                patch.object(encode_loop, 'valid_png', return_value=True), patch.object(encode_loop, 'run') as run:
            with self.assertRaisesRegex(RuntimeError, 'Pillow'):
                encode_loop.encode(Path(directory), Path(directory), 'sliding')
            run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
