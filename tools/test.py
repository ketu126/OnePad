"""Run the original V1.15 tests and the TL3228X boundary tests on Windows."""
from pathlib import Path
import concurrent.futures as futures, os, subprocess, shutil, tempfile, sys
root=Path(__file__).resolve().parents[1]
zig=os.environ.get("ZIG") or shutil.which("zig")
if not zig: raise SystemExit("Set ZIG to zig.exe (tested with Zig 0.13.0)")
def run(case):
    name=case.stem
    cmd=[zig,'cc','-O1','-UNDEBUG','-I','fw/PadUSB/APP/include','-I','fw','-I','fw/tl',str(case),'-o',name+'.exe']
    logs=name+'\n'
    for step in (cmd,[str(Path(name+'.exe').resolve())]):
        p=subprocess.run(step,capture_output=True,timeout=100)
        logs+=(p.stdout+p.stderr).decode(errors='replace')
        if p.returncode:
            print(logs,flush=True)
            return False,logs
    print('PASS',name,flush=True)
    return True,logs
with tempfile.TemporaryDirectory(prefix='OnePadHost_') as work:
    os.chdir(work)
    try:
        for folder in ('fw','tests'):shutil.copytree(root/folder,folder)
        cases=sorted(Path('fw').glob('test*.c'))+sorted(Path('tests').glob('test*.c'))
        with futures.ThreadPoolExecutor(max_workers=4) as pool:
            results=list(pool.map(run,cases))
    finally:os.chdir(root)
total=sum(ok for ok,_ in results)
log=f'{total}/{len(cases)} tests passed\n'
(root/'tests/host.log').write_text(log+'\n'.join(s for _,s in results),encoding='utf8')
print(log)
if total!=len(cases):sys.exit(1)
