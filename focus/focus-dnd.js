'use strict';
/* focus-dnd.js — Kéo thả bằng con trỏ (chuột + cảm ứng) trên Lịch:
   • Kéo khối giờ: đổi giờ (bước 15 phút) hoặc thả lên ô ngày ở thanh tuần để chuyển sang ngày khác
   • Kéo mép trên / mép dưới khối: đổi giờ bắt đầu / độ dài
   • Điện thoại: giữ nhẹ một nhiệm vụ rồi kéo vào lịch, thanh tuần, ô tháng hoặc ma trận
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let D=null,dsup=0;
const DSNAP=15,DHOLD=260,DMV=5;
const dsn=m=>Math.round(m/DSNAP)*DSNAP;
const dtgt=(x,y)=>{const e=document.elementFromPoint(x,y);if(!e)return{};return{wk:e.closest('.wk > button[data-a="day"], .wkc-dh'),q:e.closest('.quad'),tg:e.closest('.tg'),li:e.closest('[data-list]'),rw:e.closest('.row[data-drag]')}};
const dclr=()=>$$('.dnd-over,.dnd-before,.dnd-after').forEach(x=>x.classList.remove('dnd-over','dnd-before','dnd-after'));
const hm=m=>pad(m/60|0)+':'+pad(m%60);

function dinit(e,k,id,el){
 D={k,id,el,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,pid:e.pointerId,touch:e.pointerType==='touch',on:false,wrap:$('.tl-wrap'),lst:k==='task'?el.closest('.lst[data-grp]'):null,ins:null};
 D.sc0=D.wrap?D.wrap.scrollTop:0;
 if(k!=='task'){const b=S.blocks.find(x=>x.id===id);if(!b){D=null;return}D.b=b;D.s0=b.s;D.d0=b.d;D.ns=b.s;D.nd=b.d}
 if(k==='top'){dbegin();return}
 if(D.touch)D.tm=setTimeout(()=>{if(D&&!D.on)dbegin()},DHOLD);
}
function dbegin(){
 D.on=true;document.body.classList.add('dnd');D.el.classList.add('dragging');
 try{navigator.vibrate?.(12)}catch(e){}
 if(D.k==='task'){const t=task(D.id),g=document.createElement('div');g.className='dnd-ghost';g.textContent=t?t.t:'';document.body.appendChild(g);D.ghost=g}
 dupd();dloop();
}
function dupd(){
 if(!D||!D.on)return;dclr();const T=dtgt(D.x,D.y);
 if(D.ghost)D.ghost.style.transform=`translate(${D.x+14}px,${D.y+14}px)`;
 const colHover=D.k==='blk'&&T.tg&&T.tg.dataset.day&&T.tg.dataset.day!==D.b.day?T.tg:null;
 const over=T.wk||colHover||(D.k==='task'?(T.q||T.li):null);if(over)over.classList.add('dnd-over');
 const dy=(D.y-D.y0)+((D.wrap?D.wrap.scrollTop:0)-D.sc0);
 if(D.k==='blk'){
  D.ns=Math.max(0,Math.min(1440-D.d0,dsn(D.s0+dy)));
  if(!T.wk){D.el.style.top=D.ns+'px';D.el.style.opacity=colHover?'.7':'';const sm=D.el.querySelector('small');if(sm)sm.textContent=hm(D.ns)+'–'+hm(D.ns+D.d0)}
  else D.el.style.opacity='.45';
 }else if(D.k==='top'){
  D.ns=Math.max(0,Math.min(D.s0+D.d0-15,dsn(D.s0+dy)));D.nd=D.s0+D.d0-D.ns;
  D.el.style.top=D.ns+'px';D.el.style.height=Math.max(D.nd,24)+'px';const sm=D.el.querySelector('small');if(sm)sm.textContent=hm(D.ns)+'–'+hm(D.ns+D.nd);
 }else if(D.k==='task'){
  D.ins=null;
  if(T.tg)tgPreview(T.tg,D.y,D.id);
  else tgPreviewClear();
  if(!T.tg&&!over&&T.rw&&D.lst&&T.rw.closest('.lst[data-grp]')===D.lst&&T.rw.dataset.drag!==D.id){
   const rc=T.rw.getBoundingClientRect(),after=D.y>rc.top+rc.height/2;
   T.rw.classList.add(after?'dnd-after':'dnd-before');D.ins={dst:T.rw.dataset.drag,after};
  }
 }
}
/* Tự cuộn lịch khi kéo sát mép trên/dưới */
function dloop(){
 if(!D||!D.on)return;
 if(D.wrap){const r=D.wrap.getBoundingClientRect(),z=44;let v=0;if(D.y<r.top+z&&D.y>r.top-80)v=-Math.ceil((r.top+z-D.y)/4);else if(D.y>r.bottom-z&&D.y<r.bottom+80)v=Math.ceil((D.y-(r.bottom-z))/4);
  if(v){D.wrap.scrollTop+=v;dupd()}}
 requestAnimationFrame(dloop);
}
function dabort(){if(!D)return;clearTimeout(D.tm);D=null}
function dend(cancel){
 const d=D;if(!d)return;clearTimeout(d.tm);D=null;if(!d.on)return;
 document.body.classList.remove('dnd');d.el.classList.remove('dragging');d.el.style.opacity='';d.ghost?.remove();tgPreviewClear();dclr();dsup=Date.now();
 if(cancel){render(true);return}
 const T=dtgt(d.x,d.y);let ch=false;
 if(d.k==='blk'){
  const targetDay=(T.wk&&T.wk.dataset.id)||(T.tg&&T.tg.dataset.day)||'';
  if(targetDay&&targetDay!==d.b.day){const oldDay=d.b.day,newDay=targetDay;d.b.day=newDay;const bt=task(d.b.tid);if(bt&&!bt.rep&&bt.due===oldDay&&!S.blocks.some(x=>x.id!==d.b.id&&x.tid===bt.id&&x.day===oldDay))bt.due=newDay;ch=true}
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
 if(e.target.closest('.rz'))return;
 const zt=e.target.closest('.rzt');
 if(zt){if(e.pointerType==='touch')return;const bl=zt.closest('.blk');dinit(e,'top',bl.dataset.id,bl);if(D){zt.setPointerCapture?.(e.pointerId);e.preventDefault()}return}
 const bl=e.target.closest('.blk:not(.ext)');
 if(bl){dinit(e,'blk',bl.dataset.id,bl);return}
 if(e.pointerType==='touch'){const r=e.target.closest('.row[data-drag]');if(r&&!e.target.closest('button'))dinit(e,'task',r.dataset.drag,r)}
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
/* Chặn cú bấm sinh ra sau khi thả để không mở hộp thoại khối */
document.addEventListener('click',e=>{if(Date.now()-dsup<350){e.stopPropagation();e.preventDefault()}},true);
