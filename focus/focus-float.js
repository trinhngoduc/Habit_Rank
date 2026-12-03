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
let PW=null,DW=false,_lastDesktopSig='';
const isDesktop=()=>!!window.FocusDesktop?.isDesktop;
function desktopStatePayload(){
 const d0=new Date();d0.setHours(0,0,0,0);const a=+d0,b=a+864e5;
 const logs=(S.log||[]).filter(l=>l.ts>=a&&l.ts<b);
 const t=task(P.tid);
 return {
  mode:P.mode,
  run:!!P.run,
  left:left(),
  total:pTotal(),
  task:t?lbl(t):'',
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
if(isDesktop()){
 window.FocusDesktop.onCommand?.(cmd=>{
  if(cmd==='toggle'){if(P.run)pPause();else pStart()}
  else if(cmd==='skip'){if(P.mode==='b')pSkip()}
  else if(cmd==='widgetOpened'){DW=true;renderPomo();desktopSync(true)}
  else if(cmd==='widgetClosed'){DW=false;renderPomo()}
  else if(cmd==='openMain'){renderPomo();desktopSync(true)}
 });
 setTimeout(()=>desktopSync(true),0);
}
const pipOK=()=>isDesktop()||'documentPictureInPicture' in window;
const PIPCSS=`*{box-sizing:border-box;margin:0}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#fff;color:#151a26;--c:#4466f2;--bg:#f2f4fa;height:100vh;overflow:hidden}
@media(prefers-color-scheme:dark){body{background:#151a26;color:#eef1f8;--bg:#212838}}
body.brk{--c:#10b981}.pw{height:100%;display:grid;grid-template-rows:auto 1fr auto auto;gap:8px;padding:12px 14px}
.pw-top{display:flex;align-items:center;gap:8px;min-width:0}.pw-mode{flex:none;font-size:10px;font-weight:800;letter-spacing:.12em;color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent);padding:3px 8px;border-radius:99px}
.pw-task{font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.85}
.pw-time{display:grid;place-items:center;font-size:46px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.pw-bar{height:5px;border-radius:99px;background:var(--bg);overflow:hidden}.pw-bar i{display:block;height:100%;width:0;background:var(--c);border-radius:99px;transition:width .4s linear}
.pw-btns{display:flex;gap:8px}.pw-btns button{flex:1;border:0;border-radius:11px;padding:9px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;background:var(--bg);color:inherit}
.pw-btns .pri{background:var(--c);color:#fff}.pw-btns button:hover{filter:brightness(1.06)}`;
async function pipToggle(){
 if(isDesktop()){
  if(DW){await window.FocusDesktop.closeWidget?.();DW=false}
  else{desktopSync(true);await window.FocusDesktop.openWidget?.();DW=true}
  renderPomo();return;
 }
 if(PW){PW.close();return}
 if(!pipOK())return toast('Cửa sổ nổi cần Chrome hoặc Edge 116 trở lên trên máy tính','warn',5000);
 try{PW=await documentPictureInPicture.requestWindow({width:300,height:176});
  const st=PW.document.createElement('style');st.textContent=PIPCSS;PW.document.head.appendChild(st);PW.document.title='Focus';
  PW.addEventListener('pagehide',()=>{PW=null;renderPomo()});
  PW.document.body.addEventListener('click',e=>{const b=e.target.closest('[data-pw]');if(!b)return;
   if(b.dataset.pw==='pp'){if(P.run)pPause();else{if(P.mode==='f'&&!P.tid&&!task(P.tid)){}pStart()}}else if(b.dataset.pw==='sk')pSkip()});
  pipRender();renderPomo()}catch(e){PW=null;toast('Không mở được cửa sổ nổi','err')}}
function pipRender(){desktopSync(true);if(!PW)return;const t=task(P.tid),dirty=P.run||left()<pTotal(),br=P.mode==='b';
 PW.document.body.className=br?'brk':'';
 PW.document.body.innerHTML=`<div class="pw"><div class="pw-top"><span class="pw-mode">${P.mode==='f'?'TẬP TRUNG':isLong()?'NGHỈ DÀI':'NGHỈ NGƠI'}</span><span class="pw-task">${t?esc(lbl(t)):'Chưa chọn việc'}</span></div>
  <div class="pw-time" id="pwt"></div><div class="pw-bar"><i id="pwb"></i></div>
  <div class="pw-btns"><button data-pw="pp" class="pri">${P.run?'Tạm dừng':dirty?'Tiếp tục':br?'Bắt đầu nghỉ':'Bắt đầu'}</button>${br?'<button data-pw="sk">Bỏ qua</button>':''}</div></div>`;pipTick()}
function pipTick(){desktopSync();if(!PW)return;const l=left(),a=PW.document.getElementById('pwt'),b=PW.document.getElementById('pwb');
 if(a)a.textContent=pad(Math.floor(l/60))+':'+pad(l%60);if(b)b.style.width=(100*(1-l/pTotal())).toFixed(1)+'%'}
A.pip=()=>pipToggle();
