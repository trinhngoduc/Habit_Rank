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

/* ---------- Cửa sổ đồng hồ nổi (chỉ dùng trên Focus Desktop) ---------- */
let DW=false,_lastDesktopSig='';
const isDesktop=()=>!!window.FocusDesktop?.isDesktop;
function desktopStatePayload(){
 const d0=new Date();d0.setHours(0,0,0,0);const a=+d0,b=a+864e5;
 const logs=(S.log||[]).filter(l=>l.ts>=a&&l.ts<b);
 const t=task(P.tid);
 const tot=pTotal(),lft=left();
 return {
  mode:P.mode,
  run:!!P.run,
  left:lft,
  total:tot,
  dirty:!!(P.run||lft<tot),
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
 if(cmd.type==='switchTask'){
  const tid=cmd.tid||null;
  if(tid===(P.tid||null))return;
  const dirty=P.run||left()<pTotal();
  if(dirty&&!cmd.force)return;
  if(dirty){
   if(P.mode==='b')pSkip();
   else{if(P.run)pPause();pStop()}
  }
  P.tid=tid;
  if(P.mode==='b'){P.mode='f';P.lng=false;P.left=pTotal()}
  pSave();renderPomo();desktopSync(true);
 }
}
if(isDesktop()){
 window.FocusDesktop.onCommand?.(handleWidgetCommand);
 setTimeout(()=>desktopSync(true),0);
}
const pipOK=()=>isDesktop();
async function pipToggle(){
 if(!isDesktop())return;
 if(DW){await window.FocusDesktop.closeWidget?.();DW=false}
 else{desktopSync(true);await window.FocusDesktop.openWidget?.();DW=true}
 renderPomo();
}
function pipRender(){desktopSync(true)}
function pipTick(){desktopSync()}
A.pip=()=>pipToggle();
