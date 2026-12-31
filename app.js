'use strict';
const $=id=>document.getElementById(id), names=[['L3','↑','↓','←','→','L1','L4','Home','View','L5','','轮↑','轮↓','L2'],['R3','A','B','X','Y','R1','R4','Menu','Share','R5','','轮↑','轮↓','R2']];
const blank=()=>({live:false,x:128,y:128,t:0,buttons:0,imu:false,v:Array(6).fill(0)});
const defaults=()=>[0,1].map(i=>[1,2,3,4,5,6,7].map(x=>x+8*i).concat([0,100,0,128,128,0,255,0,0]));
let cfg=defaults(),raw=[blank(),blank()],side=0,tab=0,device=null,sim=false,busy=false,timer,errors=0;
function notice(s,bad=false){$('msg').textContent=s;$('msg').classList.toggle('error',bad)}
function validate(data){
 if(!Array.isArray(data)||data.length!==2)throw Error('需要左右两组参数');
 for(const p of data){
 const min=[0,0,0,0,0,0,0,0,10,0,16,16,0,0,0,0],max=[18,18,18,18,18,18,18,50,200,3,239,239,255,255,3,100];
 if(!Array.isArray(p)||p.length!==16||p.some((x,i)=>!Number.isInteger(x)||x<min[i]||x>max[i])||Math.abs(p[12]-p[13])<10)throw Error('参数越界或扳机行程小于 10');
 }return data
}
const clamp=n=>Math.max(0,Math.min(255,n)),tr=Math.trunc;
function stick(v,c,p,bit){
 const d=v-c,span=d<0?c:255-c,dead=tr(span*p[7]/100);
 if(Math.abs(d)<=dead)return 128;
 const neg=(d<0)!==Boolean(p[9]&bit),extent=neg?128:127;
 let x=tr((Math.abs(d)-dead)*extent/(span-dead));
 if(p[14]&1)x=tr(x*x/extent);
 return clamp(128+tr((neg?-1:1)*x*p[8]/100))
}
let trims=[null,null];
function readTrims(a){
 trims=[8,18].map(off=>{
 const view=new DataView(a.buffer,a.byteOffset,a.byteLength);
 return {bounds:Array.from(a.slice(off,off+4)),bias:[4,6,8].map(j=>view.getInt16(off+j,false))}
 })
}
function corrected(r,i){
 const c=trims[i],p=cfg[i];if(!c||sim||!r.live)return r;
 const axis=(v,j)=>{
 const mid=p[10+j],lo=c.bounds[2*j],hi=c.bounds[2*j+1];
 if(lo>=mid||hi<=mid)return v;
 return clamp(mid+tr((v-mid)*(v<mid?mid:255-mid)/(v<mid?mid-lo:hi-mid)))
 };
 return {...r,x:axis(r.x,0),y:axis(r.y,1),v:r.v.map((x,k)=>k<3?x:x-c.bias[k-3])}
}
function response(t,inner,outer,bend,gain){
 const u=Math.max(0,Math.min(1,(t-inner/100)/(1-(inner+outer)/100)));
 return Math.min(1,(u+bend*u*(1-u)/50)*gain/100)
}

function stickCurveEditor(opts,sample){
 const svg=opts.querySelector('svg'),page=curvePage(side);
 const stored=()=>Array.from({length:7},(_,i)=>[page[2+i*2],page[3+i*2]]);
 const bar=document.createElement('div');bar.className='curveMode row';
 bar.innerHTML='<button aria-pressed="false">启用七点曲线</button><button hidden>重新取样</button><small></small>';
 svg.before(bar);
 const [toggle,reset,info]=bar.children;
 const layer=document.createElementNS(svg.namespaceURI,'g');svg.append(layer);
 layer.innerHTML='<polyline stroke="#008577" stroke-width="2" fill="none"/>'+Array.from({length:7},(_,i)=>'<circle data-i="'+i+'" r="6" stroke="white" stroke-width="1.5" fill="#008577"/>').join('');
 let drag=null;
 function render(){
   const list=page[1]&1?stored():null;
   reset.hidden=!list;toggle.setAttribute('aria-pressed',!!list);
   toggle.disabled=!canCurve();
   toggle.textContent=list?'切回基础曲线':'启用七点曲线';
   opts.querySelectorAll('input').forEach(el=>el.disabled=!!list);
   $('editor').querySelector('[data-k="8"]').disabled=!!list;
   svg.nextElementSibling.hidden=!!list;
   layer.style.display=list?'':'none';svg.firstElementChild.nextElementSibling.style.opacity=list ? .25 : 1;
   info.textContent=!canCurve()?'需要 V1.11 固件':list?'七点直接定义推杆距离和输出，替代基础死区、弯度与灵敏度。':'';
   if(!list)return;
   layer.firstChild.setAttribute('points','8,84 '+list.map(([x,y],i)=>{
     const node=layer.children[i+1],cx=8+x*2.44,cy=84-y*.76;
     node.setAttribute('cx',cx);node.setAttribute('cy',cy);return cx+','+cy
   }).join(' '));
   if(drag!==null)info.textContent=list[drag].join('% → ')+'% · 七点曲线'
 }
 function commit(){page[0]=113;render();changed()}
 reset.onclick=()=>{
   for(let j=0;j<7;j++){
     const x=[8,20,35,50,65,82,100][j];
     page[2+j*2]=x;page[3+j*2]=Math.round(100*sample(x/100))
   }
   page[1]|=1;commit()
 };
 toggle.onclick=()=>{
   if(!(page[1]&1)&&page[14]!==100)return reset.onclick();
   page[1]^=1;commit()
 };
 svg.onpointerdown=e=>{
   if(!e.isPrimary||e.button||!e.target.hasAttribute('data-i'))return;
   e.preventDefault();drag=+e.target.dataset.i;svg.setPointerCapture(e.pointerId);render()
 };
 svg.onpointermove=e=>{
   if(drag===null||!svg.hasPointerCapture(e.pointerId))return;
   const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   const list=stored(),i=drag;
   const x=i===6?100:Math.max(i?list[i-1][0]+6:1,Math.min(list[i+1][0]-6,Math.round((pt.x-8)/2.44)));
   page[2+i*2]=x;page[3+i*2]=Math.max(0,Math.min(100,Math.round((84-pt.y)/.76)));commit()
 };
 svg.onlostpointercapture=svg.onpointercancel=svg.onpointerup=()=>{drag=null;render()};
 render()
}
// Firmware stores centers as bytes and expands them to center * 16 in the ADC domain.
function stickShift(){
 const shift=(window.opParams?.[8]>>4)&7;
 return shift<=4&&(!device||window.sampleCap)?shift:0
}
function stickReading(v,axis){
 const shift=stickShift(),fine=window.adcLive?.[2*side+axis];
 // Report 2 carries the low bits at a slower rate than the live input report.
 if(shift&&device&&fine!=null&&performance.now()-adcTime<650&&(fine>>4)===v)
   return fine>>(4-shift);
 return v<<shift
}
let adcTime=0;
function centerEditor(parent){
 const axes=[10,11].map(k=>parent.querySelector('[data-k="'+k+'"]'));
 const box=document.createElement('div');box.id='fineCenter';
 axes[0].parentNode.before(box);axes.forEach(el=>el.parentNode.hidden=true);
 box.innerHTML='<div class="scope"><i></i></div><div class="centerValues"><b>中心微调</b><span></span><p></p><small></small></div>';
 const scope=box.firstChild,dot=scope.firstChild;
 for(const [label,k,d,name] of [['▲',1,-1,'上'],['▶',0,1,'右'],['▼',1,1,'下'],['◀',0,-1,'左']]){
   const b=document.createElement('button');b.textContent=label;b.ariaLabel='中心向'+name+'微调';
   b.onclick=()=>{
     const el=axes[k],v=el.value;el.value=+v+d;
     if(v!==el.value)el.dispatchEvent(new Event('input',{bubbles:true}))
   };scope.append(b)
 }
 box.update=r=>{
   const shift=stickShift();
   const [x,y]=axes.map(el=>+el.value<<shift);
   const rx=stickReading(r.x,0),ry=stickReading(r.y,1);
   box.querySelector('span').textContent=(8+shift)+' bit · 步进 '+(1<<shift);
   box.querySelector('p').textContent='X '+x+'　Y '+y;
   box.querySelector('small').textContent=r.live?'实时 X '+rx+'　Y '+ry:'等待摇杆输入';
   dot.hidden=!r.live;
   const dx=rx-x,dy=ry-y,f=46/Math.max(12<<shift,Math.hypot(dx,dy));
   dot.style.left=50+dx*f+'%';dot.style.top=50+dy*f+'%'
 };
 box.update(raw[side])
}
function shapeEditor(parent,p){
 if(device&&!window.shapeCap)return;
 const l=window.gyroPage?.(side);if(!l)return;
 const box=document.createElement('div');parent.prepend(box);
 box.innerHTML='<label class="line">外圈轨迹<select id="shapeMode"><option value="native">方圆 · 原始轨迹</option><option value="circle">纯圆形</option></select></label><small id="nativeHint">保留校准后的机械外圈。查看原始轨迹时，内外死区和曲线均设为 0，灵敏度设为 100%。</small><div id="shapeOpts"></div>';
 const mode=$('shapeMode'),opts=$('shapeOpts');
 // Preserve legacy per-axis data until the user edits the response.
 mode.value=!l[101]||(l[103]&128)?'native':'circle';
 let inner=l[101]?l[101]-1:p[7],outer=l[101]?l[102]:0,bend=l[101]?(l[103]&127)-50:p[14]&1?-50:0;
 opts.innerHTML=[['内圈死区',0,50,inner],['外圈死区',0,40,outer],['曲线弯度',-50,50,bend]].map(([n,min,max,v])=>'<label class="line">'+n+'<input type="range" min="'+min+'" max="'+max+'" value="'+v+'"><output></output></label>').join('')+'<svg viewBox="0 0 260 94" style="width:100%;background:#eff5fc;border-radius:10px"><path d="M8 8V84H252 M8 84L252 8" stroke="#a8bbcf" fill="none"/><polyline fill="none" stroke="#008577" stroke-width="3"/></svg><small>横轴为推杆距离，纵轴为输出。负值更细腻，0 线性，正值更灵敏。</small>';
 stickCurveEditor(opts,t=>response(t,inner,outer,bend,p[8]));
 const sliders=[...opts.querySelectorAll('input')];
 function paint(){
   $('nativeHint').hidden=mode.value!=='native';
   for(const k of [7,14])parent.querySelector('[data-k="'+k+'"]').closest('label').hidden=true;
   sliders.forEach((el,j)=>el.nextElementSibling.value=el.value+(j<2?'%':''));
   opts.querySelector('polyline').setAttribute('points',Array.from({length:101},(_,j)=>(8+2.44*j)+','+(84-76*response(j/100,inner,outer,bend,p[8]))).join(' '));
 }
 function save(){
   [inner,outer,bend]=sliders.map(el=>+el.value);
   l[101]=inner+1;l[102]=outer;l[103]=(mode.value==='native'?128:0)+bend+50;
   paint();window.syncEdit();draw();
 }
 mode.onchange=save;sliders.forEach(el=>el.oninput=save);
 parent.querySelector('[data-k="8"]').addEventListener('input',()=>queueMicrotask(paint));paint()
}
function preview(r,p){
 r=corrected(r,cfg.indexOf(p));
 if(!r.live){const d=window.gyroOffset?.(cfg.indexOf(p),r)||[0,0];return [clamp(128+d[0]),clamp(128+d[1]),0]}
 const g=r.imu?p[15]:0;
 const offset=window.gyroOffset?.(cfg.indexOf(p),r)||[tr(r.v[5]*g/4096),tr(r.v[3]*g/4096)];
 const i=cfg.indexOf(p),l=i>=0&&window.gyroPage?.(i);
 if(l&&(l[101]||curvePage(i)[1]&1)&&(!device||window.shapeCap)){
   const axis=(v,j)=>(v-p[10+j])/(v<p[10+j]?p[10+j]:256-p[10+j])*(p[9]&(1<<j)?-1:1);
   const x=axis(r.x,0),y=axis(r.y,1),radius=Math.min(!l[101]||l[103]&128?1:Infinity,Math.hypot(x,y));
   const custom=curveAt(i,0,radius*100);
   const amp=custom===null?response(radius,l[101]-1,l[102],(l[103]&127)-50,p[8]):custom/100;
   const scale=radius?amp/radius:0;
   return [clamp(Math.floor(128+x*128*scale)+offset[0]),clamp(Math.floor(128+y*128*scale)+offset[1]),clamp(tr((r.t-p[12])*255/(p[13]-p[12])))]
 }
 return [clamp(stick(r.x,p[10],p,1)+offset[0]),clamp(stick(r.y,p[11],p,2)+offset[1]),clamp(tr((r.t-p[12])*255/(p[13]-p[12])))]
}
$('cards').innerHTML=names.map((a,i)=>'<article><div class="row"><span class="badge">'+(i?'R':'L')+'</span><h2>'+(i?'右':'左')+'手柄</h2><small class="push" id="status'+i+'"></small></div><div class="row monitor"><div class="scope"><em></em><b></b></div><div class="stats"><div class="line">摇杆 X / Y <output></output></div><div class="line">扳机 <output></output></div><progress max="255"></progress><div class="line">六轴 <output></output></div></div></div><div class="keys">'+a.map(n=>'<span>'+n+'</span>').join('')+'</div></article>').join('');
function draw(){
 window.renderDevice?.();
 window.drawTouch?.();
 document.querySelectorAll('article').forEach((el,i)=>{
 const r=raw[i],p=cfg[i],a=preview(r,p),o=el.querySelectorAll('output'),dot=el.querySelector('b'),ring=el.querySelector('em');
 $('status'+i).classList.toggle('live',r.live);
 $('status'+i).textContent=role&&role!==i+1?'未接入':sim?'模拟数据':r.live?'已连接 · #'+r.seq:'离线';
 dot.style.left=a[0]/2.55+'%';dot.style.top=a[1]/2.55+'%';ring.style.width=ring.style.height=p[7]+'%';
 o[0].value=a[0]+' / '+a[1];o[1].value=Math.round(a[2]/2.55)+'%';o[2].value=r.imu?'在线':'—';el.querySelector('progress').value=a[2];
 el.querySelectorAll('.keys span').forEach((s,k)=>s.classList.toggle('on',!!(r.buttons&(1<<k))));
 });
 $('fineCenter')?.update(raw[side]);window.gyroLiveUpdate?.();window.drawSensors?.();let r=raw[side];
 if($('trigBar')){
 const v=preview(r,cfg[side])[2];$('trigBar').value=v;
 $('trigNow').textContent=!r.live?'等待输入':(cfg[side][14]&2)&&!r.analog?'未收到 PB6 数据':'原始值 '+r.t+'　行程 '+Math.round(v/2.55)+'%';
 }
 if($('raw'))$('raw').textContent=r.live?'原始值　X '+stickReading(r.x,0)+'　Y '+stickReading(r.y,1)+'　扳机 '+r.t:'等待手柄输入';
 if(tab===3)document.querySelectorAll('.imu output').forEach((o,i)=>o.value=r.imu?(corrected(r,side).v[i]/(i<3?4096:32.8)).toFixed(2)+(i<3?' g':' °/s'):'—')
}
const sections=['摇杆调校','按键映射','扳机行程','六轴体感'];
$('tabs').innerHTML=sections.map(s=>'<button>'+s+'</button>').join('');
function triggerPanel(p){
 return '<div><label class="line">扳机类型 <select id="trigType"><option>数字 · PG5</option><option>模拟 · PB6</option></select></label><progress id="trigBar" max="255" style="width:100%"></progress><p id="trigNow"></p><p>松开值 '+p[12]+'　到底值 '+p[13]+'</p><button class="primary" id="trigCapture">确认松开</button> <button id="trigReset">重置行程</button><p role="status" id="trigHint"></p></div>'
}
function setupTrigger(p){
 const analog=!!(p[14]&2),type=$('trigType'),button=$('trigCapture'),hint=$('trigHint');
 let start=null;
 type.selectedIndex=+analog;type.disabled=device&&!window.triggerCap;
 hint.textContent=type.disabled?'升级 V0.91 后可选模拟扳机。':analog?'完全松开扳机，再点击确认松开。':'数字扳机只有松开和按下两个状态，可验证两端。';
 function reset(mode){p[14]=(p[14]&1)|(mode<<1);p[12]=0;p[13]=255;edit();changed()}
 type.onchange=()=>reset(type.selectedIndex);
 $('trigReset').onclick=()=>reset(+analog);
 button.onclick=()=>{
  const r=raw[side];
  if(!device||!r.live||sim||busy||window.triggerPending?.())return notice('请连接设备并等待同步完成。',true);
  if(analog&&!r.analog)return notice('未收到模拟扳机数据，请升级手柄固件。',true);
  if(start===null){
   if(!analog&&r.t!==0){hint.textContent='请先完全松开数字扳机。';return}
   start=r.t;button.textContent='确认到底并保存';hint.textContent='已记录松开值 '+start+'。按到底并保持，再点击确认。';return
  }
  if(Math.abs(start-r.t)<10){hint.textContent='行程不足 10，请按到底再试，或检查接线。';return}
  p[12]=start;p[13]=r.t;edit();changed();$('trigHint').textContent='两端已采集，请等待顶部提示保存完成。'
 }
}
// Keep basic tuning visible and retain disclosure state across hand/bank changes.
const stickSections=new Set();
function groupStick(){
 const fields=$('editor').firstElementChild;
 if(!$('stickMappings'))return;
 function group(name,items){
   const details=document.createElement('details');
   details.innerHTML='<summary>'+name+'</summary>';
   details.open=stickSections.has(name);
   details.ontoggle=()=>{if(details.isConnected)stickSections[details.open?'add':'delete'](name)};
   details.append(...items.filter(Boolean));fields.append(details)
 }
 const mappings=$('stickMappings').parentElement,center=$('fineCenter');
 const direction=fields.querySelector('[data-k="9"]').parentElement;
 const gain=fields.querySelector('[data-k="8"]').parentElement;
 const mode=$('shapeMode');
 if(mode)mode.closest('.line').after(gain);
 group('输出与外圈映射',[mappings]);
 group('方向与中心微调',[direction,center]);
}
function edit(){
 window.gyroRefresh?.();
 const p=cfg[side];
 [...$('tabs').children].forEach((b,i)=>{b.classList.toggle('active',tab===i);b.onclick=()=>{tab=i;edit()}});
 $('left').classList.toggle('active',!side);$('right').classList.toggle('active',!!side);
 $('hint').textContent=['摇杆响应 · 实时预览','映射为 HID 按钮编号','松开与按到底至少相差 10','绕 Z 轴控制 X，绕 X 轴控制 Y'][tab];
 const range=(k,n,l,h,u='')=>'<label class="line">'+n+'<input type="range" data-k="'+k+'" min="'+l+'" max="'+h+'" value="'+p[k]+'"><output>'+p[k]+u+'</output></label>';
 const select=(k,n,list)=>'<label class="line">'+n+'<select data-k="'+k+'">'+list.map((x,j)=>'<option value="'+j+'" '+((k===14?p[k]&1:p[k])===j?'selected':'')+'>'+x+'</option>').join('')+'</select></label>';
 const fields=[
 range(7,'中心死区',0,50,'%')+range(8,'灵敏度',10,200,'%')+range(10,'X 中心',16,239)+range(11,'Y 中心',16,239)+select(9,'方向',['标准','反转 X','反转 Y','反转 X 和 Y'])+select(14,'响应曲线',['线性','平方']),
 names[side].slice(0,7).map((n,i)=>select(i,['PG6','PG0','PG1','PG2','PG3','PG4','PF2'][i]+'　'+n,Array.from({length:17},(_,j)=>j?'按钮 '+j:'禁用'))).join(''),
 triggerPanel(p),
 (!device||window.gyroCap)?'':range(15,'体感增益',0,100)+'<p class="muted">设为 0 关闭。小幅增加后观察摇杆预览。</p>'
 ];
 $('editor').innerHTML='<div class="fields">'+fields[tab]+'</div><div class="row"><code id="raw"></code></div>'+(tab===3?'<div class="imu">'+['AX','AY','AZ','GX','GY','GZ'].map(n=>'<div>'+n+'<output></output></div>').join('')+'</div>':'');
 if(tab===0){
   const fields=$('editor').firstElementChild;
   window.sampleOptions?.(fields,false);shapeEditor(fields,p);centerEditor(fields);
   window.stickOutputEditor?.(fields,side)
 }
 if(tab===2)setupTrigger(p);
 if(tab===0)groupStick();
 $('editor').querySelectorAll('[data-k]').forEach(el=>el.oninput=()=>{
 let k=+el.dataset.k,v=+el.value;
 if(k===12)v=Math.min(v,p[13]-10);if(k===13)v=Math.max(v,p[12]+10);
 if(k===14){p[k]=(p[k]&2)|v;changed();return}
 el.value=p[k]=v;if(el.nextElementSibling)el.nextElementSibling.value=v+([7,8].includes(k)?'%':'');changed()
 });
 draw()
}
function changed(){window.syncEdit?.();draw()}
$('left').onclick=()=>{side=0;$('hand').value=0;edit()};$('right').onclick=()=>{side=1;$('hand').value=1;edit()};
function controls(){
 $('left').disabled=role===2;
 $('right').disabled=role===1;
 $('mode').textContent=device?roles[role]:sim?'模拟模式':'未连接';
 $('connect').textContent=device?'断开连接':'连接设备';
 $('demo').textContent=sim?'停止模拟':'启动模拟';
 $('demo').disabled=busy||!!device;$('connect').disabled=busy;
 $('commit').disabled=busy||!device
}
function simulate(){
 const t=performance.now()/750;
 raw=[0,1].map(i=>{let a=t+i*2;return {live:true,x:Math.round(128+88*Math.cos(a)),y:Math.round(128+72*Math.sin(1.4*a)),t:Math.round(125+125*Math.sin(a)),buttons:1<<(Math.floor(a)%7),imu:true,v:[Math.sin(a)*400,0,4076,Math.sin(a)*900,80,Math.cos(a)*1200]}});draw()
}
function stop(){clearInterval(timer);sim=false;raw=[blank(),blank()];controls();draw()}
$('demo').onclick=()=>{if(sim){stop();notice('模拟已停止。');return}sim=true;simulate();timer=setInterval(simulate,40);controls();notice('模拟模式 · 所有输入均为生成数据，调整只影响网页预览。')};
async function feature(d,id){
 const v=await d.receiveFeatureReport(id),a=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);
 if(a.length<48||a[0]!==id||a[1]!==80||a[2]!==1)throw Error('协议不匹配，请核对 OnePad 驱动和固件版本。');
 return a
}
async function readConfig(d){
 const a=await feature(d,2);
 if(a[47]>=14&&device===d){
   window.adcLive=[35,37,39,41].map(k=>a[k]+256*a[k+1]);
   adcTime=performance.now()
 }
 return validate([Array.from(a.slice(3,19)),Array.from(a.slice(19,35))])
}
function decode(a){
 const v=new DataView(a.buffer,a.byteOffset,a.length);
 return [3,23].map((k,i)=>![161,162].includes(a[k])||a[k+1]!==i?blank():{live:true,analog:!!(a[43+i]&64),seq:a[k+2],buttons:(a[k+3]&127)|((a[43+i]&63)<<7)|((Math.round((a[k+6]-cfg[i][12])*255/(cfg[i][13]-cfg[i][12]))>=128)<<13),x:a[k+4],y:a[k+5],t:a[k+6],imu:!!(a[k+7]&1),touchReady:!!(a[k+7]&128),touch:[(a[k+7]>>1)&7,(a[k+7]>>4)&7],touchMask:(a[k+3]>>7)|((a[43+i]>>6)&2),v:Array.from({length:6},(_,j)=>v.getInt16(k+8+j*2,false))})
}
let role=0,usbActive=-1;
const usbModes=['通用 HID','XInput','DS4'];
function showUSB(n){
 usbActive=n;$('usbLive').textContent=n<0?'等待连接':'当前输出 · '+usbModes[n];
 if(n>=0)$('protocol').selectedIndex=n
}
const roles=['无线接收器','左手柄 USB','右手柄 USB'];
let pending=false;
async function poll(){
 const d=device;if(!d||busy||pending)return;pending=true;
 try{const a=await feature(d,3);
 if(window.wheelCap&&window.wheelLive&&!$('wheelOptions').hidden&&d===device){
   const live=await feature(d,12);if(d===device&&live[3]===213)window.wheelLive?.(live)
 }
 if(window.gyroCap&&tab===3&&!$('gyroChart')?.hidden&&d===device){
  const stats=await feature(d,7);if(d===device)window.gyroStats=stats.slice()
 }
 if(d===device){raw=decode(a);draw();errors=0}}
 catch(e){if(d===device&&++errors>=3){disconnect();notice('读取中断，请检查 USB 连接后重连。',true)}}
 finally{pending=false}
}
async function disconnect(){
 const d=device;device=null;window.timingCap=false;window.fnLayers=null;window.adcLive=null;window.clearRate?.();window.gyroStats=null;window.resetCal?.();trims=[null,null];role=0;showUSB(-1);window.onBoard?.(null);stop();if(d?.opened)await d.close().catch(()=>{})
}
async function action(fn){
 if(busy)return;busy=true;controls();
 try{await fn()}catch(e){notice(e.message||String(e),true)}
 finally{busy=false;controls()}
}
$('connect').onclick=()=>action(async()=>{
 if(device){await window.flushBoard();if(device){await disconnect();notice('已断开，草稿保留。')}return}
 if(!navigator.hid)throw Error('此环境没有 WebHID，请在桌面 Chrome / Edge 的安全上下文中打开。');
 if($('syncState').textContent.includes('离线草稿')&&!confirm('连接后会用设备设置覆盖离线草稿。继续连接吗？如需保留，请取消并在「配置管理」导出 JSON。'))return;
 const [d]=await navigator.hid.requestDevice({filters:[[0x1a86,0xfe0a],[0x1a86,0xfe08],[0x1a86,0xfe09],[0x054c,0x09cc]].map(([vendorId,productId])=>({vendorId,productId,usagePage:0xff42,usage:1}))});
 if(!d)return;
 let detected=0;try{await d.open();const info=await feature(d,2);if(![7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24].includes(info[47])||info[45]>2)throw Error("请使用 OnePad V1.15 固件");detected=info[46];if(detected>2)throw Error('设备角色未知');await readConfig(d);showUSB(info[45])}catch(e){if(d.opened)await d.close();throw e}
 stop();device=d;role=detected;if(role)side=role-1;try{await window.onBoard(d)}catch(e){if(device===d)await disconnect();throw e}if(device!==d)return;errors=0;timer=setInterval(poll,50);
 notice(roles[role]+' · '+usbModes[usbActive]+' 已连接。'+(role?'直连设置只作用于本板 USB 输出。':'无线设置作用于接收器。')+'已自动读取板载配置。')
});
navigator.hid?.addEventListener('disconnect',e=>{if(e.device===device){disconnect();notice('设备已拔出，草稿保留。',true)}});
$('profile').innerHTML=Array.from({length:4},(_,i)=>'<option>配置 '+(i+1)+'</option>').join('');
const key=()=>'onepad.bank.'+$('profile').selectedIndex;
const json=()=>JSON.stringify({format:'onepad-2',hands:validate(cfg),layers:window.exportLayers(),curves:window.exportCurves(),wheels:window.exportWheels()},null,2);
function loadProfile(text){
 if(!text)throw Error('该方案为空。');
 const obj=JSON.parse(text);if(!['onepad-1','onepad-2'].includes(obj?.format))throw Error('无法识别的配置文件。');
 const data=validate(obj.hands);
 if(!canCurve()&&data.some(p=>p.slice(0,7).some(v=>v>16)))throw Error('扳机映射需要 V1.11 固件');
 if(obj.format==='onepad-2')window.importLayers(obj.layers,obj.curves,obj.wheels);cfg=data;edit();changed()
}
$('save').onclick=()=>action(()=>{localStorage.setItem(key(),json());notice('已保存到本机 '+$('profile').value+'。')});
$('load').onclick=()=>action(()=>loadProfile(localStorage.getItem(key())));
const legacy=document.createElement('details');
legacy.innerHTML='<summary>迁移旧版本机方案</summary>';
for(let j=0;j<5;j++){
 const b=document.createElement('button');b.textContent='载入旧方案 '+(j+1);
 b.onclick=()=>action(()=>loadProfile(localStorage.getItem('onepad.v2.'+j)));legacy.append(b)
}
document.querySelector('footer').append(legacy);
$('reset').onclick=()=>{cfg=defaults();edit();changed()};
$('exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json()],{type:'application/json'}));a.download='OnePad-'+$('profile').value+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
$('imp').onclick=()=>$('file').click();
$('file').onchange=()=>action(async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;if(f.size>16384)throw Error('文件过大');loadProfile(await f.text())});
edit();controls();






