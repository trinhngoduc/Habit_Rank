'use strict';
/* focus-pomodoro.js — Pomodoro tích hợp phía dưới Lịch + toàn màn hình tối giản kiểu TickTick.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
/* Mặc định cài đặt Pomodoro (người dùng đổi trong hộp thoại bấm vào đồng hồ) */
const PD={minrec:5,recp:true,ab:false,af:false,afloat:false,afloatMode:'both',liveAlert:true,liveAlertSec:true,syncTimer:true,snd:true,sndFocus:true,sndBreak:true,vib:true,tkf:false,tkb:false,vol:60},pc=k=>S.cfg[k]??(typeof SOUND_CFG_DEF!=='undefined'?SOUND_CFG_DEF[k]:undefined)??PD[k];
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
const left=()=>{if(!P.run)return Math.max(0,Number.isFinite(Number(P.left))?Math.round(Number(P.left)):0);if(!Number.isFinite(Number(P.end))||P.end<=0)return 0;const rem=P.end-Date.now();return rem<=0?0:Math.ceil(rem/1000)};
const isDirty=()=>P.run||left()<pTotal()||!!P.st;
let wl=null,_deferLogT=0,_deferLogSid='';
const cancelDeferredFocusLog=()=>{if(_deferLogT){clearTimeout(_deferLogT);_deferLogT=0}_deferLogSid=''};
const lock=()=>{try{navigator.wakeLock?.request('screen').then(l=>wl=l).catch(()=>{})}catch(e){}},unlock=()=>{try{wl?.release();wl=null}catch(e){}};
function pStart(opts={}){pendClose();const wasRun=P.run;if(!P.run){if(!P.tot||P.tot<=0)P.tot=pBaseTotal();if(!Number.isFinite(Number(P.left))||P.left<=0){P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid=''}lastT=-1;P.end=Date.now()+P.left*1000;P.run=true;P.st=P.st||Date.now();if(!P.sid)P.sid=uid()+'-'+Date.now().toString(36);const tCur=task(P.tid);P.taskTitle=tCur?lbl(tCur):(P.taskTitle||'');if(!opts?.keepOwner)P.remoteOwner='';lock();try{FocusSound?.unlock?.()}catch(e){}}pSave(opts?.syncExtra||{reason:'start'});renderPomo();pSched();if(!wasRun){if(!opts?.quiet)FocusSound?.play?.('pomoStart');FocusSound?.syncAmbient?.();if(typeof syncAutoFloat==='function')syncAutoFloat();else if(window.FocusDesktop?.isDesktop&&pc('afloat')&&typeof pipOpen==='function')pipOpen()}}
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
 cancelDeferredFocusLog();FocusSound?.stopRingtone?.(true);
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
 cancelDeferredFocusLog();FocusSound?.stopRingtone?.(true);
 P.run=false;unlock();pUnsched();P.mode='f';P.lng=false;S.cfg.f=f;S.cfg.b=b;P.tot=f*60;P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';
 save(1);pSave('preset');renderPomo();FocusSound?.syncAmbient?.();if(typeof syncAutoFloat==='function')syncAutoFloat({stopped:true});return true;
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
function pReset(){const wasDirty=isDirty();cancelDeferredFocusLog();P.run=false;P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';unlock();pUnsched();pSave('reset');renderPomo();FocusSound?.stopRingtone?.(true);if(wasDirty)FocusSound?.play?.('pomoReset');FocusSound?.syncAmbient?.();if(typeof syncAutoFloat==='function')syncAutoFloat({stopped:true})}
/* Bấm Kết thúc (hoặc bấm − khi còn ≤ 5 phút): luôn hỏi trước, cho chọn lưu hay bỏ phiên */
async function pStopAsk(opts={}){
 if(P.mode==='b'){pStop();return}
 const was=P.run;if(was)pPause();
 const m=Math.round((pTotal()-left())/60),mr=pc('minrec'),ok=m>=1&&m>=mr&&pc('recp'),pre=opts.prefix||'';
 const why=pre+(m<1?'Chưa đủ 1 phút nên sẽ không được lưu.':m<mr?'Mới được '+m+' phút (tối thiểu '+mr+' phút) nên sẽ không được lưu.':!pc('recp')?'Cài đặt hiện tắt lưu phiên dừng sớm.':'Đã tập trung '+m+' phút.')+(pre?' Bạn có muốn dừng phiên luôn không?':'');
 const r=await uiDialog({icon:ok?'help':'alert',kind:ok?'':'dg',title:opts.title||(ok?'Kết thúc phiên?':'Dừng phiên?'),msg:why,ok:ok?'Lưu phiên':'Dừng & bỏ',cancel:'Tiếp tục',extra:ok?'Không lưu':'',extraKind:'dg'});
 if(r?.__x){pReset();toast('Đã bỏ phiên, không lưu','info')}
 else if(r){ok?pStop():pReset()}
 else if(was)pStart()}
function pStop(){const curSid=P.sid||'';cancelDeferredFocusLog();if(P.mode==='f')logEarly(Math.round((pTotal()-left())/60),curSid);P.run=false;P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';unlock();pUnsched();pSave('stop');renderPomo();FocusSound?.stopRingtone?.(true);FocusSound?.play?.('pomoReset');FocusSound?.syncAmbient?.();if(typeof syncAutoFloat==='function')syncAutoFloat({stopped:true});if(view==='stats'||view==='today'||view==='plan')render()}
function pEnd(auto=true,opts={}){const wasF=P.mode==='f',curSid=P.sid||'';
 const durMin=Math.max(1,Math.round(pTotal()/60)),earlyMin=Math.round((pTotal()-left())/60);
 const logTid=P.tid,tObj=task(logTid),logNm=tObj?tObj.t:(P.taskTitle||''),logTs=P.st||(Date.now()-durMin*6e4);
 const wasRemoteOwned=!!(P.remoteOwner&&typeof CID!=='undefined'&&P.remoteOwner!==CID);
 if(curSid&&typeof timerSyncMeta!=='undefined'&&timerSyncMeta){timerSyncMeta.lastDoneSid=curSid;if(typeof saveTimerSyncMeta==='function')saveTimerSyncMeta()}
 if(auto&&wasF){
  if(!opts?.fromRemoteExpired&&wasRemoteOwned&&typeof user!=='undefined'&&user&&typeof syncReady!=='undefined'&&syncReady&&pc('syncTimer')!==false){
   cancelDeferredFocusLog();
   _deferLogSid=curSid;
   _deferLogT=setTimeout(()=>{_deferLogT=0;_deferLogSid='';if(curSid&&S.log.some(l=>l.sid===curSid))return;logS(durMin,true,curSid,{ts:logTs,tid:logTid,n:logNm});if(view==='stats'||view==='today'||view==='plan')render()},2200);
  }else{
   logS(durMin,true,curSid,{ts:logTs,tid:logTid,n:logNm});
  }
 }else if(!auto&&wasF){logEarly(earlyMin,curSid)}
 if(auto)ding(wasF?'f':'b');
 P.lng=false;P.mode=wasF?'b':'f';P.tot=pBaseTotal();P.left=P.tot;P.run=false;P.st=0;P.sid='';P.remoteOwner='';unlock();
 const syncExtra={reason:'end',doneSid:curSid,doneMode:wasF?'f':'b'};
 if(auto&&((wasF&&pc('ab'))||(!wasF&&pc('af'))))pStart({quiet:true,syncExtra});else{pSave(syncExtra);renderPomo();FocusSound?.syncAmbient?.();if(typeof syncAutoFloat==='function')syncAutoFloat({stopped:true})}
 if(auto)pNotify(wasF);
 if(view==='stats'||view==='today'||view==='plan')render()}
/* Bỏ qua giờ nghỉ: quay lại tập trung, không tự chạy */
function pSkip(){cancelDeferredFocusLog();P.run=false;unlock();pUnsched();P.mode='f';P.lng=false;P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';pSave('skip');renderPomo();FocusSound?.stopRingtone?.(true);FocusSound?.play?.('pomoReset');FocusSound?.syncAmbient?.();if(typeof syncAutoFloat==='function')syncAutoFloat({stopped:true})}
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
/* Đổi việc từ dropdown / chọn nhanh Pomodoro: hỗ trợ cả khi đang tạm dừng giữa chừng thay vì im lặng bỏ qua */
async function pSwitchTask(id){
 const nextId=id||null;
 if((P.tid||null)===nextId){renderPomo();return true}
 if(!isDirty()){pSetTask(nextId);renderPomo();if(typeof render==='function')render();return true}
 if(P.run){toast('Hãy tạm dừng đồng hồ trước khi đổi nhiệm vụ','info',2800);return false}
 const nextT=nextId?task(nextId):null,curT=task(P.tid);
 const curNm=curT?curT.t:(P.taskTitle||'Chưa gắn việc');
 const nextNm=nextT?nextT.t:'Không gắn việc';
 const applyReassign=()=>{
  P.tid=nextId;P.taskTitle=nextT?lbl(nextT):'';pSave('task');renderPomo();
  if(typeof render==='function')render();
  toast(nextT?`Đã chuyển phiên sang “${nextT.t}”`:'Đã bỏ gắn việc cho phiên hiện tại','ok',2600);
 };
 if(P.mode==='b'){applyReassign();return true}
 const m=Math.round((pTotal()-left())/60),mr=pc('minrec'),canSave=m>=1&&m>=mr&&pc('recp');
 if(canSave){
  const r=await uiDialog({icon:'help',title:'Đổi việc tập trung?',msg:`Đang tạm dừng phiên “${curNm}” (${m} phút). Bạn muốn lưu phiên cũ rồi bắt đầu lại với “${nextNm}”, hay chuyển thẳng thời gian đang chạy sang “${nextNm}”?`,ok:'Lưu & đổi việc',extra:'Gắn sang việc mới',cancel:'Giữ nguyên'});
  if(!r)return false;
  if(r.__x){applyReassign();return true}
  pStop();
  P.tid=nextId;P.taskTitle=nextT?lbl(nextT):'';pSave('task');renderPomo();
  if(typeof render==='function')render();
  toast(nextT?`Đã lưu phiên cũ & chọn “${nextT.t}”`:'Đã lưu phiên cũ','ok',2600);
  return true;
 }
 const r=await uiDialog({icon:'help',title:'Đổi việc tập trung?',msg:`Đang tạm dừng phiên “${curNm}”. Bạn muốn gắn tiếp thời gian còn lại sang “${nextNm}”, hay đặt lại đồng hồ?`,ok:'Gắn sang việc mới',extra:'Đặt lại & đổi',extraKind:'dg',cancel:'Giữ nguyên'});
 if(!r)return false;
 if(r.__x){
  pReset();
  P.tid=nextId;P.taskTitle=nextT?lbl(nextT):'';pSave('task');renderPomo();
  if(typeof render==='function')render();
  return true;
 }
 applyReassign();
 return true;
}

const DIAL_TICKS=(()=>{let s='<g class="dial-ticks" aria-hidden="true">';for(let i=0;i<60;i++){const maj=i%5===0,a=i*Math.PI/30,r1=maj?44.5:46.4,r2=48.5;s+=`<line class="${maj?'maj':'min'}" x1="${(60+r1*Math.cos(a)).toFixed(2)}" y1="${(60+r1*Math.sin(a)).toFixed(2)}" x2="${(60+r2*Math.cos(a)).toFixed(2)}" y2="${(60+r2*Math.sin(a)).toFixed(2)}"/>`}return s+'</g>'})();
function pTodaySummary(){
 const d0=new Date();d0.setHours(0,0,0,0);const a=+d0,b=a+864e5;
 const logs=(S.log||[]).filter(l=>l.ts>=a&&l.ts<b);
 return {count:logs.length,min:Math.round(logs.reduce((x,l)=>x+(Number(l.m)||0),0))};
}
function pEtaText(l,T){
 if(P.run){const end=new Date(Date.now()+l*1000);return 'Xong lúc '+pad(end.getHours())+':'+pad(end.getMinutes())}
 if(isDirty()){const pct=Math.max(0,Math.min(100,Math.round((l/Math.max(1,T))*100)));return 'Tạm dừng · còn '+pct+'%'}
 return P.mode==='f'?`Nghỉ ${bshort()}p sau phiên`:`Tiếp: tập trung ${S.cfg.f}p`;
}
function pmSoundSummary(){
 const cfg=typeof FocusSound!=='undefined'?FocusSound.getConfig():(S.cfg||{});
 if(cfg.muted)return {muted:true,on:false,txt:'Đang tắt tiếng'};
 const isB=P.mode==='b',ambId=isB?cfg.ambientBreak:cfg.ambient;
 const list=isB?(typeof FocusSound!=='undefined'?FocusSound.AMBIENTS_BREAK:[]):(typeof FocusSound!=='undefined'?FocusSound.AMBIENTS:[]);
 const item=list.find(x=>x.id===ambId);
 const ambOn=!!(ambId&&ambId!=='off');
 return {muted:false,on:ambOn,txt:ambOn?(item?item.name:'Đang bật'):(isB?'Nghỉ yên tĩnh':'Không tiếng nền')};
}

const qchips=(compact=false)=>{
 const ps=getPresets();if(!ps.length)return '';
 const curF=S.cfg.f,curB=bshort();
 return `<div class="pm-q ${compact?'compact':''}" role="group" aria-label="Chọn nhanh thời gian">${ps.map(p=>`<button type="button" data-a="qpreset" data-id="${p.f}:${p.b}" class="${p.f===curF&&p.b===curB&&P.mode==='f'?'on':''}" title="Tập trung ${p.f} phút · Nghỉ ${p.b} phút"><b>${p.f}p</b><span>${compact?`${p.b}p`:`· nghỉ ${p.b}p`}</span></button>`).join('')}</div>`;
};
const pmAuxBtns=()=>{
 const needNotif=!!window.FocusAndroid?.isAndroid&&!window.FocusAndroid?.hasNotificationPermission?.();
 const needAuth=typeof user!=='undefined'&&!user;
 if(!needNotif&&!needAuth)return '';
 return `<div class="pm-aux">${needNotif?`<button type="button" class="pm-aux-b" data-a="pnotif">${ic('bell')}<span>Bật thông báo hết giờ</span></button>`:''}${needAuth?`<button type="button" class="pm-aux-b" data-a="sync">${ic('cloud')}<span>Đăng nhập để đồng bộ đồng hồ</span></button>`:''}</div>`;
};
const pmContextHtml=()=>{
 const t=task(P.tid),dirty=isDirty(),snd=pmSoundSummary();
 const L=t?listOf(t):null,subs=t&&Array.isArray(t.sub)?t.sub:[];
 const subDone=subs.filter(x=>x.d).length;
 const sp=t?spent(t.id):0;
 const estMin=t?Math.max(0,Math.round(+t.est||0)):0;
 const metaParts=[];
 if(t){
  if(L&&L.id!=='inbox')metaParts.push(`<span class="pm-meta-list"><i style="background:${L.c}"></i>${esc(L.n)}</span>`);
  if(t.due)metaParts.push(`<span class="${t.due<dstr()?'late':''}">${dueTxt(t.due)}${t.tm?' '+t.tm:''}</span>`);
  if(estMin>0)metaParts.push(`<span>${sp>=1?`Đã tập trung ${fmt(sp)} / ${wkFmtDur(estMin)}`:`Ước lượng ${wkFmtDur(estMin)}`}</span>`);
  else if(sp>=1)metaParts.push(`<span>Đã tập trung ${fmt(sp)}</span>`);
 }
 const estPct=estMin>0?Math.min(100,Math.round(sp/estMin*100)):0;
 const picks=(!t&&!dirty)?S.tasks.filter(x=>!x.done).sort(cmp).slice(0,4):[];
 return `<div class="pm-right">
  <div class="pm-task-box">
   <div class="pm-sec-hd"><span>Việc đang tập trung</span></div>
   ${ptDd('pm-dd',false)}
   ${metaParts.length?`<div class="pm-task-meta">${metaParts.join('<span aria-hidden="true">·</span>')}</div>`:''}
   ${estMin>0?`<div class="pm-est-bar ${sp>=estMin?'is-done':''}" role="progressbar" aria-valuenow="${estPct}" aria-valuemin="0" aria-valuemax="100" title="${estPct}% ước lượng"><i style="width:${estPct}%"></i></div>`:''}
  </div>
  <div class="pm-sub-box">
   ${t?`<div class="pm-subs-wrap">
    <div class="pm-sec-hd"><span>Việc con</span><em class="pm-sec-cnt">${subs.length?`${subDone}/${subs.length}`:'0'}</em></div>
    ${subs.length?`<div class="pm-subs">${subs.map((x,i)=>`<button type="button" class="pm-sub-it ${x.d?'dn':''}" data-a="pmsub" data-id="${i}"><span class="ck mini ${x.d?'dn':''}"></span><span class="pm-sub-txt">${esc(x.t)}</span></button>`).join('')}</div>`:''}
    <div class="pm-sa-wrap">${ic('plus','pm-sa-ic')}<input autocomplete="off" id="pm-sa" class="pm-sa" placeholder="Thêm bước nhỏ, nhấn Enter…" enterkeyhint="done"></div>
   </div>`:picks.length?`<div class="pm-picks-wrap">
    <div class="pm-sec-hd"><span>Chọn nhanh việc ưu tiên</span></div>
    <div class="pm-picks">${picks.map(x=>{const xL=listOf(x);return `<button type="button" class="pm-pick-it" data-a="pmpick" data-id="${x.id}"><span class="pm-pick-dot" style="background:${xL.id!=='inbox'?xL.c:pcolVar(x)}"></span><span class="pm-pick-t">${esc(x.t)}</span>${x.due?`<span class="pm-pick-d ${x.due<dstr()?'late':''}">${dueTxt(x.due)}</span>`:''}</button>`}).join('')}</div>
   </div>`:`<div class="pm-empty-ctx">${dirty?'Đang chạy phiên không gắn nhiệm vụ.':'Chọn một nhiệm vụ ở trên để theo dõi thời gian và việc con.'}</div>`}
   <button type="button" class="pm-snd-row ${snd.muted?'muted':snd.on?'on':''}" data-a="sndpop">
    <span class="pm-snd-l">${ic(snd.muted?'volumeX':'volume2')}<span>Âm thanh &amp; tiếng nền</span></span>
    <span class="pm-snd-v"><span>${esc(snd.txt)}</span>${ic('chevronRight')}</span>
   </button>
   ${pmAuxBtns()}
  </div>
 </div>`;
};
const pmFull=(inline=false)=>{const dirty=isDirty(),pOk=typeof pipOK==='function'&&pipOK(),pOn=typeof pipIsOn==='function'&&pipIsOn();
 const tdSum=pTodaySummary(),snd=pmSoundSummary(),l=left(),T=pTotal(),isF=P.mode==='f';
 return `<div class="pm-full ${inline?'inline':''} ${!isF?'brk':''} ${P.run?'is-run':''} ${dirty?'is-dirty':''}">
  <div class="pm-studio">
   <header class="pm-hdr">
    <div class="pm-mode-sw" role="tablist" aria-label="Chế độ đồng hồ">
     <button type="button" role="tab" aria-selected="${isF}" class="${isF?'on':''}" data-a="pmode" data-id="f">Tập trung</button>
     <button type="button" role="tab" aria-selected="${!isF}" class="${!isF?'on':''}" data-a="pmode" data-id="b">Nghỉ ngơi</button>
    </div>
    <div class="pm-hdr-r">
     <div class="pm-stat-line" aria-label="Thống kê hôm nay">
      <span>Hôm nay</span><span aria-hidden="true">·</span><strong>${tdSum.count} phiên</strong><span aria-hidden="true">·</span><strong>${fmt(tdSum.min)}</strong>
     </div>
     <div class="pm-tools">
      <button type="button" class="pm-tb pm-snd-b ${snd.muted?'muted':snd.on?'on':''}" data-a="sndpop" title="${snd.muted?'Đang tắt tiếng (bấm để bật)':'Âm thanh & tiếng nền'}" aria-label="Âm thanh và tiếng nền">${ic(snd.muted?'volumeX':'volume2')}</button>
      <button type="button" class="pm-tb" data-a="pcustom" title="Tùy chỉnh khung giờ, nghỉ & âm thanh" aria-label="Cài đặt Pomodoro">${ic('settings')}</button>
      ${!inline&&pOk?`<button type="button" class="pm-tb pm-pip ${pOn?'on':''}" data-a="pip" title="Đồng hồ trên Taskbar" aria-label="Đồng hồ trên Taskbar">${ic('pip')}</button>`:''}
      ${inline?'':`<button type="button" class="pm-tb pm-x" data-a="pmx" title="Thu nhỏ" aria-label="Thu nhỏ">${ic('x')}</button>`}
     </div>
    </div>
   </header>
   <div class="pm-surface">
    <div class="pm-grid">
     <div class="pm-left">
      <div class="pm-stage">
       <div class="ring ring-edit" data-a="pcustom" title="Bấm vào đồng hồ để chỉnh thời gian">
        <svg viewBox="0 0 120 120">
         <circle class="dial-in" cx="60" cy="60" r="41.5"/>
         ${DIAL_TICKS}
         <circle class="bg" cx="60" cy="60" r="54"/>
         <circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/>
         <circle class="dial-knob" cx="60" cy="6" r="3.1"/>
        </svg>
        <div class="pm-dial-in">
         <span class="pm-label">${isF?'Tập trung':'Nghỉ ngơi'}</span>
         <span class="pmt"></span>
         <span class="pm-eta">${pEtaText(l,T)}</span>
        </div>
       </div>
      </div>
      <div class="pm-deck">
       <button type="button" class="pm-step" data-a="padj" data-id="-5" title="Bớt 5 phút" aria-label="Bớt 5 phút">−5p</button>
       <button type="button" class="pri pm-btn" data-a="pp">${ic(P.run?'pause':'play')}<span>${P.run?'Tạm dừng':dirty?'Tiếp tục':'Bắt đầu'}</span></button>
       <button type="button" class="pm-step" data-a="padj" data-id="5" title="Thêm 5 phút" aria-label="Thêm 5 phút">+5p</button>
      </div>
      ${(!P.run&&dirty)||!isF?`<div class="pm-sub-ctl">${!P.run&&dirty?`<button type="button" class="pm-btn-ghost" data-a="pstop">${ic('stop')}<span>Kết thúc</span></button>`:''}${!isF?`<button type="button" class="pm-btn-ghost" data-a="pskip">${ic('skip')}<span>Bỏ qua nghỉ</span></button>`:''}</div>`:''}
      ${qchips(false)}
     </div>
     ${pmContextHtml()}
    </div>
   </div>
  </div>
 </div>`};

const pmBar=()=>{const dirty=isDirty(),isB=P.mode==='b',pOk=typeof pipOK==='function'&&pipOK(),pOn=typeof pipIsOn==='function'&&pipIsOn();return `<div class="pp-row">
  <div class="pp-main">
   <button type="button" class="pp-time" data-a="pmo" title="Bấm vào đồng hồ để phóng to">
    <span class="ring mini" aria-hidden="true"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.3"/></svg><span class="pp-dot"></span></span>
    <span class="pp-read"><span class="pmt"></span><span class="pp-meta"><span class="pp-mode ${isB?'brk':''}">${isB?'Nghỉ':'Tập trung'}</span><span class="pp-eta"></span></span></span>
   </button>
   <div class="pp-steps" role="group" aria-label="Điều chỉnh nhanh 5 phút">
    <button type="button" class="pp-step" data-a="padj" data-id="-5" title="Bớt 5 phút" aria-label="Bớt 5 phút">−</button>
    <button type="button" class="pp-step" data-a="padj" data-id="5" title="Thêm 5 phút" aria-label="Thêm 5 phút">+</button>
   </div>
  </div>
  <div class="pp-mid">
   ${ptDd('pp-dd',true)}
   ${qchips(true)}
  </div>
  <div class="pp-ctrl">
   <button type="button" class="pri pp-go" data-a="pp">${P.run?ic('pause'):ic('play')}<span>${P.run?'Tạm dừng':dirty?'Tiếp tục':'Bắt đầu'}</span></button>
   ${dirty?`<button type="button" class="pp-ib" data-a="pstop" title="Kết thúc &amp; lưu phiên" aria-label="Kết thúc phiên">${ic('stop')}</button>`:''}
   <div class="pm-mode-sw compact" role="tablist" aria-label="Chế độ đồng hồ">
    <button type="button" role="tab" aria-selected="${!isB}" class="${!isB?'on':''}" data-a="pmode" data-id="f">Tập trung</button>
    <button type="button" role="tab" aria-selected="${isB}" class="${isB?'on':''}" data-a="pmode" data-id="b">Nghỉ ngơi</button>
   </div>
   ${pOk?`<button type="button" class="pp-ib ${pOn?'on':''}" data-a="pip" title="Đồng hồ trên Taskbar" aria-label="Đồng hồ trên Taskbar">${ic('pip')}</button>`:''}
   <button type="button" class="pp-ib" data-a="pcustom" title="Cài đặt Pomodoro" aria-label="Cài đặt Pomodoro">${ic('settings')}</button>
  </div>
 </div>`};

function renderPomo(){const t=task(P.tid),tNm=t?lbl(t):(P.taskTitle||''),isB=P.mode==='b',pm=$('#pomo');if(pm){pm.classList.toggle('idle',!isDirty());pm.classList.toggle('brk',isB);pm.classList.toggle('run',!!P.run);
 pm.innerHTML=`<div class="pm-mini" data-a="pmtap"><div class="pm-mini-l"><span class="pm-mini-dot"></span><span class="pmt"></span><span class="pm-mini-sep" aria-hidden="true">·</span><span class="nm">${isB?('Nghỉ'+(tNm?' · '+esc(tNm):'')):(tNm?esc(tNm):'Tập trung')}</span></div><button class="pp" data-a="pp" aria-label="Bắt đầu/Tạm dừng">${ic(P.run?'pause':'play')}</button><span class="pm-mini-bar" aria-hidden="true"><i class="pm-mini-fill"></i></span></div>`+pmFull();}
 const bar=$('#plan-pomo');if(bar){bar.classList.toggle('running',P.run);bar.classList.toggle('brk',P.mode==='b');bar.innerHTML=pmBar()}
 const pmv=$('#v .pm-view');if(pmv)pmv.innerHTML=pmFull(true);
 $$('[data-a="play"]').forEach(b=>{const s=playState(b.dataset.id),pk=b.classList.contains('pk-play');b.classList.toggle('on',s.on);b.title=s.title;b.innerHTML=ic(s.run?'pause':'play')+(pk?'':`<span>${s.label}</span>`)});
 const pOn=typeof pipIsOn==='function'&&pipIsOn();
 $$('[data-a="pip"]').forEach(b=>b.classList.toggle('on',!!pOn));
 if(typeof syncSoundButtons==='function')syncSoundButtons();
 pipRender();tickPomo(true)}
let _pomoTickSig='';
function tickPomo(force=false){pipTick();const l=left(),T=pTotal(),sig=`${l}|${T}|${P.run?1:0}|${P.mode}|${S.cfg.f}|${bshort()}`;if(!force&&sig===_pomoTickSig)return;_pomoTickSig=sig;const s=pad(Math.floor(l/60))+':'+pad(l%60);$$('.pmt').forEach(x=>{if(x.textContent!==s)x.textContent=s});
 const ratio=Math.max(0,Math.min(1,l/Math.max(1,T))),ang=ratio*Math.PI*2;
 const kx=(60+54*Math.cos(ang)).toFixed(2),ky=(60+54*Math.sin(ang)).toFixed(2);
 $$('.ring > svg .fg').forEach(f=>f.style.strokeDashoffset=339.3*(1-ratio));
 $$('.ring > svg .dial-knob').forEach(k=>{k.setAttribute('cx',kx);k.setAttribute('cy',ky);k.style.opacity=l>0&&l<T?'1':'0'});
 const eta=pEtaText(l,T);$$('.pm-eta').forEach(x=>{if(x.textContent!==eta)x.textContent=eta});
 const ppEta=P.run?('· '+pad(new Date(Date.now()+l*1000).getHours())+':'+pad(new Date(Date.now()+l*1000).getMinutes())):'';
 $$('.pp-eta').forEach(x=>{if(x.textContent!==ppEta)x.textContent=ppEta});
 const fillPct=((1-ratio)*100).toFixed(1)+'%';
 $$('.pm-mini-fill').forEach(x=>{if(x.style.width!==fillPct)x.style.width=fillPct});
 const ttl=P.run?`${s} · Focus`:'Focus';if(document.title!==ttl)document.title=ttl}
const _pomoHealthOk=()=>{if(!P.run)return false;if(!Number.isFinite(Number(P.end))||P.end<=0){P.run=false;P.end=0;P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';pSave({localOnly:true});renderPomo();return false}return true};
setInterval(()=>{if(_pomoHealthOk()){const l=left();if(l<=0)pEnd();else{tickPomo();if(l!==lastT&&tickOn()){lastT=l;tick()}}}},500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&_pomoHealthOk()){if(left()<=0)pEnd();else{lock();tickPomo(true)}}});
{const _unlock=()=>{try{if(typeof FocusSound!=='undefined'&&!FocusSound.getConfig().muted)FocusSound.unlock?.()}catch(_){}};document.addEventListener('pointerdown',_unlock,{passive:true});document.addEventListener('keydown',_unlock,{passive:true})}
