(()=>{
 const nav=document.createElement('nav'), advanced=$('advanced'), editor=$('editor').parentElement;
 nav.id='primary';nav.setAttribute('role','tablist');
 $('cards').before(nav);
 function switches(id){
   const group=document.createElement('div'),select=$(id);
   group.className='switch';select.before(group);select.hidden=true;
   for(const option of select.options){
     const b=document.createElement('button');
     b.textContent=option.text;
     b.onclick=()=>{
       if(select.disabled)return;
       select.value=option.value;
       select.onchange();
       refresh();
     };
     group.append(b);
   }
   return group;
 }
 const hands=switches('hand'),banks=switches('bank');
 function refresh(){
   document.body.dataset.side=side;
   for(const [group,index] of [[hands,side],[banks,gyroBank(side)-1]]){
     [...group.children].forEach((button,i)=>{
       button.classList.toggle('active',i===index);
       button.setAttribute('aria-pressed',i===index);
       button.disabled=group===hands&&!!role&&i!==role-1;
     });
   }
 }
 const render=$('hand').onchange;
 $('hand').onchange=()=>{side=+$('hand').value;render();edit();refresh()};
 for(const id of ['left','right'])$(id).onclick=()=>{
   $('hand').value=id==='left'?0:1;
   $('hand').onchange();
 };
 window.refreshSwitches=refresh;
 const pages=new Map([
   [1,[$('hand').parentElement,$('options'),$('matrix').parentElement]],
   [6,[$('protocol').parentElement]],
   [10,[$('hand').parentElement,$('touchOptions')]],
   [11,[$('hand').parentElement,$('wheelOptions')]]
 ]);
 for(let i=0;i<12;i++){
   const b=document.createElement('button');nav.append(b);b.setAttribute('role','tab');
   b.onclick=()=>{
     $('cards').hidden=i!==0;
     editor.hidden=![2,3,4].includes(i);
     document.querySelector('footer').hidden=i!==6;
     document.querySelector('main>details,#panel>details').hidden=i!==6;
     advanced.hidden=!pages.has(i);
     for(const el of advanced.children)
       el.hidden=el!==advanced.firstElementChild&&el!==$('result')&&!pages.get(i)?.includes(el);
     for(const id of ['layer','duplicate','blankLayer'])$(id).hidden=i!==1&&!(id==='layer'&&i===10);
     if(!editor.hidden)tab=[0,2,3][i-2];
     $('hand').value=side;
     // Rebuild mapping selectors only for pages that display them.
     if([1,10,11].includes(i))render();
     if(!editor.hidden)edit();
     refresh();
   };
 }
})();
