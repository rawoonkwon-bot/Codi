"""Run after electron-builder --dir --win --x64 on Linux with NSIS 3."""
from pathlib import Path
from subprocess import run

root = Path('release/win-unpacked')
# Remove only packaged files. Keep user data and foreign files intact.
with Path('build/uninstall.nsh').open('w', encoding='utf-8') as script:
    for item in sorted(root.rglob('*'), reverse=True):
        path = str(item.relative_to(root)).replace('/', '\\')
        op = 'RMDir' if item.is_dir() else 'Delete'
        script.write(f'{op} "$INSTDIR\\{path}"\n')
run(['makensis', '-V2', 'tools/windows.nsi'], check=True)
