'use strict';
/* focus-sync.js — Đồng bộ Firebase (tách shard chống giới hạn 1 MB, đăng nhập, lưu đám mây) và khởi chạy app.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let fb=null,user=null,saveT=0,syncReady=false,resolvingConflict=false,pushChain=Promise.resolve();
const CID=Date.now()+'-'+Math.random().toString(36).slice(2);
const status=(m,k='cloud')=>{const el=$('#sync');if(el)el.innerHTML=ic(k)+`<span>${esc(m)}</span>`};
const CLOUD_IGNORED_CFG_KEYS=typeof LOCAL_VOL_KEYS!=='undefined'?LOCAL_VOL_KEYS:['vol','ambientVol','ambientBreakVol'];
const stripLocalAudioCfg=cfg=>{if(!cfg||typeof cfg!=='object')return{};const out={...cfg};for(const k of CLOUD_IGNORED_CFG_KEYS)delete out[k];return out};
const hasCustomCfg=cfg=>{if(!cfg||typeof cfg!=='object')return false;const def=typeof SOUND_CFG_DEF!=='undefined'?{f:25,...SOUND_CFG_DEF}:{f:25};return Object.entries(cfg).some(([k,v])=>CLOUD_IGNORED_CFG_KEYS.includes(k)?false:(!(k in def)?v!==undefined:JSON.stringify(v)!==JSON.stringify(def[k])))};
const hasCustomQ12=q=>!!(q?.cycles&&(q.cycles.length>1||q.cycles.some(c=>c&&(c.goals?.length||c.actions?.length||c.status==='archived'||c.review?.win||c.review?.lesson||c.review?.nextFocus))));
const hasFocusData=s=>!!(s&&(s.tasks?.length||s.blocks?.length||s.log?.length||(s.lists?.length||0)>1||s.gs||s.gk||hasCustomCfg(s.cfg)||hasCustomQ12(s.q12)));

/* ---------- Chia tách dữ liệu thành nhiều document nhỏ (tránh giới hạn 1 MB/document của Firestore) ---------- */
const SHARD_MAX_ITEMS=350,SHARD_MAX_BYTES=260000,CORE_OVERFLOW_BYTES=240000;
function cleanForFirestore(v){
 if(v===undefined||typeof v==='function'||typeof v==='symbol')return undefined;
 if(v===null||typeof v==='boolean'||typeof v==='string')return v;
 if(typeof v==='number')return Number.isFinite(v)?v:null;
 if(Array.isArray(v))return v.map(x=>{const c=cleanForFirestore(x);return c===undefined?null:c});
 if(typeof v==='object'){
  const out={};
  for(const [k,val] of Object.entries(v)){const c=cleanForFirestore(val);if(c!==undefined)out[k]=c}
  return out;
 }
 return null;
}
function focusDigest(str){
 let h1=0x811c9dc5,h2=0x9e3779b9;
 for(let i=0;i<str.length;i++){
  const ch=str.charCodeAt(i);
  h1^=ch;h1=Math.imul(h1,0x01000193);
  h2^=ch+i;h2=Math.imul(h2,0x85ebca6b);
 }
 return (h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0');
}
function packShardGroups(prefix,kind,groupsMap,shardsOut,manifestOut){
 const keys=[...groupsMap.keys()].sort((a,b)=>a==='legacy'?-1:b==='legacy'?1:a.localeCompare(b));
 for(const bkey of keys){
  const list=groupsMap.get(bkey)||[];
  let chunk=[],bytes=2,idx=0;
  const flush=()=>{
   if(!chunk.length)return;
   const sid=`${prefix}_${bkey}_${idx++}`.replace(/[^a-zA-Z0-9_-]/g,'_');
   const hash=focusDigest(JSON.stringify(chunk));
   shardsOut[sid]={kind,items:chunk,hash};
   manifestOut[sid]={k:kind,h:hash,n:chunk.length};
   chunk=[];bytes=2;
  };
  for(const raw of list){
   const item=cleanForFirestore(raw);
   if(!item||typeof item!=='object'||Array.isArray(item))continue;
   const sz=JSON.stringify(item).length+2;
   if(chunk.length&&(chunk.length>=SHARD_MAX_ITEMS||bytes+sz>SHARD_MAX_BYTES))flush();
   chunk.push(item);bytes+=sz;
  }
  flush();
 }
}
function splitCoreOverflow(items,prefix,kind,shardsOut,manifestOut){
 const kept=[],overflow=[];
 let bytes=2;
 for(const raw of items){
  const sz=JSON.stringify(raw).length+2;
  if(!overflow.length&&bytes+sz<=CORE_OVERFLOW_BYTES){kept.push(raw);bytes+=sz}
  else overflow.push(raw);
 }
 if(overflow.length)packShardGroups(prefix,kind,new Map([['0',overflow]]),shardsOut,manifestOut);
 return kept;
}
function partitionFocusState(s,curYear){
 const clean=norm(s),yrNow=curYear||new Date().getFullYear(),shards={},manifest={};
 const activeTasks=clean.tasks.filter(t=>!t.done);
 const doneTasks=clean.tasks.filter(t=>t.done);
 const coreTasks=splitCoreOverflow(activeTasks,'tasks_active','tasks',shards,manifest);
 if(doneTasks.length){
  const doneMap=new Map();
  for(const t of doneTasks){
   const y=(t.doneAt&&Number.isFinite(+t.doneAt))?String(new Date(+t.doneAt).getFullYear()):(/^(\d{4})-/.exec(t.due||'')?.[1]||'legacy');
   if(!doneMap.has(y))doneMap.set(y,[]);
   doneMap.get(y).push(t);
  }
  packShardGroups('tasks_done','tasks',doneMap,shards,manifest);
 }
 const sortedLogs=[...clean.log].sort((a,b)=>(Number(a.ts)||0)-(Number(b.ts)||0)||String(a.id||'').localeCompare(String(b.id||'')));
 if(sortedLogs.length){
  const logMap=new Map();
  for(const l of sortedLogs){
   const y=(l.ts&&Number.isFinite(+l.ts))?String(new Date(+l.ts).getFullYear()):'legacy';
   if(!logMap.has(y))logMap.set(y,[]);
   logMap.get(y).push(l);
  }
  packShardGroups('log','log',logMap,shards,manifest);
 }
 const curYearPrefix=yrNow+'-01-01';
 const sortedBlocks=[...clean.blocks].sort((a,b)=>String(a.day||'').localeCompare(String(b.day||''))||(Number(a.s)||0)-(Number(b.s)||0)||String(a.id||'').localeCompare(String(b.id||'')));
 const activeBlocks=sortedBlocks.filter(b=>!b.day||b.day>=curYearPrefix);
 const pastBlocks=sortedBlocks.filter(b=>b.day&&b.day<curYearPrefix);
 const coreBlocks=splitCoreOverflow(activeBlocks,'blocks_active','blocks',shards,manifest);
 if(pastBlocks.length){
  const blkMap=new Map();
  for(const b of pastBlocks){
   const y=/^\d{4}/.exec(b.day||'')?.[0]||'legacy';
   if(!blkMap.has(y))blkMap.set(y,[]);
   blkMap.get(y).push(b);
  }
  packShardGroups('blocks','blocks',blkMap,shards,manifest);
 }
 const curCid=clean.q12?.cur||'';
 const allCycles=Array.isArray(clean.q12?.cycles)?clean.q12.cycles:[];
 const activeCycles=allCycles.filter(c=>c.status!=='archived'||c.id===curCid);
 const archCycles=allCycles.filter(c=>c.status==='archived'&&c.id!==curCid);
 if(archCycles.length){
  const qMap=new Map();
  for(const c of archCycles){
   const y=/^\d{4}/.exec(c.closedAt||c.start||'')?.[0]||'legacy';
   if(!qMap.has(y))qMap.set(y,[]);
   qMap.get(y).push(c);
  }
  packShardGroups('q12_arch','q12',qMap,shards,manifest);
 }
 const core={
  v:2,
  tasks:coreTasks,
  blocks:coreBlocks,
  log:[],
  cfg:stripLocalAudioCfg(clean.cfg),
  lists:clean.lists,
  q12:{cur:curCid,cycles:activeCycles},
  upd:clean.upd||0,
  shards:manifest
 };
 if(clean.gs)core.gs=clean.gs;
 if(clean.gk)core.gk=clean.gk;
 return{core,shards,manifest};
}
function shardIdSort(a,b){
 const pa=a.match(/^(.*)_([^_]+)_(\d+)$/),pb=b.match(/^(.*)_([^_]+)_(\d+)$/);
 if(pa&&pb){
  if(pa[1]!==pb[1])return pa[1].localeCompare(pb[1]);
  if(pa[2]!==pb[2])return pa[2]==='legacy'?-1:pb[2]==='legacy'?1:pa[2].localeCompare(pb[2]);
  return Number(pa[3])-Number(pb[3]);
 }
 return a.localeCompare(b);
}
function reassembleFocusState(coreRaw,shardDocs){
 if(!coreRaw||typeof coreRaw!=='object')return norm({});
 if(!coreRaw.v||coreRaw.v<2||!coreRaw.shards)return norm(coreRaw);
 const ids=Object.keys(coreRaw.shards).sort(shardIdSort);
 const taskOverflow=[],doneTasks=[],logs=[],pastBlocks=[],activeBlocksOverflow=[],archCycles=[];
 for(const id of ids){
  const doc=shardDocs[id];
  if(!doc||!Array.isArray(doc.items))continue;
  if(id.startsWith('tasks_active_'))taskOverflow.push(...doc.items);
  else if(id.startsWith('tasks_done_'))doneTasks.push(...doc.items);
  else if(id.startsWith('log_'))logs.push(...doc.items);
  else if(id.startsWith('blocks_active_'))activeBlocksOverflow.push(...doc.items);
  else if(id.startsWith('blocks_'))pastBlocks.push(...doc.items);
  else if(id.startsWith('q12_arch_'))archCycles.push(...doc.items);
 }
 const full={
  tasks:[...(Array.isArray(coreRaw.tasks)?coreRaw.tasks:[]),...taskOverflow,...doneTasks],
  blocks:[...pastBlocks,...(Array.isArray(coreRaw.blocks)?coreRaw.blocks:[]),...activeBlocksOverflow],
  log:[...logs,...(Array.isArray(coreRaw.log)?coreRaw.log:[])],
  cfg:coreRaw.cfg,
  lists:coreRaw.lists,
  q12:{cur:coreRaw.q12?.cur,cycles:[...(Array.isArray(coreRaw.q12?.cycles)?coreRaw.q12.cycles:[]),...archCycles]},
  upd:coreRaw.upd||0
 };
 if(coreRaw.gs)full.gs=coreRaw.gs;
 if(coreRaw.gk)full.gk=coreRaw.gk;
 return norm(full);
}
const syncComparable=s=>{const p=partitionFocusState(s);delete p.core.upd;return JSON.stringify(p.core)};
const ref=()=>fb.F.doc(fb.db,'focus',user.uid);
const shardsColRef=()=>fb.F.collection(fb.db,'focus',user.uid,'shards');
const shardRef=id=>fb.F.doc(fb.db,'focus',user.uid,'shards',id);
const timerRef=()=>fb.F.doc(fb.db,'focus',user.uid,'live','timer');

/* ---------- Đồng bộ đồng hồ Pomodoro thời gian thực giữa máy tính & điện thoại ---------- */
let timerUnsub=null,timerPushChain=Promise.resolve(),timerSyncErrShown='',timerSyncUseDocFallback=false,lastDocTimerPayload=null,lastRemoteDataSig='';
const isTimerSyncEnabled=()=>typeof pc==='function'?pc('syncTimer')!==false:S?.cfg?.syncTimer!==false;
const isPermDenied=err=>/permission-denied/i.test(String(err?.code||err?.message||''));
function resetTimerSyncMetaForUser(uid){
 if(timerSyncMeta.uid===uid)return;
 const keepDirty=!timerSyncMeta.uid&&!!timerSyncMeta.dirty;
 timerSyncMeta={uid,seq:0,lastDoneSid:'',dirty:keepDirty};
 timerSyncErrShown='';
 timerSyncUseDocFallback=false;
 lastDocTimerPayload=null;
 if(typeof saveTimerSyncMeta==='function')saveTimerSyncMeta();
}
function computeTimerWritePayload(pState,cfg,taskObj,nextSeq,writerId,nowMs,extra){
 const mode=pState?.mode==='b'?'b':'f';
 const run=!!pState?.run;
 const fallbackTot=Math.max(60,Math.min(10800,(mode==='f'?(Math.round(+cfg?.f||25)):(Math.round(+cfg?.b||5)))*60));
 const rawTot=Number(pState?.tot);
 const tot=Math.max(0,Math.min(10800,Math.round(Number.isFinite(rawTot)&&rawTot>0?rawTot:fallbackTot)));
 const remMsRaw=run?(Number(pState?.end||0)-nowMs):(Number.isFinite(Number(pState?.left))?Number(pState.left)*1000:tot*1000);
 const remMs=Math.max(0,Math.min(10800000,Math.round(remMsRaw||0)));
 const leftSec=Math.max(0,Math.min(10800,Math.round(remMs/1000)));
 const hasEnd=Number.isFinite(Number(pState?.end))&&Number(pState.end)>0;
 const end=run?Math.max(0,Math.round(hasEnd?Number(pState.end):(nowMs+remMs))):0;
 const st=Number.isFinite(Number(pState?.st))&&Number(pState.st)>0?Math.round(Number(pState.st)):0;
 const rawTitle=taskObj?(typeof lbl==='function'?lbl(taskObj):taskObj.t):(pState?.taskTitle||'');
 return {
  mode,
  run,
  end,
  left:leftSec,
  tot,
  remMs,
  sentAt:Math.max(0,Math.round(nowMs)),
  st,
  tid:String(pState?.tid||'').slice(0,64),
  taskTitle:String(rawTitle||'').slice(0,140),
  sid:String(pState?.sid||'').slice(0,64),
  doneSid:String(extra?.doneSid||'').slice(0,64),
  doneMode:(extra?.doneMode==='f'||extra?.doneMode==='b')?extra.doneMode:'',
  reason:String(extra?.reason||'sync').slice(0,24),
  seq:Math.max(1,Math.round(Number(nextSeq)||1)),
  writer:String(writerId||'').slice(0,100)
 };
}
function computeSyncedTimerState(localP,localMeta,remote,nowMs,writerId){
 const rSeq=Number.isFinite(Number(remote?.seq))?Math.round(Number(remote.seq)):0;
 if(!remote||rSeq<=0)return{action:'ignore',reason:'invalid',nextSeq:0};
 const curSeq=Number.isFinite(Number(localMeta?.seq))?Math.round(Number(localMeta.seq)):0;
 if(rSeq<=curSeq)return{action:'ignore',reason:'stale_seq',nextSeq:curSeq};
 if(writerId&&remote.writer===writerId)return{action:'ignore',reason:'self_echo',nextSeq:rSeq};
 const mode=remote.mode==='b'?'b':'f';
 const run=!!remote.run;
 const tot=Math.max(60,Math.min(10800,Math.round(Number(remote.tot)||1500)));
 const remMs=Math.max(0,Math.min(10800000,Math.round(Number(remote.remMs??(Number(remote.left||0)*1000))||0)));
 const srvMs=Number(remote.updatedAtMs||0);
 const sentMs=Number(remote.sentAt||0);
 const rawEnd=Number(remote.end||0);
 const doneSid=String(remote.doneSid||'');
 const doneMode=(remote.doneMode==='f'||remote.doneMode==='b')?remote.doneMode:'';
 const refTimeMs=srvMs>0?srvMs:sentMs;
 const skewAbsMs=refTimeMs>0?Math.abs(nowMs-refTimeMs):Infinity;
 const notifyEndMode=(doneSid&&doneMode&&doneSid!==localMeta?.lastDoneSid&&skewAbsMs<=90000)?doneMode:'';
 const tid=remote.tid?String(remote.tid):null;
 const taskTitle=String(remote.taskTitle||'');
 const sid=String(remote.sid||'');
 const st=Number.isFinite(Number(remote.st))&&Number(remote.st)>0?Math.round(Number(remote.st)):0;
 const remoteWriter=String(remote.writer||'');
 if(run){
  let targetEnd=rawEnd;
  if(srvMs>0){
   const anchored=srvMs+remMs;
   targetEnd=(rawEnd>0&&Math.abs(rawEnd-anchored)<5000)?rawEnd:anchored;
  }else if(sentMs>0){
   const sentAnchored=sentMs+remMs;
   targetEnd=(rawEnd>0&&Math.abs(rawEnd-sentAnchored)<5000)?(nowMs+(rawEnd-sentMs)):(nowMs+remMs);
  }else if(!(targetEnd>0)){
   targetEnd=nowMs+remMs;
  }
  const remNowMs=targetEnd-nowMs;
  if(remNowMs<=0){
   return{
    action:'expiredRemote',
    nextSeq:rSeq,
    overdueMs:-remNowMs,
    expiredSid:sid,
    markDoneSid:doneSid,
    notifyEndMode,
    cancelDeferSid:doneSid,
    nextP:{mode,run:true,end:nowMs,left:0,tot,tid,taskTitle,sid,remoteOwner:remoteWriter,st,lng:false}
   };
  }
  return{
   action:'apply',
   nextSeq:rSeq,
   markDoneSid:doneSid,
   notifyEndMode,
   cancelDeferSid:doneSid,
   nextP:{mode,run:true,end:targetEnd,left:Math.max(1,Math.round(remNowMs/1000)),tot,tid,taskTitle,sid,remoteOwner:remoteWriter,st,lng:false}
  };
 }
 const leftSec=Math.max(0,Math.min(tot,Math.round(Number(remote.left??tot))));
 return{
  action:'apply',
  nextSeq:rSeq,
  markDoneSid:doneSid,
  notifyEndMode,
  cancelDeferSid:doneSid,
  nextP:{mode,run:false,end:0,left:leftSec,tot,tid,taskTitle,sid,remoteOwner:(leftSec<tot&&sid)?remoteWriter:'',st,lng:false}
 };
}
function applyRemoteTimer(rd,opts={}){
 if(!rd||typeof P==='undefined')return false;
 const updatedAtMs=typeof rd.updatedAt?.toMillis==='function'?rd.updatedAt.toMillis():(Number(rd.updatedAtMs||rd.updatedAt)||0);
 const res=computeSyncedTimerState(P,timerSyncMeta,{...rd,updatedAtMs},Date.now(),CID);
 if(res.action==='ignore'){
  if(res.nextSeq>(timerSyncMeta.seq||0)){timerSyncMeta.seq=res.nextSeq;saveTimerSyncMeta()}
  return false;
 }
 if(res.cancelDeferSid&&typeof _deferLogSid!=='undefined'&&res.cancelDeferSid===_deferLogSid&&typeof cancelDeferredFocusLog==='function'){
  cancelDeferredFocusLog();
 }
 timerSyncMeta.seq=res.nextSeq;
 timerSyncMeta.dirty=false;
 if(res.markDoneSid)timerSyncMeta.lastDoneSid=res.markDoneSid;
 saveTimerSyncMeta();
 if(res.action==='expiredRemote'){
  if(res.overdueMs<=90000&&res.expiredSid&&res.expiredSid!==timerSyncMeta.lastDoneSid&&typeof pEnd==='function'){
   Object.assign(P,res.nextP);
   pEnd(true,{fromRemoteExpired:true,overdueMs:res.overdueMs});
   return true;
  }
  const wasF=res.nextP.mode==='f';
  P.mode=wasF?'b':'f';P.lng=false;
  P.tot=typeof pBaseTotal==='function'?pBaseTotal():(wasF?(S?.cfg?.b||5)*60:(S?.cfg?.f||25)*60);
  P.left=P.tot;P.run=false;P.end=0;P.st=0;P.sid='';P.remoteOwner='';
  P.tid=res.nextP.tid;P.taskTitle=res.nextP.taskTitle;
  if(res.expiredSid){timerSyncMeta.lastDoneSid=res.expiredSid;saveTimerSyncMeta()}
  if(typeof pSave==='function')pSave({localOnly:true});
  if(typeof renderPomo==='function')renderPomo();
  if(typeof FocusSound!=='undefined')FocusSound?.syncAmbient?.();
  if(typeof syncAutoFloat==='function')syncAutoFloat({stopped:true});
  if(typeof unlock==='function')unlock();
  if(typeof pUnsched==='function')void pUnsched();
  return true;
 }
 const prevRun=!!P.run,prevMode=P.mode,prevSid=P.sid;
 Object.assign(P,res.nextP);
 if(typeof pSave==='function')pSave({localOnly:true});
 if(typeof renderPomo==='function')renderPomo();
 if(typeof FocusSound!=='undefined')FocusSound?.syncAmbient?.();
 if(typeof syncAutoFloat==='function')syncAutoFloat({stopped:!P.run&&!P.st});
 if(P.run){
  if(typeof lock==='function')lock();
  if(typeof pSched==='function')void pSched();
 }else{
  if(typeof unlock==='function')unlock();
  if(typeof pUnsched==='function')void pUnsched();
 }
 if(res.notifyEndMode){
  if(typeof ding==='function')ding(res.notifyEndMode);
  if(typeof pNotify==='function')void pNotify(res.notifyEndMode==='f');
 }else if(opts?.fromLive&&P.run&&(!prevRun||prevMode!==P.mode||prevSid!==P.sid)&&typeof toast==='function'){
  toast(P.mode==='b'?'Đã đồng bộ giờ nghỉ từ thiết bị khác':'Đã đồng bộ đồng hồ từ thiết bị khác','info',2400);
 }
 return true;
}
function extractDocTimer(rd){
 if(!rd||typeof rd.json!=='string')return null;
 try{
  const parsed=JSON.parse(rd.json);
  const lt=parsed&&typeof parsed==='object'?parsed._liveTimer:null;
  if(lt&&typeof lt==='object'&&Number.isFinite(Number(lt.seq))&&Number(lt.seq)>0){
   if(!lastDocTimerPayload||Number(lt.seq)>=Number(lastDocTimerPayload.seq||0))lastDocTimerPayload=lt;
   return lt;
  }
 }catch(_){}
 return null;
}
function mergeDocTimerIntoObj(obj,existingTimer){
 const candidates=[existingTimer,timerSyncUseDocFallback?lastDocTimerPayload:null].filter(t=>t&&typeof t==='object'&&Number.isFinite(Number(t.seq))&&Number(t.seq)>0);
 if(!candidates.length)return obj;
 candidates.sort((a,b)=>Number(b.seq)-Number(a.seq));
 return{...obj,_liveTimer:candidates[0]};
}
async function pushTimerToFocusDoc(extra={}){
 if(!user||!fb||typeof P==='undefined'||!isTimerSyncEnabled())return false;
 const uid=user.uid;
 resetTimerSyncMetaForUser(uid);
 const run=timerPushChain.catch(()=>{}).then(async()=>{
  if(!user||user.uid!==uid||!isTimerSyncEnabled())return false;
  const nowMs=Date.now(),tObj=typeof task==='function'?task(P.tid):null;
  let nextSeq=(timerSyncMeta.seq||0)+1;
  let committedRev=null;
  const buildBaseObj=()=>{
   const part=partitionFocusState(S);
   return Object.keys(part.shards).length?norm(S):part.core;
  };
  if(typeof fb.F.runTransaction==='function'){
   const txRes=await fb.F.runTransaction(fb.db,async tx=>{
    const snap=await tx.get(ref());
    let remoteRev=0,baseObj=null,updVal=S?.upd||nowMs,curTimerSeq=0;
    if(snap.exists()){
     const rd=snap.data();
     remoteRev=Number.isFinite(Number(rd?.rev))?Number(rd.rev):0;
     if(Number.isFinite(Number(rd?.upd)))updVal=Number(rd.upd);
     try{baseObj=JSON.parse(rd?.json||'{}')}catch(_){}
     if(!baseObj||typeof baseObj!=='object')baseObj=buildBaseObj();
     if(Number.isFinite(Number(baseObj._liveTimer?.seq)))curTimerSeq=Math.round(Number(baseObj._liveTimer.seq));
    }else{
     baseObj=buildBaseObj();
    }
    const seq=Math.max(curTimerSeq+1,(timerSyncMeta.seq||0)+1);
    const payload=computeTimerWritePayload(P,S?.cfg,tObj,seq,CID,nowMs,extra);
    const docTimer={...payload,updatedAtMs:nowMs};
    const nextJson=JSON.stringify({...baseObj,_liveTimer:docTimer});
    if(nextJson.length>890000)throw new Error('Focus document exceeds 900KB limit');
    const nextRev=remoteRev+1;
    tx.set(ref(),{json:nextJson,upd:updVal,rev:nextRev,writer:CID});
    return{seq,remoteRev,nextRev,docTimer};
   });
   nextSeq=txRes.seq;
   lastDocTimerPayload=txRes.docTimer;
   if(syncMeta.uid===uid&&syncMeta.rev===txRes.remoteRev)committedRev=txRes.nextRev;
  }else{
   const snap=await fb.F.getDoc(ref());
   let remoteRev=0,baseObj=null,updVal=S?.upd||nowMs,curTimerSeq=0;
   if(snap.exists()){
    const rd=snap.data();
    remoteRev=Number.isFinite(Number(rd?.rev))?Number(rd.rev):0;
    if(Number.isFinite(Number(rd?.upd)))updVal=Number(rd.upd);
    try{baseObj=JSON.parse(rd?.json||'{}')}catch(_){}
    if(!baseObj||typeof baseObj!=='object')baseObj=buildBaseObj();
    if(Number.isFinite(Number(baseObj._liveTimer?.seq)))curTimerSeq=Math.round(Number(baseObj._liveTimer.seq));
   }else{
    baseObj=buildBaseObj();
   }
   nextSeq=Math.max(curTimerSeq+1,(timerSyncMeta.seq||0)+1);
   const payload=computeTimerWritePayload(P,S?.cfg,tObj,nextSeq,CID,nowMs,extra);
   const docTimer={...payload,updatedAtMs:nowMs};
   const nextRev=remoteRev+1;
   await fb.F.setDoc(ref(),{json:JSON.stringify({...baseObj,_liveTimer:docTimer}),upd:updVal,rev:nextRev,writer:CID});
   lastDocTimerPayload=docTimer;
   if(syncMeta.uid===uid&&syncMeta.rev===remoteRev)committedRev=nextRev;
  }
  if(!user||user.uid!==uid)return false;
  timerSyncErrShown='';
  timerSyncMeta.uid=uid;
  timerSyncMeta.seq=nextSeq;
  timerSyncMeta.dirty=false;
  if(extra?.doneSid)timerSyncMeta.lastDoneSid=String(extra.doneSid);
  saveTimerSyncMeta();
  if(committedRev!==null){syncMeta={uid,rev:committedRev,dirty:syncMeta.dirty};saveSyncMeta()}
  return true;
 });
 timerPushChain=run;
 try{return await run}
 catch(e){reportTimerSyncError(e,'write',uid,'focus/'+uid);return false}
}
async function pullTimerFromFocusDoc(){
 if(!user||!fb||typeof P==='undefined'||!isTimerSyncEnabled())return false;
 const uid=user.uid;
 resetTimerSyncMetaForUser(uid);
 try{
  const r=typeof fb.F.getDocFromServer==='function'?await fb.F.getDocFromServer(ref()):await fb.F.getDoc(ref());
  if(!user||user.uid!==uid)return false;
  timerSyncErrShown='';
  if(!r.exists()){
   if(r.metadata?.fromCache)return false;
   if(timerSyncMeta.dirty||(typeof isDirty==='function'&&isDirty()))await pushTimerToFocusDoc({reason:'init'});
   return true;
  }
  const rd=r.data();
  const lt=extractDocTimer(rd);
  if(!lt){
   if(timerSyncMeta.dirty||(typeof isDirty==='function'&&isDirty()))await pushTimerToFocusDoc({reason:'init'});
   return true;
  }
  const rSent=Number(lt.updatedAtMs||lt.sentAt)||0;
  if(timerSyncMeta.dirty&&typeof isDirty==='function'&&isDirty()&&P.run&&(P.st||0)>rSent+2000){
   await pushTimerToFocusDoc({reason:'resume'});
   return true;
  }
  applyRemoteTimer(lt,{fromLive:false});
  return true;
 }catch(e){reportTimerSyncError(e,'get',uid,'focus/'+uid);return false}
}
function reportTimerSyncError(error,operationType,uid,pathOverride){
 const path=pathOverride||('focus/'+uid+'/live/timer');
 const info=reportFirestoreError(error,operationType,path);
 const msg=String(error?.code||error?.message||'');
 const kind=/permission-denied/i.test(msg)?'perm':/unavailable|offline/i.test(msg)?'off':'other';
 if(kind==='perm'&&timerSyncErrShown!=='perm'&&typeof toast==='function'){
  timerSyncErrShown='perm';
  toast('Chưa có quyền đồng bộ đồng hồ (kiểm tra đăng nhập Google / xác minh email)','warn',4800);
 }else if(kind==='other'&&timerSyncErrShown!==msg&&typeof toast==='function'){
  timerSyncErrShown=msg;
  toast('Đồng bộ đồng hồ gặp lỗi tạm thời, thử lại sau','warn',3600);
 }
 return info;
}
async function pushTimer(extra={}){
 if(!user||!fb||typeof P==='undefined'||!isTimerSyncEnabled())return false;
 if(timerSyncUseDocFallback)return await pushTimerToFocusDoc(extra);
 const uid=user.uid;
 resetTimerSyncMetaForUser(uid);
 const run=timerPushChain.catch(()=>{}).then(async()=>{
  if(!user||user.uid!==uid||!isTimerSyncEnabled())return false;
  const nowMs=Date.now(),tObj=typeof task==='function'?task(P.tid):null;
  let nextSeq=(timerSyncMeta.seq||0)+1;
  if(typeof fb.F.runTransaction==='function'){
   nextSeq=await fb.F.runTransaction(fb.db,async tx=>{
    const snap=await tx.get(timerRef());
    const curSeq=snap.exists()&&Number.isFinite(Number(snap.data()?.seq))?Math.round(Number(snap.data().seq)):0;
    const seq=Math.max(curSeq+1,(timerSyncMeta.seq||0)+1);
    const payload=computeTimerWritePayload(P,S?.cfg,tObj,seq,CID,nowMs,extra);
    tx.set(timerRef(),{...payload,updatedAt:fb.F.serverTimestamp()});
    return seq;
   });
  }else{
   const payload=computeTimerWritePayload(P,S?.cfg,tObj,nextSeq,CID,nowMs,extra);
   await fb.F.setDoc(timerRef(),{...payload,updatedAt:fb.F.serverTimestamp()});
  }
  if(!user||user.uid!==uid)return false;
  timerSyncErrShown='';
  timerSyncMeta.uid=uid;
  timerSyncMeta.seq=nextSeq;
  timerSyncMeta.dirty=false;
  if(extra?.doneSid)timerSyncMeta.lastDoneSid=String(extra.doneSid);
  saveTimerSyncMeta();
  return true;
 });
 timerPushChain=run;
 try{return await run}
 catch(e){
  if(isPermDenied(e)){
   timerSyncUseDocFallback=true;unlistenTimer();
   if(!unsub&&syncReady)listen();
   return await pushTimerToFocusDoc(extra);
  }
  reportTimerSyncError(e,'write',uid);return false;
 }
}
function cloudTimerSave(reason='sync',extra={}){
 if(typeof P==='undefined'||!isTimerSyncEnabled())return;
 timerSyncMeta.dirty=true;saveTimerSyncMeta();
 if(!user||!fb)return;
 void pushTimer({reason,doneSid:extra?.doneSid||'',doneMode:extra?.doneMode||''});
}
async function pullTimer(){
 if(!user||!fb||typeof P==='undefined'||!isTimerSyncEnabled())return false;
 if(timerSyncUseDocFallback)return await pullTimerFromFocusDoc();
 const uid=user.uid;
 resetTimerSyncMetaForUser(uid);
 try{
  const r=typeof fb.F.getDocFromServer==='function'?await fb.F.getDocFromServer(timerRef()):await fb.F.getDoc(timerRef());
  if(!user||user.uid!==uid)return false;
  timerSyncErrShown='';
  if(!r.exists()){
   if(r.metadata?.fromCache)return false;
   if(timerSyncMeta.dirty||(typeof isDirty==='function'&&isDirty()))await pushTimer({reason:'init'});
   return true;
  }
  const rd=r.data();
  const rSent=typeof rd?.updatedAt?.toMillis==='function'?rd.updatedAt.toMillis():(Number(rd?.sentAt)||0);
  if(timerSyncMeta.dirty&&typeof isDirty==='function'&&isDirty()&&P.run&&(P.st||0)>rSent+2000){
   await pushTimer({reason:'resume'});
   return true;
  }
  applyRemoteTimer(rd,{fromLive:false});
  return true;
 }catch(e){
  if(isPermDenied(e)){
   timerSyncUseDocFallback=true;unlistenTimer();
   if(!unsub&&syncReady)listen();
   return await pullTimerFromFocusDoc();
  }
  reportTimerSyncError(e,'get',uid);return false;
 }
}
function listenTimer(){
 if(timerUnsub||timerSyncUseDocFallback||!fb||!user||!isTimerSyncEnabled())return;
 const uid=user.uid;
 timerUnsub=fb.F.onSnapshot(timerRef(),snap=>{
  if(snap.metadata.hasPendingWrites||snap.metadata.fromCache||!snap.exists()||user?.uid!==uid||!isTimerSyncEnabled())return;
  timerSyncErrShown='';
  applyRemoteTimer(snap.data(),{fromLive:true});
 },err=>{
  timerUnsub=null;
  if(isPermDenied(err)){
   timerSyncUseDocFallback=true;
   if(!unsub&&syncReady)listen();
   void pullTimerFromFocusDoc();
   return;
  }
  reportTimerSyncError(err,'get',uid);
 });
}
function unlistenTimer(){if(timerUnsub){timerUnsub();timerUnsub=null}}
function reportFirestoreError(error,operationType,path){
 const u=fb?.auth?.currentUser;
 const errInfo={
  error:error instanceof Error?error.message:String(error),
  authInfo:{
   userId:u?.uid||null,
   email:u?.email||null,
   emailVerified:u?.emailVerified??null,
   isAnonymous:u?.isAnonymous??null,
   tenantId:u?.tenantId||null,
   providerInfo:(u?.providerData||[]).map(p=>({providerId:p.providerId,email:p.email}))
  },
  operationType,
  path
 };
 console.error('Firestore Error: ',JSON.stringify(errInfo));
 return errInfo;
}
function applyRemoteData(d,remoteRev,msg='Đã đồng bộ'){
 const localVols=typeof loadLocalAudioVols==='function'?loadLocalAudioVols(S?.cfg):{};
 const next=norm(d);
 if(typeof applyLocalAudioVols==='function')applyLocalAudioVols(next.cfg,localVols);
 else for(const k of CLOUD_IGNORED_CFG_KEYS){if(Number.isFinite(Number(S?.cfg?.[k])))next.cfg[k]=S.cfg[k]}
 S=next;
 lastRemoteDataSig=syncComparable(S);
 if(typeof safeStorageSet==='function')safeStorageSet(KEY,JSON.stringify(S));
 else try{localStorage.setItem(KEY,JSON.stringify(S))}catch(_){}
 syncMeta={uid:user?.uid||null,rev:remoteRev,dirty:false};saveSyncMeta();
 render('bg');remind();status(msg,'cloudCheck');
 if(user&&fb){
  if(isTimerSyncEnabled()){listenTimer();void pullTimer()}
  else unlistenTimer();
 }
}
async function hydrateRemoteDoc(rd,localState){
 const core=JSON.parse(rd.json);
 if(!core||core.v!==2||!core.shards||typeof core.shards!=='object'){
  return{state:norm(core),isLegacy:true,manifest:{}};
 }
 const remoteManifest=core.shards;
 const localShards=partitionFocusState(localState).shards;
 const shardDocs={};
 const missingIds=[];
 for(const [id,meta] of Object.entries(remoteManifest)){
  if(localShards[id]&&localShards[id].hash===meta?.h){
   shardDocs[id]=localShards[id];
  }else{
   missingIds.push(id);
  }
 }
 if(missingIds.length){
  if(missingIds.length<=8||typeof fb.F.getDocs!=='function'){
   const snaps=await Promise.all(missingIds.map(id=>typeof fb.F.getDocFromServer==='function'?fb.F.getDocFromServer(shardRef(id)):fb.F.getDoc(shardRef(id))));
   missingIds.forEach((id,i)=>{
    const sp=snaps[i];
    if(!sp.exists())throw new Error('Thiếu phân mảnh dữ liệu '+id);
    shardDocs[id]=sp.data();
   });
  }else{
   const qSnap=await fb.F.getDocs(shardsColRef());
   const found=new Map();
   qSnap.forEach(d=>found.set(d.id,d.data()));
   const stillMissing=[];
   for(const id of missingIds){
    if(found.has(id))shardDocs[id]=found.get(id);
    else stillMissing.push(id);
   }
   if(stillMissing.length){
    const snaps=await Promise.all(stillMissing.map(id=>typeof fb.F.getDocFromServer==='function'?fb.F.getDocFromServer(shardRef(id)):fb.F.getDoc(shardRef(id))));
    stillMissing.forEach((id,i)=>{
     const sp=snaps[i];
     if(!sp.exists())throw new Error('Thiếu phân mảnh dữ liệu '+id);
     shardDocs[id]=sp.data();
    });
   }
  }
 }
 return{state:reassembleFocusState(core,shardDocs),isLegacy:false,manifest:remoteManifest};
}
async function resolveFocusConflict(d,remoteRev){
 if(resolvingConflict||!user)return false;
 resolvingConflict=true;
 try{
  const r=await uiDialog({
   icon:'alert',title:'Xung đột đồng bộ',
   msg:'Trên thiết bị này có dữ liệu thay đổi khi chưa đồng bộ, khác với dữ liệu đang lưu trên đám mây.\n\nBạn nên tải dữ liệu từ đám mây về để tránh ghi đè nhầm dữ liệu máy khác.',
   ok:'Tải từ đám mây',cancel:false,extra:'Giữ bản máy này'
  });
  if(!user)return false;
  if(r&&r.__x){
   if(await uiConfirm('Ghi đè dữ liệu đám mây?','Dữ liệu trên đám mây (và các thiết bị khác) sẽ bị thay thế bằng dữ liệu hiện tại của thiết bị này.','Ghi đè','dg')){
    syncMeta={uid:user.uid,rev:remoteRev,dirty:true};saveSyncMeta();
    syncReady=true;
    return await push();
   }
  }
  applyRemoteData(d,remoteRev);
  syncReady=true;
  return true;
 }finally{resolvingConflict=false}
}
async function pushLegacyFallback(uid,legacyObj){
 const res=await fb.F.runTransaction(fb.db,async tx=>{
  const snap=await tx.get(ref());
  let remoteRev=0,existingTimer=null;
  if(snap.exists()){
   const rd=snap.data();
   remoteRev=Number.isFinite(Number(rd?.rev))?Number(rd.rev):0;
   if(syncMeta.uid!==uid||syncMeta.rev!==remoteRev)return{conflict:true,data:rd,remoteRev};
   existingTimer=extractDocTimer(rd);
  }
  const nextRev=remoteRev+1;
  const payloadObj=mergeDocTimerIntoObj(legacyObj,existingTimer);
  tx.set(ref(),{json:JSON.stringify(payloadObj),upd:S.upd,rev:nextRev,writer:CID});
  return{conflict:false,rev:nextRev};
 });
 return res;
}
async function commitLargeShardPlan(uid,part,coreJson,toWrite,toDelete,initialRemoteRev,docExists){
 let curRev=initialRemoteRev;
 if(!docExists){
  const shellCore={...part.core,shards:{}};
  curRev=1;
  await fb.F.setDoc(ref(),{json:JSON.stringify(shellCore),upd:S.upd,rev:curRev,writer:CID});
 }
 const nextRev=curRev+1;
 const ops=[];
 for(const [id,sh] of toWrite)ops.push({type:'set',id,sh});
 for(const id of toDelete)ops.push({type:'del',id});
 for(let i=0;i<ops.length;i+=400){
  const batch=fb.F.writeBatch(fb.db);
  for(const op of ops.slice(i,i+400)){
   if(op.type==='set'){
    batch.set(shardRef(op.id),{kind:op.sh.kind,items:op.sh.items,hash:op.sh.hash,rev:nextRev,writer:CID,updatedAt:fb.F.serverTimestamp()});
   }else{
    batch.delete(shardRef(op.id));
   }
  }
  await batch.commit();
 }
 await fb.F.setDoc(ref(),{json:coreJson,upd:S.upd,rev:nextRev,writer:CID});
 return{conflict:false,rev:nextRev};
}
async function push(_retry=0){
 if(!user||!fb||!syncReady||resolvingConflict)return false;
 const uid=user.uid;
 clearTimeout(saveT);saveT=0;
 const part=partitionFocusState(S),coreJson=JSON.stringify(mergeDocTimerIntoObj(part.core,null));
 const run=pushChain.catch(()=>{}).then(async()=>{
  if(typeof fb.F.runTransaction==='function'){
   try{
    return await fb.F.runTransaction(fb.db,async tx=>{
     const snap=await tx.get(ref());
     let remoteRev=0,prevManifest={},existingTimer=null;
     if(snap.exists()){
      const rd=snap.data();
      remoteRev=Number.isFinite(Number(rd?.rev))?Number(rd.rev):0;
      if(syncMeta.uid!==uid||syncMeta.rev!==remoteRev){
       return{conflict:true,data:rd,remoteRev};
      }
      existingTimer=extractDocTimer(rd);
      try{
       const prevCore=JSON.parse(rd.json||'{}');
       if(prevCore?.v>=2&&prevCore.shards&&typeof prevCore.shards==='object')prevManifest=prevCore.shards;
      }catch(_){}
     }
     const toWrite=[];
     for(const [id,sh] of Object.entries(part.shards)){
      if(prevManifest[id]?.h!==sh.hash)toWrite.push([id,sh]);
     }
     const toDelete=Object.keys(prevManifest).filter(id=>!part.shards[id]);
     if(1+toWrite.length+toDelete.length>450){
      return{needsChunked:true,toWrite,toDelete,remoteRev,docExists:snap.exists()};
     }
     const nextRev=remoteRev+1;
     const nextCoreJson=JSON.stringify(mergeDocTimerIntoObj(part.core,existingTimer));
     tx.set(ref(),{json:nextCoreJson,upd:S.upd,rev:nextRev,writer:CID});
     for(const [id,sh] of toWrite){
      tx.set(shardRef(id),{kind:sh.kind,items:sh.items,hash:sh.hash,rev:nextRev,writer:CID,updatedAt:fb.F.serverTimestamp()});
     }
     for(const id of toDelete){
      tx.delete(shardRef(id));
     }
     return{conflict:false,rev:nextRev};
    });
   }catch(err){
    const msg=String(err?.code||err?.message||'');
    if(/permission-denied/i.test(msg)){
     const legacyBase=norm(S);
     legacyBase.cfg=stripLocalAudioCfg(legacyBase.cfg);
     const legacyJson=JSON.stringify(legacyBase);
     if(legacyJson.length<=880000){
      console.warn('Shards subcollection denied, falling back to single-doc sync.');
      return await pushLegacyFallback(uid,legacyBase);
     }
    }
    throw err;
   }
  }
  const nextRev=(syncMeta.uid===uid?syncMeta.rev:0)+1;
  await fb.F.setDoc(ref(),{json:coreJson,upd:S.upd,rev:nextRev,writer:CID});
  return{conflict:false,rev:nextRev};
 }).then(async res=>{
  if(res?.needsChunked){
   return await commitLargeShardPlan(uid,part,coreJson,res.toWrite,res.toDelete,res.remoteRev,res.docExists);
  }
  return res;
 });
 pushChain=run;
 try{
  const res=await run;
  if(!user||user.uid!==uid)return false;
  if(res?.conflict){
   const prevRemoteSig=lastRemoteDataSig;
   const docTimer=extractDocTimer(res.data);
   if(docTimer&&timerSyncUseDocFallback&&isTimerSyncEnabled())applyRemoteTimer(docTimer,{fromLive:true});
   const hyd=await hydrateRemoteDoc(res.data,S);
   const remoteSig=syncComparable(hyd.state);
   lastRemoteDataSig=remoteSig;
   if(syncComparable(S)===remoteSig){
    syncMeta={uid,rev:res.remoteRev,dirty:false};saveSyncMeta();
    status('Đã đồng bộ','cloudCheck');
    return true;
   }
   if(prevRemoteSig&&remoteSig===prevRemoteSig&&_retry<2){
    syncMeta={uid,rev:res.remoteRev,dirty:true};saveSyncMeta();
    return await push(_retry+1);
   }
   return await resolveFocusConflict(hyd.state,res.remoteRev);
  }
  lastRemoteDataSig=syncComparable(S);
  syncMeta={uid,rev:res?.rev??syncMeta.rev+1,dirty:false};saveSyncMeta();
  status('Đã đồng bộ','cloudCheck');
  return true;
 }catch(e){reportFirestoreError(e,'write',user?'focus/'+user.uid:'focus');status('Lỗi đồng bộ','cloudOff');return false}
}
async function pull(){
 if(!user||!fb||resolvingConflict)return false;
 const uid=user.uid;
 try{
  const r=typeof fb.F.getDocFromServer==='function'?await fb.F.getDocFromServer(ref()):await fb.F.getDoc(ref());
  if(!user||user.uid!==uid)return false;
  if(!r.exists()){
   if(r.metadata?.fromCache){status('Ngoại tuyến','cloudOff');return false}
   syncReady=true;
   if(hasFocusData(S)||syncMeta.dirty){
    syncMeta={uid,rev:0,dirty:true};saveSyncMeta();
    await push();
   }else{
    lastRemoteDataSig=syncComparable(S);
    syncMeta={uid,rev:0,dirty:false};saveSyncMeta();
    status('Đã đồng bộ','cloudCheck');
   }
   return true;
  }
  const rd=r.data(),remoteRev=Number.isFinite(Number(rd.rev))?Number(rd.rev):0;
  const docTimer=extractDocTimer(rd);
  const hyd=await hydrateRemoteDoc(rd,S);
  if(!user||user.uid!==uid)return false;
  const d=hyd.state;
  lastRemoteDataSig=syncComparable(d);
  if(docTimer&&timerSyncUseDocFallback&&isTimerSyncEnabled())applyRemoteTimer(docTimer,{fromLive:false});
  const scheduleLegacyUpgrade=()=>{
   if(hyd.isLegacy&&Object.keys(partitionFocusState(S).shards).length>0){
    setTimeout(()=>{if(user?.uid===uid&&syncReady&&!resolvingConflict&&!syncMeta.dirty){syncMeta={uid,rev:remoteRev,dirty:true};saveSyncMeta();void push()}},1200);
   }
  };
  if(syncComparable(S)===lastRemoteDataSig){
   syncMeta={uid,rev:remoteRev,dirty:false};saveSyncMeta();
   syncReady=true;status('Đã đồng bộ','cloudCheck');
   scheduleLegacyUpgrade();
   return true;
  }
  if(!syncMeta.dirty||!hasFocusData(S)){
   applyRemote(d,remoteRev);
   syncReady=true;
   scheduleLegacyUpgrade();
   return true;
  }
  if(syncMeta.uid===uid&&syncMeta.rev===remoteRev&&remoteRev>0){
   syncReady=true;
   return await push();
  }
  await resolveFocusConflict(d,remoteRev);
  return true;
 }catch(e){reportFirestoreError(e,'get',user?'focus/'+user.uid:'focus');syncReady=false;status('Lỗi Firestore','cloudOff');return false}
}
let fbPromise=null,lastCloudErr='';
async function testFirestoreConnection(){
 if(!fb)return;
 try{
  await fb.F.getDocFromServer(fb.F.doc(fb.db,'test','connection'));
 }catch(error){
  if(error instanceof Error&&error.message.includes('the client is offline')){
   console.error('Please check your Firebase configuration.');
  }
 }
}
async function loadFocusFirebaseConfig(){
 try{
  const r=await fetch('/api/firebase-config',{cache:'no-store'});
  if(r.ok){
   const d=await r.json();
   if(d?.configured&&d.config?.apiKey)return d.config;
  }
 }catch(_){}
 for(const p of ['./firebase-applet-config.json','../firebase-applet-config.json','/firebase-applet-config.json']){
  try{
   const r=await fetch(p,{cache:'no-store'});
   if(r.ok){
    const d=await r.json();
    if(d?.apiKey)return d;
   }
  }catch(_){}
 }
 return null;
}
function cloudInit(){
 if(fbPromise)return fbPromise;
 fbPromise=(async()=>{
  lastCloudErr='';
  try{
   if(!CFG){
    CFG=await loadFocusFirebaseConfig();
    if(!CFG?.apiKey){lastCloudErr='Chưa tìm thấy cấu hình Firebase.';status('Ngoại tuyến','cloudOff');return}
   }
   const b='https://www.gstatic.com/firebasejs/13.4.0/',[A_,Au,F]=await Promise.all([import(b+'firebase-app.js'),import(b+'firebase-auth.js'),import(b+'firebase-firestore.js')]);
   const app=A_.getApps().length?A_.getApp():A_.initializeApp(CFG);
   const db=CFG.firestoreDatabaseId?F.getFirestore(app,CFG.firestoreDatabaseId):F.getFirestore(app);
   fb={Au,F,auth:Au.getAuth(app),db};
   void testFirestoreConnection();
   Au.onAuthStateChanged(fb.auth,u=>{
    user=u;syncReady=false;clearTimeout(saveT);saveT=0;unlisten();unlistenTimer();
    status(u?(u.displayName||'Đã đăng nhập').split(' ').pop():'Đăng nhập',u?'cloud':'cloud');
    if(u){
     resetTimerSyncMetaForUser(u.uid);
     pull().then(ok=>{if(ok)listen()});
     if(isTimerSyncEnabled()){listenTimer();void pullTimer()}
    }else{
     timerSyncUseDocFallback=false;lastDocTimerPayload=null;lastRemoteDataSig='';timerSyncErrShown='';
    }
    if(typeof renderPomo==='function')renderPomo();
   });
  }catch(e){
   fb=null;
   lastCloudErr=e?.message||String(e||'');
   console.error('Firebase init failed:',e);
   status('Ngoại tuyến','cloudOff');
  }
 })();
 return fbPromise;
}
/* Đồng bộ thời gian thực: nghe thay đổi từ thiết bị / tab khác, không cần tải lại trang */
let unsub=null,rtT=0,listenSeq=0;
function listen(){
 if(unsub||!fb||!user||!syncReady)return;
 const uid=user.uid;
 unsub=fb.F.onSnapshot(ref(),async snap=>{
  if(snap.metadata.hasPendingWrites||snap.metadata.fromCache||!snap.exists()||resolvingConflict||user?.uid!==uid)return;
  const rd=snap.data();
  const remoteRev=Number.isFinite(Number(rd.rev))?Number(rd.rev):0;
  if(rd.writer===CID&&remoteRev<=syncMeta.rev)return;
  const docTimer=extractDocTimer(rd);
  if(docTimer&&(timerSyncUseDocFallback||!timerUnsub)&&isTimerSyncEnabled()){
   applyRemoteTimer(docTimer,{fromLive:true});
  }
  const seq=++listenSeq;
  let hyd;
  try{hyd=await hydrateRemoteDoc(rd,S)}catch(e){reportFirestoreError(e,'get','focus/'+uid);return}
  if(seq!==listenSeq||user?.uid!==uid||resolvingConflict)return;
  const d=hyd.state;
  const dSig=syncComparable(d);
  if(syncComparable(S)===dSig){
   lastRemoteDataSig=dSig;
   syncMeta={uid,rev:Math.max(syncMeta.rev,remoteRev),dirty:false};saveSyncMeta();
   status('Đã đồng bộ','cloudCheck');return;
  }
  if(syncMeta.dirty&&lastRemoteDataSig&&dSig===lastRemoteDataSig){
   syncMeta={uid,rev:Math.max(syncMeta.rev,remoteRev),dirty:true};saveSyncMeta();
   return;
  }
  lastRemoteDataSig=dSig;
  if(remoteRev>syncMeta.rev||(!remoteRev&&d.upd>S.upd)){
   if(!syncMeta.dirty)applyRemote(d,remoteRev);
   else void resolveFocusConflict(d,remoteRev);
  }
 },err=>{unsub=null;reportFirestoreError(err,'get',user?'focus/'+user.uid:'focus');status('Mất kết nối','cloudOff')});
}
function unlisten(){listenSeq++;if(unsub){unsub();unsub=null}unlistenTimer()}
function applyRemote(d,remoteRev=syncMeta.rev){
 const a=document.activeElement,typing=a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!a.closest('dialog');
 if(typing||(typeof isPtrBusy==='function'&&isPtrBusy())){clearTimeout(rtT);rtT=setTimeout(()=>applyRemote(d,remoteRev),1500);return}
 if(syncMeta.dirty&&hasFocusData(S)){void resolveFocusConflict(d,remoteRev);return}
 applyRemoteData(d,remoteRev);
}
let _stT=0;
function applyStorageUpdate(raw){
 if(typeof isPtrBusy==='function'&&isPtrBusy()){clearTimeout(_stT);_stT=setTimeout(()=>applyStorageUpdate(raw),1200);return}
 try{const d=norm(JSON.parse(raw));if(typeof applyLocalAudioVols==='function')applyLocalAudioVols(d.cfg);syncMeta=loadSyncMeta();if(d.upd>S.upd){S=d;render('bg');remind()}}catch(_){}
}
addEventListener('storage',e=>{
 if(e.key===KEY&&e.newValue){applyStorageUpdate(e.newValue)}
 if(typeof LOCAL_VOL_KEY!=='undefined'&&e.key===LOCAL_VOL_KEY&&e.newValue){try{if(typeof applyLocalAudioVols==='function')applyLocalAudioVols(S.cfg);if(typeof FocusSound!=='undefined')FocusSound?.syncAmbient?.()}catch(_){}}
 if(e.key===KEY+'-p'&&e.newValue&&typeof P!=='undefined'){
  try{
   const np=JSON.parse(e.newValue);
   if(np&&typeof np==='object'){
    const mode=np.mode==='b'?'b':'f';
    const tot=Number.isFinite(Number(np.tot))&&Number(np.tot)>0?Math.min(10800,Math.round(Number(np.tot))):P.tot;
    const rawL=Number(np.left);
    const lft=Number.isFinite(rawL)&&rawL>=0?Math.min(10800,Math.round(rawL)):P.left;
    const end=Number.isFinite(Number(np.end))&&Number(np.end)>0?Math.round(Number(np.end)):0;
    const run=!!np.run&&end>0;
    Object.assign(P,{mode,run,end:run?end:0,left:lft,tot,tid:np.tid?String(np.tid):null,taskTitle:typeof np.taskTitle==='string'?np.taskTitle:'',sid:typeof np.sid==='string'?np.sid:'',remoteOwner:typeof np.remoteOwner==='string'?np.remoteOwner:'',st:Number.isFinite(Number(np.st))&&Number(np.st)>0?Math.round(Number(np.st)):0,lng:false});
    if(typeof renderPomo==='function')renderPomo();
    if(typeof FocusSound!=='undefined')FocusSound?.syncAmbient?.();
   }
  }catch(_){}
 }
});
function cloudSave(){if(!user||!fb||!syncReady||resolvingConflict)return;clearTimeout(saveT);saveT=setTimeout(()=>{void push()},900)}
async function cloudBtn(){
 if(!fb){fbPromise=null;await cloudInit();}
 if(!fb){toast(lastCloudErr?'Chưa kết nối được Firebase ('+lastCloudErr+')':'Chưa kết nối được dịch vụ đồng bộ Firebase. Dữ liệu vẫn đang lưu trên máy.','warn',4800);return}
 try{
  if(user){
   if(await uiConfirm('Đăng xuất khỏi đồng bộ?','Dữ liệu vẫn còn trên máy này, chỉ ngừng đồng bộ lên đám mây.','Đăng xuất')){
    if(syncReady&&syncMeta.dirty&&!(await push()))return;
    unlisten();syncReady=false;await fb.Au.signOut(fb.auth);
   }
  }else if(window.FocusDesktop?.signInWithGoogle||window.FocusAndroid?.signInWithGoogle){
   status('Chờ trình duyệt...','cloud');
   const r=window.FocusDesktop?.signInWithGoogle
    ?await window.FocusDesktop.signInWithGoogle()
    :await new Promise(res=>{
     const nonce=Math.random().toString(36).slice(2)+Date.now().toString(36);
     const done=val=>{delete window.__focusAndroidAuthResult;res(val)};
     window.__focusAndroidAuthResult=done;
     const ok=window.FocusAndroid.signInWithGoogle(nonce);
     if(ok===false)done({ok:false,error:'open_browser_failed'});
    });
   if(!r||!r.ok){
    status('Đăng nhập','cloud');
    if(!r?.cancelled){
     toast(r?.error==='auth/timeout'?'Hết thời gian chờ đăng nhập từ trình duyệt.':'Không đăng nhập được ('+(r?.error||'thử lại')+')','err',4800);
    }
    return;
   }
   const cred=fb.Au.GoogleAuthProvider.credential(r.idToken||null,r.accessToken||null);
   await fb.Au.signInWithCredential(fb.auth,cred);
  }else{
   const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await fb.Au.signInWithPopup(fb.auth,p);
  }
 }catch(e){
  status(user?(user.displayName||'Đã đăng nhập').split(' ').pop():'Đăng nhập','cloud');
  if(e?.code==='auth/unauthorized-domain'){
   const host=location.hostname||location.origin;
   void uiDialog({
    icon:'alert',kind:'warn',title:'Tên miền chưa được cấp phép đăng nhập',
    msg:`Firebase dự án "${CFG?.projectId||''}" chưa cho phép đăng nhập Google từ tên miền "${host}".\n\nHãy vào Firebase Console → Authentication → Settings → Authorized domains và thêm "${host}" vào danh sách (hoặc mở app qua URL AI Studio đã cấp phép).`,
    cancel:false,ok:'Đã hiểu'
   });
  }else if(e&&e.code&&!/popup-closed|cancelled-popup/.test(e.code)){
   toast('Không đăng nhập được ('+e.code.replace('auth/','')+')','err',4800);
  }
 }
}

const setDt=()=>{$('#dt').textContent=new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})};setDt();
const _swPath=/\/focus\//.test(location.pathname)?'focus-sw.js':'sw.js';
navigator.serviceWorker?.register(_swPath,{updateViaCache:'none'}).catch(()=>{});render();cloudInit();setTimeout(remind,1500);setTimeout(()=>{if(S.gs)gSync(true)},2500);setInterval(()=>{if(S.gs&&!document.hidden)gSync(true)},9e4);

/* Thanh thời gian hiện tại + qua ngày: tự cập nhật mỗi 15 giây, không cần tải lại */
let lastDay=dstr();
function tickClock(){const n=new Date(),m=n.getHours()*60+n.getMinutes();$$('.tl .now, .wkc-now').forEach(el=>el.style.top=m+'px');
 if(dstr()!==lastDay){const was=day===lastDay;lastDay=dstr();if(was)day=lastDay;setDt();render('bg')}}
setInterval(tickClock,15000);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(saveT&&syncReady&&user&&syncMeta.dirty)void push();if(timerSyncMeta.dirty&&user&&fb&&isTimerSyncEnabled())void pushTimer({reason:'flush'})}
 else{tickClock();if(user&&fb){void pull().then(ok=>{if(ok)listen()});if(isTimerSyncEnabled()){listenTimer();void pullTimer()}}if(S.gs)gSync(true)}
});
addEventListener('pagehide',()=>{if(saveT&&syncReady&&user&&syncMeta.dirty)void push();if(timerSyncMeta.dirty&&user&&fb&&isTimerSyncEnabled())void pushTimer({reason:'flush'})});
addEventListener('online',()=>{if(user&&fb){void pull().then(ok=>{if(ok)listen()});if(isTimerSyncEnabled()){listenTimer();void pullTimer()}}if(S.gs)gSync(true)});

/* Cài đặt như một ứng dụng (PWA) */
let dip=null;const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
 isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const instBtn=()=>{const b=$('#inst');if(b)b.hidden=standalone()||!(dip||isIOS)};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e;instBtn()});
addEventListener('appinstalled',()=>{dip=null;instBtn()});
A.install=async()=>{if(dip){dip.prompt();try{await dip.userChoice}catch(e){}dip=null;instBtn()}else uiDialog({icon:'info',title:'Cài đặt trên iPhone / iPad',msg:'Bấm nút Chia sẻ (hình vuông có mũi tên) ở thanh công cụ Safari, rồi chọn “Thêm vào MH chính”.',cancel:false,ok:'Đã hiểu'})};
instBtn();
{const du=$('#deskUpd');if(du)du.hidden=!window.FocusDesktop?.isDesktop}
A.deskupd=()=>{if(window.FocusDesktop?.checkForUpdates)void window.FocusDesktop.checkForUpdates();else location.reload()};

/* Cầu nối đăng nhập Google qua trình duyệt thật cho Focus Desktop */
{
 const qp=new URLSearchParams(location.search);
 const port=Number(qp.get('port')),nonce=qp.get('nonce'),isAnd=qp.get('android')==='1';
 if(qp.get('desktop_auth')==='1'&&nonce&&!window.FocusDesktop?.isDesktop&&!window.FocusAndroid?.isAndroid&&(isAnd||(Number.isInteger(port)&&port>=1024&&port<=65535))){
  const appLabel=isAnd?'Focus Android':'Focus Desktop';
  const box=document.createElement('div');
  box.className='desk-auth';
  box.innerHTML=`<div class="desk-auth-c">
   <div class="desk-auth-h"><img src="/focus/focus-icon.svg" alt="" width="34" height="34"><h2>Đăng nhập ${appLabel}</h2></div>
   <p id="deskAuthMsg">Bấm nút bên dưới để đăng nhập Google bằng trình duyệt này, sau đó ứng dụng Focus sẽ tự động đồng bộ.</p>
   <button type="button" class="desk-auth-b" id="deskAuthBtn">Đăng nhập bằng Google</button>
   <p class="desk-auth-s" id="deskAuthSub">Google yêu cầu đăng nhập qua trình duyệt chuẩn (Chrome / Edge) để bảo mật.</p>
  </div>`;
  document.body.appendChild(box);
  const btn=$('#deskAuthBtn'),msgEl=$('#deskAuthMsg'),subEl=$('#deskAuthSub');
  const sendTokens=async payload=>{
   if(isAnd){
    const q=new URLSearchParams({nonce:payload.nonce||'',idToken:payload.idToken||'',accessToken:payload.accessToken||''});
    location.href='focusapp://auth-callback?'+q.toString();
    return true;
   }
   const cbUrl=`http://127.0.0.1:${port}/auth-callback`;
   try{
    const resp=await fetch(cbUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    if(resp.ok)return true;
   }catch(_){}
   const f=document.createElement('form');
   f.method='POST';f.action=cbUrl;f.style.display='none';
   for(const [k,v] of Object.entries(payload)){
    const inp=document.createElement('input');inp.type='hidden';inp.name=k;inp.value=String(v??'');f.appendChild(inp);
   }
   document.body.appendChild(f);f.submit();return 'form';
  };
  btn.addEventListener('click',async()=>{
   btn.disabled=true;btn.textContent='Đang mở Google...';
   try{
    await cloudInit();
    if(!fb)throw new Error('Không kết nối được Firebase.');
    const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
    const res=await fb.Au.signInWithPopup(fb.auth,p);
    const cred=fb.Au.GoogleAuthProvider.credentialFromResult(res);
    if(!cred||(!cred.idToken&&!cred.accessToken))throw new Error('Không lấy được mã xác thực Google.');
    btn.textContent='Đang chuyển về Focus...';
    const sent=await sendTokens({nonce,idToken:cred.idToken||'',accessToken:cred.accessToken||''});
    if(sent===true){
     msgEl.textContent='Đăng nhập thành công! Bạn có thể quay lại ứng dụng Focus.';
     subEl.textContent='Phiên đăng nhập đã được chuyển sang ứng dụng.';
     btn.hidden=true;
     history.replaceState(null,'',location.pathname);
     if(!isAnd)setTimeout(()=>{try{window.close()}catch(_){}},1200);
    }
   }catch(e){
    btn.disabled=false;btn.textContent='Thử đăng nhập lại bằng Google';
    if(e&&e.code&&/popup-closed|cancelled-popup/.test(e.code)){
     subEl.textContent='Bạn đã đóng cửa sổ chọn tài khoản. Bấm nút trên để thử lại.';
    }else if(e?.code==='auth/unauthorized-domain'){
     const host=location.hostname||location.origin;
     subEl.textContent=`Tên miền "${host}" chưa có trong Authorized domains của Firebase (${CFG?.projectId||''}). Hãy thêm "${host}" trong Firebase Console → Authentication → Settings → Authorized domains.`;
    }else{
     subEl.textContent='Lỗi: '+(e?.code?e.code.replace('auth/',''):e?.message||'Không đăng nhập được');
    }
   }
  });
 }
}

/* Mở app từ nút trên thông báo khi trang đã đóng */
{const q=new URLSearchParams(location.search).get('pomo');if(q){history.replaceState(null,'',location.pathname);setTimeout(()=>pomoCmd(q),900)}}
