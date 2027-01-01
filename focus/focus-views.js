'use strict';
/* focus-views.js — Giao diện: lịch gộp nhiệm vụ + bấm giờ tập trung phía dưới, danh sách tất cả, ma trận, thống kê, thanh bên, khung chi tiết, render().
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
const qph=d=>innerWidth<720?'Thêm việc mới…':d;
const QA={open:false,due:null,dueSet:false,tm:null,tmSet:false,p:null,pSet:false,l:null,lSet:false,rep:null,repSet:false,acItems:[],acIdx:0,acTok:null,justAddedId:'',justAddedT:0};
const QA_PRI_NAMES=['Không','Thấp','Vừa','Cao'];
const QA_REP_NAMES={d:'Hằng ngày',w:'Hằng tuần',m:'Hằng tháng'};
const qaDefaultCtx=()=>({due:view==='plan'?day:'',l:view==='today'&&flt.startsWith('l:')?flt.slice(2):'inbox'});
function qaResetOverrides(){QA.due=null;QA.dueSet=false;QA.tm=null;QA.tmSet=false;QA.p=null;QA.pSet=false;QA.l=null;QA.lSet=false;QA.rep=null;QA.repSet=false;QA.acItems=[];QA.acIdx=0;QA.acTok=null}
function qaResolve(raw){
 const def=qaDefaultCtx();
 const parsed=parseQuickTask(raw,{lists:visibleLists(),today:dstr()});
 const due=QA.dueSet?QA.due:(parsed.dueSet?parsed.due:def.due);
 const tm=QA.tmSet?QA.tm:(parsed.tm||'');
 const p=QA.pSet?QA.p:(parsed.p!==null?parsed.p:0);
 const l=QA.lSet?QA.l:(parsed.l||def.l||'inbox');
 const rep=QA.repSet?QA.rep:(parsed.rep||'');
 const est=Number.isFinite(parsed.est)&&parsed.est>=15?parsed.est:0;
 return {t:parsed.t,due:due||'',tm:tm||'',p:+p||0,l:l||'inbox',rep:rep||'',est,parsed,def};
}
function qaToolLabel(r){
 const td=dstr();
 const dueLbl=r.due?(r.due===td?'Hôm nay':r.due===shiftYmd(td,1)?'Ngày mai':r.due===shiftYmd(td,-1)?'Hôm qua':`${DOW[toD(r.due).getDay()]}, ${r.due.slice(8)}/${r.due.slice(5,7)}`):'Ngày';
 const L=visibleLists().find(x=>x.id===r.l);
 const listLbl=L?L.n:'Danh sách';
 const priLbl=r.p>0?QA_PRI_NAMES[r.p]:'Ưu tiên';
 const repLbl=r.rep?QA_REP_NAMES[r.rep]:'Lặp';
 return {dueLbl,dueOn:!!r.due,tmLbl:r.tm||'Giờ',tmOn:!!r.tm,priLbl,priOn:r.p>0,listLbl,listCol:L?L.c:'',listOn:!!L,repLbl,repOn:!!r.rep};
}
function quickAddHtml(ph){
 const r=qaResolve($('#q')?.value||''),lb=qaToolLabel(r);
 return `<div class="qa-box ${QA.open?'open':''}" id="qa-box">
  <div class="qa-main">
   ${ic('plus','qa-ic')}
   <input autocomplete="off" id="q" placeholder="${esc(ph)}" enterkeyhint="done" aria-label="Thêm nhiệm vụ mới" aria-controls="qa-ac" aria-expanded="false">
   <span class="qa-right-hint">
    <button type="button" class="qa-clr" data-a="qaclear" aria-label="Xóa nội dung" title="Xóa nội dung" hidden>${ic('x')}</button>
    <kbd class="qa-kbd" title="Nhấn N hoặc / để thêm nhanh">N</kbd>
   </span>
  </div>
  <div class="qa-ac" id="qa-ac" role="listbox" hidden></div>
  <div class="qa-tray" id="qa-tray">
   <div class="qa-preview" id="qa-preview" hidden></div>
   <div class="qa-tools-row">
    <div class="qa-tools">
     <button type="button" class="qa-btn ${lb.dueOn?'on':''}" data-a="qadue" data-k="due" title="Chọn ngày hạn (vd: hn, mai, mốt, t2–cn, 25/12)">${ic('calendar')}<span>${esc(lb.dueLbl)}</span></button>
     <button type="button" class="qa-btn ${lb.tmOn?'on is-tm':''}" data-a="qatm" data-k="tm" title="Chọn giờ (vd: 9h30, 14:30, @19h)">${ic('clock')}<span>${esc(lb.tmLbl)}</span></button>
     <button type="button" class="qa-btn ${lb.priOn?'on is-p'+r.p:''}" data-a="qapri" data-k="pri" title="Ưu tiên (!1 Thấp, !2 Vừa, !3 Cao)">${ic('flag')}<span>${esc(lb.priLbl)}</span></button>
     <button type="button" class="qa-btn ${lb.listOn?'on is-l':''}" data-a="qalist" data-k="list" title="Gắn danh sách (#tên)"${lb.listCol?` style="--lc:${lb.listCol}"`:''}>${lb.listCol?`<i class="qa-ldot" style="background:${lb.listCol}"></i>`:ic('hash')}<span>${esc(lb.listLbl)}</span></button>
     <button type="button" class="qa-btn ${lb.repOn?'on':''}" data-a="qarep" data-k="rep" title="Lặp lại (mỗi ngày, mỗi tuần, ~d, ~w, ~m)">${ic('repeat')}<span>${esc(lb.repLbl)}</span></button>
     <button type="button" class="qa-btn qa-help" data-a="qahelp" aria-label="Xem phím tắt nhập nhanh" title="Xem phím tắt (?)">${ic('help')}</button>
    </div>
    <button type="button" class="qa-sub" data-a="qasubmit" ${r.t?'':'disabled'} title="Thêm nhiệm vụ (Enter)"><span>Thêm</span><kbd>↵</kbd></button>
   </div>
  </div>
 </div>`;
}
function qaSyncUi(){
 const box=$('#qa-box'),inp=$('#q');
 if(!box||!inp)return;
 const raw=inp.value||'',r=qaResolve(raw),lb=qaToolLabel(r);
 box.classList.toggle('open',!!QA.open);
 box.classList.toggle('has-txt',raw.length>0);
 const clr=box.querySelector('.qa-clr');if(clr)clr.hidden=!raw.length;
 const setBtn=(sel,on,cls,txt,dotCol)=>{
  const b=box.querySelector(sel);if(!b)return;
  b.className='qa-btn'+(on?' on':'')+(cls?' '+cls:'');
  const sp=b.querySelector('span');if(sp)sp.textContent=txt;
  if(dotCol!==undefined){
   b.style.setProperty('--lc',dotCol||'');
   const oldIc=b.querySelector('.ic,.qa-ldot');
   if(oldIc){
    if(dotCol){if(!oldIc.classList.contains('qa-ldot')){const d=document.createElement('i');d.className='qa-ldot';d.style.background=dotCol;oldIc.replaceWith(d)}else oldIc.style.background=dotCol}
    else if(oldIc.classList.contains('qa-ldot')){oldIc.outerHTML=ic('hash')}
   }
  }
 };
 setBtn('[data-k="due"]',lb.dueOn,'',lb.dueLbl);
 setBtn('[data-k="tm"]',lb.tmOn,lb.tmOn?'is-tm':'',lb.tmLbl);
 setBtn('[data-k="pri"]',lb.priOn,lb.priOn?'is-p'+r.p:'',lb.priLbl);
 setBtn('[data-k="list"]',lb.listOn,lb.listOn?'is-l':'',lb.listLbl,lb.listCol);
 setBtn('[data-k="rep"]',lb.repOn,'',lb.repLbl);
 const sub=box.querySelector('.qa-sub');if(sub)sub.disabled=!r.t;
 const pv=$('#qa-preview');
 if(pv){
  if(r.parsed.tokens.length&&r.t){
   pv.hidden=false;
   pv.innerHTML=`<span>Sẽ lưu:</span> <b>${esc(r.t)}</b>${r.est?` <em class="qa-est-tag">~${wkFmtDur(r.est)}</em>`:''}`;
  }else{
   pv.hidden=true;
   pv.textContent='';
  }
 }
}
const row=(t,sp=false,hideL=false,pane='l')=>{const sb=t.sub||[],L=listOf(t),late=t.due&&t.due<dstr()&&!t.done,dg=!t.done?` draggable="true" data-drag="${t.id}"`:'',ps=playState(t.id),on=sel===t.id&&selPane===pane,just=QA.justAddedId===t.id,estMin=Math.max(0,Math.round(+t.est||0)),spMin=estMin>0&&typeof spent==='function'?spent(t.id):0;
 return `<div class="row ${t.done?'done':''} ${on?'sel':''} ${sp&&pick===t.id?'picking':''} ${just?'just-added':''}"${dg} data-a="open" data-id="${t.id}"><button class="ck p${priOf(t)} ${t.done?'dn':''}" data-a="ck" data-id="${t.id}" aria-label="Xong"></button>
 <div class="tt"><b>${hideL?'':chip(L)}${esc(t.t)}</b><small>${t.due?`<span class="${late?'late':''}">${dueTxt(t.due)}${t.tm?' '+t.tm:''}</span>`:t.tm?`<span>${t.tm}</span>`:''}${estMin>0?`<span class="mi row-est">${ic('clock')}${spMin>=1?`${wkFmtDur(spMin)}/${wkFmtDur(estMin)}`:wkFmtDur(estMin)}</span>`:''}${t.rep?`<span class="mi">${ic('repeat')}</span>`:''}${sb.length?`<span class="mi">${ic('subtasks')}${sb.filter(x=>x.d).length}/${sb.length}</span>`:''}</small></div>
 ${t.done?'':`<button class="pk pk-play ${ps.on?'on':''}" data-a="play" data-id="${t.id}" title="${ps.title}">${ic(ps.run?'pause':'play')}</button>`}${sp&&!t.done?`<button class="pk pk-sch ${pick===t.id?'on':''}" data-a="pick" data-id="${t.id}" title="Chọn để xếp vào lịch hôm nay">${ic('clock')}</button>`:''}</div>${on?bubble(t):''}`};

/* Chi tiết việc hợp nhất: dùng chung cho chuột trái, chuột phải và chạm trên điện thoại */
function positionDbub(){
 const el=$('.dbub.is-ctx');if(!el||!selPos)return;
 const W=innerWidth,H=innerHeight;
 if(W<900){el.classList.remove('is-ctx');el.style.left='';el.style.top='';return}
 const r=el.getBoundingClientRect(),w=r.width||480,h=r.height||520,pad=12,gap=10;
 let l=selPos.x+gap,t=selPos.y+gap;
 if(l+w>W-pad)l=selPos.x-w-gap;
 if(t+h>H-pad)t=selPos.y-h-gap;
 el.style.left=Math.max(pad,Math.min(l,W-w-pad))+'px';
 el.style.top=Math.max(pad,Math.min(t,H-h-pad))+'px';
}
function bubble(t,solo){const sb=t.sub||[],sbDone=sb.filter(x=>x.d).length,ps=playState(t.id),curL=listOf(t).id,curP=priOf(t),ls=visibleLists(),td=dstr(),late=!!(t.due&&t.due<td&&!t.done),qd=quickDates(),isCtx=!!(selPos&&innerWidth>=900);
 return `<div class="dbub-backdrop ${isCtx?'is-ctx':''}" data-a="dbback"></div><div class="dbub ${solo?'solo':''} ${isCtx?'is-ctx':''}" data-bub="${t.id}" role="dialog" aria-label="Chi tiết nhiệm vụ">
 <div class="db-h"><button type="button" class="ck p${curP} ${t.done?'dn':''}" data-a="ck" data-id="${t.id}" aria-label="Xong"></button><input autocomplete="off" class="dt" data-f="t" value="${esc(t.t)}" placeholder="Tên việc"><button type="button" class="x" data-a="back" aria-label="Đóng" title="Đóng (Enter / Esc)">${ic('x')}</button></div>
 <div class="db-body"><div class="db-g">
  <div class="fl full">
   <div class="db-lrow"><label>Hạn</label>${late?'<span class="db-late-tag">Quá hạn</span>':''}</div>
   <div class="two">
    <button type="button" class="pickb ${t.due?'':'empty'} ${late?'is-late':''}" data-a="pdate">${ic('calendar')}<span>${t.due?fmtDate(t.due):'Chọn ngày'}</span></button>
    <button type="button" class="pickb ${t.tm?'':'empty'}" data-a="ptime">${ic('clock')}<span>${t.tm||'Chọn giờ'}</span></button>
   </div>
   <div class="db-qdates">${qd.slice(0,3).map(q=>`<button type="button" class="db-qd ${t.due===q.k?'on':''}" data-a="dbdue" data-id="${q.k}">${q.n}</button>`).join('')}${t.due?`<button type="button" class="db-qd is-clr" data-a="dbdue" data-id="">Bỏ hạn</button>`:''}</div>
  </div>
  <div class="fl"><label>Lặp lại</label>${dd({key:'rep',val:t.rep||'',opts:[['','Không lặp'],['d','Hằng ngày'],['w','Hằng tuần'],['m','Hằng tháng']]})}</div>
  <div class="fl"><label>Danh sách</label>${dd({key:'l',val:curL==='inbox'?'':curL,ph:'Không có danh sách',opts:[['','Không có danh sách'],...ls.map(l=>[l.id,`<b class="ldot" style="background:${l.c}"></b>${esc(l.n)}`])]})}</div>
  <div class="fl full"><label>Ưu tiên</label><div class="pr db-pri">${['Không','Thấp','Vừa','Cao'].map((n,i)=>`<button type="button" data-a="pri" data-id="${i}" class="p${i} ${curP===i?'on':''}">${i?`<i class="db-pdot"></i>`:''}<span>${n}</span></button>`).join('')}</div></div>
  <div class="fl full">
   <div class="db-lrow"><label>Ước lượng thời lượng</label>${t.est>0?`<span class="db-sk-cnt">${wkFmtDur(t.est)}</span>`:''}</div>
   <div class="db-qdates db-est">${[15,30,45,60,90,120].map(m=>`<button type="button" class="db-qd ${Math.round(+t.est||0)===m?'on':''}" data-a="dbest" data-id="${m}">${wkFmtDur(m)}</button>`).join('')}${t.est>0?`<button type="button" class="db-qd is-clr" data-a="dbest" data-id="0">Bỏ</button>`:''}</div>
  </div>
  <div class="fl full db-sec">
   <div class="db-lrow"><label>Việc con</label>${sb.length?`<span class="db-sk-cnt">${sbDone}/${sb.length}</span>`:''}</div>
   ${sb.length?`<div class="db-sk-prog" aria-hidden="true"><i style="width:${Math.round(sbDone/sb.length*100)}%"></i></div>`:''}
   <div class="db-sks">${sb.map((x,i)=>`<div class="sk ${x.d?'dn':''}"><button type="button" class="ck mini ${x.d?'dn':''}" data-a="sk" data-id="${i}"></button><textarea autocomplete="off" class="sk-inp" rows="1" data-sk="${i}" data-orig="${esc(x.t)}">${esc(x.t)}</textarea><button type="button" class="x" data-a="sd" data-id="${i}" aria-label="Xóa">${ic('x')}</button></div>`).join('')}</div>
   <div class="db-sa-wrap">${ic('plus','db-sa-ic')}<input autocomplete="off" id="sa" placeholder="Thêm việc con…"><kbd class="db-sa-kbd">↵</kbd></div>
  </div>
  <div class="fl full"><label>Ghi chú</label><textarea data-f="note" rows="3" placeholder="Thêm ghi chú hoặc tiêu chí hoàn thành…">${esc(t.note||'')}</textarea></div>
 </div></div>
 <div class="db-f"><div class="db-f-l"><button type="button" class="dg" data-a="rmv" data-id="${t.id}" title="Xóa việc (Delete)">${ic('trash')}<span>Xóa</span></button><button type="button" class="db-icb" data-a="dup" data-id="${t.id}" aria-label="Nhân bản việc" title="Nhân bản (Ctrl+D)">${ic('copy')}</button></div><span class="sp"></span><button type="button" data-a="sched" data-id="${t.id}">${ic('clock')}<span>Xếp giờ</span></button><button type="button" class="bplay ${ps.on?'on':''}" data-a="play" data-id="${t.id}" title="${ps.label} (F)">${ic(ps.run?'pause':'play')}<span>${ps.label}</span></button></div></div>`}
const soloB=ids=>{const t=sel&&task(sel);return t&&!ids.has(sel)?bubble(t,true):''};
const isActiveBlock=b=>{const t=task(b.tid);if(!t||t.done)return false;if(t.rep&&t.due&&b.day<t.due)return false;if(b.day<dstr()&&t.due!==b.day)return false;return true};
const isVisibleBlock=b=>{const t=task(b.tid);if(!t)return false;if(t.rep&&t.due&&b.day<t.due)return false;if(b.day<dstr()&&t.due!==b.day)return false;return true};
const doneSecOpen={plan:true,today:true,wkc:true};
function calExtItems(dKey){
 const list=typeof EXT!=='undefined'&&Array.isArray(EXT)?EXT:[];
 if(!list.length)return [];
 const dayS=new Date(dKey+'T00:00:00').getTime(),dayE=dayS+864e5;
 return list.filter(x=>x&&!x.ad&&x.e>dayS&&x.s<dayE).map((x,idx)=>{
  const sMin=Math.max(0,Math.floor((Math.max(x.s,dayS)-dayS)/6e4));
  const eMin=Math.min(1440,Math.ceil((Math.min(x.e,dayE)-dayS)/6e4));
  const rawD=Math.max(15,eMin-sMin),m=Math.min(1440-rawD,sMin);
  return {kind:'ext',id:'ext'+idx,s:m,d:Math.max(rawD,24),rawD,x};
 });
}
function packCalItems(dKey,blocks){
 const bs=(blocks||[]).map(b=>({kind:'blk',id:b.id,s:b.s,d:Math.max(b.d,24),rawD:b.d,b}));
 const items=[...bs,...calExtItems(dKey)].sort((a,b)=>a.s-b.s||b.d-a.d),pos=new Map(),clusters=[];
 let cur=null;
 items.forEach(it=>{
  if(!cur||it.s>=cur.end){cur={end:it.s+it.d,its:[it]};clusters.push(cur)}
  else{cur.its.push(it);cur.end=Math.max(cur.end,it.s+it.d)}
 });
 clusters.forEach(cl=>{
  const lanes=[];
  cl.its.forEach(it=>{let i=lanes.findIndex(e=>e<=it.s);if(i<0)i=lanes.length;lanes[i]=it.s+it.d;pos.set(it.id,{lane:i,lanes})});
  cl.its.forEach(it=>{pos.get(it.id).n=lanes.length||1});
 });
 return {items,pos};
}

const ST={rng:'d',off:0,grp:'t',tr:'w',toff:0,cs:'',ce:'',hn:15};
const V={
today(){const td=dstr(),allActive=S.tasks.filter(t=>!t.done).sort(cmp);
 let cl=flt.startsWith('l:')&&visibleLists().find(x=>x.id===flt.slice(2));
 if(flt.startsWith('l:')&&!cl){flt='all';cl=null}
 const hideL=!!cl;
 const l=S.tasks.filter(pass).sort(cmp2);
 const dn=cl?S.tasks.filter(t=>t.done&&listOf(t).id===cl.id).sort(cmp2):S.tasks.filter(t=>t.done).sort(cmp2);
 const over=l.filter(t=>t.due&&t.due<td).length;
 const scopeIcon=cl?`<span class="ldot lg" style="background:${cl.c}"></span>`:`<span class="nv-scope-ic">${ic('layers')}</span>`;
 const scopeTitle=cl?esc(cl.n):'Nhiệm vụ';
 const scopeMeta=`<span>${l.length} việc</span>`+(over?`<span aria-hidden="true">·</span><span class="late">${over} quá hạn</span>`:'')+(dn.length?`<span aria-hidden="true">·</span><span>${dn.length} đã xong</span>`:'');
 const qphTxt=qph('Thêm việc'+(cl?' vào “'+cl.n+'”':'')+'… (vd: #Hóa mai 19h !3)');
 const g={};l.forEach(t=>{const k=!t.due?'Chưa lên lịch':t.due<td?'Quá hạn':dueTxt(t.due);(g[k]=g[k]||[]).push(t)});
 const listHtml=Object.entries(g).map(([k,a])=>{const sa=sortGroup(a),cls=k==='Quá hạn'?'late':k==='Hôm nay'?'today':'';return `<div class="grp ${cls}"><span>${k}</span><em class="grp-cnt">${sa.length}</em></div><div class="lst" data-grp="${esc(k)}">${sa.map(t=>row(t,false,hideL,'l')).join('')}</div>`}).join('')||`<div class="nv-empty"><p>${cl?`Chưa có việc nào trong “${esc(cl.n)}”.`:'Chưa có nhiệm vụ nào.'}</p><small>Nhập tên việc ở ô phía trên rồi nhấn Enter để thêm nhanh.</small></div>`;
 const doneHtml=dn.length?`<details class="done-wrap" data-done-sec="today" ${doneSecOpen.today!==false||dn.some(t=>t.id===sel&&selPane==='l')?'open':''}><summary class="grp"><span>Đã hoàn thành</span><em class="grp-cnt">${dn.length}</em></summary><div class="lst">${dn.map(t=>row(t,false,hideL,'l')).join('')}</div></details>`:'';
 const mc={1:'--m1',2:'--m2',3:'--m3',4:'--m4'};
 const mxHtml=`<div class="mx">${[1,2,3,4].map(q=>{const ql=allActive.filter(t=>quad(t)===q);
  const items=ql.map(t=>{const L=listOf(t),late=t.due&&t.due<td,on=sel===t.id&&selPane==='m';
   return `<div class="mq-row ${on?'sel':''}" draggable="true" data-drag="${t.id}" data-a="open" data-id="${t.id}"><button class="mq-ck" data-a="ck" data-id="${t.id}" aria-label="Xong"></button><span class="mq-t">${chip(L)}${esc(t.t)}</span><span class="mq-meta">${t.due?`<em class="${late?'late':''}">${dueTxt(t.due)}</em>`:''}</span></div>${on?bubble(t):''}`}).join('');
  return `<section class="card quad ${mquad&&mquad!==q?'m-hide':''}" data-q="${q}" style="--c:var(${mc[q]})"><div class="mq-h"><span class="mq-num">${QN[q][0]}</span><h3>${QN[q][1]}</h3><span class="mq-cnt">${ql.length||''}</span><button class="mq-plus" data-a="madd" data-id="${q}" title="Thêm việc vào ô này">${ic('plus')}</button></div><div class="mq-add" data-qa="${q}"><input autocomplete="off" class="mq-inp" data-q="${q}" placeholder="Nhập tên việc, nhấn Enter…"></div><div class="mq-list">${items||'<div class="mq-empty">Chưa có nhiệm vụ</div>'}</div></section>`}).join('')}</div>`;
 const ls=visibleLists();
 const mListsHtml=`<div class="m-lists"><button type="button" class="m-li ${flt==='all'?'on':''}" data-a="tflt" data-id="all">Tất cả</button>${ls.map(x=>`<button type="button" class="m-li ${flt==='l:'+x.id?'on':''}" style="--lc:${x.c}" data-a="tflt" data-id="l:${x.id}" data-list="${x.id}"><i style="background:${x.c}"></i><span>${esc(x.n)}</span></button>`).join('')}<button type="button" class="m-li add-l" data-a="addl">${ic('plus')}<span>Danh sách</span></button></div>`;
 const mqFltHtml=`<div class="mq-mflt"><button type="button" class="${mquad===0?'on':''}" data-a="mqf" data-id="0">Tất cả</button>${[1,2,3,4].map(q=>`<button type="button" class="q${q} ${mquad===q?'on':''}" data-a="mqf" data-id="${q}">${QN[q][0]} · ${q===1?'Cao':q===2?'Vừa':q===3?'Thấp':'Không'}</button>`).join('')}</div>`;
 return `<div class="nv-wrap">
  <div class="nv-split">
   <section class="nv-left ${tmode!=='matrix'?'m-on':''}">
    ${mListsHtml}
    <div class="nv-lh">
     <div class="nv-scope">${scopeIcon}<h2>${scopeTitle}</h2><div class="nv-meta">${scopeMeta}</div></div>
     <div class="nv-acts">${l.length?`<button type="button" class="lm ${hasCustomOrd(l)?'on':''}" data-a="resort" title="Sắp xếp lại theo thứ tự Cao → Thấp">${ic('sort')}<span>Sắp xếp lại</span></button>`:''}${cl?`<button type="button" class="lm" data-a="lmore">${ic('edit')}<span>Sửa</span></button><button type="button" class="lm" data-a="tflt" data-id="all">${ic('x')}<span>Tất cả</span></button>`:''}</div>
    </div>
    ${quickAddHtml(qphTxt)}
    <div class="nv-lscroll">${listHtml}${doneHtml}</div>
   </section>
   <section class="nv-right ${tmode==='matrix'?'m-on':''}">
    ${mqFltHtml}
    <div class="nv-rh">
     <div class="nv-scope"><span class="nv-scope-ic">${ic('grid')}</span><h3>Ma trận</h3><div class="nv-meta"><span>${allActive.length} việc</span></div></div>
    </div>
    ${mxHtml}
   </section>
  </div>
 </div>`},

weekCal(){
 const wb=wkBounds(day),days=wb.days,mon=wb.mon,sun=wb.sun,td=dstr();
 const first=days[0].d,last=days[6].d;
 const wkLbl=first.getFullYear()!==last.getFullYear()?`Th${first.getMonth()+1} ${first.getFullYear()} – Th${last.getMonth()+1} ${last.getFullYear()}`:first.getMonth()!==last.getMonth()?`Tháng ${first.getMonth()+1} – ${last.getMonth()+1}, ${first.getFullYear()}`:`Tháng ${first.getMonth()+1}, ${first.getFullYear()}`;
 const tzOff=-new Date().getTimezoneOffset()/60,tzTxt='GMT'+(tzOff>=0?'+':'')+tzOff;
 const now=new Date(),nm=now.getHours()*60+now.getMinutes();
 const pt=pick&&task(pick);
 const wkBlkCol=t=>(t&&listOf(t).id!=='inbox')?listOf(t).c:(t&&priOf(t)?pcolVar(t):'var(--pri)');
 const cfg=wkCfg();
 const wsum=wkSummary(days,{cfg,isActive:isVisibleBlock});
 const wq=wkQ12ForRange(mon,sun);
 const q12Tids=new Set((wq?.items||[]).map(x=>x.a.tid).filter(Boolean));
 const weekBlkTids=new Set(S.blocks.filter(b=>b.day>=mon&&b.day<=sun&&isActiveBlock(b)).map(b=>b.tid));
 const unschedPool=S.tasks.filter(t=>!t.done&&!weekBlkTids.has(t.id)&&!q12Tids.has(t.id));
 const overdueTasks=sortGroup(unschedPool.filter(t=>t.due&&t.due<td));
 const dueWeekTasks=sortGroup(unschedPool.filter(t=>t.due&&t.due>=mon&&t.due<=sun&&t.due>=td));
 const undatedAll=sortGroup(unschedPool.filter(t=>!t.due));
 const undatedTotal=undatedAll.length;
 const undatedTasks=undatedAll.slice(0,24);
 const unschedTaskCnt=overdueTasks.length+dueWeekTasks.length+undatedTotal;
 const q12UnschedCnt=wq?wq.unschedCount:0;
 const totalUnsched=unschedTaskCnt+q12UnschedCnt;
 const railOpen=wkRailOpen===null?(innerWidth>=1080):!!wkRailOpen;
 const railTab=wkRailTab||((wq&&q12UnschedCnt>0)?'q12':(unschedTaskCnt>0?'tasks':(wq?'q12':'tasks')));
 const taskEstNeed=[...overdueTasks,...dueWeekTasks].reduce((a,t)=>a+(t.est>0?t.est:0),0);
 const needMin=(wq?wq.unschedEstMin:0)+taskEstNeed;
 const hasNeed=needMin>0;
 const overload=hasNeed&&needMin>wsum.safeFreeMin;
 const warnNeed=hasNeed&&!overload&&needMin>wsum.safeFreeMin*0.8;
 const needTone=overload?'high':warnNeed?'mid':'ok';
 const fixPct=wsum.availMin?Math.min(100,wsum.fixedMin/wsum.availMin*100):0;
 const planPct=wsum.availMin?Math.min(100-fixPct,wsum.plannedMin/wsum.availMin*100):0;
 const hasAnyBlk=days.some(({k})=>S.blocks.some(b=>b.day===k&&isVisibleBlock(b)));
 const allDayCols=days.map(({k})=>{
  const bt=new Set(S.blocks.filter(b=>b.day===k&&isActiveBlock(b)).map(b=>b.tid));
  const untimed=sortGroup(S.tasks.filter(t=>t.due===k&&!t.done&&!bt.has(t.id)));
  const dayS=toD(k).getTime(),dayE=dayS+864e5;
  const extAd=EXT.filter(x=>x&&x.ad&&(x.e>x.s?(x.e>dayS&&x.s<dayE):ds(new Date(x.s))===k));
  return {k,untimed,extAd};
 });
 const showAllDay=allDayCols.some(c=>c.untimed.length||c.extAd.length);
 const allDayHtml=showAllDay?`<div class="wkc-allday"><div class="wkc-ad-lbl">Cả ngày</div><div class="wkc-ad-cols">${allDayCols.map(({k,untimed,extAd})=>{
  const chips=[
   ...extAd.map(x=>`<span class="wkc-adc ext" title="${esc(x.t)}">${esc(x.t)}</span>`),
   ...untimed.map(t=>{const L=listOf(t),col=wkBlkCol(t);return `<button type="button" class="wkc-adc ${pick===t.id?'on':''}" style="--c:${col}" draggable="true" data-drag="${t.id}" data-a="pick" data-id="${t.id}" title="Chạm rồi bấm vào khung giờ để xếp, hoặc kéo vào lịch">${L.id!=='inbox'?`<i style="background:${L.c}"></i>`:''}<span>${esc(t.t)}</span></button>`})
  ];
  return `<div class="wkc-ad-col ${k===td?'td':''}">${chips.slice(0,3).join('')}${chips.length>3?`<span class="wkc-ad-more">+${chips.length-3}</span>`:''}</div>`;
 }).join('')}</div></div>`:'';
 const colsHtml=days.map(({k})=>{
  const dst=wsum.byDay[k];
  const {items,pos}=packCalItems(k,S.blocks.filter(b=>b.day===k&&isVisibleBlock(b)));
  const offTop=cfg.startMin>0?`<div class="wkc-off top" style="top:0;height:${cfg.startMin}px"></div>`:'';
  const offBot=cfg.endMin<1440?`<div class="wkc-off bot" style="top:${cfg.endMin}px;height:${1440-cfg.endMin}px"></div>`:'';
  const freeHtml=cfg.showFree?dst.freeSlots.map(fv=>`<button type="button" class="wkc-free ${pick?'pick-on':''}" data-a="wkfree" data-day="${k}" data-s="${fv.s}" data-d="${fv.d}" style="top:${fv.s}px;height:${fv.d}px" title="Khung rảnh ${tfm(fv.s)}–${tfm(fv.e)} (${wkFmtDur(fv.d)})${pick?' · Chạm để xếp việc đang chọn':' · Chạm để thêm lịch'}"><span>${fv.d>=60?'Trống '+wkFmtDur(fv.d):wkFmtDur(fv.d)}</span></button>`).join(''):'';
  const evHtml=items.map(it=>{
   const p=pos.get(it.id)||{lane:0,n:1},left=(p.lane*100/p.n).toFixed(2),width=(100/p.n-1.2).toFixed(2),compact=it.d<42?' compact':it.d>=90?' tall':'';
   if(it.kind==='ext'){
    const tm=tfm(it.s)+' – '+tfm(Math.min(1440,it.s+it.rawD));
    return `<div class="blk wk-blk ext${compact}" style="top:${it.s}px;height:${it.d}px;left:${left}%;width:${width}%" title="${esc(it.x.t+' ('+tm+')')}"><span class="wk-bt">${esc(it.x.t)}</span><small>${tm}</small></div>`;
   }
   const b=it.b,t=task(b.tid),col=wkBlkCol(t),Linfo=t?listOf(t):NO_LIST,tm=tfm(b.s)+' – '+tfm(Math.min(1440,b.s+b.d)),isDone=!!t?.done;
   return `<button type="button" class="blk wk-blk${compact}${isDone?' is-done':''}" data-a="blk" data-id="${b.id}" style="--c:${col};top:${b.s}px;height:${it.d}px;left:${left}%;width:${width}%"><span class="wk-bt">${isDone?'<span class="blk-ck" aria-hidden="true">✓</span>':''}${t&&Linfo.id!=='inbox'?`<span class="bl" style="--lc:${Linfo.c}">${esc(Linfo.n)}</span>`:''}${esc(t?t.t:'(đã xóa)')}</span><small>${tm}</small><span class="rzt"></span><span class="rz"></span></button>`;
  }).join('');
  return `<div class="tg wkc-col ${k===td?'td':''} ${k===day?'on':''}" data-day="${k}" data-a="slot" data-id="${k}">${offTop}${offBot}${freeHtml}${evHtml}${k===td&&nm>=0&&nm<1440?`<div class="wkc-now" style="top:${nm}px"></div>`:''}</div>`;
 }).join('');
 const headHtml=days.map(({d,k,i})=>{
  const dst=wsum.byDay[k];
  const freeTxt=dst.freeMin<30?'Đầy':`Trống ${wkFmtDur(dst.freeMin)}`;
  return `<button type="button" class="wkc-dh ${k===td?'td':''} ${k===day?'on':''} tone-${dst.tone}" data-a="day" data-id="${k}"${k===td?' aria-current="date"':''} title="${k===td?'Hôm nay · ':''}${fmtDate(k)} · Đã bận ${wkFmtDur(dst.busyMin)} / ${wkFmtDur(dst.availMin)} · Còn trống ${wkFmtDur(dst.freeMin)}"><span class="wkc-dow">${i===6?'CN':'THỨ '+(i+2)}</span><span class="wkc-num">${d.getDate()}</span><span class="wkc-dload"><i style="width:${dst.loadPct}%"></i></span><span class="wkc-dfree">${freeTxt}</span></button>`;
 }).join('');
 const hoursHtml=[...Array(24)].map((_,i)=>i===0?'':`<span class="wkc-hr" style="top:${i*60}px">${pad(i)}:00</span>`).join('');
 const renderTaskItem=(t,tagTxt,tagCls)=>{
  const L=listOf(t),col=wkBlkCol(t),dur=t.est>0?wkFmtDur(t.est):'';
  return `<button type="button" class="wkc-item ${pick===t.id?'on':''}" style="--c:${col}" draggable="true" data-drag="${t.id}" data-a="pick" data-id="${t.id}" title="Kéo vào lịch hoặc chạm để chọn rồi bấm khung giờ rảnh"><span class="wkc-idot"></span><span class="wkc-it-main"><span class="wkc-it-t">${L.id!=='inbox'?`<em class="wkc-il" style="--lc:${L.c}">${esc(L.n)}</em>`:''}${esc(t.t)}</span>${(tagTxt||dur)?`<span class="wkc-it-meta">${tagTxt?`<span class="wkc-it-tag ${tagCls||''}">${esc(tagTxt)}</span>`:''}${dur?`<span>${dur}</span>`:''}</span>`:''}</span></button>`;
 };
 let railBody='';
 if(railTab==='q12'){
  if(!wq){
   railBody=`<div class="wkc-rempty"><p>Tuần này nằm ngoài chu kỳ 12 Tuần hiện tại.</p><button type="button" class="lm" data-a="go" data-id="quarter">${ic('target')}<span>Mở 12 Tuần</span></button></div>`;
  }else{
   const goalMap=new Map((wq.cycle.goals||[]).map(g=>[g.id,g]));
   const todoUnsch=wq.items.filter(x=>!x.a.done&&!x.blks.length);
   const todoSched=wq.items.filter(x=>!x.a.done&&x.blks.length);
   const doneItems=wq.items.filter(x=>x.a.done);
   const q12Row=(x)=>{
    const a=x.a,g=a.gid?goalMap.get(a.gid):null,L=listOf(a),col=L.id!=='inbox'?L.c:(g?.c||'var(--pri)');
    const estLbl=(x.estIsDefault?'~':'')+wkFmtDur(x.est);
    const isPicked=!!(pick&&a.tid&&pick===a.tid);
    if(x.blks.length){
     const b0=x.blks[0];
     return `<button type="button" class="wkc-item is-sched" style="--c:${col}" data-a="blk" data-id="${b0.id}" title="Đã xếp ${wkBlockLabel(b0)} · Chạm để xem/sửa khối giờ"><span class="wkc-idot"></span><span class="wkc-it-main"><span class="wkc-it-t">${esc(a.t)}</span><span class="wkc-it-meta"><span class="wkc-it-tag ok">${wkBlockLabel(b0)}${x.blks.length>1?` +${x.blks.length-1}`:''}</span><span>${estLbl}</span></span></span></button>`;
    }
    const dragAttr=a.tid?`data-drag="${a.tid}"`:`data-wkq12drag="${a.id}"`;
    return `<button type="button" class="wkc-item ${isPicked?'on':''}" style="--c:${col}" draggable="true" ${dragAttr} data-a="wkpickq12" data-id="${a.id}" title="Kéo vào lịch hoặc chạm để chọn rồi bấm khung giờ rảnh"><span class="wkc-idot"></span><span class="wkc-it-main"><span class="wkc-it-t">${esc(a.t)}</span><span class="wkc-it-meta">${g?`<span class="wkc-it-tag">${g.icon?esc(g.icon)+' ':''}${esc(g.title)}</span>`:''}<span>${estLbl}</span></span></span></button>`;
   };
   const capDiff=wq.unschedEstMin-wsum.safeFreeMin;
   railBody=`<div class="wkc-qhead"><div><b>Tuần ${wq.wk}</b><span>${wq.s.slice(8)}/${wq.s.slice(5,7)}–${wq.e.slice(8)}/${wq.e.slice(5,7)}</span></div><span class="wkc-qcap ${capDiff>0?'high':'ok'}">${wq.unschedCount?`Cần ~${wkFmtDur(wq.unschedEstMin)}`:'Đã xếp hết'}</span></div>
    ${todoUnsch.length?`<div class="wkc-rgrp"><span>Chưa xếp lịch</span><em>${todoUnsch.length}</em></div><div class="wkc-rlist">${todoUnsch.map(q12Row).join('')}</div>`:(!todoSched.length&&!doneItems.length?`<div class="wkc-rempty"><p>Chưa có hành động nào trong Tuần ${wq.wk}.</p><button type="button" class="lm" data-a="wkgoq12" data-id="${wq.wk}">${ic('plus')}<span>Thêm ở 12 Tuần</span></button></div>`:'')}
    ${todoSched.length?`<div class="wkc-rgrp"><span>Đã lên lịch</span><em>${todoSched.length}</em></div><div class="wkc-rlist">${todoSched.map(q12Row).join('')}</div>`:''}
    ${doneItems.length?`<details class="wkc-rdone" data-done-sec="wkc" ${doneSecOpen.wkc!==false?'open':''}><summary class="wkc-rgrp"><span>Đã xong</span><em>${doneItems.length}</em></summary><div class="wkc-rlist">${doneItems.map(x=>`<div class="wkc-item is-done"><span class="wkc-idot"></span><span class="wkc-it-main"><span class="wkc-it-t">${esc(x.a.t)}</span></span></div>`).join('')}</div></details>`:''}
    <div class="wkc-rfoot"><button type="button" class="lm" data-a="wkgoq12" data-id="${wq.wk}">${ic('target')}<span>Mở Tuần ${wq.wk} (12 Tuần)</span></button></div>`;
  }
 }else{
  if(!unschedTaskCnt){
   railBody=`<div class="wkc-rempty"><p>Tất cả việc cần làm đã được xếp lịch tuần này.</p><button type="button" class="lm" data-a="qsched" data-id="${day}">${ic('plus')}<span>Thêm lịch trình</span></button></div>`;
  }else{
   railBody=`${overdueTasks.length?`<div class="wkc-rgrp late"><span>Quá hạn</span><em>${overdueTasks.length}</em></div><div class="wkc-rlist">${overdueTasks.map(t=>renderTaskItem(t,dueTxt(t.due),'late')).join('')}</div>`:''}
    ${dueWeekTasks.length?`<div class="wkc-rgrp"><span>Hạn tuần này</span><em>${dueWeekTasks.length}</em></div><div class="wkc-rlist">${dueWeekTasks.map(t=>renderTaskItem(t,t.due===td?'Hôm nay':DOW[toD(t.due).getDay()],'')).join('')}</div>`:''}
    ${undatedTasks.length?`<div class="wkc-rgrp"><span>Chưa đặt ngày</span><em>${undatedTotal}</em></div><div class="wkc-rlist">${undatedTasks.map(t=>renderTaskItem(t,'','')).join('')}${undatedTotal>undatedTasks.length?`<div class="wkc-rhint" style="padding:6px 10px 2px">+${undatedTotal-undatedTasks.length} việc nữa ở Nhiệm vụ</div>`:''}</div>`:''}`;
  }
 }
 const railHtml=railOpen?`<div class="wkc-rail-bg" data-a="wkrailtog"></div><aside class="wkc-rail" aria-label="Việc chờ xếp lịch tuần">
  <div class="wkc-rh">
   <div class="seg wkc-rtabs">
    <button type="button" class="${railTab==='q12'?'on':''}" data-a="wkrtab" data-id="q12">12 Tuần${q12UnschedCnt?` (${q12UnschedCnt})`:''}</button>
    <button type="button" class="${railTab==='tasks'?'on':''}" data-a="wkrtab" data-id="tasks">Chưa xếp${unschedTaskCnt?` (${unschedTaskCnt})`:''}</button>
   </div>
   <button type="button" class="wkc-rx" data-a="wkrailtog" aria-label="Đóng bảng chờ xếp">${ic('x')}</button>
  </div>
  <p class="wkc-rhint">Kéo vào lịch hoặc chạm việc rồi chọn khung rảnh.</p>
  <div class="wkc-rscroll">${railBody}</div>
 </aside>`:'';
 return `<div class="plan-bar wkc-bar">
  <div class="wkc-nav">
   <button type="button" class="lm today" data-a="day" data-id="${td}" ${day===td?'disabled':''}>Hôm nay</button>
   <div class="wkc-arrows"><button type="button" class="nv" data-a="wk" data-id="-7" aria-label="Tuần trước">${ic('chevronLeft')}</button><button type="button" class="nv" data-a="wk" data-id="7" aria-label="Tuần sau">${ic('chevronRight')}</button></div>
   <b class="wkc-ttl">${wkLbl}</b>
   ${wq?`<button type="button" class="wkc-qtag" data-a="wkgoq12" data-id="${wq.wk}" title="Đang xem Tuần ${wq.wk} của chu kỳ ${esc(wq.cycle.name)}">T${wq.wk}</button>`:''}
  </div>
  <div class="wkc-right">
   <button type="button" class="lm wkc-tog ${cfg.showFree?'on':''}" data-a="wkfreetog" title="Hiện/ẩn khung giờ rảnh (≥ ${cfg.minFree}p)">${ic('clock')}<span>Khung rảnh</span></button>
   <button type="button" class="lm wkc-tog ${railOpen?'on':''}" data-a="wkrailtog" title="Hiện/ẩn danh sách việc chờ xếp">${ic('layers')}<span>Chờ xếp</span>${totalUnsched?`<em class="wkc-cnt">${totalUnsched}</em>`:''}</button>
   <button type="button" class="lm qs-add" data-a="qsched" data-id="${day}" title="Thêm lịch trình nhanh">${ic('plus')}<span>Thêm lịch</span></button>
   ${hasAnyBlk?`<button type="button" class="lm wkc-sync" data-a="gday" title="Đồng bộ Google Calendar">${ic('calendar')}<span>Đồng bộ</span></button>`:''}
   <div class="seg"><button type="button" data-a="cmode" data-id="d">Ngày</button><button type="button" data-a="cmode" data-id="w" class="on">Tuần</button></div>
  </div>
 </div>
 <div class="wkc-cap">
  <div class="wkc-cap-main">
   <div class="wkc-cap-bar" title="Cố định ${wkFmtDur(wsum.fixedMin)} · Đã xếp ${wkFmtDur(wsum.plannedMin)} · Đệm khuyến nghị 20% (${wkFmtDur(wsum.bufferMin)})">
    <span class="seg-fix" style="width:${fixPct.toFixed(1)}%"></span>
    <span class="seg-plan" style="width:${planPct.toFixed(1)}%"></span>
    <i class="cap-buf" aria-hidden="true"></i>
   </div>
   <div class="wkc-cap-stats">
    <span><i class="dot fix"></i>Cố định <b>${wkFmtDur(wsum.fixedMin)}</b></span>
    <span><i class="dot plan"></i>Đã xếp <b>${wkFmtDur(wsum.plannedMin)}</b></span>
    <span class="cap-free tone-${wsum.tone}">Trống <b>${wkFmtDur(wsum.freeMin)}</b></span>
    ${hasNeed?`<span class="cap-need tone-${needTone}">Cần ~<b>${wkFmtDur(needMin)}</b>${overload?' · Vượt đệm 20%':''}</span>`:''}
   </div>
  </div>
  <button type="button" class="wkc-hrs-btn" data-a="wkcfg" title="Cấu hình khung giờ sinh hoạt & ngưỡng khung rảnh">${pad(cfg.startHr)}:00–${pad(cfg.endHr)}:00 · ≥${cfg.minFree}p</button>
 </div>
 ${pt?`<div class="pick-bar"><span>Đang xếp: <b>${esc(pt.t)}</b> — chạm vào khung rảnh hoặc ô giờ trên lịch tuần</span><button type="button" data-a="pick" data-id="${pt.id}" aria-label="Hủy">${ic('x')}</button></div>`:''}
 <div class="wkc-layout ${railOpen?'rail-open':''}">
  ${railHtml}
  <div class="wkc-card">
   <div class="tl-wrap wkc-scroll">
    <div class="wkc-sheet">
     <div class="wkc-top"><div class="wkc-head"><div class="wkc-tz">${tzTxt}</div><div class="wkc-days">${headHtml}</div></div>${allDayHtml}</div>
     <div class="wkc-body"><div class="wkc-hours">${hoursHtml}</div><div class="wkc-cols">${colsHtml}</div></div>
    </div>
   </div>
  </div>
 </div>
 <section id="plan-pomo" class="plan-pomo"></section>`},

matrix(){tmode='matrix';return V.today()},

plan(){return cmode==='w'?V.weekCal():V.planDay()},

planDay(){const d0=toD(day),mon=new Date(d0),td=dstr();mon.setDate(d0.getDate()-((d0.getDay()+6)%7));
 const wk=[...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);const k=ds(d);const isTd=k===td;const has=S.tasks.some(t=>t.due===k&&!t.done)||S.blocks.some(b=>b.day===k&&isVisibleBlock(b));return `<button data-a="day" data-id="${k}" class="${k===day?'on':''} ${isTd?'td':''}"${isTd?' aria-current="date"':''} title="${isTd?'Hôm nay · ':''}${fmtDate(k)}"><span>${i<6?'T'+(i+2):'CN'}</span><span class="n">${d.getDate()}</span>${has?'<i class="dot"></i>':'<i class="dot off"></i>'}</button>`}).join('');
 const bs=S.blocks.filter(b=>b.day===day&&isVisibleBlock(b)).sort((a,b)=>a.s-b.s);
 const dayBlkTids=new Set(bs.filter(b=>isActiveBlock(b)).map(b=>b.tid));
 const {items:dayItems,pos:dayPos}=packCalItems(day,bs);
 const now=new Date(),nm=now.getHours()*60+now.getMinutes();
 const over=day===td?sortGroup(S.tasks.filter(t=>!t.done&&t.due&&t.due<td)):[];
 const overIds=new Set(over.map(t=>t.id));
 const todo=sortGroup(S.tasks.filter(t=>!t.done&&(t.due===day||(dayBlkTids.has(t.id)&&!overIds.has(t.id)))));
 const done=S.tasks.filter(t=>t.done&&(t.due===day||bs.some(b=>b.tid===t.id))).sort(cmp2);
 const pt=pick&&task(pick);
 const dayLbl=d0.toLocaleDateString('vi-VN',{weekday:'short',day:'numeric',month:'numeric'});
 const fullLbl=d0.toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'});
 const taskCnt=todo.length+over.length;
 const cfg=wkCfg(),dst=wkDayStats(day,{cfg,isActive:isVisibleBlock});
 const unschedNeed=[...over,...todo].filter(t=>!dayBlkTids.has(t.id)&&(+t.est||0)>0).reduce((s,t)=>s+Math.round(+t.est||0),0);
 const dAvail=Math.max(1,dst.availMin),dFixPct=Math.min(100,dst.fixedMin/dAvail*100),dPlanPct=Math.min(100-dFixPct,dst.plannedMin/dAvail*100);
 const dSafeFree=Math.max(0,dst.freeMin-Math.round(dst.availMin*0.2));
 const dOver=unschedNeed>0&&unschedNeed>dSafeFree;
 const dNeedTone=unschedNeed>dst.freeMin?'high':dOver?'mid':'ok';
 const dOffTop=cfg.startMin>0?`<div class="wkc-off top" style="top:0;height:${cfg.startMin}px"></div>`:'';
 const dOffBot=cfg.endMin<1440?`<div class="wkc-off bot" style="top:${cfg.endMin}px;height:${1440-cfg.endMin}px"></div>`:'';
 const dFreeHtml=cfg.showFree?dst.freeSlots.map(sl=>{const dur=sl.e-sl.s;return `<button type="button" class="wkc-free ${pick?'is-pick':''}" data-a="wkfree" data-day="${day}" data-s="${sl.s}" data-d="${dur}" style="top:${sl.s+2}px;height:${Math.max(20,dur-4)}px" title="${pick?`Chạm để xếp “${esc(pt?pt.t:'')}” lúc ${pad(sl.s/60|0)}:${pad(sl.s%60)}`:`Khung rảnh ${pad(sl.s/60|0)}:${pad(sl.s%60)}–${pad(sl.e/60|0)}:${pad(sl.e%60)} (${wkFmtDur(dur)}) · Chạm để xếp việc`}"><span>${dur>=48?`Trống ${wkFmtDur(dur)}`:wkFmtDur(dur)}</span></button>`}).join(''):'';
 const cntHtml=over.length
  ?`<span class="plan-cnts"><span class="cnt-late">${over.length} quá hạn</span><span aria-hidden="true">·</span><span class="cnt-today">${todo.length} ${day===td?'hôm nay':dayLbl}</span></span>`
  :`<span class="cnt-b">${todo.length}</span>`;
 return `<div class="plan-bar">
  <div class="wk-wrap">
   <div class="today-info"><button class="lm today" data-a="day" data-id="${td}" ${day===td?'disabled':''}>Hôm nay</button><span class="today-lbl"><b class="lbl-full">${fullLbl}</b><b class="lbl-short">${dayLbl}</b></span></div>
   <div class="seg"><button data-a="cmode" data-id="d" class="on">Ngày</button><button data-a="cmode" data-id="w">Tuần</button></div>
   <div class="wk"><button class="nv" data-a="wk" data-id="-7" aria-label="Tuần trước">${ic('chevronLeft')}</button>${wk}<button class="nv" data-a="wk" data-id="7" aria-label="Tuần sau">${ic('chevronRight')}</button></div>
  </div>
 </div>
 <div class="plan-mtabs" role="tablist">
  <button type="button" role="tab" aria-selected="${ptab==='tl'}" class="${ptab==='tl'?'on':''}" data-a="plsub" data-id="tl">Lịch trình</button>
  <button type="button" role="tab" aria-selected="${ptab==='tasks'}" class="${ptab==='tasks'?'on':''}" data-a="plsub" data-id="tasks">Việc ${day===td?'hôm nay':dayLbl}${taskCnt?` (${taskCnt})`:''}</button>
 </div>
 <div class="plan-split">
  <section class="plan-left ${ptab==='tasks'?'m-on':''}">
   <div class="plan-lh">
    <h4>Nhiệm vụ · ${day===td?'Hôm nay':dayLbl}</h4>
    <div class="plan-lacts">${(over.length||todo.length)?`<button type="button" class="lm ${(hasCustomOrd(over)||hasCustomOrd(todo))?'on':''}" data-a="resort" title="Sắp xếp lại theo thứ tự Cao → Thấp">${ic('sort')}<span>Sắp xếp lại</span></button>`:''}${cntHtml}</div>
   </div>
   ${quickAddHtml(qph('Thêm việc cho '+(day===td?'hôm nay':dayLbl)+'… (vd: #Hóa 19h 45p !3)'))}
   <div class="plan-left-scroll">
     ${soloB(new Set([...over,...todo,...done].map(t=>t.id)))}
    ${over.length?`<section class="task-sec is-over" aria-label="Quá hạn"><div class="grp late"><span>Quá hạn</span><em class="grp-cnt">${over.length}</em></div><div class="lst" data-grp="plan-over">${over.map(t=>row(t,true)).join('')}</div></section>`:''}
    <section class="task-sec ${day===td?'is-today':''}" aria-label="${day===td?'Hôm nay':dayLbl}">
     ${(over.length||todo.length)?`<div class="grp ${day===td?'today':''}"><span>${day===td?'Hôm nay':dayLbl}</span><em class="grp-cnt">${todo.length}</em></div>`:''}
     <div class="lst" data-grp="plan-todo">${todo.map(t=>row(t,true)).join('')||`<p class="hint">Chưa có nhiệm vụ nào cho ${day===td?'hôm nay':'ngày này'}.</p>`}</div>
    </section>
    ${done.length?`<details class="done-wrap" data-done-sec="plan" ${doneSecOpen.plan!==false||done.some(t=>t.id===sel)?'open':''}><summary class="grp"><span>Đã xong</span><em class="grp-cnt">${done.length}</em></summary><div class="lst">${done.map(t=>row(t,true)).join('')}</div></details>`:''}
   </div>
  </section>
  <section class="plan-right ${ptab==='tl'?'m-on':''}">
   <div class="plan-rh">
    <h4>Lịch · ${day===td?'Hôm nay':dayLbl}</h4>
    <div class="plan-rh-acts">
     <button type="button" class="lm wkc-tog ${cfg.showFree?'on':''}" data-a="wkfreetog" title="Hiện/ẩn khung giờ rảnh (≥ ${cfg.minFree}p)">${ic('clock')}<span>Khung rảnh</span></button>
     <button type="button" class="lm qs-add" data-a="qsched" data-id="${day}" title="Thêm lịch trình nhanh">${ic('plus')}<span>Thêm lịch</span></button>
     ${bs.length?`<button type="button" class="lm" data-a="gday">${ic('calendar')}<span>Đồng bộ</span></button>`:''}
    </div>
   </div>
   <div class="wkc-cap day-cap">
    <div class="wkc-cap-main">
     <div class="wkc-cap-bar" title="Cố định ${wkFmtDur(dst.fixedMin)} · Đã xếp ${wkFmtDur(dst.plannedMin)} · Đệm 20% (${wkFmtDur(Math.round(dst.availMin*0.2))})">
      <span class="seg-fix" style="width:${dFixPct.toFixed(1)}%"></span>
      <span class="seg-plan" style="width:${dPlanPct.toFixed(1)}%"></span>
      <i class="cap-buf" aria-hidden="true"></i>
     </div>
     <div class="wkc-cap-stats">
      ${dst.fixedMin?`<span><i class="dot fix"></i>Cố định <b>${wkFmtDur(dst.fixedMin)}</b></span>`:''}
      <span><i class="dot plan"></i>Đã xếp <b>${wkFmtDur(dst.plannedMin)}</b></span>
      <span class="cap-free tone-${dst.tone}">Trống <b>${wkFmtDur(dst.freeMin)}</b></span>
      ${unschedNeed>0?`<span class="cap-need tone-${dNeedTone}">Chờ xếp ~<b>${wkFmtDur(unschedNeed)}</b>${dOver?' · Vượt đệm 20%':''}</span>`:''}
     </div>
    </div>
    <button type="button" class="wkc-hrs-btn" data-a="wkcfg" title="Cấu hình khung giờ sinh hoạt & ngưỡng khung rảnh">${pad(cfg.startHr)}:00–${pad(cfg.endHr)}:00</button>
   </div>
   ${pt?`<div class="pick-bar"><span>Đang xếp: <b>${esc(pt.t)}</b> — chạm giờ bên dưới</span><button data-a="pick" data-id="${pt.id}" aria-label="Hủy">${ic('x')}</button></div>`:''}
   <div class="tl-wrap">
    <div class="tl">${[...Array(24)].map((_,i)=>`<span class="hl" style="top:${i*60}px">${pad(i)}:00</span>`).join('')}
     <div class="tg" data-a="slot">${dOffTop}${dOffBot}${dFreeHtml}${dayItems.map(it=>{const p=dayPos.get(it.id)||{lane:0,n:1},left=(p.lane*100/p.n).toFixed(2),width=p.n===1?'100':(100/p.n-1).toFixed(2);if(it.kind==='ext'){const h=it.d,compact=h<42?' compact':'',end=Math.min(1440,it.s+it.rawD),tm=`${pad(it.s/60|0)}:${pad(it.s%60)}–${pad(end/60|0)}:${pad(end%60)}`;return `<div class="blk ext${compact}" style="top:${it.s}px;height:${h}px;left:${left}%;width:${width}%"><span class="blk-bt">${esc(it.x.t)}</span><small>${compact?`${tm} · Google`:`Google Calendar · ${tm}`}</small></div>`}const b=it.b,t=task(b.tid),h=Math.max(b.d,24),compact=h<42?' compact':h>=90?' tall':'',tm=`${pad(b.s/60|0)}:${pad(b.s%60)}–${pad((b.s+b.d)/60|0)}:${pad((b.s+b.d)%60)}`,isDone=!!t?.done;return `<button class="blk${compact}${isDone?' is-done':''}" data-a="blk" data-id="${b.id}" style="--c:${pcolVar(t)};top:${b.s}px;height:${h}px;left:${left}%;width:${width}%"><span class="blk-bt">${isDone?'<span class="blk-ck" aria-hidden="true">✓</span>':''}${t&&listOf(t).id!=='inbox'?`<span class="bl" style="--lc:${listOf(t).c}">${esc(listOf(t).n)}</span>`:''}${esc(t?t.t:'(đã xóa)')}</span><small>${tm}</small><span class="rzt"></span><span class="rz"></span></button>`}).join('')}</div>
     ${day===td&&nm>=0&&nm<1440?`<div class="now" style="top:${nm}px"></div>`:''}
    </div>
   </div>
  </section>
 </div>
 <section id="plan-pomo" class="plan-pomo"></section>`},

pomo(){return `<div class="pm-view">${pmFull(true)}</div>`},

stats(){
 const day0=o=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+o);return d},DAY=864e5,sumR=(a,b)=>S.log.filter(l=>l.ts>=a&&l.ts<b).reduce((x,l)=>x+l.m,0);
 /* --- Khoảng thời gian của thẻ Chi tiết --- */
 let a,b,lb;const n0=new Date();
 if(ST.rng==='d'){const d=day0(ST.off);a=+d;b=a+DAY;lb=ST.off===0?'Hôm nay':ST.off===-1?'Hôm qua':d.toLocaleDateString('vi-VN',{weekday:'short',day:'numeric',month:'numeric'})}
 else if(ST.rng==='w'){const d=day0(ST.off*7-((n0.getDay()+6)%7));a=+d;b=a+7*DAY;lb=ST.off===0?'Tuần này':d.getDate()+'/'+(d.getMonth()+1)+' – '+new Date(b-DAY).getDate()+'/'+(new Date(b-DAY).getMonth()+1)}
 else if(ST.rng==='m'){const d=new Date(n0.getFullYear(),n0.getMonth()+ST.off,1);a=+d;b=+new Date(d.getFullYear(),d.getMonth()+1,1);lb=ST.off===0?'Tháng này':'Tháng '+(d.getMonth()+1)+', '+d.getFullYear()}
 else{const s=ST.cs||dstr(-6),e=ST.ce||dstr();a=+toD(s);b=+toD(e<s?s:e)+DAY;lb=fmtDate(s)+' → '+fmtDate(e<s?s:e)}
 const ent=S.log.filter(l=>l.ts>=a&&l.ts<b),tot=ent.reduce((x,l)=>x+l.m,0);
 const pvaStart=ds(new Date(a)),pvaEnd=ds(new Date(Math.max(a,b-1)));
 const plannedMin=S.blocks.filter(bl=>{if(!bl||bl.day<pvaStart||bl.day>pvaEnd)return false;const tk=task(bl.tid);if(!tk)return false;if(tk.rep&&tk.due&&bl.day<tk.due)return false;return true}).reduce((s,bl)=>s+Math.max(0,+bl.d||0),0);
 const pvaPct=plannedMin>0?Math.round(tot/plannedMin*100):0;
 const pvaBarW=plannedMin>0?Math.min(100,tot/plannedMin*100):100;
 const pvaTone=plannedMin>0?(pvaPct>=80?'ok':pvaPct>=50?'mid':'low'):'ok';
 const pvaHint=plannedMin>0?(pvaPct>=100?'Đạt & vượt kế hoạch':pvaPct>=80?'Bám sát kế hoạch':pvaPct>=50?'Nên thu gọn khối giờ cho vừa sức':'Khối giờ lên kế hoạch còn cao hơn thực tế'):'';
 const pvaHtml=(plannedMin>0||tot>0)?`<div class="st-pva tone-${pvaTone}"><div class="st-pva-h"><span>Kế hoạch vs Thực tế</span><b>${plannedMin>0?`${fmt(tot)} / ${fmt(plannedMin)} (${pvaPct}%)`:`Thực tế ${fmt(tot)}`}</b></div>${plannedMin>0?`<div class="st-pva-bar"><i style="width:${pvaBarW.toFixed(1)}%"></i></div><small>${pvaHint}</small>`:`<small>Xếp khối giờ trên Lịch để đo độ bám sát kế hoạch.</small>`}</div>`:'';
 /* --- Nhóm theo việc / danh sách --- */
 const PAL=['#4466f2','#10b981','#f59e0b','#ef4444','#8b5cf6','#0ea5e9','#ec4899','#14b8a6'],gm=new Map(),tmMap=new Map();
 ent.forEach(l=>{const t=l.tid&&task(l.tid),L=t?listOf(t):null;
  const tk=l.tid||l.n||'_',ti=tmMap.get(tk)||{k:tk,nm:t?t.t:(l.n||'Không gắn việc'),L,col:L&&L.id!=='inbox'?L.c:null,m:0};
  ti.m+=l.m;tmMap.set(tk,ti);
  let k,nm,col;
  if(ST.grp==='l'){k=L?L.id:'_';nm=L&&L.id!=='inbox'?L.n:'Không gắn danh sách';col=L&&L.id!=='inbox'?L.c:'#94a3b8'}
  else{k=tk;nm=ti.nm;col=ti.col}
  const g=gm.get(k)||{k,nm,col,m:0,L};g.m+=l.m;gm.set(k,g)});
 const gs=[...gm.values()].sort((x,y)=>y.m-x.m);gs.forEach((g,i)=>{if(!g.col)g.col=PAL[i%PAL.length]});
 const tlItems=[...tmMap.values()].sort((x,y)=>y.m-x.m);tlItems.forEach((x,i)=>{if(!x.col)x.col=PAL[i%PAL.length]});
 const tlColMap=new Map(tlItems.map(x=>[x.k,x]));
 const C=2*Math.PI*46;let off=0;
 const donut=tot?gs.map(g=>{const len=g.m/tot*C,gap=gs.length>1?Math.min(3,len*.3):0,s=`<circle cx="60" cy="60" r="46" fill="none" stroke="${g.col}" stroke-width="14" stroke-dasharray="${Math.max(len-gap,.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 60 60)"/>`;off+=len;return s}).join(''):'';
 /* --- Bảng màu chung cho toàn bộ thống kê --- */
 const allTm=new Map();
 S.log.forEach(l=>{const t=l.tid&&task(l.tid),L=t?listOf(t):null,tk=l.tid||l.n||'_';
  if(tlColMap.has(tk)){allTm.set(tk,tlColMap.get(tk));return}
  const cur=allTm.get(tk)||{k:tk,nm:t?t.t:(l.n||'Không gắn việc'),L,col:L&&L.id!=='inbox'?L.c:null,m:0};
  cur.m+=l.m;allTm.set(tk,cur)});
 let palIdx=tlItems.length;
 allTm.forEach(x=>{if(!x.col){x.col=PAL[palIdx%PAL.length];palIdx++}});
 const mkB=(s,e,l,short,full)=>{
  const logs=S.log.filter(x=>x.ts>=s&&x.ts<e),m=logs.reduce((acc,x)=>acc+x.m,0),map=new Map();
  logs.forEach(x=>{const tk=x.tid||x.n||'_',ti=allTm.get(tk)||{nm:x.n||'Không gắn việc',L:null,col:'#4466f2'};
   const cur=map.get(tk)||{nm:ti.nm,ln:ti.L&&ti.L.id!=='inbox'?ti.L.n:'',c:ti.col,m:0};cur.m+=x.m;map.set(tk,cur)});
  const items=[...map.values()].sort((a,b)=>b.m-a.m).map(x=>({nm:x.nm,ln:x.ln,c:x.c,m:x.m,dur:fmt(Math.max(1,Math.round(x.m)))}));
  return {l,short,full,m,sess:logs.length,f:s>Date.now(),items};
 };
 /* --- Xu hướng (Tuần / Tháng / Năm) --- */
 let tb=[],tl,nd=1,prevTt=0;
 if(ST.tr==='w'){
  const d=day0(ST.toff*7-((n0.getDay()+6)%7));
  tb=[...Array(7)].map((_,i)=>{const s=+d+i*DAY,dt=new Date(s),dw=DOW[dt.getDay()],dm=dt.getDate()+'/'+(dt.getMonth()+1);return mkB(s,s+DAY,dw,dw+' · '+dm,fmtDate(ds(dt)))});
  tl=ST.toff===0?'Tuần này':d.getDate()+'/'+(d.getMonth()+1)+' – '+new Date(+d+6*DAY).getDate()+'/'+(new Date(+d+6*DAY).getMonth()+1);
  nd=ST.toff===0?(n0.getDay()+6)%7+1:7;
  prevTt=sumR(+d-7*DAY,+d);
 }else if(ST.tr==='m'){
  const f=new Date(n0.getFullYear(),n0.getMonth()+ST.toff,1),dn=new Date(f.getFullYear(),f.getMonth()+1,0).getDate();
  tb=[...Array(dn)].map((_,i)=>{const dt=new Date(f.getFullYear(),f.getMonth(),i+1),s=+dt,dm=(i+1)+'/'+(f.getMonth()+1);return mkB(s,s+DAY,(i+1)%5===1||i===dn-1?String(i+1):'',dm,fmtDate(ds(dt)))});
  tl=ST.toff===0?'Tháng này':'Tháng '+(f.getMonth()+1)+', '+f.getFullYear();
  nd=ST.toff===0?n0.getDate():dn;
  prevTt=sumR(+new Date(f.getFullYear(),f.getMonth()-1,1),+f);
 }else{
  const y=n0.getFullYear()+ST.toff;
  tb=[...Array(12)].map((_,i)=>{const s=+new Date(y,i,1),e=+new Date(y,i+1,1);return mkB(s,e,'T'+(i+1),'Tháng '+(i+1),'Tháng '+(i+1)+', '+y)});
  tl=ST.toff===0?'Năm nay':'Năm '+y;
  nd=ST.toff===0?Math.max(1,Math.ceil((Date.now()-+new Date(y,0,1))/DAY)):365;
  prevTt=sumR(+new Date(y-1,0,1),+new Date(y,0,1));
 }
 const tt=tb.reduce((x,y)=>x+y.m,0),tmx=Math.max(1,...tb.map(x=>x.m));
 const trSess=tb.reduce((x,y)=>x+y.sess,0),trAvail=tb.filter(x=>!x.f).length||tb.length,trAct=tb.filter(x=>x.m>=1).length;
 const trBest=tb.reduce((p,x)=>x.m>(p?.m||0)?x:p,null),trDiff=tt-prevTt;
 const trDiffSub=prevTt>=1?(trDiff>0?'+'+fmt(trDiff)+' vs kỳ trước':trDiff<0?'−'+fmt(-trDiff)+' vs kỳ trước':'Bằng kỳ trước'):(tt>=1?'Kỳ trước: 0p':'');
 const trFoot=[
  ['Tổng thời gian',tt>=1?fmt(tt):'0p',trDiffSub],
  ['TB / ngày',tt>=1?fmt(tt/nd):'0p',nd+' ngày'],
  ['Cao nhất',trBest&&trBest.m>=1?fmt(trBest.m):'0p',trBest&&trBest.m>=1?trBest.short:''],
  [ST.tr==='y'?'Tháng hoạt động':'Ngày hoạt động',trAct+'/'+trAvail,trSess+' phiên']
 ];
 /* --- Khung giờ trong khoảng đang xem: thanh timeline 24h theo màu việc --- */
 const hr=Array(24).fill(0),hrMap=Array.from({length:24},()=>new Map()),tod=[0,0,0,0];
 const todOf=h=>h>=5&&h<12?0:h<18&&h>=12?1:h<22&&h>=18?2:3;
 const isSingleDay=(b-a)<=DAY+3600000;
 const segs=[];
 ent.forEach(l=>{
  const tk=l.tid||l.n||'_',ti=tlColMap.get(tk)||{nm:l.n||'Không gắn việc',L:null,col:'#4466f2'};
  const sTs=l.ts,eTs=l.e&&l.e>l.ts?l.e:l.ts+Math.max(1,l.m)*6e4,span=Math.max(1,eTs-sTs);
  let cur=sTs;
  while(cur<eTs){
   const d=new Date(cur),h=d.getHours(),nh=new Date(d.getFullYear(),d.getMonth(),d.getDate(),h+1,0,0,0).getTime();
   const nxt=Math.min(eTs,nh),part=l.m*((nxt-cur)/span);
   hr[h]+=part;tod[todOf(h)]+=part;
   const hm=hrMap[h],ex=hm.get(tk)||{k:tk,nm:ti.nm,ln:ti.L&&ti.L.id!=='inbox'?ti.L.n:'',col:ti.col,m:0};
   ex.m+=part;hm.set(tk,ex);cur=nxt;
  }
  if(isSingleDay){
   const sd=new Date(sTs),ed=new Date(eTs),sm=Math.max(0,Math.min(1439,(sTs-a)/6e4));
   const em=Math.max(sm+1,Math.min(1440,(eTs-a)/6e4));
   const tmTxt=tfm(sd.getHours()*60+sd.getMinutes())+' – '+tfm(ed.getHours()*60+ed.getMinutes());
   segs.push({sm,dur:Math.max(1,em-sm),col:ti.col,nm:ti.nm,ln:ti.L&&ti.L.id!=='inbox'?ti.L.n:'',tm:tmTxt,durTxt:fmt(l.m)});
  }
 });
 const hmx=Math.max(1,...hr);
 const peakH=hr.reduce((p,v,i)=>v>hr[p]?i:p,0),peakV=hr[peakH];
 const peakHtml=peakV>=1?`<span class="tl24-peak">Đỉnh <b>${pad(peakH)}:00–${pad((peakH+1)%24)}:00</b> · ${fmt(peakV)}</span>`:'<span class="tl24-peak empty">Chưa có dữ liệu</span>';
 const ticks=[0,3,6,9,12,15,18,21,24].map(h=>`<span class="tl24-tk ${h%6===0?'maj':''}" style="left:${(h/24*100).toFixed(4)}%">${pad(h)}</span>`).join('');
 const gridLines=[...Array(25)].map((_,h)=>`<i class="tl24-gl ${h%6===0?'maj':''}" style="left:${(h/24*100).toFixed(4)}%"></i>`).join('');
 const nowMs=Date.now(),nowPct=(isSingleDay&&nowMs>=a&&nowMs<b)?((nowMs-a)/DAY*100):null;
 let tlBody='';
 if(!ent.length){
  tlBody=`<div class="tl24-track empty">${gridLines}<span class="tl24-empty">Chưa có phiên tập trung nào trong khoảng này.</span></div>`;
 }else if(isSingleDay){
  tlBody=`<div class="tl24-track">${gridLines}${peakV>=1?`<span class="tl24-pkbg" style="left:${(peakH/24*100).toFixed(4)}%;width:${(100/24).toFixed(4)}%"></span>`:''}${nowPct!==null?`<span class="tl24-now" style="left:${nowPct.toFixed(3)}%" title="Hiện tại"></span>`:''}${segs.sort((x,y)=>x.sm-y.sm).map((g,idx)=>`<button type="button" class="tl24-seg" data-idx="${idx}" data-c="${g.col}" data-nm="${esc(g.nm)}" data-ln="${esc(g.ln)}" data-tm="${esc(g.tm)}" data-dur="${esc(g.durTxt)}" aria-label="${esc((g.ln?g.ln+': ':'')+g.nm+' · '+g.tm+' · '+g.durTxt)}" style="--sc:${g.col};left:${(g.sm/1440*100).toFixed(3)}%;width:max(8px,${(g.dur/1440*100).toFixed(3)}%)"></button>`).join('')}</div>`;
 }else{
  tlBody=`<div class="tl24-track multi">${gridLines}${hr.map((m,h)=>{
   if(m<0.5)return `<div class="tl24-col empty" style="left:${(h/24*100).toFixed(4)}%;width:${(100/24).toFixed(4)}%"></div>`;
   const items=[...hrMap[h].values()].sort((x,y)=>y.m-x.m).map(x=>({nm:x.nm,ln:x.ln,c:x.col,dur:fmt(Math.max(1,Math.round(x.m))),m:x.m}));
   const pct=(m/hmx*100).toFixed(2),tmTxt=`${pad(h)}:00 – ${pad((h+1)%24)}:00`,durTxt=fmt(Math.round(m));
   const topItem=items[0];
   return `<button type="button" class="tl24-col ${h===peakH?'peak':''}" data-idx="h${h}" data-c="${topItem?topItem.c:'#4466f2'}" data-tm="${esc(tmTxt)}" data-dur="${esc(durTxt)}" data-items="${esc(JSON.stringify(items.map(x=>({nm:x.nm,ln:x.ln,c:x.c,dur:x.dur}))))}" aria-label="${esc(tmTxt+' · '+durTxt)}" style="left:${(h/24*100).toFixed(4)}%;width:${(100/24).toFixed(4)}%"><span class="tl24-stk" style="height:${pct}%">${items.map(x=>`<i style="--sc:${x.c};flex-grow:${Math.max(1,x.m).toFixed(2)}"></i>`).join('')}</span></button>`;
  }).join('')}</div>`;
 }
 const todMeta=[['Sáng','05–12h',tod[0]],['Chiều','12–18h',tod[1]],['Tối','18–22h',tod[2]],['Khuya','22–05h',tod[3]]];
 const todMax=Math.max(1,...tod);
 const legShown=tlItems.slice(0,6),legMore=tlItems.length-legShown.length;
 const tl24Html=`<div class="tl24" data-mode="${isSingleDay?'day':'multi'}">${tlBody}<div class="tl24-axis">${ticks}</div><div class="tl24-tip" hidden></div><div class="tl24-detail"><span class="tl24-hint">Rê chuột hoặc chạm vào khung giờ để xem tên việc, giờ chi tiết và số phút</span></div></div>
  <div class="tl24-tod">${todMeta.map(([n,rg,m])=>`<div class="tl24-tod-i ${m>=1?'':'zero'}"><div class="tl24-tod-top"><span>${n}</span><small>${rg}</small></div><b>${m>=1?fmt(Math.round(m)):'0p'}</b><i class="tl24-tod-bar"><s style="width:${m>=1?Math.max(6,m/todMax*100).toFixed(1):0}%"></s></i></div>`).join('')}</div>
  ${legShown.length?`<div class="tl24-leg">${legShown.map(x=>`<span class="tl24-li"><i style="background:${x.col}"></i><span>${x.L&&x.L.id!=='inbox'?`<em>${esc(x.L.n)}:</em> `:''}${esc(x.nm)}</span><b>${fmt(x.m)}</b></span>`).join('')}${legMore>0?`<span class="tl24-more">+${legMore} việc khác</span>`:''}</div>`:''}`;
 /* --- Cả năm --- */
 const tdStr=dstr(),ym={};S.log.forEach(l=>{const q=ds(new Date(l.ts));ym[q]=(ym[q]||0)+l.m});
 const t0=new Date();t0.setDate(t0.getDate()-364);t0.setDate(t0.getDate()-((t0.getDay()+6)%7));
 let yt=0,yrDays=0,yrBestM=0,yrBestD='',yc='',lastLblW=-9,runStreak=0,bestStreak=0;
 const mCols=Array(53).fill('');
 let firstMonthCol=99;
 for(let w=0;w<53&&firstMonthCol===99;w++){
  for(let r=0;r<7;r++){
   const d=new Date(t0);d.setDate(t0.getDate()+w*7+r);
   if(d.getDate()===1){firstMonthCol=w;break}
  }
 }
 if(firstMonthCol>=3){mCols[0]='Th'+(t0.getMonth()+1);lastLblW=0}
 for(let w=0;w<53;w++){
  for(let r=0;r<7;r++){
   const d=new Date(t0);d.setDate(t0.getDate()+w*7+r);const q=ds(d),m=ym[q]||0,fut=q>tdStr;
   if(!fut){
    yt+=m;
    if(m>=1){yrDays++;runStreak++;if(runStreak>bestStreak)bestStreak=runStreak;if(m>yrBestM){yrBestM=m;yrBestD=q}}
    else runStreak=0;
   }
   if(d.getDate()===1&&!mCols[w]&&w-lastLblW>=3){mCols[w]='Th'+(d.getMonth()+1);lastLblW=w}
   yc+=fut?'<span class="yg-c fut" aria-hidden="true"></span>':`<button type="button" class="yg-c ${m>=120?'l4':m>=60?'l3':m>=30?'l2':m>=1?'l1':''}" data-qd="${esc(fmtDate(q))}" data-qm="${m>=1?fmt(Math.round(m)):'0p'}" aria-label="${esc(fmtDate(q)+': '+(m>=1?fmt(Math.round(m)):'0p'))}"></button>`;
  }
 }
 const ymHdr=mCols.map((lbl,i)=>lbl?`<span${i>=51?' class="end"':''}>${lbl}</span>`:'<span></span>').join('');
 let curStreak=0;const sdCheck=toD(tdStr);if((ym[tdStr]||0)<1)sdCheck.setDate(sdCheck.getDate()-1);
 while((ym[ds(sdCheck)]||0)>=1){curStreak++;sdCheck.setDate(sdCheck.getDate()-1)}
 const yrHead=`<span class="tl24-peak">${yt>=1?`Tổng <b>${fmt(yt)}</b> · ${yrDays} ngày`:'Chưa có dữ liệu'}</span>`;
 const yrFoot=[
  ['Ngày tập trung',yrDays+' ngày','365 ngày qua'],
  ['Ngày cao nhất',yrBestM?fmt(Math.round(yrBestM)):'0p',yrBestD?yrBestD.slice(8)+'/'+yrBestD.slice(5,7):''],
  ['Chuỗi hiện tại',curStreak+' ngày','Liên tiếp'],
  ['Kỷ lục chuỗi',bestStreak+' ngày','Trong năm']
 ];
 /* --- Lịch sử --- */
 const hs=[...S.log].sort((x,y)=>y.ts-x.ts),shown=hs.slice(0,ST.hn),gd=[];
 shown.forEach(l=>{const k=ds(new Date(l.ts)),g=gd.length&&gd[gd.length-1].k===k?gd[gd.length-1]:(gd.push({k,a:[],m:0}),gd[gd.length-1]);g.a.push(l);g.m+=l.m});
 const hrow=l=>{const t=l.tid&&task(l.tid),e=l.e||l.ts+l.m*6e4,s=new Date(l.ts),f=new Date(e),lid=esc(l.id||l.ts);return `<div class="hs"><div class="hs-t"><b>${tfm(s.getHours()*60+s.getMinutes())}</b><i>${tfm(f.getHours()*60+f.getMinutes())}</i></div><div class="hs-b" data-a="logedit" data-id="${lid}" title="Chạm để sửa phiên"><b>${t?chip(listOf(t))+esc(t.t):esc(l.n||'Không gắn việc')}</b></div><span class="hs-d">${fmt(l.m)}</span><button type="button" class="hs-e" data-a="logedit" data-id="${lid}" title="Sửa phiên" aria-label="Sửa phiên">${ic('edit')}</button><button type="button" class="hs-x" data-a="logdel" data-id="${lid}" title="Xóa phiên" aria-label="Xóa phiên">${ic('x')}</button></div>`};
 const sess=S.log.filter(l=>l.ts>=+day0(0)).length,w7=sumR(+day0(-6),+day0(1));
 const tab=(k,cur,items)=>`<div class="seg st-seg">${items.map(([i,n])=>`<button data-a="${k}" data-id="${i}" class="${cur===i?'on':''}">${n}</button>`).join('')}</div>`;
 const nav=(k,lbl)=>`<div class="st-nav"><button data-a="${k}" data-id="-1" aria-label="Trước">${ic('chevronLeft')}</button><span>${lbl}</span><button data-a="${k}" data-id="1" aria-label="Sau">${ic('chevronRight')}</button></div>`;
 return `<div class="stg"><div class="tiles"><div class="card"><b>${fmt(sumR(+day0(0),+day0(1)))}</b><small>Hôm nay</small></div><div class="card"><b>${fmt(w7)}</b><small>7 ngày qua</small></div><div class="card"><b>${fmt(w7/7)}</b><small>Trung bình / ngày</small></div><div class="card"><b>${sess}</b><small>Phiên hôm nay</small></div></div>
 <div class="card st-c st-det"><div class="st-hd"><h4>Chi tiết</h4>${ST.rng==='c'?`<div class="st-rg"><button class="pickb sm" data-a="scs">${ic('calendar')}<span>${fmtDate(ST.cs||dstr(-6))}</span></button><i>→</i><button class="pickb sm" data-a="sce">${ic('calendar')}<span>${fmtDate(ST.ce||dstr())}</span></button></div>`:nav('soff',lb)}</div>
  ${tab('srng',ST.rng,[['d','Ngày'],['w','Tuần'],['m','Tháng'],['c','Tùy chọn']])}
  <div class="st-body"><div class="dn-col"><div class="dn-w"><svg viewBox="0 0 120 120" class="dn"><circle cx="60" cy="60" r="46" fill="none" stroke="var(--line)" stroke-width="14"/>${donut}</svg><div class="dn-c">${tot?`<b>${fmt(tot)}</b><small>${ent.length} phiên</small>`:'<small>Chưa có dữ liệu</small>'}</div></div></div><div class="rk-col">
  <div class="st-hd sub"><h5>Xếp hạng tập trung</h5>${tab('sgrp',ST.grp,[['t','Theo việc'],['l','Theo danh sách']])}</div>
  ${gs.map(g=>`<div class="rk2"><i class="dot" style="background:${g.col}"></i><span class="nm">${ST.grp==='t'&&g.L?chip(g.L):''}${esc(g.nm)}</span><div class="bar"><i style="width:${g.m/gs[0].m*100}%;background:${g.col}"></i></div><b>${fmt(g.m)}</b><small>${Math.round(g.m/tot*100)}%</small></div>`).join('')||'<p class="hint">Chưa có phiên tập trung nào trong khoảng này.</p>'}</div></div>${pvaHtml}</div>
 <div class="card st-c tl24-card"><div class="st-hd"><h4>Khung giờ tập trung · ${lb.toLowerCase()}</h4>${peakHtml}</div>${tl24Html}</div>
 <div class="card st-c tr-card"><div class="st-hd"><h4>Xu hướng</h4>${nav('stoff',tl)}</div>
  ${tab('str',ST.tr,[['w','Tuần'],['m','Tháng'],['y','Năm']])}
  <div class="tr-wrap">
   <div class="bars tr-bars ${ST.tr==='m'?'dense':''}">${tb.map(x=>{const isPk=trBest&&x===trBest&&x.m>=1,pct=x.m>=1?Math.max(4,x.m/tmx*100):0,topC=x.items[0]?.c||'#4466f2';
    return `<button type="button" class="tr-bar ${x.f?'fut':''} ${x.m>=1?'has':''} ${isPk?'peak':''}" ${x.m>=1?`data-tm="${esc(x.full)}" data-dur="${esc(fmt(x.m))}" data-sess="${x.sess}" data-c="${topC}" data-items="${esc(JSON.stringify(x.items.map(it=>({nm:it.nm,ln:it.ln,c:it.c,dur:it.dur}))))}"`:''} aria-label="${esc(x.full+': '+(x.m>=1?fmt(x.m):'0p'))}">${x.m>=1&&ST.tr!=='m'?`<em>${fmt(x.m)}</em>`:''}<span class="tr-col"><span class="tr-stk ${x.m>=1?'':'zero'}" style="height:${pct.toFixed(2)}%">${x.items.length?x.items.map(it=>`<i style="--sc:${it.c};flex-grow:${Math.max(1,it.m).toFixed(2)}"></i>`).join(''):'<i></i>'}</span></span><span>${x.l}</span></button>`}).join('')}</div>
   <div class="tl24-tip" hidden></div>
   <div class="tl24-detail tr-detail"><span class="tl24-hint">Rê chuột hoặc chạm vào cột có dữ liệu để xem chi tiết</span></div>
  </div>
  <div class="tl24-tod tr-stats">${trFoot.map(([n,val,sub])=>`<div class="tl24-tod-i ${val==='0p'||val.startsWith('0/')?'zero':''}"><span class="tl24-tod-lbl">${n}</span><b>${val}</b>${sub?`<small class="tl24-tod-sub">${sub}</small>`:''}</div>`).join('')}</div></div>
 <div class="card st-c yg-card"><div class="st-hd"><h4>Cả năm</h4>${yrHead}</div>
  <div class="yg-box">
   <div class="yg-scroll">
    <div class="yg-main">
     <span class="yg-corner" aria-hidden="true"></span>
     <div class="yg-months">${ymHdr}</div>
     <div class="yg-days" aria-hidden="true"><span>T2</span><span></span><span>T4</span><span></span><span>T6</span><span></span><span>CN</span></div>
     <div class="yg">${yc}</div>
    </div>
   </div>
   <div class="yg-bar"><span class="yg-info">Rê chuột hoặc chạm vào ô ngày để xem chi tiết</span><div class="yg-scale"><span>Ít</span><i class="yg-c"></i><i class="yg-c l1"></i><i class="yg-c l2"></i><i class="yg-c l3"></i><i class="yg-c l4"></i><span>Nhiều</span></div></div>
  </div>
  <div class="tl24-tod yg-stats">${yrFoot.map(([n,val,sub])=>`<div class="tl24-tod-i ${val==='0p'||val==='0 ngày'?'zero':''}"><span class="tl24-tod-lbl">${n}</span><b>${val}</b>${sub?`<small class="tl24-tod-sub">${sub}</small>`:''}</div>`).join('')}</div></div>
 <div class="card st-c"><div class="st-hd"><h4>Lịch sử tập trung</h4><button class="lm" data-a="pcustom">${ic('settings')}<span>Quy tắc ghi nhận</span></button></div>
  <p class="hint rule">Phiên ngắn hơn ${pc('minrec')} phút${pc('recp')?'':' hoặc kết thúc sớm'} không được ghi nhận. Phiên chạy trọn thời gian luôn được ghi.</p>
  ${gd.map(g=>`<div class="hs-g"><span>${fmtDate(g.k)}</span><i>${fmt(g.m)}</i></div>${g.a.map(hrow).join('')}`).join('')||'<p class="hint">Chưa có phiên tập trung nào.</p>'}
  ${hs.length>ST.hn?`<button class="more-b" data-a="shmore">Xem thêm (${hs.length-ST.hn})</button>`:''}</div></div>`},
 quarter(){return typeof q12Render==='function'?q12Render():''},
 habit(){return ''}
};

function renderNav(){
 const si=(id,icon,n,c,on,cls='')=>`<button class="si ${on?'on':''} ${cls}" data-a="go" data-id="${id}"><i>${icon}</i><span>${n}</span>${c?`<em>${c}</em>`:''}</button>`;
 const T=view==='today'&&flt==='all',ls=visibleLists();
 $('#sb-nav').innerHTML=`
 <div class="sb-grp">
  ${si('plan',ic('calendarDays'),'Lịch','',view==='plan','ic-plan')}
  ${si('all',ic('layers'),'Nhiệm vụ',cnt('all'),T,'ic-all')}
  ${si('quarter',ic('target'),'Kế hoạch quý','',view==='quarter','ic-quarter')}
  ${si('habit',ic('flame'),'Thói quen','',view==='habit','ic-habit')}
  ${si('stats',ic('barChart'),'Thống kê','',view==='stats','ic-stats')}
 </div>
 <div class="sb-t"><span>Danh sách</span><button type="button" data-a="addl" title="Tạo danh sách mới" aria-label="Thêm danh sách">${ic('plus')}</button></div>
 ${ls.length?ls.map(x=>{const on=view==='today'&&flt==='l:'+x.id;return `<div class="si-w"><button class="si li ${on?'on':''}" style="--lc:${x.c}" data-a="go" data-id="l:${x.id}" data-list="${x.id}"><i><span class="ldot" style="background:${x.c}"></span></i><span>${esc(x.n)}</span>${cnt('l:'+x.id)?`<em>${cnt('l:'+x.id)}</em>`:''}</button><button class="si-e" data-a="ledit" data-id="${x.id}" title="Sửa danh sách" aria-label="Sửa danh sách ${esc(x.n)}">${ic('more')}</button></div>`}).join(''):'<p class="sb-hint">Bấm + để tạo danh sách theo môn học hoặc dự án.</p>'}
 ${ls.length?'<p class="sb-hint">Kéo việc vào danh sách để phân loại</p>':''}`;
 $$('#bt button').forEach(b=>{const id=b.dataset.id,on=id==='plan'?view==='plan':id==='tasks'?(view==='today'&&tmode!=='matrix'):id==='matrix'?(view==='today'&&tmode==='matrix'):id==='quarter'?view==='quarter':id==='habit'?view==='habit':id==='pomo'?view==='pomo':view==='stats';b.classList.toggle('on',on)})}

function renderDetail(){render()}

let _tlS=null,_fb=0,_pendingRender=false;
const activeViewField=()=>{const a=document.activeElement;return a&&($('#v')?.contains(a)||$('#pomo')?.contains(a))&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!a.closest('dialog')?a:null};
const isPtrBusy=()=>!!((typeof D!=='undefined'&&D)||(typeof rz!=='undefined'&&rz));
const flushPendingRender=()=>{if(_pendingRender&&!activeViewField()&&!isPtrBusy()){_pendingRender=false;render('bg')}};
function patchPlanDom(root,nextHtml,isWeek){
 if(!root||typeof document.createElement!=='function')return false;
 const curTw=root.querySelector('.tl-wrap');
 if(!curTw)return false;
 const curIsWeek=curTw.classList.contains('wkc-scroll');
 if(curIsWeek!==isWeek)return false;
 const tpl=document.createElement('template');
 if(!tpl||!('content' in tpl))return false;
 tpl.innerHTML=nextHtml;
 const next=tpl.content;
 if(isWeek){
  const curBar=root.querySelector('.plan-bar.wkc-bar'),nxtBar=next.querySelector('.plan-bar.wkc-bar');
  const curCap=root.querySelector('.wkc-cap'),nxtCap=next.querySelector('.wkc-cap');
  const curLay=root.querySelector('.wkc-layout'),nxtLay=next.querySelector('.wkc-layout');
  const curCard=curLay?.querySelector('.wkc-card');
  const curTop=curTw.querySelector('.wkc-top'),nxtTop=next.querySelector('.wkc-top');
  const curHead=curTop?.querySelector('.wkc-head'),nxtHead=nxtTop?.querySelector('.wkc-head');
  const curCols=curTw.querySelector('.wkc-cols'),nxtCols=next.querySelector('.wkc-cols');
  if(!curBar||!nxtBar||!curCap||!nxtCap||!curLay||!nxtLay||!curCard||!curTop||!nxtTop||!curHead||!nxtHead||!curCols||!nxtCols)return false;
  if(curBar.innerHTML!==nxtBar.innerHTML)curBar.innerHTML=nxtBar.innerHTML;
  if(curCap.innerHTML!==nxtCap.innerHTML)curCap.innerHTML=nxtCap.innerHTML;
  const curPick=root.querySelector(':scope > .pick-bar')||Array.from(root.children||[]).find(c=>c.classList?.contains('pick-bar'));
  const nxtPick=next.querySelector('.pick-bar');
  if(nxtPick){
   if(curPick){if(curPick.innerHTML!==nxtPick.innerHTML)curPick.innerHTML=nxtPick.innerHTML}
   else root.insertBefore(nxtPick,curLay);
  }else if(curPick)curPick.remove();
  curLay.className=nxtLay.className;
  const prevRailScroll=curLay.querySelector('.wkc-rscroll')?.scrollTop??null;
  curLay.querySelectorAll('.wkc-rail-bg,.wkc-rail').forEach(el=>el.remove());
  const nxtBg=nxtLay.querySelector('.wkc-rail-bg'),nxtRail=nxtLay.querySelector('.wkc-rail');
  if(nxtBg)curLay.insertBefore(nxtBg,curCard);
  if(nxtRail)curLay.insertBefore(nxtRail,curCard);
  if(prevRailScroll!==null){const rs=curLay.querySelector('.wkc-rscroll');if(rs)rs.scrollTop=prevRailScroll}
  const topH0=curTop.offsetHeight||0;
  if(curHead.innerHTML!==nxtHead.innerHTML)curHead.innerHTML=nxtHead.innerHTML;
  const curAd=curTop.querySelector('.wkc-allday'),nxtAd=nxtTop.querySelector('.wkc-allday');
  if(nxtAd){
   if(curAd){if(curAd.innerHTML!==nxtAd.innerHTML)curAd.innerHTML=nxtAd.innerHTML}
   else curTop.appendChild(nxtAd);
  }else if(curAd)curAd.remove();
  const topH1=curTop.offsetHeight||0;
  if(topH0>0&&topH1>0&&topH1!==topH0&&curTw.scrollTop>0)curTw.scrollTop=Math.max(0,curTw.scrollTop+(topH1-topH0));
  if(curCols.innerHTML!==nxtCols.innerHTML)curCols.innerHTML=nxtCols.innerHTML;
  return true;
 }
 const curBar=root.querySelector('.plan-bar'),nxtBar=next.querySelector('.plan-bar');
 const curTabs=root.querySelector('.plan-mtabs'),nxtTabs=next.querySelector('.plan-mtabs');
 const curLeft=root.querySelector('.plan-left'),nxtLeft=next.querySelector('.plan-left');
 const curRight=root.querySelector('.plan-right'),nxtRight=next.querySelector('.plan-right');
 const curRh=curRight?.querySelector('.plan-rh'),nxtRh=nxtRight?.querySelector('.plan-rh');
 const curCap=curRight?.querySelector('.wkc-cap.day-cap'),nxtCap=nxtRight?.querySelector('.wkc-cap.day-cap');
 const curTl=curTw.querySelector('.tl'),nxtTl=next.querySelector('.tl');
 if(!curBar||!nxtBar||!curTabs||!nxtTabs||!curLeft||!nxtLeft||!curRight||!nxtRight||!curRh||!nxtRh||!curCap||!nxtCap||!curTl||!nxtTl)return false;
 if(curBar.innerHTML!==nxtBar.innerHTML)curBar.innerHTML=nxtBar.innerHTML;
 if(curTabs.innerHTML!==nxtTabs.innerHTML)curTabs.innerHTML=nxtTabs.innerHTML;
 curLeft.className=nxtLeft.className;
 const curLh=curLeft.querySelector('.plan-lh'),nxtLh=nxtLeft.querySelector('.plan-lh');
 const curLs=curLeft.querySelector('.plan-left-scroll'),nxtLs=nxtLeft.querySelector('.plan-left-scroll');
 if(curLh&&nxtLh&&curLs&&nxtLs){
  if(curLh.innerHTML!==nxtLh.innerHTML)curLh.innerHTML=nxtLh.innerHTML;
  const ae=document.activeElement;
  if(!(ae&&ae.id==='q')){
   const curQa=curLeft.querySelector('#qa-box'),nxtQa=nxtLeft.querySelector('#qa-box');
   if(curQa&&nxtQa&&curQa.outerHTML!==nxtQa.outerHTML)curQa.replaceWith(nxtQa);
  }
  if(curLs.innerHTML!==nxtLs.innerHTML)curLs.innerHTML=nxtLs.innerHTML;
 }else curLeft.innerHTML=nxtLeft.innerHTML;
 curRight.className=nxtRight.className;
 if(curRh.innerHTML!==nxtRh.innerHTML)curRh.innerHTML=nxtRh.innerHTML;
 if(curCap.innerHTML!==nxtCap.innerHTML)curCap.innerHTML=nxtCap.innerHTML;
 const curPick=curRight.querySelector('.pick-bar'),nxtPick=nxtRight.querySelector('.pick-bar');
 if(nxtPick){
  if(curPick){if(curPick.innerHTML!==nxtPick.innerHTML)curPick.innerHTML=nxtPick.innerHTML}
  else curRight.insertBefore(nxtPick,curTw);
 }else if(curPick)curPick.remove();
 if(curTl.innerHTML!==nxtTl.innerHTML)curTl.innerHTML=nxtTl.innerHTML;
 return true;
}

function render(skip){
 const ae=activeViewField();
 if(skip==='bg'&&(ae||isPtrBusy())){_pendingRender=true;return}
 _pendingRender=false;
 let fk='',fVal='',ss=0,se=0;
 if(ae){
  if(ae.id==='q')fk='#q';
  else if(ae.id==='sa')fk='#sa';
  else if(ae.id==='pm-sa')fk='#pm-sa';
  else if(ae.id==='q12-add-inp')fk='#q12-add-inp';
  else if(ae.id==='q12-search')fk='#q12-search';
  else if(ae.classList.contains('mq-inp')&&ae.dataset.q)fk=`.mq-inp[data-q="${ae.dataset.q}"]`;
  else if(ae.closest('.dbub')){
   if(ae.dataset.f)fk=`.dbub [data-f="${ae.dataset.f}"]`;
   else if(ae.dataset.sk!==undefined)fk=`.dbub [data-sk="${ae.dataset.sk}"]`;
   else if(ae.id)fk='.dbub #'+ae.id;
  }
  if(fk){fVal=ae.value;try{ss=ae.selectionStart??0;se=ae.selectionEnd??0}catch(_){}}
 }
 const qDraft=$('#q')?.value||'',saDraft=$('#sa')?.value||'',pmSaDraft=$('#pm-sa')?.value||'',q12Draft=$('#q12-add-inp')?.value||'';
 const mqDrafts=$$('.mq-add.open').map(w=>({q:w.dataset.qa,v:w.querySelector('.mq-inp')?.value||''}));
 const tw=$('.tl-wrap'),ls=$('.plan-left-scroll,.nv-lscroll'),sbn=$('#sb-nav'),ml=$('.m-lists'),ygs=$('.yg-scroll');
 if(tw)_tlS=tw.scrollTop;
 const lsc=ls?ls.scrollTop:null,sbc=sbn?sbn.scrollTop:null,mlc=ml?ml.scrollLeft:null,ygsl=ygs&&ygs.scrollWidth>ygs.clientWidth?ygs.scrollLeft:null;
 renderNav();
 $('#ttl').textContent=title();
 const mh=$('#mhd-r');
 if(mh){
  const pOk=typeof pipOK==='function'&&pipOK(),pOn=typeof pipIsOn==='function'&&pipIsOn();
  const viewBtns=view==='pomo'?`${pOk?`<button type="button" class="mhd-b ${pOn?'on':''}" data-a="pip" title="Đồng hồ nổi" aria-label="Đồng hồ nổi">${ic('pip')}</button>`:''}<button type="button" class="mhd-b" data-a="pcustom" aria-label="Cài đặt Pomodoro">${ic('settings')}</button>`:
   view==='quarter'?`<button type="button" class="mhd-b" data-a="q12cycedit" title="Cài đặt chu kỳ" aria-label="Cài đặt chu kỳ">${ic('calendarDays')}</button><button type="button" class="mhd-b" data-a="q12gadd" title="Mục tiêu mới" aria-label="Mục tiêu mới">${ic('plus')}</button>`:
   (view==='today'&&tmode!=='matrix')?`<button type="button" class="mhd-b" data-a="resort" title="Sắp xếp lại Cao → Thấp" aria-label="Sắp xếp lại">${ic('sort')}</button>`+(flt.startsWith('l:')?`<button type="button" class="mhd-b" data-a="lmore" aria-label="Sửa danh sách">${ic('edit')}</button>`:''):
   (view==='plan'&&cmode==='d'&&ptab==='tasks')?`<button type="button" class="mhd-b" data-a="resort" title="Sắp xếp lại Cao → Thấp" aria-label="Sắp xếp lại">${ic('sort')}</button>`:
   (view==='plan'&&(cmode==='w'||ptab==='tl'))?`${cmode==='w'?`<button type="button" class="mhd-b ${wkCfg().showFree?'on':''}" data-a="wkfreetog" title="Khung rảnh" aria-label="Khung rảnh">${ic('clock')}</button><button type="button" class="mhd-b ${wkRailOpen?'on':''}" data-a="wkrailtog" title="Chờ xếp" aria-label="Việc chờ xếp">${ic('layers')}</button>`:''}<button type="button" class="mhd-b" data-a="qsched" data-id="${day}" title="Thêm lịch trình" aria-label="Thêm lịch trình">${ic('plus')}</button>`+(S.blocks.some(b=>(cmode==='w'||b.day===day)&&isVisibleBlock(b))?`<button type="button" class="mhd-b" data-a="gday" aria-label="Đồng bộ Google Calendar">${ic('calendar')}</button>`:''):'';
  const muted=!!S.cfg?.muted,ambOn=typeof FocusSound!=='undefined'&&typeof FocusSound.shouldAmbientPlay==='function'?FocusSound.shouldAmbientPlay(S.cfg,!!P.run,P.mode||'f'):(!muted&&P.run&&(P.mode||'f')==='f'&&S.cfg?.ambient&&S.cfg.ambient!=='off');
  mh.innerHTML=viewBtns+`<button type="button" id="mhd-snd" class="mhd-b ${muted?'muted':ambOn?'on':''}" data-a="sndpop" title="${muted?'Đang tắt tiếng (bấm để bật)':'Âm thanh & Tiếng nền'}" aria-label="Âm thanh và tiếng nền">${ic(muted?'volumeX':'volume2')}</button>`;
 }
 const twl=tw&&tw.classList.contains('wkc-scroll')?tw.scrollLeft:null;
 const hb=document.getElementById('hbApp'),pool=document.getElementById('hb-pool');
 if(hb&&pool&&hb.parentElement!==pool)pool.appendChild(hb);
 const vEl=$('#v'),nextHtml=(V[view]||V.plan)();
 const patchedPlan=view==='plan'&&patchPlanDom(vEl,nextHtml,cmode==='w');
 if(!patchedPlan)vEl.innerHTML=nextHtml;
 const rb=$('#rmb');if(rb){const showRm=!!(window.FocusAndroid?.isAndroid||window.FocusDesktop?.isDesktop);rb.hidden=!showRm;const rmOn=showRm&&!!S.cfg.rm&&(!window.FocusAndroid?.isAndroid||!!window.FocusAndroid?.hasNotificationPermission?.());rb.innerHTML=rmOn?ic('bell'):ic('bellOff');rb.classList.toggle('on',rmOn)}
 if(typeof syncSoundButtons==='function')syncSoundButtons();
 document.body.classList.toggle('vp',view==='plan');
 document.body.classList.toggle('vpd',view==='plan'&&cmode==='d');
 document.body.classList.toggle('vpw',view==='plan'&&cmode==='w');
 document.body.classList.toggle('vt',view==='today');
 document.body.classList.toggle('vtm',view==='today'&&tmode==='matrix');
 document.body.classList.toggle('vpo',view==='pomo');
 document.body.classList.toggle('vq',view==='quarter');
 document.body.classList.toggle('vh',view==='habit');
 document.body.classList.toggle('has-sel',!!sel);
 document.body.classList.toggle('vs',view==='stats');
 if(view==='habit'&&hb){vEl.appendChild(hb);window.HabitApp?.onShow?.()}
 const tw2=$('.tl-wrap'),ls2=$('.plan-left-scroll,.nv-lscroll'),sbn2=$('#sb-nav'),ml2=$('.m-lists'),ygs2=$('.yg-scroll');
 if(tw2&&!(patchedPlan&&_tlS!==null)){
  if(_tlS!==null)tw2.scrollTop=_tlS;
  else{
   const n=new Date(),m=n.getHours()*60+n.getMinutes();
   let minS=Infinity;
   if(view==='plan'){
    if(cmode==='w'){
     const d0=toD(day),mon=new Date(d0);mon.setDate(d0.getDate()-((d0.getDay()+6)%7));
     const sun=new Date(mon);sun.setDate(mon.getDate()+6);const k0=ds(mon),k1=ds(sun);
     S.blocks.forEach(b=>{if(b.day>=k0&&b.day<=k1&&isVisibleBlock(b)&&b.s<minS)minS=b.s});
     for(let i=0;i<7;i++){const dd=new Date(mon);dd.setDate(mon.getDate()+i);const dS=dd.getTime(),dE=dS+864e5;
      EXT.forEach(x=>{if(!x||x.ad)return;const em=x.e>x.s?x.e:x.s;if(em<=dS||x.s>=dE)return;const mm=Math.max(0,Math.floor((Math.max(x.s,dS)-dS)/6e4));if(mm<minS)minS=mm})}
    }else{
     S.blocks.forEach(b=>{if(b.day===day&&isVisibleBlock(b)&&b.s<minS)minS=b.s});
     const dS=toD(day).getTime(),dE=dS+864e5;
     EXT.forEach(x=>{if(!x||x.ad)return;const em=x.e>x.s?x.e:x.s;if(em<=dS||x.s>=dE)return;const mm=Math.max(0,Math.floor((Math.max(x.s,dS)-dS)/6e4));if(mm<minS)minS=mm});
    }
   }
   const wakeStart=typeof wkCfg==='function'?wkCfg().startMin:360;
   let target=Math.max(Math.max(0,wakeStart-20),m-180);
   if(minS<Infinity)target=Math.min(target,Math.max(0,minS-36));
   else if(view==='plan')target=Math.max(0,wakeStart-20);
   tw2.scrollTop=target;
  }
  if(tw2.classList.contains('wkc-scroll')&&twl!==null)tw2.scrollLeft=twl;
 }
 if(ls2&&lsc!==null&&!(patchedPlan&&ls2===ls))ls2.scrollTop=lsc;
 if(sbn2&&sbc!==null)sbn2.scrollTop=sbc;
 if(ml2&&mlc!==null)ml2.scrollLeft=mlc;
 if(ygs2){if(ygsl!==null)ygs2.scrollLeft=ygsl;else ygs2.scrollLeft=ygs2.scrollWidth}
 renderPomo();
 /* Việc đang mở mà không có trong màn hình hiện tại → chuyển sang "Nhiệm vụ" để bong bóng hiện ra */
 if(sel&&!$('.dbub')){if(task(sel)&&!_fb&&!(view==='today'&&flt==='all')){_fb=1;view='today';flt='all';tmode='list';selPane='l';render();_fb=0;return}sel=null;selPos=null;selFocus=false}
 if(sel&&selPos)positionDbub();
 if(qDraft&&$('#q')){$('#q').value=qDraft;qaSyncUi()}
 if(saDraft&&$('#sa'))$('#sa').value=saDraft;
 if(pmSaDraft&&$('#pm-sa'))$('#pm-sa').value=pmSaDraft;
 if(q12Draft&&$('#q12-add-inp'))$('#q12-add-inp').value=q12Draft;
 mqDrafts.forEach(d=>{const w=$(`.mq-add[data-qa="${d.q}"]`),inp=w?.querySelector('.mq-inp');if(w){w.classList.add('open');if(inp&&d.v)inp.value=d.v}});
 $$('.sk-inp').forEach(el=>{el.style.height='auto';el.style.height=el.scrollHeight+'px'});
 if(fk){const el=$(fk);if(el){if(fVal&&el.value!==fVal)el.value=fVal;el.focus({preventScroll:true});try{el.setSelectionRange(ss,se)}catch(e){}}}
 if(sel&&selFocus){selFocus=false;const ti=$('.dbub .dt');if(ti){ti.focus({preventScroll:true});try{const n=ti.value.length;ti.setSelectionRange(n,n)}catch(e){}}}
 if($('#qa-box'))qaSyncUi();
}
