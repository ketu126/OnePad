(async()=>{
 try{
 const assert=(b,s)=>{if(!b)throw Error(s)};
 $('demo').click();assert(raw[0].live,'demo');$('right').click();
 for(let t=0;t<4;t++)$('tabs').children[t].click();
 $('demo').click();assert(!raw[0].live,'stop');
 let invalid=false;try{validate([[],[]])}catch{invalid=true}assert(invalid,'validation');
 const nav=$('primary');assert(nav.children.length===12,'tabs');
 ['cards','matrix','editor','raw','editor','power126','protocol'].forEach((id,i)=>{nav.children[i].click();assert($(id).getClientRects().length,'visible '+id);assert(!$('cards').getClientRects().length===!!i,'monitor')});
 nav.children[2].click();
 assert($('shapeMode').length===2&&!$('options').textContent.includes('摇杆输出'),'stick controls');
 $('stickOutput').selectedIndex=2;$('stickOutput').onchange();
 assert($('stickDirections').children.length===8,'eight directions');
 const diagonal=$('stickDirections').children[1].querySelector('select');
 diagonal.value='36';diagonal.onchange();
 $('ringStart').value=50;$('ringStart').oninput();
 $('ringEnd').value=80;$('ringEnd').oninput();
 for(const [x,inside] of [[165,false],[207,true],[243,false],[207,true],[128,false]]){
   raw[side]={...blank(),live:true,x,y:128};draw();
   assert($('stickRing').classList.contains('inRange')===inside,'range preview '+x)
 }
 raw[side]=blank();
 const ringKey=$('stickRing').querySelector('select');ringKey.value='37';ringKey.onchange();
 assert(gyroPage(side)[97]===50&&gyroPage(side)[92]===80&&gyroPage(side)[93]===169&&gyroPage(side)[88]===37,'outer ring');
 $('stickOutput').selectedIndex=1;$('stickOutput').onchange();
 assert([...$('stickDirections').children].map(e=>e.dataset.key).join(',')==='14,16,18,20','four directions');
 $('stickOutput').selectedIndex=2;$('stickOutput').onchange();
 assert($('stickDirections').children[1].querySelector('select').value==='36','diagonal retained');
 $('stickLayer').selectedIndex=1;$('stickLayer').onchange();
 assert($('stickOutput').selectedIndex===0&&!$('stickDirections')&&$('ringStart').value==='90','FN output isolation');
 $('stickLayer').selectedIndex=0;$('stickLayer').onchange();
 assert($('stickOutput').selectedIndex===2&&$('ringEnd').value==='80','main output');
 $('stickOutput').selectedIndex=0;$('stickOutput').onchange();
 $('shapeMode').value='native';$('shapeMode').onchange();
 const opt=$('shapeOpts').querySelectorAll('input');opt[0].value=10;opt[1].value=15;opt[2].value=-30;opt[2].oninput();
 assert(gyroPage(side)[101]===11&&gyroPage(side)[102]===15&&gyroPage(side)[103]===148,'shape settings');
 $('shapeMode').value='circle';$('shapeMode').onchange();assert($('stickLive').getClientRects().length&&gyroPage(side)[103]===20,'stick scope');
 nav.children[4].click();assert($('gyroLive').getClientRects().length&&document.querySelectorAll('.gauge').length===3,'gyro bars');
 Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='设为 SPI 8 kHz').click();
 assert(gyroPage(side)[125]===9&&(opParams[8]&15)===9,'one click 8 kHz FIFO');
 assert($('imuLimit').options.length===12,'SPI 32k option');
 $('maxImu').click();assert(gyroPage(side)[125]===11&&(opParams[8]&15)===11,'max FIFO');
 $('imuLimit').value=6;$('imuLimit').onchange();assert(gyroPage(side)[125]===6,'imu read rate');
 assert(!$('gyroChart').hidden&&$('gp2'),'gyro visual');
 $('gyroPresets').children[0].click();assert(gyroPage(side)[106]===6&&gyroPage(side)[105]===1,'preset');
 $('route13').value=4;$('route13').onchange();assert(gyroPage(side)[117]===4&&$('route17').value==='58','gyro key output');
 $('route14').value=2;$('route14').onchange();$('route13').value=2;$('route13').onchange();
 assert(gyroPage(side)[117]===2&&gyroPage(side)[118]===2,'gyro gate and stick');
 const selectedSide=side;$('gp4').value=150;$('gp4').oninput();assert(gyroPage(side)[108]===79,'threshold constraint');
 cfg[side][8]=143;const savedBankJSON=json();$('bank').value=1;$('bank').onchange();assert(cfg[side][8]!==143,'bank isolation');assert(gyroPage(side)[104]!==92,'independent bank');
 $('bank').value=0;$('bank').onchange();assert(+$('gp4').value===79&&cfg[side][8]===143,'restore bank');cfg[side][8]=100;loadProfile(savedBankJSON);assert(cfg[side][8]===143,'restore backup');cfg[side][8]=100;
 for(let i=0;i<4;i++){
   $('banks').children[i].click();
   for(const k of [11,12]){const el=$('gyroAxis'+k);el.value=i+k-11;el.onchange()}
   $('gyroPresets').children[1].click()
 }
 for(const i of [2,3,1,0]){
   $('banks').children[i].click();
   assert(+$('gyroAxis11').value===i&&+$('gyroAxis12').value===i+1,'gyro axis bank '+i)
 }
 $(selectedSide?'left':'right').click();assert(gyroPage(side)[104]!==92,'independent hand');
 $('demo').click();assert($('gyroSource').textContent.includes('试算')||$('gyroSource').textContent.includes('预览'),'preview label');$('demo').click();
 nav.children[8].click();assert($('param6').options.length===10,'8k option');
 nav.children[5].click();$('power126').value=1;$('power126').onchange();$('power127').value=255;$('power127').onchange();
 assert(gyroPage(side)[126]===1&&gyroPage(side)[127]===255,'power settings');
 $('maxSampling').click();assert(opParams[6]===9&&gyroPage(0)[125]===11&&gyroPage(1)[125]===11,'full rate both hands');
 nav.children[8].click();const diag=new Uint8Array(48);window.stageSample(null,diag);
 [1600,32000,31990,0,32000,8000,6000,0,0,0].forEach((x,j)=>new DataView(diag.buffer).setUint32(4+j*4,x,true));
 window.stageSample(null,diag);assert($('diag0').textContent==='32,000'&&$('diag3').textContent==='32,000'&&$('rateHint').textContent.includes('右侧无线'),'stage rates');
 const stats=new Uint8Array(48);stats[40]=1;stats[41]=9;window.rateSample(null,stats);
 new DataView(stats.buffer).setUint32(24,8000,true);new DataView(stats.buffer).setUint32(36,1600,true);window.rateSample(null,stats);
 assert($('reportHz').textContent==='8000 Hz'&&$('inputHz').textContent.includes('USB 8000 Hz'),'counter rate');
 for(let j=2;j<=14;j++){
    const v=new DataView(stats.buffer);v.setUint32(24,8000*j,true);v.setUint32(28,7900*j,true);v.setUint32(32,6500*j,true);v.setUint32(36,1600*j,true);window.rateSample(null,stats);
 }
 assert($('inputHz').textContent.includes('10.0 秒')&&$('inputHz').textContent.includes('左 7900')&&$('inputHz').textContent.includes('右 6500'),'rolling 10s');
 nav.children[9].click();assert($('hardware').textContent.includes('TL3228X'),'flash');
 const packet=new Uint8Array(48);packet.set([20,230,21,235,0,32,255,240,0,10],8);readTrims(packet);
 const reading=corrected({...blank(),live:true,imu:true,x:230,y:21,v:[0,0,0,32,-16,10]},0);
 assert(reading.x===255&&reading.y===0&&reading.v.slice(3).every(v=>v===0),'trim scale');trims=[null,null];
 nav.children[1].click();const groups=document.querySelectorAll('.switch');groups[0].children[1].click();assert($('matrix').textContent.includes('R3')&&$('matrix').textContent.includes('PF6'),'right pins');groups[0].children[0].click();nav.children[0].click();
 const a=new Uint8Array(48);a.set([3,80,1,161,0,4,1,2,3,4,1,255,254]);assert(decode(a)[0].v[0]===-2&&!decode(a)[1].live,'decode');
 assert($('matrix').children.length===13&&!$('matrix').textContent.includes('摇杆外圈'),'profile editor');
$('bank').value=3;$('bank').onchange();$('layer').value=1;$('layer').onchange();$('duplicate').click();
assert($('matrix').querySelector('select').value==='255','FN copy');
const fallback=json();cfg[1][7]=22;loadProfile(fallback);assert(cfg[1][7]===0,'import');
 let data=new Uint8Array(48);data.set([2,80,1,...defaults().flat()]);
 let saves=0,writes=0,fail=false;
 for(const r of [1,2]){
 role=r;side=r-1;device={};edit();controls();
 assert($('left').disabled===(r===2)&&$('right').disabled===(r===1),'side controls');
 assert($('mode').textContent.includes(roles[r]),'role');
 await disconnect();
}
const perf=new Uint8Array(48),timingView=new DataView(perf.buffer);
perf.set([11,80,1,172]);perf[47]=22;
for(const [k,v] of [[4,100],[8,312000],[16,9360],[20,2],[28,62400],[32,124800],[36,1],[40,62400000]])timingView.setUint32(k,v,true);
let protocolTest=20;let regs=Array.from({length:25},()=>new Uint8Array(128)),reply=new Uint8Array(48);
regs[16].set(window.opParams,23);let lastCmd;let mock={sendFeatureReport:async(id,v)=>{lastCmd=v.slice();
 if(id===2){data.set([2,...v]);return}
 const [cmd,l,b]=v.slice(2,5);if(cmd===3)saves++;if(cmd===2)writes++;if(cmd===2)regs[l].set(v.slice(5,37),b*32);
 reply.set([4,80,1,cmd===3?(fail?3:2):0,l,b,...regs[l].slice(32*b,32*b+32)]);reply[47]=protocolTest
},receiveFeatureReport:async id=>new DataView((id===4?reply:id===11?perf:data).buffer)};
device=mock;await window.onBoard(mock);controls();
 assert(!writes&&!saves,'read only on connect');
 nav.children[2].click();assert($('shapeOpts').querySelector('button').disabled,'legacy curve guard');
 nav.children[4].click();$('right').click();raw[1].live=raw[1].imu=true;
 reply[47]=8;reply[39]=5;window.updateCal(reply);assert($('webOK').disabled,'old firmware');
 reply[47]=9;window.updateCal(reply);assert(!$('webOK').disabled&&$('webOK').textContent.includes('采样'),'gyro confirmation');
 await $('webOK').onclick();assert(lastCmd[2]===7&&lastCmd[3]===1&&lastCmd[5]===5,'right web confirmation');
 nav.children[2].click();assert(!$('ringEnd').disabled,'V1.10 ring');
 $('stickLayer').selectedIndex=0;$('stickLayer').onchange();
 $('ringStart').value=50;$('ringStart').oninput();$('ringEnd').value=80;$('ringEnd').oninput();
 reply[47]=9;reply[39]=3;reply[44]=2;window.updateCal(reply);
 assert($('webOK').disabled&&$('calStatus').textContent.includes('2 / 3'),'progress');
 reply[39]=4;window.updateCal(reply);assert(!$('webOK').disabled,'stick confirmation');
 reply[39]=0;reply[47]=8;window.updateCal(reply);$('left').click();
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 nav.children[7].click();$('param0').value=2;$('param0').oninput();$('param4').value=32;$('param4').oninput();
 nav.children[8].click();assert(!$('wirelessBurst')&&$('clearGaps'),'fixed dual scheduling');
 assert(!$('hardware').querySelector('[data-sampling]'),'deduplicated');nav.children[2].click();const bits=$('editor').querySelector('[data-sampling=bits]');nav.children[4].click();const odr=$('gyroTools').querySelector('[data-sampling=imu]');nav.children[8].click();
 bits.value=4;bits.onchange();odr.value=11;odr.onchange();$('param6').value=3;$('param6').oninput();
 cfg[1][7]=12;changed();cfg[1][7]=30;changed();
 await wait(300);assert(data[26]===30&&!saves,'live base and delayed flash');
 $('bank').value='2';$('bank').onchange();$('layer').value='0';$('layer').onchange();
const target=$('matrix').querySelector('select');target.value='36';target.onchange();
await wait(1500);assert(regs[16][31]===75&&regs[16][23]===2&&regs[16][27]===32&&regs[16][29]===3&&writes===42&&regs[8][92]===80&&regs[8][97]===50&&saves===1&&regs[4][0]===36,'incremental automatic save '+writes+' '+saves);
 data[13]=121;await wait(700);assert(cfg[0][10]===121,'calibration refresh');
 fail=true;cfg[1][7]=28;changed();await wait(1500);
 assert($('syncState').dataset.state==='error','save failure');
 fail=false;await $('commit').onclick();assert($('syncState').dataset.state==='ok','retry');
 cfg[1][7]=27;changed();await disconnect();await wait(200);
 assert(data[26]===28&&$('syncState').dataset.state==='error','cancel detached writes');
 device=mock;await window.onBoard(mock);controls();assert(cfg[1][7]===28,'reload');
 nav.children[2].click();$('right').click();$('banks').children[0].click();
 assert($('ringStart').value==='50'&&$('ringEnd').value==='80','ring reload');
 window.ringCap=false;edit();assert($('ringEnd').disabled&&$('ringEnd').value==='100','legacy');
 window.ringCap=true;edit();assert($('ringEnd').value==='80','end preserved');
 nav.children[4].click();
 for(const i of [0,1,3,2]){
   $('banks').children[i].click();
   for(const [j,id] of ['left','right'].entries()){
     $(id).click();
     for(const k of [11,12]){
       const axis=$('gyroAxis'+k);axis.value=(i+j+k-11)%6;axis.onchange()
     }
   }
 }
 await $('commit').onclick();await disconnect();
 device=mock;await window.onBoard(mock);controls();
 for(const i of [3,0,1,2]){
   $('banks').children[i].click();
   for(const [j,id] of ['left','right'].entries()){
     $(id).click();
     for(const k of [11,12])assert(+$('gyroAxis'+k).value===(i+j+k-11)%6,'restored axes '+i+' '+id)
   }
 }
 $('protocol').selectedIndex=2;$('protocol').onchange();await wait(1500);assert(regs[16][22]===2&&regs[16][0]===2&&regs[4][0]===36&&$('result').textContent.includes('成功'),'flash flow '+$('result').textContent);
assert(!device&&$('result').textContent.includes('DS4'),'DS4 reattach');
await disconnect();
device=mock;window.triggerCap=true;nav.children[3].click();$('left').click();
 raw[0]={...blank(),live:true,analog:true,t:210};$('trigType').selectedIndex=1;$('trigType').onchange();
 $('trigCapture').click();raw[0].t=205;$('trigCapture').click();assert(cfg[0][12]===0,'short travel');
 raw[0].t=20;$('trigCapture').click();assert(cfg[0][12]===210&&cfg[0][13]===20&&preview(raw[0],cfg[0])[2]===255,'reverse trigger');
 protocolTest=21;regs[16][22]=0;role=0;side=0;
 await window.onBoard(mock);controls();nav.children[2].click();$('left').click();
 const slot=+$('bank').value;
 $('shapeOpts').querySelector('button').click();
 const key=$('stickRing').querySelector('select');key.value='18';key.onchange();
 nav.children[4].click();$('sevenMode').click();
 assert(curvePage(0)[1]===3&&gyroPage(0)[105]===1,'seven modes');
 const before=json();await $('commit').onclick();
 assert(regs[17+slot][1]===3&&regs[slot*2][88]===18,'curve write');
 await disconnect();device=mock;await window.onBoard(mock);controls();
 assert(curvePage(0)[1]===3&&curvePage(1)[1]===0&&gyroPage(0)[88]===18,'curve reload');
 $('banks').children[(slot+1)%4].click();assert(!curvePage(0)[1],'independent curve bank');
 loadProfile(before);assert(curvePage(0)[1]===3,'curve import');
 await disconnect();
 protocolTest=22;device=mock;await window.onBoard(mock);controls();
 nav.children[8].click();window.resetLinkStats();window.showTiming(mock,perf);
 assert($('perfPeak').textContent==='150.0 μs'&&$('perfAvg').textContent==='50.0 μs'&&$('perfLate').textContent==='2 次','V1.12 timers');
 timingView.setUint32(4,110,true);timingView.setUint32(8,374400,true);window.showTiming(mock,perf);
 assert($('perfAvg').textContent==='100.0 μs'&&$('perfSave').textContent.includes('2.00 ms'),'interval and save');
 nav.children[2].click();const prior=saves;
 perf[44]=1;$('ringStart').value=33;$('ringStart').oninput();
 await wait(1450);
 assert(saves===prior&&$('syncState').dataset.state==='pending','defer save while active');
 perf[44]=0;await wait(650);assert(saves===prior+1,'save after idle');
 await disconnect();
 document.body.innerHTML='PASS_ONEPAD';
 }catch(e){document.body.textContent='FAIL_ONEPAD '+e.stack}
})();







