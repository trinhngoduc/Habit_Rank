'use strict';
/* focus-pomodoro.js — Pomodoro (đồng hồ, chuông, ghi phiên học).
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
/* ---------- Pomodoro (tính theo mốc thời gian nên không lệch khi tab chạy nền) ---------- */
const brk=()=>S.cfg.f>=45?10:5,pTotal=()=>(P.mode==='f'?S.cfg.f:brk())*60,left=()=>P.run?Math.max(0,Math.round((P.end-Date.now())/1000)):P.left;
let wl=null,ac=null;
const lock=()=>{try{navigator.wakeLock?.request('screen').then(l=>wl=l).catch(()=>{})}catch(e){}},unlock=()=>{try{wl?.release();wl=null}catch(e){}};
function pStart(){if(!P.run){P.end=Date.now()+P.left*1000;P.run=true;P.st=P.st||Date.now();lock();try{ac=ac||new AudioContext();if(Notification.permission==='default')Notification.requestPermission()}catch(e){}}pSave();renderPomo()}
function pPause(){P.left=left();P.run=false;unlock();pSave();renderPomo()}
function logS(m){if(m<1)return;const t=task(P.tid);S.log.push({ts:P.st||Date.now()-m*6e4,m,tid:P.tid,n:t?t.t:''});save()}
function pStop(){if(P.mode==='f')logS(Math.round((pTotal()-left())/60));P.run=false;P.left=pTotal();P.st=0;unlock();pSave();renderPomo()}
function pEnd(auto=true){if(auto&&P.mode==='f')logS(S.cfg.f);else if(!auto&&P.mode==='f')logS(Math.round((pTotal()-left())/60));
 if(auto)ding();P.mode=P.mode==='f'?'b':'f';P.left=pTotal();P.run=false;P.st=0;unlock();pSave();if(view==='stats'||view==='today')render();else renderPomo()}
function ding(){const msg=P.mode==='f'?'Hết giờ tập trung! Nghỉ một chút nhé.':'Hết giờ nghỉ, quay lại làm việc!';
 try{navigator.vibrate?.([200,100,200,100,200]);const o=ac||new AudioContext();[0,.25,.5].forEach(t=>{const s=o.createOscillator(),g=o.createGain();s.connect(g);g.connect(o.destination);s.frequency.value=880;g.gain.value=.2;s.start(o.currentTime+t);s.stop(o.currentTime+t+.15)})}catch(e){}
 try{if(Notification.permission==='granted')navigator.serviceWorker?.getRegistration().then(r=>r?r.showNotification('Pomodoro',{body:msg,tag:'pomo'}):new Notification('Pomodoro',{body:msg}))}catch(e){}}
const pmFull=()=>`<div class="pm-full"><button class="pm-x" data-a="pmx" aria-label="Thu nhỏ">✕</button><div class="pm-mode">${P.mode==='f'?'TẬP TRUNG':'NGHỈ'}</div>
 <div class="ring"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/></svg><span class="pmt"></span></div>
 <select class="pmTask"><option value="">— Chọn việc —</option>${S.tasks.filter(x=>!x.done||x.id===P.tid).map(x=>`<option value="${x.id}" ${x.id===P.tid?'selected':''}>${esc(x.t)}</option>`).join('')}</select>
 <div class="ctl"><button class="pri" data-a="pp">${P.run?'Tạm dừng':'Bắt đầu'}</button><button data-a="pstop">Dừng</button><button data-a="pskip">Bỏ qua</button></div>
 <div class="dur">${[15,25,45,60].map(m=>`<button class="${S.cfg.f===m?'on':''}" data-a="dur" data-id="${m}">${m}p</button>`).join('')}</div></div>`;
function renderPomo(){const t=task(P.tid);$('#pomo').classList.toggle('idle',!P.run&&P.left>=pTotal());
 $('#pomo').innerHTML=`<div class="pm-mini" data-a="pmo"><span class="pmt"></span><span class="nm">${t?esc(t.t):'Chưa chọn việc'}</span><button class="pp" data-a="pp" aria-label="Bắt đầu/Tạm dừng">${P.run?'⏸':'▶'}</button></div>`+pmFull();
 if(view==='focus')$('#v').innerHTML=V.focus();tickPomo()}
function tickPomo(){const l=left(),T=pTotal(),s=pad(Math.floor(l/60))+':'+pad(l%60);$$('.pmt').forEach(x=>x.textContent=s);
 $$('.ring .fg').forEach(f=>f.style.strokeDashoffset=339.3*(1-l/T));document.title=P.run?`${s} · Focus`:'Focus'}
setInterval(()=>{if(P.run){if(left()<=0)pEnd();else tickPomo()}},500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&P.run){lock();tickPomo()}});

