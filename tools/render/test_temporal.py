import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

try:
    from PIL import Image
except ImportError:
    Image = None
else:
    import check_temporal


@unittest.skipIf(Image is None, 'Pillow is an optional offline rendering dependency')
class TemporalTests(unittest.TestCase):
    def test_stable_sequence_writes_metrics_contact_and_preview(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(check_temporal.subprocess, 'run') as run:
            path = Path(directory)
            for i in range(23, 31):
                Image.new('RGB', (1280, 800), (70, 80, 90)).save(path/f'frame_{i:04d}.png')
            with contextlib.redirect_stdout(io.StringIO()) as out:
                check_temporal.check(path, path)
            self.assertIn('"max_static_mean_abs_8bit": 0.0', out.getvalue())
            self.assertTrue((path/'blender_temporal_contact.png').is_file())
            run.assert_called_once()

    def test_empty_directory_fails_before_preview(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(check_temporal.subprocess, 'run') as run:
            with self.assertRaises(FileNotFoundError):
                check_temporal.check(Path(directory), Path(directory))
            run.assert_not_called()

    def test_temporal_flicker_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(check_temporal.subprocess, 'run') as run:
            path = Path(directory)
            for i in range(23, 31):
                Image.new('RGB', (1280, 800), (60, 60, 60) if i % 2 else (80, 80, 80)).save(path/f'frame_{i:04d}.png')
            with self.assertRaisesRegex(AssertionError, 'temporal noise'):
                check_temporal.check(path, path)
            run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
