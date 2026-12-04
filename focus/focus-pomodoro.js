'use strict';
/* focus-pomodoro.js — Pomodoro tích hợp phía dưới Lịch + toàn màn hình tối giản kiểu TickTick.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
/* Mặc định cài đặt Pomodoro (người dùng đổi trong hộp thoại bấm vào đồng hồ) */
const PD={minrec:5,recp:true,ab:false,af:false,snd:true,vib:true,tkf:false,tkb:true,vol:60,lb:0,ln:4},pc=k=>S.cfg[k]??PD[k];
if(S.cfg.tk!==undefined&&S.cfg.tkf===undefined){S.cfg.tkf=S.cfg.tk>=1;S.cfg.tkb=S.cfg.tk===2}   /* chuyển cài đặt tích tắc cũ (0/1/2) sang 2 công tắc */
const bshort=()=>S.cfg.b||(S.cfg.f>=45?10:5),isLong=()=>P.mode==='b'&&!!P.lng&&pc('lb')>0,brk=()=>isLong()?pc('lb'):bshort(),
pTotal=()=>(P.mode==='f'?S.cfg.f:brk())*60,left=()=>P.run?Math.max(0,Math.round((P.end-Date.now())/1000)):P.left;
let wl=null,ac=null;
const lock=()=>{try{navigator.wakeLock?.request('screen').then(l=>wl=l).catch(()=>{})}catch(e){}},unlock=()=>{try{wl?.release();wl=null}catch(e){}};
function pStart(){pendClose();if(!P.run){lastT=-1;P.end=Date.now()+P.left*1000;P.run=true;P.st=P.st||Date.now();lock();try{ac=ac||new AudioContext();if(Notification.permission==='default')Notification.requestPermission()}catch(e){}}pSave();renderPomo();pSched()}
function pPause(){P.left=left();P.run=false;unlock();pUnsched();pSave();renderPomo()}
/* Quy tắc ghi nhận: phiên ngắn hơn "minrec" phút bị bỏ; phiên chạy trọn thời gian (force) luôn được ghi */
function logS(m,force){if(m<1)return false;const mr=pc('minrec');
 if(!force&&m<mr){toast('Phiên chỉ '+m+' phút, dưới '+mr+' phút nên không được ghi nhận','info',4200);return false}
 const t=task(P.tid);S.log.push({id:uid(),ts:P.st||Date.now()-m*6e4,e:Date.now(),m,tid:P.tid,n:t?t.t:''});save();return true}
/* Kết thúc sớm / bỏ giữa chừng */
function logEarly(m){if(m<1)return;if(!pc('recp'))return toast('Phiên kết thúc sớm không được ghi nhận (đã tắt trong cài đặt)','info',4200);logS(m)}
/* Trạng thái nút phát của một việc: đang chạy → hiện Tạm dừng, dừng giữa chừng → Tiếp tục */
function playState(id){const same=P.tid===id&&P.mode==='f',run=same&&P.run,part=same&&!P.run&&left()<pTotal();
 return {run,on:run||part,label:run?'Tạm dừng':part?'Tiếp tục':'Tập trung',title:run?'Tạm dừng':part?'Tiếp tục phiên đang dừng':'Bắt đầu tập trung việc này'}}
/* Đặt lại đồng hồ, không ghi nhận */
/* Đổi số phút: hỏi trước nếu đồng hồ đang chạy dở */
async function pSetMin(v){const cur=P.mode==='f'?S.cfg.f:bshort();if(v===cur)return true;
 if((P.run||left()<pTotal())&&!await uiConfirm('Đổi thời gian?','Đồng hồ đang chạy dở sẽ được đặt lại theo thời gian mới.','Đổi'))return false;
 if(P.mode==='f')S.cfg.f=v;else S.cfg.b=v;P.left=pTotal();if(P.run)P.end=Date.now()+P.left*1000;else P.st=0;save();pSave();renderPomo();if(P.run)pSched();return true}
function pReset(){P.run=false;P.left=pTotal();P.st=0;unlock();pUnsched();pSave();renderPomo()}
/* Bấm Kết thúc: luôn hỏi trước, nói rõ phiên có được ghi nhận hay không */
async function pStopAsk(){
 if(P.mode==='b'){pStop();return}
 const was=P.run;if(was)pPause();
 const m=Math.round((pTotal()-left())/60),mr=pc('minrec'),ok=m>=1&&m>=mr&&pc('recp');
 const why=m<1?'Bạn mới bắt đầu nên chưa có thời gian nào để ghi.':m<mr?'Mới được '+m+' phút, dưới mức tối thiểu '+mr+' phút nên sẽ không được ghi nhận.':!pc('recp')?'Phiên kết thúc sớm đang được cài là không ghi nhận.':'Đã tập trung '+m+' phút, sẽ được ghi vào lịch sử.';
 const r=await uiDialog({icon:ok?'help':'alert',kind:ok?'':'dg',title:ok?'Kết thúc phiên này?':'Dừng phiên này?',msg:why+(ok?'':'\nBạn có chắc muốn dừng không?'),ok:ok?'Kết thúc & lưu':'Dừng, bỏ phiên',cancel:'Tiếp tục tập trung'});
 if(r){ok?pStop():pReset()}else if(was)pStart()}
function pStop(){if(P.mode==='f')logEarly(Math.round((pTotal()-left())/60));P.run=false;P.left=pTotal();P.st=0;unlock();pUnsched();pSave();renderPomo()}
function pEnd(auto=true){const wasF=P.mode==='f';
 if(auto&&wasF)logS(S.cfg.f,true);else if(!auto&&wasF)logEarly(Math.round((pTotal()-left())/60));
 if(auto)ding();
 if(wasF){if(auto){P.n=(P.n||0)+1;P.lng=pc('lb')>0&&P.n%Math.max(2,pc('ln'))===0}}else P.lng=false;
 P.mode=wasF?'b':'f';P.left=pTotal();P.run=false;P.st=0;unlock();
 if(auto&&((wasF&&pc('ab'))||(!wasF&&pc('af'))))pStart();else{pSave();renderPomo()}
 if(auto)pNotify(wasF);
 if(view==='stats'||view==='today')render()}
/* Bỏ qua giờ nghỉ: quay lại tập trung, không tự chạy */
function pSkip(){P.run=false;unlock();pUnsched();P.mode='f';P.lng=false;P.left=pTotal();P.st=0;pSave();renderPomo()}
/* Âm báo chuyển chế độ: chuông ngân nhẹ có vọng, mỗi chiều một giai điệu để nghe là biết ngay
   CH_BRK (hết tập trung → nghỉ): đi xuống, êm · CH_FOC (hết nghỉ → tập trung): đi lên, sáng */
const CH_BRK=[[783.99,0,1.6],[659.25,.26,1.6],[523.25,.52,2.4]],CH_FOC=[[523.25,0,1.2],[659.25,.17,1.2],[783.99,.34,1.2],[1046.5,.54,2]];
function chime(seq){try{const o=ac||(ac=new AudioContext());if(o.state==='suspended')o.resume();
 const out=o.createGain(),dl=o.createDelay(),fb=o.createGain(),wet=o.createGain();out.gain.value=.55*pc('vol')/100;
 dl.delayTime.value=.24;fb.gain.value=.3;wet.gain.value=.32;out.connect(o.destination);out.connect(dl);dl.connect(fb);fb.connect(dl);dl.connect(wet);wet.connect(o.destination);
 seq.forEach(([f,t,d])=>{const t0=o.currentTime+t;[[1,1],[2,.26],[3,.09]].forEach(([m,a])=>{const s=o.createOscillator(),g=o.createGain();s.type='sine';s.frequency.value=f*m;
  g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.5*a,t0+.014);g.gain.exponentialRampToValueAtTime(.0001,t0+d);s.connect(g);g.connect(out);s.start(t0);s.stop(t0+d+.05)})})}catch(e){}}
function ding(){
 if(pc('vib'))try{navigator.vibrate?.([200,100,200,100,200])}catch(e){}
 if(pc('snd'))chime(P.mode==='f'?CH_BRK:CH_FOC);
}

/* Tích tắc: lúc tập trung giòn và rõ; lúc nghỉ trầm, mềm như tiếng gõ gỗ để dễ chịu hơn */
let lastT=-1,tkAlt=0;
const tickOn=()=>P.run&&(P.mode==='f'?pc('tkf'):pc('tkb'));
function tick(soft=P.mode==='b'){try{const o=ac||(ac=new AudioContext());if(o.state==='suspended')o.resume();const t0=o.currentTime,s=o.createOscillator(),g=o.createGain(),v=pc('vol')/100;
 s.type=soft?'sine':'triangle';s.frequency.value=soft?(tkAlt?392:523):(tkAlt?760:1120);tkAlt^=1;s.connect(g);g.connect(o.destination);
 g.gain.setValueAtTime(.0001,t0);g.gain.linearRampToValueAtTime((soft?.4:.45)*v,t0+(soft?.006:.003));g.gain.exponentialRampToValueAtTime(.0001,t0+(soft?.14:.05));s.start(t0);s.stop(t0+(soft?.16:.06))}catch(e){}}

const ptDd=(cls,up)=>dd({key:'ptask',val:P.tid||'',cls,up,dis:P.run,ph:'Chọn việc tập trung',opts:[['','Chọn việc tập trung'],...S.tasks.filter(x=>!x.done||x.id===P.tid).map(x=>[x.id,esc(lbl(x))])]});

/* Chọn việc cho đồng hồ: gọi khi bấm vào một nhiệm vụ. Đang chạy thì giữ nguyên việc hiện tại để không ghi nhầm phiên. */
function pSetTask(id){if(P.tid===id)return true;if(P.run||left()<pTotal())return false;
 if(P.mode==='f')logEarly(Math.round((pTotal()-left())/60));
 P.tid=id;P.left=pTotal();P.st=0;pSave();return true}

const qchips=()=>{const q=(P.mode==='f'?S.cfg.qf:S.cfg.qb)||[],cur=P.mode==='f'?S.cfg.f:bshort();return q.length?`<div class="pm-q">${q.map(m=>`<button data-a="qpick" data-id="${m}" class="${m===cur?'on':''}">${m} phút</button>`).join('')}</div>`:''};
const pmFull=(inline=false)=>{const dirty=P.run||left()<pTotal();return `<div class="pm-full ${inline?'inline':''} ${P.mode==='b'?'brk':''}">
  ${inline?'':`<button class="pm-x" data-a="pmx" aria-label="Thu nhỏ">${ic('x')}</button>${isDesktop()?`<button class="pm-pip ${DW?'on':''}" data-a="pip" title="Cửa sổ đồng hồ nổi">${ic('pip')}</button>`:''}`}
  <div class="pm-top">
    <span class="pm-label">${P.mode==='f'?'TẬP TRUNG':isLong()?'NGHỈ DÀI':'NGHỈ NGƠI'}</span>
    ${ptDd('pm-dd',false)}
  </div>
  <div class="ring ring-edit" data-a="pcustom" title="Bấm vào đồng hồ để chỉnh thời gian">
    <svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/></svg>
    <span class="pmt"></span>
  </div>
  ${!dirty?qchips():''}
  <div class="ctl">
    <button class="pri pm-btn" data-a="pp">${P.run?'Tạm dừng':dirty?'Tiếp tục':'Bắt đầu'}</button>
    ${!P.run&&dirty?`<button class="pm-btn-ghost" data-a="pstop">Kết thúc</button>`:''}
    ${P.mode==='b'?`<button class="pm-btn-ghost" data-a="pskip">Bỏ qua</button>`:''}
  </div>
  ${inline?`<button type="button" class="pm-cfg-b" data-a="pcustom">${ic('settings')}<span>Tùy chỉnh thời gian & âm thanh</span></button>`:''}
</div>`};

const pmBar=()=>{const dirty=P.run||left()<pTotal();return `<div class="pp-main">
  <button type="button" class="ring mini" data-a="pp" title="${P.run?'Tạm dừng':'Bắt đầu'}"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/></svg><span class="pp-ic">${P.run?ic('pause'):ic('play')}</span></button>
  <button type="button" class="pp-time" data-a="pcustom" title="Bấm để tùy chỉnh thời gian"><span class="pmt"></span><span class="pp-mode ${P.mode==='b'?'brk':''}">${P.mode==='f'?'Tập trung':isLong()?'Nghỉ dài':'Nghỉ'}</span></button>
 </div>
 ${ptDd('pp-dd',true)}
 <div class="pp-ctrl">
  <button class="pri pp-go" data-a="pp">${P.run?ic('pause'):ic('play')}<span>${P.run?'Tạm dừng':dirty?'Tiếp tục':'Bắt đầu'}</span></button>
  ${dirty?`<button class="pp-ib" data-a="pstop" title="Kết thúc & lưu phiên">${ic('stop')}</button>`:''}
  ${isDesktop()?`<button class="pp-ib ${DW?'on':''}" data-a="pip" title="Cửa sổ đồng hồ nổi">${ic('pip')}</button>`:''}
  ${P.mode==='b'?`<button class="pp-ib" data-a="pskip" title="Bỏ qua giờ nghỉ">${ic('skip')}</button>`:''}
  <button class="pp-ib" data-a="pmo" title="Phóng to đồng hồ">${ic('maximize')}</button>
 </div>`};

function renderPomo(){const t=task(P.tid);$('#pomo').classList.toggle('idle',!P.run&&P.left>=pTotal());
 $('#pomo').innerHTML=`<div class="pm-mini" data-a="pmtap"><span class="pmt"></span><span class="nm">${t?esc(lbl(t)):'Chưa chọn việc'}</span><button class="pp" data-a="pp" aria-label="Bắt đầu/Tạm dừng">${P.run?ic('pause'):ic('play')}</button></div>`+pmFull();
 const bar=$('#plan-pomo');if(bar){bar.classList.toggle('running',P.run);bar.classList.toggle('brk',P.mode==='b');bar.innerHTML=pmBar()}
 const pmv=$('#v .pm-view');if(pmv)pmv.innerHTML=pmFull(true);
 $$('[data-a="play"]').forEach(b=>{const s=playState(b.dataset.id),pk=b.classList.contains('pk-play');b.classList.toggle('on',s.on);b.title=s.title;b.innerHTML=ic(s.run?'pause':'play')+(pk?'':`<span>${s.label}</span>`)});
 pipRender();tickPomo()}
function tickPomo(){pipTick();const l=left(),T=pTotal(),s=pad(Math.floor(l/60))+':'+pad(l%60);$$('.pmt').forEach(x=>x.textContent=s);
 $$('.ring > svg .fg').forEach(f=>f.style.strokeDashoffset=339.3*(1-l/T));document.title=P.run?`${s} · Focus`:'Focus'}
setInterval(()=>{if(P.run){const l=left();if(l<=0)pEnd();else{tickPomo();if(l!==lastT&&tickOn()){lastT=l;tick()}}}},500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&P.run){lock();tickPomo()}});
