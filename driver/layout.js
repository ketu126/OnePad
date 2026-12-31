(()=>{
const main=document.querySelector('main'),nav=$('primary'),panel=document.createElement('div'),stage=document.createElement('aside'),bank=document.querySelectorAll('.switch')[1];
panel.id='panel';stage.id='stage';
stage.innerHTML='<div class="caption"><b>OnePad</b>　 /　 3D 预览</div><div id="model"></div><div id="views"><button>正面</button><button>背面</button><button>复位</button></div><small>拖动旋转　·　滚轮缩放</small>';
stage.insertAdjacentHTML('beforeend','<div id="wheelStage" hidden></div>');
const top=main.firstElementChild;top.id='top';
const extra=document.createElement('section');extra.hidden=true;extra.id='hardware';
const status=document.createElement('div');status.id='pageTitle';
panel.append(status);
for(const el of [...main.children])if(el!==top&&el!==nav)panel.append(el);
panel.append(extra);main.append(bank,nav,panel,stage);
bank.id='banks';bank.ariaOrientation='vertical';nav.ariaOrientation='horizontal';
const paths={
 monitor:'M2 12h5l3-8 4 16 3-8h5',
 wheel:'M12 2a10 10 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0M12 2v6m0 8v6M2 12h6m8 0h6M5 5l4 4m6 6 4 4M5 19l4-4m6-6 4-4',
 touch:'M5 10a7 7 0 1 1 14 0 M8 10a4 4 0 1 1 8 0 M10.5 14V9a1.5 1.5 0 0 1 3 0v4l5 1q2 .5 1 3l-2 5h-7l-5-6q-1-3 2-2l3 2z',
 keys:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
 stick:'M12 13v5 M8 18H5l-2 3h18l-2-3h-3 M12 13a5 5 0 1 0 0-10 5 5 0 1 0 0 10',
 trigger:'M5 20V9a5 5 0 0 1 5-5h9v5l-5 2-3 9z M9 9h2',
 gyro:'M12 9a3 3 0 1 0 .01 0 M3 12a9 5 0 1 0 18 0 9 5 0 1 0-18 0 M12 3a5 9 0 1 0 0 18 5 9 0 1 0 0-18',
 power:'M7 5a9 9 0 1 0 10 0 M12 2v10',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7z M13 15h4v4h-4z',
 light:'M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8z M10 21h4',
 rate:'M4 19a10 10 0 1 1 16 0z M12 14l5-6 M6 13h1 M12 6v1',
 chip:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
 edit:'M4 16 16 4l4 4L8 20l-5 1z M13 7l4 4',
 aim:'M12 4a8 8 0 1 0 .01 0M2 12h5m10 0h5M12 2v5m0 10v5',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
 layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
 cube:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5M12 12v10',
 pad:'M6 6h12c3 0 5 12 3 12s-4-3-5-3H8c-1 0-3 3-5 3S3 6 6 6z M6 11h4M8 9v4M15 11h.2M18 9h.2'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
const header=document.querySelector('header>div');
header.querySelector('strong').insertAdjacentHTML('afterbegin',icon('pad'));
header.querySelector('small').textContent='TL3228X  /  V1.15';
header.insertBefore($('syncState'),$('mode'));header.insertBefore($('demo'),$('mode'));
top.hidden=true;
const rail=document.createElement('aside');rail.id='profilesRail';
rail.innerHTML='<div><b>我的配置</b><button type="button" id="profileEdit" title="编辑当前配置外观" aria-label="编辑当前配置外观">'+icon('edit')+'</button></div>';
bank.before(rail);rail.append(bank);
stage.querySelector('.caption').innerHTML=icon('cube')+'<b>手柄预览</b><span id="modelHint">点击部件调节</span>';
stage.querySelector('small').textContent='拖动旋转　·　滚轮缩放';
const symbols=['pad','aim','bolt','layers','stick','gyro'];
const colors=['#087e74','#2364cd','#7355bc','#b45528','#b53f73','#31556e'];
const profileKey='onepad.ui.appearance.v1';
let stored;
try{stored=JSON.parse(localStorage.getItem(profileKey))}catch{}
const styles=Array.from(bank.children,(_,i)=>{
 const v=stored?.[i];
 return {name:typeof v?.name==='string'&&v.name.trim()?v.name.slice(0,12):'配置'+['一','二','三','四'][i],
  symbol:symbols.includes(v?.symbol)?v.symbol:symbols[i],color:colors.includes(v?.color)?v.color:colors[i]}
});
function paintProfiles(){
 [...bank.children].forEach((btn,i)=>{
   const v=styles[i];btn.innerHTML=icon(v.symbol)+'<span></span><small>0'+(i+1)+'</small>';
   btn.querySelector('span').textContent=v.name;btn.style.setProperty('--accent',v.color);
   btn.title=v.name;btn.ariaLabel=v.name;
 })
}
const dialog=document.createElement('dialog');dialog.id='profileDialog';
dialog.innerHTML='<form><h2>配置外观</h2><label>显示名称<input id="profileName" maxlength="12" required></label><fieldset><legend>图标</legend></fieldset><fieldset><legend>颜色</legend></fieldset><p>仅保存在当前浏览器，设备参数不变。</p><div class="row"><button type="button">取消</button><button class="primary">保存外观</button></div></form>';
document.body.append(dialog);
const form=dialog.querySelector('form');
for(const [j,items] of [symbols,colors].entries())items.forEach((v,k)=>{
 const label=document.createElement('label'),name=j?'color':'symbol';
 const title=(j?['青绿','蓝色','紫色','橙色','玫红','深蓝']:['手柄','准星','闪电','图层','摇杆','陀螺仪'])[k];
 label.innerHTML='<input type="radio" name="'+name+'" value="'+v+'" aria-label="'+title+'"><span>'+(j?'<i style="background:'+v+'"></i>':icon(v))+'</span>';
 label.title=title;form.querySelectorAll('fieldset')[j].append(label)
});
$('profileEdit').onclick=()=>{
 const i=$('bank').selectedIndex,v=styles[i];dialog.dataset.index=i;
 $('profileName').value=v.name;form.elements.symbol.value=v.symbol;form.elements.color.value=v.color;
 dialog.showModal();$('profileName').select()
};
form.querySelector('button').onclick=()=>dialog.close();
form.onsubmit=e=>{
 e.preventDefault();const name=$('profileName').value.trim();if(!name)return;
 styles[dialog.dataset.index]={name,symbol:form.elements.symbol.value,color:form.elements.color.value};
 paintProfiles();dialog.close();
 try{localStorage.setItem(profileKey,JSON.stringify(styles))}catch{notice('浏览器存储不可用，配置外观仅本次生效。',true)}
};
const names=['监控','按键','摇杆','扳机','陀螺仪','电源','管理','灯光','回报率','烧录','触摸','轮盘'];
window.sampleOptions=(parent,gyro)=>{
 if(device&&!window.sampleCap)return;
 const row=document.createElement('label'),sel=document.createElement('select');
 row.className='line';row.textContent=gyro?'陀螺仪 ODR':'摇杆位深';
 sel.dataset.sampling=gyro?'imu':'bits';
 const opts=gyro?['1,000 Hz','12.5 Hz','25 Hz','50 Hz','100 Hz','200 Hz','500 Hz','2,000 Hz','4,000 Hz','8,000 Hz','16,000 Hz','32,000 Hz']:['8 bit','9 bit','10 bit','11 bit','12 bit'];
 opts.forEach((label,k)=>sel.add(new Option(label,k)));
 sel.value=gyro?opParams[8]&15:(opParams[8]>>4)&7;
 sel.onchange=()=>{
  opParams[8]=gyro?((opParams[8]&240)|+sel.value):((opParams[8]&143)|(+sel.value<<4));
  document.querySelectorAll('[data-sampling="'+sel.dataset.sampling+'"]').forEach(el=>el.value=sel.value);
  window.syncEdit()
 };
 row.append(sel);parent.append(row)
};
window.refreshLights=()=>{
 if(extra.dataset.page==="9")return;
 if(!window.opModern){extra.innerHTML='<p>灯光和回报率设置需要 V0.8 固件。</p>';return}
 const p=window.opParams;
 extra.innerHTML='<p class="muted">设备级设置 · 四套配置共用</p>';
 function field(k,name,options,min,max,format){
  const row=document.createElement('label'),el=document.createElement(options?'select':'input'),out=document.createElement('output');
  row.className='line';row.textContent=name;el.id='param'+k;
  if(options)options.forEach((v,i)=>el.add(new Option(v,i)));
  else{el.type='range';el.min=min;el.max=max}
  el.value=p[k];row.append(el,out);extra.append(row);
  const paint=()=>{out.value=format?format(p[k]):'';if($('swatch'))$('swatch').style.background='rgb('+p.slice(1,4).join(',')+')'};
  el.oninput=()=>{p[k]=+el.value;paint();window.syncEdit()};paint()
 }
 if(extra.dataset.page==='8'){
   const rates=['自动 · 跟随主循环','50 Hz','100 Hz','125 Hz','250 Hz','500 Hz','1,000 Hz','2,000 Hz','4,000 Hz','8,000 Hz · 125 μs'];
   const supported=!device||window.rateCap;
   field(6,'USB 目标',supported?rates:rates.slice(0,4));
   if(!supported)extra.insertAdjacentHTML('beforeend','<p>升级所连接板的 V0.94 固件，可选最高 8 kHz。</p>');
   else extra.insertAdjacentHTML('beforeend','<div class="rateBox"><small id="rateLink">连接后测量</small><h2 id="reportHz">— Hz</h2><progress max="8000" value="0" id="rateMeter"></progress><p id="inputHz">左侧输入 —　右侧输入 —</p></div>');
   if(!device||window.sampleCap){
     if(!device||window.timingCap){
       extra.insertAdjacentHTML('beforeend','<section class="perfBox"><div class="row"><b>固件处理耗时</b><small class="push" id="perfCount">等待 V1.12 设备</small></div>'+
         '<div class="perfGrid"><div>平均耗时<output id="perfAvg">—</output></div><div>峰值耗时<output id="perfPeak">—</output></div><div>超过 125 μs<output id="perfLate">—</output></div></div>'+
         '<progress id="perfBar" max="125" value="0"></progress><small id="perfSave">保存耗时单独统计</small><small>平均值按采样区间计算。峰值和超时次数从启动或清零起累计，含处理中断。超时不等于 USB 漏报。</small></section>');
     }
     if(!device||window.fastCap){
       const labels=['按键与 ADC 扫描','SPI 六轴读取',role?'进入有线队列':'无线收到的样本','已处理输入','队列丢弃'];
       extra.insertAdjacentHTML('beforeend','<div class="opRates"><div><b>每秒实测</b><b>左侧</b><b>右侧</b></div>'+
          labels.map((name,j)=>'<div><span>'+name+'</span><output id="diag'+(2*j)+'">—</output><output id="diag'+(2*j+1)+'">—</output></div>').join('')+
          '</div><p id="chipInfo" class="muted"></p><p class="muted" id="rateHint">连接后显示各段计数，采样和回报分开统计。</p>');
       if(device&&window.gapCap){
         extra.insertAdjacentHTML('beforeend','<div id="gapStats" class="muted">等待间隔统计…</div><button type="button" id="clearGaps">清零统计</button><small>从开机或清零起累计，包含空闲与断连。间隔并非端到端延迟。</small>');
         $('clearGaps').onclick=()=>action(async()=>{
           const packet=new Uint8Array(47);packet.set([80,1,177]);
           await device.sendFeatureReport(4,packet);window.resetLinkStats();
           if($('gapStats'))$('gapStats').textContent='已清零，等待新数据…';
         });
       }
       const full=document.createElement('button');full.type='button';full.className='primary';full.id='maxSampling';
       full.textContent='采样 32 kHz · USB 8 kHz';
       full.onclick=()=>{
           for(const i of role?[role-1]:[0,1])gyroPage(i)[125]=11;
           p[6]=9;p[8]=(p[8]&240)|11;
           $('param6').value='9';
           document.querySelectorAll('[data-sampling=imu]').forEach(el=>el.value='11');
           if($('imuLimit'))$('imuLimit').value='11';
           window.syncEdit();
       };
       extra.append(full);
     }
     if(!device||window.fastCap)extra.insertAdjacentHTML('beforeend','<p class="muted">每 4 次原始扫描合成一个新输入。32 kHz 按钮同时设置当前配置的陀螺仪 ODR 和读取上限。接收器对左右同时设置。V1.12 双手每侧目标 1,000 包/秒，每包通常 8 点。队列丢弃包含积压时跳过的旧样本。USB 8 kHz 需高速模式。</p>');
     else extra.insertAdjacentHTML('beforeend','<p id="imuHz">陀螺仪新数据 · 等待测量</p><p>旧版使用 8 kHz 输入扫描。升级 V0.97 后可分别检查每段速率。</p>');
   }else extra.insertAdjacentHTML('beforeend','<p>旧版可能重复上报，请升级 V0.95。</p>');
 }else{
   field(0,'灯效',['协议指示','自定义常亮','自定义呼吸','关闭']);
   extra.insertAdjacentHTML('beforeend','<div id="swatch" style="height:34px;border-radius:10px;margin:14px 0"></div>');
   ['红 R','绿 G','蓝 B'].forEach((n,k)=>field(k+1,n,null,0,255,v=>v));
   field(4,'亮度',null,0,100,v=>v+'%');field(5,'呼吸周期',null,5,60,v=>(v/10).toFixed(1)+' 秒');
   extra.insertAdjacentHTML('beforeend','<p class="muted">色条显示自定义颜色。协议模式按 HID 黄、XInput 绿、DS4 蓝自动选色。配对时优先红闪。</p>')
 }
};
const powerBox=document.createElement('div');
$('advanced').after(powerBox);
powerBox.hidden=true;
window.refreshPower=()=>{
 powerBox.replaceChildren();
 if(!role){
   const row=document.createElement('div');row.className='switch';
   for(let i=0;i<2;i++){
     const btn=document.createElement('button');btn.textContent=i?'右手柄':'左手柄';btn.classList.toggle('active',i===side);
     btn.onclick=()=>{side=i;$('hand').value=i;$('hand').onchange();window.refreshPower()};row.append(btn)
   }
   powerBox.append(row)
 }
      if(!device||window.spiCap){
       const current=gyroPage(side);
       powerBox.insertAdjacentHTML('beforeend','<p class="muted">'+(side?'右':'左')+'手柄 · 配置 '+gyroBank(side)+'</p>');
       for(const [k,name,def] of [[126,'空闲后休眠',3],[127,'休眠后软关机',10]]){
          const line=document.createElement('label'),input=document.createElement('select');
          line.className='line';line.textContent=name;input.id='power'+k;
          input.add(new Option('永不',255));
          for(let t=1;t<=254;t++)input.add(new Option(t+' 分钟',t));
          input.value=current[k]||def;
          input.onchange=()=>{current[k]=+input.value;window.syncEdit()};
          line.append(input);powerBox.append(line);
       }
       powerBox.insertAdjacentHTML('beforeend','<p class="muted">按当前侧和配置保存。关闭休眠时，关机从最后活动起算。摇杆下压 PG6 可唤醒两种状态。无线设置由接收器在连接时下发。</p>');
     }

};
function update(i){
 powerBox.hidden=i!==5;if(i===5){$('advanced').hidden=true;window.refreshPower()}
 panel.scrollTop=0;
 window.showSensors?.(i);
 status.textContent=['实时监控','按键映射','摇杆调校','扳机校准','陀螺仪','电源管理','设备与配置备份','灯光指示','回报率','固件烧录','触摸设置','快捷轮盘'][i];
 bank.hidden=false;
 if(i>=7&&i<=9){
   for(const el of panel.children)if(el!==status&&el!==$('msg'))el.hidden=true;
   extra.hidden=false;
   extra.dataset.page=i;if(i===9)window.flashPanel(extra);else window.refreshLights();
 }else extra.hidden=true;
 [...nav.children].forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-selected',i===j)})
 animatePage(i)
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const narrowPanel=matchMedia('(max-width: 760px)');
let lastPage,entrances=[];
function cancelEntrances(){
 for(const animation of entrances)animation.cancel();
 entrances=[];
}
reducedMotion.addEventListener('change',cancelEntrances);
function animatePage(i){
 const previous=lastPage;
 lastPage=i;
 if(previous===i)return;
 animatePanel(+nav.children[i].style.order - +nav.children[previous]?.style.order)
}
window.animateBank=animatePanel;
function animatePanel(delta){
 cancelEntrances();
 if(!delta||reducedMotion.matches||!panel.animate)return;
 // Follow the visual order of tabs, which differs from DOM order.
 const direction=Math.sign(delta);
 const axis=narrowPanel.matches?'X':'Y';
 for(const el of panel.children){
   if(el.hidden||el.id==='msg')continue;
   const title=el===status;
   entrances.push(el.animate([
     {opacity:.35,transform:'translate'+axis+'('+direction*(title?5:10)+'px)'},
     {opacity:1,transform:'none'}
   ],{duration:title?145:205,easing:'cubic-bezier(.2,.75,.25,1)'}));
 }
}
[...nav.children].forEach((b,i)=>{
 b.innerHTML=icon(['monitor','keys','stick','trigger','gyro','power','settings','light','rate','chip','touch','wheel'][i])+names[i];b.style.order=[9,2,1,5,6,10,11,7,8,12,3,4][i];
 const prev=b.onclick;b.onclick=()=>{prev?.();update(i)}
});
nav.onkeydown=e=>{
 const list=[...nav.children].sort((a,b)=>a.style.order-b.style.order);
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const b=list[(list.indexOf(e.target)+(['ArrowDown','ArrowRight'].includes(e.key)?1:list.length-1))%list.length];b.focus();b.click()}
};
paintProfiles();
document.addEventListener('DOMContentLoaded',()=>{
 const track=$('stickLive').querySelector('.track');
 // The initial editor is built before sensors.js creates its preview.
 if($('ringStart')&&$('ringEnd')){
   track.style.setProperty('--lo',(+$('ringStart').value||+$('ringEnd').value)+'%');
   track.style.setProperty('--hi',$('ringEnd').value+'%')
 }
 const calibration=document.createElement('details');
 calibration.id='calibrationTools';calibration.innerHTML='<summary>校准工具</summary>';
 const row=$('beginCal').parentElement;row.before(calibration);
 calibration.append(row,$('guide'),$('calStatus'));
 new MutationObserver(()=>{if($('beginCal').disabled&&window.calSteps?.[side])calibration.open=true})
  .observe($('beginCal'),{attributes:true,attributeFilter:['disabled']});
 const hint=document.createElement('small');hint.textContent='拖动圆环上的控制点调整范围';
 $('extent').after(hint);
 for(const [id,title] of [['ringStart','起点'],['ringEnd','终点']]){
   const handle=document.createElement('i');handle.className=id;handle.title='拖动调整外圈'+title;
   track.append(handle);
   handle.onpointerdown=e=>{
     const slider=$(id);if(!slider||slider.disabled||e.button!==0)return;
     handle.setPointerCapture(e.pointerId);e.preventDefault();
     const rect=track.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
     const radius=ev=>Math.hypot(ev.clientX-cx,ev.clientY-cy)*200/(rect.width-4);
     const offset=+slider.value-radius(e);
     handle.onpointermove=ev=>{
       if(!handle.hasPointerCapture(ev.pointerId)||!slider.isConnected)return;
       const n=Math.round(radius(ev)+offset);
       slider.value=id==='ringStart'?Math.min(n,+$('ringEnd').value):Math.max(n,+$('ringStart').value);
       slider.dispatchEvent(new Event('input',{bubbles:true}))
     };
     handle.onlostpointercapture=()=>handle.onpointermove=null
   }
 }
});
nav.children[2].click();
const box=$('model'),T=window.THREE;
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true,alpha:true})}catch{box.textContent='3D 预览需要 WebGL，请开启浏览器硬件加速。';return}
renderer.setPixelRatio(Math.min(2,devicePixelRatio));box.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,100),rig=new T.Group();
scene.add(rig,new T.HemisphereLight(0xffffff,0x9eacc4,1.85));
for(const [x,y,z,intensity] of [[-4,6,5,2.4],[5,1,-3,2]]){
 const l=new T.DirectionalLight(0xffffff,intensity);l.position.set(x,y,z);scene.add(l)
}
function mesh(parent,geo,color,x,y,z){
 const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.52}));parent.add(m);m.position.set(x,y,z);return m
}
function disk(p,x,y,z,r,h,color){
 const m=mesh(p,new T.CylinderGeometry(r,r,h,48),color,x,y,z);m.rotation.x=Math.PI/2;return m
}
function label(p,x,y,z,str,size){
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d');ctx.font='bold 78px Arial';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(str,64,91);
 const m=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true}));p.add(m);m.position.set(x,y,z)
}
const pads=[],ink=0x182332;
for(let i=0;i<2;i++){
 const p=new T.Group(),sign=i?1:-1;rig.add(p);p.position.x=sign*1.54;p.rotation.z=-sign*.12;
 const shape=new T.Shape();shape.moveTo(-.85,1.60);shape.bezierCurveTo(-.85,2.64,.85,2.64,.85,1.60);shape.lineTo(.78,-1.56);shape.bezierCurveTo(.74,-2.65,-.74,-2.65,-.78,-1.56);shape.closePath();
 for(const [z,d,col] of [[-.47,.35,0x293748],[-.05,.34,0xe0e7f0]]){
 mesh(p,new T.ExtrudeGeometry(shape,{depth:d,bevelSegments:10,bevelThickness:.16,bevelSize:.14,curveSegments:32}),col,0,0,z)
 }
 const y=i?-.73:1.02,ky=i?1.02:-.73;
 disk(p,0,y,.48,.61,.08,ink);disk(p,0,y,.525,.53,.04,0x22c6ac);
 const stick=new T.Group();p.add(stick);
 disk(stick,0,0,.61,.34,.22,ink);const cap=disk(stick,0,0,.77,.46,.16,0x283445);disk(stick,0,0,.86,.37,.025,0x111a27);
 const keys=[cap];
 for(const [k,[x,dy]] of (i?[[0,-.44],[.44,0],[-.44,0],[0,.44]]:[[0,.44],[0,-.44],[-.44,0],[.44,0]]).entries()){
 disk(p,x,ky+dy,.47,.225,.065,0x798696);
 keys.push(disk(p,x,ky+dy,.55,.204,.14,ink));label(p,x,ky+dy,.625,(i?'ABXY':'↑↓←→')[k],.36)
 }
 const shoulder=disk(p,0,2.28,.03,.62,.42,ink);shoulder.scale.z=.45;keys.push(shoulder);
 for(const [k,x] of [-.29,.29].entries()){
 keys[7+k]=disk(p,x,-1.73,.48,.135,.11,ink);label(p,x,-1.73,.54,k?'+':'−',.25);
 const back=disk(p,x,-.45,-.67,.21,.14,ink);back.scale.z=3;keys[k?9:6]=back
 }
 const led=disk(p,0,.16,.47,.055,.06,0x18bba2);led.scale.x=4;
 const trigger=disk(p,0,1.76,-.68,.56,.36,ink);keys[13]=trigger;
 keys.forEach((m,k)=>m.userData.hit={i,k});
 stick.children.forEach(m=>m.userData.hit={i,k:0});
 led.userData.hit={i,k:14};
 pads.push({stick,y,keys,led})
}
let x=-.22,y=-.31,zoom=1,drag,hover,turn;
const ray=new T.Raycaster();
function pick(e){
 const r=box.getBoundingClientRect();
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
 return ray.intersectObject(rig,true).find(h=>!h.object.material.transparent)?.object.userData.hit
}
function highlight(hit){
 if(hover===hit)return;
 hover=hit;last='';box.style.cursor=hit?'pointer':'';
 const labels=['摇杆','↑','↓','←','→','肩键','背键','−','+','背键','','','','扳机','灯光'];
 $('modelHint').textContent=hit?(hit.i?'右手柄 · ':'左手柄 · ')+(hit.i&&hit.k>=1&&hit.k<=4?'ABXY'[hit.k-1]:labels[hit.k]):'点击部件调节'
}
function inspect(hit){
 const {i,k}=hit;
 if(k===14){nav.children[7].click();return}
 if(role&&role!==i+1){$('modelHint').textContent='当前仅连接'+(role===1?'左':'右')+'手柄';return}
 $(i?'right':'left').click();
 nav.children[k===0?2:k===13?3:1].click();
 if(k===0||k===13)return;
 const matrix=$('matrix');matrix.closest('details').open=true;
 const row=matrix.children[k];if(!row)return;
 row.scrollIntoView({block:'center',behavior:reducedMotion.matches?'instant':'smooth'});
 row.querySelector('.keyPick,select:not([hidden])')?.focus({preventScroll:true});
}
box.onpointerdown=e=>{turn=null;drag=[e.clientX,e.clientY,x,y];box.setPointerCapture(e.pointerId)};
box.onpointermove=e=>{
 if(!drag){highlight(pick(e));return}
 const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
 if(!drag[4]&&Math.hypot(dx,dy)<5)return;
 drag[4]=true;highlight(null);y=drag[3]+dx*.01;x=drag[2]+dy*.01
};
box.onpointerup=e=>{const hit=drag&&!drag[4]&&pick(e);drag=null;if(hit)inspect(hit)};
box.onpointercancel=()=>drag=null;box.onpointerleave=()=>highlight(null);
box.onwheel=e=>{e.preventDefault();turn=null;zoom=Math.max(.6,Math.min(2,zoom-e.deltaY*.001))};
[...$('views').children].forEach((b,i)=>b.onclick=()=>{
 const d=[0,Math.PI,-.31][i]-y;
 turn={t:performance.now(),x,y,z:zoom,dx:(i===2?-.22:0)-x,dy:Math.atan2(Math.sin(d),Math.cos(d))};
});
new ResizeObserver(()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();last="";frame(true)}).observe(box);
let last='';
function frame(once){
 if(turn){
   const t=reducedMotion.matches?1:Math.min(1,(performance.now()-turn.t)/340),f=t*t*(3-2*t);
   x=turn.x+turn.dx*f;y=turn.y+turn.dy*f;zoom=turn.z+(1-turn.z)*f;if(t>=1)turn=null
 }
 const key=[x,y,zoom,box.clientWidth,box.clientHeight,usbActive,...window.opParams,...raw.flatMap(r=>[r.x,r.y,r.buttons,r.t])].join();
 if(key!==last){
 last=key;camera.position.z=Math.max(11,11/camera.aspect)/zoom;rig.rotation.set(x,y,0,'YXZ');
 pads.forEach(({stick,y,keys,led},i)=>{
 const r=corrected(raw[i],i);stick.position.set((r.x-128)/680,y-(r.y-128)/680,0);
 keys.forEach((m,k)=>m.material.emissive.setHex((r.buttons>>k)&1?0x00bf94:hover?.i===i&&hover.k===k?0x087e74:0));
 stick.children[2].material.emissive.setHex(hover?.i===i&&hover.k===0?0x07665d:0);
 const p=window.opParams;
 led.material.color.setHex(0x192532);
 led.material.emissive.setHex(p[0]===3?0:p[0]?(p[1]<<16|p[2]<<8|p[3]):[0xffce32,0x1ad989,0x2376ff][usbActive]||0x009580);
 led.material.emissiveIntensity=p[4]/100
 });renderer.render(scene,camera)
 }
 if(once!==true)requestAnimationFrame(frame)
}
frame()
})();


;(()=>{
 let prevPackets=null,prev=null,prevDiag=null,reading=false,history=[];
 let epoch=0,trail=[];
 let lastPerf=null;
 window.resetLinkStats=()=>{
   prevPackets=null;trail=[];epoch++;lastPerf=null;
   if($('perfBar')){
     $('perfBar').value=0;
     for(const k of ['perfAvg','perfPeak','perfLate','perfSave','perfCount'])$(k).textContent='—'
   }
 };
 window.showTiming=(d,a)=>{
   if(!$('perfBar')||a[3]!==0xac)return;
   const v=new DataView(a.buffer,a.byteOffset,a.byteLength),u=k=>v.getUint32(k,true);
   const count=u(4),cycles=u(8)+u(12)*4294967296,mhz=u(40)/1e6;
   if(!mhz)return;
   const prev=lastPerf?.d===d&&count>=lastPerf.count&&cycles>=lastPerf.cycles?lastPerf:null;
   const n=count-(prev?.count||0);
   const avg=n?(cycles-(prev?.cycles||0))/n/mhz:0;
   lastPerf={d,count,cycles};
   const us=x=>x.toFixed(1)+' μs';
   $('perfCount').textContent=count.toLocaleString('en-US')+' 帧';
   $('perfAvg').textContent=n?us(avg):'—';
   $('perfPeak').textContent=count?us(u(16)/mhz):'—';
   $('perfLate').textContent=u(20).toLocaleString('en-US')+' 次';
   $('perfBar').value=Math.min(125,avg);
   $('perfSave').textContent=u(36)?'板载保存 '+u(36)+' 次 · 最近 '+(u(28)/mhz/1000).toFixed(2)+' ms · 最长 '+(u(32)/mhz/1000).toFixed(2)+' ms':'尚无板载保存记录'
 };
 function resetDiag(){
    window.resetLinkStats();
    prevDiag=null;for(const el of document.querySelectorAll('.opRates output'))el.textContent='—';
 }
 window.stageSample=(d,a)=>{
   if(!$('rateHint'))return;
   const view=new DataView(a.buffer,a.byteOffset,a.byteLength);
   const vals=Array.from({length:10},(_,j)=>view.getUint32(4+4*j,true));
   const empty=a[44]===0x99?(a[45]<<8)|(a[43]&240)|(a[41]>>4):null;
   const last=prevDiag;prevDiag={d,vals,empty};
   const dt=last&&((vals[0]-last.vals[0])>>>0);
   if(!dt||dt>4800||d!==last.d)return;
   const n=vals.map((x,i)=>Math.round(((x-last.vals[i])>>>0)*1600/dt));
   for(const [j,k] of [1,2,3,4,5,6,null,null,7,8].entries()){
      if(k)$('diag'+j).textContent=role&&role!==j%2+1?'—':n[k].toLocaleString('en-US');
   }
   if($('chipInfo')&&(a[44]===0x98||a[44]===0x99)){
      $('chipInfo').textContent=[0,1].filter(i=>!role||role===i+1).map(i=>{
        const path=a[41+i*2]&15,id=a[40+i*2];
        return (i?'右':'左')+' · '+(!n[5+i]?'无输入':!path?'等待诊断':'ID 0x'+id.toString(16).padStart(2,'0')+' · '+(['','探测中','启动中','FIFO DMA','直接读取','DMA 回退'][path]||'未知')+(n[3+i]?'':' · 无六轴数据'));
      }).join('　');
   }
   const note=[];
   for(let i=0;i<2;i++){
      if(role&&role!==i+1)continue;
      const hand=i?'右侧':'左侧';
      if(!n[5+i])note.push(hand+'无新输入');
      else if(n[1+i]<30000)note.push(hand+'扫描低于 30 kHz');
      else if(!role&&n[5+i]<n[1+i]*0.24)note.push(hand+'无线到达量偏低');
      else if(n[7+i])note.push(hand+'丢弃约 '+(100*n[7+i]/n[5+i]).toFixed(1)+'%');
   }
   if(empty!==null&&last.empty!=null&&prev?.rate===9){
      const count=Math.round(((empty-last.empty)&65535)*1600/dt);
      note.push('USB 完成时无下一份预备报告 '+count+' 次/秒（不等于漏报）');
   }
   $('rateHint').textContent=note.join('，')||'无线时扫描与 SPI 数值来自手柄计数，USB 完成率看上方。';
 };
 window.clearRate=()=>{prev=null;history=[];resetDiag();if($('rateLink')){$('rateLink').textContent='连接后测量';$('reportHz').textContent='— Hz';$('rateMeter').value=0;$('inputHz').textContent='左侧输入 —　右侧输入 —'}};
 window.rateSample=(d,a)=>{
 const v=new DataView(a.buffer,a.byteOffset,a.byteLength);
 const cur={d,imu:[v.getUint16(42,true),v.getUint16(44,true)],rate:a[41],counts:[24,28,32,36].map(k=>v.getUint32(k,true))};
 const last=prev;prev=cur;
 const dt=last?(cur.counts[3]-last.counts[3])>>>0:0;
 $('rateLink').textContent=(a[40]?'高速 USB · HS':'全速 USB · FS')+' / 游戏报告实测';
 if(!dt||dt>4800||last.d!==d||last.rate!==cur.rate){
   history=[cur];$('reportHz').textContent='测量中…';$('rateMeter').value=0;$('inputHz').textContent='等待新输入帧';return
 }
 if($('imuHz')&&a[47]>=14)$('imuHz').textContent=(a[47]>=15?'SPI 读取 · 左 / 右 ':'陀螺仪新数据 · 左 / 右 ')+cur.imu.map((n,i)=>(((n-last.imu[i])&65535)*1600/dt).toFixed(1)).join(' / ')+' Hz';
 const [hz,l,r]=cur.counts.map((x,i)=>Math.round(((x-last.counts[i])>>>0)*1600/dt));
 $('reportHz').textContent=hz+' Hz';$('rateMeter').value=hz;
 if($('diag6')){
    $('diag6').textContent=role===2?'—':l.toLocaleString('en-US');
    $('diag7').textContent=role===1?'—':r.toLocaleString('en-US');
    history.push(cur);
    while(history.length>2&&((cur.counts[3]-history[1].counts[3])>>>0)>=16000)history.shift();
    const first=history[0],span=(cur.counts[3]-first.counts[3])>>>0;
    const avg=cur.counts.map((x,i)=>Math.round(((x-first.counts[i])>>>0)*1600/span));
    $('inputHz').textContent='近 '+(span/1600).toFixed(1)+' 秒均值 · USB '+avg[0]+' Hz'+
        (role===2?'':'　左 '+avg[1])+(role===1?'':'　右 '+avg[2]);
 }else $('inputHz').textContent='左侧 '+l+' 帧/秒　右侧 '+r+' 帧/秒'
 };
 setInterval(async()=>{
  const d=device;if(!d||busy||reading||!window.rateCap||!$('rateLink')||$('hardware').hidden)return;
  reading=true;
  try{const a=await feature(d,7);if(d===device&&$('rateLink')&&a[47]>=13)window.rateSample(d,a);
     if(d===device&&a[47]>=16&&$('rateHint')){
        try{const b=await feature(d,8);if(d===device)window.stageSample(d,b);
          if(b[47]>=18&&d===device&&$('gapStats')){
            const generation=epoch,diag=await feature(d,9);
            if(b[47]>=22&&$('perfBar')){
              try{
                const perf=await feature(d,11);
                if(d===device&&generation===epoch)window.showTiming(d,perf)
              }catch{if(d===device&&$('perfCount'))$('perfCount').textContent='耗时读取失败'}
            }
            let rf=null;
            if(!role&&b[47]>=19){
              try{const extra=await feature(d,10);if(extra[3]===0xa9)rf=extra}catch{}
            }
            if(generation!==epoch)return;
            if(d!==device||!$('gapStats'))return;
            const v=new DataView(diag.buffer,diag.byteOffset,diag.byteLength);
            const value=i=>v.getUint32(4+i*4,true);
            const gap=i=>value(i)?(value(i)/8).toFixed(3)+' ms':'—';
            const modern=diag[3]===0xa8;
            const lines=['USB 完成最大间隔 '+gap(2)+(modern?' · 超过 5 ms 共 '+value(9)+' 次':'')];
            const now=new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(4,true);
            const last=prevPackets,dt=last&&((now-last.now)>>>0);
            const packets=[value(7)>>>16,value(8)>>>16],loss=[value(3),value(4)];
            const stats=rf&&new DataView(rf.buffer,rf.byteOffset,rf.byteLength);
            const read=k=>stats.getUint32(4+4*k,true);
            const valid=modern&&last?.d===d&&dt>0&&dt<4800;
            const delta=loss.map((x,i)=>valid&&x>=last.loss[i]?x-last.loss[i]:null);
            if(!role){
              lines.unshift('接收器 '+(b[47]>=19?((b[47]>=24?'V1.15':b[47]>=23?'V1.14':b[47]>=22?'V1.12 / 1.13':b[47]>=21?'V1.11':b[47]>=20?'V1.10':'V1.09')+(rf?'':'（扩展统计不可用）')):'V1.08')+' · 缺包率按最近一次采样计算，其余计数自清零起累计');
              if(stats)lines.push('无线 CRC 错误 '+read(0)+' 次 · 重新开启接收失败 '+read(1)+' 次');
              if(delta.some(x=>x>0))lines.push('本次新增缺包 · 左 '+(delta[0]??'—')+' 包 / 右 '+(delta[1]??'—')+' 包');
              if(delta.every(x=>x!==null)){
                trail.push(delta);if(trail.length>60)trail.shift();
              }else trail=[];
            }
            if(modern)prevPackets={d,now,packets,loss};else prevPackets=null;
            if(!role)for(let i=0;i<2;i++){
              const hz=valid?Math.round(((packets[i]-last.packets[i])&65535)*1600/dt):null;
              const over=((value(7+i)>>>8)&255)|((value(5+i)>>>24)<<8);
              const full=modern?value(5+i)&0xffffff:value(5+i);
              const total=valid?((packets[i]-last.packets[i])&65535)+delta[i]:0;
              const percent=total&&delta[i]!==null?(100*delta[i]/total).toFixed(2)+'%':'—';
              const ack=stats&&read(6+i)?(100*read(8+i)/read(6+i)).toFixed(1)+'%':'—';
              const dbm=stats?.getInt8(44+i);
              const detail=stats?'\n最长连续缺包 '+read(2+i)+' 包 · 补按 '+read(4+i)+' 批 · ACK 估计 '+ack+' · RSSI '+(dbm&&hz?dbm+' dBm':'—'):'';
              lines.push((i?'右':'左')+'侧'+(hz===null?'':' '+hz+' 包/秒')+' · 最近 '+(value(7+i)&255)+' 点/包\n最大包间隔 '+gap(i)+(modern?' · 超过 5 ms 共 '+over+' 次':'')+'\n短时缺包估计 '+value(3+i)+' · 队满丢弃 '+full+' 点 · 缺包率 '+percent+detail);
            }
            if(!role&&trail.length){
              lines.push('近 '+trail.length+' 次采样缺包趋势（每格约 1 秒，最高档 ≥ 7 包）');
              for(let i=0;i<2;i++)lines.push((i?'右 ':'左 ')+trail.map(t=>'▁▂▃▄▅▆▇█'[Math.min(7,t[i])]).join(''));
            }
            $('gapStats').style.overflowWrap='anywhere';
            $('gapStats').style.whiteSpace='pre-line';$('gapStats').textContent=lines.join('\n');
          }}
        catch{resetDiag();if($('rateHint'))$('rateHint').textContent='无法读取分段计数，请重新连接设备。'}
     }}
  catch{window.clearRate()}finally{reading=false}
 },1000)
})();

;(()=>{
 const modal=document.createElement('dialog');
 modal.id='keyPicker';
 modal.setAttribute('aria-labelledby','pickTitle');
 modal.innerHTML='<div class="row"><strong id="pickTitle"></strong><button class="push" aria-label="关闭">✕</button></div><div class="pickTabs"></div><div class="pickBoard"></div><div class="row pickFoot"></div>';
 document.body.append(modal);
 const close=modal.querySelector('button'),[,tabs,board,foot]=modal.children;
 close.onclick=()=>modal.close();
 let source;
 const names=window.motionActions;
 const title=n=>(names[n]||'沿用').replace(/^\d+ · /,'');
 function button(parent,label,click){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;parent.append(b);return b
 }
 function key(parent,n,label){
   const b=button(parent,label||title(n),()=>{
     modal.close();
     if(!source.isConnected||source.disabled)return;
     source.value=n;source.dispatchEvent(new Event('change',{bubbles:true}))
   });
   b.dataset.code=n;b.title=title(n);b.ariaLabel=b.title;
   b.classList.toggle('chosen',+source.value===n);return b
 }
 function draw(i){
   [...tabs.children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
   foot.querySelector('.altKey')?.remove();
   if(i===1)key(foot,82,'ISO #').classList.add('altKey');
   if(i===0){const hint=document.createElement('small');hint.className='altKey';hint.textContent=canCurve()?'LT / RT 按下输出满行程，松开恢复实体输入。':'扳机映射需要 V1.11 固件。';foot.append(hint)}
   board.replaceChildren();board.dataset.view=i;
   const shape=document.createElement('div');board.append(shape);
   if(i===0){
     shape.className='padShape';
     shape.innerHTML='<svg viewBox="0 0 600 320"><path fill="#17364e" d="M150 26H450Q534 26 550 109L580 258C592 326 525 332 493 296L415 268H185L107 296C75 332 8 326 20 258L50 109Q66 26 150 26"/></svg>';
     for(const [x,label] of [[23,'LT / L2'],[77,'RT / R2']]){
       const allowed=!!source.querySelector('[value="18"]')&&canCurve();
       const b=allowed?key(shape,x===23?17:18,label):button(shape,label,null);b.disabled=!allowed;b.className='wide';b.style.left=x+'%';b.style.top='-5%';
       if(!allowed)b.title='请使用 V1.11 高级映射'
     }
     for(const [n,x,y,label] of [[6,23,8],[14,77,8],[1,23,34],[9,66,61],[7,50,25,'Home'],[8,41,37,'View'],[16,59,37,'Menu'],[15,50,49,'Share'],[2,34,48],[3,34,74],[4,27,61],[5,41,61],[10,79,47,'A'],[11,86,34,'B'],[12,72,34,'X'],[13,79,21,'Y']]){
       const b=key(shape,n,label);b.style.left=x+'%';b.style.top=y+'%';
       b.className+=' '+([6,14,7,8,16,15].includes(n)?'wide':[1,9].includes(n)?'thumb':'round')
     }
   }else if(i===1){
     shape.className='keyboardShape';
     const codes=str=>Array.from(str,c=>c.charCodeAt(0)-29);
     const labels={81:'\\',83:';',84:"'",85:'`',89:'Caps',102:'Prt',103:'Scr',104:'Pau',105:'Ins',108:'Del',74:'⌫'};
     const section=cls=>{const el=document.createElement('section');el.className=cls;shape.append(el);return el};
     const main=section('typeKeys'),nav=section('navKeys'),num=section('numKeys');
     function row(parent,items){
       const line=document.createElement('div');parent.append(line);
       for(const item of items){
         const [n,w=1]=Array.isArray(item)?item:[item];
         const b=n?key(line,n,labels[n]||title(n).replace(/^(键盘|左|右|小键盘) /,'')):document.createElement('span');
         if(!n)line.append(b);
         b.style.flexGrow=w
       }
     }
     row(main,[73,0,90,91,92,93,[0,.5],94,95,96,97,[0,.5],98,99,100,101]);
     row(main,[85,62,63,64,65,66,67,68,69,70,71,77,78,[74,2]]);
     row(main,[[75,1.5],...codes('QWERTYUIOP'),79,80,[81,1.5]]);
     row(main,[[89,1.75],...codes('ASDFGHJKL'),83,84,[72,2.25]]);
     row(main,[[151,2.25],...codes('ZXCVBNM'),86,87,88,[155,2.75]]);
     row(main,[150,153,152,[76,5],156,157,133,154]);
     for(const keys of [[102,103,104],[105,106,107],[108,109,110],[0],[0,114,0],[112,113,111]])row(nav,keys);
     row(num,[136,137,138,139]);
     const grid=document.createElement('div');grid.className='numberGrid';num.append(grid);
     for(const n of [115,116,117,118,127,128,129,119,124,125,126,121,122,123,120,130,131]){
       const b=key(grid,n,n===115?'Num':title(n).slice(4));
       if(n===119||n===120)b.style.gridRow='span 2';
       if(n===130)b.style.gridColumn='span 2'
     }
   }else{
     shape.className='mouseShape';
     for(const [n,label] of [[160,'左键'],[161,'右键'],[170,'↑'],[162,'中键'],[171,'↓'],[164,'前进'],[163,'后退']])key(shape,n,label)
   }
 }
 function open(s){
   source=s;tabs.replaceChildren();foot.replaceChildren();
   modal.querySelector('strong').textContent=s.ariaLabel||s.parentNode.firstChild.textContent||'选择按键';
   const full=s.options.length>19;
   (full?['手柄','键盘','鼠标']:['手柄']).forEach((name,i)=>button(tabs,name,()=>draw(i)));
   foot.append('当前 · '+title(+s.value));
   key(foot,0,'清除').style.marginLeft='auto';
   if(s.querySelector('[value="255"]'))key(foot,255);
   draw(!full||+s.value===255||+s.value<36?0:+s.value<160?1:2);modal.showModal()
 }
 function bind(s){
   if(s.hidden||!s.matches('#matrix select,.touchAction select,.wheelGroup select[data-code],.stickMapping select,#route17,#route18,#route19,#route20,.basicKeys select'))return;
   const b=document.createElement('button');b.type='button';b.className='keyPick';b.setAttribute('aria-haspopup','dialog');
   const sync=()=>{b.textContent=title(+s.value);b.title=s.ariaLabel||s.parentNode.firstChild.textContent;b.ariaLabel=b.title+' · '+b.textContent};
   if(s.closest('#matrix')){
     const index=s.ariaLabel.slice(-1);
     b.dataset.slot=index;
     if(index==='3'){
       const hz=s.parentNode.querySelector('input');
       if(hz){const wrap=document.createElement('div');wrap.className='repeatHz';hz.before(wrap);wrap.append(hz,'Hz');hz.ariaLabel=hz.title}
     }
   }
   sync();s.hidden=true;s.after(b);s.addEventListener('change',sync);
   b.onclick=e=>{e.preventDefault();e.stopPropagation();open(s)}
 }
 document.querySelectorAll('#panel select').forEach(bind);
 new MutationObserver(records=>{
   for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1){
     if(node.matches('select'))bind(node);else node.querySelectorAll('select').forEach(bind)
   }
   if(modal.open&&!source.isConnected)modal.close()
 }).observe(document.getElementById('panel'),{childList:true,subtree:true})
})();
