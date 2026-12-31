'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {program,inventory}=require('../driver/program.cjs');
const server=require('../driver/onepad.cjs');
async function exercise(mode,rf='4'){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'opmock-'));
 try{
  const flash=Buffer.alloc(1024*1024,0x56),initial=Buffer.from(flash);
  let saved=false,reset=false,written=false;
  async function tc(name,...args){
   if(name==='getevkid'&&mode==='absent')throw Error('absent');
   if(name==='readflash'){
    const n=Number(args[1]);assert(n>0&&n%4096===0);
    if(written&&mode==='bad')flash[200]^=1;
    fs.writeFileSync(args[3],flash.subarray(0,mode==='short'?n-1:n));
   }
   if(name==='eraseflash'){assert(saved);flash.fill(255,0,parseInt(args[1])*1024)}
   if(name==='writeflash'){assert(saved);fs.readFileSync(args[2]).copy(flash);written=true}
   if(name==='reset')reset=true
  }
  const {role,digest}=inventory(rf)[1],action=program(role,mode==='changed'?'0':digest,tc,dir,b=>{
    assert(initial.subarray(0,b.length).equals(b));saved=true;return 'mock'
  },rf);
  if(mode==='ok'){
   await action;
   const digestWritten=require('node:crypto').createHash('sha256').update(flash.subarray(0,inventory(rf)[1].size)).digest('hex');
   assert.equal(digestWritten,digest)
  }else await assert.rejects(action);
  assert.equal(reset,mode==='ok');assert.equal(written,['ok','bad'].includes(mode));
  assert(initial.subarray(512*1024).equals(flash.subarray(512*1024)));
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
(async()=>{
 for(const mode of ['ok','absent','changed','short','bad'])await exercise(mode);
 await exercise('ok','2');assert.throws(()=>inventory('0'));assert.notEqual(inventory('4')[1].digest,inventory('2')[1].digest);
 await new Promise((ok,err)=>server.once('error',err).listen(3228,'127.0.0.1',ok));
 try{
  const base='http://127.0.0.1:3228';
  for(const page of ['/','/flash.js','/images','/wiring.html'])assert.equal((await fetch(base+page)).status,200);
  assert.equal((await fetch(base+'/flash',{method:'POST'})).status,403);
  assert.equal((await fetch(base+'/program.cjs')).status,404);
 }finally{server.close()}
 console.log('PASS local server, image manifest, mock backup/erase/write/verify/reset, 4 failure cases, both PHY sets')
})().catch(e=>{console.error(e);process.exitCode=1})
