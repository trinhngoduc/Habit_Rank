'use strict';
/* focus-float.js — Thông báo hết phiên (bảng đè lên màn hình + thông báo hệ thống không tự tắt),
   hẹn thông báo đúng giờ kết thúc, và cửa sổ đồng hồ nổi (Document Picture-in-Picture, Chrome/Edge 116+ trên máy tính).
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */

/* ---------- Thông báo hết phiên ---------- */
const pnText=wasF=>wasF
 ?{t:'Hết giờ tập trung!',b:(task(P.tid)?'Làm tốt lắm với “'+lbl(task(P.tid))+'”. ':'Làm tốt lắm. ')+(isLong()?'Nghỉ dài ':'Nghỉ ')+brk()+' phút nhé.',go:'Bắt đầu nghỉ '+brk()+' phút'}
 :{t:'Hết giờ nghỉ!',b:'Quay lại tập trung '+S.cfg.f+' phút nhé.',go:'Bắt đầu tập trung'};
const pnActs=()=>[{action:'next',title:P.mode==='b'?'Bắt đầu nghỉ':'Bắt đầu tập trung'},...(P.mode==='b'?[{action:'skip',title:'Bỏ qua nghỉ'}]:[])];

function pendClose(){const e=$('#pend');if(e){try{e.hidePopover?.()}catch(_){}e.remove()}
 navigator.serviceWorker?.getRegistration().then(r=>r&&r.getNotifications({tag:'pomo-end'}).then(a=>a.forEach(n=>n.close()))).catch(()=>{})}
function pendShow(wasF,started){pendClose();const x=pnText(wasF),brk_=P.mode==='b';
 const e=document.createElement('div');e.id='pend';e.className='pend '+(brk_?'brk':'');e.setAttribute('role','alertdialog');e.setAttribute('aria-live','assertive');
 e.innerHTML=`<button class="pend-x" data-a="pendx" aria-label="Đóng thông báo">${ic('x')}</button>
  <div class="pend-ic">${ic(wasF?'checkCircle':'timer')}</div><h3>${esc(x.t)}</h3>
  <p>${esc(x.b)}${started?'<br>Đã tự động bắt đầu phiên tiếp theo.':''}</p>
  <div class="pend-b">${started?'':`<button class="pri big" data-a="pendgo">${ic('play')}<span>${esc(x.go)}</span></button>${brk_?`<button class="skipb" data-a="pendskip">Bỏ qua nghỉ</button>`:''}`}</div>`;
 e.setAttribute('popover','manual');document.body.appendChild(e);try{e.showPopover()}catch(_){e.classList.add('fb')}}
/* Gọi sau khi đồng hồ tự chuyển chế độ: wasF = vừa hết giờ tập trung */
async function pNotify(wasF){const x=pnText(wasF),started=P.run;pendShow(wasF,started);
 if((document.hidden||!document.hasFocus())&&'Notification' in window&&Notification.permission==='granted'){
  const o={body:x.b,tag:'pomo-end',renotify:true,requireInteraction:true,icon:'focus-icon-192.png',badge:'focus-icon-192.png',data:{next:P.mode}};
  if(!started)o.actions=pnActs();
  try{const r=await navigator.serviceWorker?.getRegistration();r?await r.showNotification(x.t,o):new Notification(x.t,{body:x.b,requireInteraction:true})}catch(e){}}}
A.pendx=()=>pendClose();
A.pendgo=()=>{pendClose();if(!P.run)pStart();render()};
A.pendskip=()=>{pendClose();pSkip();render()};

/* Hẹn thông báo đúng giờ kết thúc (Chrome có Notification Triggers); nơi khác dùng bảng + thông báo lúc trang còn chạy */
async function pUnsched(){try{const r=await navigator.serviceWorker?.getRegistration();if(!r)return;(await r.getNotifications({tag:'pomo-end',includeTriggered:true})).forEach(n=>n.close())}catch(e){}}
async function pSched(){try{if(!P.run||!TRIG()||Notification.permission!=='granted')return;const r=await navigator.serviceWorker?.getRegistration();if(!r)return;await pUnsched();
 const wasF=P.mode==='f',nx=wasF?{t:'Hết giờ tập trung!',b:'Nghỉ một chút nhé.',a:[{action:'next',title:'Bắt đầu nghỉ'},{action:'skip',title:'Bỏ qua nghỉ'}]}:{t:'Hết giờ nghỉ!',b:'Quay lại tập trung nhé.',a:[{action:'next',title:'Bắt đầu tập trung'}]};
 await r.showNotification(nx.t,{body:nx.b,tag:'pomo-end',requireInteraction:true,icon:'focus-icon-192.png',badge:'focus-icon-192.png',actions:nx.a,showTrigger:new TimestampTrigger(P.end)})}catch(e){}}
/* Bấm nút trên thông báo hệ thống */
navigator.serviceWorker?.addEventListener('message',e=>{const d=e.data||{};if(d.type!=='pomo')return;pomoCmd(d.act)});
function pomoCmd(act){if(P.run&&left()<=0)pEnd(true);pendClose();if(act==='next'&&!P.run)pStart();else if(act==='skip'&&P.mode==='b')pSkip();render()}

/* ---------- Cửa sổ đồng hồ nổi ---------- */
let PW=null,DW=false,_lastDesktopSig='',_pipExpanded=false,_pipTab='sub';
const isDesktop=()=>!!window.FocusDesktop?.isDesktop;
function desktopStatePayload(){
 const d0=new Date();d0.setHours(0,0,0,0);const a=+d0,b=a+864e5;
 const logs=(S.log||[]).filter(l=>l.ts>=a&&l.ts<b);
 const t=task(P.tid);
 const tot=pTotal(),lft=left();
 const qm=(P.mode==='f'?S.cfg.qf:S.cfg.qb)||[];
 return {
  mode:P.mode,
  run:!!P.run,
  left:lft,
  total:tot,
  dirty:!!(P.run||lft<tot),
  focusMin:S.cfg.f,
  breakMin:bshort(),
  quickMins:qm.slice(0,6),
  minrec:pc('minrec'),
  recp:!!pc('recp'),
  tid:t?t.id:'',
  task:t?lbl(t):'',
  taskTitle:t?t.t:'',
  listName:t&&listOf(t).id!=='inbox'?listOf(t).n:'',
  listColor:t&&listOf(t).id!=='inbox'?listOf(t).c:'',
  note:t?.note||'',
  dueText:t?.due?dueTxt(t.due)+(t.tm?' '+t.tm:''):(t?.tm||''),
  est:t?.est||0,
  subtasks:(t?.sub||[]).map((s,idx)=>({idx,t:s.t,d:!!s.d})),
  tasks:S.tasks.filter(x=>!x.done||x.id===P.tid).map(x=>({
   id:x.id,
   label:lbl(x),
   color:listOf(x).id!=='inbox'?listOf(x).c:'',
   subDone:(x.sub||[]).filter(s=>s.d).length,
   subTotal:(x.sub||[]).length
  })),
  todayMin:Math.round(logs.reduce((x,l)=>x+(Number(l.m)||0),0)),
  todayCount:logs.length,
  isLong:isLong()
 };
}
function desktopSync(force=false){
 if(!isDesktop())return;
 const payload=desktopStatePayload(),sig=JSON.stringify(payload);
 if(!force&&sig===_lastDesktopSig)return;
 _lastDesktopSig=sig;
 window.FocusDesktop.sendTimerState?.(payload);
}
function handleWidgetCommand(cmd){
 if(cmd==='toggle'){if(P.run)pPause();else pStart();return}
 if(cmd==='skip'){if(P.mode==='b')pSkip();return}
 if(cmd==='widgetOpened'){DW=true;renderPomo();desktopSync(true);return}
 if(cmd==='widgetClosed'){DW=false;renderPomo();return}
 if(cmd==='openMain'){renderPomo();desktopSync(true);return}
 if(!cmd||typeof cmd!=='object')return;
 if(cmd.type==='stopSession'){
  if(P.mode==='b')pStop();
  else if(cmd.save)pStop();
  else pReset();
  desktopSync(true);return;
 }
 if(cmd.type==='switchTask'){
  const tid=cmd.tid||null;
  if(tid===(P.tid||null))return;
  const dirty=P.run||left()<pTotal();
  if(dirty&&!cmd.force)return;
  if(dirty){
   if(P.mode==='b')pSkip();
   else{if(P.run)pPause();if(cmd.savePrev)pStop();else pReset()}
  }
  P.tid=tid;
  if(P.mode==='b'){P.mode='f';P.lng=false;P.left=pTotal()}
  pSave();renderPomo();desktopSync(true);return;
 }
 if(cmd.type==='toggleSubtask'){
  const t=task(cmd.tid||P.tid),sub=t?.sub?.[Number(cmd.idx)];
  if(sub){sub.d=!sub.d;save();render()}
  return;
 }
 if(cmd.type==='addSubtask'){
  const t=task(cmd.tid||P.tid),txt=String(cmd.text||'').trim();
  if(t&&txt){(t.sub=t.sub||[]).push({t:txt,d:false});save();render()}
  return;
 }
 if(cmd.type==='setMinutes'){
  const mMode=cmd.mode==='b'?'b':'f',mx=mMode==='f'?180:60;
  const cur=mMode==='f'?S.cfg.f:bshort();
  const mins=Math.max(1,Math.min(mx,Math.round(Number(cmd.minutes)||cur)));
  const dirty=P.run||left()<pTotal();
  if(P.mode!==mMode){
   if(dirty&&!cmd.force)return;
   if(P.run)pPause();P.mode=mMode;P.lng=false;
  }
  if(mMode==='f')S.cfg.f=mins;else S.cfg.b=mins;
  P.left=pTotal();
  if(P.run)P.end=Date.now()+P.left*1000;else P.st=0;
  save();pSave();renderPomo();if(P.run)pSched();desktopSync(true);return;
 }
 if(cmd.type==='setMode'){
  const mMode=cmd.mode==='b'?'b':'f';
  if(P.mode===mMode)return;
  const dirty=P.run||left()<pTotal();
  if(dirty&&!cmd.force)return;
  if(P.run)pPause();P.mode=mMode;P.lng=false;P.left=pTotal();P.st=0;
  pSave();renderPomo();desktopSync(true);
 }
}
if(isDesktop()){
 window.FocusDesktop.onCommand?.(handleWidgetCommand);
 setTimeout(()=>desktopSync(true),0);
}
const pipOK=()=>isDesktop()||'documentPictureInPicture' in window;
const PIPCSS=`*{box-sizing:border-box;margin:0}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#fff;color:#151a26;--c:#4466f2;--bg:#f2f4fa;--line:rgba(21,26,38,.09);--mut:#64748b;height:100vh;overflow:hidden}
@media(prefers-color-scheme:dark){body{background:#151a26;color:#eef1f8;--bg:#212838;--line:rgba(255,255,255,.1);--mut:#94a3b8}}
body.brk{--c:#10b981}.pw{height:100%;display:flex;flex-direction:column;gap:8px;padding:12px 14px}
.pw-top{display:flex;align-items:center;gap:6px;min-width:0}.pw-mode{flex:none;font-size:10px;font-weight:800;letter-spacing:.08em;color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent);padding:3px 8px;border-radius:99px}
.pw-task{flex:1;min-width:0;text-align:left;border:0;background:transparent;color:inherit;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:3px 6px;border-radius:7px}
.pw-task:hover{background:var(--bg)}.pw-mini-btn{flex:none;border:0;background:var(--bg);color:var(--mut);border-radius:7px;padding:3px 7px;font:inherit;font-size:11px;font-weight:700;cursor:pointer}
.pw-time-row{display:flex;align-items:center;justify-content:center;gap:10px}
.pw-time{font-size:40px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1}
.pw-adj{border:0;background:var(--bg);color:var(--mut);width:28px;height:28px;border-radius:8px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
.pw-adj:hover{color:inherit}
.pw-bar{height:5px;border-radius:99px;background:var(--bg);overflow:hidden;flex:none}.pw-bar i{display:block;height:100%;width:0;background:var(--c);border-radius:99px;transition:width .4s linear}
.pw-btns{display:flex;gap:6px;flex:none}.pw-btns button{flex:1;border:0;border-radius:10px;padding:8px 10px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;background:var(--bg);color:inherit}
.pw-btns .pri{background:var(--c);color:#fff}.pw-btns button:hover{filter:brightness(1.06)}
.pw-ext{flex:1;min-height:0;display:flex;flex-direction:column;gap:6px;border-top:1px solid var(--line);padding-top:8px}
.pw-tabs{display:flex;gap:6px}.pw-tabs button{flex:1;border:0;background:var(--bg);color:var(--mut);border-radius:8px;padding:5px 8px;font:inherit;font-size:11.5px;font-weight:700;cursor:pointer}
.pw-tabs button.on{background:color-mix(in srgb,var(--c) 15%,transparent);color:var(--c)}
.pw-list{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:4px}
.pw-sub{display:flex;align-items:center;gap:7px;padding:5px 6px;border-radius:7px;font-size:12px;cursor:pointer;border:0;background:transparent;color:inherit;text-align:left;width:100%;font-family:inherit}
.pw-sub:hover{background:var(--bg)}.pw-sub.done span{text-decoration:line-through;opacity:.55}
.pw-chk{width:14px;height:14px;border-radius:4px;border:1.5px solid var(--mut);display:grid;place-items:center;flex:none;font-size:10px}
.pw-sub.done .pw-chk{background:var(--c);border-color:var(--c);color:#fff}
.pw-add{display:flex;gap:5px}.pw-add input{flex:1;min-width:0;border:1px solid var(--line);background:transparent;color:inherit;border-radius:8px;padding:5px 8px;font:inherit;font-size:12px;outline:none}
.pw-add button{border:0;background:var(--c);color:#fff;border-radius:8px;padding:5px 10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
.pw-empty{font-size:11.5px;color:var(--mut);padding:6px 2px}`;
async function pipToggle(){
 if(isDesktop()){
  if(DW){await window.FocusDesktop.closeWidget?.();DW=false}
  else{desktopSync(true);await window.FocusDesktop.openWidget?.();DW=true}
  renderPomo();return;
 }
 if(PW){PW.close();return}
 if(!pipOK())return toast('Cửa sổ nổi cần Chrome hoặc Edge 116 trở lên trên máy tính','warn',5000);
 try{_pipExpanded=false;PW=await documentPictureInPicture.requestWindow({width:316,height:192});
  const st=PW.document.createElement('style');st.textContent=PIPCSS;PW.document.head.appendChild(st);PW.document.title='Focus';
  PW.addEventListener('pagehide',()=>{PW=null;renderPomo()});
  PW.document.body.addEventListener('click',e=>{
   const b=e.target.closest('[data-pw]');if(!b)return;
   const act=b.dataset.pw;
   if(act==='pp'){if(P.run)pPause();else pStart()}
   else if(act==='sk')pSkip();
   else if(act==='stop'){handleWidgetCommand({type:'stopSession',save:!!pc('recp')&&Math.round((pTotal()-left())/60)>=pc('minrec')})}
   else if(act==='exp'){_pipExpanded=!_pipExpanded;try{PW.resizeTo(332,_pipExpanded?370:192)}catch(_){}pipRender()}
   else if(act==='tab'){_pipTab=b.dataset.v||'sub';if(!_pipExpanded){_pipExpanded=true;try{PW.resizeTo(332,370)}catch(_){}}pipRender()}
   else if(act==='adj'){const stp=P.mode==='f'?5:1,cur=P.mode==='f'?S.cfg.f:bshort();handleWidgetCommand({type:'setMinutes',mode:P.mode,minutes:cur+Number(b.dataset.v||0)*stp})}
   else if(act==='sub'){handleWidgetCommand({type:'toggleSubtask',tid:P.tid,idx:Number(b.dataset.v)})}
   else if(act==='sw'){handleWidgetCommand({type:'switchTask',tid:b.dataset.v||null,force:true,savePrev:true})}
  });
  PW.document.body.addEventListener('submit',e=>{
   if(e.target.id!=='pwAddForm')return;e.preventDefault();
   const inp=PW.document.getElementById('pwAddInp');if(!inp)return;
   const txt=inp.value.trim();if(!txt)return;
   handleWidgetCommand({type:'addSubtask',tid:P.tid,text:txt});
  });
  pipRender();renderPomo()}catch(e){PW=null;toast('Không mở được cửa sổ nổi','err')}}
function pipRender(){desktopSync(true);if(!PW)return;const t=task(P.tid),dirty=P.run||left()<pTotal(),br=P.mode==='b',subs=t?.sub||[];
 const tasks=S.tasks.filter(x=>!x.done||x.id===P.tid);
 PW.document.body.className=br?'brk':'';
 PW.document.body.innerHTML=`<div class="pw">
  <div class="pw-top"><span class="pw-mode">${P.mode==='f'?'TẬP TRUNG':isLong()?'NGHỈ DÀI':'NGHỈ NGƠI'}</span>
   <button type="button" class="pw-task" data-pw="exp" title="Bấm để xem việc con">${t?esc(lbl(t)):'Chưa chọn việc'}${subs.length?` (${subs.filter(x=>x.d).length}/${subs.length})`:''}</button>
   <button type="button" class="pw-mini-btn" data-pw="exp">${_pipExpanded?'Thu gọn':'Chi tiết'}</button></div>
  <div class="pw-time-row"><button type="button" class="pw-adj" data-pw="adj" data-v="-1">−</button><div class="pw-time" id="pwt"></div><button type="button" class="pw-adj" data-pw="adj" data-v="1">+</button></div>
  <div class="pw-bar"><i id="pwb"></i></div>
  <div class="pw-btns"><button type="button" data-pw="pp" class="pri">${P.run?'Tạm dừng':dirty?'Tiếp tục':br?'Bắt đầu nghỉ':'Bắt đầu'}</button>${dirty?'<button type="button" data-pw="stop">Kết thúc</button>':''}${br?'<button type="button" data-pw="sk">Bỏ qua</button>':''}</div>
  ${_pipExpanded?`<div class="pw-ext">
   <div class="pw-tabs"><button type="button" data-pw="tab" data-v="sub" class="${_pipTab==='sub'?'on':''}">Việc con (${subs.length})</button><button type="button" data-pw="tab" data-v="tasks" class="${_pipTab==='tasks'?'on':''}">Đổi việc</button></div>
   ${_pipTab==='sub'?`<div class="pw-list">${t?(subs.length?subs.map((s,i)=>`<button type="button" class="pw-sub ${s.d?'done':''}" data-pw="sub" data-v="${i}"><span class="pw-chk">${s.d?'✓':''}</span><span>${esc(s.t)}</span></button>`).join(''):'<div class="pw-empty">Chưa có việc con nào.</div>'):'<div class="pw-empty">Chọn một nhiệm vụ để xem hoặc thêm việc con.</div>'}</div>
   ${t?'<form class="pw-add" id="pwAddForm"><input id="pwAddInp" type="text" placeholder="Thêm việc con..." autocomplete="off"><button type="submit">Thêm</button></form>':''}`:
   `<div class="pw-list">${tasks.length?tasks.map(x=>`<button type="button" class="pw-sub ${x.id===P.tid?'done':''}" data-pw="sw" data-v="${esc(x.id)}"><span class="pw-chk">${x.id===P.tid?'●':''}</span><span>${esc(lbl(x))}</span></button>`).join(''):'<div class="pw-empty">Không có việc chưa hoàn thành.</div>'}</div>`}
  </div>`:''}
 </div>`;pipTick()}
function pipTick(){desktopSync();if(!PW)return;const l=left(),a=PW.document.getElementById('pwt'),b=PW.document.getElementById('pwb');
 if(a)a.textContent=pad(Math.floor(l/60))+':'+pad(l%60);if(b)b.style.width=(100*(1-l/pTotal())).toFixed(1)+'%'}
A.pip=()=>pipToggle();
