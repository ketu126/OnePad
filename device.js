// The overview and the editor share one scene. Keep the hit regions on the
// moving parts so they follow both the camera and simulated input.
window.mountDevice=function(box,inspect,reducedMotion,canvas,context){
 const T=window.THREE,PI=Math.PI;
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,canvas,context});
 const stillRatio=Math.min(2,Math.max(1.35,devicePixelRatio));
 renderer.setPixelRatio(stillRatio);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.1,100);
 const rig=new T.Group();
 scene.add(rig,new T.HemisphereLight(0xeff6ff,0x696b76,1.1));
 for(const [x,y,z,color,power] of [
   [-4,6,4,0xf3f6ff,2.4],[4,1,2,0xe5edff,1.05],[-2,3,-3,0xe6f6ff,4],[3,-1,-2,0xd9ebff,2]
 ]){
   const light=new T.DirectionalLight(color,power);
   light.position.set(x,y,z);scene.add(light)
 }
 const material=(color,specular=0x24262a,shininess=34)=>new T.MeshPhongMaterial({color,specular,shininess});
 const shell=material(0x44484d,0x505458,24),edge=material(0x17181b,0x45464e,65);
 const rubber=material(0x15161a,0x141519,22),black=material(0x07080b,0x121317);
 const alloy=material(0x43464a,0x464951,55),acid=new T.MeshBasicMaterial({color:0xc0ff40});
 function mesh(p,geo,mat,x,y,z){
   const m=new T.Mesh(geo,mat);p.add(m);m.position.set(x,y,z);return m
 }
 function group(p,x,y,z){
   const g=new T.Group();g.position.set(x,y,z);p.add(g);return g
 }
 function disk(p,x,y,z,r,h,mat,top=r){
   const m=mesh(p,new T.CylinderGeometry(top,r,h,64),mat,x,y,z);m.rotation.x=PI/2;return m
 }
 function ring(p,x,y,z,r,t,mat){
   return mesh(p,new T.TorusGeometry(r,t,10,72),mat,x,y,z)
 }
 function plate(p,path,z,d,b,mat){
   return mesh(p,new T.ExtrudeGeometry(path,{depth:d,bevelSegments:7,bevelThickness:b,bevelSize:b,curveSegments:24}),mat,0,0,z)
 }
 function pill(p,x,y,z,w,h,d,mat){
   const s=new T.Shape(),a=w/2,b=h/2,r=Math.min(a,b)*.92;
   s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
   s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);
   s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
   const m=plate(p,s,z,d,Math.min(d/2,.024),mat);m.position.x=x;m.position.y=y;return m
 }
 function texture(draw){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
   draw(canvas.getContext('2d'));
   const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
 }
 function decal(p,x,y,z,w,h,map,opacity=1){
   const mat=new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false});
   return mesh(p,new T.PlaneGeometry(w,h),mat,x,y,z)
 }
 const shadow=texture(c=>{
   const a=c.createRadialGradient(128,128,0,128,128,128);
   a.addColorStop(0,'black');a.addColorStop(.6,'#000e');a.addColorStop(.78,'#0006');a.addColorStop(1,'#0000');
   c.fillStyle=a;c.fillRect(0,0,256,256)
 });
 const grip=texture(c=>{
   c.fillStyle='#25262a';c.fillRect(0,0,256,256);
   for(let j=0;j<36;j++)for(let i=0;i<36;i++){
     const x=7*i+(j%2)*3,y=7*j;
     c.fillStyle='#46484c';c.fillRect(x,y,3,3);c.fillStyle='#101012';c.fillRect(x,y+1,3,3)
   }
 });
 function mark(p,x,y,z,text,size,color='#f2f3f5'){
   return decal(p,x,y,z,size,size,texture(c=>{
     c.fillStyle=color;c.font='bold 166px Arial';c.textAlign='center';c.textBaseline='middle';if('▲▼◀▶'.includes(text)){
       c.translate(128,128);c.rotate('▲▶▼◀'.indexOf(text)*PI/2);
       c.beginPath();c.moveTo(0,-84);c.lineTo(82,57);c.lineTo(-82,57);c.fill()
     }else c.fillText(text,128,140)
   }))
 }
 function bind(m,i,k){
   m.userData.hit={i,k};return m
 }
 const pads=[];
 for(const i of [0,1]){
   const sign=i?1:-1,p=group(rig,sign*1.68,0,0);
   const shape=new T.Shape();
   shape.moveTo(-sign*.83,1.66);
   shape.bezierCurveTo(-sign*.83,2.24,sign*.12,2.42,sign*.66,1.96);
   shape.bezierCurveTo(sign*1.1,1.59,sign*.96,.78,sign*.91,.05);
   shape.bezierCurveTo(sign*.87,-.72,sign*.97,-2.26,sign*.28,-2.29);
   shape.bezierCurveTo(-sign*.65,-2.32,-sign*.55,-1.34,-sign*.72,-.49);
   shape.bezierCurveTo(-sign*.85,.25,-sign*.83,1.1,-sign*.83,1.66);
   plate(p,shape,-.51,.38,.175,rubber);
   plate(p,shape,-.22,.28,.16,black);
   plate(p,shape,.055,.15,.162,shell);
   const shoulder=bind(pill(p,0,2.185,-.28,1.55,.46,.23,edge.clone()),i,5);
   const trigger=bind(pill(p,0,1.8,-.96,1.26,.8,.34,rubber.clone()),i,13);
   pill(p,0,1.89,-.988,.83,.036,.018,alloy);
   for(const [j,x] of [-.29,.29].entries()){
     pill(p,x,-.39,-.76,.39,1.55,.17,black);
     bind(pill(p,x,-.39,-.81,.32,1.42,.14,edge.clone()),i,j?9:6)
   }
   for(const y of [-1.54,1.22])for(const x of [-.39,.39]){
     disk(p,x,y,-.7,.056,.016,black);disk(p,x,y,-.713,.035,.018,alloy)
   }
   // Recessed thumbstick socket, light pipe, knurled rubber and dished cap.
   const y=i?-.64:1,ky=i?1:-.64,cx=sign*.07;
   decal(p,cx,y-.04,.37,1.88,1.9,shadow,.95);
   bind(disk(p,cx,y,.39,.705,.09,edge,.65),i,0);
   ring(p,cx,y,.434,.639,.013,alloy);
   ring(p,cx,y,.443,.593,.029,acid);
   disk(p,cx,y,.44,.565,.045,black);
   const stick=group(p,cx,y,0);
   disk(stick,0,0,.51,.45,.24,rubber,.28);
   disk(stick,0,0,.685,.32,.15,edge,.5);
   disk(stick,0,0,.788,.51,.11,rubber.clone());
   ring(stick,0,0,.83,.451,.06,rubber.clone());
   const padMat=material(0xffffff,0x0f1012);padMat.map=grip;
   disk(stick,0,0,.846,.418,.022,padMat);
   for(const r of [.36,.388,.412])ring(stick,0,0,.857,r,.009,black);
   for(const m of stick.children)bind(m,i,0);
   const keys=[stick.children[2]];
   const faceX=sign*.08;
   decal(p,faceX,ky,.371,1.83,1.83,shadow,.32);
   for(const [j,[x,dy]] of (i?[[0,-1],[1,0],[-1,0],[0,1]]:[[0,1],[0,-1],[-1,0],[1,0]]).entries()){
     const key=group(p,faceX+x*.46,ky+dy*.46,0);
     decal(key,0,-.04,.372,.72,.72,shadow);
     disk(key,0,0,.376,.27,.045,black);
     ring(key,0,0,.401,.248,.012,alloy);
     const m=disk(key,0,0,.469,.228,.15,edge.clone(),.212);
     ring(key,0,0,.542,.194,.018,m.material);
     disk(key,0,0,.546,.194,.024,m.material);
     mark(key,0,0,.561,(i?'ABXY':'▲▼◀▶')[j],i?.349:.239);
     key.children.forEach(o=>bind(o,i,j+1));keys.push(m)
   }
   for(const [j,x] of [-.29,.29].entries()){
     const u=x+sign*.13;
     disk(p,u,-1.59,.378,.16,.06,black);
     const m=bind(disk(p,u,-1.59,.42,.136,.065,edge.clone()),i,7+j);
     mark(p,u,-1.59,.459,j?'＋':'−',.215);keys[7+j]=m
   }
   keys[5]=shoulder;keys[13]=trigger;
   for(const part of p.children)if([6,9].includes(part.userData.hit?.k))keys[part.userData.hit.k]=part;
   // Paired status light and grip ridges.
   pill(p,-sign*.49,.181,.37,.33,.078,.012,black);
   const led=bind(pill(p,-sign*.49,.181,.386,.269,.027,.01,new T.MeshBasicMaterial({color:0xbaff41})),i,14);
   for(let j=0;j<4;j++)disk(p,sign*(.365+j*.077),.181,.374,.021,.016,black);
   for(let j=0;j<5;j++)pill(p,.24*sign,-1.925-j*.05,.37,.54-j*.06,.014,.007,edge);
   for(let j=0;j<10;j++){
     const m=pill(p,sign*1.037,-.38-j*.088,-.09,.059,.038,.19,rubber);
     m.rotation.z=sign*.15
   }
   pads.push({p,cx,y,keys,stick,led})
 }
 const ray=new T.Raycaster();
 let x=-.17,y=0,spread=1,zoom=1,drag,hover,turn,last='',raf=0;
 function pick(e){
   const r=box.getBoundingClientRect();
   ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
   return ray.intersectObject(rig,true).find(h=>!h.object.material.transparent)?.object.userData.hit
 }
 function highlight(hit){
   if(hover===hit)return;
   hover=hit;last='';box.style.cursor=hit?'pointer':'';
   const labels=['摇杆','↑','↓','←','→','肩键','背键','−','+','背键','','','','扳机','灯光'];
   $('modelHint').textContent=hit?(hit.i?'右手柄 · ':'左手柄 · ')+(hit.i&&hit.k>=1&&hit.k<=4?'ABXY'[hit.k-1]:labels[hit.k]):'拖动旋转  ·  滚轮缩放';
   schedule()
 }
 function externalHighlight(el){
   const key=el?.closest('[data-button]');
   if(!key)return;
   const hit={i:Number(key.dataset.hand??side),k:Number(key.dataset.button)};
   highlight(hit)
 }
 for(const parent of [box,$('cards'),$('matrix')]){
   for(const event of ['pointerover','focusin'])parent.addEventListener(event,e=>externalHighlight(e.target));
   for(const event of ['pointerout','focusout'])parent.addEventListener(event,e=>{
     if(e.target.closest('[data-button]'))highlight(null)
   });
 }
 box.onpointerdown=e=>{
   if(e.target!==renderer.domElement||e.button!==0)return;
   turn=null;drag=[e.clientX,e.clientY,x,y];box.setPointerCapture(e.pointerId)
 };
 box.onpointermove=e=>{
   if(!drag){if(e.target===canvas)highlight(pick(e));return}
   const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
   if(!drag[4]&&Math.hypot(dx,dy)<5)return;
   drag[4]=true;highlight(null);y=drag[3]+dx*.01;x=Math.max(-1.45,Math.min(1.45,drag[2]+dy*.01));
   setView(-1);schedule()
 };
 box.onpointerup=e=>{const hit=drag&&!drag[4]&&pick(e);drag=null;schedule();if(hit)inspect(hit)};
 box.onpointercancel=()=>{drag=null;schedule()};
 box.onpointerleave=()=>highlight(null);
 box.onwheel=e=>{
   e.preventDefault();turn=null;zoom=Math.max(.65,Math.min(2.2,zoom-e.deltaY*.001));schedule()
 };
 const views=[...$('views').children];
 function setView(i){views.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))}
 function rotate(i){
   const d=(i===1?PI:0)-y;
   turn={t:performance.now(),x,y,z:zoom,s:spread,dx:(i===2?-.17:0)-x,dy:Math.atan2(Math.sin(d),Math.cos(d)),ds:(i===2?1:0)-spread};
   highlight(null);setView(i);schedule()
 }
 views.forEach((b,i)=>b.onclick=()=>rotate(i));
 $('resetView').onclick=()=>rotate(2);
 function schedule(){if(!raf)raf=requestAnimationFrame(frame)}
 const color=new T.Color();
 function frame(){
   raf=0;
   if(!box.clientWidth||!box.clientHeight||document.hidden)return;
   if(turn){
     const t=reducedMotion.matches?1:Math.min(1,(performance.now()-turn.t)/540),f=t*t*(3-2*t);
     x=turn.x+turn.dx*f;y=turn.y+turn.dy*f;zoom=turn.z+(1-turn.z)*f;spread=turn.s+turn.ds*f;
     if(t>=1)turn=null;else schedule()
   }
   // Limit the cost of live updates on large / high-DPI displays.
   const moving=turn||drag||sim||device;
   const pixels=moving?850000:2800000;
   const ratio=Math.min(stillRatio,Math.sqrt(pixels/(box.clientWidth*box.clientHeight)));
   if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
   const key=[ratio,x,y,zoom,spread,box.clientWidth,box.clientHeight,usbActive,...window.opParams,...raw.flatMap(r=>[r.x,r.y,r.buttons,r.t])].join();
   if(key===last)return;
   last=key;
   camera.position.z=Math.max(10.8,12.9/camera.aspect)/zoom;
   rig.rotation.set(x,y,0,'YXZ');
   box.classList.toggle('free',Math.abs(Math.cos(y)-1)>.015||Math.abs(x)>.3||zoom>1.1||zoom<.92);
   pads.forEach(({p,cx,stick,y,keys,led},i)=>{
     const sign=i?1:-1;
     p.rotation.set(0,sign*.43*spread,sign*.255*spread,'ZXY');
     p.position.x=sign*(1.53+.24*spread);
     const r=corrected(raw[i],i);
     stick.position.set(cx+(r.x-128)/625,y-(r.y-128)/625,0);
     keys.forEach((m,k)=>m.material.emissive.setHex((r.buttons>>k)&1?0x87c400:hover?.i===i&&hover.k===k?0x456006:0));
     const lit=hover?.i===i&&hover.k===0;
     stick.children[3].material.emissive.setHex(lit?0x36570a:0);
     stick.children[4].material.emissive.setHex(lit?0x243505:0);
     const a=window.opParams;
     led.material.color.copy(a[0]===3?color.setHex(0x141518):a[0]?color.setRGB(a[1]/255,a[2]/255,a[3]/255,T.SRGBColorSpace):color.setHex([0xffce32,0x1ad989,0x2376ff][usbActive]||0xbbff38));
     led.material.color.multiplyScalar(a[4]/65)
   });
   renderer.render(scene,camera);
   box.classList.add('rendered')
 }
 function resize(){
   const w=box.clientWidth,h=box.clientHeight;
   if(!w||!h)return;
   renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();last='';schedule()
 }
 box.prepend(renderer.domElement);
 new ResizeObserver(resize).observe(box);
 document.addEventListener('visibilitychange',schedule);
 window.renderDevice=schedule;
 resize()
};
