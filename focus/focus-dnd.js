'use strict';
/* focus-dnd.js — Kéo thả bằng con trỏ (chuột + cảm ứng) trên Lịch:
   • Kéo khối giờ: đổi giờ (bước 15 phút) hoặc thả lên ô ngày ở thanh tuần để chuyển sang ngày khác
   • Kéo mép trên / mép dưới khối: đổi giờ bắt đầu / độ dài
   • Điện thoại: giữ nhẹ một nhiệm vụ rồi kéo vào lịch, thanh tuần, ô tháng hoặc ma trận
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let D=null,dsup=0;
const DSNAP=15,DHOLD=260,DMV=5;
const dsn=m=>Math.round(m/DSNAP)*DSNAP;
const dtgt=(x,y)=>{const e=document.elementFromPoint(x,y);if(!e)return{};return{wk:e.closest('.wk > button[data-a="day"], .wkc-dh'),q:e.closest('.quad'),tg:e.closest('.tg'),li:e.closest('[data-list]'),rw:e.closest('.row[data-drag]'),ar:e.closest('.q12-ar[data-aid]'),gi:e.closest('.q12-gitem[data-gid]')}};
const dclr=()=>$$('.dnd-over,.dnd-before,.dnd-after').forEach(x=>x.classList.remove('dnd-over','dnd-before','dnd-after'));
const hm=m=>pad(m/60|0)+':'+pad(m%60);

function dinit(e,k,id,el){
 if(k==='create')$$('.blk.dnd-create').forEach(x=>x.remove());
 D={k,id,el,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,pid:e.pointerId,touch:e.pointerType==='touch',on:false,wrap:el.closest?.('.tl-wrap')||$('.tl-wrap'),lst:k==='task'?el.closest('.lst[data-grp]'):null,ins:null,pv:null};
 D.sc0=D.wrap?D.wrap.scrollTop:0;
 if(k==='blk'||k==='top'){const b=S.blocks.find(x=>x.id===id);if(!b){D=null;return}D.b=b;D.s0=b.s;D.d0=b.d;D.ns=b.s;D.nd=b.d}
 else if(k==='create'){const r=el.getBoundingClientRect();D.s0=Math.max(0,Math.min(1425,dsn(e.clientY-r.top)));D.ns=D.s0;D.nd=15}
 if(k==='top'){dbegin();return}
 if(D.touch)D.tm=setTimeout(()=>{if(D&&!D.on)dbegin()},DHOLD);
}
function dbegin(){
 D.on=true;document.body.classList.add(D.k==='create'||D.k==='top'?'dnd-create':'dnd');if(D.k!=='create')D.el.classList.add('dragging');
 try{navigator.vibrate?.(12)}catch(e){}
 if(D.k==='task'){const t=task(D.id),g=document.createElement('div');g.className='dnd-ghost';g.textContent=t?t.t:'';document.body.appendChild(g);D.ghost=g}
 else if(D.k==='wkq12'&&typeof q12Cur==='function'){const a=q12Cur().actions.find(x=>x.id===D.id),g=document.createElement('div');g.className='dnd-ghost';g.textContent=a?a.t:'';document.body.appendChild(g);D.ghost=g}
 else if(D.k==='q12a'&&typeof q12Cur==='function'){const a=q12Cur().actions.find(x=>x.id===D.id),g=document.createElement('div');g.className='dnd-ghost';g.textContent=a?a.t:'';document.body.appendChild(g);D.ghost=g}
 else if(D.k==='q12g'&&typeof q12Cur==='function'){const gl=q12Cur().goals.find(x=>x.id===D.id),g=document.createElement('div');g.className='dnd-ghost';g.textContent=gl?gl.title:'';document.body.appendChild(g);D.ghost=g}
 dupd();dloop();
}
function dupd(){
 if(!D||!D.on)return;dclr();const T=dtgt(D.x,D.y);
 if(D.ghost)D.ghost.style.transform=`translate(${D.x+14}px,${D.y+14}px)`;
 const colHover=D.k==='blk'&&T.tg&&T.tg.dataset.day&&T.tg.dataset.day!==D.b.day?T.tg:null;
 const over=T.wk||colHover||((D.k==='task'||D.k==='q12a')?T.li:null)||(D.k==='task'?T.q:null);if(over)over.classList.add('dnd-over');
 const dy=(D.y-D.y0)+((D.wrap?D.wrap.scrollTop:0)-D.sc0);
 if(D.k==='blk'){
  D.ns=Math.max(0,Math.min(1440-D.d0,dsn(D.s0+dy)));
  if(!T.wk){D.el.style.top=D.ns+'px';D.el.style.opacity=colHover?'.7':'';const sm=D.el.querySelector('small');if(sm)sm.textContent=hm(D.ns)+'–'+hm(D.ns+D.d0)}
  else D.el.style.opacity='.45';
 }else if(D.k==='top'){
  D.ns=Math.max(0,Math.min(D.s0+D.d0-15,dsn(D.s0+dy)));D.nd=D.s0+D.d0-D.ns;
  const h=Math.max(D.nd,24);D.el.style.top=D.ns+'px';D.el.style.height=h+'px';D.el.classList.toggle('compact',h<42);if(D.el.classList.contains('wk-blk'))D.el.classList.toggle('tall',h>=90);const sm=D.el.querySelector('small');if(sm){const sep=D.el.classList.contains('wk-blk')?' – ':'–';sm.textContent=hm(D.ns)+sep+hm(D.ns+D.nd)}
 }else if(D.k==='create'){
  const r=D.el.getBoundingClientRect(),cur=Math.max(0,Math.min(1440,dsn(D.y-r.top)));
  let s=D.s0,e=cur;
  if(cur<D.s0){e=D.s0;s=Math.max(0,Math.max(cur,e-480))}
  else{s=D.s0;e=Math.min(1440,Math.min(cur,s+480))}
  if(e<=s){if(s>=1425){s=1425;e=1440}else e=s+15}
  D.ns=s;D.nd=e-s;
  let pv=D.pv;if(!pv){pv=document.createElement('div');D.el.appendChild(pv);D.pv=pv}
  const h=Math.max(D.nd,24),isWk=D.el.classList.contains('wkc-col'),sep=isWk?' – ':'–';
  pv.className=`blk ${isWk?'wk-blk ':''}dnd-create${h<42?' compact':h>=90?' tall':''}`;
  pv.style.top=D.ns+'px';pv.style.height=h+'px';
  pv.innerHTML=`<span class="${isWk?'wk-bt':'blk-bt'}">(Chưa có tiêu đề)</span><small>${hm(D.ns)}${sep}${hm(D.ns+D.nd)}</small>`;
 }else if(D.k==='q12a'){
  D.ins=null;
  if(!over&&T.ar&&T.ar.dataset.aid!==D.id&&typeof q12Cur==='function'){
   const acts=q12Cur().actions,sa=acts.find(x=>x.id===D.id),da=acts.find(x=>x.id===T.ar.dataset.aid);
   if(sa&&da&&!!sa.done===!!da.done){
    const rc=T.ar.getBoundingClientRect(),after=D.y>rc.top+rc.height/2;
    T.ar.classList.add(after?'dnd-after':'dnd-before');D.ins={dst:T.ar.dataset.aid,after};
   }
  }
 }else if(D.k==='q12g'){
  D.ins=null;
  if(T.gi&&T.gi.dataset.gid!==D.id){
   const rc=T.gi.getBoundingClientRect(),after=D.y>rc.top+rc.height/2;
   T.gi.classList.add(after?'dnd-after':'dnd-before');D.ins={dst:T.gi.dataset.gid,after};
  }
 }else if(D.k==='task'||D.k==='wkq12'){
  D.ins=null;
  if(T.tg){
   const q12a=D.k==='wkq12'&&typeof q12Cur==='function'?q12Cur()?.actions?.find(x=>x.id===D.id):null;
   tgPreview(T.tg,D.y,D.k==='task'?D.id:(q12a?.tid||null),q12a);
  }else tgPreviewClear();
  if(D.k==='task'&&!T.tg&&!over&&T.rw&&D.lst&&T.rw.closest('.lst[data-grp]')===D.lst&&T.rw.dataset.drag!==D.id){
   const rc=T.rw.getBoundingClientRect(),after=D.y>rc.top+rc.height/2;
   T.rw.classList.add(after?'dnd-after':'dnd-before');D.ins={dst:T.rw.dataset.drag,after};
  }
 }
}
/* Tự cuộn lịch khi kéo sát mép trên/dưới */
function dloop(){
 if(!D||!D.on)return;
 if(D.wrap){const r=D.wrap.getBoundingClientRect(),z=44,topOff=D.wrap.querySelector('.wkc-top')?.offsetHeight||0;let v=0;if(D.y<r.top+topOff+z&&D.y>r.top-80)v=-Math.ceil((r.top+topOff+z-D.y)/4);else if(D.y>r.bottom-z&&D.y<r.bottom+80)v=Math.ceil((D.y-(r.bottom-z))/4);
  if(v){const prev=D.wrap.scrollTop;D.wrap.scrollTop=prev+v;if(D.wrap.scrollTop!==prev)dupd()}}
 requestAnimationFrame(dloop);
}
function dabort(){if(!D)return;clearTimeout(D.tm);D=null;if(typeof flushPendingRender==='function')flushPendingRender()}
function dend(cancel){
 const d=D;if(!d)return;clearTimeout(d.tm);D=null;if(!d.on){if(typeof flushPendingRender==='function')flushPendingRender();return}
 document.body.classList.remove('dnd','dnd-create');d.el.classList.remove('dragging');d.el.style.opacity='';d.ghost?.remove();tgPreviewClear();dclr();dsup=Date.now();
 if(cancel){d.pv?.remove();render(true);return}
 if(d.k==='create'){openQuickSched(d.id,d.ns,d.nd);return}
 const T=dtgt(d.x,d.y);let ch=false;
 if(d.k==='wkq12'){
  const t=typeof ensureQ12Task==='function'?ensureQ12Task(d.id,{due:''}):null;
  if(!t){render(true);return}
  if(T.tg){const r=T.tg.getBoundingClientRect();place(t.id,d.y-r.top,T.tg.dataset.day);return}
  if(T.wk){setTaskDue(t,T.wk.dataset.id);ch=true}
  else if(T.li){assignList(t.id,T.li.dataset.list);return}
  if(ch){save();render()}else render(true);
  return;
 }
 if(d.k==='q12a'){
  if(T.li&&typeof q12AssignList==='function'){q12AssignList(d.id,T.li.dataset.list);return}
  if(d.ins&&typeof q12ReorderAction==='function'){q12ReorderAction(d.id,d.ins.dst,d.ins.after);return}
  render(true);return;
 }
 if(d.k==='q12g'){
  if(d.ins&&typeof q12ReorderGoal==='function'){q12ReorderGoal(d.id,d.ins.dst,d.ins.after);return}
  render(true);return;
 }
 if(d.k==='blk'){
  const targetDay=(T.wk&&T.wk.dataset.id)||(T.tg&&T.tg.dataset.day)||'';
  if(targetDay&&targetDay!==d.b.day){const oldDay=d.b.day,newDay=targetDay;d.b.day=newDay;delete d.b.arch;const bt=task(d.b.tid);if(bt&&!bt.rep&&(bt.due===oldDay||!bt.due)&&!S.blocks.some(x=>x.id!==d.b.id&&x.tid===bt.id&&x.day===oldDay))bt.due=newDay;ch=true}
  if(!T.wk&&d.ns!==d.s0){d.b.s=d.ns;ch=true}
  if(ch)d.b.mu=Date.now();
 }else if(d.k==='top'){
  if(d.ns!==d.s0||d.nd!==d.d0){d.b.s=d.ns;d.b.d=d.nd;d.b.mu=Date.now();ch=true}
 }else{
  const t=task(d.id);if(!t){render(true);return}
  if(T.tg){const r=T.tg.getBoundingClientRect();place(d.id,d.y-r.top,T.tg.dataset.day);return}
  if(T.wk){setTaskDue(t,T.wk.dataset.id);ch=true}
  else if(T.li){assignList(d.id,T.li.dataset.list);return}
  else if(T.q){applyQuad(t,+T.q.dataset.q);ch=true}
  else if(d.ins){reorderInGroup(d.id,d.ins.dst,d.ins.after,d.lst);return}
 }
 if(ch){save();render()}else render(true);
}

document.addEventListener('pointerdown',e=>{
 if(D||(e.pointerType==='mouse'&&e.button!==0))return;
 if(e.pointerType!=='touch'&&e.target.closest('.rz'))return;
 const zt=e.target.closest('.rzt');
 if(zt){if(e.pointerType==='touch')return;const bl=zt.closest('.blk');dinit(e,'top',bl.dataset.id,bl);if(D){zt.setPointerCapture?.(e.pointerId);e.preventDefault()}return}
 const bl=e.target.closest('.blk:not(.ext)');
 if(bl){dinit(e,'blk',bl.dataset.id,bl);return}
 const tg=e.target.closest('.tg');
 if(tg&&!(typeof pick!=='undefined'&&pick)&&!e.target.closest('.blk')&&!(e.pointerType==='touch'&&e.target.closest('.wkc-free'))){dinit(e,'create',tg.dataset.day||day,tg);return}
 if(e.pointerType==='touch'){
  const wqa=e.target.closest('.wkc-item[data-wkq12drag]');if(wqa){dinit(e,'wkq12',wqa.dataset.wkq12drag,wqa);return}
  const wi=e.target.closest('.wkc-item[data-drag]');if(wi){dinit(e,'task',wi.dataset.drag,wi);return}
  const ar=e.target.closest('.q12-ar[data-aid]');if(ar&&!e.target.closest('button,.dd')){dinit(e,'q12a',ar.dataset.aid,ar);return}
  const gi=e.target.closest('.q12-gitem[data-gid]');if(gi&&!e.target.closest('button,.dd')){dinit(e,'q12g',gi.dataset.gid,gi);return}
  const r=e.target.closest('.row[data-drag]');if(r&&!e.target.closest('button'))dinit(e,'task',r.dataset.drag,r)
 }
});
document.addEventListener('pointermove',e=>{
 if(!D||e.pointerId!==D.pid)return;D.x=e.clientX;D.y=e.clientY;
 if(!D.on){const m=Math.hypot(D.x-D.x0,D.y-D.y0);if(D.touch){if(m>10)dabort()}else if(m>DMV)dbegin();return}
 e.preventDefault();dupd();
});
document.addEventListener('pointerup',e=>{if(D&&e.pointerId===D.pid){D.x=e.clientX;D.y=e.clientY;dend(false)}});
document.addEventListener('pointercancel',e=>{if(D&&e.pointerId===D.pid){if(D.on)dend(true);else dabort()}});
document.addEventListener('touchmove',e=>{if(D&&D.on&&e.cancelable)e.preventDefault()},{passive:false});
document.addEventListener('contextmenu',e=>{if(D)e.preventDefault()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&D&&D.on)dend(true)});
/* Chặn cú bấm sinh ra sau khi thả trên lịch để không kích hoạt thêm slot/khối */
document.addEventListener('click',e=>{if(Date.now()-dsup<350&&!e.target.closest('dialog > *')){e.stopPropagation();e.preventDefault()}},true);
