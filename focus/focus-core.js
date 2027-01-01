'use strict';
/* focus-core.js — Dữ liệu, tiện ích, bộ icon SVG tự code, bộ lọc, tên hiển thị.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
if(typeof window!=='undefined'&&(window.__FocusAndroidNative||window.FocusAndroid?.isAndroid)&&typeof document!=='undefined')document.documentElement.classList.add('apk');
const pad=n=>String(n).padStart(2,'0'),ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dstr=(o=0)=>{const d=new Date();d.setDate(d.getDate()+o);return ds(d)},toD=s=>new Date(s+'T00:00:00');
const uid=()=>Math.random().toString(36).slice(2,9),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- Bộ icon SVG tự code (không dùng emoji hệ thống) ---------- */
const ICO={
  logo:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/>',
  sunrise:'<path d="M12 2v4M4.93 10.93l1.41 1.41M2 18h20M19.07 10.93l-1.41 1.41M16 18a4 4 0 0 0-8 0"/>',
  calendarDays:'<rect x="3" y="4" width="18" height="18" rx="2.5"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
  calendar:'<rect x="3" y="4" width="18" height="18" rx="2.5"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  layers:'<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  checkCircle:'<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>',
  grid:'<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  timer:'<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  barChart:'<path d="M18 20V10M12 20V4M6 20v-6"/>',
  hash:'<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>',
  flame:'<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  arrowUpRight:'<path d="M7 17 17 7M7 7h10v10"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  bellOff:'<path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><line x1="2" x2="22" y1="2" y2="22"/>',
  cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  cloudCheck:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><path d="m9.5 14 2 2 4-4"/>',
  cloudOff:'<path d="M22 2 2 22"/><path d="M17.5 19H9a7 7 0 0 1-5.84-10.85"/><path d="M10.4 5.18A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 2.9 7.93"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  more:'<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  trash:'<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  play:'<path d="M7.6 5.8 18.2 12 7.6 18.2Z" fill="currentColor" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>',
  pause:'<rect x="6.4" y="5" width="3.8" height="14" rx="1.4" fill="currentColor" stroke="none"/><rect x="13.8" y="5" width="3.8" height="14" rx="1.4" fill="currentColor" stroke="none"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  maximize:'<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  clock:'<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  repeat:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  subtasks:'<path d="M3 6h18M3 12h12M3 18h12"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/>',
  chevronLeft:'<path d="m15 18-6-6 6-6"/>',
  chevronRight:'<path d="m9 18 6-6-6-6"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  skip:'<path d="M5.6 6 14.6 12 5.6 18Z" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M19 5.8v12.4" stroke-width="2.6"/>',
  coffee:'<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" x2="6" y1="2" y2="4"/><line x1="10" x2="10" y1="2" y2="4"/><line x1="14" x2="14" y1="2" y2="4"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  alert:'<path d="m10.29 3.86-8.18 14.14A2 2 0 0 0 3.84 21h16.32a2 2 0 0 0 1.73-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
  tag:'<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.2"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.7-1.7"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 17.5h.01"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  pip:'<rect x="3" y="4" width="18" height="15" rx="2.5"/><rect x="11.5" y="11" width="7" height="5" rx="1.2" fill="currentColor"/>',
  copy:'<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  flag:'<path d="M5 22V4M5 4h11l-2 4 2 4H5"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  chevronDown:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m5 12 5 5 9-9"/>',
  sort:'<path d="m3 8 4-4 4 4"/><path d="M7 4v16"/><path d="m21 16-4 4-4-4"/><path d="M17 20V4"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/>',
  filter:'<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  archive:'<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
  fileText:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/>',
  volume2:'<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  volumeX:'<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>'
};
const ic=(k,c='')=>`<svg class="ic${c?' '+c:''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]||''}</svg>`;

/* Dropdown tùy chỉnh (thay <select> gốc của trình duyệt): opts=[[giá trị, nhãn đã esc, metaHtml?],...] */
const dd=o=>{const cur=o.opts.find(x=>x[0]!=='__sep__'&&String(x[0])===String(o.val)),hasVal=!!(cur&&cur[0]!==''),lb=hasVal?cur[1]:(o.ph||(cur?cur[1]:'')),curMeta=hasVal&&cur[2]?cur[2]:'';
 return `<div class="dd ${o.up?'up':''} ${o.dis?'dis':''} ${o.cls||''}" data-dd="${o.key}"><button type="button" class="dd-b ${hasVal?'':'empty'}" data-a="ddt" ${o.dis?'disabled':''}><span class="dd-t">${lb}</span>${curMeta}${ic('chevronDown')}</button><div class="dd-m" role="listbox">${o.opts.map(([v,n,m])=>{if(v==='__sep__')return `<div class="dd-sep" role="presentation">${n}</div>`;const on=String(v)===String(o.val);return `<button type="button" class="dd-o ${on?'on':''}" role="option" aria-selected="${on}" data-a="ddo" data-id="${esc(v)}"><span class="dd-t">${n}</span>${m||''}${on?ic('check'):''}</button>`}).join('')}</div></div>`};

const KEY='focus-v1',SYNC_KEY=KEY+'-sync',TIMER_SYNC_KEY=KEY+'-psync',LOCAL_VOL_KEY=KEY+'-vol',LOCAL_VOL_KEYS=['vol','ambientVol','ambientBreakVol'];let CFG=null;
const q12WeekMonday=d=>{const x=typeof d==='string'?toD(d):new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
const q12QuarterBounds=(y,q)=>{
 const yr=Math.max(2000,Math.min(2100,+y||new Date().getFullYear())),qn=Math.max(1,Math.min(4,+q||1)),sm=(qn-1)*3;
 const calS=new Date(yr,sm,1),calE=new Date(yr,sm+3,0);
 const firstMon=q12WeekMonday(calS),thu1=new Date(firstMon);thu1.setDate(thu1.getDate()+3);
 if(thu1<calS)firstMon.setDate(firstMon.getDate()+7);
 const lastMon=q12WeekMonday(calE),thu2=new Date(lastMon);thu2.setDate(thu2.getDate()+3);
 if(thu2>calE)lastMon.setDate(lastMon.getDate()-7);
 const lastSun=new Date(lastMon);lastSun.setDate(lastSun.getDate()+6);
 return{y:yr,q:qn,start:ds(firstMon),end:ds(lastSun),name:`Quý ${qn} / ${yr}`};
};
const q12CalQuarter=ymd=>{const d=/^\d{4}-\d{2}-\d{2}$/.test(ymd||'')?toD(ymd):new Date();const mon=q12WeekMonday(d),thu=new Date(mon);thu.setDate(thu.getDate()+3);return q12QuarterBounds(thu.getFullYear(),Math.floor(thu.getMonth()/3)+1)};
const q12AutoName=ymd=>q12CalQuarter(ymd).name;
const q12LegacyStdMatch=(s,e)=>{const m=/^(\d{4})-(01|04|07|10)-01$/.exec(s||'');if(!m)return null;const yr=+m[1],qn=({'01':1,'04':2,'07':3,'10':4})[m[2]],le=ds(new Date(yr,qn*3,0));return(!e||e===le)?q12QuarterBounds(yr,qn):null};
const normQ12=q=>{
 const raw=q&&typeof q==='object'?q:{};
 const curQ=q12CalQuarter();
 const cs=Array.isArray(raw.cycles)&&raw.cycles.length?raw.cycles.map((c,i)=>{
  const isBlankLegacy=raw.cycles.length===1&&c?.id==='c1'&&!c?.end&&!(c?.goals?.length)&&!(c?.actions?.length)&&!(c?.review?.win||c?.review?.lesson||c?.review?.nextFocus);
  if(isBlankLegacy){
   return {id:'c1',name:curQ.name,start:curQ.start,end:curQ.end,status:c?.status==='archived'?'archived':'active',closedAt:/^\d{4}-\d{2}-\d{2}$/.test(c?.closedAt||'')?c.closedAt:'',sort:'auto',review:{win:'',lesson:'',nextFocus:''},goals:[],actions:[]};
  }
  const rawStart=/^\d{4}-\d{2}-\d{2}$/.test(c?.start||'')?c.start:curQ.start;
  const rawEnd=/^\d{4}-\d{2}-\d{2}$/.test(c?.end||'')?c.end:'';
  const legacyUp=q12LegacyStdMatch(rawStart,rawEnd);
  const start=legacyUp?legacyUp.start:rawStart;
  const end=legacyUp?legacyUp.end:rawEnd;
  const isManual=c?.sort==='manual';
  return {
   id:String(c?.id||'c'+(i+1)),
   name:String(c?.name||q12AutoName(start)),
   start,
   end,
   status:c?.status==='archived'?'archived':'active',
   closedAt:/^\d{4}-\d{2}-\d{2}$/.test(c?.closedAt||'')?c.closedAt:'',
   sort:isManual?'manual':'auto',
   review:{win:String(c?.review?.win||''),lesson:String(c?.review?.lesson||''),nextFocus:String(c?.review?.nextFocus||'')},
   goals:Array.isArray(c?.goals)?c.goals.map(g=>({id:String(g?.id||uid()),title:String(g?.title||''),target:String(g?.target||''),icon:String(g?.icon||''),c:String(g?.c||'#4466f2'),status:['todo','doing','done','paused'].includes(g?.status)?g.status:'doing',start:/^\d{4}-\d{2}-\d{2}$/.test(g?.start||'')?g.start:'',end:/^\d{4}-\d{2}-\d{2}$/.test(g?.end||'')?g.end:''})):[],
   actions:Array.isArray(c?.actions)?c.actions.map(a=>{const est=Math.round(+a?.est||0);return {id:String(a?.id||uid()),t:String(a?.t||''),l:a?.l&&a.l!=='inbox'?String(a.l):'inbox',gid:String(a?.gid||''),wk:Math.max(1,Math.min(26,Math.round(+a?.wk||1))),done:!!a?.done,tid:a?.tid?String(a.tid):'',...(est>0?{est:Math.max(15,Math.min(480,est))}:{}),...(isManual&&Number.isFinite(a?.ord)?{ord:a.ord}:{})}}):[]
  };
 }):[{id:'c1',name:curQ.name,start:curQ.start,end:curQ.end,status:'active',closedAt:'',sort:'auto',review:{win:'',lesson:'',nextFocus:''},goals:[],actions:[]}];
 const cur=cs.some(c=>c.id===raw.cur)?raw.cur:cs[0].id;
 return {cur,cycles:cs};
};
const norm=s=>{const base={tasks:[],blocks:[],log:[],cfg:{f:25},lists:[{id:'inbox',n:'Hộp thư',c:'#4466f2'}],upd:0,...s};delete base._liveTimer;if(typeof normSoundCfg==='function')base.cfg=normSoundCfg(base.cfg);base.q12=normQ12(base.q12);return base};
const safeStorageSet=(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){console.warn('localStorage write failed:',e);return false}};
const loadLocalAudioVols=(fbCfg)=>{
 try{
  const raw=localStorage.getItem(LOCAL_VOL_KEY);
  const parsed=raw?JSON.parse(raw):null;
  const out={};
  for(const k of LOCAL_VOL_KEYS){
   const n=Number(parsed?.[k]??fbCfg?.[k]);
   if(Number.isFinite(n))out[k]=Math.max(0,Math.min(100,Math.round(n)));
  }
  return out;
 }catch{return{}}
};
const applyLocalAudioVols=(cfg,srcVols)=>{
 if(!cfg||typeof cfg!=='object')return cfg;
 const v=srcVols||loadLocalAudioVols(cfg);
 for(const k of LOCAL_VOL_KEYS){
  if(Number.isFinite(Number(v?.[k])))cfg[k]=Math.max(0,Math.min(100,Math.round(Number(v[k]))));
 }
 return cfg;
};
let S=norm(JSON.parse(localStorage.getItem(KEY)||'{}'));
(()=>{
 const hasLocal=localStorage.getItem(LOCAL_VOL_KEY)!=null;
 const vols=loadLocalAudioVols(S.cfg);
 applyLocalAudioVols(S.cfg,vols);
 if(!hasLocal&&Object.keys(vols).length)safeStorageSet(LOCAL_VOL_KEY,JSON.stringify(vols));
})();
const loadSyncMeta=()=>{try{const r=JSON.parse(localStorage.getItem(SYNC_KEY)||'null');return{uid:typeof r?.uid==='string'?r.uid:null,rev:Number.isFinite(r?.rev)?r.rev:0,dirty:!!r?.dirty}}catch{return{uid:null,rev:0,dirty:false}}};
let syncMeta=loadSyncMeta();
const saveSyncMeta=()=>{safeStorageSet(SYNC_KEY,JSON.stringify(syncMeta))};
const markSyncDirty=()=>{if(!syncMeta.dirty){syncMeta.dirty=true;saveSyncMeta()}};
const loadTimerSyncMeta=()=>{try{const r=JSON.parse(localStorage.getItem(TIMER_SYNC_KEY)||'null');return{uid:typeof r?.uid==='string'?r.uid:null,seq:Number.isFinite(r?.seq)?r.seq:0,lastDoneSid:typeof r?.lastDoneSid==='string'?r.lastDoneSid:'',dirty:!!r?.dirty}}catch{return{uid:null,seq:0,lastDoneSid:'',dirty:false}}};
let timerSyncMeta=loadTimerSyncMeta();
const saveTimerSyncMeta=()=>{safeStorageSet(TIMER_SYNC_KEY,JSON.stringify(timerSyncMeta))};
let P=(()=>{let r={};try{const p=JSON.parse(localStorage.getItem(KEY+'-p')||'{}');if(p&&typeof p==='object')r=p}catch(_){}const baseTot=Math.max(60,(Math.round(+S.cfg.f)||25)*60);const mode=r.mode==='b'?'b':'f';const tot=Number.isFinite(Number(r.tot))&&Number(r.tot)>0?Math.min(10800,Math.round(Number(r.tot))):0;const rawLeft=Number(r.left);const lft=Number.isFinite(rawLeft)&&rawLeft>=0?Math.min(10800,Math.round(rawLeft)):(tot||baseTot);const end=Number.isFinite(Number(r.end))&&Number(r.end)>0?Math.round(Number(r.end)):0;const run=!!r.run&&end>0;return{mode,run,end:run?end:0,left:lft,tot,tid:r.tid?String(r.tid):null,taskTitle:typeof r.taskTitle==='string'?r.taskTitle:'',sid:typeof r.sid==='string'?r.sid:'',remoteOwner:typeof r.remoteOwner==='string'?r.remoteOwner:'',st:Number.isFinite(Number(r.st))&&Number(r.st)>0?Math.round(Number(r.st)):0,lng:false}})();
const _initV=new URLSearchParams(location.search).get('view');
let view=['plan','today','quarter','pomo','stats','habit'].includes(_initV)?_initV:(_initV==='matrix'?'today':'plan'),flt='all',tmode=_initV==='matrix'?'matrix':'list',ptab='tl',mquad=0,sel=null,selPane='l',selPos=null,selFocus=false,cm=0,cmode='d',day=dstr(),pick=null,dctx=null,wkRailOpen=null,wkRailTab='';
let rmT=0;const saveLocalAudioVols=(cfg=S?.cfg)=>{const v={};for(const k of LOCAL_VOL_KEYS){const n=Number(cfg?.[k]);if(Number.isFinite(n))v[k]=Math.max(0,Math.min(100,Math.round(n)))}safeStorageSet(LOCAL_VOL_KEY,JSON.stringify(v));if(S&&typeof S==='object')safeStorageSet(KEY,JSON.stringify(S))};
const save=q=>{S.upd=Date.now();safeStorageSet(KEY,JSON.stringify(S));markSyncDirty();cloudSave();clearTimeout(rmT);rmT=setTimeout(remind,800);if(!q&&S.gs){clearTimeout(gT);gT=setTimeout(()=>gSync(true),4000)}};
const pSave=(opts)=>{const o=typeof opts==='string'?{reason:opts}:(opts||{});safeStorageSet(KEY+'-p',JSON.stringify(P));if(!o.localOnly&&typeof cloudTimerSave==='function')cloudTimerSave(o.reason||'sync',o)};
const task=id=>S.tasks.find(t=>t.id===id),fmt=m=>m>=60?Math.floor(m/60)+'g'+pad(Math.round(m%60)):Math.round(m)+'p';
const QP=[0,3,2,1,0];
const imp=t=>t.imp===undefined?(t.p||0)>=2:!!t.imp;
const urg=t=>t.u===true||t.u===false?t.u:((t.p||0)===3||(t.p||0)===1);
const quad=t=>imp(t)?(urg(t)?1:2):(urg(t)?3:4);
const priOf=t=>(t.imp!==undefined||t.u===true||t.u===false)?QP[quad(t)]:Math.max(0,Math.min(3,+t.p||0));
const applyPri=(t,p)=>{p=Math.max(0,Math.min(3,+p||0));t.p=p;t.imp=p>=2;t.u=p===3||p===1;delete t.ord;return t};
const applyQuad=(t,q)=>{q=Math.max(1,Math.min(4,+q||4));t.imp=q<=2;t.u=q===1||q===3;t.p=QP[q];delete t.ord;return t};
const QN={1:['I','Khẩn cấp & Quan trọng'],2:['II','Không khẩn cấp & Quan trọng'],3:['III','Khẩn cấp & Không quan trọng'],4:['IV','Không khẩn cấp & Không quan trọng']};
const cmp=(a,b)=>quad(a)-quad(b)||(a.due||'9999').localeCompare(b.due||'9999');
const spent=id=>S.log.filter(l=>l.tid===id).reduce((a,l)=>a+l.m,0);
const dueTxt=d=>!d?'':d===dstr()?'Hôm nay':d===dstr(1)?'Ngày mai':d.slice(8)+'/'+d.slice(5,7);
const TT={plan:'Lịch',today:'Nhiệm vụ',quarter:'Kế hoạch quý',matrix:'Ma trận',pomo:'Tập trung',stats:'Thống kê',habit:'Thói quen'};
const SM={all:['layers','Nhiệm vụ']};
const PCOL=['#94a3b8','#4466f2','#f59e0b','#ef4444'];
const PQV=[4,2,3,1],pcolVar=t=>t?`var(--q${PQV[priOf(t)]})`:'var(--q4)';
const NO_LIST={id:'inbox',n:'Không gắn danh sách',c:'#94a3b8'};
const visibleLists=()=>S.lists.filter(l=>l.id!=='inbox');
const listOf=t=>S.lists.find(l=>l.id===t.l&&l.id!=='inbox')||NO_LIST;
const tagsOf=()=>[...new Set(S.tasks.flatMap(t=>t.tags||[]))];
const cmp2=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(priOf(b)-priOf(a))||(a.tm||'').localeCompare(b.tm||'');
const hasCustomOrd=arr=>Array.isArray(arr)&&arr.some(t=>Number.isFinite(t.ord));
function sortGroup(arr){
 const def=(a,b)=>(priOf(b)-priOf(a))||(a.due||'9999').localeCompare(b.due||'9999')||(a.tm||'').localeCompare(b.tm||'');
 const ord=arr.filter(t=>Number.isFinite(t.ord)).sort((a,b)=>a.ord-b.ord);
 const fresh=arr.filter(t=>!Number.isFinite(t.ord)).sort(def);
 if(!ord.length)return fresh;
 const res=[...ord];
 for(const t of fresh){const p=priOf(t);let i=res.findIndex(x=>priOf(x)<p);if(i<0)i=res.length;res.splice(i,0,t)}
 return res;
}
function sortSubtasks(t){if(!t||!Array.isArray(t.sub))return;t.sub=[...t.sub.filter(x=>!x.d),...t.sub.filter(x=>x.d)]}
function pass(t){if(t.done)return false;
 if(flt==='all')return true;
 if(flt.startsWith('l:'))return listOf(t).id===flt.slice(2);return true}
const cnt=f=>{const o=flt;flt=f;const n=S.tasks.filter(pass).length;flt=o;return n||''};
const title=()=>{if(view!=='today')return TT[view]||'Lịch';if(innerWidth<900&&tmode==='matrix')return 'Ma trận';if(flt.startsWith('l:')){const cl=visibleLists().find(x=>x.id===flt.slice(2));if(cl)return cl.n}return 'Nhiệm vụ'};

/* Nhóm / danh sách: tên nhóm hiện có màu riêng trước tên việc ("Toán: Làm bài tập") */
const LCOL=['#ef4444','#f97316','#f59e0b','#84cc16','#10b981','#14b8a6','#0ea5e9','#4466f2','#8b5cf6','#d946ef','#ec4899','#64748b'];
const lbl=t=>{const L=listOf(t);return L.id==='inbox'?t.t:L.n+': '+t.t};
const chip=L=>!L||L.id==='inbox'?'':`<span class="lt" style="--lc:${L.c}">${esc(L.n)}</span>`;

const tfm=m=>pad(m/60|0)+':'+pad(m%60);
const DOW=['CN','T2','T3','T4','T5','T6','T7'];
/* Ngày nhanh kiểu TickTick: hôm nay, ngày mai, cuối tuần (thứ 7 sắp tới), tuần sau (thứ 2 sắp tới) */
const quickDates=()=>{const add=n=>{const d=new Date();d.setDate(d.getDate()+n);return d},w=new Date().getDay();
 return [['Hôm nay','sun',add(0)],['Ngày mai','sunrise',add(1)],['Cuối tuần','calendarDays',add((6-w+7)%7||7)],['Tuần sau','arrowUpRight',add((8-w)%7||7)]].map(([n,i,d])=>({n,i,k:ds(d),w:DOW[d.getDay()]}))};
const fmtDate=d=>{if(!d)return '';const x=toD(d),n=new Date();return d===dstr()?'Hôm nay':d===dstr(1)?'Ngày mai':d===dstr(-1)?'Hôm qua':DOW[x.getDay()]+', '+x.getDate()+' Th'+(x.getMonth()+1)+(x.getFullYear()!==n.getFullYear()?' '+x.getFullYear():'')};
const shiftYmd=(ymd,n)=>{const d=toD(ymd);d.setDate(d.getDate()+n);return ds(d)};
const taskDayInfo=(t,blocks=(typeof S!=='undefined'&&S?S.blocks:null),today=dstr())=>{
 const td=/^\d{4}-\d{2}-\d{2}$/.test(today||'')?today:dstr();
 const due=/^\d{4}-\d{2}-\d{2}$/.test(t?.due||'')?t.due:'';
 const blks=Array.isArray(blocks)?blocks.filter(b=>b&&b.tid===t?.id&&/^\d{4}-\d{2}-\d{2}$/.test(b.day||'')&&!(b.arch&&due!==b.day)&&!(t?.rep&&due&&b.day<due)&&!(b.day<td&&due!==b.day)).map(b=>b.day).sort():[];
 let eff=due;
 if(blks.includes(td))eff=td;
 else if(!eff&&blks.length)eff=blks.find(d=>d>=td)||blks[blks.length-1];
 if(!eff)return {day:'',text:'Chưa xếp ngày',tone:'none'};
 if(eff===td)return {day:eff,text:'Hôm nay',tone:'today'};
 if(eff===shiftYmd(td,1))return {day:eff,text:'Ngày mai',tone:'soon'};
 if(eff===shiftYmd(td,-1))return {day:eff,text:'Hôm qua',tone:'late'};
 const d=toD(eff),curY=toD(td).getFullYear();
 return {day:eff,text:`${DOW[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth()+1)}${d.getFullYear()!==curY?'/'+d.getFullYear():''}`,tone:eff<td?'late':'future'};
};
const taskDayMetaHtml=(t,blocks,today)=>{
 if(!t)return '';
 const info=taskDayInfo(t,blocks,today);
 if(t.done){
  const txt=info.day?`Đã xong · ${info.text}`:'Đã xong';
  return `<span class="dd-meta dd-meta-done">${esc(txt)}</span>`;
 }
 return `<span class="dd-meta dd-meta-${info.tone}">${esc(info.text)}</span>`;
};
const taskDdLabelHtml=t=>{const L=listOf(t);return (L.id!=='inbox'?`<b class="ldot" style="background:${L.c}"></b>`:'')+esc(t.t)};

/* ---------- Quick-Add Parser: tiếng Việt tự nhiên + phím tắt ---------- */
const foldVi=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim();
const foldCompact=s=>foldVi(s).replace(/\s+/g,'');

function validYmd(y,m,d){
 if(m<1||m>12||d<1||d>31)return '';
 const dt=new Date(y,m-1,d);
 if(dt.getFullYear()!==y||dt.getMonth()!==m-1||dt.getDate()!==d)return '';
 return ds(dt);
}

/* Phát hiện token autocomplete đang gõ tại vị trí con trỏ (#danhsách, !ưu tiên, @giờ, ~lặp) */
function detectQuickToken(text,cursor){
 const s=String(text??'');
 const pos=typeof cursor==='number'&&cursor>=0?Math.min(cursor,s.length):s.length;
 const before=s.slice(0,pos);
 const m=/(^|\s)([#!@~])([^\s#!@~]*)$/.exec(before);
 if(!m)return null;
 return {trigger:m[2],query:m[3]||'',start:m.index+m[1].length,end:pos};
}

/* Tách tiêu đề & thuộc tính từ chuỗi nhập nhanh: !1..3 / #danh sách / ngày / giờ / lặp */
function parseQuickTask(raw,opts={}){
 const lists=(Array.isArray(opts.lists)?opts.lists:[]).filter(x=>x&&x.id&&x.id!=='inbox'&&x.n);
 const baseToday=/^\d{4}-\d{2}-\d{2}$/.test(opts.today||'')?opts.today:dstr();
 const baseD=toD(baseToday);
 const addDay=n=>{const d=new Date(baseD);d.setDate(d.getDate()+n);return ds(d)};
 const dow=baseD.getDay(); // 0=CN..6=T7
 const out={t:'',p:null,due:null,dueSet:false,tm:null,est:null,l:null,rep:null,tokens:[]};
 let s=String(raw??'');

 const stripMatch=(re,fn)=>{s=s.replace(re,(...args)=>{const rep=fn(...args);return rep===false?args[0]:rep})};

 // 1. Danh sách (#TênDanhSách hoặc #tu-khoa): ưu tiên tên dài trước để bắt multi-word chính xác
 if(lists.length){
  const byLen=[...lists].sort((a,b)=>b.n.length-a.n.length);
  for(const L of byLen){
   const nEsc=L.n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
   const rxExact=new RegExp('(^|\\s)#'+nEsc+'(?=\\s|$)','i');
   if(rxExact.test(s)){
    s=s.replace(rxExact,(m,a)=>{out.l=L.id;out.tokens.push({k:'l',raw:m.trim(),val:L.id});return a});
    break;
   }
  }
  if(!out.l){
   stripMatch(/(^|\s)#([^\s#]+)(?=\s|$)/g,(m,a,tok)=>{
    const ft=foldCompact(tok);
    if(!ft)return false;
    const exact=lists.find(L=>foldCompact(L.n)===ft);
    const hit=exact||(ft.length>=2?lists.find(L=>foldCompact(L.n).startsWith(ft)||foldVi(L.n).split(/\s+/).some(w=>w.startsWith(ft))):null);
    if(!hit)return false;
    out.l=hit.id;
    out.tokens.push({k:'l',raw:'#'+tok,val:hit.id});
    return a;
   });
  }
 }

 // 2. Ưu tiên (!0..3, !cao, !vua/!vừa, !thap/!thấp, !khong/!không)
 stripMatch(/(^|\s)!([0-3]|cao|high|v[uưừ]a|med|tb|th[aâấ]p|low|kh[oô]ng|none)(?=\s|$)/gi,(m,a,v)=>{
  const f=foldVi(v);
  let p=0;
  if(v==='3'||f==='cao'||f==='high')p=3;
  else if(v==='2'||f==='vua'||f==='med'||f==='tb')p=2;
  else if(v==='1'||f==='thap'||f==='low')p=1;
  else p=0;
  out.p=p;
  out.tokens.push({k:'p',raw:'!'+v,val:p});
  return a;
 });

 // 3. Lặp lại (~d / ~w / ~m hoặc mỗi ngày / hằng ngày / mỗi tuần / mỗi tháng)
 stripMatch(/(^|\s)(~[dwm]|(?:mỗi|hằng|hàng|moi|hang)\s+(ngày|ngay|tuần|tuan|tháng|thang))(?=\s|$)/gi,(m,a,tok)=>{
  const f=foldVi(tok);
  let r='';
  if(f==='~d'||f.includes('ngay'))r='d';
  else if(f==='~w'||f.includes('tuan'))r='w';
  else if(f==='~m'||f.includes('thang'))r='m';
  if(!r)return false;
  out.rep=r;
  out.tokens.push({k:'rep',raw:tok,val:r});
  return a;
 });

 // 4. Bỏ hạn (ko hạn / không hạn / chưa xếp)
 stripMatch(/(^|\s)(ko\s+hạn|ko\s+han|không\s+hạn|khong\s+han|chưa\s+xếp|chua\s+xep|!nodue)(?=\s|$)/gi,(m,a,tok)=>{
  out.due='';out.dueSet=true;
  out.tokens.push({k:'due',raw:tok,val:''});
  return a;
 });

 // 5. Ngày cụ thể & từ khóa ngày tiếng Việt
 if(!out.dueSet){
  stripMatch(/(^|\s)(hôm\s+nay|hom\s+nay|ngày\s+mai|ngay\s+mai|ngày\s+mốt|ngay\s+mot|cuối\s+tuần|cuoi\s+tuan|tuần\s+sau|tuan\s+sau|chủ\s+nhật|chu\s+nhat|thứ\s+[2-7]|thu\s+[2-7]|tomorrow|today|hn|mai|mốt|mot|kia|ct|ts|cn|t[2-7])(?=\s|$)/gi,(m,a,tok)=>{
   const f=foldVi(tok).replace(/\s+/g,' ');
   let d='';
   if(f==='hom nay'||f==='hn'||f==='today')d=addDay(0);
   else if(f==='ngay mai'||f==='mai'||f==='tomorrow')d=addDay(1);
   else if(f==='ngay mot'||f==='mot'||f==='kia')d=addDay(2);
   else if(f==='cuoi tuan'||f==='ct')d=addDay((6-dow+7)%7||7);
   else if(f==='tuan sau'||f==='ts')d=addDay((8-dow)%7||7);
   else if(f==='chu nhat'||f==='cn')d=addDay((7-dow)%7||7);
   else{
    const wm=/^(?:thu\s+|t)([2-7])$/.exec(f);
    if(!wm)return false;
    const targetDow=+wm[1]-1; // T2=1..T7=6
    d=addDay((targetDow-dow+7)%7||7);
   }
   out.due=d;out.dueSet=true;
   out.tokens.push({k:'due',raw:tok,val:d});
   return a;
  });
 }
 if(!out.dueSet){
  stripMatch(/(^|\s)(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?(?=\s|$)/g,(m,a,dd,mm,yy)=>{
   const dayN=+dd,monN=+mm;
   let yr=yy?(yy.length===2?2000+(+yy):+yy):baseD.getFullYear();
   let ymd=validYmd(yr,monN,dayN);
   if(!ymd)return false;
   if(!yy&&ymd<baseToday)ymd=validYmd(yr+1,monN,dayN);
   if(!ymd)return false;
   out.due=ymd;out.dueSet=true;
   out.tokens.push({k:'due',raw:m.trim(),val:ymd});
   return a;
  });
 }

 // 5b. Thời lượng ước lượng (~45p, 45p, 90ph, 60 phút, 30min, 1.5h, 1h30p, ~1g30, 2 tiếng, 1 giờ 30) — chạy trước bước Giờ để không nhầm ~1g30 / 1h30p
 stripMatch(/(^|\s)(~)?(\d{1,2}(?:[.,]\d{1,2})?)\s*(tiếng|tieng|giờ|gio|hrs?|h|g)\s*(\d{1,2})?\s*(phút|phut|ph|mins?|p)?(?=\s|$)/gi,(m,a,tilde,hStr,hUnit,mStr,mUnit,off,full)=>{
  const before=(typeof full==='string'?full.slice(0,off):'')+(a||'');
  if(/(?:^|\s)(?:lúc|luc|@)\s*$/i.test(before))return false;
  const hu=foldVi(hUnit);
  const explicitUnit=hu==='tieng'||hu==='gio'||hu==='hr'||hu==='hrs';
  const hasDec=/[.,]/.test(hStr);
  const hasMin=!!mStr;
  if(!tilde&&!explicitUnit&&!hasDec&&!hasMin)return false;
  if(!tilde&&!explicitUnit&&!hasDec&&hasMin&&!mUnit)return false; // "9h30", "14g30" là giờ trong ngày
  if(hasDec&&hasMin)return false;
  const hrs=parseFloat(String(hStr).replace(',','.'));
  const mins=hasMin?parseInt(mStr,10):0;
  if(!Number.isFinite(hrs)||mins<0||mins>59)return false;
  const total=Math.round(hrs*60+mins);
  if(total<15||total>480)return false;
  out.est=total;
  out.tokens.push({k:'est',raw:m.trim(),val:total});
  return a;
 });
 if(out.est===null){
  stripMatch(/(^|\s)(~)?(\d{2,3})\s*(phút|phut|ph|mins?|p)(?=\s|$)/gi,(m,a,tilde,mStr)=>{
   const total=parseInt(mStr,10);
   if(!Number.isFinite(total)||total<15||total>480)return false;
   out.est=total;
   out.tokens.push({k:'est',raw:m.trim(),val:total});
   return a;
  });
 }

 // 6. Giờ (HH:MM, HHhMM, HHh, @HH, lúc HHh) — không ăn "5tr", "B4", "Bài 3", "10 trang"
 stripMatch(/(^|\s)(?:(lúc|luc)\s+)?(@)?([01]?\d|2[0-3])(?:([:hg])([0-5]\d)|([hg]))?(?=\s|$)/gi,(m,a,luc,at,hh,sep,mm,hOnly)=>{
  if(!at&&!luc&&!sep&&!hOnly)return false;
  const H=+hh,M=mm?+mm:0;
  if(H<0||H>23||M<0||M>59)return false;
  const tm=pad(H)+':'+pad(M);
  out.tm=tm;
  out.tokens.push({k:'tm',raw:m.trim(),val:tm});
  return a;
 });

 out.t=s.replace(/\s+/g,' ').trim();
 return out;
}

/* ---------- Tiện ích công suất tuần & tìm khung giờ rảnh (dùng chung cho Lịch Tuần & 12 Tuần) ---------- */
const wkFmtDur=m=>{const v=Math.max(0,Math.round(+m||0));if(!v)return '0p';if(v<60)return v+'p';const h=Math.floor(v/60),r=v%60;return r?`${h}g${pad(r)}`:`${h}g`};
function wkCfg(cfg){
 const c=cfg||(typeof S!=='undefined'&&S?.cfg)||{};
 const startHr=Math.max(0,Math.min(18,Number.isFinite(+c.wkStartHr)?Math.round(+c.wkStartHr):6));
 const endRaw=Number.isFinite(+c.wkEndHr)?Math.round(+c.wkEndHr):23;
 const endHr=Math.max(Math.min(24,startHr+4),Math.min(24,endRaw));
 const mf=+c.wkFreeMin;
 const minFree=(mf===30||mf===60||mf===90)?mf:60;
 const showFree=c.wkShowFree===undefined?true:!!c.wkShowFree;
 return {startHr,endHr,startMin:startHr*60,endMin:endHr*60,minFree,showFree};
}
function wkBounds(ymd){
 const base=/^\d{4}-\d{2}-\d{2}$/.test(ymd||'')?toD(ymd):toD(dstr());
 const mon=new Date(base);
 mon.setDate(base.getDate()-((base.getDay()+6)%7));
 const days=[...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);return {d,k:ds(d),i}});
 return {mon:days[0].k,sun:days[6].k,days};
}
function wkMergeIntervals(ivs){
 const arr=(Array.isArray(ivs)?ivs:[]).filter(x=>x&&x.e>x.s).map(x=>({s:x.s,e:x.e})).sort((a,b)=>a.s-b.s||b.e-a.e);
 const out=[];
 for(const iv of arr){
  if(!out.length||iv.s>out[out.length-1].e)out.push({s:iv.s,e:iv.e});
  else if(iv.e>out[out.length-1].e)out[out.length-1].e=iv.e;
 }
 return out;
}
function wkSumIntervals(ivs){return ivs.reduce((a,x)=>a+Math.max(0,x.e-x.s),0)}
function wkDayStats(dayKey,opts={}){
 const cfg=opts.cfg||wkCfg();
 const lo=cfg.startMin,hi=cfg.endMin,availMin=Math.max(0,hi-lo);
 const blocks=opts.blocks||(typeof S!=='undefined'&&Array.isArray(S?.blocks)?S.blocks:[]);
 const ext=opts.ext||(typeof EXT!=='undefined'&&Array.isArray(EXT)?EXT:[]);
 const isAct=opts.isActive||(typeof isActiveBlock==='function'?isActiveBlock:b=>!!b);
 const clip=(s,e)=>{const cs=Math.max(lo,Math.min(hi,s)),ce=Math.max(lo,Math.min(hi,e));return ce>cs?{s:cs,e:ce}:null};
 const rawFixed=[],rawPlan=[];
 const dayS=toD(dayKey).getTime(),dayE=dayS+864e5;
 for(const x of ext){
  if(!x||x.ad)continue;
  const endMs=x.e>x.s?x.e:x.s;
  if(endMs<=dayS||x.s>=dayE)continue;
  const sm=Math.max(0,Math.floor((Math.max(x.s,dayS)-dayS)/6e4));
  const em=Math.min(1440,Math.ceil((Math.min(endMs,dayE)-dayS)/6e4));
  const c=clip(sm,em);if(c)rawFixed.push(c);
 }
 for(const b of blocks){
  if(!b||b.day!==dayKey||!isAct(b))continue;
  const c=clip(+b.s||0,(+b.s||0)+Math.max(0,+b.d||0));if(c)rawPlan.push(c);
 }
 const fixedIvs=wkMergeIntervals(rawFixed);
 const plannedIvs=wkMergeIntervals(rawPlan);
 const busyIvs=wkMergeIntervals([...fixedIvs,...plannedIvs]);
 const fixedMin=wkSumIntervals(fixedIvs);
 const plannedMin=wkSumIntervals(plannedIvs);
 const busyMin=wkSumIntervals(busyIvs);
 const freeMin=Math.max(0,availMin-busyMin);
 const loadPct=availMin?Math.min(100,Math.round((busyMin/availMin)*100)):0;
 const tone=loadPct>80?'high':loadPct>=60?'mid':'low';
 const freeSlots=[];
 let cur=lo;
 for(const iv of busyIvs){
  if(iv.s-cur>=cfg.minFree)freeSlots.push({s:cur,e:iv.s,d:iv.s-cur});
  cur=Math.max(cur,iv.e);
 }
 if(hi-cur>=cfg.minFree)freeSlots.push({s:cur,e:hi,d:hi-cur});
 return {day:dayKey,fixedMin,plannedMin,busyMin,availMin,freeMin,loadPct,tone,freeSlots};
}
function wkSummary(days,opts={}){
 const cfg=opts.cfg||wkCfg();
 const keys=(Array.isArray(days)?days:[]).map(x=>typeof x==='string'?x:x.k);
 const byDay={},list=[];
 let fixedMin=0,plannedMin=0,busyMin=0,availMin=0,freeMin=0;
 for(const k of keys){
  const st=wkDayStats(k,{...opts,cfg});
  byDay[k]=st;list.push(st);
  fixedMin+=st.fixedMin;plannedMin+=st.plannedMin;busyMin+=st.busyMin;availMin+=st.availMin;freeMin+=st.freeMin;
 }
 const bufferMin=Math.round(availMin*0.2);
 const safeFreeMin=Math.max(0,freeMin-bufferMin);
 const loadPct=availMin?Math.min(100,Math.round((busyMin/availMin)*100)):0;
 const tone=loadPct>80?'high':loadPct>=60?'mid':'low';
 return {fixedMin,plannedMin,busyMin,availMin,freeMin,bufferMin,safeFreeMin,loadPct,tone,byDay,list};
}
function wkActionEst(a){
 const raw=+a?.est||0;
 if(raw>0)return {min:Math.max(15,Math.min(480,Math.round(raw))),isDefault:false};
 const tk=a?.tid&&typeof task==='function'?task(a.tid):null;
 const tEst=+tk?.est||0;
 if(tEst>0)return {min:Math.max(15,Math.min(480,Math.round(tEst))),isDefault:false};
 return {min:60,isDefault:true};
}
function wkActiveBlocksForTask(tid,mon,sun){
 if(!tid||typeof S==='undefined'||!Array.isArray(S?.blocks))return [];
 const isAct=typeof isActiveBlock==='function'?isActiveBlock:b=>!!b;
 return S.blocks.filter(b=>{
  if(!b||b.tid!==tid||!isAct(b))return false;
  if(mon&&b.day<mon)return false;
  if(sun&&b.day>sun)return false;
  return true;
 }).sort((a,b)=>a.day.localeCompare(b.day)||a.s-b.s);
}
function wkQ12ForRange(mon,sun,opts={}){
 const q12=opts.q12||(typeof S!=='undefined'?S?.q12:null);
 const cycles=Array.isArray(q12?.cycles)?q12.cycles:[];
 if(!cycles.length||!mon||!sun)return null;
 const cyc=opts.cycle||cycles.find(c=>c.id===q12?.cur)||cycles[0];
 if(!cyc||!cyc.start)return null;
 const wStart=ds(q12WeekMonday(cyc.start));
 const rawEnd=(cyc.end&&/^\d{4}-\d{2}-\d{2}$/.test(cyc.end))?cyc.end:ds((()=>{const d=q12WeekMonday(cyc.start);d.setDate(d.getDate()+90);return d})());
 const lastMon=ds(q12WeekMonday(rawEnd<wStart?wStart:rawEnd));
 const spanDays=Math.max(7,Math.round((toD(lastMon)-toD(wStart))/864e5)+7);
 const wkCount=Math.max(1,Math.min(26,Math.round(spanDays/7)));
 const targetMon=opts.wk?(()=>{const d=toD(wStart);d.setDate(d.getDate()+(Math.max(1,Math.min(wkCount,+opts.wk))-1)*7);return ds(d)})():mon;
 const diff=Math.round((toD(targetMon)-toD(wStart))/864e5);
 if(diff<0||diff>=wkCount*7)return null;
 const wk=Math.floor(diff/7)+1;
 const sD=toD(wStart);sD.setDate(sD.getDate()+(wk-1)*7);
 const eD=new Date(sD);eD.setDate(eD.getDate()+6);
 const s=ds(sD),e=ds(eD);
 const actions=(cyc.actions||[]).filter(a=>a.wk===wk);
 let unschedCount=0,unschedEstMin=0,totalEstMin=0;
 const enriched=actions.map(a=>{
  const blks=a.tid?wkActiveBlocksForTask(a.tid,s,e):[];
  const estInfo=wkActionEst(a);
  if(!a.done){
   totalEstMin+=estInfo.min;
   if(!blks.length){unschedCount++;unschedEstMin+=estInfo.min}
  }
  return {a,blks,est:estInfo.min,estIsDefault:estInfo.isDefault};
 });
 return {cycle:cyc,wk,wkCount,s,e,items:enriched,unschedCount,unschedEstMin,totalEstMin};
}
function wkBlockLabel(b){
 if(!b||!b.day)return '';
 const d=toD(b.day);
 return `${DOW[d.getDay()]} ${tfm(b.s)}`;
}


