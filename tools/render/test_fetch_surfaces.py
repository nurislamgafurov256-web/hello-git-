import contextlib
import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import URLError

import fetch_surfaces


class SurfaceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.data = b'fixture surface'
        self.digest = hashlib.md5(self.data).hexdigest()
        self.pins = {'fixture': dict.fromkeys(['diff', 'rough', 'disp'], self.digest)}
        self.entries = {key: {'2k': {'jpg': {'md5': self.digest, 'size': len(self.data),
                                           'url': f'https://fixture.invalid/{suffix}.jpg'}}}
                        for suffix, key in fetch_surfaces.KEYS.items()}

    def run_fetch(self):
        def response(url):
            if '/files/' in url:
                return json.dumps(self.entries).encode()
            if '/info/' in url:
                return b'{"name":"fixture"}'
            return self.data

        with patch('sys.argv', ['fetch_surfaces.py', str(self.directory)]), \
                patch.object(fetch_surfaces, 'PINS', self.pins), \
                patch.object(fetch_surfaces, 'fetch', side_effect=response) as request, \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            fetch_surfaces.main()
        return request

    def test_three_maps_and_metadata(self):
        self.assertEqual(self.run_fetch().call_count, 5)
        for suffix in self.pins['fixture']:
            self.assertEqual((self.directory / f'fixture_{suffix}_2k.jpg').read_bytes(), self.data)
        self.assertTrue((self.directory / 'fixture_info.json').is_file())

    def test_cached_maps_are_verified(self):
        for suffix in self.pins['fixture']:
            (self.directory / f'fixture_{suffix}_2k.jpg').write_bytes(self.data)
        self.assertEqual(self.run_fetch().call_count, 2)

    def test_changed_pin_fails_before_any_write(self):
        self.entries['Rough']['2k']['jpg']['md5'] = 'changed'
        with self.assertRaises(SystemExit):
            self.run_fetch()
        self.assertEqual(list(self.directory.iterdir()), [])

    def test_corrupt_cache_is_not_overwritten(self):
        target = self.directory / 'fixture_rough_2k.jpg'
        target.write_bytes(b'corrupt')
        with self.assertRaises(SystemExit):
            self.run_fetch()
        self.assertEqual(target.read_bytes(), b'corrupt')
        self.assertEqual(list(self.directory.iterdir()), [target])

    def test_empty_arguments(self):
        with patch('sys.argv', ['fetch_surfaces.py']), contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            fetch_surfaces.main()

    def test_network_error_is_not_silently_ignored(self):
        with patch('sys.argv', ['fetch_surfaces.py', str(self.directory)]), \
                patch.object(fetch_surfaces, 'fetch', side_effect=URLError('offline')), self.assertRaises(URLError):
            fetch_surfaces.main()
        self.assertEqual(list(self.directory.iterdir()), [])


if __name__ == '__main__':
    unittest.main()
