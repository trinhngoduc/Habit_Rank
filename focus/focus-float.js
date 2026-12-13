'use strict';
/* focus-float.js — Thông báo hết phiên (bảng đè lên màn hình + thông báo hệ thống không tự tắt),
   hẹn thông báo đúng giờ kết thúc, và cửa sổ đồng hồ nổi (Document Picture-in-Picture, Chrome/Edge 116+ trên máy tính).
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */

/* ---------- Thông báo hết phiên ---------- */
const pnText=wasF=>wasF
 ?{t:'Hết giờ tập trung!',b:(task(P.tid)?'Làm tốt lắm với “'+lbl(task(P.tid))+'”. ':'Làm tốt lắm. ')+'Nghỉ '+brk()+' phút nhé.',go:'Bắt đầu nghỉ '+brk()+' phút'}
 :{t:'Hết giờ nghỉ!',b:'Quay lại tập trung '+S.cfg.f+' phút nhé.',go:'Bắt đầu tập trung'};
const pnActs=()=>[{action:'next',title:P.mode==='b'?'Bắt đầu nghỉ':'Bắt đầu tập trung'},...(P.mode==='b'?[{action:'skip',title:'Bỏ qua nghỉ'}]:[])];

function pendClose(){const e=$('#pend');if(e){try{e.hidePopover?.()}catch(_){}e.remove()}
 navigator.serviceWorker?.getRegistration().then(r=>r&&r.getNotifications({tag:'pomo-end'}).then(a=>a.forEach(n=>n.close()))).catch(()=>{})}
/* Hết giờ tập trung / hết nghỉ: bỏ bảng che toàn màn hình, chỉ báo qua chuông + toast nhỏ ở góc dưới */
async function pNotify(wasF){const x=pnText(wasF),started=P.run;pendClose();
 toast(`${x.t} ${x.b}${started?' Đã tự động chuyển phiên.':''}`,wasF?'ok':'info',5500);
 if(typeof Notification!=='undefined'&&Notification.permission==='granted'&&(document.hidden||isMobileWeb())){
  const o={body:x.b,tag:'pomo-end',renotify:true,requireInteraction:true,vibrate:[250,120,250,120,350],icon:'/focus/focus-icon-192.png',badge:'/focus/focus-icon-192.png',data:{next:P.mode,url:'./?view=pomo'}};
  if(!started)o.actions=pnActs();
  try{const r=await navigator.serviceWorker?.getRegistration();r?await r.showNotification(x.t,o):new Notification(x.t,{body:x.b,tag:'pomo-end'})}catch(e){}}}
A.pendx=()=>pendClose();
A.pendgo=()=>{pendClose();if(!P.run)pStart();render()};
A.pendskip=()=>{pendClose();pSkip();render()};

/* Hẹn thông báo đúng giờ kết thúc (Chrome có Notification Triggers); nơi khác dùng bảng + thông báo lúc trang còn chạy */
async function pUnsched(){try{const r=await navigator.serviceWorker?.getRegistration();if(!r)return;(await r.getNotifications({tag:'pomo-end',includeTriggered:true})).forEach(n=>n.close())}catch(e){}}
async function pSched(){try{if(!P.run||typeof TRIG!=='function'||!TRIG()||typeof Notification==='undefined'||Notification.permission!=='granted')return;const r=await navigator.serviceWorker?.getRegistration();if(!r)return;await pUnsched();
 const wasF=P.mode==='f',nx=wasF?{t:'Hết giờ tập trung!',b:'Nghỉ một chút nhé.',a:[{action:'next',title:'Bắt đầu nghỉ'},{action:'skip',title:'Bỏ qua nghỉ'}]}:{t:'Hết giờ nghỉ!',b:'Quay lại tập trung nhé.',a:[{action:'next',title:'Bắt đầu tập trung'}]};
 await r.showNotification(nx.t,{body:nx.b,tag:'pomo-end',requireInteraction:true,vibrate:[250,120,250,120,350],icon:'/focus/focus-icon-192.png',badge:'/focus/focus-icon-192.png',actions:nx.a,data:{next:wasF?'b':'f',url:'./?view=pomo'},showTrigger:new TimestampTrigger(P.end)})}catch(e){}}
/* Bấm nút trên thông báo hệ thống */
navigator.serviceWorker?.addEventListener('message',e=>{const d=e.data||{};if(d.type!=='pomo')return;pomoCmd(d.act)});
function pomoCmd(act){if(P.run&&left()<=0)pEnd(true);pendClose();if(act==='next'&&!P.run)pStart();else if(act==='skip'&&P.mode==='b')pSkip();render()}

/* ---------- Đồng hồ nổi (Focus Desktop · Android APK · Mobile Web tối giản chỉ hiện thời gian) ---------- */
let DW=false,AW=false,MF=false,_lastDesktopSig='',_lastAndroidSig='';
const isDesktop=()=>!!window.FocusDesktop?.isDesktop;
const isAndroid=()=>!!window.FocusAndroid?.isAndroid;
const isMobileWeb=()=>!isDesktop()&&!isAndroid()&&(window.innerWidth<900||matchMedia('(pointer: coarse)').matches);
const pipOK=()=>isDesktop()||isAndroid()||isMobileWeb();
const pipIsOn=()=>isDesktop()?DW:isAndroid()?AW:MF;
const MF_POS_KEY='focus_mob_float_pos';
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
  dirty:!!isDirty(),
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
  isLong:false
 };
}
function desktopSync(force=false){
 if(!isDesktop())return;
 const payload=desktopStatePayload(),sig=JSON.stringify(payload);
 if(!force&&sig===_lastDesktopSig)return;
 _lastDesktopSig=sig;
 window.FocusDesktop.sendTimerState?.(payload);
}
let _lastAndroidRun=null,_lastAndroidBrk=null,_lastAndroidLeft=null,_lastAndroidSyncMs=0,_lastAndroidDirty=null,_lastAndroidTitle=null,_lastAndroidLive=null;
function androidSync(force=false){
 if(!isAndroid())return;
 const lft=left(),run=!!P.run,brk=P.mode==='b',now=Date.now();
 const dirty=typeof isDirty==='function'?!!isDirty():run;
 const curT=typeof task==='function'?task(P.tid):null;
 const title=curT?(typeof lbl==='function'?lbl(curT):curT.t):(P.taskTitle||'');
 const liveOn=typeof pc==='function'?pc('liveAlert')!==false:(S?.cfg?.liveAlert!==false);
 const stateChanged=run!==_lastAndroidRun||brk!==_lastAndroidBrk||dirty!==_lastAndroidDirty||title!==_lastAndroidTitle||liveOn!==_lastAndroidLive;
 const pausedChanged=!run&&lft!==_lastAndroidLeft;
 let drifted=false;
 if(run&&_lastAndroidLeft!==null){
  const est=Math.max(0,_lastAndroidLeft-Math.floor((now-_lastAndroidSyncMs)/1000));
  if(Math.abs(est-lft)>=2||(now-_lastAndroidSyncMs)>=30000)drifted=true;
 }
 if(!force&&!stateChanged&&!pausedChanged&&!drifted&&_lastAndroidLeft!==null)return;
 _lastAndroidRun=run;_lastAndroidBrk=brk;_lastAndroidLeft=lft;_lastAndroidSyncMs=now;_lastAndroidDirty=dirty;_lastAndroidTitle=title;_lastAndroidLive=liveOn;
 _lastAndroidSig=`${lft}|${run?1:0}|${brk?1:0}`;
 if(typeof window.FocusAndroid.updateTimerState==='function'){
  window.FocusAndroid.updateTimerState(lft,run,brk,dirty,title,liveOn);
 }else{
  window.FocusAndroid.updateTimer?.(lft,run,brk);
 }
}
function mobFloatPosClamp(x,y,w,h,vw,vh){
 const maxX=Math.max(8,(vw||390)-(w||74)-8),maxY=Math.max(8,(vh||844)-(h||28)-8);
 return {x:Math.max(8,Math.min(maxX,Math.round(x))),y:Math.max(8,Math.min(maxY,Math.round(y)))};
}
function mobFloatSetPos(el,p){
 el._mfPos=p;
 el.style.transform=`translate3d(${p.x}px,${p.y}px,0)`;
}
function mobFloatEnsureEl(){
 let el=$('#mob-float');
 if(el)return el;
 el=document.createElement('div');
 el.id='mob-float';
 el.className='mob-float';
 el.hidden=true;
 el.setAttribute('role','status');
 el.setAttribute('aria-label','Đồng hồ nổi');
 el.innerHTML='<i class="mf-dot" aria-hidden="true"></i><span class="mf-t">25:00</span>';
 document.body.appendChild(el);
 let drag=null,rafId=0,pendingPos=null;
 const schedFrame=typeof requestAnimationFrame==='function'?requestAnimationFrame:fn=>(fn(),0);
 const cancelFrame=typeof cancelAnimationFrame==='function'?cancelAnimationFrame:()=>{};
 const flushPos=()=>{
  rafId=0;
  if(pendingPos){mobFloatSetPos(el,pendingPos);pendingPos=null}
 };
 el.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.pointerType==='mouse')return;
  const r=el.getBoundingClientRect();
  const ox=el._mfPos?el._mfPos.x:r.left,oy=el._mfPos?el._mfPos.y:r.top;
  drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,ox,oy,w:r.width||el.offsetWidth||74,h:r.height||el.offsetHeight||28,vw:window.innerWidth||390,vh:window.innerHeight||844,moved:false};
  el.classList.add('drag');
  try{el.setPointerCapture(e.pointerId)}catch(_){}
 });
 el.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
  if(!drag.moved&&Math.hypot(dx,dy)>5)drag.moved=true;
  if(drag.moved){
   pendingPos=mobFloatPosClamp(drag.ox+dx,drag.oy+dy,drag.w,drag.h,drag.vw,drag.vh);
   if(!rafId)rafId=schedFrame(flushPos);
  }
 });
 const endDrag=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const moved=drag.moved;drag=null;
  if(rafId){cancelFrame(rafId);flushPos()}
  el.classList.remove('drag');
  try{el.releasePointerCapture(e.pointerId)}catch(_){}
  if(moved){
   const cur=el._mfPos||{x:12,y:56};
   const p=mobFloatPosClamp(cur.x,cur.y,el.offsetWidth||74,el.offsetHeight||28,window.innerWidth,window.innerHeight);
   mobFloatSetPos(el,p);
   try{localStorage.setItem(MF_POS_KEY,JSON.stringify(p))}catch(_){}
  }else if(typeof view!=='undefined'&&view!=='pomo'&&!$('#pomo')?.classList.contains('open')){
   A.go?.('pomo');
  }
 };
 el.addEventListener('pointerup',endDrag);
 el.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.id){drag=null;pendingPos=null;if(rafId){cancelFrame(rafId);rafId=0}el.classList.remove('drag')}});
 return el;
}
function mobFloatPlace(el){
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(MF_POS_KEY)||'null')}catch(_){}
 const vw=window.innerWidth||390,vh=window.innerHeight||844,w=el.offsetWidth||74,h=el.offsetHeight||28;
 const defX=vw-w-12,defY=56;
 const p=mobFloatPosClamp(Number.isFinite(saved?.x)?saved.x:defX,Number.isFinite(saved?.y)?saved.y:defY,w,h,vw,vh);
 mobFloatSetPos(el,p);
}
let _lastMobSig='';
function mobFloatSync(){
 const active=!!(MF||AW);
 if(document.body?.classList?.contains('has-mob-float')!==active)document.body?.classList?.toggle('has-mob-float',active);
 if(isDesktop()||isAndroid()){const old=$('#mob-float');if(old)old.hidden=true;return}
 const el=$('#mob-float');
 if(!MF){if(el)el.hidden=true;_lastMobSig='';return}
 const node=mobFloatEnsureEl();
 const wasHidden=node.hidden;
 node.hidden=false;
 if(wasHidden)mobFloatPlace(node);
 const l=left(),s=pad(Math.floor(l/60))+':'+pad(l%60),sig=`${s}|${P.run?1:0}|${P.mode}`;
 if(!wasHidden&&sig===_lastMobSig)return;
 _lastMobSig=sig;
 const tm=node.querySelector('.mf-t');
 if(tm&&tm.textContent!==s)tm.textContent=s;
 node.classList.toggle('run',!!P.run);
 node.classList.toggle('brk',P.mode==='b');
}
let _wasMobFloat=isMobileWeb();
window.addEventListener('resize',()=>{
 const el=$('#mob-float');
 if(el&&!el.hidden)mobFloatPlace(el);
 const nowMob=isMobileWeb();
 if(nowMob!==_wasMobFloat){_wasMobFloat=nowMob;if(typeof render==='function')render('bg')}
});
function handleWidgetCommand(cmd){
 if(cmd==='toggle'){if(P.run)pPause();else pStart();return}
 if(cmd==='skip'){if(P.mode==='b')pSkip();return}
 if(cmd==='widgetOpened'){DW=true;renderPomo();desktopSync(true);return}
 if(cmd==='widgetClosed'){DW=false;renderPomo();return}
 if(cmd==='openMain'){renderPomo();desktopSync(true);return}
 if(!cmd||typeof cmd!=='object')return;
 if(cmd.type==='toggleSubtask'){
  const t=task(cmd.tid||P.tid),sub=t?.sub?.[Number(cmd.idx)];
  if(sub){sub.d=!sub.d;sortSubtasks(t);save();render()}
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
  const dirty=isDirty();
  if(dirty&&!cmd.force)return;
  if(dirty){
   if(P.mode==='b')pSkip();
   else{if(P.run)pPause();pStop()}
  }
  P.tid=tid;
  if(P.mode==='b'){P.mode='f';P.lng=false;P.tot=pBaseTotal();P.left=P.tot}
  pSave();renderPomo();desktopSync(true);
 }
}
if(isDesktop()){
 window.FocusDesktop.onCommand?.(handleWidgetCommand);
 setTimeout(()=>desktopSync(true),0);
}
if(isAndroid()){
 window.__focusAndroidOverlayState=isOpen=>{AW=!!isOpen;renderPomo()};
 window.__focusAndroidCommand=cmd=>{
  if(cmd==='openPomo'&&typeof A?.go==='function')A.go('pomo');
  else if(cmd==='togglePomo'){if(P.run)pPause();else pStart()}
  else if(cmd==='skipBreak'&&P.mode==='b')pSkip();
 };
 try{AW=!!window.FocusAndroid.isFloatingTimerOpen?.()}catch(_){}
 setTimeout(()=>androidSync(true),0);
}
async function pipOpen(){
 if(isDesktop()){
  if(DW)return false;
  desktopSync(true);DW=true;
  try{
   const ok=await window.FocusDesktop.openWidget?.();
   if(ok===false){DW=false;return false}
  }catch(_){DW=false;return false}
  renderPomo();return true;
 }
 if(isAndroid()){
  androidSync(true);
  try{
   const ok=!!window.FocusAndroid.openFloatingTimer?.();
   AW=ok;renderPomo();
   return ok;
  }catch(_){AW=false;return false}
 }
 if(isMobileWeb()){
  if(MF)return false;
  MF=true;mobFloatSync();renderPomo();return true;
 }
 return false;
}
async function pipToggle(){
 if(isDesktop()){
  if(DW){await window.FocusDesktop.closeWidget?.();DW=false;renderPomo()}
  else await pipOpen();
  return;
 }
 if(isAndroid()){
  if(AW){window.FocusAndroid.closeFloatingTimer?.();AW=false;renderPomo()}
  else await pipOpen();
  return;
 }
 if(isMobileWeb()){
  MF=!MF;mobFloatSync();renderPomo();
 }
}
function pipRender(){desktopSync(true);androidSync(true);mobFloatSync()}
function pipTick(){desktopSync();androidSync();mobFloatSync()}
A.pip=()=>pipToggle();
