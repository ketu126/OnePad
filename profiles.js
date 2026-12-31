(()=>{
const original=['摇杆下压','上 / A','下 / B','左 / X','右 / Y','肩键','L4 / R4','Home / Menu','View / Share','L5 / R5','滚轮按下','滚轮上','滚轮下','扳机过半','摇杆 ↑','摇杆 ↗','摇杆 →','摇杆 ↘','摇杆 ↓','摇杆 ↙','摇杆 ←','摇杆 ↖','摇杆外圈'];
// Display in controller order. Firmware slot 10 is reserved for touch settings.
const buttonOrder=[1,2,3,4, 5,13,0,6,9, 7,8, 11,12];
function sortInputs(select){
 const options=[...select.options],value=select.value;
 // FN and wheel triggers use one-based input IDs. Keep 0 for off.
 options[11].disabled=options[11].hidden=true;
 select.append(...buttonOrder.map(k=>options[k+1]),...options.slice(15));
 select.value=value
}
const actions={0:'无',150:'左 Ctrl',151:'左 Shift',152:'左 Alt',153:'左 Win',154:'右 Ctrl',155:'右 Shift',156:'右 Alt',157:'右 Win',160:'鼠标左键',161:'鼠标右键',162:'鼠标中键',163:'鼠标后退',164:'鼠标前进',170:'滚轮上',171:'滚轮下'};
actions[17]='LT / L2';actions[18]='RT / R2';
const labels=['L3','↑','↓','←','→','L1','Home / PS','View / Share','R3','A / ×','B / ○','X / □','Y / △','R1','Share / 触摸板','Menu / Options'];
labels.forEach((v,i)=>actions[i+1]=(i+1)+' · '+v);
[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890','Enter','Esc','退格','Tab','空格','-','=','[',']','反斜杠','#','分号','引号','反引号',',','.','/','Caps Lock',...Array.from({length:12},(_,i)=>'F'+(i+1)),'Print','Scroll','Pause','Insert','Home','PgUp','Delete','End','PgDn','→','←','↓','↑'].forEach((s,i)=>actions[36+i]='键盘 '+s);
['Num Lock','/','*','-','+','Enter','1','2','3','4','5','6','7','8','9','0','.'].forEach((v,i)=>actions[115+i]='小键盘 '+v);
actions[133]='键盘 Menu';
for(let i=0;i<4;i++)actions[136+i]='键盘 F'+(13+i);
window.motionActions=actions;
const choices=obj=>Object.entries(obj).map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('');
$('hand').innerHTML=choices(['左手柄','右手柄']);$('bank').innerHTML=choices(['配置 1','配置 2','配置 3','配置 4']);$('layer').innerHTML=choices(['主层','FN 层']);
function fresh(l){let p=new Uint8Array(128);for(let k=0;k<7;k++)p[k*4]=l%2?0:255;p[24]=0;p[28]=l<8?7:16;p[32]=l<8?8:15;p[44]=170;p[48]=171;p[97]=90;p[100]=6;return p}
let pages=Array.from({length:16},(_,i)=>fresh(i)),active=[0,0],ready=null;
const hand=()=>+$('hand').value,index=()=>8*hand()+2*active[hand()]+Number($('layer').value);
const say=s=>$('result').textContent=s;
const emptyCurves=()=>Array.from({length:8},()=>new Uint8Array(32));
let curves=emptyCurves();
window.canCurve=()=>!device||window.curveCap;
window.curvePage=i=>curves[4*i+active[i]];
window.curveAt=(i,t,x)=>{
 const page=curvePage(i);
 if(!canCurve()||!(page[1]&(1<<t)))return null;
 const k=2+14*t;
 if(x<=page[k])return t?page[k+1]:x*page[k+1]/page[k];
 for(let j=k+2;j<=k+12;j+=2)if(x<=page[j])
   return page[j-1]+(page[j+1]-page[j-1])*(x-page[j-2])/(page[j]-page[j-2]);
 return page[k+13]
};
function validPage(a){
 if(!Array.isArray(a)||a.length!==32||a.some(n=>!Number.isInteger(n)||n<0||n>255))return false;
 if(!a[0]&&!a[1])return a.every(n=>!n);
 if(a[0]!==113||a[1]>3)return false;
 for(let t=0;t<2;t++){
   const k=2+t*14;
   if(!(a[1]&(1<<t))&&a.slice(k,k+14).every(n=>!n))continue;
   if(!t&&(!a[k]||a[k+12]!==100))return false;
   for(let j=k;j<=k+12;j+=2)if(a[j]>(t?180:100)||a[j+1]>(t?60:100)||(j>k&&a[j]<=a[j-2]))return false
 }
 return true
}
window.exportCurves=()=>[0,1].map(i=>Array.from(curvePage(i)));
window.gyroPage=i=>pages[8*i+active[i]*2];
window.gyroBank=i=>active[i]+1;
function field(parent,row,a,k,opts,max){
 const el=document.createElement(opts?'select':'input');
 if(opts)el.innerHTML=choices(opts);else{el.type='number';el.min=0;el.max=max}
 el.value=a[k];el.onchange=()=>{a[k]=Math.max(0,Math.min(max||255,Math.round(+el.value)));el.value=a[k];syncEdit()};
 if(!opts)el.oninput=()=>{if(el.value!==''&&el.validity.valid)el.onchange()};
 row.append(el);parent.append(row);return el
}
// Commit an entire chord before saving. Wheel saves rebuild the editor.
function outputGroup(group,label,data,offset,save=syncEdit){
 group.dataset.outputs=label;
 group.applyOutputs=values=>{
   data.set(values,offset);
   group.querySelectorAll('select[data-output]').forEach((s,i)=>{
     s.value=values[i];s.dispatchEvent(new Event('input'))
   });
   save()
 }
}
function directionDial(container){
 const rows=[...container.children],count=rows.length,step=2*Math.PI/count;
 const dial=document.createElement('div');dial.className='directionDial';
 container.before(dial);
 dial.innerHTML='<svg viewBox="-120 -120 240 240"><text y="-4">'+count+' 向</text><text y="15">点击改键</text></svg>';
 const svg=dial.firstChild,xy=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r];
 function choose(row){
   rows.forEach(el=>el.hidden=el!==row);
   svg.querySelectorAll('g').forEach((el,j)=>el.setAttribute('aria-pressed',rows[j]===row))
 }
 rows.forEach((row,j)=>{
   const a=step*j,b=a-step/2,c=a+step/2,s=row.querySelector('select');
   const group=document.createElementNS(svg.namespaceURI,'g');
   group.setAttribute('role','button');group.setAttribute('tabindex',0);
   const [x,y]=xy(a,81);
   group.innerHTML='<path d="M'+xy(b,50)+'L'+xy(b,116)+'A116 116 0 0 1 '+xy(c,116)+'L'+xy(c,50)+'A50 50 0 0 0 '+xy(b,50)+'Z"/><text x="'+x+'" y="'+(y-2)+'">'+row.ariaLabel.slice(-1)+'</text><text x="'+x+'" y="'+(y+13)+'"></text>';
   svg.append(group);
   const sync=()=>{
     const name=actions[s.value]||'无',short=name.replace(/^\d+ · |^键盘 /,'').split(' / ')[0];
     group.lastChild.textContent=short.length>5?short.slice(0,4)+'…':short;
     group.setAttribute('aria-label',row.ariaLabel+' · '+name)
   };
   sync();s.addEventListener('change',sync);s.addEventListener('input',sync);
   group.onclick=()=>{choose(row);row.querySelector('.keyPick')?.click()};
   group.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();group.onclick()}}
 });
 choose(rows[0])
}
function stickMapping(parent,p,k){
 const group=document.createElement('div');group.className='stickMapping';
 group.dataset.key=k;group.setAttribute('role','group');group.ariaLabel=original[k];
 if(k!==22){
   const title=document.createElement('b');title.textContent=original[k];group.append(title)
 }
 for(let j=0;j<4;j++){
   const label=document.createElement('label');
   label.textContent=j===3?'连发 Hz':'输出 '+(j+1);
   const el=field(group,label,p,4*k+j,j===3?null:actions,j===3?30:255);
   if(j<3)el.dataset.output=j;
   el.ariaLabel=original[k]+' '+label.firstChild.textContent
 }
 outputGroup(group,original[k],p,4*k);
 parent.append(group)
}
window.stickOutputEditor=(parent,i)=>{
 const box=document.createElement('div');parent.prepend(box);
 box.innerHTML='<label class="line">摇杆输出<select id="stickOutput"><option>模拟摇杆</option><option>四向</option><option>八向</option><option>鼠标光标</option></select></label><label class="line">输出映射层<select id="stickLayer"><option>主层</option><option>FN 层</option></select></label>';
 const layer=$('stickLayer'),output=$('stickOutput');
 const settings=document.createElement('div');settings.id='stickMappings';box.append(settings);
 layer.selectedIndex=+$('layer').value;
 const page=()=>pages[pair(i)+layer.selectedIndex];
 function showMappings(){
   const p=page(),mode=p[96];
   output.selectedIndex=mode;settings.replaceChildren();
   if(mode===1||mode===2){
     const directions=document.createElement('div');directions.id='stickDirections';
     for(let k=14;k<22;k+=mode===1?2:1)stickMapping(directions,p,k);
     settings.append(directions);
     directionDial(directions)
   }else if(mode===3){
     const row=document.createElement('label');row.className='line';row.textContent='鼠标速度';
     field(settings,row,p,100,null,24)
   }
   const ring=document.createElement('div');ring.id='stickRing';
   const supported=!device||window.ringCap;
   const bound=p[93]===0xa9&&p[92]>=p[97]&&p[92]<=100&&p[92]>0?p[92]:100;
   ring.innerHTML=`<div><b>外圈输出范围</b><output for="ringStart ringEnd"></output></div>
     <div class="ringMeter"><i></i></div>
     <div class="ringFeedback"><span>配置 ${active[i]+1} · ${i?'右':'左'}手 · ${layer.selectedIndex?'FN 层':'主层'}</span><b id="ringState">等待输入</b></div>
     <label class="line">起点<input id="ringStart" type="range" min="0" max="100"><output for="ringStart"></output></label>
     <label class="line">终点<input id="ringEnd" type="range" min="1" max="100"><output for="ringEnd"></output></label>
     <small>${supported?'包含两端，离开区间即松开。起点设为 0 关闭。':'当前固件只支持起点，终点固定 100%。请升级 V1.10。'}</small>`;
   const lo=ring.querySelector('#ringStart'),hi=ring.querySelector('#ringEnd');
   const range=ring.querySelector('output'),meter=ring.querySelector('.ringMeter');
   lo.value=p[97];hi.value=supported?bound:100;hi.disabled=!supported;
   function paint(){
     const a=+lo.value,b=+hi.value;
     range.textContent=a?a+'% – '+b+'%':'已关闭';
     for(const el of [lo,hi]){
       el.nextElementSibling.value=el.value+'%';
       el.setAttribute('aria-valuetext',el.value+'%')
     }
     meter.style.setProperty('--lo',(a||b)+'%');
     meter.style.setProperty('--hi',b+'%');
     const track=$('stickLive')?.querySelector('.track');
     if(track){
       track.style.setProperty('--lo',(a||b)+'%');
       track.style.setProperty('--hi',b+'%')
     }
   }
   lo.oninput=hi.oninput=e=>{
     if(+lo.value>+hi.value){
       if(e?.target===hi)lo.value=hi.value;else hi.value=lo.value
     }
     p[97]=+lo.value;
     if(supported){p[92]=+hi.value;p[93]=0xa9}
     paint();syncEdit();draw()
   };
   stickMapping(ring,p,22);settings.prepend(ring);paint();
   window.drawSensors?.();
   settings.insertAdjacentHTML('beforeend','<small>同一行的三个输出可同时触发，连发设为 0 时关闭。</small>')
 }
 showMappings();
 layer.onchange=()=>{
   $('layer').value=layer.selectedIndex;
   showMappings();render()
 };
 output.onchange=()=>{page()[96]=output.selectedIndex;showMappings();syncEdit();draw()}
};
const emptyWheels=()=>Array.from({length:16},()=>new Uint8Array(96));
let rings=emptyWheels(),wheelSlot=0,sectorIndex=0;
const glyphs=['','★','◆','●','▲','♥','✚','⚡','◎','☰','◀','▶','↻','✓','✕','✦'];
const goodRing=w=>w.length===96&&Array.from(w).every(n=>Number.isInteger(n)&&n>=0&&n<=255)
 &&w[0]<=16&&w[0]!==11&&([4,6,8,12,16].includes(w[1])||(!w[1]&&!w[0]))
 &&w[2]<=2&&w[3]<=1&&w[4]<=50&&w[5]<=200&&w[6]<=2&&w[7]<=16&&w[7]!==11
 &&w[8]<6&&w[9]<6&&(!w[0]||w[6]!==2||(w[7]&&w[7]!==w[0]));
window.exportWheels=()=>[0,1].flatMap(i=>[0,1].map(j=>Array.from(rings[pair(i)+j])));
function wheelEditor(){
 const box=$('wheelOptions'),stage=$('wheelStage');
 window.wheelLive=null;
 if(!box||box.hidden||!stage)return;
 box.replaceChildren();stage.replaceChildren();
 if(device&&!window.wheelCap){box.textContent='轮盘需要 V1.15 固件。';return}
 const h=hand(),id=pair(h)+wheelSlot,w=rings[id].slice();
 if(!w[1])w.set([0,8,0,1,24,100,0,1,2,0,12]);
 const n=w[1];if(sectorIndex>=n)sectorIndex=0;
 const triggers=['关闭',...names[h].slice(0,14),'触摸 T1','触摸 T2'];
 const bar=document.createElement('div');bar.className='switch';
 for(let j=0;j<2;j++){
   const b=document.createElement('button');b.textContent='轮盘 '+(j+1);b.classList.toggle('active',j===wheelSlot);
   b.onclick=()=>{wheelSlot=j;sectorIndex=0;wheelEditor()};bar.append(b)
 }
 box.append(bar);
 function commit(){
   if(w[0]&&w[0]===rings[id^1][0]){notice('两个轮盘需要不同的呼出键',true);wheelEditor();return}
   if(w[6]===2&&(!w[7]||w[7]===w[0]))w[7]=w[0]===1?2:1;
   rings[id].set(w);syncEdit();wheelEditor()
 }
 function line(label,k,items,min,max,unit=''){
   const row=document.createElement('label');row.className='line';row.textContent=label;
   const s=document.createElement(items?'select':'input');s.ariaLabel=label;if(items===actions)s.dataset.code='1';
   if(items){s.innerHTML=choices(items);if(items===triggers){if(k===7){s.options[0].disabled=true;s.options[w[0]].disabled=true}sortInputs(s)}}
   else{s.type='range';s.min=min;s.max=max}
   s.value=w[k];row.append(s);box.append(row);
   if(!items){const o=document.createElement('output');o.value=w[k]+unit;row.append(o);s.oninput=()=>o.value=s.value+unit}
   s.onchange=()=>{
     w[k]=+s.value;
     if(k===2&&w[k]){w[8]=w[k]===1?0:2;w[9]=w[k]===1?1:0}
     if((k===8||k===9)&&w[8]%3===w[9]%3){notice('水平和垂直不能使用同一根轴',true);wheelEditor();return}
     commit()
   };return row
 }
 line('呼出键',0,triggers);
 line('选择方式',2,['摇杆','体感 · 倾斜','体感 · 鼠标']);
 line('游戏悬浮窗',3,['隐藏 · 盲操','显示']);
 line('分区数量',1,{4:'4 向',6:'6 向',8:'8 向',12:'12 向',16:'16 向'});
 line('确认方式',6,['松开呼出键','进入分区','按键确认']);
 if(w[6]===2)line('确认键',7,triggers);
 const group=document.createElement('section');group.className='wheelGroup';
 group.innerHTML='<b>第 '+(sectorIndex+1)+' 区 · 同时输出</b>';box.append(group);
 for(let j=0;j<3;j++){
   const row=line('输出 '+(j+1),16+sectorIndex*3+j,actions);
   row.querySelector('select').dataset.output=j;group.append(row)
 }
 outputGroup(group,'轮盘 '+(wheelSlot+1)+' · 第 '+(sectorIndex+1)+' 区',w,16+sectorIndex*3,commit);
 group.append(line('标记',64+sectorIndex,glyphs.map(v=>v||'按键名称')));
 line('中心取消区',4,null,0,50,'%');line('停留时间',10,null,0,200,' ms');
 if(w[2]){
   line('灵敏度',5,null,1,200,'%');
   const axes=['X','Y','Z','−X','−Y','−Z'];
   line('水平轴',8,axes);line('垂直轴',9,axes)
 }
 const help=document.createElement('p');help.className='muted';
 help.textContent='按住呼出键，用同侧手柄选择。回中取消。轮盘优先占用呼出键。显示时请运行驱动目录的 OnePadWheel.exe，使用无边框窗口。';
 box.append(help);
 const ns='http://www.w3.org/2000/svg';
 function svg(tag,props,text){
   const e=document.createElementNS(ns,tag);for(const k in props)e.setAttribute(k,props[k]);
   if(text)e.textContent=text;return e
 }
 const dial=svg('svg',{viewBox:'-225 -225 450 450'});stage.append(dial);
 const dot=svg('circle',{r:7,fill:'#12c6ac',stroke:'white','stroke-width':2,'pointer-events':'none'});
 window.wheelLive=a=>{
   const live=a[4]===id+1&&a[6]===n;
   [...dial.querySelectorAll('g')].forEach((v,j)=>v.classList.toggle('tracking',live&&a[5]===j+1));
   if(live){dot.setAttribute('cx',(a[7]-128)*1.24);dot.setAttribute('cy',(a[8]-128)*1.24);dial.append(dot)}
   else dot.remove()
 };
 const pt=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r],step=2*Math.PI/n;
 for(let j=0;j<n;j++){
   const a=j*step,l=a-step/2+.009,u=a+step/2-.009;
   const g=svg('g',{role:'button',tabindex:0,'aria-label':'编辑第 '+(j+1)+' 区',class:j===sectorIndex?'picked':''});
   g.append(svg('path',{d:'M'+pt(l,84)+' L'+pt(l,214)+' A214 214 0 0 1 '+pt(u,214)+' L'+pt(u,84)+' A84 84 0 0 0 '+pt(l,84)+'Z'}));
   const [x,y]=pt(a,149),keys=Array.from(w.slice(16+3*j,19+3*j)).filter(Boolean);
   const name=glyphs[w[64+j]]||(actions[keys[0]]||'无').replace(/^\d+ · |^键盘 /,'').split(' / ')[0];
   g.append(svg('text',{x,y:y-11,class:'sectorNo'},String(j+1).padStart(2,'0')),svg('text',{x,y:y+12,'font-size':n>12?12:15},name.slice(0,n>12?4:7)+(keys.length>1?'+':'')));
   g.onclick=()=>{sectorIndex=j;wheelEditor()};
   g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();g.onclick()}};
   dial.append(g)
 }
 dial.append(svg('text',{x:0,y:-5,'font-size':18},(h?'右':'左')+' · 轮盘 '+(wheelSlot+1)),svg('text',{x:0,y:19,'font-size':13},'点击分区改键'));
}
function render(){
 wheelEditor();
 window.gyroRefresh?.();
 const touch=!device||window.touchCap;
 const pins=['PG6','PG0','PG1','PG2','PG3','PG4','PF2',hand()?'PG7':'PF6',hand()?'PF6':'PG7','PF3','','PF4','PF5',cfg[hand()][14]&2?'PB6':'PG5'];
 const list=original.map((v,k)=>k<14?(names[hand()][k]+'  '+pins[k]):v);
 const id=index(),p=pages[id],main=pages[id&~1];
 $('profile').selectedIndex=active[hand()];
 if(document.querySelector('footer h3'))document.querySelector('footer h3').textContent='配置'+['一','二','三','四'][active[hand()]]+' · 备份与恢复';
 $('bank').value=active[hand()];$('duplicate').disabled=!(id&1);
 $('options').innerHTML='';$('matrix').innerHTML='';
 for(const [title,a,k,opts,max] of [['FN 键（两层共用）',main,98,['关闭',...list.slice(0,14),...(touch?['触摸 T1','触摸 T2']:[])]],['FN 方式',main,99,['按住进入','松开切换']]]){
  const row=document.createElement('label');row.className='line';row.textContent=title;
  const select=field($('options'),row,a,k,opts,max);
  if(k===98)sortInputs(select)
 }
 const area=$('touchOptions');
 area.replaceChildren();window.drawTouch=null;
 if(!touch)area.textContent='触摸功能需要 V1.15 或更新的固件。';
 if(touch){
   const box=document.createElement('section');box.className='touchPanel';
   box.innerHTML='<b>电容触摸</b><p>上电时松开触摸片。阈值越小越灵敏，两层共用。设为 FN 的触摸键优先切层。</p>';
   area.append(box);
   const meters=[0,1].map(j=>{
     const name='T'+(j+1)+' · PA'+(4+j);
     const part=document.createElement('div');
     part.innerHTML='<strong>'+name+'</strong><output></output><progress max="7" value="0"></progress>';
     box.append(part);
     const row=document.createElement('label');row.className='line';row.textContent='触摸阈值';
     const slider=document.createElement('input');slider.type='range';slider.min=1;slider.max=7;slider.ariaLabel=name+' 阈值';
     const value=document.createElement('b');slider.value=main[42]===116&&main[40+j]?main[40+j]:3;value.textContent=slider.value;
     slider.oninput=()=>{if(main[42]!==116){main[40]=main[41]=3;main[42]=116}
       main[40+j]=+slider.value;value.textContent=slider.value;syncEdit()};
     row.append(slider,value);part.append(row);
     const action=document.createElement('label');action.className='line touchAction';action.textContent=(id&1?'FN 层':'主层')+'输出';
     field(part,action,p,94+j,actions).ariaLabel=name+' 输出';
     return [part.querySelector('output'),part.querySelector('progress')]
   });
   window.drawTouch=()=>{
    const r=raw[hand()];
    meters.forEach(([o,m],j)=>{
      const level=r.touchReady?r.touch[j]:0;
      if(m.value!==level)m.value=level;
      const s=!r.live?'等待连接':!r.touchReady?'等待校准或升级':level+' / 7 · '+(r.touchMask&(1<<j)?'触摸中':'松开');
      if(o.value!==s)o.value=s
    })
   };window.drawTouch()
 }
 for(const k of buttonOrder){
  const title=list[k],row=document.createElement('label'),caption=document.createElement('span');
  row.dataset.button=k;caption.textContent=names[hand()][k];
  if([5,7,11].includes(k))row.classList.add('groupStart');
  const pin=document.createElement('small');pin.className='pin';pin.textContent=pins[k];caption.append(pin);
  caption.style.gridColumn='1/-1';row.append(caption);
  for(let j=0;j<3;j++){
    const el=field($('matrix'),row,p,4*k+j,k<7&&!j?{...actions,255:'沿用'}:actions);
    el.ariaLabel=title+' 输出 '+(j+1);el.dataset.output=j
  }
  field($('matrix'),row,p,4*k+3,null,30).title='连发 Hz';
  outputGroup(row,(hand()?'右手柄':'左手柄')+' · '+names[hand()][k],p,4*k)
 }
}
$('hand').onchange=$('layer').onchange=render;
// FN bytes 104..119 hold the dormant basic profile. The running bank uses
// feature 2, so firmware-side calibration is captured when leaving a bank.
let baseline=defaults();
function pair(i){return 8*i+2*active[i]}
function refreshProfile(){render();edit();window.refreshPower?.();changed()}
$('bank').onchange=()=>{
 const target=+$('bank').value,previous=active[side];
 if((role?[role-1]:[0,1]).every(i=>active[i]===target))return;
 for(const i of role?[role-1]:[0,1]){
    if(active[i]===target)continue;
    for(let slot=0;slot<4;slot++){
       const fn=pages[8*i+slot*2+1];
       if(slot!==active[i]&&fn[120]===79&&fn[121]===80&&fn[122]===1)continue;
       fn.set(slot===active[i]?cfg[i]:baseline[i],104);fn.set([79,80,1],120);
    }
    active[i]=target;
    const dest=pages[pair(i)+1];
    cfg[i]=dest[120]===79&&dest[121]===80&&dest[122]===1?Array.from(dest.slice(104,120)):baseline[i].slice();
 }
 refreshProfile();window.animateBank?.(target-previous)
};
window.exportLayers=()=>[0,1].map(i=>[Array.from(pages[pair(i)]),Array.from(pages[pair(i)+1].slice(0,104))]);
window.importLayers=(layers,custom=[[...new Uint8Array(32)],[...new Uint8Array(32)]],savedWheels)=>{
 if(savedWheels&&(!Array.isArray(savedWheels)||savedWheels.length!==4||!savedWheels.every(a=>Array.isArray(a)&&goodRing(a))))throw Error('轮盘备份无效');
 if(savedWheels&&device&&!window.wheelCap&&savedWheels.some(a=>a[0]))throw Error('轮盘需要 V1.15 固件');
 if(!Array.isArray(layers)||layers.length!==2||layers.some(pair=>!Array.isArray(pair)||pair.length!==2||pair.some((a,j)=>!Array.isArray(a)||a.length!==(j?104:128)||a.some(n=>!Number.isInteger(n)||n<0||n>255)||a[96]>3||a[98]>(device&&!window.touchCap?14:16)||a[100]>24||(!j&&a[104]===92&&(a[106]>60||a[107]>60||a[114]>200||a[115]>5||a[116]>5)))))throw Error('方案数据无效');
 if(!Array.isArray(custom)||custom.length!==2||!custom.every(validPage))throw Error('七点曲线数据无效');
 if(!canCurve()&&(custom.some(a=>a[1])||layers.some(pair=>pair.some(a=>a.some((v,j)=>(j<92&&j%4<3||j>=121&&j<=124)&&[17,18].includes(v))))))throw Error('此方案需要 V1.11 固件');
 if(savedWheels)savedWheels.forEach((a,j)=>rings[pair(j>>1)+(j&1)].set(a));
 for(let i=0;i<2;i++)curvePage(i).set(custom[i]);
 for(let i=0;i<2;i++)layers[i].forEach((a,j)=>pages[pair(i)+j].set(a));
 render();window.refreshPower?.()
};
$('duplicate').onclick=()=>{pages[index()].set(pages[index()-1].slice(0,104));render();syncEdit()};
$('blankLayer').onclick=()=>{const old=pages[index()];pages[index()]=fresh(index());pages[index()].set(old.slice(101),101);render();syncEdit()};
async function exchange(d,cmd,l=0,b=0,p){
 const v=new Uint8Array(47);v.set([80,1,cmd,l,b]);if(p)v.set(p,5);
 await d.sendFeatureReport(4,v);const a=await feature(d,4);
 if(![7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24].includes(a[47])||a[4]!==l||a[5]!==b)throw Error('设备响应异常，请核对 V0.7～V1.15 固件');
 return a
}
function task(fn){return action(async()=>{
 const d=device;
 try{if(!d)throw Error('请先连接 V0.7～V1.15 设备');$('advanced').inert=true;await fn(d)}
 catch(e){say(e.message);throw e}finally{$('advanced').inert=false}
})}
let session=null;window.triggerPending=()=>session?.dirty;
window.opParams=[0,32,210,160,65,20,0,8,0];
window.opModern=true;
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function status(text,state=''){
 $('syncState').textContent=text;$('syncState').dataset.state=state;say(text)
}
function snapshot(){
 return {rings:rings.map(a=>a.slice()),curves:curves.map(a=>a.slice()),base:validate(cfg).flat(),layers:pages.map(p=>p.slice()),global:[...active,$('protocol').selectedIndex,...(window.opModern?window.opParams:[])]}
}
function guard(q){
 if(session!==q||q.d!==device)throw Error('设备已断开')
}
window.onBoard=async d=>{
 const lost=session?.dirty;clearTimeout(session?.timer);session=null;ready=null;
 $('hand').disabled=!!role;$('hand').value=role?role-1:side;
 if(!d){if(lost)status('连接已断开 · 修改未确认保存','error');else status('离线预览');render();return}
 const q=session={d,version:0,dirty:false,flash:false};
 status('正在同步板载配置…');
 const areas=[$('banks'),$('gyroTools'),$('gyroChart'),$('hardware'),$('advanced'),$('editor'),document.querySelector('footer')];
 areas.forEach(el=>el.inert=true);
 try{
 const params=await readConfig(d);guard(q);
 const g=(await exchange(d,1,16)).slice(),all=[];
 for(let l=0;l<16;l++){
   const p=new Uint8Array(128);
   for(let b=0;b<4;b++){guard(q);p.set((await exchange(d,1,l,b)).slice(6,38),b*32)}
   all.push(p)
 }
 guard(q);
 if(g[6]>3||g[7]>3||g[28]>2)throw Error('设备配置无效');
 const loaded=emptyCurves();
 if(g[47]>=21)for(let i=0;i<8;i++){
   guard(q);const reply=await exchange(d,1,17+i);guard(q);
   loaded[i].set(reply.slice(6,38));
   if(!validPage(Array.from(loaded[i])))throw Error('读取七点曲线失败')
 }
 const wheelData=emptyWheels();
 window.wheelCap=g[47]>=24;
 if(window.wheelCap)for(let j=0;j<16;j++){
   for(let b=0;b<3;b++){guard(q);wheelData[j].set((await exchange(d,1,25+j,b)).slice(6,38),b*32)}
   if(!goodRing(wheelData[j]))throw Error('轮盘参数无效')
 }
 guard(q);rings=wheelData;
 curves=loaded;window.touchCap=g[47]>=23;window.timingCap=g[47]>=22;window.curveCap=g[47]>=21;
 window.ringCap=g[47]>=20;window.gapCap=g[47]>=18;window.shapeCap=g[47]>=17;window.fastCap=g[47]>=16;window.spiCap=g[47]>=15;window.sampleCap=g[47]>=14;window.rateCap=g[47]>=13;window.routeCap=g[47]>=12;window.gyroCap=g[47]>=11;window.triggerCap=g[47]>=10;window.opModern=g[47]>=8;window.updateCal(g);
 if(window.opModern)window.opParams=Array.from(g.slice(29,window.sampleCap?38:37));
 readTrims(g);showUSB(g[45]);$('protocol').selectedIndex=g[28];pages=all;active=[g[6],g[7]];cfg=params;baseline=params.map(a=>a.slice());window.refreshLights?.();window.refreshPower?.();
 edit();render();q.last=snapshot();ready=d;status('已同步板载配置','ok')
 }finally{areas.forEach(el=>el.inert=false)}
};
function queue(q,delay){
 clearTimeout(q.timer);
 q.timer=setTimeout(()=>{
   if(q!==session)return;
   if(busy){queue(q,60);return}
   action(()=>sync(q,false))
 },delay)
}
function syncEdit(){
 if(!device||ready!==device){if(!device)status('离线草稿 · 未写入设备');return}
 const q=session;q.dirty=true;q.version++;q.due=Date.now()+1200;
 status('正在同步…');queue(q,100)
}
window.syncEdit=syncEdit;
$('protocol').onchange=syncEdit;
async function sync(q,force){
 guard(q);clearTimeout(q.timer);
 const {d,last,version}=q;
 try{
 const next=snapshot();
 if(!equal(next.base,last.base)){
   const v=new Uint8Array(47);v.set([80,1,...next.base]);
   await d.sendFeatureReport(2,v);guard(q);
   if(!equal((await readConfig(d)).flat(),next.base))throw Error('基础设置校验失败');
   last.base=next.base;q.flash=true
 }
 for(let l=0;l<16;l++){
   const p=next.layers[l];if(equal(p,last.layers[l]))continue;
   for(let b=0;b<4;b++){guard(q);await exchange(d,2,l,b,p.slice(b*32,b*32+32))}
   for(let b=0;b<4;b++){
     guard(q);const a=await exchange(d,1,l,b);
     if(!equal(a.slice(6,38),p.slice(b*32,b*32+32)))throw Error('映射校验失败')
   }
   last.layers[l]=p;q.flash=true
 }
 guard(q);
 if(window.curveCap)for(let i=0;i<8;i++){
   const a=next.curves[i];if(equal(a,last.curves[i]))continue;
   if(!validPage(Array.from(a)))throw Error('曲线点超出范围');
   guard(q);await exchange(d,2,17+i,0,a);guard(q);
   const check=await exchange(d,1,17+i);guard(q);
   if(!equal(check.slice(6,38),a))throw Error('板载曲线校验失败');
   last.curves[i]=a;q.flash=true
 }
 if(window.wheelCap)for(let j=0;j<16;j++){
   const a=next.rings[j];if(equal(a,last.rings[j]))continue;
   if(!goodRing(a))throw Error('轮盘参数无效');
   for(let b=0;b<3;b++){guard(q);await exchange(d,2,25+j,b,a.slice(b*32,b*32+32))}
   for(let b=0;b<3;b++){
     guard(q);const check=await exchange(d,1,25+j,b);
     if(!equal(check.slice(6,38),a.slice(b*32,b*32+32)))throw Error('轮盘回读失败')
   }
   last.rings[j]=a;q.flash=true
 }
 if(!equal(next.global,last.global)){
   const p=new Uint8Array(32);p.set(next.global.slice(0,2));p.set(next.global.slice(2),22);
   await exchange(d,2,16,0,p);guard(q);
   const g=await exchange(d,1,16);
   if(!equal([g[6],g[7],g[28],...(window.opModern?g.slice(29,window.sampleCap?38:37):[])],next.global))throw Error('协议或配置校验失败');
   last.global=next.global;q.flash=true
 }
 guard(q);
 if(q.version!==version){queue(q,60);return}
 if(!q.flash&&!force){q.dirty=false;status('已同步','ok');return}
 if(!force&&Date.now()<q.due){
   status('已同步 · 等待自动保存');queue(q,q.due-Date.now());return
 }
 // RAM is already verified. Wait for quiet hands before an automatic erase.
 // Explicit save/disconnect and USB mode changes retain their original path.
 const switching=next.global[2]!==usbActive;
 if(!force&&!switching&&window.timingCap){
   const perf=await feature(d,11);guard(q);
   if(perf[3]!==0xac)throw Error('无法读取输入活动状态');
   if(q.version!==version){queue(q,60);return}
   if(perf[44]){
     status('已同步 · 停止操作后保存','pending');queue(q,400);return
   }
 }
 if(switching)document.querySelector('main').inert=true;
 status('正在保存到板载存储…');
 await exchange(d,3);
 for(let i=0;i<40;i++){
   await new Promise(r=>setTimeout(r,60));guard(q);
   const s=await feature(d,4);guard(q);
   if(s[3]===3)break;
   if(s[3]!==2)continue;
   q.flash=false;
   if(s[45]!==next.global[2]){
     q.dirty=false;const msg='保存成功，USB 即将切换为 '+usbModes[next.global[2]]+'。请重新连接并授权。';
     await disconnect();say(msg);notice(msg);return
   }
   if(q.version!==version){queue(q,60);return}
   q.dirty=false;status('已保存到板载存储','ok');return
 }
 throw Error('未确认板载保存')
 }catch(e){if(session===q){q.dirty=true;status(e.message+' · 请点立即保存重试','error')}throw e}finally{document.querySelector('main').inert=false}
}
window.flushBoard=async()=>{
 if(session?.dirty){await sync(session,true);if(session?.dirty)throw Error('仍有修改正在同步')}
};
$('commit').onclick=()=>action(()=>sync(session,true));
window.addEventListener('beforeunload',e=>{if(session?.dirty){e.preventDefault();e.returnValue=''}});
window.confirmCal=()=>task(async d=>{
 const target=hand(),expected=window.calSteps[target];
 if(!raw[target].live||!window.canConfirm)throw Error('请连接已升级 V0.9 的设备');
 if(![1,4,5].includes(expected))return;
 if(expected===5&&!raw[target].imu)throw Error('请检查陀螺仪连接');
 const a=await exchange(d,7,target,0,[expected]);
 if(device===d)window.updateCal(a)
});
for(const [id,cmd] of [['calJoy',4],['calGyro',5],['cancelCal',6]])$(id).onclick=()=>task(async d=>{
 if(cmd!==6&&(!raw[hand()].live||(cmd===5&&!raw[hand()].imu)))throw Error('请检查手柄和传感器连接');
 if(cmd!==6&&session?.dirty)throw Error('请等待参数保存后再校准');
 const target=hand();const reply=await exchange(d,cmd,target);if(d!==device)return;window.updateCal(reply);
 if(session)session.calSide=cmd===6?null:target;say(cmd===6?'已取消校准':'校准完成后自动同步。')
});
setInterval(async()=>{
 const d=device;if(!d||busy||d.receiveFeatureReport===undefined)return;
 try{const a=await feature(d,4);if(d!==device||busy)return;window.fnLayers=[!!a[41],!!a[42]];window.updateCal(a);
 const q=session;
 if(q&&ready===d&&!q.dirty&&!busy){
   if(a[38]||a[39])q.calSide=a[38]?0:1;
   else if(q.calSide!=null&&a[3]!==1){
     await task(async board=>{
       const g=(await exchange(board,1,16)).slice(),params=await readConfig(board);
       guard(q);readTrims(g);cfg=params;q.last.base=params.flat();q.calSide=null;edit();
       status(g[3]===3?'校准保存失败':'校准参数已同步',g[3]===3?'error':'ok')
     });
   }
 }
 if(q&&ready===d&&!busy&&!q.dirty){
   const version=q.version,params=await readConfig(d);
   if(session===q&&version===q.version&&!q.dirty&&!busy&&!equal(params.flat(),q.last.base)){
     cfg=params;q.last.base=params.flat();edit();status('已同步设备参数','ok')
   }
 }

 }catch{}
},500);
render()
})();




