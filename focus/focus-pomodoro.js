'use strict';
/* focus-pomodoro.js — Pomodoro tích hợp phía dưới Lịch + toàn màn hình tối giản kiểu TickTick.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
/* Mặc định cài đặt Pomodoro (người dùng đổi trong hộp thoại bấm vào đồng hồ) */
const PD={minrec:5,recp:true,ab:false,af:false,afloat:false,liveAlert:true,liveAlertSec:true,syncTimer:true,snd:true,sndFocus:true,sndBreak:true,vib:true,tkf:false,tkb:false,vol:60},pc=k=>S.cfg[k]??(typeof SOUND_CFG_DEF!=='undefined'?SOUND_CFG_DEF[k]:undefined)??PD[k];
if(S.cfg.tk!==undefined&&S.cfg.tkf===undefined){S.cfg.tkf=S.cfg.tk>=1;S.cfg.tkb=S.cfg.tk===2}   /* chuyển cài đặt tích tắc cũ (0/1/2) sang 2 công tắc */
const defBrk=f=>f>=45?10:Math.max(1,Math.min(60,Math.round(f/5)));
function getPresets(){
 let raw=S.cfg.qp;
 if(!Array.isArray(raw)||!raw.length){
  const qf=Array.isArray(S.cfg.qf)&&S.cfg.qf.length?S.cfg.qf:[25,45,60];
  raw=qf.map(f=>({f:+f||25,b:S.cfg.b&&+f===S.cfg.f?+S.cfg.b:defBrk(+f||25)}));
  S.cfg.qp=raw;
 }
 const map=new Map();
 raw.forEach(x=>{
  const f=Math.max(1,Math.min(180,Math.round(+x.f||0)));
  const b=Math.max(1,Math.min(60,Math.round(+x.b||defBrk(f))));
  if(f>=1)map.set(f,{f,b});
 });
 return [...map.values()].sort((a,b)=>a.f-b.f);
}
const bshort=()=>{const p=getPresets().find(x=>x.f===S.cfg.f);return Math.max(1,Math.min(60,+(S.cfg.b??(p?p.b:defBrk(S.cfg.f)))))};
const isLong=()=>false,brk=()=>bshort();
const pBaseTotal=()=>(P.mode==='f'?S.cfg.f:brk())*60;
const pTotal=()=>(P.tot>0?P.tot:pBaseTotal());
const left=()=>P.run?Math.max(0,Math.round((P.end-Date.now())/1000)):P.left;
const isDirty=()=>P.run||left()<pTotal()||!!P.st;
let wl=null,_deferLogT=0,_deferLogSid='';
const cancelDeferredFocusLog=()=>{if(_deferLogT){clearTimeout(_deferLogT);_deferLogT=0}_deferLogSid=''};
const lock=()=>{try{navigator.wakeLock?.request('screen').then(l=>wl=l).catch(()=>{})}catch(e){}},unlock=()=>{try{wl?.release();wl=null}catch(e){}};
function pStart(opts={}){pendClose();const wasRun=P.run;if(!P.run){if(!P.tot||P.tot<=0)P.tot=pBaseTotal();lastT=-1;P.end=Date.now()+P.left*1000;P.run=true;P.st=P.st||Date.now();if(!P.sid)P.sid=uid()+'-'+Date.now().toString(36);const tCur=task(P.tid);P.taskTitle=tCur?lbl(tCur):(P.taskTitle||'');if(!opts?.keepOwner)P.remoteOwner='';lock();try{FocusSound?.unlock?.();if(typeof Notification!=='undefined'&&Notification.permission==='default')Notification.requestPermission()}catch(e){}}pSave(opts?.syncExtra||{reason:'start'});renderPomo();pSched();if(!wasRun){if(!opts?.quiet)FocusSound?.play?.('pomoStart');FocusSound?.syncAmbient?.();if(window.FocusDesktop?.isDesktop&&pc('afloat')&&typeof pipOpen==='function')pipOpen()}}
function pPause(){const wasRun=P.run;P.left=left();P.run=false;P.remoteOwner='';unlock();pUnsched();pSave('pause');renderPomo();if(wasRun){FocusSound?.play?.('pomoPause');FocusSound?.syncAmbient?.()}}
/* Quy tắc ghi nhận: phiên ngắn hơn "minrec" phút bị bỏ; phiên chạy trọn thời gian (force) luôn được ghi */
function logS(m,force,sid='',ov=null){if(m<1)return false;const mr=pc('minrec');
 if(!force&&m<mr){toast('Phiên chỉ '+m+' phút, dưới '+mr+' phút nên không được ghi nhận','info',4200);return false}
 if(sid&&S.log.some(l=>l.sid===sid))return false;
 const tid=ov&&'tid' in ov?ov.tid:P.tid,t=task(tid),ts=ov&&Number.isFinite(ov.ts)?ov.ts:(P.st||Date.now()-m*6e4),nm=ov&&typeof ov.n==='string'?ov.n:(t?t.t:(P.taskTitle||''));
 S.log.push({id:uid(),ts,e:Date.now(),m,tid,n:nm,...(sid?{sid}:{})});save();return true}
/* Kết thúc sớm / bỏ giữa chừng */
function logEarly(m,sid=''){if(m<1)return;if(!pc('recp'))return toast('Phiên kết thúc sớm không được ghi nhận (đã tắt trong cài đặt)','info',4200);logS(m,false,sid)}
/* Trạng thái nút phát của một việc: đang chạy → hiện Tạm dừng, dừng giữa chừng → Tiếp tục */
function playState(id){const same=P.tid===id&&P.mode==='f',run=same&&P.run,part=same&&!P.run&&isDirty();
 return {run,on:run||part,label:run?'Tạm dừng':part?'Tiếp tục':'Tập trung',title:run?'Tạm dừng':part?'Tiếp tục phiên đang dừng':'Bắt đầu tập trung việc này'}}
/* Đổi số phút: hỏi trước nếu đồng hồ đang chạy dở */
async function pSetMin(v,bVal){const cur=P.mode==='f'?S.cfg.f:bshort(),sameModeVal=v===cur&&(bVal===undefined||bVal===bshort());if(sameModeVal)return true;
 if(isDirty()&&!await uiConfirm('Đổi thời gian?','Đồng hồ đang chạy dở sẽ được đặt lại theo thời gian mới.','Đổi'))return false;
 if(P.mode==='f'){S.cfg.f=v;if(bVal!==undefined)S.cfg.b=bVal;else{const mp=getPresets().find(x=>x.f===v);if(mp)S.cfg.b=mp.b}}
 else S.cfg.b=v;
 P.tot=pBaseTotal();P.left=P.tot;P.remoteOwner='';if(P.run){P.end=Date.now()+P.left*1000;P.st=Date.now();P.sid=uid()+'-'+Date.now().toString(36);pSched()}else{P.st=0;P.sid=''}save();pSave('preset');renderPomo();return true}
/* Chọn khung giờ có sẵn (tập trung + nghỉ riêng) */
async function pPickPreset(f,b){
 f=Math.max(1,Math.min(180,Math.round(+f||25)));b=Math.max(1,Math.min(60,Math.round(+b||defBrk(f))));
 if(S.cfg.f===f&&bshort()===b&&!isDirty()){
  if(P.mode!=='f'){P.mode='f';P.tot=f*60;P.left=P.tot;P.sid='';P.remoteOwner='';pSave('preset');renderPomo()}
  return true;
 }
 if(isDirty()&&!await uiConfirm('Đổi khung giờ?','Đồng hồ đang chạy dở sẽ được đặt lại theo khung giờ mới.','Đổi'))return false;
 P.run=false;unlock();pUnsched();P.mode='f';P.lng=false;S.cfg.f=f;S.cfg.b=b;P.tot=f*60;P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';
 save(1);pSave('preset');renderPomo();return true;
}
/* Tăng / giảm nhanh thời gian (±5 phút mặc định), kể cả khi đang trong phiên */
async function pAdj(deltaMin){
 const dm=Math.round(+deltaMin||0);if(!dm)return;
 if(!isDirty()){
  const mx=P.mode==='f'?180:60,cur=P.mode==='f'?S.cfg.f:bshort();
  if(dm<0&&cur<=Math.abs(dm))return toast(`Không thể trừ thêm ${Math.abs(dm)} phút (thời gian phải lớn hơn ${Math.abs(dm)} phút)`,'info',2400);
  const nxt=Math.max(1,Math.min(mx,cur+dm));
  if(nxt===cur)return toast('Tối đa '+mx+' phút','info',2000);
  if(P.mode==='f'){S.cfg.f=nxt;const mp=getPresets().find(x=>x.f===nxt);if(mp)S.cfg.b=mp.b}
  else S.cfg.b=nxt;
  P.tot=pBaseTotal();P.left=P.tot;P.remoteOwner='';save(1);pSave('adj');renderPomo();return;
 }
 const curL=left(),needSec=Math.abs(dm)*60;
 if(dm<0&&curL<=needSec){
  if(P.mode==='b'){
   const was=P.run;if(was)pPause();
   if(await uiConfirm('Không thể trừ thêm 5 phút','Giờ nghỉ còn lại ≤ 5 phút nên không thể trừ thêm. Bạn có muốn dừng giờ nghỉ và quay lại tập trung luôn không?','Dừng nghỉ'))pSkip();
   else if(was)pStart();
   return;
  }
  await pStopAsk({title:'Không thể trừ thêm 5 phút',prefix:'Thời gian còn lại ≤ 5 phút nên không thể trừ thêm. '});
  return;
 }
 const maxS=(P.mode==='f'?180:60)*60,newL=Math.max(1,Math.min(maxS,curL+dm*60)),diff=newL-curL;
 if(diff===0)return toast('Đã đạt giới hạn tối đa','info',2000);
 P.tot=Math.max(newL,pTotal()+diff);P.remoteOwner='';
 if(P.run){P.end=Date.now()+newL*1000;pSched()}else P.left=newL;
 pSave('adj');renderPomo();
 toast((dm>0?'+':'')+dm+' phút','info',1400);
}
function pReset(){const wasDirty=isDirty();cancelDeferredFocusLog();P.run=false;P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';unlock();pUnsched();pSave('reset');renderPomo();FocusSound?.stopRingtone?.(true);if(wasDirty)FocusSound?.play?.('pomoReset');FocusSound?.syncAmbient?.()}
/* Bấm Kết thúc (hoặc bấm − khi còn ≤ 5 phút): luôn hỏi trước, cho chọn lưu hay bỏ phiên */
async function pStopAsk(opts={}){
 if(P.mode==='b'){pStop();return}
 const was=P.run;if(was)pPause();
 const m=Math.round((pTotal()-left())/60),mr=pc('minrec'),ok=m>=1&&m>=mr&&pc('recp'),pre=opts.prefix||'';
 const why=pre+(m<1?'Chưa đủ 1 phút nên sẽ không được lưu.':m<mr?'Mới được '+m+' phút (tối thiểu '+mr+' phút) nên sẽ không được lưu.':!pc('recp')?'Cài đặt hiện tắt lưu phiên dừng sớm.':'Đã tập trung '+m+' phút.')+(pre?' Bạn có muốn dừng phiên luôn không?':'');
 const r=await uiDialog({icon:ok?'help':'alert',kind:ok?'':'dg',title:opts.title||(ok?'Kết thúc phiên?':'Dừng phiên?'),msg:why,ok:ok?'Lưu phiên':'Dừng & bỏ',cancel:'Tiếp tục',extra:ok?'Không lưu':''});
 if(r?.__x){pReset();toast('Đã bỏ phiên, không lưu','info')}
 else if(r){ok?pStop():pReset()}
 else if(was)pStart()}
function pStop(){const curSid=P.sid||'';cancelDeferredFocusLog();if(P.mode==='f')logEarly(Math.round((pTotal()-left())/60),curSid);P.run=false;P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';unlock();pUnsched();pSave('stop');renderPomo();FocusSound?.stopRingtone?.(true);FocusSound?.play?.('pomoReset');FocusSound?.syncAmbient?.()}
function pEnd(auto=true,opts={}){const wasF=P.mode==='f',curSid=P.sid||'';
 const durMin=Math.max(1,Math.round(pTotal()/60)),earlyMin=Math.round((pTotal()-left())/60);
 const logTid=P.tid,tObj=task(logTid),logNm=tObj?tObj.t:(P.taskTitle||''),logTs=P.st||(Date.now()-durMin*6e4);
 const wasRemoteOwned=!!(P.remoteOwner&&typeof CID!=='undefined'&&P.remoteOwner!==CID);
 if(curSid&&typeof timerSyncMeta!=='undefined'&&timerSyncMeta){timerSyncMeta.lastDoneSid=curSid;if(typeof saveTimerSyncMeta==='function')saveTimerSyncMeta()}
 if(auto&&wasF){
  if(!opts?.fromRemoteExpired&&wasRemoteOwned&&typeof user!=='undefined'&&user&&typeof syncReady!=='undefined'&&syncReady&&pc('syncTimer')!==false){
   cancelDeferredFocusLog();
   _deferLogSid=curSid;
   _deferLogT=setTimeout(()=>{_deferLogT=0;_deferLogSid='';if(curSid&&S.log.some(l=>l.sid===curSid))return;logS(durMin,true,curSid,{ts:logTs,tid:logTid,n:logNm});if(view==='stats'||view==='today')render()},2200);
  }else{
   logS(durMin,true,curSid,{ts:logTs,tid:logTid,n:logNm});
  }
 }else if(!auto&&wasF){logEarly(earlyMin,curSid)}
 if(auto)ding(wasF?'f':'b');
 P.lng=false;P.mode=wasF?'b':'f';P.tot=pBaseTotal();P.left=P.tot;P.run=false;P.st=0;P.sid='';P.remoteOwner='';unlock();
 const syncExtra={reason:'end',doneSid:curSid,doneMode:wasF?'f':'b'};
 if(auto&&((wasF&&pc('ab'))||(!wasF&&pc('af'))))pStart({quiet:true,syncExtra});else{pSave(syncExtra);renderPomo();FocusSound?.syncAmbient?.()}
 if(auto)pNotify(wasF);
 if(view==='stats'||view==='today')render()}
/* Bỏ qua giờ nghỉ: quay lại tập trung, không tự chạy */
function pSkip(){cancelDeferredFocusLog();P.run=false;unlock();pUnsched();P.mode='f';P.lng=false;P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';pSave('skip');renderPomo();FocusSound?.stopRingtone?.(true);FocusSound?.play?.('pomoReset');FocusSound?.syncAmbient?.()}
/* Âm báo chuyển chế độ & tích tắc: ủy quyền cho FocusSound */
const CH_BRK='f',CH_FOC='b';
function chime(mode){FocusSound?.playRingtone?.(mode==='b'||mode===CH_FOC?'b':'f',{force:true,ignoreMute:true})}
function ding(mode=P.mode){
 if(pc('vib'))try{navigator.vibrate?.([250,120,250,120,350])}catch(e){}
 FocusSound?.playRingtone?.(mode==='b'?'b':'f');
}

/* Tích tắc: lúc tập trung giòn và rõ; lúc nghỉ trầm, mềm để dễ chịu hơn */
let lastT=-1;
const tickOn=()=>{if(!P.run)return false;if(P.mode==='f')return !!pc('tkf');if(!pc('tkb'))return false;if(typeof FocusSound!=='undefined'&&typeof FocusSound.resolveAmbientMode==='function'&&FocusSound.resolveAmbientMode(FocusSound.getConfig(),true,'b')!=='off')return false;return true};
function tick(soft=P.mode==='b',preview=false){FocusSound?.play?.(soft?'tickBreak':'tickFocus',preview?{force:true,ignoreMute:true}:{})}

const ptDd=(cls,up)=>dd({key:'ptask',val:P.tid||'',cls,up,dis:P.run,ph:P.taskTitle&&!task(P.tid)?esc(P.taskTitle):'Chọn việc tập trung',opts:[['','Chọn việc tập trung'],...S.tasks.filter(x=>!x.done||x.id===P.tid).sort((a,b)=>(a.done===b.done?cmp(a,b):a.done?1:-1)).map(x=>[x.id,taskDdLabelHtml(x),taskDayMetaHtml(x)])]});

/* Chọn việc cho đồng hồ: gọi khi bấm vào một nhiệm vụ. Đang chạy thì giữ nguyên việc hiện tại để không ghi nhầm phiên. */
function pSetTask(id){if(P.tid===id)return true;if(isDirty())return false;
 P.tid=id;const tObj=task(id);P.taskTitle=tObj?lbl(tObj):'';P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';pSave('task');return true}

const qchips=(compact=false)=>{
 const ps=getPresets();if(!ps.length)return '';
 const curF=S.cfg.f,curB=bshort();
 return `<div class="pm-q ${compact?'compact':''}" role="group" aria-label="Chọn nhanh thời gian">${ps.map(p=>`<button type="button" data-a="qpreset" data-id="${p.f}:${p.b}" class="${p.f===curF&&p.b===curB&&P.mode==='f'?'on':''}" title="Tập trung ${p.f} phút · Nghỉ ${p.b} phút"><b>${p.f}p</b><span>${compact?`${p.b}p`:`nghỉ ${p.b}p`}</span></button>`).join('')}</div>`;
};
const pmAuxBtns=()=>{
 const needNotif=typeof Notification!=='undefined'&&Notification.permission==='default';
 const needAuth=typeof user!=='undefined'&&!user;
 if(!needNotif&&!needAuth)return '';
 return `<div class="pm-aux">${needNotif?`<button type="button" class="pm-aux-b" data-a="pnotif">${ic('bell')}<span>Bật thông báo hết giờ</span></button>`:''}${needAuth?`<button type="button" class="pm-aux-b" data-a="sync">${ic('cloud')}<span>Đăng nhập để đồng bộ đồng hồ</span></button>`:''}</div>`;
};
const pmFull=(inline=false)=>{const dirty=isDirty(),pOk=typeof pipOK==='function'&&pipOK(),pOn=typeof pipIsOn==='function'&&pipIsOn();return `<div class="pm-full ${inline?'inline':''} ${P.mode==='b'?'brk':''}">
  ${inline?'':`<button class="pm-x" data-a="pmx" aria-label="Thu nhỏ">${ic('x')}</button>${pOk?`<button class="pm-pip ${pOn?'on':''}" data-a="pip" title="Đồng hồ nổi">${ic('pip')}</button>`:''}`}
  <div class="pm-top">
    <span class="pm-label">${P.mode==='f'?'TẬP TRUNG':'NGHỈ NGƠI'}</span>
    <div class="pm-task-row">
      ${ptDd('pm-dd',false)}
      ${qchips(false)}
    </div>
  </div>
  <div class="pm-stage">
    <button type="button" class="pm-step" data-a="padj" data-id="-5" title="Bớt 5 phút" aria-label="Bớt 5 phút">−</button>
    <div class="ring ring-edit" data-a="pcustom" title="Bấm vào đồng hồ để chỉnh thời gian">
      <svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/></svg>
      <span class="pmt"></span>
    </div>
    <button type="button" class="pm-step" data-a="padj" data-id="5" title="Thêm 5 phút" aria-label="Thêm 5 phút">+</button>
  </div>
  <div class="ctl">
    <button class="pri pm-btn" data-a="pp">${P.run?'Tạm dừng':dirty?'Tiếp tục':'Bắt đầu'}</button>
    ${!P.run&&dirty?`<button class="pm-btn-ghost" data-a="pstop">Kết thúc</button>`:''}
    ${P.mode==='b'?`<button class="pm-btn-ghost" data-a="pskip">Bỏ qua</button>`:''}
  </div>
  ${pmAuxBtns()}
  ${inline?`<button type="button" class="pm-cfg-b" data-a="pcustom">${ic('settings')}<span>Tùy chỉnh khung giờ, nghỉ & âm thanh</span></button>`:''}
</div>`};

const pmBar=()=>{const dirty=isDirty(),pOk=typeof pipOK==='function'&&pipOK(),pOn=typeof pipIsOn==='function'&&pipIsOn();return `<div class="pp-row">
  <div class="pp-main">
   <button type="button" class="ring mini" data-a="pp" title="${P.run?'Tạm dừng':'Bắt đầu'}"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/></svg><span class="pp-ic">${P.run?ic('pause'):ic('play')}</span></button>
   <div class="pp-clock">
    <button type="button" class="pp-step" data-a="padj" data-id="-5" title="Bớt 5 phút" aria-label="Bớt 5 phút">−</button>
    <button type="button" class="pp-time" data-a="pcustom" title="Bấm để tùy chỉnh thời gian"><span class="pmt"></span><span class="pp-mode ${P.mode==='b'?'brk':''}">${P.mode==='f'?'Tập trung':'Nghỉ'}</span></button>
    <button type="button" class="pp-step" data-a="padj" data-id="5" title="Thêm 5 phút" aria-label="Thêm 5 phút">+</button>
   </div>
  </div>
  <div class="pp-mid">
   ${ptDd('pp-dd',true)}
   ${qchips(true)}
  </div>
  <div class="pp-ctrl">
   <button class="pri pp-go" data-a="pp">${P.run?ic('pause'):ic('play')}<span>${P.run?'Tạm dừng':dirty?'Tiếp tục':'Bắt đầu'}</span></button>
   ${dirty?`<button class="pp-ib" data-a="pstop" title="Kết thúc & lưu phiên">${ic('stop')}</button>`:''}
   ${pOk?`<button class="pp-ib ${pOn?'on':''}" data-a="pip" title="Đồng hồ nổi">${ic('pip')}</button>`:''}
   ${P.mode==='b'?`<button class="pp-ib" data-a="pskip" title="Bỏ qua giờ nghỉ">${ic('skip')}</button>`:''}
   <button class="pp-ib" data-a="pmo" title="Phóng to đồng hồ">${ic('maximize')}</button>
  </div>
 </div>`};

function renderPomo(){const t=task(P.tid),tNm=t?lbl(t):(P.taskTitle||''),isB=P.mode==='b',pm=$('#pomo');if(pm){pm.classList.toggle('idle',!isDirty());pm.classList.toggle('brk',isB);
 pm.innerHTML=`<div class="pm-mini" data-a="pmtap"><span class="pmt"></span><span class="nm">${isB?('Nghỉ'+(tNm?' · '+esc(tNm):'')):(tNm?esc(tNm):'Chưa chọn việc')}</span><button class="pp" data-a="pp" aria-label="Bắt đầu/Tạm dừng">${P.run?ic('pause'):ic('play')}</button></div>`+pmFull();}
 const bar=$('#plan-pomo');if(bar){bar.classList.toggle('running',P.run);bar.classList.toggle('brk',P.mode==='b');bar.innerHTML=pmBar()}
 const pmv=$('#v .pm-view');if(pmv)pmv.innerHTML=pmFull(true);
 $$('[data-a="play"]').forEach(b=>{const s=playState(b.dataset.id),pk=b.classList.contains('pk-play');b.classList.toggle('on',s.on);b.title=s.title;b.innerHTML=ic(s.run?'pause':'play')+(pk?'':`<span>${s.label}</span>`)});
 const pOn=typeof pipIsOn==='function'&&pipIsOn();
 $$('[data-a="pip"]').forEach(b=>b.classList.toggle('on',!!pOn));
 if(typeof syncSoundButtons==='function')syncSoundButtons();
 pipRender();tickPomo(true)}
let _pomoTickSig='';
function tickPomo(force=false){pipTick();const l=left(),T=pTotal(),sig=`${l}|${T}|${P.run?1:0}`;if(!force&&sig===_pomoTickSig)return;_pomoTickSig=sig;const s=pad(Math.floor(l/60))+':'+pad(l%60);$$('.pmt').forEach(x=>{if(x.textContent!==s)x.textContent=s});
 $$('.ring > svg .fg').forEach(f=>f.style.strokeDashoffset=339.3*(1-l/T));const ttl=P.run?`${s} · Focus`:'Focus';if(document.title!==ttl)document.title=ttl}
setInterval(()=>{if(P.run){const l=left();if(l<=0)pEnd();else{tickPomo();if(l!==lastT&&tickOn()){lastT=l;tick()}}}},500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&P.run){if(left()<=0)pEnd();else{lock();tickPomo(true)}}});
{const _unlock=()=>{try{if(typeof FocusSound!=='undefined'&&!FocusSound.getConfig().muted)FocusSound.unlock?.()}catch(_){}};document.addEventListener('pointerdown',_unlock,{passive:true});document.addEventListener('keydown',_unlock,{passive:true})}
