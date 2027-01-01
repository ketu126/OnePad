(()=>{
let busy=false;
window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=''}});
window.flashPanel=async box=>{
 if(location.origin!=='http://127.0.0.1:3228'){
  box.innerHTML='<h2>首次安装与有线恢复 · TL3228X</h2>'+
   '<p>OTA 为实验功能，尚未完成实机验证。原版 V1.15 不支持无线升级。请先为三块板分别安装同一套 OTA 基础固件，并完成左右配对。</p>'+
   '<p>首次安装和故障恢复使用 Windows 本地 BDT 工具和 J12 调试口。接收器自身只能有线更新。请先备份整片 Flash，并核对角色和无线速率。</p><p>日常升级时，使用桌面 Chrome 或 Edge，以 USB 数据线连接接收器 J6，再点「连接设备」。</p>'+
   '<a href="wiring.html" target="_blank" rel="noopener">查看接线和上电说明</a>';
  return
 }
 box.innerHTML='<h2>TL3228X · 泰凌 BDT 烧录</h2>'+
 '<p>使用 TL3228X EVK 的 J12 调试口，选择 SWS。只连接一个烧录器和一块目标板。J6 用于正常游戏和 WebHID 配置。</p>'+
 '<p>先在管理页导出原配置。程序会备份即将覆盖的扇区，然后写入并逐字节回读。烧录期间保持供电。选择的板型决定左右角色，工具无法判断实物朝向。</p>'+
 '<p>随附 V1.15 镜像不含 OTA。三块板必须使用相同无线速率。4 Mbps 为性能测试版，2 Mbps 用于排查链路问题。两者均待实机验证。</p>'+
 '<div class="row"><select aria-label="无线速率" id="tlRate"><option value="4">4 Mbps · 主固件</option><option value="2">2 Mbps · 诊断</option></select><select aria-label="固件板型" id="tlImage"><option value="">选择目标板</option></select>'+
 '<button id="tlProbe">检测烧录器</button><button disabled class="primary" id="tlWrite">烧录并校验</button></div>'+
 '<p class="muted" id="tlDigest" style="overflow-wrap:anywhere"></p><p id="tlLog" role="status" style="overflow-wrap:anywhere"></p>'+
 '<a href="wiring.html" target="_blank" rel="noopener">查看排针、跳帽及上电说明</a>';
 const list=box.querySelector('#tlImage'),probe=box.querySelector('#tlProbe'),burn=box.querySelector('#tlWrite'),log=box.querySelector('#tlLog');
 try{
 const band=box.querySelector('#tlRate');
 const {images,diagnostics,token}=await (await fetch('/images')).json();
 for(const image of images)list.add(new Option(image.label+' · '+image.role+'.bin',image.role));
 let selected;
 list.onchange=band.onchange=()=>{
  selected=(band.value==='4'?images:diagnostics).find(x=>x.role===list.value);burn.disabled=!selected;
  box.querySelector('#tlDigest').textContent=selected?selected.size+' 字节　SHA-256 '+selected.digest:''
 };
 async function run(write){
  if(busy||write&&!selected)return;
  if(write&&!confirm('确认只接了一块 TL3228X 目标板，并将其程序区改写为「'+selected.label+' · '+selected.rf+' Mbps」？'))return;
  busy=true;document.querySelector('main').inert=true;
  log.textContent=write?'正在备份、写入和回读，请勿断电。':'正在检测烧录器…';
  try{
   const url=write?'/flash?role='+selected.role+'&rf='+selected.rf+'&sha='+selected.digest:'/probe';
   const r=await (await fetch(url,{method:'POST',headers:{'X-OnePad':token}})).json();
   log.textContent=r.error||r.result||'没有收到工具输出';
   if(/no evk device/i.test(log.textContent))log.textContent='未找到泰凌烧录器。请检查 J12 数据线、SWS 开关和烧录器驱动。'
  }catch(e){log.textContent=e.message}
  finally{document.querySelector('main').inert=false;busy=false}
 }
 probe.onclick=()=>run(false);burn.onclick=()=>run(true)
 }catch(e){probe.disabled=true;log.textContent='固件清单读取失败，请检查 images 目录和校验文件。'}
}
})();
