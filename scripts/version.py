"""版號工具。版號只存在 manifest.json，這裡負責改寫，並檢查是否符合分支規則。

  python scripts/version.py bump <major|minor|patch>   以 origin/main 的版號為準往上加
  python scripts/version.py check <來源分支> <基準>     檢查相對於基準 commit 的版號是否正確
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / 'manifest.json'


def parse(version):
    if not re.fullmatch(r'(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){2}', version):
        raise ValueError(f'版號 {version} 不是 <major>.<minor>.<patch> 格式')
    return tuple(map(int, version.split('.')))


def bump(version, part):
    major, minor, patch = parse(version)
    return {
        'major': f'{major + 1}.0.0',
        'minor': f'{major}.{minor + 1}.0',
        'patch': f'{major}.{minor}.{patch + 1}',
    }[part]


def allowed_parts(branch):
    if branch == 'develop':
        return ['minor', 'major']
    if re.fullmatch(r'hot-fix(/.+)?', branch):
        return ['patch']
    raise ValueError(f'只有 develop 和 hot-fix 分支可以合併到 main，目前是 {branch}')


def check(branch, old, new):
    parse(new)
    expected = [bump(old, part) for part in allowed_parts(branch)]
    if new not in expected:
        raise ValueError(f'main 目前是 {old}，{branch} 的版號應為 {" 或 ".join(expected)}，但 manifest.json 是 {new}')


def version_at(ref):
    text = subprocess.run(['git', 'show', f'{ref}:manifest.json'], cwd=ROOT, check=True, capture_output=True).stdout
    return json.loads(text)['version']


def main(args):
    if len(args) == 2 and args[0] == 'bump' and args[1] in ('major', 'minor', 'patch'):
        subprocess.run(['git', 'fetch', '--quiet', 'origin', 'main'], cwd=ROOT, check=True)
        old = version_at('origin/main')
        new = bump(old, args[1])
        # 用位元組讀寫，保留原本的換行格式
        text, count = re.subn(rb'("version": ")[^"]*', rb'\g<1>' + new.encode(), MANIFEST.read_bytes())
        if count != 1:
            raise ValueError('manifest.json 找不到唯一的 version 欄位')
        MANIFEST.write_bytes(text)
        print(f'{old} -> {new}')
    elif len(args) == 3 and args[0] == 'check':
        old, new = version_at(args[2]), json.loads(MANIFEST.read_bytes())['version']
        check(args[1], old, new)
        print(f'版號正確：{old} -> {new}')
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    try:
        main(sys.argv[1:])
    except ValueError as error:
        sys.exit(f'錯誤：{error}')
