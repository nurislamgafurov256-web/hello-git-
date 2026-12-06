import contextlib
import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import URLError

import fetch_hdri


class FetchHdriTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.data = b'fixture HDRI content'
        self.digest = hashlib.md5(self.data).hexdigest()
        self.entry = {'url': 'https://fixture.invalid/sky.hdr', 'md5': self.digest, 'size': len(self.data)}
        self.target = self.directory / f'{fetch_hdri.ASSET}_4k.hdr'

    def run_fetch(self, directory=None):
        def response(url):
            if '/info/' in url:
                return b'{"name":"fixture sky"}'
            if '/files/' in url:
                return json.dumps({'hdri': {'4k': {'hdr': self.entry}}}).encode()
            self.assertEqual(url, self.entry['url'])
            return self.data

        with patch('sys.argv', ['fetch_hdri.py', str(directory or self.directory)]), \
                patch.object(fetch_hdri, 'MD5', self.digest), \
                patch.object(fetch_hdri, 'fetch', side_effect=response) as request, \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            fetch_hdri.main()
        return request

    def test_download_and_metadata(self):
        request = self.run_fetch()
        self.assertEqual(self.target.read_bytes(), self.data)
        self.assertEqual(request.call_count, 3)
        self.assertEqual(json.loads((self.directory / f'{fetch_hdri.ASSET}_info.json').read_text())['name'], 'fixture sky')

    def test_valid_cache_avoids_large_download(self):
        self.target.write_bytes(self.data)
        self.assertEqual(self.run_fetch().call_count, 2)

    def test_corrupt_cache_fails_without_overwrite(self):
        self.target.write_bytes(b'corrupt')
        with self.assertRaises(SystemExit) as error:
            self.run_fetch()
        self.assertEqual(error.exception.code, 2)
        self.assertEqual(self.target.read_bytes(), b'corrupt')

    def test_changed_upstream_pin_fails_without_file(self):
        self.entry['md5'] = 'changed'
        with self.assertRaises(SystemExit):
            self.run_fetch()
        self.assertFalse(self.target.exists())

    def test_wrong_length_fails_without_file(self):
        self.entry['size'] += 1
        with self.assertRaises(SystemExit):
            self.run_fetch()
        self.assertFalse(self.target.exists())

    def test_missing_directory_fails(self):
        with self.assertRaises(SystemExit):
            self.run_fetch(self.directory / 'missing')
        self.assertFalse((self.directory / 'missing').exists())

    def test_empty_arguments(self):
        with patch('sys.argv', ['fetch_hdri.py']), contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            fetch_hdri.main()

    def test_network_error_is_not_silently_ignored(self):
        with patch('sys.argv', ['fetch_hdri.py', str(self.directory)]), \
                patch.object(fetch_hdri, 'fetch', side_effect=URLError('offline')), self.assertRaises(URLError):
            fetch_hdri.main()
        self.assertFalse(self.target.exists())


if __name__ == '__main__':
    unittest.main()
