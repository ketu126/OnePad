(()=>{
const main=document.querySelector('main'),nav=$('primary'),panel=document.createElement('div'),stage=document.createElement('aside'),bank=document.querySelectorAll('.switch')[1];
panel.id='panel';stage.id='stage';
stage.innerHTML=`
 <div class="caption"><span id="modelHint">拖动旋转  ·  滚轮缩放</span></div>
 <div id="model"></div>
 <div id="views" aria-label="预览角度"><button>正面</button><button>背面</button><button aria-pressed="true">立体</button></div>
 <div id="viewTools"><button id="resetView" aria-label="复位视角" title="复位视角"></button><button id="expand" aria-label="放大预览" title="放大预览"></button></div>
 <div id="wheelStage" hidden></div>`;
const top=main.firstElementChild;top.id='top';
const extra=document.createElement('section');extra.hidden=true;extra.id='hardware';
const status=document.createElement('div');status.id='pageTitle';

for(const el of [...main.children])if(el!==top&&el!==nav)panel.append(el);
panel.append(extra);main.append(bank,nav,panel,stage);
bank.id='banks';bank.classList.remove('switch');bank.ariaOrientation='vertical';nav.ariaOrientation='vertical';
const paths={
 play:'M6 4v16l13-8z',stop:'M5 5h14v14H5z',
 menu:'M3 5h18M3 12h18M3 19h18',
 usb:'M12 20V3m-3 3 3-4 3 4M5 10v3l7 4 7-6V8M4 9a1 1 0 1 0 2 0 1 1 0 1 0-2 0M18 7h2v2h-2zM10 20a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
 rotate:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
 close:'M6 6l12 12M6 18 18 6',
 help:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2.2m0 3h.01',
 home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',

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
const mark='<svg aria-hidden="true" viewBox="0 0 46 32"><path fill="currentColor" fill-rule="evenodd" d="M14 1H31L26 8H15L9 24H20L17 31H4Q-1 31 1 25L8 6Q10 1 14 1ZM31 1H42Q47 1 45 7L41 18Q40 22 35 22H27L24 31H17L23 15H34L37 8H28Z"/></svg>';
header.querySelector('strong').insertAdjacentHTML('afterbegin',mark);
header.insertAdjacentHTML('afterbegin','<button id="menu" aria-label="功能菜单" aria-controls="primary" aria-expanded="false">'+icon('menu')+'</button>');
header.querySelector('small').innerHTML=icon('pad')+'TL3228X';
header.insertBefore($('demo'),$('connect'));
const state=$('syncState');
const title=document.createElement('div');title.id='heading';
title.append(status,state);main.append(title);
const quick=document.createElement('button');
quick.id='quickSave';
quick.onclick=()=>$(device?'commit':'exp').click();
title.append(quick);
function syncQuickSave(){
 const changed=state.dataset.state;
 quick.hidden=!device&&document.body.dataset.page==='0';
 quick.disabled=!!device&&($('commit').disabled||changed==='ok');
 const upload='M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5';
 const save='M5 3h11l5 5v13H3V3h2M7 3v6h9V3M7 21v-8h10v8';
 const label=!device?'导出配置':changed==='error'?'重试保存':changed==='ok'?'已保存':'立即保存';
 quick.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="1.7"><path d="'+(device?save:upload)+'"/></svg><span>'+label+'</span>';
 quick.ariaLabel=label;quick.title=label;state.title=state.textContent
}
new MutationObserver(syncQuickSave).observe(state,{childList:true});
new MutationObserver(syncQuickSave).observe($('commit'),{attributes:true,attributeFilter:['disabled']});
const rail=document.createElement('div');rail.id='profilesRail';
rail.innerHTML='<button type="button" id="profileSwitch" aria-haspopup="true" aria-expanded="false" aria-controls="banks">'+icon('layers')+'<span></span>'+icon('down')+'</button><button type="button" id="profileEdit" title="编辑配置名称和外观" aria-label="编辑配置名称和外观">'+icon('edit')+'</button>';
title.append(rail);rail.append(bank);bank.hidden=true;
const profileSwitch=$('profileSwitch');
function showBanks(open){
 bank.hidden=!open;profileSwitch.setAttribute('aria-expanded',open)
}
profileSwitch.onclick=()=>showBanks(bank.hidden);
bank.addEventListener('click',()=>{showBanks(false);profileSwitch.focus()});
document.addEventListener('pointerdown',e=>{if(!rail.contains(e.target))showBanks(false)});
rail.addEventListener('focusout',e=>{if(!rail.contains(e.relatedTarget))showBanks(false)});
function reflectBank(){
 const selected=bank.querySelector('.active');
 if(!selected)return;
 const target=profileSwitch.querySelector('span');
 target.textContent=selected.querySelector('span').textContent;
 profileSwitch.title='切换配置 · '+target.textContent;
 profileSwitch.firstChild.replaceWith(selected.querySelector('svg').cloneNode(true));
 profileSwitch.style.setProperty('--accent',selected.style.getPropertyValue('--accent'))
}
new MutationObserver(reflectBank).observe(bank,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
top.hidden=true;
const sidebar=document.createElement('aside');sidebar.id='sidebar';
main.prepend(sidebar);sidebar.append(nav);
sidebar.insertAdjacentHTML('beforeend','<div id="support"><button id="help">'+icon('help')+'使用指南</button><small>V0.01</small></div>');
const guide=document.createElement('dialog');guide.id='helpDialog';
guide.innerHTML='<div class="row"><h2>使用指南</h2><button class="push" aria-label="关闭">'+icon('close')+'</button></div><h3>离线调试</h3><p>点击「启动模拟」查看双手柄输入。切换顶部配置即可分别编辑四套方案，应用前在「配置管理」导出 JSON 备份。</p><h3>连接手柄</h3>';
const instructions=panel.querySelector(':scope > details');
for(const el of instructions.querySelectorAll('p,a'))guide.append(el.cloneNode(true));
document.body.append(guide);
guide.querySelector('button').onclick=()=>guide.close();
$('help').onclick=()=>{menu(false);guide.showModal()};
sidebar.insertAdjacentHTML('beforebegin','<div id="menuShade" hidden></div>');
matchMedia('(max-width:900px)').addEventListener('change',()=>menu(false));
function menu(open){
 document.body.classList.toggle('menuOpen',open);
 $('menuShade').hidden=!open;
 $('menu').setAttribute('aria-expanded',open);
 $('menu').innerHTML=icon(open?'close':'menu');
}
$('menu').onclick=()=>menu(!document.body.classList.contains('menuOpen'));
document.addEventListener('click',e=>{
 if(!sidebar.contains(e.target)&&!$('menu').contains(e.target)&&document.body.classList.contains('menuOpen'))menu(false)
});
function expanded(v){
 stage.classList.toggle('expanded',v);$('expand').innerHTML=icon(v?'close':'expand');
 $('expand').title=$('expand').ariaLabel=v?'退出放大':'放大预览'
}
$('expand').onclick=()=>expanded(!stage.classList.contains('expanded'));
expanded(false);
$('resetView').innerHTML=icon('rotate');
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 if(!bank.hidden){showBanks(false);profileSwitch.focus()}
 if(stage.classList.contains('expanded'))expanded(false);
 if(document.body.classList.contains('menuOpen'))menu(false)
});
const msg=$('msg');
document.body.append(msg);
let toast;
function announce(){
 clearTimeout(toast);msg.hidden=false;
 toast=setTimeout(()=>msg.hidden=true,msg.classList.contains('error')?8000:4600)
}
msg.hidden=true;msg.onclick=()=>msg.hidden=true;
new MutationObserver(announce).observe(msg,{childList:true});
new MutationObserver(()=>{
 document.body.dataset.link=device?'connected':sim?'demo':'offline'
}).observe($('mode'),{childList:true});
const symbols=['pad','aim','bolt','layers','stick','gyro'];
const colors=['#bafd44','#70bdff','#c6a1ff','#ffac5a','#ff849e','#60eddc'];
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
 showBanks(false);dialog.showModal();$('profileName').select()
};
form.querySelector('button').onclick=()=>dialog.close();
form.onsubmit=e=>{
 e.preventDefault();const name=$('profileName').value.trim();if(!name)return;
 styles[dialog.dataset.index]={name,symbol:form.elements.symbol.value,color:form.elements.color.value};
 paintProfiles();dialog.close();
 try{localStorage.setItem(profileKey,JSON.stringify(styles))}catch{notice('浏览器存储不可用，配置外观仅本次生效。',true)}
};
const names=['设备总览','按键映射','摇杆调校','扳机校准','陀螺仪','电源管理','配置管理','灯光设置','回报率','固件烧录','触摸设置','快捷轮盘'];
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
  window.syncEdit();
  if(!gyro)draw()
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
  el.oninput=()=>{p[k]=+el.value;paint();window.syncEdit();window.renderDevice?.()};paint()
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
   // Keep the two groups independent as diagnostics arrive from the device.
   const readings=extra.querySelector('.opRates');
   if(readings){
     const summary=document.createElement('div'),diagnostics=document.createElement('div');
     while(extra.firstChild!==readings)summary.append(extra.firstChild);
     diagnostics.append(...extra.children);
     extra.append(summary,diagnostics)
   }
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
 document.body.dataset.page=i;syncQuickSave();
 if(matchMedia('(max-width:760px)').matches)window.scrollTo(0,0);
 if(document.body.classList.contains('menuOpen'))menu(false);
 expanded(false);
 powerBox.hidden=i!==5;if(i===5){$('advanced').hidden=true;window.refreshPower()}
 panel.scrollTop=0;
 if(lastPage!==i){
   $('editor').scrollTop=0;
   $('bindings').scrollTop=0;
 }
 window.showSensors?.(i);
 status.textContent=names[i];
 if(i>=7&&i<=9){
   for(const el of panel.children)el.hidden=true;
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
 if(previous!==undefined&&previous!==i&&!reducedMotion.matches&&nav.clientHeight){
   const current=nav.children[i],offset=nav.children[previous].offsetTop-current.offsetTop;
   current.animate([{transform:'translateY('+offset+'px)'},{transform:'translateY(0)'}],
    {duration:280,easing:'cubic-bezier(.2,.75,.25,1)',pseudoElement:'::after'});
 }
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
 for(const el of [status,...panel.children]){
   if(el.hidden)continue;
   const title=el===status;
   entrances.push(el.animate([
     {opacity:.35,transform:'translate'+axis+'('+direction*(title?5:10)+'px)'},
     {opacity:1,transform:'none'}
   ],{duration:title?145:205,easing:'cubic-bezier(.2,.75,.25,1)'}));
 }
}
[...nav.children].forEach((b,i)=>{
 b.innerHTML=icon(['home','keys','stick','trigger','gyro','power','settings','light','rate','chip','touch','wheel'][i])+names[i];b.style.order=[1,2,3,4,5,10,11,8,9,12,6,7][i];
 const prev=b.onclick;b.onclick=()=>{
   prev?.();update(i)
 }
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
 const row=$('beginCal').parentElement;
 calibration.hidden=row.hidden;row.hidden=false;row.before(calibration);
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
nav.children[0].click();
const box=$('model');
function inspect(hit){
 const {i,k,binding}=hit;
 if(k===14){nav.children[7].click();return}
 if(role&&role!==i+1){notice('当前仅连接'+(role===1?'左':'右')+'手柄',true);return}
 $(i?'right':'left').click();
 nav.children[binding?1:k===0?2:k===13?3:1].click();
 if(!binding&&(k===0||k===13))return;
 const matrix=$('matrix');matrix.closest('details').open=true;
 const row=matrix.querySelector('[data-button="'+k+'"]');if(!row)return;
 row.classList.add('selected');
 requestAnimationFrame(()=>{
   const rect=row.getBoundingClientRect(),view=$('bindings').getBoundingClientRect();
   if(rect.bottom>Math.min(view.bottom,innerHeight)||rect.top<view.top||narrowPanel.matches)
     row.scrollIntoView({block:'center',behavior:reducedMotion.matches?'instant':'smooth'});
   row.querySelector('.keyPick,select:not([hidden])')?.focus({preventScroll:true});
   setTimeout(()=>row.classList.remove('selected'),1700)
 });
}
// The live input readout also doubles as a shortcut to an individual binding.
document.querySelectorAll('#cards .keys').forEach((keys,i)=>{
 [...keys.children].forEach((key,k)=>{
   if(!key.textContent)return;
   key.dataset.hand=i;key.dataset.button=k;key.tabIndex=0;key.setAttribute('role','button');
   key.title=(i?'右手柄':'左手柄')+' · '+key.textContent+' · 按键映射';
   key.onclick=()=>inspect({i,k,binding:true});
   key.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();key.click()}}
 })
});
for(const [id,label,i,k] of [['ls','左摇杆',0,0],['dpad','方向键',0,1],['abxy','动作键',1,1],['rs','右摇杆',1,0]]){
 const btn=document.createElement('button');
 btn.dataset.hand=i;btn.dataset.button=k;btn.className='target '+id;btn.innerHTML='<span>'+label+icon('right')+'</span><i></i>';
 btn.onclick=()=>inspect({i,k});box.append(btn);
}
$('modelHint').insertAdjacentHTML('beforebegin',icon('mouse'));
const start=()=>{
 try{
   const canvas=document.createElement('canvas');
   const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
   if(!context)throw Error('WebGL2 disabled');
   mountDevice(box,inspect,reducedMotion,canvas,context)
 }
 catch(err){
   console.warn('3D preview unavailable',err);box.classList.add('static');
   $('modelHint').textContent='静态预览';
   for(const el of [...$('views').children,$('resetView')])el.disabled=true;
 }
};
start();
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
 modal.innerHTML='<div class="row"><strong id="pickTitle"></strong><small id="pickCount"></small><button class="push" aria-label="关闭">✕</button></div><div class="pickSlots"></div><div class="pickTabs"></div><div class="pickBoard"></div><div class="row pickFoot"></div>';
 document.body.append(modal);
 const close=modal.querySelector('button'),[,slots,tabs,board,foot]=modal.children;
 close.onclick=()=>modal.close();
 let source,group,values,active;
 const names=window.motionActions;
 const title=n=>(names[n]||'沿用').replace(/^\d+ · /,'');
 function button(parent,label,click){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;parent.append(b);return b
 }
 function mark(b){
   const selected=values.includes(+b.dataset.code);
   b.classList.toggle('chosen',selected);
   b.setAttribute('aria-pressed',selected)
 }
 function paint(){
   const count=values.filter(Boolean).length;
   $('pickCount').textContent=count+' / 3';
   [...slots.children].forEach((slot,i)=>{
     const [select,remove]=slot.children;
     const label=values[i]?title(values[i]):'待选择';
     select.lastChild.textContent=label;select.ariaLabel='输出 '+(i+1)+' · '+label;
     select.setAttribute('aria-pressed',active===i);
     slot.classList.toggle('empty',!values[i]);
     remove.hidden=!values[i]
   });
   $('pickHint').textContent=active<0?'已选满，点上方输出位可替换。':'连续点选可组合按键，再点一次可移除。';
   modal.querySelectorAll('button[data-code]').forEach(mark)
 }
 function removeAt(i){
   values[i]=0;active=i;paint()
 }
 function choose(n){
   if(!group){
     modal.close();
     if(!source.isConnected||source.disabled)return;
     source.value=n;source.dispatchEvent(new Event('change',{bubbles:true}));return
   }
   const existing=values.indexOf(n);
   if(existing>=0)return removeAt(existing);
   // Only output 1 supports the firmware's inherited base mapping.
   if(n===255)active=0;
   if(active<0){
     $('pickHint').textContent='最多 3 个输出，请先点上方要替换的按键。';return
   }
   values[active]=n;
   active=values.indexOf(0);
   paint()
 }
 function key(parent,n,label){
   const b=button(parent,label||title(n),()=>choose(n));
   b.dataset.code=n;b.title=title(n);b.ariaLabel=b.title;
   mark(b);return b
 }
 function draw(i){
   [...tabs.children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
   foot.querySelector('.altKey')?.remove();
   if(i===1){
     const iso=key(foot,82,'ISO #');iso.classList.add('altKey');
     if(group)$('pickHint').before(iso)
   }
   if(i===0&&(!group||!canCurve())){const hint=document.createElement('small');hint.className='altKey';hint.textContent=canCurve()?'LT / RT 按下输出满行程，松开恢复实体输入。':'扳机映射需要 V1.11 固件。';foot.prepend(hint)}
   board.replaceChildren();board.dataset.view=i;
   const shape=document.createElement('div');board.append(shape);
   if(i===0){
     shape.className='padShape';
     shape.innerHTML='<svg viewBox="0 0 600 320"><path fill="#17364e" d="M150 26H450Q534 26 550 109L580 258C592 326 525 332 493 296L415 268H185L107 296C75 332 8 326 20 258L50 109Q66 26 150 26"/></svg>';
     for(const [x,label] of [[23,'LT / L2'],[77,'RT / R2']]){
       const allowed=!!source.querySelector('[value="18"]')&&canCurve();
       const b=allowed?key(shape,x===23?17:18,label):button(shape,label,null);b.disabled=!allowed;b.classList.add('wide');b.style.left=x+'%';b.style.top='-5%';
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
 function prepareOutputs(){
   $('pickTitle').textContent=group.dataset.outputs+' · 组合输出';
   const fields=[...group.querySelectorAll('select[data-output]')];
   values=fields.map(el=>+el.value);active=fields.indexOf(source);
   fields.forEach((el,i)=>{
     const slot=document.createElement('div');slots.append(slot);
     const select=button(slot,'',()=>{active=i;paint()});
     select.innerHTML='<small>0'+(i+1)+'</small><span></span>';
     const remove=button(slot,'×',()=>{removeAt(i);select.focus()});
     remove.ariaLabel='移除输出 '+(i+1)
   });
   button(foot,'清空',()=>{values.fill(0);active=0;paint()});
   if(fields[0].querySelector('[value="255"]'))key(foot,255);
   const hint=document.createElement('small');hint.id='pickHint';
   hint.setAttribute('role','status');foot.append(hint);
   button(foot,'取消',()=>modal.close()).className='push';
   button(foot,'完成',()=>{
     modal.close();
     if(!group.isConnected||fields.some(s=>s.disabled))return;
     if(fields.some((s,i)=>+s.value!==values[i]))group.applyOutputs(values)
   }).className='primary';
   paint()
 }
 function open(s){
   source=s;tabs.replaceChildren();foot.replaceChildren();slots.replaceChildren();
   group=s.closest('[data-outputs]');slots.hidden=$('pickCount').hidden=!group;
   if(group)prepareOutputs();
   else{
     values=[+s.value];
     $('pickTitle').textContent=s.ariaLabel||s.parentNode.firstChild.textContent||'选择按键';
     foot.append('当前 · '+title(+s.value));
     key(foot,0,'清除').style.marginLeft='auto';
     if(s.querySelector('[value="255"]'))key(foot,255)
   }
   const full=s.options.length>19;
   (full?['手柄','键盘','鼠标']:['手柄']).forEach((name,i)=>button(tabs,name,()=>draw(i)));
   draw(!full||+s.value===255||+s.value<36?0:+s.value<160?1:2);modal.showModal();modal.scrollTop=0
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
   sync();s.hidden=true;s.after(b);s.addEventListener('change',sync);s.addEventListener('input',sync);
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

// Custom tracks reflect programmatic changes as well as pointer input.
;(()=>{
 const paint=el=>{
   const {min,max,value}=el;
   el.style.setProperty('--pct',100*(value-min)/(max-min)+'%')
 };
 const refresh=()=>document.querySelectorAll('input[type=range]').forEach(paint);
 document.addEventListener('input',e=>{if(e.target.type==='range')refresh()});
 const observer=new MutationObserver(records=>{
   if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.type==='range'||n.querySelector('input[type=range]')))))refresh()
 });
 observer.observe($('panel'),{subtree:true,childList:true});
 refresh()
})();
