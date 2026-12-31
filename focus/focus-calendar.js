'use strict';
/* focus-calendar.js — Kéo đổi độ dài khối, nhắc giờ, đồng bộ Google Calendar 2 chiều.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let rz=null;
const rzUpd=()=>{
 if(!rz)return;
 const dy=(rz.cy-rz.y)+((rz.wrap?rz.wrap.scrollTop:0)-rz.sc0);
 rz.nd=Math.max(15,Math.min(1440-rz.b.s,rz.d+Math.round(dy/15)*15));
 const h=Math.max(rz.nd,24);
 rz.bl.style.height=h+'px';
 rz.bl.classList.toggle('compact',h<42);
 if(rz.bl.classList.contains('wk-blk'))rz.bl.classList.toggle('tall',h>=90);
 const sm=rz.bl.querySelector('small');
 if(sm){const sep=rz.bl.classList.contains('wk-blk')?' – ':'–';sm.textContent=tfm(rz.b.s)+sep+tfm(Math.min(1440,rz.b.s+rz.nd))}
};
const rzLoop=()=>{
 if(!rz)return;
 if(rz.wrap){
  const r=rz.wrap.getBoundingClientRect(),z=44;
  const topOff=rz.wrap.querySelector('.wkc-top')?.offsetHeight||0;
  let v=0;
  if(rz.cy<r.top+topOff+z&&rz.cy>r.top-80)v=-Math.ceil((r.top+topOff+z-rz.cy)/4);
  else if(rz.cy>r.bottom-z&&rz.cy<r.bottom+80)v=Math.ceil((rz.cy-(r.bottom-z))/4);
  if(v){const prev=rz.wrap.scrollTop;rz.wrap.scrollTop=prev+v;if(rz.wrap.scrollTop!==prev)rzUpd()}
 }
 if(typeof requestAnimationFrame==='function')rz.raf=requestAnimationFrame(rzLoop);
};
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||(e.pointerType==='mouse'&&e.button!==0))return;const h=e.target.closest('.rz');if(!h)return;const bl=h.closest('.blk'),b=S.blocks.find(x=>x.id===bl.dataset.id);if(!b)return;const wrap=bl.closest?.('.tl-wrap')||null;rz={b,bl,wrap,pid:e.pointerId,y:e.clientY,cy:e.clientY,sc0:wrap?wrap.scrollTop:0,d:b.d,nd:b.d,raf:0};bl.classList.add('dragging');document.body?.classList?.add('dnd-create');h.setPointerCapture?.(e.pointerId);e.preventDefault();rzLoop()});
document.addEventListener('pointermove',e=>{if(!rz||(e.pointerId!==undefined&&rz.pid!==undefined&&e.pointerId!==rz.pid))return;rz.cy=e.clientY;rzUpd()});
const rzEnd=cancel=>{if(!rz)return;const cur=rz;rz=null;if(cur.raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(cur.raf);cur.bl?.classList?.remove('dragging');document.body?.classList?.remove('dnd-create');if(typeof dsup!=='undefined')dsup=Date.now();if(cancel){render(true);return}const nd=cur.nd??cur.d;if(nd!==cur.d){cur.b.d=nd;cur.b.mu=Date.now();save();render()}else render(true)};
document.addEventListener('pointerup',e=>{if(rz&&(e.pointerId===undefined||rz.pid===undefined||e.pointerId===rz.pid))rzEnd(false)});
document.addEventListener('pointercancel',e=>{if(rz&&(e.pointerId===undefined||rz.pid===undefined||e.pointerId===rz.pid))rzEnd(true)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&rz)rzEnd(true)});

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
async function gSync(quiet){if(!S.gs)return quiet?0:A.gset();if(gBusy)return;
 if(quiet&&((typeof D!=='undefined'&&D)||(typeof rz!=='undefined'&&rz))){clearTimeout(gT);gT=setTimeout(()=>gSync(true),2000);return}
 gBusy=true;gcb('…');
 try{const now=Date.now(),from=now-30*864e5,to=now+90*864e5,{ev}=await gpost('list',{from,to}),by=new Map(ev.map(x=>[x.id,x]));let visCh=0,metaCh=0,reSync=false;
  if((S.dead||[]).length){const deadSent=S.dead.slice();await gpost('del',{ids:deadSent});const sentSet=new Set(deadSent);S.dead=(S.dead||[]).filter(id=>!sentSet.has(id));metaCh++}
  const activeBlk=b=>(typeof D!=='undefined'&&D?.b===b)||(typeof rz!=='undefined'&&rz?.b===b);
  S.blocks=S.blocks.filter(b=>{if(!b.ev)return true;if(activeBlk(b))return true;const x=by.get(b.ev),t0=new Date(b.day+'T00:00:00').getTime()+b.s*6e4;
   if(!x){if(b.gu&&t0>=from&&t0<=to){visCh++;return false}return true}
   if(x.u>(b.gu||0)&&!(b.mu>(b.gu||0))){const t=new Date(x.s),nd=ds(t),ns=t.getHours()*60+t.getMinutes(),nDur=Math.max(15,Math.round((x.e-x.s)/6e4));if(nd!==b.day||ns!==b.s||nDur!==b.d)visCh++;b.day=nd;b.s=ns;b.d=nDur;b.gu=x.u;metaCh++}return true});
  const snaps=[];
  const up=S.blocks.filter(b=>!activeBlk(b)&&(!b.ev||b.mu>(b.gu||0)||b.gc!==gcol(b)||b.gt!==gtitle(b))).map(b=>{
   const st=new Date(b.day+'T00:00:00').getTime()+b.s*6e4,gc=gcol(b),gt=gtitle(b);
   snaps.push({id:b.id,mu:b.mu||0,day:b.day,s:b.s,d:b.d,gc,gt});
   return {b:b.id,id:b.ev||'',t:gt,s:st,e:st+b.d*6e4,c:gc};
  });
  if(up.length){const {r}=await gpost('put',{items:up});const snapBy=new Map(snaps.map(s=>[s.id,s]));
   r.forEach(x=>{const b=S.blocks.find(k=>k.id===x.b),sn=snapBy.get(x.b);if(!b||!sn)return;
    b.ev=x.id;b.gu=x.u;metaCh++;
    const unchanged=(b.mu||0)===sn.mu&&b.day===sn.day&&b.s===sn.s&&b.d===sn.d&&gcol(b)===sn.gc&&gtitle(b)===sn.gt;
    if(unchanged){b.mu=0;b.gc=sn.gc;b.gt=sn.gt}else reSync=true;
   })}
  EXT=ev.filter(x=>!S.blocks.some(b=>b.ev===x.id));
  const nextExtSig=JSON.stringify(EXT.map(x=>[x.id,x.s,x.e,x.ad?1:0,x.t]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]||String(a[0]).localeCompare(String(b[0]))));
  if(visCh||metaCh)save(1);
  if(reSync&&S.gs){clearTimeout(gT);gT=setTimeout(()=>gSync(true),2500)}
  const n=new Date();gcb(pad(n.getHours())+':'+pad(n.getMinutes()));if(visCh||nextExtSig!==lastExtSig){lastExtSig=nextExtSig;render('bg')}}
 catch(e){gcb('Lỗi');
  if(quiet)toast('Google Calendar: '+e.message,'err',5200);
  else uiDialog({icon:'alert',kind:'dg',title:'Không đồng bộ được Google Calendar',msg:e.message+'\n\nKiểm tra lại: đường dẫn Web app (kết thúc /exec), mật khẩu (KEY), và đã Deploy với “Who has access: Anyone”.',cancel:false,ok:'Đã hiểu',extra:'Mở cài đặt'}).then(r=>{if(r&&r.__x)A.gset()})}
 finally{gBusy=false}}
