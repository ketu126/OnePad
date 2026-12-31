"""Regenerate the printable offline wiring guide from the engineering CSV."""
import csv, json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with (root/'hardware/OnePad_TL3228X.csv').open(encoding='utf-8-sig') as f:
    reader=csv.reader(f)
    next(reader)
    rows=list(reader)
assert len(rows)==29 and all(len(r)==9 for r in rows)
for idx in (1,2,3):
    assert len(set(r[idx] for r in rows))==len(rows)
assert len(set(r[4] for r in rows if r[4]!='J6'))==len(rows)-2
assert sum(bool(r[7]) for r in rows)==7
page="""<!doctype html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>OnePad · TL3228X 开发板接线</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f6f7;color:#132f39;font:15px/1.62 'Microsoft YaHei',sans-serif}main{width:min(1080px,94vw);margin:0 auto;padding:36px 0 60px}
header,nav,.chart,.pins,.row{display:flex;align-items:center;gap:10px}
header,.chart,.row{justify-content:space-between}small{font-size:12px;letter-spacing:1px;font-weight:bold;color:#117368}
h1{font-size:clamp(24px,4vw,35px);letter-spacing:-1px;margin:4px 0}h2{font-size:18px;margin:0 0 9px}p{margin:4px 0 12px}
section{background:white;padding:22px;margin:18px 0;border:1px solid #d8e2e5;border-radius:13px}
nav{flex-wrap:wrap;margin-top:18px}button{font:inherit;background:#fff;border:1px solid #c1d4d6;color:inherit;border-radius:8px;padding:7px 18px;cursor:pointer}
button[aria-pressed=true]{background:#075f59;color:white;border-color:#075f59}#file{margin-left:auto;font:600 14px Consolas,monospace}
.chart{align-items:flex-start;gap:36px}.chart>div{flex:1}.chart>aside{flex:.85}
.row{font:13px/1.8 Consolas,'Microsoft YaHei',monospace;gap:6px}
.pins{width:50%;justify-content:flex-end;gap:7px}.pins+.pins{flex-direction:row-reverse}
i{display:inline-block;min-width:29px;text-align:center;font-style:normal;background:#e9edef;color:#8b969b;border-radius:4px}
.used i{background:#116d65;color:#fff}.used b{color:#0b6b65}b{font-weight:600}
article{background:#f0f6f6;padding:14px;border-radius:9px;margin:12px 0 0;font-size:14px}
table{border-collapse:collapse;text-align:left;width:100%;font-size:14px;white-space:nowrap}td,th{padding:7px 10px;border-bottom:1px solid #dce7e9}th{background:#edf4f4}td:nth-child(3),td:nth-child(4){font:600 15px Consolas,monospace;color:#076b62}tr:hover{background:#eff9f6}.wide{overflow:auto}
@media(max-width:880px){.chart{display:block}.chart>div{max-width:460px;margin:18px auto}.chart>aside{margin-top:20px}section{padding:12px}.row{font-size:12px}.used span{font-size:11px}main{padding-top:14px}#file{width:100%}}
@media print{@page{size:A4 portrait;margin:10mm}body{background:white;font-size:10pt;print-color-adjust:exact}main{width:100%;padding:0}button{display:none}section{border:none;padding:0}#file{margin:0}.chart{display:flex;gap:15px}.row{font-size:10px}.chart>div{margin:0}article{font-size:11px}.wide{overflow:visible}table{font-size:10pt}td,th{padding:3px 6px;line-height:1.5}#detail{break-before:page}tr{break-inside:avoid}}
</style>
<main>
<header><div><small>ONEPAD　/　V1.15 TL　　EVT 01</small><h1>TL3228X 开发板接线</h1></div><button onclick="print()">打印</button></header>
<p>适用 TL3228XEVK96D · C1T371A20 V1.4。按原理图排列，偶数在左、奇数在右，装配时以板上 1 脚标记为准。灰色孔位未分配给当前角色，需保留的跳帽见下方。</p>
<nav id="nav"><button>左手柄</button><button>右手柄</button><button>接收器</button><span id="file"></span></nav>
<section class="chart"><div><h2>J7　·　2 × 25</h2><div id="j7"></div></div>
<div><h2>J8　·　2 × 15</h2><div id="j8"></div>
<article><b>三板共用</b><br>J6 连接电脑，使用 USB0 高速数据口。J12 接 BEVK 调试模块，按开发板手册图 2-6 配置。SW15 向右，SW13 向下，绿灯对应 SWS。</article>
<article><b>板载指示灯</b><br>J7 短接 5–6、11–12、7–8，分别驱动红、绿、蓝。白灯不用。若另接共阴 RGB，移除这三组跳帽，每色串联 1 kΩ。</article></div>
<aside><h2>接线顺序</h2><b>01　断电检查</b>
<p>以开发板手册第 2.1 节选一条 3.3 V 供电路径。用 BEVK 供电时核对 J13 的 BL_3V3 与 TL_VBAT。不要并联电源。切勿把 5 V 或电芯直连信号脚。</p>
<b>02　配对键与指示灯</b><p>PF7 接常开按键，另一端接地。接收器接到这里即可。保留 PA7 调试、PD4 至 PD7 和 PI0 至 PI5 的原有连接。</p>
<div id="hands"><b>03　手柄输入</b><p>按键各自接地，固件启用上拉。外接面键前拔掉 J7 的 43–44、45–46、47–48、49–50 跳帽。轮上、轮下用两个独立触点。摇杆和扳机共地，输出范围 0 至 3.3 V。</p>
<b>04　触摸与体感</b><p>断开 J8 前 8 脚上的音频跳帽。2 与 4 同网，6 与 8 同网。铜箔各接一根短线，互相隔离，不接电源或地。ICM-42688-P 采用 3.3 V 四线 SPI，INT 留空。</p></div>
<b>最后检查</b><p>核对极性、短路和接地，再分板供电。松开触摸片，摇杆居中，保持静止至少一秒。</p></aside></section>
<section id="detail"><h2 id="title"></h2><div class="wide"><table>
<thead><tr><th>类别</th><th>功能</th><th>连接器</th><th>GPIO</th><th>U2 脚号</th><th>网络</th><th>接法</th></tr></thead><tbody></tbody></table></div>
<article>J6 使用原板布线。手册表 2-8 的 PA3 / PA4 标注与原理图不一致，此表按 V1.4 原理图、硬件设计指南及 SDK 的 USB0 定义。请勿飞线连接 USB 差分对。此清单只用于开发板样机。</article></section>
</main>
<script>
const rows=__ROWS__, el=id=>document.getElementById(id), tabs=[...document.querySelectorAll('nav button')];
function show(i){
 const visible=rows.filter(r=>r[i+5]), label=tabs[i].textContent;
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 el('hands').hidden=i===2;
 const name=['PadLeft','PadRight','PadUSB'][i]+'.bin';
 el('file').textContent=name;
 el('title').textContent=label+' · '+name+'　/　'+visible.length+' 路信号';
 document.querySelector('tbody').innerHTML=visible.map(r=>'<tr>'+[0,i+5,4,2,3,1,8].map(k=>'<td>'+r[k]+'</td>').join('')+'</tr>').join('');
 for(const [j,n] of [[7,50],[8,30]]){
  function pin(k){
   const no=String(k).padStart(2,'0'), r=visible.find(r=>r[4]==='J'+j+'-'+no);
   return '<div class="pins '+(r?'used':'')+'">'+(r?'<span>'+r[i+5]+'</span><b>'+r[2]+'</b>':'')+'<i>'+no+'</i></div>'
  }
  let html='';
  for(let k=2;k<=n;k+=2)html+='<div class="row">'+pin(k)+pin(k-1)+'</div>';
  el('j'+j).innerHTML=html;
 }
}
tabs.forEach((b,i)=>b.onclick=()=>show(i));show(0)
</script></html>"""
(root/'driver/wiring.html').write_text(page.replace('__ROWS__',json.dumps(rows,ensure_ascii=False)),encoding='utf-8')

