'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const run=require('node:util').promisify(require('node:child_process').execFile);
const boards={PadUSB:'USB 接收器',PadLeft:'左手柄',PadRight:'右手柄'};
const dir=path.join(__dirname,'../images');
const tool=path.join(__dirname,'../tools/BDT');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
function firmware(role,rf='4'){
 if(rf!=='4'&&rf!=='2')throw Error('无线速率无效');
 const folder=rf==='4'?dir:path.join(dir,'diagnostic-2M');
 if(!Object.hasOwn(boards,role))throw Error('板型无效');
 const file=role+'.bin', data=fs.readFileSync(path.join(folder,file)), digest=hash(data);
 const manifest=fs.readFileSync(path.join(folder,'SHA256SUMS.txt'),'utf8').split(/\r?\n/);
 if(!manifest.includes(digest+'  '+file)||data.length<4096||data.length>512*1024||data.toString('ascii',32,36)!=='KNLT'||data.readUInt32LE(24)!==data.length)throw Error('固件大小或校验值异常');
 return {data,digest};
}
function inventory(rf='4'){
 return Object.entries(boards).map(([role,label])=>{
  const {data,digest}=firmware(role,rf);
  return {role,rf,label,digest,size:data.length}
 })
}
async function program(role,digest,tc,cwd,save,rf='4'){
 const {data,digest:actual}=firmware(role,rf);
 if(actual!==digest)throw Error('固件已改变，请重新选择板型');
 const kib=Math.ceil(data.length/4096)*4, span=kib+'k';
 const input=path.join(cwd,'op.bin'),before=path.join(cwd,'before.bin'),verify=path.join(cwd,'verify.bin');
 fs.writeFileSync(input,data,{flag:'wx'});
 await tc('setchip','TL322X');
 await tc('setswsmode');
 await tc('getevkid');
 await tc('readflash','0',String(kib*1024),'-o',before);
 const backup=fs.readFileSync(before);
 if(backup.length!==kib*1024)throw Error('原程序备份长度不符，已取消写入');
 const saved=save(backup);
 try{
  await tc('unlockflash','0','0');
  await tc('eraseflash','0',span);
  await tc('writeflash','0','-i',input);
  await tc('readflash','0',String(kib*1024),'-o',verify);
  const result=fs.readFileSync(verify);
  if(result.length!==backup.length||!result.subarray(0,data.length).equals(data))throw Error('逐字节回读校验失败');
  await tc('reset','-f');
  return boards[role]+' 已写入并校验。覆盖区备份位于 '+saved;
 }catch(err){throw Error('写入或校验未完成，请保持供电并用 BDT 检查。覆盖区备份位于 '+saved+'。'+err.message)}
}
async function operate(role,digest,rf='4'){
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'OnePadTL-'));
 try{
  fs.cpSync(tool,work,{recursive:true});
  for(const sub of ['log','bdt_save'])fs.mkdirSync(path.join(work,sub),{recursive:true});
  async function tc(...args){
   let log='';
   try{
    const res=await run(path.join(work,'TC.exe'),args,{cwd:work,windowsHide:true,timeout:90000,maxBuffer:1024*1024});
    log=res.stdout+'\n'+res.stderr;
   }catch(e){throw Error((e.stdout||e.stderr||e.message).trim().slice(-500))}
   if(/no evk device|multiple evk|error|failed|not found|timed out/i.test(log))throw Error(log.trim().slice(-500));
   return log.trim()
  }
  if(!role)return await tc('all');
  return await program(role,digest,tc,work,data=>{
   const folder=path.join(__dirname,'../backups');
   fs.mkdirSync(folder,{recursive:true});
   const target=path.join(folder,role+'-before-'+Date.now()+'.bin');
   fs.writeFileSync(target,data,{flag:'wx'});
   if(!data.equals(fs.readFileSync(target)))throw Error('本地备份校验失败');
   return target
  },rf)
 }finally{fs.rmSync(work,{recursive:true,force:true,maxRetries:3})}
}
module.exports={inventory,operate,program};
