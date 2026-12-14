"""Combine two electron-builder --dir outputs on Linux. Requires rcodesign,
xorriso and dmg (libdmg-hfsplus). Use npm run mac on a release Mac instead.
"""
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

def align(n):
    return (n + 16383) & ~16383

def merge(x86, arm):
    # Universal Mach-O with two page-aligned 64-bit slices.
    with x86.open('rb') as f:
        if f.read(4) != b'\xcf\xfa\xed\xfe':
            return
    slices = [x86.read_bytes(), arm.read_bytes()]
    offset = 16384
    header = struct.pack('>II', 0xcafebabe, len(slices))
    for data in slices:
        cpu, subtype = struct.unpack_from('<II', data, 4)
        header += struct.pack('>IIIII', cpu, subtype, offset, len(data), 14)
        offset = align(offset + len(data))
    with x86.open('wb') as out:
        out.write(header)
        for data in slices:
            out.seek(align(out.tell()))
            out.write(data)

def run(*args):
    subprocess.run(args, check=True)

with tempfile.TemporaryDirectory() as temp:
    tmp = Path(temp)
    folder = tmp / 'Codi'
    dest = folder / 'Codi.app'
    intel = Path('release/mac/Codi.app')
    silicon = Path('release/mac-arm64/Codi.app')
    shutil.copytree(intel, dest, symlinks=True)
    for source in silicon.rglob('*'):
        if source.is_symlink() or not source.is_file():
            continue
        target = dest / source.relative_to(silicon)
        if target.exists():
            merge(target, source)
        elif 'snapshot' in source.name:
            shutil.copy2(source, target)
    run('rcodesign', 'sign', dest)
    run('chmod','-R','a+rX',folder)
    (folder / 'Applications').symlink_to('/Applications')
    image = tmp / 'volume.iso'
    run('xorriso','-as','mkisofs','-quiet','-R','-V','Codi','-hfsplus',
        '-apm-block-size','512','-hfsplus-block-size','2048','-o',image,folder)
    # Extract the HFS+ volume from the hybrid image's Apple Partition Map.
    raw = tmp / 'Codi.hfs'
    with image.open('rb') as f:
        f.seek(512)
        for _ in range(63):
            part = f.read(512)
            if part[48:57] == b'Apple_HFS':
                start, count = struct.unpack_from('>II',part,8)
                f.seek(start * 512)
                with raw.open('wb') as out:
                    for block in range(0, count, 8192):
                        out.write(f.read(min(count-block,8192)*512))
                break
        else:
            raise ValueError('HFS+ volume missing in partition map')
    run('dmg','build',raw,'release/Codi.dmg')
    out = Path('release/mac-universal')
    out.mkdir(exist_ok=True)
    # Never merge bundle directories. Framework symlinks and old signatures
    # from the previous build must not become part of the new bundle.
    bundle = out / 'Codi.app'
    with tempfile.TemporaryDirectory(dir=out) as staging:
        fresh = Path(staging) / 'Codi.app'
        previous = Path(staging) / 'previous.app'
        shutil.copytree(dest, fresh, symlinks=True)
        if bundle.exists():
            bundle.rename(previous)
        try:
            fresh.rename(bundle)
        except OSError:
            if previous.exists():
                previous.rename(bundle)
            raise
