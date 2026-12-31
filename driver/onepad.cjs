'use strict';
const path=require('node:path'),http=require('node:http'),fs=require('node:fs');
const {inventory,operate}=require('./program.cjs');
const host='127.0.0.1',port=3228,domain=host+':'+port,origin='http://'+domain;
const token=require('node:crypto').randomUUID();
const files=new Set(['index.html','layout.css','app.js','layout.js','profiles.js','sensors.js','tabs.js','three.min.js','flash.js','wiring.html']);
let programming=false;
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('X-Content-Type-Options','nosniff');
 function send(status,body,type='application/json'){
  res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});
  res.end(typeof body==='string'||Buffer.isBuffer(body)?body:JSON.stringify(body));
 }
 if(req.headers.host!==domain)return send(403,{});
 try{
  const u=new URL(req.url,origin),name=u.pathname.slice(1)||'index.html';
  if(req.method==='GET'&&files.has(name)){
   const mime={html:'text/html',js:'text/javascript',css:'text/css'}[name.split('.').pop()];
   return send(200,fs.readFileSync(path.join(__dirname,name)),mime)
  }
  if(req.method==='GET'&&name==='images')return send(200,{family:'TL3228X',token,images:inventory(),diagnostics:inventory('2')});
  if(req.method!=='POST')return send(404,{});
  if(req.headers.origin!==origin||req.headers['x-onepad']!==token)return send(403,{});
  if(!['probe','flash'].includes(name))return send(404,{});
  if(programming)return send(409,{error:'烧录器忙'});
  const role=u.searchParams.get('role'),sha=u.searchParams.get('sha');
  if(name==='flash'&&(!role||!sha))return send(400,{error:'请选择固件'});
  programming=true;
  try{return send(200,{result:await operate(name==='flash'?role:null,sha,u.searchParams.get('rf')??'4')})}
  finally{programming=false}
 }catch(e){send(500,{error:e.message})}
});
function launch(){
 if(process.argv.includes('--open')){
  const chrome=path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe');
  const edge=path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe');
  require('node:child_process').execFile(fs.existsSync(chrome)?chrome:fs.existsSync(edge)?edge:'explorer.exe',[origin+'/'],()=>{})
 }
}
if(require.main===module){
 if(process.argv.includes('--check'))console.log(inventory());
 else server.on('error',async e=>{
  if(e.code==='EADDRINUSE')try{if((await (await fetch(origin+'/images')).json()).family==='TL3228X'){launch();return}}catch{}
  console.error(e.message);process.exitCode=1
 }).listen(port,host,()=>{console.log('OnePad TL3228X  '+origin+'   Ctrl+C to exit');launch()})
}
module.exports=server;
