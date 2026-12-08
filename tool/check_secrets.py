"""Fails when a Google API key (the kind Gemini uses) or a Claude API key is
in the repository or in a built APK (CR-V1, CR-A5,
docs/bao_tri/KE_HOACH_BAO_TRI.md).

    python tool/check_secrets.py repo          # every file git tracks
    python tool/check_secrets.py apk FILE...   # every file inside each APK

The key is never printed: a hit shows the file, the key's prefix and its
length, enough to find it without leaking it further.
Exit code 1 when anything is found, 0 otherwise.

No build carries a key (CR-A1): testers paste theirs in Settings, so any
key found in an APK is a leak.
"""
import re
import subprocess
import sys
import zipfile

# Google API keys: "AIza" and 35 more characters of [0-9A-Za-z_-].
# Claude API keys: "sk-ant-", a kind and version such as "api03-", then a
# long run of [0-9A-Za-z_-].
KEYS = [
    ('Google', 4, re.compile(rb'AIza[0-9A-Za-z_\-]{35}')),
    ('Claude', 7, re.compile(rb'sk-ant-[a-z]+[0-9]{2}-[0-9A-Za-z_\-]{32,}')),
]


def masked(key, shown=4):
    return f'{key[:shown].decode()}... ({len(key)} characters)'


def scan(name, data):
    """The masked keys in [data], one line each, prefixed with [name]."""
    return [f'{name}: {kind} {masked(m.group(), shown)}'
            for kind, shown, key in KEYS for m in key.finditer(data)]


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
        print(f'::error::API key found in {line}')
    if hits:
        print(f'{len(hits)} key(s) found. Remove them, then revoke the key (AI '
              'Studio or the Claude Console) and make a new one: a pushed key '
              'is public.')
        return 1
    what = 'tracked files' if argv[1] == 'repo' else f'{len(argv) - 2} APK(s)'
    print(f'No Google or Claude API key in the {what}.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
