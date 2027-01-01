// OnePad OTA v1. Feature report 13 is advertised by OTA receivers only.
(()=>{
 const read32=(buf,off)=>new DataView(buf.buffer,buf.byteOffset,buf.byteLength).getUint32(off,true);
 const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const fail=message=>{throw Error(message)};
 const max=0x30000;
 async function parse(file){
   if(!file||file.size<64+2*(96+4096)||file.size>64+2*(96+max))fail('请选择完整的 .opota 双分区升级包。裸 BIN 仅供有线烧录。');
   const bytes=new Uint8Array(await file.arrayBuffer()),pub=bytes.slice(0,64);
   const keyId=new Uint8Array(await crypto.subtle.digest('SHA-256',pub)).slice(0,16);
   const key=await crypto.subtle.importKey('raw',new Uint8Array([4,...pub]),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
     .catch(()=>fail('升级包公钥无效。'));
   let pos=64;
   const parts=[];
   for(const slot of [1,2]){
     const header=bytes.slice(pos,pos+32);
     if(header.length!==32||String.fromCharCode(...header.slice(0,4))!=='OPU1'||![1,2].includes(header[4])||
        ![2,4].includes(header[5])||header[6]!==slot||header[7]||!eq(header.slice(16),keyId))fail('升级包格式或密钥标识有误。');
     const n=read32(header,12),end=pos+96+n,bin=bytes.subarray(pos+96,end);
     if(n<4096||n>max||end>bytes.length||read32(bin,24)!==n||String.fromCharCode(...bin.slice(32,36))!=='KNLT')fail('TL3228X 镜像长度或启动头异常。');
     const message=new Uint8Array(n+32);message.set(header);message.set(bin,32);
     if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes.subarray(pos+32,pos+96),message))fail('签名校验失败，请重新获取升级包。');
     parts.push(bytes.subarray(pos,end));pos=end
   }
   const role=parts[0][4],rate=parts[0][5],version=read32(parts[0],8);
   if(pos!==bytes.length||!version||parts[1][4]!==role||parts[1][5]!==rate||read32(parts[1],8)!==version)fail('升级包分区信息不一致。');
   return {parts,keyId,role,rate,version}
 }
 function compatible(d){
   const has=c=>c.featureReports?.some(r=>r.reportId===13)||c.children?.some(has);
   return d?.collections?.some(c=>c.usagePage===0xff42&&has(c))
 }
 async function timed(io){
   let timer;
   try{
     return await Promise.race([io,new Promise((_,reject)=>{
       timer=setTimeout(()=>reject(Error('USB 通信超时，请重新连接接收器。')),5000)
     })])
   }finally{clearTimeout(timer)}
 }
 async function exchange(d,packet,accept){
   const until=performance.now()+5000;
   while(performance.now()<until){
     if(device!==d||!d.opened)fail('接收器已断开。请重新连接并检查手柄版本。');
     await timed(d.sendFeatureReport(13,packet.subarray(1)));
     for(let retry=0;retry<12;retry++){
       await sleep(retry?12:6);
       const r=await timed(feature(d,13));
       if(device!==d||r[4]!==packet[4])fail('目标已改变，请重新检测。');
       if(r[3]===4)fail(['','板型或版本不符','设备签名或镜像校验失败','Flash 擦写或回读失败'][r[7]]||'设备拒绝升级。');
       if(accept(r))return r
     }
   }
   fail('等待手柄响应超时。请检查供电、配对和距离，再重新检测。')
 }
 async function probe(d,pkg){
   const request=new Uint8Array(48);request.set([13,80,1,0,pkg.role]);
   const status=await exchange(d,request,r=>true);
   if(status[5]!==pkg.rate)fail('接收器与升级包的无线速率不一致。');
   if(!status[3])fail('未检测到目标手柄。请确认已配对，按住肩键和摇杆上电后重试。');
   if(status[3]===3)fail('手柄已写入新版本，请等待重启。');
   if(status[3]!==1||![1,2].includes(status[6])||read32(status,8)!==0)fail('上次传输未完成，请重新进入升级模式。');
   if(!eq(status.slice(20,36),pkg.keyId))fail('升级包与手柄的签名密钥不匹配。');
   if(read32(status,16)===pkg.version)fail('当前构建 '+pkg.version+' 与所选升级包一致，无需升级。');
   if(read32(status,16)>pkg.version)fail('当前构建 '+read32(status,16)+'，仅允许升级到更高版本。');
   return status
 }
 async function transfer(d,pkg,status,progress){
   const data=pkg.parts[status[6]-1];
   for(let off=0; ;off+=32){
     const end=off>=data.length;
     const packet=new Uint8Array(48);packet.set(status.slice(0,16));
     packet[3]=end?3:off?2:1;
     new DataView(packet.buffer).setUint32(8,off,true);
     packet.set(data.subarray(off,off+32),16);
     if(end)progress(99,'正在回读并验证设备签名…');
     await exchange(d,packet,r=>{
       if(!r[3])return false;
       if(r[6]!==status[6]||!eq(r.slice(12,16),status.slice(12,16)))fail('手柄已重启，请重新检测。');
       return end?r[3]===3&&read32(r,36)===pkg.version:r[3]===2&&read32(r,8)===off+32
     });
     if(end)return;
     const pct=Math.floor(Math.min(data.length,off+32)*98/data.length);
     progress(pct,'正在传输 · '+pct+'%')
   }
 }
 const local=window.flashPanel;
 let running=false;
 window.addEventListener('beforeunload',e=>{if(running){e.preventDefault();e.returnValue=''}});
 window.flashPanel=box=>{
   box.innerHTML='<div id="otaPanel"><div class="row"><h2>无线升级</h2><small>OTA · TL3228X</small></div>'+
    '<p id="otaLink"></p><label id="otaFileLabel">选择升级包<input id="otaFile" type="file" accept=".opota"></label>'+
    '<p id="otaPackage">每次升级一只手柄 · 仅接受已签名的 .opota 文件</p>'+
    '<progress id="otaProgress" max="100" value="0" aria-label="升级进度"></progress>'+
    '<p role="status" id="otaStatus"></p><div class="row"><button id="otaProbe" disabled>检测手柄</button><button id="otaWrite" class="primary" disabled>开始升级</button></div>'+
    '<h3>进入升级模式</h3><ol><li>连接已配对的 OTA 接收器，目标手柄断开 USB。</li><li>同时按住 L1 + L3 或 R1 + R3 给手柄上电，蓝灯亮后松开，60 秒内开始传输。</li><li>选择对应手柄的升级包并检测。保持供电，靠近接收器，等待绿灯和自动重启。</li></ol></div><div id="wiredPanel"></div>';
   local($('wiredPanel'));
   const input=$('otaFile'),check=$('otaProbe'),write=$('otaWrite'),link=$('otaLink'),log=$('otaStatus'),bar=$('otaProgress');
   let pkg,target,checked,rev=0;
   function progress(value,message){bar.value=value;log.textContent=message}
   function reset(){
     checked=null;target=null;write.disabled=true;
     const ok=!!device&&!role&&compatible(device);
     check.disabled=!pkg||!ok;
     link.textContent=!device?'请通过 USB 连接 OnePad 接收器。':role?'当前直连手柄，请改连 USB 接收器。':ok?'接收器已连接 · 支持 OTA':'当前接收器不支持 OTA。请先为接收器和手柄有线安装 OTA 基础固件。';
     link.classList.toggle('ready',ok)
   }
   const observer=new MutationObserver(()=>{
     if(!box.contains(input)||box.hidden){observer.disconnect();return}
     if(!running&&target&&target!==device){reset();progress(0,'连接已变化，请重新检测。')}
     else if(!running&&!checked)reset()
   });
   observer.observe($('mode'),{childList:true});observer.observe(box,{childList:true,attributes:true,attributeFilter:['hidden']});
   reset();
   input.onchange=async()=>{
     const n=++rev,file=input.files[0];pkg=null;reset();progress(0,'');
     $('otaPackage').textContent=file?'正在校验…':'请选择签名升级包';
     if(!file)return;
     try{
       const result=await parse(file);
       if(n!==rev||!input.isConnected)return;
       pkg=result;
       $('otaPackage').textContent=(pkg.role===1?'左手柄':'右手柄')+' · '+pkg.rate+' Mbps · 构建 '+pkg.version+' · 包签名有效';
       reset()
     }catch(e){if(n===rev&&input.isConnected){$('otaPackage').textContent='升级包不可用';progress(0,e.message)}}
   };
   function run(start){
     if(busy||running||!pkg||!device||role||!compatible(device))return;
     if(window.triggerPending?.())return progress(0,'请先等待配置保存完成。');
     const d=device,previous=checked;
     if(start&&(!previous||target!==d||!confirm('将'+(pkg.role===1?'左':'右')+'手柄从构建 '+read32(previous,16)+' 升级到 '+pkg.version+'？请保持供电，升级期间不要关闭网页。')))return;
     running=true;
     action(async()=>{
       const main=document.querySelector('main');main.inert=true;
       reset();progress(0,'正在核对目标手柄…');
       try{
         const info=await probe(d,pkg);
         if(!start){
           checked=info;target=d;write.disabled=false;
           progress(0,'匹配成功 · 当前构建 '+read32(info,16)+' → '+pkg.version);return
         }
         if(!eq(previous,info))fail('手柄状态已变化，请重新检测。');
         await transfer(d,pkg,info,progress);
         progress(100,'设备验签通过，等待重启。正常运行 5 秒后，再进入升级模式检测版本。')
       }catch(e){progress(bar.value,e.message+(start?' 请核对手柄当前版本。':''))}
       finally{running=false;main.inert=false;if(!checked)reset()}
     })
   }
   check.onclick=()=>run(false);write.onclick=()=>run(true)
 }
})();
