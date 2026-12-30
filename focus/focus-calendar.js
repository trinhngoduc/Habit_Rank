'use strict';
/* focus-calendar.js — Kéo đổi độ dài khối, nhắc giờ, đồng bộ Google Calendar 2 chiều.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let rz=null;
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')return;const h=e.target.closest('.rz');if(!h)return;const bl=h.closest('.blk'),b=S.blocks.find(x=>x.id===bl.dataset.id);if(!b)return;rz={b,bl,y:e.clientY,d:b.d};h.setPointerCapture(e.pointerId);e.preventDefault()});
document.addEventListener('pointermove',e=>{if(!rz)return;rz.b.d=Math.max(15,Math.min(1440-rz.b.s,rz.d+Math.round((e.clientY-rz.y)/15)*15));const h=Math.max(rz.b.d,24);rz.bl.style.height=h+'px';rz.bl.classList.toggle('compact',h<42);if(rz.bl.classList.contains('wk-blk'))rz.bl.classList.toggle('tall',h>=90);const sm=rz.bl.querySelector('small');if(sm){const sep=rz.bl.classList.contains('wk-blk')?' – ':'–';sm.textContent=tfm(rz.b.s)+sep+tfm(Math.min(1440,rz.b.s+rz.b.d))}});
const rzEnd=cancel=>{if(!rz)return;const cur=rz;rz=null;if(typeof dsup!=='undefined')dsup=Date.now();if(cancel){cur.b.d=cur.d;render(true);return}if(cur.b.d!==cur.d){cur.b.mu=Date.now();save();render()}else render(true)};
document.addEventListener('pointerup',()=>rzEnd(false));
document.addEventListener('pointercancel',()=>rzEnd(true));

let tms=[];
const TRIG=()=>false;
const isFocusAndroidApp=()=>!!window.FocusAndroid?.isAndroid;
const isFocusDesktopApp=()=>!!window.FocusDesktop?.isDesktop;
function focusBlockReminderPlan(){
 if(!S?.cfg?.rm)return [];
 const out=[],now=Date.now();
 (S.blocks||[]).forEach(b=>{
  if(typeof isActiveBlock==='function'?!isActiveBlock(b):!(task(b.tid)&&!task(b.tid).done))return;
  const t=task(b.tid);if(!t)return;
  const [y,m,d]=b.day.split('-').map(Number),ts=new Date(y,m-1,d,0,b.s-5).getTime();
  if(ts<=now+3000)return;
  out.push({tag:'bk:'+b.id,ts,urgent:false,title:'Sắp đến giờ: '+t.t,body:'Bắt đầu lúc '+pad(b.s/60|0)+':'+pad(b.s%60)});
 });
 return out;
}
function syncAllAndroidReminders(){
 if(!isFocusAndroidApp())return false;
 if(!window.FocusAndroid.hasNotificationPermission?.()){
  window.FocusAndroid.clearHabitReminders?.();
  return false;
 }
 const habitPlan=typeof window.__habitReminderPlan==='function'?(window.__habitReminderPlan()||[]):[];
 const blockPlan=focusBlockReminderPlan();
 const merged=[...habitPlan,...blockPlan].filter(x=>x&&Number.isFinite(x.ts));
 if(!merged.length){
  window.FocusAndroid.clearHabitReminders?.();
  return true;
 }
 window.FocusAndroid.scheduleHabitReminders?.(JSON.stringify(merged));
 return true;
}
if(typeof window!=='undefined'){
 window.__focusBlockReminderPlan=focusBlockReminderPlan;
 window.__syncAndroidReminders=syncAllAndroidReminders;
 window.__enableFocusBlockReminders=()=>{S.cfg.rm=true;save();render();toast('Đã bật nhắc trước 5 phút trên app','ok',4200)};
}
async function remind(){
 tms.forEach(clearTimeout);tms=[];
 if(isFocusAndroidApp()){syncAllAndroidReminders();return}
 if(!isFocusDesktopApp()||!S?.cfg?.rm)return;
 const now=Date.now();
 focusBlockReminderPlan().forEach(p=>{
  if(p.ts-now<864e5)tms.push(setTimeout(()=>{
   window.FocusDesktop?.showNotification?.({title:p.title,body:p.body,tag:p.tag,urgent:false,cmd:'openMain'});
  },Math.max(1000,p.ts-now)));
 });
}

let EXT=[],lastExtSig='[]',gBusy=false,gT=0;
/* Màu Google Calendar theo mức ưu tiên: Không Graphite(8) · Thấp Blueberry(9) · Vừa Tangerine(6) · Cao Tomato(11) */
const gtitle=b=>{const t=task(b.tid);return t?lbl(t):'Giờ học'};
const GC={0:'8',1:'9',2:'6',3:'11'},gcol=b=>{const t=task(b.tid);return GC[t?priOf(t):0]};
const gcb=m=>{const b=$('#gcb');if(!b)return;b.innerHTML=ic('calendar')+(m?`<span>${esc(m)}</span>`:'');b.classList.toggle('has-txt',!!m);b.title=m&&m!=='…'&&m!=='Lỗi'?`Đồng bộ Google Calendar (lần cuối: ${m})`:'Đồng bộ Google Calendar (2 chiều)'},gDel=b=>{if(b&&b.ev)(S.dead=S.dead||[]).push(b.ev)};
async function gpost(op,data={}){const r=await fetch(S.gs,{method:'POST',body:JSON.stringify({k:S.gk,op,...data})}),j=await r.json();if(j.err)throw new Error(j.err);return j}
function extDay(d){
 const dayS=new Date(d+'T00:00:00').getTime(),dayE=dayS+864e5;
 return EXT.filter(x=>!x.ad&&x.e>dayS&&x.s<dayE).map(x=>{
  const sMin=Math.max(0,Math.floor((Math.max(x.s,dayS)-dayS)/6e4));
  const eMin=Math.min(1440,Math.ceil((Math.min(x.e,dayE)-dayS)/6e4));
  const rawD=Math.max(15,eMin-sMin),m=Math.min(1440-rawD,sMin),h=Math.max(rawD,24),compact=h<42?' compact':'';
  const end=Math.min(1440,m+rawD),tm=`${pad(m/60|0)}:${pad(m%60)}–${pad(end/60|0)}:${pad(end%60)}`;
  return `<div class="blk ext${compact}" style="top:${m}px;height:${h}px"><span class="blk-bt">${esc(x.t)}</span><small>${compact?`${tm} · Google`:`Google Calendar · ${tm}`}</small></div>`;
 }).join('');
}
async function gSync(quiet){if(!S.gs)return quiet?0:A.gset();if(gBusy)return;gBusy=true;gcb('…');
 try{const now=Date.now(),from=now-30*864e5,to=now+90*864e5,{ev}=await gpost('list',{from,to}),by=new Map(ev.map(x=>[x.id,x]));let ch=0;
  if((S.dead||[]).length){await gpost('del',{ids:S.dead});S.dead=[];ch++}
  S.blocks=S.blocks.filter(b=>{if(!b.ev)return true;const x=by.get(b.ev),t0=new Date(b.day+'T00:00:00').getTime()+b.s*6e4;
   if(!x){if(b.gu&&t0>=from&&t0<=to){ch++;return false}return true}
   if(x.u>(b.gu||0)&&!(b.mu>(b.gu||0))){const t=new Date(x.s);b.day=ds(t);b.s=t.getHours()*60+t.getMinutes();b.d=Math.max(15,Math.round((x.e-x.s)/6e4));b.gu=x.u;ch++}return true});
  const up=S.blocks.filter(b=>!b.ev||b.mu>(b.gu||0)||b.gc!==gcol(b)||b.gt!==gtitle(b)).map(b=>{const t=task(b.tid),st=new Date(b.day+'T00:00:00').getTime()+b.s*6e4;return {b:b.id,id:b.ev||'',t:gtitle(b),s:st,e:st+b.d*6e4,c:gcol(b)}});
  if(up.length){const {r}=await gpost('put',{items:up});r.forEach(x=>{const b=S.blocks.find(k=>k.id===x.b);if(b){b.ev=x.id;b.gu=x.u;b.mu=0;b.gc=gcol(b);b.gt=gtitle(b);ch++}})}
  EXT=ev.filter(x=>!S.blocks.some(b=>b.ev===x.id));const nextExtSig=JSON.stringify(EXT);if(ch)save(1);
  const n=new Date();gcb(pad(n.getHours())+':'+pad(n.getMinutes()));if(ch||nextExtSig!==lastExtSig){lastExtSig=nextExtSig;render('bg')}}
 catch(e){gcb('Lỗi');
  if(quiet)toast('Google Calendar: '+e.message,'err',5200);
  else uiDialog({icon:'alert',kind:'dg',title:'Không đồng bộ được Google Calendar',msg:e.message+'\n\nKiểm tra lại: đường dẫn Web app (kết thúc /exec), mật khẩu (KEY), và đã Deploy với “Who has access: Anyone”.',cancel:false,ok:'Đã hiểu',extra:'Mở cài đặt'}).then(r=>{if(r&&r.__x)A.gset()})}
 finally{gBusy=false}}
