(()=>{
 const tuning=$('editor').parentElement;
 tuning.classList.add('tuning');
 tuning.insertAdjacentHTML('beforeend',`
 <div id="stickLive"><div class="track"><span></span><b></b></div><div><strong>摇杆输入</strong><p id="extent"></p></div></div>
 <div id="gyroLive"><strong>角速度 · °/s</strong> <small id="gyroSource"></small>
 ${['X','Y','Z'].map(axis=>'<div class="gauge">'+axis+'<i><b></b></i><output></output></div>').join('')}</div>
 <div id="gyroTools"></div>
 <div class="row"><button id="beginCal">开始校准</button><button id="webOK">确认</button><button id="abortCal">取消</button></div>
 <p id="guide"></p><p id="calStatus"></p>`);
 $('stage').insertAdjacentHTML('beforeend','<div id="gyroChart" hidden></div>');
 const chart=$('gyroChart'),tools=$('gyroTools');
 let page=2;
 const gyroExpanded=new Set();
 const steps=['','摇杆居中后确认','松开摇杆按键','沿边缘转动三圈','回到中心后确认','保持静止后确认','正在采集零偏，请勿移动'];
 function calibration(){
   const n=window.calSteps[side];
   $('beginCal').disabled=!!n||!device;
   $('webOK').disabled=!window.canConfirm||![1,4,5].includes(n);
   $('webOK').textContent=n===5?'开始采样':'确认';
   $('abortCal').disabled=!n;
   $('guide').textContent=steps[n]||'连接设备后启动校准';
   $('beginCal').textContent=page===4?'校准陀螺仪':'校准摇杆';
 }
 window.resetCal=()=>{window.calSteps=[0,0];window.canConfirm=false;$('calStatus').textContent='';calibration()};
 window.updateCal=a=>{
   window.calSteps=[a[38],a[39]];window.canConfirm=a[47]>=9;
   const n=calSteps[side];
   $('calStatus').textContent=n===3||n===6?a[43+side]+' / '+(n===3?3:128):'';
   calibration()
 };
 $('beginCal').onclick=()=>$(page===4?'calGyro':'calJoy').click();
 $('webOK').onclick=()=>window.confirmCal();
 $('abortCal').onclick=()=>$('cancelCal').click();
 resetCal();
 window.drawSensors=()=>{
   const r=corrected(raw[side],side);
   const x=r.x-cfg[side][10],y=r.y-cfg[side][11];
   const radius=Math.min(100,Math.hypot(x,y)*100/128);
   const dot=$('stickLive').querySelector('b');
   dot.style.left=r.x/2.55+'%';dot.style.top=r.y/2.55+'%';
   $('extent').textContent=r.live?stickReading(r.x,0)+' / '+stickReading(r.y,1)+' · '+Math.round(radius)+'%':'等待输入';
   if($('stickRing')){
     const lo=+$('ringStart').value,hi=+$('ringEnd').value;
     const hit=r.live&&lo>0&&radius>=lo&&radius<=hi;
     $('stickRing').classList.toggle('inRange',hit);
     $('stickRing').querySelector('.ringMeter i').style.left=radius+'%';
     $('ringState').textContent=!r.live?'等待输入':hit?'区间内':'区间外';
   }
   $('gyroSource').textContent=sim?'模拟预览':r.imu?'传感器':'离线预览';
   document.querySelectorAll('.gauge').forEach((el,i)=>{
     const speed=r.v[i+3]/32.8;
     el.querySelector('b').style.left=Math.max(0,Math.min(100,50+speed/20))+'%';
     el.querySelector('output').value=r.imu?speed.toFixed(1):'—'
   })
 };
 // Main bank offsets 104..124 correspond to gyroPlan and output routing in engine.inc.
 const defaultsG=[92,0,6,24,10,80,5,20,50,12,100,2,0,0,0,12,25,58,54,36,39];
 function settings(i){
   const p=gyroPage(i);
   return p[104]===92?p.subarray(104,125):Uint8Array.from(defaultsG)
 }
 function gain(g,x,i){
   const t=Math.max(0,Math.min(1,(x-g[4])/Math.max(1,g[5]-g[4])));
   return curveAt(i,1,x)??(g[2]+(g[3]-g[2])*t)
 }
 window.gyroOffset=(i,r)=>{
   if(!r.live||!r.imu||i<0)return [0,0];
   if(gyroPage(i)[104]!==92)return [5,3].map(k=>tr(r.v[k]*cfg[i][15]/4096));
   const g=settings(i);
   if(!g[1]||g[13])return [0,0];
   const stats=window.gyroStats,start=12+i*6;
   if(device&&stats)return stats[start+5]?[stats[start+3]-128,stats[start+4]-128]:[0,0];
   if(g[14]===1&&r.t<128||g[14]===2&&!(r.buttons&32)||g[14]===3&&!window.fnLayers?.[i]||g[14]>=4)return [0,0];
   const axes=[g[11],g[12]].map(k=>r.v[3+k%3]*(k>=3?-1:1)/32.8);
   const speed=Math.hypot(...axes);
   const cut=Math.max(0,Math.min(1,(speed*10-g[6])/Math.max(1,g[7]-g[6])));
   return axes.map((v,k)=>Math.max(-127,Math.min(127,tr(v*cut*gain(g,speed,i)*127/2500*(k?g[10]/100:1)))))
 };
 function render(){
   tools.replaceChildren();chart.replaceChildren();
   if(device&&!window.gyroCap)return;
   const g=settings(side),curve=curvePage(side);
   function save(refresh=false){
     gyroPage(side).set(g,104);
     if(refresh)render();else graph();
     changed()
   }
   function button(parent,id,text,fn){
     const b=document.createElement('button');b.id=id;b.textContent=text;b.onclick=fn;parent.append(b)
   }
   function field(id,name,options,value,update,max=255){
     const row=document.createElement('label'),el=document.createElement(options?'select':'input');
     row.className='line';row.textContent=name;el.id=id;
     if(options){
       for(const [k,v] of Object.entries(options))el.add(new Option(v,k));
       el.onchange=()=>update(+el.value)
     }else{
       el.type='range';el.min=0;el.max=max;
       const out=document.createElement('output');out.value=value;
       el.oninput=()=>{update(+el.value);out.value=el.value};
       row.append(el,out)
     }
     el.value=value;if(options)row.append(el);tools.append(row);return el
   }
   field('gyroEnable','体感',['关闭','开启'],g[1],v=>{g[1]=v;save()});
   const presets=document.createElement('div');presets.id='gyroPresets';presets.className='row';tools.append(presets);
   for(const [name,low,high] of [['精准',6,24],['快速',12,40]]){
     button(presets,'',name,()=>{g.set([1,low,high,10,80],1);curve[1]&=~2;save(true)})
   }
   const axes=['X','Y','Z','−X','−Y','−Z'];
   for(const k of [11,12])field('gyroAxis'+k,k===11?'水平轴':'垂直轴',axes,g[k],v=>{g[k]=v;save()});
   for(const [j,title] of ['低速增益','高速增益','低速阈值 °/s','高速阈值 °/s','截止起点 0.1°/s','截止终点 0.1°/s','直通速度 °/s','平滑时间 ms','垂直比例 %'].entries()){
     const k=j+2;
     const input=field('gp'+k,title,null,g[k],v=>{
       if(k===4||k===6)v=Math.min(v,Math.max(0,g[k+1]-1));
       if(k===5||k===7)v=Math.max(v,g[k-1]+1);
       input.value=g[k]=v;save()
     },[60,60,180,180,255,255,255,255,200][j])
   }
   if(!device||window.routeCap){
     field('route13','输出',['当前摇杆','左摇杆','右摇杆','鼠标','方向按键'],g[13],v=>{g[13]=v;save(true)});
     field('route14','启用条件',['始终','扳机','肩键','FN','触摸 T1','松开 T1','触摸 T2','松开 T2'],g[14],v=>{g[14]=v;save()});
     if(g[13]===3)field('route15','鼠标速度',null,g[15],v=>{g[15]=v;save()},100);
     if(g[13]===4){
       field('route16','触发阈值 %',null,g[16],v=>{g[16]=v;save()},100);
       for(let k=17;k<=20;k++)field('route'+k,'上下左右'[k-17],motionActions,g[k],v=>{g[k]=v;save()})
     }
   }
   if(!device||window.sampleCap)sampleOptions(tools,true);
   if(!device||window.spiCap){
     const odr=tools.querySelector('[data-sampling=imu]');
     const limit=field('imuLimit','SPI 读取上限',[...odr.options].map(o=>o.text),gyroPage(side)[125],v=>{gyroPage(side)[125]=v;changed()});
     for(const [v,label] of [[9,'设为 SPI 8 kHz'],[11,'设为 SPI 32 kHz']])
       button(tools,v===11?'maxImu':'spi8k',label,()=>{limit.value=odr.value=v;limit.onchange();odr.onchange()})
   }
   function graph(){
     const points=Array.from({length:181},(_,x)=>x+','+(60-gain(g,x,side))).join(' ');
     chart.innerHTML='<strong>增益曲线 · 0–180 °/s</strong><svg viewBox="0 0 180 60"><polyline fill="none" stroke="#087e74" points="'+points+'"/></svg>'
   }
   if(canCurve()){
     button(tools,'sevenMode',curve[1]&2?'关闭七点曲线':'启用七点曲线',()=>{
       if(curve[1]&2)curve[1]&=~2;
       else{
         if(!curve[28])for(let j=0;j<7;j++)curve.set([j*30,Math.round(gain(g,j*30,side))],16+j*2);
         curve[0]=113;curve[1]|=2;g[1]=1
       }
       save(true)
     });
     if(curve[1]&2)for(let k=16;k<=28;k+=2)
       field('gain'+k,curve[k]+' °/s',null,curve[k+1],v=>{curve[k+1]=v;save()},60)
   }
   // Keep the gate and output visible; detailed filter and bus settings are opt-in.
   function disclosure(label,selector){
     const controls=[...tools.querySelectorAll(selector)];
     if(!controls.length)return;
     const block=document.createElement('details');
     block.innerHTML='<summary>'+label+'</summary>';
     block.open=gyroExpanded.has(label);
     block.ontoggle=()=>{if(block.isConnected)gyroExpanded[block.open?'add':'delete'](label)};
     block.append(...controls);tools.append(block)
   }
   disclosure('速度阈值与平滑','label:has(#gp4,#gp5,#gp6,#gp7,#gp8,#gp9,#gp10)');
   disclosure('采样率与 SPI','label:has([data-sampling],#imuLimit),#spi8k,#maxImu');
   graph()
 }
 window.gyroRefresh=()=>{refreshSwitches();calibration();if(page===4)render()};
 window.showSensors=i=>{
   page=i;
   $('stickLive').hidden=i!==2;
   $('gyroLive').hidden=tools.hidden=chart.hidden=i!==4;
   for(const el of $('stage').children)el.hidden=el===chart?i!==4:el===$('wheelStage')?i!==11:i===4||i===11;
   const cal=$('calibrationTools')||$('beginCal').parentElement;
   cal.hidden=i!==2&&i!==4;
   gyroRefresh();drawSensors()
 };
 showSensors(0)
})();
