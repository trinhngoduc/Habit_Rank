'use strict';
/* focus-views.js — Giao diện: lịch gộp nhiệm vụ + bấm giờ tập trung phía dưới, danh sách tất cả, ma trận, thống kê, thanh bên, khung chi tiết, render().
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
const row=(t,sp=false)=>{const sb=t.sub||[],L=listOf(t),late=t.due&&t.due<dstr()&&!t.done,dg=!t.done?` draggable="true" data-drag="${t.id}"`:'';
 return `<div class="row ${t.done?'done':''} ${sel===t.id?'sel':''} ${sp&&pick===t.id?'picking':''}"${dg} data-a="open" data-id="${t.id}"><button class="ck p${t.p||0} ${t.done?'dn':''}" data-a="ck" data-id="${t.id}" aria-label="Xong"></button>
 <div class="tt"><b>${chip(L)}${esc(t.t)}</b><small>${t.due&&!sp?`<span class="${late?'late':''}">${dueTxt(t.due)}${t.tm?' '+t.tm:''}</span>`:t.tm?`<span>${t.tm}</span>`:''}${t.rep?`<span class="mi">${ic('repeat')}</span>`:''}${sb.length?`<span class="mi">${ic('subtasks')}${sb.filter(x=>x.d).length}/${sb.length}</span>`:''}${t.est?`<span>~${t.est}p</span>`:''}${(t.tags||[]).map(g=>`<span class="tg2">#${esc(g)}</span>`).join('')}</small></div>
 ${sp&&!t.done?`<button class="pk pk-play ${P.run&&P.tid===t.id?'on':''}" data-a="play" data-id="${t.id}" title="Tập trung ngay vào việc này">${ic('play')}</button><button class="pk ${pick===t.id?'on':''}" data-a="pick" data-id="${t.id}" title="Chọn để xếp vào lịch hôm nay">${ic('clock')}</button>`:''}</div>`};

const V={
today(){const l=S.tasks.filter(pass).sort(cmp2),cl=flt.startsWith('l:')&&S.lists.find(x=>x.id===flt.slice(2));
 let h=(cl?`<button class="lm" data-a="lmore">${ic('more')}<span>Sửa tên, màu, xóa danh sách</span></button>`:'')+`<div class="add">${ic('plus','add-ic')}<input id="q" placeholder="Thêm việc${cl?' vào “'+esc(cl.n)+'”':''} (vd: nộp bài mai !3 #toán)" enterkeyhint="done"></div>`;
 const g={};l.forEach(t=>{const k=!t.due?'Không có ngày':t.due<dstr()?'Quá hạn':dueTxt(t.due);(g[k]=g[k]||[]).push(t)});
 h+=Object.entries(g).map(([k,a])=>`<div class="grp ${k==='Quá hạn'?'late':''}">${k} · ${a.length}</div><div class="lst">${a.map(t=>row(t)).join('')}</div>`).join('')||'<p class="hint">Trống trải quá. Thêm việc ở ô phía trên.</p>';
 const dn=flt==='all'?S.tasks.filter(t=>t.done).sort(cmp2):flt.startsWith('l:')?S.tasks.filter(t=>t.done&&listOf(t).id===flt.slice(2)).sort(cmp2):[];
 if(dn.length)h+=`<details class="done-wrap"><summary class="grp">Đã hoàn thành · ${dn.length}</summary><div class="lst">${dn.map(t=>row(t)).join('')}</div></details>`;
 return h},

cal(){const n0=new Date(),f=new Date(n0.getFullYear(),n0.getMonth()+cm,1),y=f.getFullYear(),m=f.getMonth(),n=new Date(y,m+1,0).getDate(),lead=(f.getDay()+6)%7;let c='';
 for(let i=0;i<lead;i++)c+='<span></span>';
 for(let d=1;d<=n;d++){const k=ds(new Date(y,m,d)),ts=S.tasks.filter(t=>t.due===k&&!t.done).sort(cmp2);c+=`<button class="mc ${k===dstr()?'td':''} ${k===day?'on':''}" data-a="cday" data-id="${k}"><b>${d}</b>${ts.slice(0,3).map(t=>{const L=listOf(t);return `<i style="--c:${L.id==='inbox'?PCOL[t.p||0]:L.c}">${esc(t.t)}</i>`}).join('')}${EXT.filter(x=>ds(new Date(x.s))===k).slice(0,2).map(x=>`<i style="--c:#94a3b8">${esc(x.t)}</i>`).join('')}${ts.length>3?`<s>+${ts.length-3}</s>`:''}</button>`}
 const dl=S.tasks.filter(t=>t.due===day).sort(cmp2);
 return `<div class="plan-bar m"><div class="wk-wrap">
  <div class="wk"><button class="nv" data-a="cmn" data-id="-1" aria-label="Tháng trước">${ic('chevronLeft')}</button><b class="cmt">Tháng ${m+1}, ${y}</b><button class="nv" data-a="cmn" data-id="1" aria-label="Tháng sau">${ic('chevronRight')}</button></div>
  <div class="today-row"><button class="lm today" data-a="cmn" data-id="0" ${cm===0&&day===dstr()?'disabled':''}>Hôm nay</button><span class="today-lbl">${new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})}</span>
   <div class="seg"><button data-a="cmode" data-id="d">Ngày</button><button data-a="cmode" data-id="m" class="on">Tháng</button></div></div>
 </div></div>
 <div class="cmw">${['T2','T3','T4','T5','T6','T7','CN'].map(x=>`<span>${x}</span>`).join('')}</div><div class="cmg">${c}</div>
 <h4 class="dayh">${toD(day).toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})}</h4>
 <div class="add">${ic('plus','add-ic')}<input id="q" placeholder="Thêm nhiệm vụ cho ${day===dstr()?'hôm nay':dueTxt(day)} (vd: nộp bài !3 #toán)" enterkeyhint="done"></div>
 <div class="lst">${dl.map(t=>row(t,true)).join('')||'<p class="hint">Không có việc nào trong ngày này.</p>'}</div>
 <section id="plan-pomo" class="plan-pomo"></section>`},

matrix(){const c={1:'--m1',2:'--m2',3:'--m3',4:'--m4'},u=S.tasks.filter(t=>!t.done);
 return `<div class="mx">${[1,2,3,4].map(q=>{const l=u.filter(t=>quad(t)===q).sort(cmp);
  const items=l.map(t=>{const L=listOf(t),late=t.due&&t.due<dstr();
   return `<div class="mq-row ${sel===t.id?'sel':''}" draggable="true" data-drag="${t.id}" data-a="open" data-id="${t.id}"><button class="mq-ck" data-a="ck" data-id="${t.id}" aria-label="Xong"></button><span class="mq-t">${chip(L)}${esc(t.t)}</span><span class="mq-meta">${t.due?`<em class="${late?'late':''}">${dueTxt(t.due)}</em>`:''}</span></div>`}).join('');
  return `<section class="card quad" data-q="${q}" style="--c:var(${c[q]})"><div class="mq-h"><span class="mq-num">${QN[q][0]}</span><h3>${QN[q][1]}</h3><button class="mq-plus" data-a="madd" data-id="${q}" title="Thêm việc vào ô này">${ic('plus')}</button></div><div class="mq-add" data-qa="${q}"><input class="mq-inp" data-q="${q}" placeholder="Nhập tên việc, nhấn Enter…"></div><div class="mq-list">${items||'<div class="mq-empty">Không có nhiệm vụ</div>'}</div></section>`}).join('')}</div>`},

plan(){return cmode==='m'?V.cal():V.planDay()},

planDay(){const d0=toD(day),mon=new Date(d0),td=dstr();mon.setDate(d0.getDate()-((d0.getDay()+6)%7));
 const wk=[...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);const k=ds(d);const has=S.tasks.some(t=>t.due===k&&!t.done)||S.blocks.some(b=>b.day===k);return `<button data-a="day" data-id="${k}" class="${k===day?'on':''} ${k===td?'td':''}"><span>${i<6?'T'+(i+2):'CN'}</span><span class="n">${d.getDate()}</span>${has?'<i class="dot"></i>':'<i class="dot off"></i>'}</button>`}).join('');
 const bs=S.blocks.filter(b=>b.day===day).sort((a,b)=>a.s-b.s),lanes=[],L=new Map();bs.forEach(b=>{let i=lanes.findIndex(e=>e<=b.s);if(i<0)i=lanes.length;lanes[i]=b.s+b.d;L.set(b.id,i)});const n=lanes.length||1;
 const now=new Date(),nm=now.getHours()*60+now.getMinutes();
 const over=day===td?S.tasks.filter(t=>!t.done&&t.due&&t.due<td).sort(cmp2):[];
 const todo=S.tasks.filter(t=>!t.done&&t.due===day).sort(cmp2);
 const done=S.tasks.filter(t=>t.done&&t.due===day).sort(cmp2);
 const pt=pick&&task(pick);
 const dayLbl=d0.toLocaleDateString('vi-VN',{weekday:'short',day:'numeric',month:'numeric'});
 return `<div class="plan-bar">
  <div class="wk-wrap">
   <div class="wk"><button class="nv" data-a="wk" data-id="-7" aria-label="Tuần trước">${ic('chevronLeft')}</button>${wk}<button class="nv" data-a="wk" data-id="7" aria-label="Tuần sau">${ic('chevronRight')}</button></div>
   <div class="today-row"><button class="lm today" data-a="day" data-id="${td}" ${day===td?'disabled':''}>Hôm nay</button><span class="today-lbl">${d0.toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})}</span>
    <div class="seg"><button data-a="cmode" data-id="d" class="on">Ngày</button><button data-a="cmode" data-id="m">Tháng</button></div></div>
  </div>
 </div>
 <div class="plan-split">
  <section class="plan-left">
   <div class="plan-lh">
    <h4>Nhiệm vụ · ${day===td?'Hôm nay':dayLbl}</h4>
    <span class="cnt-b">${todo.length}</span>
   </div>
   <div class="add">${ic('plus','add-ic')}<input id="q" placeholder="Thêm việc cho ${day===td?'hôm nay':dayLbl} (vd: nộp bài !3 #toán)" enterkeyhint="done"></div>
   <div class="plan-left-scroll">
    ${over.length?`<div class="grp late">Quá hạn · ${over.length}</div><div class="lst">${over.map(t=>row(t,true)).join('')}</div>`:''}
    <div class="lst">${todo.map(t=>row(t,true)).join('')||'<p class="hint">Chưa có nhiệm vụ nào cho ngày này.</p>'}</div>
    ${done.length?`<details class="done-wrap"><summary class="grp">Đã xong · ${done.length}</summary><div class="lst">${done.map(t=>row(t,true)).join('')}</div></details>`:''}
   </div>
  </section>
  <section class="plan-right">
   <div class="plan-rh">
    <h4>Lịch · ${day===td?'Hôm nay':dayLbl}</h4>
    ${bs.length?`<button class="lm" data-a="gday">${ic('calendar')}<span>Đồng bộ</span></button>`:''}
   </div>
   ${pt?`<div class="pick-bar"><span>Đang xếp: <b>${esc(pt.t)}</b> — chạm giờ bên dưới</span><button data-a="pick" data-id="${pt.id}" aria-label="Hủy">${ic('x')}</button></div>`:''}
   <div class="tl-wrap">
    <div class="tl">${[...Array(24)].map((_,i)=>`<span class="hl" style="top:${i*60}px">${pad(i)}:00</span>`).join('')}
     <div class="tg" data-a="slot">${extDay(day)}${bs.map(b=>{const t=task(b.tid);return `<button class="blk" data-a="blk" data-id="${b.id}" style="--c:var(--q${t?quad(t):4});top:${b.s}px;height:${Math.max(b.d,24)}px;left:${L.get(b.id)*100/n}%;width:${100/n-1}%">${t&&listOf(t).id!=='inbox'?`<span class="bl" style="--lc:${listOf(t).c}">${esc(listOf(t).n)}</span>`:''}${esc(t?t.t:'(đã xóa)')}<small>${pad(b.s/60|0)}:${pad(b.s%60)}–${pad((b.s+b.d)/60|0)}:${pad((b.s+b.d)%60)}</small><span class="rzt"></span><span class="rz"></span></button>`}).join('')}</div>
     ${day===td&&nm>=0&&nm<1440?`<div class="now" style="top:${nm}px"></div>`:''}
    </div>
   </div>
  </section>
 </div>
 <section id="plan-pomo" class="plan-pomo"></section>`},

stats(){const k=o=>dstr(-o),dm=x=>S.log.filter(l=>ds(new Date(l.ts))===x).reduce((a,l)=>a+l.m,0);
 const days=[...Array(7)].map((_,i)=>({k:k(6-i),m:dm(k(6-i))})),tot=days.reduce((a,x)=>a+x.m,0),mx=Math.max(1,...days.map(x=>x.m));
 const hr=Array(24).fill(0);S.log.filter(l=>l.ts>Date.now()-30*864e5).forEach(l=>hr[new Date(l.ts).getHours()]+=l.m);const hm=Math.max(1,...hr);
 const rk={};S.log.filter(l=>l.ts>Date.now()-7*864e5).forEach(l=>rk[l.n||'(Không gắn việc)']=(rk[l.n||'(Không gắn việc)']||0)+l.m);
 const ym={};S.log.forEach(l=>{const q=ds(new Date(l.ts));ym[q]=(ym[q]||0)+l.m});const t0=new Date();t0.setDate(t0.getDate()-364);t0.setDate(t0.getDate()-((t0.getDay()+6)%7));let yt=0,yc='';
 for(let i=0;i<371;i++){const d=new Date(t0);d.setDate(t0.getDate()+i);const q=ds(d),m=ym[q]||0;yt+=m;yc+=`<i title="${q}: ${fmt(m)}" style="--a:${q>dstr()?0:m>=120?1:m>=60?.75:m>=30?.5:m>0?.3:.1}"></i>`}
 const top=Object.entries(rk).sort((a,b)=>b[1]-a[1]).slice(0,5),tm=top[0]?top[0][1]:1;
 return `<div class="tiles"><div class="card"><b>${fmt(dm(k(0)))}</b><small>Hôm nay</small></div><div class="card"><b>${fmt(tot)}</b><small>7 ngày qua</small></div><div class="card"><b>${fmt(tot/7)}</b><small>Trung bình / ngày</small></div></div>
 <div class="card" style="margin-bottom:10px"><h4>7 ngày gần nhất</h4><div class="bars">${days.map(x=>`<div>${x.m?fmt(x.m):''}<i style="height:${x.m/mx*80}%"></i>${['CN','T2','T3','T4','T5','T6','T7'][toD(x.k).getDay()]}</div>`).join('')}</div></div>
 <div class="card" style="margin-bottom:10px"><h4>Giờ tập trung nhiều nhất (30 ngày)</h4><div class="bars h">${hr.map((m,i)=>`<div><i style="height:${m/hm*85}%"></i>${i%6===0?i:''}</div>`).join('')}</div></div>
 <div class="card" style="margin-bottom:10px"><h4>Cả năm · ${fmt(yt)}</h4><div class="yg">${yc}</div></div>
 <div class="card"><h4>Việc tốn nhiều thời gian nhất (7 ngày)</h4>${top.map(([n,m])=>`<div class="rk"><span>${esc(n)}</span><i style="width:${m/tm*50}%"></i>${fmt(m)}</div>`).join('')||'<p class="hint">Chưa có phiên tập trung nào.</p>'}</div>`}
};

function renderNav(){
 const si=(id,icon,n,c,on,cls='')=>`<button class="si ${on?'on':''} ${cls}" data-a="go" data-id="${id}"><i>${icon}</i><span>${n}</span>${c?`<em>${c}</em>`:''}</button>`,T=view==='today',tg=tagsOf();
 $('#sb-nav').innerHTML=`
 ${si('plan',ic('calendarDays'),'Lịch','',view==='plan','ic-plan')}
 ${Object.entries(SM).map(([k,v])=>si(k,ic(v[0]),v[1],cnt(k),T&&flt===k,'ic-'+k)).join('')}
 <div class="sb-t">Công cụ</div>
 ${si('matrix',ic('grid'),'Ma trận','',view==='matrix','ic-matrix')}
 ${si('stats',ic('barChart'),'Thống kê','',view==='stats','ic-stats')}
 <div class="sb-t">Danh sách<button data-a="addl" aria-label="Thêm danh sách">${ic('plus')}</button></div>
 ${S.lists.length>1?'<p class="sb-hint">Kéo việc vào danh sách để phân loại</p>':'<p class="sb-hint">Bấm + để tạo danh sách (Toán, Anh…), rồi kéo việc vào.</p>'}
 ${S.lists.map(l=>{const n=cnt('l:'+l.id),on=T&&flt==='l:'+l.id;return `<div class="si-w"><button class="si li ${on?'on':''}" style="--lc:${l.c}" data-a="go" data-id="l:${l.id}" data-list="${l.id}"><i><b class="ldot" style="background:${l.c}"></b></i><span>${esc(l.n)}</span>${n?`<em>${n}</em>`:''}</button><button class="si-e" data-a="ledit" data-id="${l.id}" aria-label="Sửa danh sách">${ic('more')}</button></div>`}).join('')}
 ${tg.length?'<div class="sb-t">Thẻ</div>'+tg.map(g=>si('t:'+g,ic('hash'),esc(g),cnt('t:'+g),T&&flt==='t:'+g)).join(''):''}
 <a class="si hl ic-habit" href="../"><i>${ic('flame')}</i><span>Chuyển sang Habit</span><em>${ic('arrowUpRight')}</em></a>`;
 $$('#bt button').forEach(b=>b.classList.toggle('on',b.dataset.id===view||(view==='today'&&b.dataset.id==='all')))}

function renderDetail(){const t=task(sel),d=$('#dp');d.classList.toggle('show',!!t);
 if(!t){d.innerHTML='';return}
 const sb=t.sub||[];
 d.innerHTML=`<div class="dh"><button class="back" data-a="back" aria-label="Đóng">${ic('chevronLeft')}</button><button class="ck p${t.p||0} ${t.done?'dn':''}" data-a="ck" data-id="${t.id}"></button><input class="dt" data-f="t" value="${esc(t.t)}" placeholder="Tên việc"><button class="x" data-a="rmv" title="Xóa việc">${ic('trash')}</button></div>
 <div class="db"><div class="fl"><label>Hạn</label><div class="two"><input type="date" data-f="due" value="${t.due||''}"><input type="time" data-f="tm" value="${t.tm||''}"></div></div>
 <div class="fl"><label>Lặp lại</label>${dd({key:'rep',val:t.rep||'',opts:[['','Không lặp'],['d','Hằng ngày'],['w','Hằng tuần'],['m','Hằng tháng']]})}</div>
 <div class="fl"><label>Ưu tiên</label><div class="pr">${['Không','Thấp','Vừa','Cao'].map((n,i)=>`<button data-a="pri" data-id="${i}" class="p${i} ${(t.p||0)===i?'on':''}">${n}</button>`).join('')}</div></div>
 <div class="fl"><label>Danh sách</label>${dd({key:'l',val:listOf(t).id,opts:S.lists.map(l=>[l.id,`<b class="ldot" style="background:${l.c}"></b>${esc(l.n)}`])})}</div>
 <div class="fl"><label>Thẻ</label><input data-f="tags" placeholder="#toán #thi" value="${esc((t.tags||[]).map(x=>'#'+x).join(' '))}"></div>
 <div class="fl"><label>Dự kiến (phút)</label><input type="number" min="5" step="5" data-f="est" value="${t.est||''}"></div>
 <div class="fl"><label>Việc con</label>${sb.map((x,i)=>`<div class="sk ${x.d?'dn':''}"><button class="ck mini ${x.d?'dn':''}" data-a="sk" data-id="${i}"></button><span>${esc(x.t)}</span><button class="x" data-a="sd" data-id="${i}" aria-label="Xóa">${ic('x')}</button></div>`).join('')}<input id="sa" placeholder="Thêm việc con, nhấn Enter"></div>
 <div class="fl"><label>Ghi chú</label><textarea data-f="note" rows="4" placeholder="Mô tả…">${esc(t.note||'')}</textarea></div>
 <div class="fa"><button data-a="play" data-id="${t.id}">${ic('play')}<span>Tập trung</span></button><button data-a="sched" data-id="${t.id}">${ic('clock')}<span>Xếp giờ</span></button></div></div>`}

let _tlS=null;
function render(skip){
 const tw=$('.tl-wrap'),ls=$('.plan-left-scroll');
 if(tw)_tlS=tw.scrollTop;
 const lsc=ls?ls.scrollTop:null;
 renderNav();
 $('#ttl').textContent=title();
 $('#v').innerHTML=(V[view]||V.plan)();
 const rb=$('#rmb');rb.innerHTML=S.cfg.rm?ic('bell'):ic('bellOff');rb.classList.toggle('on',!!S.cfg.rm);
 document.body.classList.toggle('vp',view==='plan');
 document.body.classList.toggle('vpd',view==='plan'&&cmode==='d');
 document.body.classList.toggle('has-sel',!!sel);
 const tw2=$('.tl-wrap'),ls2=$('.plan-left-scroll');
 if(tw2){
  if(_tlS!==null)tw2.scrollTop=_tlS;
  else{const n=new Date(),m=n.getHours()*60+n.getMinutes();tw2.scrollTop=Math.max(0,m-120)}
 }
 if(ls2&&lsc!==null)ls2.scrollTop=lsc;
 if(!skip)renderDetail();
 renderPomo();
}
