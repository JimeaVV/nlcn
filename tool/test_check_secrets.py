"""Tests for tool/check_secrets.py: python -m unittest tool/test_check_secrets.py

The fake key is put together at run time, so this file does not hold
anything check_secrets.py would flag in the repository.
"""
import io
import os
import sys
import tempfile
import unittest
import zipfile
from contextlib import redirect_stdout

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_secrets  # noqa: E402

FAKE = ('AIza' + 'Sy' + 'x' * 33).encode()
CLAUDE = ('sk-' + 'ant-' + 'api03-' + 'y' * 90).encode()


class CheckSecretsTest(unittest.TestCase):
    def test_finds_a_key_and_never_prints_it(self):
        hits = check_secrets.scan('lib/x.dart', b"const k = '" + FAKE + b"';")
        self.assertEqual(len(hits), 1)
        self.assertIn('lib/x.dart', hits[0])
        self.assertNotIn(FAKE.decode(), hits[0])
        self.assertIn('39 characters', hits[0])

    def test_finds_a_claude_key_and_never_prints_it(self):
        hits = check_secrets.scan('lib/x.dart', b"k = '" + CLAUDE + b"'")
        self.assertEqual(len(hits), 1)
        self.assertIn('Claude', hits[0])
        self.assertIn('sk-ant-...', hits[0])
        self.assertNotIn(CLAUDE.decode(), hits[0])
        self.assertIn(f'{len(CLAUDE)} characters', hits[0])
        # The app's own prefix check and short test strings are not keys.
        self.assertEqual(check_secrets.scan('t', b"'sk-ant-'"), [])
        self.assertEqual(check_secrets.scan('t', CLAUDE[:30]), [])

    def test_ignores_short_and_test_keys(self):
        self.assertEqual(check_secrets.scan('t', b"apiKey: 'test-key'"), [])
        self.assertEqual(check_secrets.scan('t', FAKE[:30]), [])

    def test_finds_a_key_inside_an_apk(self):
        with tempfile.TemporaryDirectory() as tmp:
            bad = os.path.join(tmp, 'bad.apk')
            good = os.path.join(tmp, 'good.apk')
            with zipfile.ZipFile(bad, 'w') as apk:
                apk.writestr('lib/arm64-v8a/libapp.so', b'\0\1' + FAKE + b'\0')
                apk.writestr('AndroidManifest.xml', b'<manifest/>')
            with zipfile.ZipFile(good, 'w') as apk:
                apk.writestr('lib/arm64-v8a/libapp.so', b'\0\1no key here\0')

            out = io.StringIO()
            with redirect_stdout(out):
                self.assertEqual(check_secrets.main(['x', 'apk', bad, good]), 1)
            self.assertIn('bad.apk!lib/arm64-v8a/libapp.so', out.getvalue())
            self.assertNotIn('good.apk', out.getvalue())
            self.assertNotIn(FAKE.decode(), out.getvalue())

            with redirect_stdout(io.StringIO()):
                self.assertEqual(check_secrets.main(['x', 'apk', good]), 0)

    def test_the_repository_has_no_key(self):
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        cwd = os.getcwd()
        os.chdir(root)
        try:
            self.assertEqual(check_secrets.check_repo(), [])
        finally:
            os.chdir(cwd)


if __name__ == '__main__':
    unittest.main()
