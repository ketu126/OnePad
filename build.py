"""Build all OnePad TL3228X roles against Telink Platform SDK 4.2.1, D25F."""
import argparse, os, subprocess, shutil, sys, tempfile, hashlib
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--rf',choices=['2','4'],default='4',help='Radio PHY in Mbit/s, 2 for diagnostic set')
rf=parser.parse_args().rf
root = Path(__file__).resolve().parent
tc = Path(os.environ.get('ONEPAD_TOOLCHAIN', Path(os.environ.get('LOCALAPPDATA','.'))/'OnePadTools/TL3228X-gcc12/toolchains/nds32le-elf-mculib-v5f/bin')).resolve()
if not (tc/'riscv32-elf-gcc.exe').exists():
    raise SystemExit('Set ONEPAD_TOOLCHAIN to the Telink V5F GCC12.2 bin directory.')
os.environ['PATH']=str(tc)+os.pathsep+str(tc.parents[2]/'cygwin/bin')+os.pathsep+os.environ['PATH']
sdk='sdk/'
drv=sdk+'chip/tl322x/drivers'
common=sdk+'demo/vendor/common/common'
cal=sdk+'demo/vendor/common/tl322x/calibration'
flags=['-mcpu=d25f','-mext-dsp','-mcmodel=medium','-O2','-ffunction-sections','-fdata-sections','-flto','-fomit-frame-pointer','-fno-strict-aliasing','-fno-jump-tables','-fuse-ld=bfd','-std=gnu11','-DMCU_STARTUP_FLASH=1','-DMCU_CORE_TL322X=1','-Werror=implicit-function-declaration','-Werror=incompatible-pointer-types']
flags += ['-I'+d for d in ['fw/tl','fw/PadUSB/APP/include',drv,cal,'sdk/common',common]]
roles=['PadUSB','PadLeft','PadRight']
def run(tool,*args):
    proc=subprocess.run([str(tc/('riscv32-elf-'+tool+'.exe')),*args],stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    msg=proc.stdout.decode(errors='replace')
    if proc.returncode:raise RuntimeError(msg or str(args))
    return msg
def compile_one(entry):
    src,obj,role=entry
    extra=[] if role is None else ['-DOP_RF_MBPS='+rf,'-DOP_ROLE='+str(role),'-Wall','-Wno-misleading-indentation']
    if role:extra+=['-DPAD_TX=1','-DSIDE='+str(role-1)]
    return run('gcc',*flags,*extra,'-c',str(src),'-o',obj)
def build(work):
    os.chdir(work)
    for name in ('sdk','fw'): shutil.copytree(root/name,name)
    version=run('gcc','--version').splitlines()[0]
    print(version,flush=True)
    sources=['sdk/chip/tl322x/boot/D25/cstartup_flash.S','sdk/common/sdk_version.c',cal+'/calibration.c',common+'/common.c',common+'/hal_driver/flash/hal_flash.c']
    sources+=[p.as_posix() for p in sorted(Path(drv).rglob('*.c')) if p.name not in ['exception_n22.c']]
    common_jobs=[(src,'s%d.o'%i,None) for i,src in enumerate(sources)]
    app=['fw/tl/main.c','fw/tl/usb.c','fw/tl/radio.c','fw/tl/board.c','fw/PadUSB/APP/pad_usb.c','fw/PadUSB/APP/usb_desc.c']
    jobs={n:[(s,'a%d_%d.o'%(n,i),n) for i,s in enumerate(app)] for n in range(3)}
    with ThreadPoolExecutor(max_workers=6) as pool:
        tasks=[pool.submit(compile_one,j) for j in common_jobs+sum(jobs.values(),[])]
        errors=list(dict.fromkeys(str(t.exception()) for t in tasks if t.exception()))
        if errors: raise RuntimeError(''.join(errors))
        logs=[t.result() for t in tasks]
    for n,role in enumerate(roles):
        objects=[o for _,o,_ in common_jobs+jobs[n]]
        logs.append(run('gcc',*flags,'-nostartfiles','-Wl,--gc-sections,-Map='+role+'.map','-Tsdk/chip/tl322x/link/D25F/flash_boot.link',*objects,'-L'+drv+'/lib','-ldriver_d25f','-o',role+'.elf'))
        run('objcopy','-O','binary',role+'.elf',role+'.bin')
        report=run('size',role+'.elf')
        print(report.strip())
        data=Path(role+'.bin').read_bytes()
        if not 4096<len(data)<0x80000:raise RuntimeError('unexpected image size')
        if data[32:36]!=b'KNLT' or int.from_bytes(data[24:28],'little')!=len(data):
            raise RuntimeError(role+' invalid TL322x boot header')
        symbols={row.split()[-1] for row in run('nm',role+'.elf').splitlines() if row.strip()}
        missing={'_START','timer0_irq_handler','usb0_irq_handler','rf_irq_handler'}-symbols
        if missing: raise RuntimeError(role+' missing: '+str(missing))
        logs.append(role+' boot header, length, IRQ symbols and linkage OK\n'+report)
        if run('nm','-u',role+'.elf').strip():raise RuntimeError('unresolved symbols')
    dest=root/'images'
    if rf=='2':dest=dest/'diagnostic-2M'
    dest.mkdir(exist_ok=True,parents=True)
    for r in roles:
        for ext in ['elf','bin','map']:shutil.copyfile(r+'.'+ext,dest/(r+'.'+ext))
    (dest/'build.log').write_text('PHY '+rf+' Mbit/s\n'+version+'\n'+''.join(logs),encoding='utf8')
    (dest/'SHA256SUMS.txt').write_text(''.join(hashlib.sha256(Path(r+'.bin').read_bytes()).hexdigest()+'  '+r+'.bin\n' for r in roles))
if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='OnePadTL_') as work:
        try:build(work)
        finally:os.chdir(root)
