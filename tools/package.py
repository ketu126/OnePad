"""Verify documentation targets and all six TL BINs before packaging. No device I/O."""
from pathlib import Path
from hashlib import sha256
import re, zipfile
root=Path(__file__).resolve().parents[1]
out=root.parent/'OnePad_TL3228X_V1.15_EVT1.zip'
files=[]
for item in ('README.md','Engineering.md','Start-OnePad.cmd','Build.cmd','build.py','fw','driver','hardware','sdk','tests','tools','images'):
    src=root/item
    assert src.exists(),src
    for f in ([src] if src.is_file() else sorted(src.rglob('*'))):
        rel=f.relative_to(root)
        if not f.is_file() or any(s.startswith('.') or s in ('__pycache__','backups','node_modules') for s in rel.parts):continue
        if f.suffix in ('.tmp','.pyc','.bak') or f.is_symlink():continue
        if rel.parts[:3] in (('tools','BDT','log'),('tools','BDT','bdt_save')):continue
        files.append(f)
for f in [root/'README.md',root/'Engineering.md',root/'hardware/Acceptance.md']:
    for target in re.findall(r'\]\(([^)]+)\)',f.read_text(encoding='utf-8-sig')):
        if '://' in target:continue
        path=(f.parent/target.split('#')[0]).resolve()
        assert path in files or any(path in n.parents for n in files), (f,target)
hashes=set()
for folder in (root/'images',root/'images/diagnostic-2M'):
    lines=(folder/'SHA256SUMS.txt').read_text().splitlines()
    assert len(lines)==3
    for role in ('PadLeft','PadRight','PadUSB'):
        data=(folder/(role+'.bin')).read_bytes()
        assert data[32:36]==b'KNLT' and int.from_bytes(data[24:28],'little')==len(data)
        digest=sha256(data).hexdigest()
        assert digest+'  '+role+'.bin' in lines
        assert (folder/(role+'.elf')).read_bytes()[:4]==b'\x7fELF'
        assert (folder/(role+'.map')).stat().st_size>1000
        hashes.add(digest)
assert len(hashes)==6
with zipfile.ZipFile(out,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for f in files:z.write(f,root.name+'/'+f.relative_to(root).as_posix())
with zipfile.ZipFile(out,'r') as z:
    assert z.testzip() is None
    assert len(z.namelist())==len(files)
    for f in files:
        assert z.read(root.name+'/'+f.relative_to(root).as_posix())==f.read_bytes(),f
print('PASS all internal documentation links, 6 images, archive CRC and',len(files),'file comparisons')
print(out.name,out.stat().st_size,sha256(out.read_bytes()).hexdigest())
