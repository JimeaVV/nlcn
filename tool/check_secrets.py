"""Fails when a Google API key (the kind Gemini uses) is in the repository
or in a built APK (CR-V1, docs/bao_tri/KE_HOACH_BAO_TRI.md).

    python tool/check_secrets.py repo          # every file git tracks
    python tool/check_secrets.py apk FILE...   # every file inside each APK

The key is never printed: a hit shows the file and the key's first four
characters and length, enough to find it without leaking it further.
Exit code 1 when anything is found, 0 otherwise.

Release builds have no key (docs/CHE_DO_ONLINE.md §4); only local dev test
builds get one through --dart-define, so the APK check belongs on release
APKs, not on dev ones.
"""
import re
import subprocess
import sys
import zipfile

# Google API keys: "AIza" and 35 more characters of [0-9A-Za-z_-].
KEY = re.compile(rb'AIza[0-9A-Za-z_\-]{35}')


def masked(key):
    return f'{key[:4].decode()}... ({len(key)} characters)'


def scan(name, data):
    """The masked keys in [data], one line each, prefixed with [name]."""
    return [f'{name}: {masked(m.group())}' for m in KEY.finditer(data)]


def repo_files():
    out = subprocess.run(['git', 'ls-files', '-z'], check=True,
                         capture_output=True).stdout
    return [p for p in out.decode().split('\0') if p]


def check_repo():
    hits = []
    for path in repo_files():
        try:
            with open(path, 'rb') as f:
                hits += scan(path, f.read())
        except (FileNotFoundError, IsADirectoryError):
            continue  # deleted in the working tree, or a submodule
    return hits


def check_apks(paths):
    hits = []
    for path in paths:
        with zipfile.ZipFile(path) as apk:
            for entry in apk.namelist():
                hits += scan(f'{path}!{entry}', apk.read(entry))
    return hits


def main(argv):
    if len(argv) < 2 or argv[1] not in ('repo', 'apk') or (
            argv[1] == 'apk' and len(argv) < 3):
        sys.exit(__doc__)
    hits = check_repo() if argv[1] == 'repo' else check_apks(argv[2:])
    for line in hits:
        print(f'::error::Google API key found in {line}')
    if hits:
        print(f'{len(hits)} key(s) found. Remove them, then revoke the key in '
              'AI Studio and make a new one: a pushed key is public.')
        return 1
    what = 'tracked files' if argv[1] == 'repo' else f'{len(argv) - 2} APK(s)'
    print(f'No Google API key in the {what}.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
