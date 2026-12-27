'use strict';
/* focus-float.js — Thông báo hết phiên, đồng bộ Android Live Alerts, và đồng hồ nổi trên Focus Desktop.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */

/* ---------- Thông báo hết phiên ---------- */
const pnText=wasF=>wasF
 ?{t:'Hết giờ tập trung!',b:(task(P.tid)?'Làm tốt lắm với “'+lbl(task(P.tid))+'”. ':'Làm tốt lắm. ')+'Nghỉ '+brk()+' phút nhé.',go:'Bắt đầu nghỉ '+brk()+' phút'}
 :{t:'Hết giờ nghỉ!',b:'Quay lại tập trung '+S.cfg.f+' phút nhé.',go:'Bắt đầu tập trung'};
const pnActs=()=>[{action:'next',title:P.mode==='b'?'Bắt đầu nghỉ':'Bắt đầu tập trung'},...(P.mode==='b'?[{action:'skip',title:'Bỏ qua nghỉ'}]:[])];

function pendClose(){const e=$('#pend');if(e){try{e.hidePopover?.()}catch(_){}e.remove()}
 navigator.serviceWorker?.getRegistration().then(r=>r&&r.getNotifications({tag:'pomo-end'}).then(a=>a.forEach(n=>n.close()))).catch(()=>{})}
/* Hết giờ tập trung / hết nghỉ: chỉ báo qua chuông + toast nhỏ ở góc dưới + thông báo hệ thống */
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
navigator.serviceWorker?.addEventListener('message',e=>{const d=e.data||{};if(d.type==='pomo')pomoCmd(d.act);else if(d.type==='openView'&&d.view&&typeof A?.go==='function')A.go(d.view)});
function pomoCmd(act){if(P.run&&left()<=0)pEnd(true);pendClose();if(act==='next'&&!P.run)pStart();else if(act==='skip'&&P.mode==='b')pSkip();render()}

/* ---------- Focus Desktop widget & Android Live Alerts sync ---------- */
let DW=false,_lastDesktopSig='',_lastAndroidSig='';
const isDesktop=()=>!!window.FocusDesktop?.isDesktop;
const isAndroid=()=>!!window.FocusAndroid?.isAndroid;
const isMobileWeb=()=>!isDesktop()&&!isAndroid()&&(window.innerWidth<900||matchMedia('(pointer: coarse)').matches);
const pipOK=()=>isDesktop();
const pipIsOn=()=>isDesktop()&&DW;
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
let _lastAndroidRun=null,_lastAndroidBrk=null,_lastAndroidLeft=null,_lastAndroidTotal=null,_lastAndroidSyncMs=0,_lastAndroidDirty=null,_lastAndroidTitle=null,_lastAndroidLive=null,_lastAndroidLiveSec=null;
function androidSync(force=false){
 if(!isAndroid())return;
 const lft=left(),tot=typeof pTotal==='function'?Math.max(lft,Number(pTotal())||0):lft,run=!!P.run,brk=P.mode==='b',now=Date.now();
 const dirty=typeof isDirty==='function'?!!isDirty():run;
 const curT=typeof task==='function'?task(P.tid):null;
 const title=curT?(typeof lbl==='function'?lbl(curT):curT.t):(P.taskTitle||'');
 const liveOn=typeof pc==='function'?pc('liveAlert')!==false:(S?.cfg?.liveAlert!==false);
 const liveSec=typeof pc==='function'?pc('liveAlertSec')!==false:(S?.cfg?.liveAlertSec!==false);
 const stateChanged=run!==_lastAndroidRun||brk!==_lastAndroidBrk||tot!==_lastAndroidTotal||dirty!==_lastAndroidDirty||title!==_lastAndroidTitle||liveOn!==_lastAndroidLive||liveSec!==_lastAndroidLiveSec;
 const pausedChanged=!run&&lft!==_lastAndroidLeft;
 let drifted=false;
 if(run&&_lastAndroidLeft!==null){
  const est=Math.max(0,_lastAndroidLeft-Math.floor((now-_lastAndroidSyncMs)/1000));
  if(Math.abs(est-lft)>=2||(now-_lastAndroidSyncMs)>=30000)drifted=true;
 }
 if(!force&&!stateChanged&&!pausedChanged&&!drifted&&_lastAndroidLeft!==null)return;
 if(liveSec!==_lastAndroidLiveSec||force)window.FocusAndroid.setLiveAlertShowSeconds?.(liveSec);
 _lastAndroidRun=run;_lastAndroidBrk=brk;_lastAndroidLeft=lft;_lastAndroidTotal=tot;_lastAndroidSyncMs=now;_lastAndroidDirty=dirty;_lastAndroidTitle=title;_lastAndroidLive=liveOn;_lastAndroidLiveSec=liveSec;
 _lastAndroidSig=`${lft}|${tot}|${run?1:0}|${brk?1:0}`;
 if(typeof window.FocusAndroid.updateLiveTimer==='function'){
  window.FocusAndroid.updateLiveTimer(lft,tot,run,brk,dirty,title,liveOn);
 }else if(typeof window.FocusAndroid.updateTimerState==='function'){
  window.FocusAndroid.updateTimerState(lft,run,brk,dirty,title,liveOn);
 }else{
  window.FocusAndroid.updateTimer?.(lft,run,brk);
 }
}
let _wasMobView=isMobileWeb();
window.addEventListener('resize',()=>{
 const nowMob=isMobileWeb();
 if(nowMob!==_wasMobView){_wasMobView=nowMob;if(typeof render==='function')render('bg')}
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
 window.FocusDesktop.onCommand?.(cmd=>{if(cmd==='openHabit'&&typeof A?.go==='function')A.go('habit');else handleWidgetCommand(cmd)});
 setTimeout(()=>desktopSync(true),0);
}
if(isAndroid()){
 window.__focusAndroidCommand=cmd=>{
  if(cmd==='openPomo'&&typeof A?.go==='function')A.go('pomo');
  else if(cmd==='openHabit'&&typeof A?.go==='function')A.go('habit');
  else if(cmd==='togglePomo'){if(P.run)pPause();else pStart()}
  else if(cmd==='skipBreak'&&P.mode==='b')pSkip();
 };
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
 return false;
}
async function pipToggle(){
 if(isDesktop()){
  if(DW){await window.FocusDesktop.closeWidget?.();DW=false;renderPomo()}
  else await pipOpen();
  return;
 }
}
function pipRender(){desktopSync(true);androidSync(true)}
function pipTick(){desktopSync();androidSync()}
A.pip=()=>pipToggle();
