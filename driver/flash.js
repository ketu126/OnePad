(()=>{
let busy=false;
window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=''}});
window.flashPanel=async box=>{
 box.innerHTML='<h2>TL3228X · 泰凌 BDT 烧录</h2>'+
 '<p>使用 TL3228X EVK 的 J12 调试口，选择 SWS。只连接一个烧录器和一块目标板。J6 用于正常游戏和 WebHID 配置。</p>'+
 '<p>先在管理页导出原配置。程序会备份即将覆盖的扇区，然后写入并逐字节回读。烧录期间保持供电。选择的板型决定左右角色，工具无法判断实物朝向。</p>'+
 '<p>三块板必须使用相同无线速率。4 Mbps 为性能测试版，2 Mbps 用于排查链路问题。两者均待实机验证。</p>'+
 '<div class="row"><select aria-label="无线速率" id="tlRate"><option value="4">4 Mbps · 主固件</option><option value="2">2 Mbps · 诊断</option></select><select aria-label="固件板型" id="tlImage"><option value="">选择目标板</option></select>'+
 '<button id="tlProbe">检测烧录器</button><button disabled class="primary" id="tlWrite">烧录并校验</button></div>'+
 '<p class="muted" id="tlDigest" style="overflow-wrap:anywhere"></p><p id="tlLog" role="status" style="overflow-wrap:anywhere"></p>'+
 '<a href="wiring.html" target="_blank" rel="noopener">查看排针、跳帽及上电说明</a>';
 const list=box.querySelector('#tlImage'),probe=box.querySelector('#tlProbe'),burn=box.querySelector('#tlWrite'),log=box.querySelector('#tlLog');
 if(location.origin!=='http://127.0.0.1:3228'){probe.disabled=true;log.textContent='需要烧录时请使用 Start-OnePad.cmd 启动。';return}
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
