'use strict';
/* focus-pomodoro.js — Pomodoro tích hợp phía dưới Lịch + toàn màn hình tối giản kiểu TickTick.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
const brk=()=>S.cfg.b||(S.cfg.f>=45?10:5),pTotal=()=>(P.mode==='f'?S.cfg.f:brk())*60,left=()=>P.run?Math.max(0,Math.round((P.end-Date.now())/1000)):P.left;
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
 try{if(Notification.permission==='granted')navigator.serviceWorker?.getRegistration().then(r=>r?r.showNotification('Pomodoro',{body:msg,tag:'pomo',icon:'focus-icon-192.png',badge:'focus-icon-192.png'}):new Notification('Pomodoro',{body:msg}))}catch(e){}}

const ptDd=(cls,up)=>dd({key:'ptask',val:P.tid||'',cls,up,dis:P.run,ph:'Chọn việc tập trung',opts:[['','Chọn việc tập trung'],...S.tasks.filter(x=>!x.done||x.id===P.tid).map(x=>[x.id,esc(x.t)])]});

/* Chọn việc cho đồng hồ: gọi khi bấm vào một nhiệm vụ. Đang chạy thì giữ nguyên việc hiện tại để không ghi nhầm phiên. */
function pSetTask(id){if(P.tid===id)return true;if(P.run)return false;
 if(P.mode==='f'){const m=Math.round((pTotal()-left())/60);if(m>=1)logS(m)}
 P.tid=id;P.left=pTotal();P.st=0;pSave();return true}

const pmFull=()=>{const dirty=P.run||left()<pTotal();return `<div class="pm-full ${P.mode==='b'?'brk':''}">
  <button class="pm-x" data-a="pmx" aria-label="Thu nhỏ">${ic('x')}</button>
  <div class="pm-top">
    <span class="pm-label">${P.mode==='f'?'TẬP TRUNG':'NGHỈ NGƠI'}</span>
    ${ptDd('pm-dd',false)}
  </div>
  <div class="ring ring-edit" data-a="pcustom" title="Bấm vào đồng hồ để chỉnh thời gian">
    <svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/></svg>
    <span class="pmt"></span>
  </div>
  <div class="ctl">
    <button class="pri pm-btn" data-a="pp">${P.run?'Tạm dừng':dirty?'Tiếp tục':'Bắt đầu'}</button>
    ${!P.run&&dirty?`<button class="pm-btn-ghost" data-a="pstop">Kết thúc</button>`:''}
  </div>
</div>`};

const pmBar=()=>{const dirty=P.run||left()<pTotal();return `<div class="pp-main">
  <button type="button" class="ring mini" data-a="pp" title="${P.run?'Tạm dừng':'Bắt đầu'}"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/></svg><span class="pp-ic">${P.run?ic('pause'):ic('play')}</span></button>
  <button type="button" class="pp-time" data-a="pcustom" title="Bấm để tùy chỉnh thời gian"><span class="pmt"></span><span class="pp-mode ${P.mode==='b'?'brk':''}">${P.mode==='f'?'Tập trung':'Nghỉ'}</span></button>
 </div>
 ${ptDd('pp-dd',true)}
 <div class="pp-ctrl">
  <button class="pri pp-go" data-a="pp">${P.run?ic('pause'):ic('play')}<span>${P.run?'Tạm dừng':dirty?'Tiếp tục':'Bắt đầu'}</span></button>
  ${dirty?`<button class="pp-ib" data-a="pstop" title="Kết thúc & lưu phiên">${ic('stop')}</button>`:''}
  <button class="pp-ib" data-a="pmo" title="Phóng to đồng hồ">${ic('maximize')}</button>
 </div>`};

function renderPomo(){const t=task(P.tid);$('#pomo').classList.toggle('idle',!P.run&&P.left>=pTotal());
 $('#pomo').innerHTML=`<div class="pm-mini" data-a="pmo"><span class="pmt"></span><span class="nm">${t?esc(t.t):'Chưa chọn việc'}</span><button class="pp" data-a="pp" aria-label="Bắt đầu/Tạm dừng">${P.run?ic('pause'):ic('play')}</button></div>`+pmFull();
 const bar=$('#plan-pomo');if(bar){bar.classList.toggle('running',P.run);bar.classList.toggle('brk',P.mode==='b');bar.innerHTML=pmBar()}
 $$('.pk-play').forEach(b=>b.classList.toggle('on',P.run&&b.dataset.id===P.tid));
 tickPomo()}
function tickPomo(){const l=left(),T=pTotal(),s=pad(Math.floor(l/60))+':'+pad(l%60);$$('.pmt').forEach(x=>x.textContent=s);
 $$('.ring > svg .fg').forEach(f=>f.style.strokeDashoffset=339.3*(1-l/T));document.title=P.run?`${s} · Focus`:'Focus'}
setInterval(()=>{if(P.run){if(left()<=0)pEnd();else tickPomo()}},500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&P.run){lock();tickPomo()}});
