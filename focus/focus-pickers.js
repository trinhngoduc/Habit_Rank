'use strict';
/* focus-pickers.js — Popover dùng chung: chọn ngày, chọn giờ, menu chuột phải cho nhiệm vụ.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let POP=null,popBlock=0,popClosedAt=0;
function popClose(){if(!POP)return;const p=POP;POP=null;popClosedAt=Date.now();p.el.remove();p.onClose&&p.onClose()}
function popOpen(html,o={}){popClose();const el=document.createElement('div');el.className='pop '+(o.cls||'');el.innerHTML=html;document.body.appendChild(el);POP={el,anchor:o.anchor||null,onClose:o.onClose};popPlace(o);return el}
function popPlace(o){const el=POP.el,W=innerWidth,H=innerHeight,r=el.getBoundingClientRect();let l,t;
 if(o.anchor){const a=o.anchor.getBoundingClientRect();l=o.align==='right'?a.right-r.width:a.left;t=a.bottom+6;if(t+r.height>H-8&&a.top-6-r.height>8)t=a.top-6-r.height}
 else{l=o.x||0;t=o.y||0;if(t+r.height>H-8&&t-r.height>=8)t=t-r.height;if(l+r.width>W-8&&l-r.width>=8)l=l-r.width}
 el.style.left=Math.max(8,Math.min(l,W-r.width-8))+'px';el.style.top=Math.max(8,Math.min(t,H-r.height-8))+'px'}
document.addEventListener('pointerdown',e=>{if(!POP||POP.el.contains(e.target))return;if(POP.anchor&&POP.anchor.contains(e.target))popBlock=Date.now();popClose()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')popClose()});
addEventListener('resize',()=>popClose());
document.addEventListener('scroll',e=>{if(POP&&!(e.target.nodeType===1&&POP.el.contains(e.target)))popClose()},true);

/* ---------- Chọn ngày ---------- */
function dpOpen(anchor,o){if(Date.now()-popBlock<250)return;
 const now=new Date(),v=o.value&&/^\d{4}-\d{2}-\d{2}$/.test(o.value)?o.value:'';let vy=v?+v.slice(0,4):now.getFullYear(),vm=v?+v.slice(5,7)-1:now.getMonth();
 const body=()=>{const first=new Date(vy,vm,1),lead=(first.getDay()+6)%7,td=dstr();
  const cells=[...Array(42)].map((_,i)=>{const d=new Date(vy,vm,1-lead+i),k=ds(d),has=S.tasks.some(t=>t.due===k&&!t.done);
   return `<button type="button" class="dp-d ${d.getMonth()!==vm?'out':''} ${k===td?'td':''} ${k===v?'on':''} ${has?'has':''}" data-v="${k}">${d.getDate()}</button>`}).join('');
  return `<div class="dp-q">${quickDates().map(q=>`<button type="button" data-v="${q.k}">${ic(q.i)}<b>${q.n}</b><small>${q.w}</small></button>`).join('')}</div>
  <div class="dp-h"><button type="button" data-n="-1" aria-label="Tháng trước">${ic('chevronLeft')}</button><b>Tháng ${vm+1}, ${vy}</b><button type="button" data-n="1" aria-label="Tháng sau">${ic('chevronRight')}</button></div>
  <div class="dp-w">${['T2','T3','T4','T5','T6','T7','CN'].map(x=>`<span>${x}</span>`).join('')}</div><div class="dp-g">${cells}</div>
  <div class="dp-f">${o.clear===false?'':'<button type="button" data-v="">Xóa ngày</button>'}<span class="sp"></span><button type="button" class="pri-t" data-v="${td}">Hôm nay</button></div>`};
 const el=popOpen(body(),{anchor,x:o.x,y:o.y,cls:'dpk'});
 el.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.n){vm+=+b.dataset.n;if(vm<0){vm=11;vy--}if(vm>11){vm=0;vy++}el.innerHTML=body();return}
  if(b.dataset.v!==undefined){popClose();o.onPick(b.dataset.v)}}}

/* ---------- Chọn giờ ---------- */
function tpOpen(anchor,o){if(Date.now()-popBlock<250)return;
 let [h,m]=/^\d{1,2}:\d{2}$/.test(o.value||'')?o.value.split(':').map(Number):[null,null];
 const mins=[...Array(12)].map((_,i)=>i*5);if(m!==null&&!mins.includes(m)){mins.push(m);mins.sort((a,b)=>a-b)}
 const disp=()=>h===null?'--:--':pad(h)+':'+pad(m??0);
 const html=`<div class="tp-t"><b id="tpd">${disp()}</b><button type="button" data-now="1">Bây giờ</button></div>
  <div class="tp-c"><div class="tp-col" data-c="h">${[...Array(24)].map((_,i)=>`<button type="button" data-h="${i}" class="${h===i?'on':''}">${pad(i)}</button>`).join('')}</div>
  <div class="tp-col" data-c="m">${mins.map(i=>`<button type="button" data-m="${i}" class="${m===i?'on':''}">${pad(i)}</button>`).join('')}</div></div>
  <div class="tp-f"><button type="button" data-x="1">Xóa giờ</button><span class="sp"></span><button type="button" class="pri-t" data-ok="1">Xong</button></div>`;
 const el=popOpen(html,{anchor,x:o.x,y:o.y,cls:'tpk',onClose:o.onClose});
 const sync=()=>{el.querySelector('#tpd').textContent=disp();el.querySelectorAll('[data-h]').forEach(b=>b.classList.toggle('on',+b.dataset.h===h));el.querySelectorAll('[data-m]').forEach(b=>b.classList.toggle('on',+b.dataset.m===m))};
 const center=()=>el.querySelectorAll('.tp-col').forEach(c=>{const s=c.querySelector('.on');if(s)c.scrollTop=s.offsetTop-c.clientHeight/2+s.offsetHeight/2});center();
 const emit=()=>o.onPick(pad(h)+':'+pad(m??0));
 el.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.h!==undefined){h=+b.dataset.h;if(m===null)m=0;sync();emit()}
  else if(b.dataset.m!==undefined){m=+b.dataset.m;if(h===null)h=new Date().getHours();sync();emit()}
  else if(b.dataset.now){const n=new Date();h=n.getHours();m=Math.round(n.getMinutes()/5)*5;if(m===60){m=0;h=(h+1)%24}sync();center();emit()}
  else if(b.dataset.x){popClose();o.onPick('')}
  else if(b.dataset.ok)popClose()}}

/* ---------- Menu chuột phải cho nhiệm vụ ---------- */
let cmT=null;
function cmOpen(tid,x,y,anchor,align){const t=task(tid);if(!t)return;cmT=tid;const q=quickDates(),L=listOf(t);
 const qa=(k,i,n)=>`<button type="button" class="cm-act" data-k="${k}">${ic(i)}<span>${n}</span></button>`;
 const it=(k,i,n,cls='')=>`<button type="button" class="cm-i ${cls}" data-k="${k}">${ic(i)}<span>${n}</span></button>`;
 const html=`<div class="cm-h">${L.id!=='inbox'?`<span class="cm-h-l" style="--lc:${L.c}"><i></i>${esc(L.n)}</span>`:''}<div class="cm-h-t">${esc(t.t)}</div></div>
  <div class="cm-acts${t.done?' cm-acts-1':''}">${qa('open','edit','Mở chi tiết')}${t.done?'':qa('play','play','Tập trung')+qa('sched','clock','Xếp vào lịch')}</div>
  <div class="cm-sh"><span>Hạn</span>${t.due?'<button type="button" class="cm-clr" data-k="nodue">Bỏ hạn</button>':''}</div>
  <div class="cm-q">${q.slice(0,2).concat(q[3]).map(x=>`<button type="button" class="${t.due===x.k?'on':''}" data-k="due" data-v="${x.k}"><b>${x.n}</b><small>${x.w}</small></button>`).join('')}<button type="button" data-k="pick">${ic('calendar')}<b>Chọn…</b></button></div>
  <div class="cm-sh"><span>Ưu tiên</span></div>
  <div class="cm-pr">${['Không','Thấp','Vừa','Cao'].map((n,i)=>`<button type="button" class="p${i} ${priOf(t)===i?'on':''}" data-k="pri" data-v="${i}">${i?ic('flag'):''}<span>${n}</span></button>`).join('')}</div>
  ${visibleLists().length?`<div class="cm-sh"><span>Danh sách</span></div><div class="cm-ls"><button type="button" class="${L.id==='inbox'?'on':''}" style="--lc:#64748b" data-k="list" data-v="inbox"><i></i><span>Không có</span></button>${visibleLists().map(l=>`<button type="button" class="${L.id===l.id?'on':''}" style="--lc:${l.c}" data-k="list" data-v="${l.id}"><i></i><span>${esc(l.n)}</span></button>`).join('')}</div>`:''}
  <div class="cm-sep"></div>
  <div class="cm-foot">${it('done',t.done?'repeat':'checkCircle',t.done?'Mở lại việc':'Đánh dấu hoàn thành')}<div class="cm-foot2">${it('dup','copy','Nhân bản')}${it('del','trash','Xóa việc','dg')}</div></div>`;
 const el=popOpen(html,{anchor,align,x,y,cls:'cmk'});
 el.onclick=e=>{const b=e.target.closest('button[data-k]');if(!b)return;const k=b.dataset.k,v=b.dataset.v,t=task(cmT);if(!t)return;
  if(k==='pick'){const r=el.getBoundingClientRect();popClose();dpOpen(null,{x:r.left,y:r.top,value:t.due,onPick:d=>{t.due=d;save();render();if(d)toast('Đã đặt hạn: '+dueTxt(d),'ok')}});return}
  popClose();
  if(k==='open')A.open(t.id);else if(k==='play')A.play(t.id);else if(k==='sched')A.sched(t.id);
  else if(k==='due'){t.due=v;save();render();toast('Đã đặt hạn: '+dueTxt(v),'ok')}
  else if(k==='nodue'){t.due='';save();render()}
  else if(k==='pri'){applyPri(t,+v);save();render()}
  else if(k==='list')assignList(t.id,v);
  else if(k==='done')A.ck(t.id,null);
  else if(k==='dup'){const n=JSON.parse(JSON.stringify(t));n.id=uid();n.t=t.t+' (bản sao)';n.done=false;(n.sub||[]).forEach(x=>x.d=false);S.tasks.push(n);save();render();toast('Đã nhân bản việc','ok')}
  else if(k==='del')delTask(t.id)}}
document.addEventListener('contextmenu',e=>{if(typeof D!=='undefined'&&D)return;const r=e.target.closest('.row[data-id],.mq-row[data-id]');if(!r)return;e.preventDefault();cmOpen(r.dataset.id,e.clientX,e.clientY)});
