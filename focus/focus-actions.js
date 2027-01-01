'use strict';
/* focus-actions.js — Hộp thoại khối giờ, tùy chỉnh đồng hồ, mọi hành động bấm/nhập/kéo thả.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
function openBlock(id){const b=S.blocks.find(x=>x.id===id),t=b&&task(b.tid);if(!b)return;dctx={type:'blk',id};
 $('#dl').innerHTML=`<div class="fm"><h3>${esc(t?t.t:'(đã xóa)')}</h3><p class="hint">${fmtDate(b.day)} · ${pad(b.s/60|0)}:${pad(b.s%60)} – ${pad((b.s+b.d)/60|0)}:${pad((b.s+b.d)%60)} (${b.d} phút)</p>
 <div class="fa"><button data-a="bm" data-v="-15">−15 phút</button><button data-a="bm" data-v="15">+15 phút</button></div>
 <div class="fa"><button data-a="bp">${ic('play')}<span>Tập trung</span></button><button data-a="bedit">${ic('edit')}<span>Sửa việc</span></button></div>
 <div class="fa"><button data-a="gp">${ic('calendar')}<span>Đồng bộ Google Calendar</span></button></div>
 <div class="fb"><button class="del" data-a="bdel">Xóa khối</button><span class="sp"></span><button data-a="close">Đóng</button></div></div>`;const dl=$('#dl');if(!dl.open)dl.showModal()}

const swH=(k,t,d)=>`<button type="button" class="sw ${pc(k)?'on':''}" role="switch" aria-checked="${!!pc(k)}" data-a="tog" data-id="${k}"><span><b>${t}</b>${d?`<small>${d}</small>`:''}</span><i></i></button>`;
function syncSoundButtons(){
 const cfg=typeof FocusSound!=='undefined'?FocusSound.getConfig():(S.cfg||{});
 const muted=!!cfg.muted;
 const ambOn=typeof FocusSound!=='undefined'&&typeof FocusSound.shouldAmbientPlay==='function'?FocusSound.shouldAmbientPlay(cfg,typeof P!=='undefined'&&!!P.run,typeof P!=='undefined'&&P.mode?P.mode:'f'):(!muted&&typeof P!=='undefined'&&!!P.run&&(P.mode||'f')==='f'&&cfg.ambient&&cfg.ambient!=='off');
 [$('#sndb'),$('#mhd-snd'),...$$('.pm-snd-b')].forEach(el=>{
  if(!el)return;
  el.innerHTML=ic(muted?'volumeX':'volume2');
  el.classList.toggle('muted',muted);
  el.classList.toggle('on',!muted&&!!ambOn);
  el.title=muted?'Đang tắt tiếng (bấm để bật)':ambOn?'Âm thanh · Đang phát tiếng nền':'Âm thanh & Tiếng nền';
 });
}
function closeSoundPopover(){closeAmbGuide();const el=$('#sndpop');if(el){el.remove();if(typeof popClosedAt!=='undefined')popClosedAt=Date.now()}}
function syncAmbGuideButtons(){
 const open=!!$('#ambguidepop');
 $$('.snd-q-b').forEach(btn=>{btn.classList.toggle('on',open);btn.setAttribute('aria-expanded',String(open))});
}
function closeAmbGuide(){
 const el=$('#ambguidepop');
 if(el)el.remove();
 syncAmbGuideButtons();
}
function renderAmbientGuideHtml(){
 const cfg=typeof FocusSound!=='undefined'?FocusSound.getConfig():(S.cfg||{});
 const ambs=(typeof FocusSound!=='undefined'?FocusSound.AMBIENTS:[]).filter(m=>m.id!=='off'&&m.when);
 return `<div class="snd-guide-hd"><b>Khi nào nên dùng loại nào?</b><button type="button" class="snd-guide-x" data-a="ambguideclose" aria-label="Đóng ghi chú">${ic('x')}</button></div><div class="snd-guide-list">${ambs.map(m=>`<div class="snd-guide-it ${cfg.ambient===m.id?'cur':''}" data-gid="${m.id}"><b>${esc(m.name)}</b><span>${esc(m.when)}</span></div>`).join('')}</div><p class="snd-guide-tip">Mẹo: Giải toán/code khó hoặc chặn ồn nên chọn nhóm Noise / Sóng não (Alpha, Beta, Gamma đeo tai nghe); học thư thả có thể bật Mưa rơi hoặc Gió nhẹ.</p>`;
}
function positionAmbGuide(pop,anchor){
 const ar=anchor?anchor.getBoundingClientRect():{left:innerWidth/2,right:innerWidth/2,top:100,bottom:120,width:20,height:20};
 const hostEl=anchor?.closest('#sndpop,#pform');
 const hr=hostEl?hostEl.getBoundingClientRect():ar;
 const gap=12,pad=10,botPad=innerWidth<900?78:12;
 const spaceR=innerWidth-hr.right-gap-pad,spaceL=hr.left-gap-pad;
 const sideSpace=Math.max(spaceR,spaceL);
 const useCompact=innerWidth<560||(sideSpace<432);
 pop.classList.toggle('compact',useCompact);
 const maxBubbleH=Math.max(180,innerHeight-pad-botPad);
 pop.style.maxHeight=maxBubbleH+'px';
 pop.style.setProperty('--guide-list-max',Math.max(96,Math.min(500,maxBubbleH-108))+'px');
 const bw=pop.offsetWidth||(useCompact?308:432),bh=Math.min(pop.offsetHeight||360,maxBubbleH);
 const acx=ar.left+ar.width/2,acy=ar.top+ar.height/2;
 if(spaceR>=bw){
  const left=hr.right+gap;
  const top=Math.max(pad,Math.min(innerHeight-botPad-bh,acy-Math.min(bh*0.26,96)));
  pop.dataset.side='right';
  pop.style.left=left+'px';pop.style.top=top+'px';
  pop.style.setProperty('--arr-y',Math.max(20,Math.min(bh-20,acy-top))+'px');
 }else if(spaceL>=bw){
  const left=hr.left-bw-gap;
  const top=Math.max(pad,Math.min(innerHeight-botPad-bh,acy-Math.min(bh*0.26,96)));
  pop.dataset.side='left';
  pop.style.left=left+'px';pop.style.top=top+'px';
  pop.style.setProperty('--arr-y',Math.max(20,Math.min(bh-20,acy-top))+'px');
 }else{
  pop.classList.add('compact');
  const cbw=pop.offsetWidth||308;
  const left=Math.max(pad,Math.min(innerWidth-cbw-pad,(innerWidth-cbw)/2));
  const below=innerHeight-botPad-ar.bottom-gap;
  const above=ar.top-gap-pad;
  const useBelow=below>=above||below>=240;
  const avail=Math.max(160,useBelow?below:above);
  pop.style.maxHeight=avail+'px';
  pop.style.setProperty('--guide-list-max',Math.max(88,avail-108)+'px');
  const effH=Math.min(pop.offsetHeight||bh,avail);
  const top=useBelow?Math.max(pad,Math.min(innerHeight-botPad-effH,ar.bottom+gap)):Math.max(pad,ar.top-effH-gap);
  pop.dataset.side=useBelow?'bottom':'top';
  pop.style.left=left+'px';pop.style.top=top+'px';
  pop.style.setProperty('--arr-x',Math.max(22,Math.min(cbw-22,acx-left))+'px');
 }
}
function openAmbGuide(anchor){
 const cur=$('#ambguidepop');
 if(cur){const same=cur._anchor===anchor;closeAmbGuide();if(same)return}
 const pop=document.createElement('div');
 pop.id='ambguidepop';pop.className='snd-guide-pop';
 pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Ghi chú vai trò các loại âm thanh nền');
 pop.innerHTML=renderAmbientGuideHtml();
 pop._anchor=anchor||null;
 const dlg=$('#dl');
 (dlg&&dlg.open&&anchor?.closest('#dl')?dlg:document.body).appendChild(pop);
 positionAmbGuide(pop,anchor);
 syncAmbGuideButtons();
}
function renderSoundPopoverHtml(){
 const cfg=typeof FocusSound!=='undefined'?FocusSound.getConfig():(S.cfg||{});
 const packs=typeof FocusSound!=='undefined'?FocusSound.PACKS:[];
 const ambs=typeof FocusSound!=='undefined'?FocusSound.AMBIENTS:[];
 const brkAmbs=typeof FocusSound!=='undefined'?FocusSound.AMBIENTS_BREAK:[];
 const muted=!!cfg.muted,vol=cfg.vol??60,ambVol=cfg.ambientVol??35,brkVol=cfg.ambientBreakVol??35;
 const gOpen=!!$('#ambguidepop');
 return `<div class="snd-pop-hd"><b>Âm thanh</b><button type="button" class="snd-mute-b ${muted?'muted':'on'}" data-a="sndmute" aria-pressed="${muted}">${ic(muted?'volumeX':'volume2')}<span>${muted?'Đang tắt tiếng':'Đang bật'}</span></button></div>
 <div class="snd-pop-sec"><span class="snd-pop-lb">Chất âm thanh</span><div class="snd-pop-chips">${packs.map(p=>`<button type="button" class="${cfg.soundPack===p.id?'on':''}" data-a="sndpack" data-id="${p.id}">${esc(p.name)}</button>`).join('')}</div><label class="gr vol snd-pop-vol"><span><b>Âm lượng hiệu ứng</b><small class="vol-v">${vol}%</small></span><input type="range" class="vol-r" data-vol="sfx" min="0" max="100" step="5" value="${vol}" style="--p:${vol}%"></label></div>
 <div class="snd-pop-sec"><div class="snd-pop-lb-r"><span class="snd-pop-lb">Tiếng nền tập trung</span><button type="button" class="snd-q-b ${gOpen?'on':''}" data-a="ambguide" aria-label="Xem vai trò từng loại âm thanh" aria-expanded="${gOpen}" title="Vai trò &amp; khi nào dùng từng loại">?</button></div><div class="snd-pop-chips">${ambs.map(m=>`<button type="button" class="${cfg.ambient===m.id?'on':''}" data-a="sndamb" data-id="${m.id}" title="${esc(m.when||m.desc||'')}">${esc(m.name)}</button>`).join('')}</div><small class="snd-pop-note">Chỉ tự bật khi đồng hồ tập trung đang chạy (không bật lúc nghỉ).</small><label class="gr vol snd-pop-vol"><span><b>Âm lượng nền tập trung</b><small class="vol-v">${ambVol}%</small></span><input type="range" class="vol-r amb-r" data-vol="amb" min="0" max="100" step="5" value="${ambVol}" style="--p:${ambVol}%"></label></div>
 <div class="snd-pop-sec"><span class="snd-pop-lb">Tiếng nền lúc nghỉ</span><div class="snd-pop-chips">${brkAmbs.map(m=>`<button type="button" class="${cfg.ambientBreak===m.id?'on':''}" data-a="sndambb" data-id="${m.id}">${esc(m.name)}</button>`).join('')}</div><label class="gr vol snd-pop-vol"><span><b>Âm lượng lúc nghỉ</b><small class="vol-v">${brkVol}%</small></span><input type="range" class="vol-r brk-r" data-vol="brk" min="0" max="100" step="5" value="${brkVol}" style="--p:${brkVol}%"></label></div>
 <button type="button" class="snd-pop-more" data-a="openaudio">${ic('settings')}<span>Cài đặt âm thanh chi tiết</span></button>`;
}
function openSoundPopover(anchor){
 const existing=$('#sndpop');
 if(existing){closeSoundPopover();return}
 const pop=document.createElement('div');
 pop.id='sndpop';pop.className='snd-pop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Điều khiển âm thanh nhanh');
 pop.innerHTML=renderSoundPopoverHtml();
 document.body.appendChild(pop);
 const r=anchor?anchor.getBoundingClientRect():{left:16,right:60,top:innerHeight-60,bottom:innerHeight-20};
 const pw=pop.offsetWidth||284,ph=pop.offsetHeight||280;
 const isMobile=innerWidth<900||r.top<120;
 let left=isMobile?Math.min(innerWidth-pw-10,Math.max(10,r.right-pw)):Math.min(innerWidth-pw-12,Math.max(10,r.left));
 let top=isMobile?Math.min(innerHeight-ph-12,r.bottom+8):Math.max(12,r.top-ph-8);
 top=Math.max(10,Math.min(Math.max(10,innerHeight-ph-10),top));
 pop.style.left=left+'px';pop.style.top=top+'px';
}
document.addEventListener('pointerdown',e=>{
 const gp=$('#ambguidepop');
 if(gp&&!e.target.closest('#ambguidepop,.snd-q-b'))closeAmbGuide();
 const pop=$('#sndpop');
 if(pop&&!e.target.closest('#sndpop,#ambguidepop,#sndb,#mhd-snd'))closeSoundPopover();
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if($('#ambguidepop')){e.preventDefault();closeAmbGuide();return}
  if($('#sndpop'))closeSoundPopover();
 }
});
if(typeof window!=='undefined'&&typeof window.addEventListener==='function')window.addEventListener('resize',()=>{const gp=$('#ambguidepop');if(gp&&gp._anchor)positionAmbGuide(gp,gp._anchor)});
document.addEventListener('close',e=>{if(e.target?.id==='dl')closeAmbGuide()},true);

let pmTab='t';
const AFLOAT_HINTS={both:'Tự bật khi chạy Tập trung hoặc Nghỉ',break:'Tự bật khi chạy Nghỉ, tự tắt khi chuyển sang Tập trung',focus:'Tự bật khi chạy Tập trung, tự tắt khi chuyển sang Nghỉ'};
const afloatModeHint=m=>AFLOAT_HINTS[m]||AFLOAT_HINTS.both;
function openPomoCustom(tab){if(tab)pmTab=tab;const f=P.mode==='f',val=f?S.cfg.f:bshort(),ps=getPresets(),mx=f?180:60,T=pmTab;
 const cfg=typeof FocusSound!=='undefined'?FocusSound.getConfig():S.cfg;
 const vol=cfg.vol??60,ambVol=cfg.ambientVol??35,brkVol=cfg.ambientBreakVol??35,muted=!!cfg.muted;
 const packs=typeof FocusSound!=='undefined'?FocusSound.PACKS:[],rings=typeof FocusSound!=='undefined'?FocusSound.RINGTONES:[],ambs=typeof FocusSound!=='undefined'?FocusSound.AMBIENTS:[],ambsBrk=typeof FocusSound!=='undefined'?FocusSound.AMBIENTS_BREAK:[];
 $('#dl').innerHTML=`<form class="fm pmf" id="pform">
 <div class="pmf-top">
  <div class="pmf-h"><span class="pmf-ic">${ic('timer')}</span><h3>Cài đặt Pomodoro</h3><button type="button" class="x" data-a="close" aria-label="Đóng">${ic('x')}</button></div>
  <div class="pmf-tabs">${[['t','Thời gian'],['a','Tự động'],['s','Âm thanh']].map(([i,n])=>`<button type="button" data-a="ptab" data-id="${i}" class="${T===i?'on':''}">${n}</button>`).join('')}</div>
 </div>
 <div class="pmf-body">
  <div class="pmf-p" data-p="t" ${T==='t'?'':'hidden'}>
   <div class="pm-seg2"><button type="button" class="${f?'on':''}" data-a="pmode" data-id="f">Tập trung</button><button type="button" class="${f?'':'on'}" data-a="pmode" data-id="b">Nghỉ ngơi</button></div>
   <div class="step"><button type="button" data-a="pstep" data-id="-1" aria-label="Giảm">−</button><label class="sv"><input type="number" name="m" inputmode="numeric" min="1" max="${mx}" value="${val}" required><span>phút</span></label><button type="button" data-a="pstep" data-id="1" aria-label="Tăng">+</button></div>
   <div class="gl">
    <label class="gr"><span><b>${f?'Thời gian nghỉ riêng':'Thời gian tập trung'}</b><small>${f?'Nghỉ ngay sau phiên tập trung này':'Phiên học đi kèm với giờ nghỉ này'}</small></span><span class="gr-num"><input type="number" name="${f?'mb':'mf'}" inputmode="numeric" min="1" max="${f?60:180}" value="${f?bshort():S.cfg.f}"><em>phút</em></span></label>
   </div>
   <div class="qk"><div class="qk-h"><span>Khung giờ có sẵn &amp; nghỉ riêng</span><button type="button" data-a="qadd">${ic('plus')}Lưu khung giờ</button></div>
    ${ps.length?`<div class="qk-rows">${ps.map(p=>`<div class="qk-row ${p.f===S.cfg.f&&p.b===bshort()?'on':''}"><button type="button" class="qk-pick" data-a="qpreset" data-id="${p.f}:${p.b}"><b>${p.f} phút</b><span>tập trung</span></button><label class="qk-brk"><span>nghỉ</span><input type="number" class="qk-binp" data-qf="${p.f}" inputmode="numeric" min="1" max="60" value="${p.b}"><em>p</em></label><button type="button" class="qx" data-a="qdel" data-id="${p.f}" aria-label="Xóa ${p.f} phút">${ic('x')}</button></div>`).join('')}</div>`:'<p class="qk-e">Chỉnh phút học và phút nghỉ ở trên rồi bấm “Lưu khung giờ”.</p>'}</div>
   <div class="gl">
    <label class="gr"><span><b>Ghi nhận từ</b><small>Bỏ qua phiên ngắn hơn mức này (0 = ghi hết)</small></span><span class="gr-num"><input type="number" name="mr" inputmode="numeric" min="0" max="60" value="${pc('minrec')}"><em>phút</em></span></label>
    ${swH('recp','Ghi nhận phiên kết thúc sớm','Vẫn lưu nếu đạt tối thiểu số phút ở trên')}
   </div>
  </div>
  <div class="pmf-p" data-p="a" ${T==='a'?'':'hidden'}><div class="gl">
   ${swH('ab','Tự động nghỉ','Hết giờ tập trung thì bắt đầu nghỉ luôn')}
   ${swH('af','Tự động tập trung lại','Hết giờ nghỉ thì bắt đầu phiên mới')}
   ${swH('liveAlert','Hiện trên Live Alerts (Android)','Đếm ngược với màu Tập trung / Nghỉ')}
   ${window.FocusAndroid?.isAndroid?`${swH('liveAlertSec','Hiện giây trên thanh Live Alerts (24:19)','Tắt để chỉ hiện phút (24p), tránh nháy số mỗi giây')}<div class="gr"><span><b>Quyền Live Alerts trên OPPO</b><small>${window.FocusAndroid?.getLiveAlertsCapability?.()==='promoted'?'Đã bật Live Alerts (ColorOS 16)':'Bật Cảnh báo trực tiếp cho Focus trong cài đặt'}</small></span><button type="button" class="snd-prev-b" data-a="androidlivecfg">Mở cài đặt</button></div>`:''}
   ${window.FocusDesktop?.isDesktop?`${swH('afloat','Tự động bật đồng hồ trên Taskbar','Ghim đồng hồ gọn vào thanh Taskbar theo chế độ bên dưới')}<div class="snd-sec pmf-afloat-sec" id="afloatModeSec" ${pc('afloat')?'':'hidden'}><div class="snd-sec-h"><span><b>Chế độ tự động bật / tắt</b><small>${afloatModeHint(pc('afloatMode'))}</small></span></div><div class="snd-chips">${[['both','Cả hai'],['break','Chỉ lúc nghỉ'],['focus','Chỉ lúc tập trung']].map(([m,n])=>`<button type="button" class="snd-chip ${(pc('afloatMode')||'both')===m?'on':''}" data-a="afloatmode" data-id="${m}">${n}</button>`).join('')}</div></div>`:''}
   ${swH('syncTimer','Đồng bộ đồng hồ giữa thiết bị','Đồng bộ đếm ngược qua tài khoản Google')}
  </div></div>
  <div class="pmf-p" data-p="s" ${T==='s'?'':'hidden'}>
   <div class="snd-grp">
    <div class="snd-grp-h"><b>Chung &amp; Chất âm</b></div>
    <div class="gl">
     <button type="button" class="sw ${!muted?'on':''}" role="switch" aria-checked="${!muted}" data-a="sndmute"><span><b>Âm thanh toàn ứng dụng</b><small>Tắt toàn bộ hiệu ứng, chuông và tiếng nền</small></span><i></i></button>
     <label class="gr vol"><span><b>Âm lượng hiệu ứng</b><small>Chỉ lưu trên thiết bị này</small><small class="vol-v">${vol}%</small></span><input type="range" class="vol-r" data-vol="sfx" min="0" max="100" step="5" value="${vol}" style="--p:${vol}%"></label>
     <div class="snd-sec">
      <div class="snd-sec-h"><span><b>Chất âm tương tác</b><small>Tích việc, thói quen và nút bấm</small></span><button type="button" class="snd-prev-b" data-a="prevtick">${ic('play')}<span>Nghe thử</span></button></div>
      <div class="snd-grid packs">${packs.map(p=>`<button type="button" class="snd-opt ${cfg.soundPack===p.id?'on':''}" data-a="sndpack" data-id="${p.id}"><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></button>`).join('')}</div>
     </div>
    </div>
   </div>

   <div class="snd-grp">
    <div class="snd-grp-h"><b>Trong lúc Tập trung</b></div>
    <div class="gl">
     ${swH('tkf','Tích tắc khi tập trung','Nhịp gõ đều giúp giữ nhịp làm việc')}
     <div class="snd-sec" data-amb-sec="f">
      <div class="snd-sec-h"><span><b>Tiếng nền tập trung</b><small>Chỉ tự bật khi đồng hồ tập trung đang chạy (không tính giờ nghỉ)</small></span><button type="button" class="snd-q-b" data-a="ambguide" aria-label="Xem vai trò từng loại âm thanh" aria-expanded="false" title="Vai trò &amp; khi nào dùng từng loại">?</button></div>
      <div class="snd-grid ambs">${ambs.map(m=>`<button type="button" class="snd-opt ${cfg.ambient===m.id?'on':''}" data-a="sndamb" data-id="${m.id}" title="${esc(m.when||m.desc||'')}"><b>${esc(m.name)}</b><small>${esc(m.desc)}</small></button>`).join('')}</div>
     </div>
     <label class="gr vol"><span><b>Âm lượng nền tập trung</b><small>Chỉ lưu trên thiết bị này</small><small class="vol-v">${ambVol}%</small></span><input type="range" class="vol-r amb-r" data-vol="amb" min="0" max="100" step="5" value="${ambVol}" style="--p:${ambVol}%"></label>
     ${swH('sndFocus','Chuông báo hết giờ tập trung','Báo khi xong phiên để chuyển sang nghỉ')}
     <div class="snd-sec">
      <div class="snd-sec-h"><span><b>Kiểu chuông hết tập trung</b><small>Chạm chọn để nghe thử</small></span><button type="button" class="snd-prev-b" data-a="prev" data-id="f">${ic('play')}<span>Nghe thử</span></button></div>
      <div class="snd-chips" data-ring-kind="f">${rings.map(r=>`<button type="button" class="snd-chip ${cfg.ringFocus===r.id?'on':''}" data-a="sndringf" data-id="${r.id}" title="${esc(r.desc)}">${esc(r.name)}</button>`).join('')}</div>
     </div>
    </div>
   </div>

   <div class="snd-grp">
    <div class="snd-grp-h"><b>Trong lúc Nghỉ ngơi</b></div>
    <div class="gl">
     <div class="snd-sec">
      <div class="snd-sec-h"><span><b>Tiếng nền lúc nghỉ</b><small>Nhịp tích tắc êm dịu hoặc tắt</small></span><button type="button" class="snd-prev-b" data-a="prevambb">${ic('play')}<span>Nghe thử</span></button></div>
      <div class="snd-chips" data-amb-kind="b">${ambsBrk.map(m=>`<button type="button" class="snd-chip ${cfg.ambientBreak===m.id?'on':''}" data-a="sndambb" data-id="${m.id}">${esc(m.name)}</button>`).join('')}</div>
     </div>
     <label class="gr vol"><span><b>Âm lượng lúc nghỉ</b><small>Chỉ lưu trên thiết bị này</small><small class="vol-v">${brkVol}%</small></span><input type="range" class="vol-r brk-r" data-vol="brk" min="0" max="100" step="5" value="${brkVol}" style="--p:${brkVol}%"></label>
     ${swH('sndBreak','Chuông báo hết giờ nghỉ','Báo khi hết giờ nghỉ')}
     <div class="snd-sec">
      <div class="snd-sec-h"><span><b>Kiểu chuông hết nghỉ</b><small>Chạm chọn để nghe thử</small></span><button type="button" class="snd-prev-b" data-a="prev" data-id="b">${ic('play')}<span>Nghe thử</span></button></div>
      <div class="snd-chips" data-ring-kind="b">${rings.map(r=>`<button type="button" class="snd-chip ${cfg.ringBreak===r.id?'on':''}" data-a="sndringb" data-id="${r.id}" title="${esc(r.desc)}">${esc(r.name)}</button>`).join('')}</div>
     </div>
    </div>
   </div>

   <div class="snd-grp">
    <div class="snd-grp-h"><b>Điều khiển Đồng hồ</b></div>
    <div class="gl">
     ${swH('sfxPomoAct','Âm bấm đồng hồ','Bắt đầu, Tạm dừng và Đặt lại')}
     ${swH('vib','Rung khi hết giờ','Trên thiết bị hỗ trợ')}
    </div>
   </div>

   <div class="snd-grp">
    <div class="snd-grp-h"><b>Nhiệm vụ &amp; Thói quen</b></div>
    <div class="gl">
     ${swH('sfxTask','Tích Nhiệm vụ &amp; 12 Tuần','Âm hoàn thành và bỏ tích')}
     ${swH('sfxHabit','Thói quen &amp; Quân hàm','Âm tích thói quen và thăng cấp')}
     ${swH('sfxUi','Phản hồi thao tác nhẹ','Thêm việc, kéo thả, xóa và cảnh báo')}
    </div>
   </div>
  </div>
 </div>
 </form>`;
 const dl=$('#dl');if(!dl.open)dl.showModal();
 if(T==='t'){const i=$('#pform input[name="m"]');if(i)i.focus()}
}
function applyPomoTimeFields(opts={}){
 const f=$('#pform');if(!f)return;
 const isF=P.mode==='f',clamp=!!opts.clamp;
 const mInp=f.querySelector('input[name="m"]');
 const otherInp=f.querySelector(`input[name="${isF?'mb':'mf'}"]`);
 const mrInp=f.querySelector('input[name="mr"]');
 let changed=false,timerChanged=false;

 const rawMr=mrInp?String(mrInp.value??'').trim():'';
 if(rawMr!==''||clamp){
  const mr=Math.max(0,Math.min(60,Math.round(+(rawMr||0))));
  if(mrInp&&clamp&&String(mr)!==rawMr)mrInp.value=mr;
  if(S.cfg.minrec!==mr){S.cfg.minrec=mr;changed=true}
 }

 const rawM=mInp?String(mInp.value??'').trim():'';
 const mxM=isF?180:60;
 if(rawM!==''||clamp){
  const parsed=Math.round(+rawM);
  if(Number.isFinite(parsed)&&(clamp||(parsed>=1&&parsed<=mxM))){
   const v=Math.max(1,Math.min(mxM,parsed));
   if(mInp&&clamp&&String(v)!==rawM)mInp.value=v;
   if(isF){
    if(S.cfg.f!==v){
     S.cfg.f=v;
     const mp=getPresets().find(x=>x.f===v);
     if(mp){S.cfg.b=mp.b;if(otherInp)otherInp.value=mp.b}
     changed=true;timerChanged=true;
    }
   }else{
    if(S.cfg.b!==v){S.cfg.b=v;changed=true;timerChanged=true}
   }
  }
 }

 const rawO=otherInp?String(otherInp.value??'').trim():'';
 const mxO=isF?60:180;
 if(rawO!==''||clamp){
  const parsed=Math.round(+rawO);
  if(Number.isFinite(parsed)&&(clamp||(parsed>=1&&parsed<=mxO))){
   const ov=Math.max(1,Math.min(mxO,parsed));
   if(otherInp&&clamp&&String(ov)!==rawO)otherInp.value=ov;
   if(isF){
    if(S.cfg.b!==ov){S.cfg.b=ov;changed=true;timerChanged=true}
   }else{
    if(S.cfg.f!==ov){S.cfg.f=ov;changed=true;timerChanged=true}
   }
  }
 }

 const ps=getPresets(),curF=S.cfg.f,curB=bshort(),curPreset=ps.find(x=>x.f===curF);
 if(curPreset&&curPreset.b!==curB){
  curPreset.b=curB;S.cfg.qp=ps;changed=true;
  const binp=f.querySelector(`.qk-binp[data-qf="${curF}"]`);
  if(binp&&String(binp.value)!==String(curB))binp.value=curB;
 }
 f.querySelectorAll('.qk-row').forEach(row=>{
  const qf=+(row.querySelector('.qk-binp')?.dataset.qf||0);
  row.classList.toggle('on',qf===curF);
 });

 if(!changed)return;
 if(timerChanged&&!isDirty()){
  P.tot=pBaseTotal();P.left=P.tot;P.remoteOwner='';
  save(1);pSave('preset');renderPomo();
 }else{
  save(1);
  if(timerChanged)renderPomo();
 }
}
function logDdOptHtml(id,lbl,cur,meta=''){const on=String(id)===String(cur);return `<button type="button" class="dd-o ${on?'on':''}" role="option" aria-selected="${on}" data-a="ddo" data-id="${esc(id)}"><span class="dd-t">${lbl}</span>${meta||''}${on?ic('check'):''}</button>`}
function logDdMenuHtml(curTid,q='',showDone=false){
 const qr=(q||'').trim().toLowerCase();
 const todoAll=S.tasks.filter(x=>!x.done).sort(cmp);
 const doneAll=S.tasks.filter(x=>x.done);
 const curDone=curTid?doneAll.find(x=>x.id===curTid):null;
 const extraDone=doneAll.filter(x=>x.id!==curTid);
 let rows='';
 if(!qr)rows+=logDdOptHtml('','Không gắn việc / Nhập tên riêng',curTid);
 const todo=qr?todoAll.filter(x=>x.t.toLowerCase().includes(qr)).slice(0,30):todoAll;
 if(todo.length)rows+=`<div class="dd-sep" role="presentation">Đang làm (${todo.length})</div>`+todo.map(x=>logDdOptHtml(x.id,taskDdLabelHtml(x),curTid,taskDayMetaHtml(x))).join('');
 if(qr){
  const doneMatches=[...doneAll].reverse().filter(x=>x.t.toLowerCase().includes(qr)).slice(0,20);
  if(doneMatches.length)rows+=`<div class="dd-sep" role="presentation">Đã hoàn thành (${doneMatches.length})</div>`+doneMatches.map(x=>logDdOptHtml(x.id,taskDdLabelHtml(x),curTid,taskDayMetaHtml(x))).join('');
  if(!todo.length&&!doneMatches.length)rows+='<div class="dd-empty">Không tìm thấy nhiệm vụ nào</div>';
 }else if(showDone){
  const cap=25,rec=[...(curDone?[curDone]:[]),...extraDone.slice(-cap).reverse()];
  if(rec.length)rows+=`<div class="dd-sep" role="presentation">Đã hoàn thành (${doneAll.length})</div>`+rec.map(x=>logDdOptHtml(x.id,taskDdLabelHtml(x),curTid,taskDayMetaHtml(x))).join('');
  if(extraDone.length>cap)rows+=`<div class="dd-note">Hiển thị ${cap} việc gần nhất · gõ tên để tìm trong ${doneAll.length} việc</div>`;
  rows+=`<button type="button" class="dd-more" data-a="logdone" data-id="0">Thu gọn việc đã xong</button>`;
 }else{
  if(curDone)rows+=`<div class="dd-sep" role="presentation">Đang gắn với phiên</div>`+logDdOptHtml(curDone.id,taskDdLabelHtml(curDone),curTid,taskDayMetaHtml(curDone));
  if(extraDone.length)rows+=`<button type="button" class="dd-more" data-a="logdone" data-id="1">Xem việc đã xong (${extraDone.length})</button>`;
 }
 return rows;
}
function openLogEdit(id){
 const l=S.log.find(x=>String(x.id||x.ts)===String(id));if(!l)return;
 const s=new Date(l.ts),f=new Date(l.e||l.ts+l.m*6e4),curTid=l.tid&&task(l.tid)?l.tid:'';
 const tCur=curTid?task(curTid):null,curLbl=tCur?taskDdLabelHtml(tCur):'',curMeta=tCur?taskDayMetaHtml(tCur):'';
 const needSearch=S.tasks.length>4||S.tasks.some(x=>x.done);
 const opts=[['','Không gắn việc / Nhập tên riêng'],...(tCur?[[tCur.id,curLbl,curMeta]]:[])];
 $('#dl').innerHTML=`<form class="fm" id="logform" data-id="${esc(l.id||l.ts)}">
  <div class="pmf-h"><span class="pmf-ic">${ic('history')}</span><h3>Sửa phiên tập trung</h3><button type="button" class="x" data-a="close" aria-label="Đóng">${ic('x')}</button></div>
  <p class="hint" style="margin:0">${fmtDate(ds(s))} · ${tfm(s.getHours()*60+s.getMinutes())} – ${tfm(f.getHours()*60+f.getMinutes())}</p>
  <label>Nhiệm vụ gắn với phiên${dd({key:'logtask',val:curTid,ph:'Không gắn việc / Nhập tên riêng',opts})}</label>
  <input type="hidden" name="tid" value="${esc(curTid)}">
  <label class="log-n-wrap" ${curTid?'hidden':''}>Tên hiển thị (khi không gắn việc)<input type="text" name="n" value="${esc(curTid?'':(l.n||''))}" placeholder="Vd: Ôn bài, Đọc sách…"></label>
  <label>Thời lượng (phút)<input type="number" name="m" inputmode="numeric" min="1" max="480" value="${Math.max(1,Math.round(l.m))}" required></label>
  <div class="fb"><button type="button" class="del" data-a="logdel" data-id="${esc(l.id||l.ts)}">Xóa phiên</button><span class="sp"></span><button type="button" data-a="close">Hủy</button><button type="submit" class="pri">Lưu</button></div>
 </form>`;
 const dm=$('#logform .dd-m');
 if(dm)dm.innerHTML=(needSearch?`<div class="dd-srch">${ic('search')}<input type="search" id="log-dd-q" autocomplete="off" placeholder="Tìm nhiệm vụ…"></div>`:'')+`<div class="dd-list">${logDdMenuHtml(curTid,'',false)}</div>`;
 const dl=$('#dl');if(!dl.open)dl.showModal();
}
let lastQsDur=60;
function qsTaskMenuHtml(curTid,q=''){
 const qr=(q||'').trim().toLowerCase(),todoAll=S.tasks.filter(x=>!x.done).sort(cmp);
 const rows=qr?todoAll.filter(x=>x.t.toLowerCase().includes(qr)).slice(0,30):todoAll;
 if(!rows.length)return '<div class="dd-empty">Không tìm thấy nhiệm vụ nào</div>';
 return rows.map(x=>{const on=String(x.id)===String(curTid);return `<button type="button" class="dd-o ${on?'on':''}" role="option" aria-selected="${on}" data-a="ddo" data-id="${esc(x.id)}"><span class="dd-t">${taskDdLabelHtml(x)}</span>${taskDayMetaHtml(x)}${on?ic('check'):''}</button>`}).join('');
}
function qsSyncRange(f){
 if(!f)return;
 const dVal=f.querySelector('input[name="day"]')?.value||day;
 const stVal=f.querySelector('input[name="st"]')?.value||'08:00';
 const parts=/^(\d{1,2}):(\d{2})$/.exec(stVal);
 const sm=parts?Math.max(0,Math.min(1425,(+parts[1])*60+(+parts[2]))):480;
 const dur=Math.max(15,Math.min(480,Math.round(+(f.querySelector('input[name="d"]')?.value||60))));
 const end=Math.min(1440,sm+dur),sClamped=Math.min(sm,1440-dur);
 const sub=$('#qs-range');if(sub)sub.textContent=`${fmtDate(dVal)} · ${tfm(sClamped)} – ${tfm(end)} (${dur} phút)`;
 f.querySelectorAll('.qs-dur').forEach(b=>b.classList.toggle('on',+b.dataset.id===dur));
}
function openQuickSched(dKey,startMin,customDur){
 const key=/^\d{4}-\d{2}-\d{2}$/.test(dKey||'')?dKey:day;
 const dur=Math.max(15,Math.min(480,Math.round(+customDur||lastQsDur||60)));
 const s=Math.max(0,Math.min(1440-dur,Math.round((+startMin||0)/15)*15));
 const todo=S.tasks.filter(x=>!x.done).sort(cmp),ls=visibleLists();
 const listOpts=[['','Không có danh sách'],...ls.map(l=>[l.id,`<b class="ldot" style="background:${l.c}"></b>${esc(l.n)}`])];
 $('#dl').innerHTML=`<form class="fm" id="qsform" novalidate>
  <div class="pmf-h"><span class="pmf-ic">${ic('calendar')}</span><h3>Thêm lịch trình</h3><button type="button" class="x" data-a="close" aria-label="Đóng">${ic('x')}</button></div>
  <p class="hint qs-sub" id="qs-range">${fmtDate(key)} · ${tfm(s)} – ${tfm(Math.min(1440,s+dur))} (${dur} phút)</p>
  ${todo.length?`<div class="pm-seg2"><button type="button" class="on" data-a="qsmode" data-id="new">Việc mới</button><button type="button" data-a="qsmode" data-id="pick">Việc có sẵn (${todo.length})</button></div>`:''}
  <input type="hidden" name="mode" value="new">
  <div class="qs-new-wrap">
   <label>Tên công việc<input type="text" name="t" placeholder="Vd: Học từ vựng, Họp nhóm…" maxlength="80" autocomplete="off"></label>
   <div class="fr qs-meta-row">
    <label>Danh sách${dd({key:'qslist',val:'',ph:'Không có danh sách',opts:listOpts})}<input type="hidden" name="l" value="inbox"></label>
    <div class="qs-pri-f"><span class="qs-lb">Ưu tiên</span><div class="pr">${['Không','Thấp','Vừa','Cao'].map((n,i)=>`<button type="button" data-a="qspri" data-id="${i}" class="p${i} ${i===0?'on':''}">${n}</button>`).join('')}</div><input type="hidden" name="p" value="0"></div>
   </div>
  </div>
  ${todo.length?`<div class="qs-pick-wrap" hidden><label>Chọn việc có sẵn${dd({key:'qstask',val:'',ph:'Chọn một công việc…',opts:[['','Chọn một công việc…']]})}<input type="hidden" name="tid" value=""></label></div>`:''}
  <div class="fr">
   <label>Ngày<input type="date" name="day" value="${esc(key)}" required></label>
   <label>Giờ bắt đầu<input type="time" name="st" value="${tfm(s)}" step="300" required></label>
  </div>
  <div class="qs-dur-f"><span class="qs-lb">Thời lượng (phút)</span><div class="qs-dur-row"><div class="qs-durs">${[15,30,45,60,90].map(v=>`<button type="button" class="qs-dur ${v===dur?'on':''}" data-a="qsdur" data-id="${v}">${v}p</button>`).join('')}</div><label class="qs-d-inp"><input type="number" name="d" inputmode="numeric" min="15" max="480" value="${dur}" required><span>phút</span></label></div></div>
  <div class="fb"><span class="sp"></span><button type="button" data-a="close">Hủy</button><button type="submit" class="pri">Thêm vào lịch</button></div>
 </form>`;
 const dm=$('#qsform [data-dd="qstask"] .dd-m');
 if(dm)dm.innerHTML=(todo.length>5?`<div class="dd-srch">${ic('search')}<input type="search" id="qs-dd-q" autocomplete="off" placeholder="Tìm nhiệm vụ…"></div>`:'')+`<div class="dd-list">${qsTaskMenuHtml('','')}</div>`;
 const dl=$('#dl');
 if(dl&&!dl.dataset.qsBound){dl.dataset.qsBound='1';dl.addEventListener('close',()=>$$('.blk.dnd-create').forEach(x=>x.remove()))}
 if(!dl.open)dl.showModal();
 $('#qsform input[name="t"]')?.focus();
}

async function listEditor(id){const l=id&&visibleLists().find(x=>x.id===id),used=visibleLists().map(x=>x.c),col=l?l.c:(LCOL.find(c=>!used.includes(c))||LCOL[visibleLists().length%LCOL.length]);
 const r=await uiDialog({icon:'tag',title:l?'Sửa danh sách':'Danh sách mới',msg:l?'':'Đặt tên và chọn màu. Kéo việc vào danh sách ở thanh bên, tên nhóm sẽ tự hiện trước tên việc.',
  fields:[{name:'n',label:'Tên danh sách',value:l?l.n:'',ph:'Vd: Toán, Anh, Dự án…',req:true,max:30},{name:'c',type:'swatch',label:'Màu',value:col}],ok:l?'Lưu':'Tạo',extra:l?'Xóa danh sách':'',extraKind:'dg'});
 if(!r)return;
 if(r.__x){const n=S.tasks.filter(t=>t.l===l.id).length;
  if(!await uiConfirm('Xóa danh sách “'+l.n+'”?',n?n+' việc trong danh sách vẫn giữ lại ở Nhiệm vụ (không gắn danh sách).':'Danh sách đang trống.','Xóa','dg'))return;
  S.tasks.forEach(t=>{if(t.l===l.id)t.l='inbox'});if(S.q12?.cycles)S.q12.cycles.forEach(c=>c.actions?.forEach(a=>{if(a.l===l.id)a.l='inbox'}));if(typeof Q12ST!=='undefined'){if(Q12ST.listFilter===l.id)Q12ST.listFilter='';if(Q12ST.addListId===l.id)Q12ST.addListId=''}S.lists=S.lists.filter(x=>x.id!==l.id);if(flt==='l:'+l.id)flt='all';save();render();toast('Đã xóa danh sách “'+l.n+'”','ok');return}
 const n=r.n.trim();if(visibleLists().some(x=>x.id!==(l&&l.id)&&x.n.toLowerCase()===n.toLowerCase()))return toast('Đã có danh sách tên “'+n+'”','warn');
 if(l){l.n=n;l.c=r.c;save();render();toast('Đã lưu danh sách','ok')}else{const nid=uid();S.lists.push({id:nid,n,c:r.c});save();A.go('l:'+nid);toast('Đã tạo danh sách “'+n+'”','ok')}}
function burst(b){for(let i=0;i<9;i++){const p=document.createElement('span'),a=i/9*2*Math.PI+Math.random()*.5,r=17+Math.random()*9;p.className='pt';p.style.setProperty('--dx',Math.cos(a)*r+'px');p.style.setProperty('--dy',Math.sin(a)*r+'px');p.style.animationDelay=Math.random()*.06+'s';b.appendChild(p)}}
async function delTask(id){const t=task(id);if(!t)return;if(!await uiConfirm('Xóa việc này?','“'+t.t+'” và các khối giờ của việc này sẽ bị xóa.','Xóa','dg'))return;
 FocusSound?.play?.('uiDelete');
 S.blocks.filter(b=>b.tid===id).forEach(gDel);S.tasks=S.tasks.filter(x=>x.id!==id);S.blocks=S.blocks.filter(b=>b.tid!==id);if(S.q12?.cycles)S.q12.cycles.forEach(c=>c.actions?.forEach(a=>{if(a.tid===id)a.tid=''}));if(sel===id){sel=null;selPos=null}if(P.tid===id&&!P.run){P.tid=null;pSave()}save();render();toast('Đã xóa việc','ok')}
function syncQ12TaskList(tid,lid){if(!S.q12?.cycles)return;S.q12.cycles.forEach(c=>c.actions?.forEach(a=>{if(a.tid===tid)a.l=lid||'inbox'}))}
function syncQ12TaskEst(tid,est){if(!S.q12?.cycles)return;const v=Math.max(0,Math.min(480,Math.round(+est||0)));S.q12.cycles.forEach(c=>c.actions?.forEach(a=>{if(a.tid===tid){if(v>=15)a.est=v;else delete a.est}}))}
function assignList(tid,lid){const t=task(tid);if(!t)return;
 if(!lid||lid==='inbox'){if(listOf(t).id==='inbox')return toast('Việc chưa gắn danh sách nào','info');t.l='inbox';syncQ12TaskList(tid,'inbox');FocusSound?.play?.('uiSchedule');save();render();toast('Đã bỏ khỏi danh sách','ok');return}
 const L=visibleLists().find(x=>x.id===lid);if(!L)return;
 if(listOf(t).id===lid)return toast('Việc đã nằm trong “'+L.n+'”','info');
 t.l=lid;syncQ12TaskList(tid,lid);FocusSound?.play?.('uiSchedule');save();render();toast('Đã chuyển vào “'+L.n+'”','ok')}

const place=(tid,m,targetDay=day)=>{const t=task(tid);if(!t)return;const dKey=targetDay||day,dur=Math.max(15,t.est||60);if(!t.due&&!t.rep)t.due=dKey;S.blocks.push({id:uid(),tid,day:dKey,s:Math.max(0,Math.min(1440-dur,Math.round(m/15)*15)),d:dur,mu:Date.now()});pick=null;FocusSound?.play?.('uiSchedule');save();render()};
function ensureQ12Task(aid,opts={}){
 if(!aid||!S.q12?.cycles)return null;
 const cycle=(typeof q12Cur==='function'?q12Cur():S.q12.cycles.find(c=>c.id===S.q12.cur)||S.q12.cycles[0]);
 const a=cycle?.actions?.find(x=>x.id===aid);
 if(!a)return null;
 let t=a.tid?task(a.tid):null;
 if(t)return t;
 const g=a.gid?(cycle.goals||[]).find(x=>x.id===a.gid):null;
 const aLid=listOf(a).id;
 t={
  id:uid(),
  t:a.t,
  done:!!a.done,
  l:aLid!=='inbox'?aLid:'inbox',
  p:2,
  imp:true,
  u:false,
  tags:[],
  due:opts.due!==undefined?opts.due:'',
  est:Math.max(0,Math.round(+a.est||0)),
  note:g?`Mục tiêu quý: ${g.icon?g.icon+' ':''}${g.title} (Tuần ${a.wk})`:`Kế hoạch quý · Tuần ${a.wk}`,
  q12Aid:a.id
 };
 S.tasks.push(t);
 a.tid=t.id;
 return t;
}
function openWkCfgModal(){
 const c=wkCfg();
 const hOpts=(lo,hi)=>Array.from({length:hi-lo+1},(_,i)=>lo+i).map(h=>`<option value="${h}">${pad(h)}:00</option>`).join('');
 $('#dl').innerHTML=`<form class="fm" id="wkcfg-form">
  <div class="pmf-h"><span class="pmf-ic">${ic('clock')}</span><h3>Khung giờ Lịch Tuần</h3><button type="button" class="x" data-a="close" aria-label="Đóng">${ic('x')}</button></div>
  <p class="hint">Hệ thống chỉ tính công suất và gợi ý khung giờ rảnh trong khung giờ sinh hoạt này.</p>
  <div class="fr">
   <label>Bắt đầu ngày<select name="wkStartHr">${hOpts(0,18)}</select></label>
   <label>Kết thúc ngày<select name="wkEndHr">${hOpts(6,24)}</select></label>
  </div>
  <div class="qs-dur-f">
   <span class="qs-lb">Ngưỡng khung rảnh tối thiểu</span>
   <div class="qs-durs">${[30,60,90].map(v=>`<button type="button" class="qs-dur ${c.minFree===v?'on':''}" data-a="wkfmin" data-id="${v}">${v}p</button>`).join('')}</div>
   <input type="hidden" name="wkFreeMin" value="${c.minFree}">
  </div>
  <div class="fb"><span class="sp"></span><button type="button" data-a="close">Hủy</button><button type="submit" class="pri">Lưu</button></div>
 </form>`;
 const fm=$('#wkcfg-form');
 if(fm){fm.wkStartHr.value=String(c.startHr);fm.wkEndHr.value=String(c.endHr)}
 const dl=$('#dl');if(!dl.open)dl.showModal();
}
function setTaskDue(t,newDue){
 if(!t)return;
 const oldDue=t.due||'';
 newDue=newDue||'';
 t.due=newDue;
 if(oldDue&&oldDue!==newDue){
  const moved=[],rm=[];
  S.blocks.forEach(b=>{
   if(b.tid!==t.id||b.day!==oldDue)return;
   if(newDue&&!S.blocks.some(x=>x.tid===t.id&&x.day===newDue&&x.s===b.s))moved.push(b);
   else rm.push(b);
  });
  moved.forEach(b=>{b.day=newDue;b.mu=Date.now()});
  if(rm.length){rm.forEach(gDel);const rmSet=new Set(rm);S.blocks=S.blocks.filter(b=>!rmSet.has(b))}
 }
}
function tgPreview(tg,clientY,tid,q12Act){
 if(!tg){tgPreviewClear();return}
 const t=tid&&task(tid),est=(t&&t.est)||(q12Act&&q12Act.est)||60,dur=Math.max(15,Math.min(480,+est||60)),r=tg.getBoundingClientRect();
 const s=Math.max(0,Math.min(1440-dur,Math.round((clientY-r.top)/15)*15)),end=s+dur;
 let pv=tg.querySelector('.blk.dnd-preview');
 if(!pv){pv=document.createElement('div');pv.className='blk dnd-preview';tg.appendChild(pv)}
 const h=Math.max(dur,24);pv.className='blk dnd-preview'+(h<42?' compact':'');
 const lblTxt=t?t.t:(q12Act?q12Act.t:'Nhiệm vụ');
 pv.style.setProperty('--c',t?pcolVar(t):'var(--q2)');pv.style.top=s+'px';pv.style.height=h+'px';
 pv.innerHTML=`<span class="blk-bt">${esc(lblTxt)}</span><small>${pad(s/60|0)}:${pad(s%60)}–${pad(end/60|0)}:${pad(end%60)}</small>`;
}
function tgPreviewClear(){$$('.blk.dnd-preview').forEach(x=>x.remove())}
function reorderInGroup(srcId,dstId,after,lstEl){
 if(!srcId||!dstId||srcId===dstId||!lstEl)return false;
 const ids=[...lstEl.querySelectorAll(':scope > .row[data-drag]')].map(r=>r.dataset.drag).filter(Boolean);
 const si=ids.indexOf(srcId);if(si<0)return false;
 ids.splice(si,1);
 const di=ids.indexOf(dstId);if(di<0)return false;
 ids.splice(after?di+1:di,0,srcId);
 ids.forEach((id,i)=>{const t=task(id);if(t)t.ord=i+1});
 FocusSound?.play?.('uiSchedule');save();render();return true;
}
const minOf=(e,el)=>e.clientY-el.getBoundingClientRect().top;
const A={
pdate:(id,b)=>{const t=task(sel);if(!t)return;dpOpen(b,{value:t.due,onPick:v=>{setTaskDue(t,v);save();render()}})},
dbdue:(id)=>{const t=task(sel);if(!t)return;setTaskDue(t,id||'');FocusSound?.play?.('uiSchedule');save();render()},
dbest:(id)=>{const t=task(sel);if(!t)return;const raw=Math.max(0,Math.min(480,Math.round(+id||0)));const next=(raw>0&&Math.round(+t.est||0)===raw)?0:raw;t.est=next;syncQ12TaskEst(t.id,next);FocusSound?.play?.('uiSchedule');save();render()},
ptime:(id,b)=>{const t=task(sel);if(!t)return;let ch=false;tpOpen(b,{value:t.tm,onPick:v=>{t.tm=v;ch=true;b.classList.toggle('empty',!v);b.querySelector('span').textContent=v||'Chọn giờ';save(1)},onClose:()=>{if(ch)render()}})},
rowmenu:(id,b)=>{const r=b?.getBoundingClientRect();sel=id;selPane=b?.closest('.nv-right,.mx')?'m':'l';selPos=(r&&innerWidth>=900)?{x:r.right,y:r.bottom}:null;const t=task(id);if(t&&!t.done)pSetTask(id);render()},
dup:id=>{const t=task(id);if(!t)return;const n=JSON.parse(JSON.stringify(t));n.id=uid();n.t=t.t+' (bản sao)';n.done=false;delete n.q12Aid;delete n.doneAt;delete n.ord;(n.sub||[]).forEach(x=>x.d=false);S.tasks.push(n);sel=n.id;FocusSound?.play?.('uiAdd');save();render();toast('Đã nhân bản việc','ok')},
srng:id=>{ST.rng=id;ST.off=0;render()},soff:id=>{ST.off=Math.min(0,ST.off+ +id);render()},sgrp:id=>{ST.grp=id;render()},
str:id=>{ST.tr=id;ST.toff=0;render()},stoff:id=>{ST.toff=Math.min(0,ST.toff+ +id);render()},shmore:()=>{ST.hn+=15;render()},
scs:(id,b)=>dpOpen(b,{value:ST.cs||dstr(-6),clear:false,onPick:v=>{if(v){ST.cs=v;if(ST.ce&&ST.ce<v)ST.ce=v;render()}}}),
sce:(id,b)=>dpOpen(b,{value:ST.ce||dstr(),clear:false,onPick:v=>{if(v){ST.ce=v;if(ST.cs&&ST.cs>v)ST.cs=v;render()}}}),
logedit:id=>openLogEdit(id),
logdel:async id=>{const l=S.log.find(x=>String(x.id||x.ts)===String(id));if(!l)return;if(!await uiConfirm('Xóa phiên tập trung này?',fmt(l.m)+(l.n?' · '+l.n:'')+' sẽ bị xóa khỏi thống kê.','Xóa','dg'))return;FocusSound?.play?.('uiDelete');S.log=S.log.filter(x=>x!==l);$('#dl').open&&$('#dl').close();save();render();toast('Đã xóa phiên','ok')},
tog:(id,b)=>{S.cfg[id]=!pc(id);if(id==='sndFocus'||id==='sndBreak')S.cfg.snd=!!(pc('sndFocus')||pc('sndBreak'));save(1);b.classList.toggle('on',!!S.cfg[id]);b.setAttribute('aria-checked',String(!!S.cfg[id]));if(id==='syncTimer'){if(S.cfg[id]){if(typeof listenTimer==='function')listenTimer();if(typeof pullTimer==='function')void pullTimer()}else if(typeof unlistenTimer==='function')unlistenTimer()}if(id==='liveAlert'){window.FocusAndroid?.setLiveAlertsEnabled?.(!!S.cfg[id]);if(typeof pipRender==='function')pipRender()}if(id==='liveAlertSec'){window.FocusAndroid?.setLiveAlertShowSeconds?.(!!S.cfg[id]);if(typeof pipRender==='function')pipRender()}if(id==='tkf'&&S.cfg[id])tick(false,true);if(id==='tkb'&&S.cfg[id])tick(true,true);if(id==='sndFocus'&&S.cfg[id])FocusSound?.previewRingtone?.(S.cfg.ringFocus||'classic','f');if(id==='sndBreak'&&S.cfg[id])FocusSound?.previewRingtone?.(S.cfg.ringBreak||'crystal','b');if(id==='sfxTask'&&S.cfg[id])FocusSound?.play?.('taskCheck',{force:true,ignoreMute:true});if(id==='sfxHabit'&&S.cfg[id])FocusSound?.play?.('habitCheck',{force:true,ignoreMute:true});if(id==='sfxPomoAct'&&S.cfg[id])FocusSound?.play?.('pomoStart',{force:true,ignoreMute:true});if(id==='sfxUi'&&S.cfg[id])FocusSound?.play?.('uiAdd',{force:true,ignoreMute:true});if(id==='ambientAuto')FocusSound?.syncAmbient?.();syncSoundButtons();if(id==='afloat'){const sec=$('#afloatModeSec');if(sec)sec.hidden=!S.cfg[id];if(S.cfg[id]){if(typeof syncAutoFloat==='function')syncAutoFloat();else if(P.run&&typeof pipOpen==='function')pipOpen()}}},
afloatmode:(id,b)=>{if(id!=='both'&&id!=='focus'&&id!=='break')return;S.cfg.afloatMode=id;save(1);const sec=b?.closest('#afloatModeSec')||$('#afloatModeSec');if(sec){sec.querySelectorAll('[data-a="afloatmode"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));const sm=sec.querySelector('.snd-sec-h small');if(sm)sm.textContent=afloatModeHint(id)}if(typeof syncAutoFloat==='function')syncAutoFloat()},
androidlivecfg:()=>{window.FocusAndroid?.openLiveAlertsSettings?.()},
pnotif:()=>{if(!window.FocusAndroid?.isAndroid)return;if(window.FocusAndroid.hasNotificationPermission?.()){renderPomo();toast('Thông báo trên app đã được bật','ok');return}window.FocusAndroid.requestNotificationPermission?.();toast('Hãy bấm “Cho phép” trên hộp thoại quyền thông báo của điện thoại.','info',5000)},
pskip:()=>pSkip(),
resort:()=>{const scoped=view==='today'?S.tasks.filter(pass):view==='plan'?(cmode==='d'?S.tasks.filter(t=>!t.done&&(t.due===day||(day===dstr()&&t.due&&t.due<day)||S.blocks.some(b=>b.tid===t.id&&b.day===day&&isActiveBlock(b)))):S.tasks.filter(t=>!t.done&&t.due===day)):S.tasks;
 const hadScoped=scoped.some(t=>Number.isFinite(t.ord)),list=hadScoped?scoped:S.tasks,hadAny=list.some(t=>Number.isFinite(t.ord));
 if(!hadAny){render();return toast('Danh sách đã theo thứ tự Cao → Thấp','info')}
 list.forEach(t=>{delete t.ord});save();render();toast('Đã sắp xếp lại theo mức ưu tiên Cao → Thấp','ok')},
logdone:(id)=>{const f=$('#logform');if(!f)return;const tid=f.querySelector('input[name="tid"]')?.value||'',lst=f.querySelector('.dd-list'),dm=f.querySelector('.dd-m');if(!lst)return;const show=id==='1';lst.dataset.done=show?'1':'0';lst.innerHTML=logDdMenuHtml(tid,f.querySelector('#log-dd-q')?.value||'',show);if(dm)dm.scrollTop=show?dm.scrollTop:0},
ddt:(id,b)=>{const d=b.closest('.dd'),o=d.classList.contains('open');$$('.dd.open').forEach(x=>x.classList.remove('open'));if(!o){d.classList.add('open');if(d.dataset.dd==='logtask'&&innerWidth>=900)d.querySelector('#log-dd-q')?.focus();if(d.dataset.dd==='qstask'&&innerWidth>=900)d.querySelector('#qs-dd-q')?.focus()}},
ddo:(id,b)=>{const d=b.closest('.dd'),k=d.dataset.dd;d.classList.remove('open');
 const syncBtnMeta=(btn,opt)=>{if(!btn)return;btn.querySelector('.dd-meta')?.remove();const m=opt?.querySelector('.dd-meta');if(m)btn.insertBefore(m.cloneNode(true),btn.querySelector('.ic')||null)};
 if(k&&k.startsWith('q12')&&typeof q12OnDropdown==='function'&&q12OnDropdown(k,id,d,b))return;
 if(k==='ptask'){if(typeof pSwitchTask==='function')pSwitchTask(id||null);else if(pSetTask(id||null))renderPomo();return}
 if(k==='logtask'){const f=$('#logform');if(!f)return;const inp=f.querySelector('input[name="tid"]'),nw=f.querySelector('.log-n-wrap'),btn=d.querySelector('.dd-b'),lb=b.querySelector('span')?.innerHTML||'Không gắn việc / Nhập tên riêng';
  if(inp)inp.value=id||'';if(nw)nw.hidden=!!id;btn.classList.toggle('empty',!id);const sp=btn.querySelector('span');if(sp)sp.innerHTML=lb;syncBtnMeta(btn,id?b:null);
  d.querySelectorAll('.dd-o').forEach(o=>{const on=o.dataset.id===String(id);o.classList.toggle('on',on);o.setAttribute('aria-selected',String(on))});return}
 if(k==='qslist'){const f=$('#qsform');if(!f)return;const inp=f.querySelector('input[name="l"]'),btn=d.querySelector('.dd-b'),lb=b.querySelector('span')?.innerHTML||'Không có danh sách';
  if(inp)inp.value=id||'inbox';btn.classList.toggle('empty',!id);const sp=btn.querySelector('span');if(sp)sp.innerHTML=lb;
  d.querySelectorAll('.dd-o').forEach(o=>{const on=o.dataset.id===String(id);o.classList.toggle('on',on);o.setAttribute('aria-selected',String(on))});return}
 if(k==='qstask'){const f=$('#qsform');if(!f)return;const inp=f.querySelector('input[name="tid"]'),btn=d.querySelector('.dd-b'),lb=b.querySelector('span')?.innerHTML||'Chọn một công việc…',t=id&&task(id);
  if(inp)inp.value=id||'';btn.classList.toggle('empty',!id);const sp=btn.querySelector('span');if(sp)sp.innerHTML=lb;syncBtnMeta(btn,id?b:null);
  d.querySelectorAll('.dd-o').forEach(o=>{const on=o.dataset.id===String(id);o.classList.toggle('on',on);o.setAttribute('aria-selected',String(on))});
  if(t&&t.est>=15){const di=f.querySelector('input[name="d"]');if(di){di.value=Math.min(480,t.est);qsSyncRange(f)}}
  return}
 const t=task(sel);if(!t)return;setF(t,k,{value:id});save();render()},
go:id=>{if(id==='focus')id='plan';if(id==='matrix'){view='today';tmode='matrix'}else if(id==='tasks'){view='today';tmode='list'}else if(id==='all'||id.startsWith('l:')){view='today';tmode='list';flt=id}else view=id;sel=null;selPos=null;selPane='l';$('#sb').classList.remove('open');$('#scrim').classList.remove('on');render()},
tmode:id=>{tmode=id==='matrix'?'matrix':'list';sel=null;selPos=null;selPane=tmode==='matrix'?'m':'l';render()},
tflt:id=>{flt=id||'all';if(sel&&selPane==='l'){sel=null;selPos=null}render()},
plsub:id=>{ptab=id==='tasks'?'tasks':'tl';render()},
mqf:id=>{mquad=+id||0;render()},
menu:()=>{$('#sb').classList.toggle('open');$('#scrim').classList.toggle('on')},
madd:id=>{const w=$(`.mq-add[data-qa="${id}"]`);if(!w)return;w.classList.toggle('open');if(w.classList.contains('open'))w.querySelector('input').focus()},
addl:()=>listEditor(),ledit:id=>listEditor(id),lmore:()=>listEditor(flt.slice(2)),
open:(id,b,e)=>{const pane=b&&b.closest('.nv-right,.mx')?'m':'l';if(sel===id&&selPane===pane){sel=null;selPos=null;selFocus=false;render();return}sel=id;selPane=pane;selFocus=true;if(innerWidth>=900){const r=b?.getBoundingClientRect?.();const pt=e&&Number.isFinite(e.clientX)&&(e.clientX||e.clientY)?{x:e.clientX,y:e.clientY}:(r?{x:r.left+Math.min(48,r.width*.25),y:r.bottom}:null);selPos=pt}else{selPos=null}const t=task(id);if(t&&!t.done)pSetTask(id);render()},
back:()=>{sel=null;selPos=null;selFocus=false;render()},dbback:()=>{if(typeof popClosedAt!=='undefined'&&Date.now()-popClosedAt<240)return;sel=null;selPos=null;selFocus=false;render()},edit:(id,b,e)=>{$('#dl').open&&$('#dl').close();sel=id;selPane='l';selFocus=true;if(innerWidth>=900){const r=b?.getBoundingClientRect?.();selPos=e&&Number.isFinite(e.clientX)&&(e.clientX||e.clientY)?{x:e.clientX,y:e.clientY}:(r?{x:r.left+Math.min(48,r.width*.25),y:r.bottom}:{x:Math.round(innerWidth/2),y:120})}else{selPos=null}render()},close:()=>{FocusSound?.stopRingtone?.();$('#dl').close()},
ck:(id,b)=>{const t=task(id);if(!t)return;
 const apply=()=>{if(!task(id))return;if(!t.done&&t.rep&&t.due){const d=toD(t.due);if(t.rep==='d')d.setDate(d.getDate()+1);else if(t.rep==='w')d.setDate(d.getDate()+7);else{const dom=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+1);d.setDate(Math.min(dom,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))}t.due=ds(d);(t.sub||[]).forEach(x=>x.d=false);toast('Đã xong · lặp lại, hạn tiếp theo: '+dueTxt(t.due),'ok')}else{t.done=!t.done;if(t.done)t.doneAt=Date.now();else delete t.doneAt;if(S.q12?.cycles)S.q12.cycles.forEach(c=>c.actions?.forEach(a=>{if(a.tid===t.id)a.done=t.done}))}save();render()};
 if(t.done||!b||b.dataset.busy){FocusSound?.play?.(t.done?'uncheck':'taskCheck');apply();return}
 b.dataset.busy='1';b.classList.add('anim');b.closest('.row,.sk,.dh,.db-h,.mq-row')?.classList.add('completing');burst(b);FocusSound?.play?.('taskCheck');try{navigator.vibrate?.(12)}catch(e){}
 setTimeout(apply,560)},
pri:id=>{const t=task(sel);if(!t)return;applyPri(t,+id);save();render()},sk:id=>{const t=task(sel),x=t&&t.sub&&t.sub[+id];if(!x)return;x.d=!x.d;FocusSound?.play?.(x.d?'subtaskCheck':'uncheck');sortSubtasks(t);save();render()},sd:id=>{const t=task(sel);if(!t||!Array.isArray(t.sub))return;t.sub.splice(+id,1);FocusSound?.play?.('uiDelete');save();render()},
rmv:()=>delTask(sel),
cday:id=>{day=id;render()},cmn:id=>{if(+id)cm+= +id;else{cm=0;day=dstr()}render()},cmode:id=>{cmode=id==='w'||id==='m'?'w':'d';if(typeof _tlS!=='undefined')_tlS=null;render()},
play:async id=>{$('#dl').open&&$('#dl').close();const t=task(id);if(!t||t.done)return;
 const same=P.tid===id&&P.mode==='f',dirty=isDirty();
 if(same){P.run?pPause():pStart();render();return}
 if(P.mode==='b'&&dirty){if(!await uiConfirm('Bỏ qua giờ nghỉ?','Đang trong giờ nghỉ. Bắt đầu tập trung việc này ngay?','Bắt đầu'))return;pSkip()}
 else if(dirty){if(!await uiConfirm('Chuyển sang việc này?','Phiên của việc khác đang dở sẽ được dừng (ghi nhận theo quy tắc) rồi chuyển sang việc này.','Chuyển'))return;if(P.run)pPause();pStop()}
 P.tid=id;if(P.mode==='b'){P.mode='f';P.lng=false;P.tot=pBaseTotal();P.left=P.tot}
 pStart();render()},
sched:id=>{$('#dl').open&&$('#dl').close();const t=task(id);if(t?.due&&t.due>=dstr())day=t.due;pick=id;view='plan';cmode='d';ptab='tl';sel=null;selPos=null;render()},pick:id=>{pick=pick===id?null:id;render()},
day:id=>{day=id;render()},wk:id=>{const d=toD(day);d.setDate(d.getDate()+ +id);day=ds(d);render()},
slot:(id,b,e)=>{
 const dKey=b?.dataset?.day||id||day,m=minOf(e,b);
 if(pick){place(pick,m,dKey);return}
 const s=Math.max(0,Math.min(1425,Math.round(m/15)*15));
 openQuickSched(dKey,s);
},
qsched:id=>{
 const dKey=/^\d{4}-\d{2}-\d{2}$/.test(id||'')?id:day,now=new Date();
 const s=dKey===dstr()?Math.min(1425,Math.ceil((now.getHours()*60+now.getMinutes())/15)*15):480;
 openQuickSched(dKey,s);
},
wkfreetog:()=>{const c=wkCfg();S.cfg.wkShowFree=!c.showFree;save(1);render()},
wkrailtog:()=>{const cur=wkRailOpen===null?(innerWidth>=1080):!!wkRailOpen;wkRailOpen=!cur;render()},
wkrtab:id=>{wkRailTab=id==='q12'?'q12':'tasks';render()},
wkfree:(id,b)=>{
 const dKey=b?.dataset?.day||day,s=Math.max(0,Math.min(1425,+(b?.dataset?.s||0))),d=Math.max(15,Math.min(480,+(b?.dataset?.d||60)));
 if(pick){place(pick,s,dKey);return}
 openQuickSched(dKey,s,Math.min(d,120));
},
wkpickq12:id=>{
 const t=ensureQ12Task(id,{due:''});
 if(!t)return;
 pick=pick===t.id?null:t.id;
 if(pick&&innerWidth<1080)wkRailOpen=false;
 save();render();
},
wkgoq12:id=>{
 view='quarter';
 if(typeof Q12ST!=='undefined'){
  Q12ST.tab='exec';
  const w=+id||0;
  if(w>0){Q12ST.wkFilter=w;Q12ST.addWeek=w}
 }
 render();
},
wkcfg:()=>openWkCfgModal(),
wkfmin:(id,b)=>{
 const fm=$('#wkcfg-form');if(!fm)return;
 const v=([30,60,90].includes(+id)?+id:60);
 const inp=fm.querySelector('input[name="wkFreeMin"]');if(inp)inp.value=String(v);
 fm.querySelectorAll('.qs-dur').forEach(x=>x.classList.toggle('on',+x.dataset.id===v));
},
qsmode:(id,b)=>{
 const f=$('#qsform');if(!f)return;const m=id==='pick'?'pick':'new';
 const mi=f.querySelector('input[name="mode"]');if(mi)mi.value=m;
 const nw=f.querySelector('.qs-new-wrap'),pw=f.querySelector('.qs-pick-wrap');
 if(nw)nw.hidden=m==='pick';if(pw)pw.hidden=m!=='pick';
 f.querySelectorAll('.pm-seg2 button').forEach(x=>x.classList.toggle('on',x.dataset.id===m));
 if(m==='new')f.querySelector('input[name="t"]')?.focus();
 else f.querySelector('[data-dd="qstask"] .dd-b')?.focus();
},
qspri:(id,b)=>{
 const f=$('#qsform');if(!f)return;const p=Math.max(0,Math.min(3,+id||0));
 const pi=f.querySelector('input[name="p"]');if(pi)pi.value=String(p);
 f.querySelectorAll('.qs-pri-f .pr button').forEach(x=>x.classList.toggle('on',+x.dataset.id===p));
},
qsdur:(id,b)=>{
 const f=$('#qsform');if(!f)return;const d=Math.max(15,Math.min(480,+id||60));
 const di=f.querySelector('input[name="d"]');if(di)di.value=String(d);
 qsSyncRange(f);
},blk:id=>openBlock(id),
bm:(id,b)=>{if(!dctx)return;const k=S.blocks.find(x=>x.id===dctx.id);if(!k)return;k.d=Math.max(15,Math.min(1440-k.s,k.d+ +b.dataset.v));k.mu=Date.now();save();openBlock(k.id);render()},
bdel:()=>{if(!dctx)return;const bid=dctx.id;FocusSound?.play?.('uiDelete');gDel(S.blocks.find(b=>b.id===bid));S.blocks=S.blocks.filter(b=>b.id!==bid);dctx=null;save();$('#dl').close();render()},
bp:()=>{if(!dctx)return;const k=S.blocks.find(x=>x.id===dctx.id);if(!k)return;A.play(k.tid)},bedit:(id,b,e)=>{if(!dctx)return;const k=S.blocks.find(x=>x.id===dctx.id);if(!k)return;A.edit(k.tid,b,e)},
pp:()=>P.run?pPause():pStart(),pstop:()=>pStopAsk(),pmx:()=>$('#pomo').classList.remove('open'),pmo:()=>$('#pomo').classList.add('open'),pmtap:()=>{if(innerWidth<900)A.go('pomo');else A.pmo()},
padj:id=>pAdj(+id),
pmpick:id=>{if(!id)return;if(typeof pSwitchTask==='function')pSwitchTask(id);else if(pSetTask(id))renderPomo()},
pmsub:id=>{const t=task(P.tid),idx=+id,sub=t?.sub?.[idx];if(!sub)return;sub.d=!sub.d;FocusSound?.play?.(sub.d?'subtaskCheck':'uncheck');sortSubtasks(t);save();render()},
pcustom:()=>openPomoCustom(),
pmode:async id=>{
 if(P.mode===id)return;
 if(id==='f'&&P.mode==='b'){pSkip();if($('#pform'))openPomoCustom('t');return}
 if(isDirty()&&!await uiConfirm('Đổi chế độ?','Phiên đang chạy dở sẽ bị hủy và không được ghi nhận.','Đổi chế độ','dg'))return;
 if(typeof cancelDeferredFocusLog==='function')cancelDeferredFocusLog();
 if(P.run)pPause();
 P.mode=id;P.lng=false;P.tot=pBaseTotal();P.left=P.tot;P.st=0;P.sid='';P.remoteOwner='';
 pSave('mode');renderPomo();
 FocusSound?.stopRingtone?.(true);FocusSound?.syncAmbient?.();if(typeof syncAutoFloat==='function')syncAutoFloat({stopped:true});
 if($('#pform'))openPomoCustom('t');
},
ptab:(id)=>{pmTab=id;$$('.pmf-p').forEach(x=>x.hidden=x.dataset.p!==id);$$('.pmf-tabs button').forEach(x=>x.classList.toggle('on',x.dataset.id===id))},
pstep:(id)=>{const i=$('#pform input[name="m"]');if(!i)return;const st=P.mode==='f'?5:1,v=Math.max(1,Math.min(P.mode==='f'?180:60,(+i.value||0)+ +id*st));i.value=v;applyPomoTimeFields({clamp:true})},
qpreset:async id=>{const [f,b]=String(id||'').split(':').map(Number);if(!f)return;if(await pPickPreset(f,b)){$('#dl').open&&$('#dl').close();toast('Đã đặt '+f+'p tập trung · '+(b||bshort())+'p nghỉ','ok')}},
qpick:async id=>{const ps=getPresets(),p=ps.find(x=>x.f===+id);if(await pSetMin(+id,p?p.b:undefined)){$('#dl').open&&$('#dl').close();toast('Đã đặt '+id+' phút','ok')}},
qdel:id=>{S.cfg.qp=getPresets().filter(x=>x.f!==+id);save(1);renderPomo();openPomoCustom()},
qadd:()=>{
 const fm=$('#pform');if(!fm)return;
 const f=Math.round(+(P.mode==='f'?fm.querySelector('input[name="m"]')?.value:fm.querySelector('input[name="mf"]')?.value)||0);
 const b=Math.round(+(P.mode==='f'?fm.querySelector('input[name="mb"]')?.value:fm.querySelector('input[name="m"]')?.value)||0);
 if(!(f>=1&&f<=180))return toast('Số phút tập trung từ 1 đến 180','warn');
 if(!(b>=1&&b<=60))return toast('Số phút nghỉ từ 1 đến 60','warn');
 const ps=getPresets(),ex=ps.find(x=>x.f===f);
 S.cfg.qp=[...ps.filter(x=>x.f!==f),{f,b}].sort((x,y)=>x.f-y.f);
 if(S.cfg.f===f)S.cfg.b=b;
 save(1);renderPomo();openPomoCustom();
 toast(ex?`Đã cập nhật ${f}p · nghỉ ${b}p`:`Đã lưu ${f}p · nghỉ ${b}p`,'ok');
},
sync:()=>cloudBtn(),gp:()=>{$('#dl').close();gSync()},gday:()=>gSync(),gsync:()=>gSync(),
gset:async()=>{const r=await uiDialog({icon:'link',title:'Google Calendar',msg:'Dán đường dẫn Web app của Apps Script (kết thúc bằng /exec) và mật khẩu bạn đặt trong script (biến KEY). Để trống đường dẫn để tắt đồng bộ.',
  fields:[{name:'u',label:'Đường dẫn Web app',value:S.gs||'',ph:'https://script.google.com/macros/s/…/exec',type:'url'},{name:'k',label:'Mật khẩu (KEY)',value:S.gk||'',ph:'Mật khẩu trong script',type:'password'}],ok:'Lưu & đồng bộ'});
 if(!r)return;S.gs=r.u.trim();S.gk=r.k.trim();save(1);if(S.gs)gSync();else toast('Đã tắt đồng bộ Google Calendar','info')},
rm:()=>{
 const onAndroid=!!window.FocusAndroid?.isAndroid,onDesktop=!!window.FocusDesktop?.isDesktop;
 if(!onAndroid&&!onDesktop)return;
 if(onAndroid&&!S.cfg.rm&&!window.FocusAndroid.hasNotificationPermission?.()){
  window.__pendingAndroidBlockRm=true;
  window.FocusAndroid.requestNotificationPermission?.();
  toast('Hãy bấm “Cho phép” trên hộp thoại quyền thông báo của điện thoại.','info',5000);
  return;
 }
 S.cfg.rm=!S.cfg.rm;save();render();
 toast(S.cfg.rm?(onAndroid?'Đã bật nhắc trước 5 phút trên app':'Đã bật nhắc trước 5 phút (khi app đang mở)'):'Đã tắt nhắc giờ',S.cfg.rm?'ok':'info',4200)},
prev:id=>{const isB=id==='b';FocusSound?.previewRingtone?.(isB?(S.cfg.ringBreak||'crystal'):(S.cfg.ringFocus||'classic'),isB?'b':'f')},
prevtick:()=>FocusSound?.previewPack?.(S.cfg.soundPack||'crisp'),
prevambb:()=>FocusSound?.previewBreakTick?.(S.cfg.ambientBreak==='off'?'tick':S.cfg.ambientBreak),
sndpop:(id,b)=>openSoundPopover(b),
sndmute:()=>{
 const muted=FocusSound?.toggleMute?.();
 const pop=$('#sndpop');if(pop)pop.innerHTML=renderSoundPopoverHtml();
 const sw=$('#pform [data-a="sndmute"]');
 if(sw){sw.classList.toggle('on',!muted);sw.setAttribute('aria-checked',String(!muted))}
 syncSoundButtons();
},
sndpack:(id,b)=>{
 S.cfg.soundPack=id;save(1);
 b?.closest('.snd-grid,.snd-pop-chips')?.querySelectorAll('[data-a="sndpack"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));
 const other=$(b?.closest('#sndpop')?'#pform':'#sndpop');
 other?.querySelectorAll('[data-a="sndpack"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));
 FocusSound?.previewPack?.(id);
},
sndringf:(id,b)=>{
 S.cfg.ringFocus=id;S.cfg.ringtone=id;save(1);
 b?.closest('.snd-chips,.snd-grid')?.querySelectorAll('[data-a="sndringf"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));
 FocusSound?.previewRingtone?.(id,'f');
},
sndringb:(id,b)=>{
 S.cfg.ringBreak=id;save(1);
 b?.closest('.snd-chips,.snd-grid')?.querySelectorAll('[data-a="sndringb"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));
 FocusSound?.previewRingtone?.(id,'b');
},
sndring:(id,b)=>{
 S.cfg.ringFocus=id;S.cfg.ringtone=id;save(1);
 b?.closest('.snd-chips,.snd-grid')?.querySelectorAll('[data-a="sndringf"],[data-a="sndring"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));
 FocusSound?.previewRingtone?.(id,'f');
},
sndamb:(id,b)=>{
 S.cfg.ambient=id;save(1);
 const inFocusRun=typeof P!=='undefined'&&!!P.run&&(P.mode||'f')==='f';
 FocusSound?.syncAmbient?.();
 if(!inFocusRun){
  if(id&&id!=='off')FocusSound?.previewAmbient?.(id,S.cfg.ambientVol);
  else FocusSound?.stopAmbientPreview?.();
 }
 syncSoundButtons();
 const pop=$('#sndpop');if(pop)pop.innerHTML=renderSoundPopoverHtml();
 const gp=$('#ambguidepop');if(gp){gp.querySelectorAll('.snd-guide-it').forEach(x=>x.classList.toggle('cur',x.dataset.gid===id));const newAnchor=pop?.querySelector('.snd-q-b');if(newAnchor&&gp._anchor?.closest('#sndpop'))gp._anchor=newAnchor}
 b?.closest('.snd-grid')?.querySelectorAll('[data-a="sndamb"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));
},
sndambb:(id,b)=>{
 S.cfg.ambientBreak=id;save(1);
 FocusSound?.syncAmbient?.();
 syncSoundButtons();
 const pop=$('#sndpop');if(pop)pop.innerHTML=renderSoundPopoverHtml();
 b?.closest('.snd-chips,.snd-grid')?.querySelectorAll('[data-a="sndambb"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));
 $('#pform')?.querySelectorAll('[data-a="sndambb"]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));
 if(id!=='off'&&!(typeof P!=='undefined'&&P.run&&P.mode==='b'))FocusSound?.previewBreakTick?.(id);
},
ambguide:(_id,b)=>{openAmbGuide(b)},
ambguideclose:()=>{closeAmbGuide()},
openaudio:()=>{closeSoundPopover();openPomoCustom('s')},
qaclear:()=>{const inp=$('#q');if(inp)inp.value='';qaResetOverrides();qaCloseAc();qaSyncUi();inp?.focus()},
qadue:(_id,b)=>{qaCloseAc();const r=qaResolve($('#q')?.value||'');dpOpen(b,{value:r.due,onPick:d=>{QA.due=d||'';QA.dueSet=true;qaSyncUi();$('#q')?.focus()}})},
qatm:(_id,b)=>{qaCloseAc();const r=qaResolve($('#q')?.value||'');tpOpen(b,{value:r.tm,onPick:tm=>{QA.tm=tm||'';QA.tmSet=true;qaSyncUi()},onClose:()=>{qaSyncUi();$('#q')?.focus()}})},
qapri:(_id,b)=>{qaCloseAc();const r=qaResolve($('#q')?.value||'');
 const opts=[[3,'Cao','!3','is-p3'],[2,'Vừa','!2','is-p2'],[1,'Thấp','!1','is-p1'],[0,'Không','!0','is-p0']];
 const el=popOpen(`<div class="qa-pop-h">Mức ưu tiên</div>${opts.map(([p,n,k,c])=>`<button type="button" class="qa-pop-i ${r.p===p?'on':''} ${c}" data-v="${p}">${p?ic('flag'):'<span class="qa-pop-sp"></span>'}<span>${n}</span><kbd>${k}</kbd></button>`).join('')}`,{anchor:b,cls:'qa-pop'});
 el.onclick=ev=>{const bt=ev.target.closest('[data-v]');if(!bt)return;QA.p=+bt.dataset.v;QA.pSet=true;popClose();qaSyncUi();$('#q')?.focus()}},
qalist:(_id,b)=>{qaCloseAc();const r=qaResolve($('#q')?.value||''),ls=visibleLists();
 const el=popOpen(`<div class="qa-pop-h">Danh sách</div><button type="button" class="qa-pop-i ${!r.l||r.l==='inbox'?'on':''}" data-v="inbox"><i class="qa-ldot" style="background:var(--mut)"></i><span>Không gắn</span></button>${ls.map(L=>`<button type="button" class="qa-pop-i ${r.l===L.id?'on':''}" data-v="${esc(L.id)}"><i class="qa-ldot" style="background:${L.c}"></i><span>${esc(L.n)}</span><kbd>#${esc(foldCompact(L.n).slice(0,8))}</kbd></button>`).join('')}${ls.length?'':'<div class="qa-pop-e">Chưa có danh sách nào</div>'}`,{anchor:b,cls:'qa-pop'});
 el.onclick=ev=>{const bt=ev.target.closest('[data-v]');if(!bt)return;QA.l=bt.dataset.v;QA.lSet=true;popClose();qaSyncUi();$('#q')?.focus()}},
qarep:(_id,b)=>{qaCloseAc();const r=qaResolve($('#q')?.value||'');
 const opts=[['','Không lặp',''],['d','Hằng ngày','~d'],['w','Hằng tuần','~w'],['m','Hằng tháng','~m']];
 const el=popOpen(`<div class="qa-pop-h">Lặp lại</div>${opts.map(([v,n,k])=>`<button type="button" class="qa-pop-i ${r.rep===v?'on':''}" data-v="${v}">${v?ic('repeat'):'<span class="qa-pop-sp"></span>'}<span>${n}</span>${k?`<kbd>${k}</kbd>`:''}</button>`).join('')}`,{anchor:b,cls:'qa-pop'});
 el.onclick=ev=>{const bt=ev.target.closest('[data-v]');if(!bt)return;QA.rep=bt.dataset.v;QA.repSet=true;popClose();qaSyncUi();$('#q')?.focus()}},
qahelp:(_id,b)=>{
 qaCloseAc();
 const qaRows=[
  ['N · / · Ctrl+K','Mở ô thêm nhanh'],
  ['?','Mở / đóng bảng phím tắt này'],
  ['↑ ↓ · Tab','Chọn gợi ý # ! @ ~'],
  ['!3 · !2 · !1 · !0','Ưu tiên Cao · Vừa · Thấp · Không'],
  ['#tên','Gắn danh sách (gợi ý tự động)'],
  ['hn · mai · mốt','Ngày hôm nay, mai, mốt'],
  ['t2–t7 · cn · 25/12','Thứ hoặc ngày cụ thể'],
  ['ko hạn','Không đặt hạn ngày'],
  ['9h30 · 14:30 · @19h','Đặt giờ nhắc cụ thể'],
  ['30p · 1h30p · 45m','Ước lượng thời lượng việc'],
  ['~d · ~w · ~m','Lặp ngày · tuần · tháng'],
  ['Enter','Thêm & tiếp tục gõ việc mới']
 ];
 const cardRows=[
  ['Enter (ô tên)','Lưu & ẩn thẻ nhiệm vụ'],
  ['Ctrl+Enter','Lưu & ẩn thẻ từ bất kỳ ô nào'],
  ['Esc','Đóng menu con hoặc ẩn thẻ'],
  ['Ctrl+D','Nhân bản việc đang mở'],
  ['0 – 3','Đổi ưu tiên (ngoài ô nhập)'],
  ['T · M','Đặt hạn Hôm nay · Ngày mai'],
  ['S · N','Nhảy tới Việc con · Ghi chú'],
  ['F','Bắt đầu / tạm dừng Tập trung']
 ];
 popOpen(`<div class="qa-help-cols"><div class="qa-help-col"><div class="qa-pop-h">Phím tắt &amp; cú pháp nhanh</div><div class="qa-help-g">${qaRows.map(([k,d])=>`<div class="qa-help-r"><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join('')}</div></div><div class="qa-help-col"><div class="qa-pop-h qa-help-sec">Trong thẻ nhiệm vụ</div><div class="qa-help-g">${cardRows.map(([k,d])=>`<div class="qa-help-r"><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join('')}</div></div></div>`,{anchor:b,align:'right',cls:'qa-pop qa-help-pop'});
},
qasubmit:()=>qadd($('#q')?.value||''),
qaac:id=>qaApplyAc(+id)};
document.addEventListener('click',e=>{const dsum=e.target?.closest?.('details[data-done-sec]>summary');if(dsum&&typeof doneSecOpen!=='undefined'){const det=dsum.parentElement,sec=det?.dataset?.doneSec;if(sec)setTimeout(()=>{doneSecOpen[sec]=!!det.open},0)}if(!e.target?.closest?.('.dd'))$$('.dd.open').forEach(x=>x.classList.remove('open'));if(e.target?.id==='dl'&&$('#pform')){FocusSound?.stopRingtone?.();e.target.close();return}if(e.target.closest('.rz,.rzt'))return;const b=e.target.closest('[data-a]');if(!b)return;if(b.tagName==='BUTTON'&&b.type!=='button'&&b.closest('form')&&b.classList.contains('pri'))return;A[b.dataset.a]?.(b.dataset.id,b,e)});
document.addEventListener('submit',async e=>{
 if(e.target.id==='wkcfg-form'){
  e.preventDefault();const fd=new FormData(e.target);
  const sHr=Math.max(0,Math.min(18,Math.round(+fd.get('wkStartHr')||0)));
  const eHrRaw=Math.max(6,Math.min(24,Math.round(+fd.get('wkEndHr')||23)));
  if(eHrRaw<sHr+4)return toast('Giờ kết thúc phải sau giờ bắt đầu ít nhất 4 giờ','warn');
  const mf=+fd.get('wkFreeMin');
  S.cfg.wkStartHr=sHr;
  S.cfg.wkEndHr=eHrRaw;
  S.cfg.wkFreeMin=([30,60,90].includes(mf)?mf:60);
  $('#dl').close();save(1);render();toast(`Đã lưu khung giờ ${pad(sHr)}:00–${pad(eHrRaw)}:00`,'ok');
  return;
 }
 if(e.target.id==='qsform'){
  e.preventDefault();const f=e.target,fd=new FormData(f),mode=String(fd.get('mode')||'new');
  const dKey=/^\d{4}-\d{2}-\d{2}$/.test(String(fd.get('day')||''))?String(fd.get('day')):day;
  const stParts=/^(\d{1,2}):(\d{2})$/.exec(String(fd.get('st')||''));
  const rawS=stParts?Math.max(0,Math.min(1439,(+stParts[1])*60+(+stParts[2]))):480;
  const dur=Math.max(15,Math.min(480,Math.round(+fd.get('d')||60)));
  const sVal=Math.max(0,Math.min(1440-dur,rawS));
  let tid='';
  if(mode==='pick'){
   tid=String(fd.get('tid')||'').trim();const t=tid&&task(tid);
   if(!t){FocusSound?.play?.('uiWarn');f.classList.add('shake');setTimeout(()=>f.classList.remove('shake'),380);return toast('Chọn một nhiệm vụ để xếp lịch','warn')}
   if(!t.due&&!t.rep)t.due=dKey;
  }else{
   const title=String(fd.get('t')||'').trim();
   if(!title){FocusSound?.play?.('uiWarn');f.querySelector('input[name="t"]')?.focus();f.classList.add('shake');setTimeout(()=>f.classList.remove('shake'),380);return}
   const lid=String(fd.get('l')||'').trim()||'inbox',pri=Math.max(0,Math.min(3,+fd.get('p')||0));
   const o={id:uid(),t:title,done:false,l:lid,p:pri,tags:[],due:dKey,est:dur};
   applyPri(o,pri);S.tasks.push(o);tid=o.id;
  }
  lastQsDur=dur;
  S.blocks.push({id:uid(),tid,day:dKey,s:sVal,d:dur,mu:Date.now()});
  FocusSound?.play?.('uiSchedule');
  day=dKey;save();$('#dl').close();render();
  toast(`Đã thêm vào lịch · ${tfm(sVal)}–${tfm(sVal+dur)}`,'ok');
  return;
 }
 if(e.target.id==='logform'){
  e.preventDefault();const l=S.log.find(x=>String(x.id||x.ts)===String(e.target.dataset.id));if(!l)return;
  const fd=new FormData(e.target),tid=String(fd.get('tid')||'').trim(),m=Math.max(1,Math.min(480,Math.round(+fd.get('m')||l.m))),t=tid&&task(tid);
  l.tid=t?t.id:null;l.n=t?t.t:String(fd.get('n')||'').trim();l.m=m;l.e=l.ts+m*6e4;
  save();$('#dl').close();render();toast('Đã cập nhật phiên tập trung','ok');return;
 }
 if(e.target.id!=='pform')return;e.preventDefault();applyPomoTimeFields({clamp:true});$('#dl').close()});
document.addEventListener('input',e=>{
 if(e.target.id==='log-dd-q'){const f=$('#logform'),lst=f?.querySelector('.dd-list');if(!lst)return;const tid=f.querySelector('input[name="tid"]')?.value||'';lst.innerHTML=logDdMenuHtml(tid,e.target.value,lst.dataset.done==='1');return}
 if(e.target.id==='qs-dd-q'){const f=$('#qsform'),lst=f?.querySelector('[data-dd="qstask"] .dd-list');if(!lst)return;const tid=f.querySelector('input[name="tid"]')?.value||'';lst.innerHTML=qsTaskMenuHtml(tid,e.target.value);return}
 if(e.target.closest('#qsform')&&['day','st','d'].includes(e.target.name)){qsSyncRange($('#qsform'));return}
 if(e.target.closest('#pform')&&['m','mb','mf','mr'].includes(e.target.name)){applyPomoTimeFields();return}
 if(e.target.classList.contains('vol-r')){
  const v=+e.target.value,kind=e.target.dataset.vol||(e.target.classList.contains('amb-r')?'amb':e.target.classList.contains('brk-r')?'brk':'sfx');
  if(kind==='amb')S.cfg.ambientVol=v;
  else if(kind==='brk')S.cfg.ambientBreakVol=v;
  else S.cfg.vol=v;
  $$(`.vol-r[data-vol="${kind}"]`).forEach(r=>{r.value=v;r.style.setProperty('--p',v+'%');const lbl=r.closest('.vol')?.querySelector('.vol-v');if(lbl)lbl.textContent=v+'%'});
  if(kind==='amb'||kind==='brk'){FocusSound?.syncAmbient?.();if(kind==='amb')FocusSound?.updatePreviewVolume?.(v);syncSoundButtons()}
  if(typeof saveLocalAudioVols==='function')saveLocalAudioVols();
  else if(typeof safeStorageSet==='function')safeStorageSet(KEY,JSON.stringify(S));
 }
});
document.addEventListener('change',e=>{
 if(e.target.closest('#pform')&&['m','mb','mf','mr'].includes(e.target.name)){applyPomoTimeFields({clamp:true});return}
 if(e.target.classList.contains('vol-r')){
  const v=+e.target.value,kind=e.target.dataset.vol||(e.target.classList.contains('amb-r')?'amb':e.target.classList.contains('brk-r')?'brk':'sfx');
  if(kind==='sfx'&&v>0)FocusSound?.previewPack?.(S.cfg.soundPack||'crisp');
  else if(kind==='brk'&&v>0&&!(typeof P!=='undefined'&&P.run&&P.mode==='b')&&S.cfg.ambientBreak!=='off')FocusSound?.previewBreakTick?.(S.cfg.ambientBreak);
 }
 if(e.target.classList.contains('qk-binp')){
  const qf=+e.target.dataset.qf,b=Math.max(1,Math.min(60,Math.round(+e.target.value||defBrk(qf))));
  e.target.value=b;
  const ps=getPresets(),p=ps.find(x=>x.f===qf);if(p){p.b=b;S.cfg.qp=ps}
  if(S.cfg.f===qf){S.cfg.b=b;const mb=$('#pform input[name="mb"]');if(mb)mb.value=b;if(P.mode==='b'&&!isDirty()){P.tot=b*60;P.left=P.tot;pSave()}}
  save(1);renderPomo();
 }
});
function qaBuildAcItems(tok){
 if(!tok)return[];
 const fq=foldVi(tok.query),fc=foldCompact(tok.query);
 if(tok.trigger==='#'){
  return visibleLists().filter(L=>!fc||foldCompact(L.n).includes(fc)||foldVi(L.n).includes(fq)).slice(0,8)
   .map(L=>({kind:'list',insert:'#'+L.n+' ',label:L.n,meta:'#'+foldCompact(L.n),color:L.c,exact:!!fc&&foldCompact(L.n)===fc}));
 }
 if(tok.trigger==='!'){
  if(/^[0-3]$/.test(tok.query)||/^(cao|high|vua|med|tb|thap|low|khong|none)$/.test(fq))return[];
  const all=[
   {p:3,label:'Cao',k:'!3',keys:['3','cao','high'],c:'var(--q1)'},
   {p:2,label:'Vừa',k:'!2',keys:['2','vua','med','tb'],c:'var(--q3)'},
   {p:1,label:'Thấp',k:'!1',keys:['1','thap','low'],c:'var(--q2)'},
   {p:0,label:'Không',k:'!0',keys:['0','khong','none'],c:'var(--mut)'}
  ];
  return all.filter(x=>!fq||x.keys.some(k=>k.startsWith(fq))).map(x=>({kind:'pri',insert:'!'+x.p+' ',label:x.label,meta:x.k,color:x.c,p:x.p}));
 }
 if(tok.trigger==='@'){
  if(/^([01]?\d|2[0-3])([:hg][0-5]\d|h)$/i.test(tok.query))return[];
  const times=['07:00','08:00','09:00','10:00','12:00','14:00','16:00','19:30','21:00'];
  const list=times.filter(t=>!fq||t.startsWith(fq)||t.replace(':','').startsWith(fq)||t.replace(':','h').startsWith(fq));
  return (list.length?list:(/^\d{1,2}(:\d{2})?$/.test(tok.query)?[]:times)).slice(0,6)
   .map(t=>({kind:'tm',insert:'@'+t+' ',label:t,meta:'Giờ'}));
 }
 if(tok.trigger==='~'){
  if(/^[dwm]$/i.test(tok.query))return[];
  const all=[
   {k:'d',label:'Hằng ngày',meta:'~d',keys:['d','ngay','day']},
   {k:'w',label:'Hằng tuần',meta:'~w',keys:['w','tuan','week']},
   {k:'m',label:'Hằng tháng',meta:'~m',keys:['m','thang','month']}
  ];
  return all.filter(x=>!fq||x.keys.some(k=>k.startsWith(fq))).map(x=>({kind:'rep',insert:'~'+x.k+' ',label:x.label,meta:x.meta}));
 }
 return[];
}
function qaCloseAc(){
 QA.acItems=[];QA.acIdx=0;QA.acTok=null;QA.acMoved=false;
 const ac=$('#qa-ac');if(ac){ac.hidden=true;ac.innerHTML=''}
 $('#q')?.setAttribute('aria-expanded','false');
}
function qaRenderAc(){
 const inp=$('#q'),ac=$('#qa-ac');
 if(!inp||!ac)return;
 const pos=typeof inp.selectionStart==='number'?inp.selectionStart:inp.value.length;
 const tok=detectQuickToken(inp.value,pos);
 const items=qaBuildAcItems(tok);
 if(!tok||!items.length){qaCloseAc();return}
 QA.acTok=tok;QA.acItems=items;QA.acMoved=false;
 if(QA.acIdx>=items.length)QA.acIdx=0;
 ac.innerHTML=items.map((it,i)=>{
  const lead=it.kind==='list'?`<i class="qa-ldot" style="background:${it.color}"></i>`:it.kind==='pri'?(it.p?`<span class="qa-ac-fl" style="color:${it.color}">${ic('flag')}</span>`:`<span class="qa-pop-sp"></span>`):it.kind==='tm'?ic('clock'):ic('repeat');
  return `<button type="button" role="option" aria-selected="${i===QA.acIdx}" class="qa-ac-i ${i===QA.acIdx?'on':''}" data-a="qaac" data-id="${i}">${lead}<span class="qa-ac-lbl">${esc(it.label)}</span><kbd>${esc(it.meta)}</kbd></button>`;
 }).join('');
 ac.hidden=false;
 inp.setAttribute('aria-expanded','true');
}
function qaApplyAc(idx){
 const inp=$('#q'),it=QA.acItems[idx],tok=QA.acTok;
 if(!inp||!it||!tok)return;
 const v=inp.value,before=v.slice(0,tok.start),after=v.slice(tok.end).replace(/^\s+/,'');
 const next=before+it.insert+after;
 inp.value=next;
 const caret=(before+it.insert).length;
 qaCloseAc();qaSyncUi();
 inp.focus();try{inp.setSelectionRange(caret,caret)}catch(e){}
}
function qaOpen(){
 if(view==='plan'){
  let changed=false;
  if(cmode!=='d'){cmode='d';changed=true}
  if(innerWidth<900&&ptab!=='tasks'){ptab='tasks';changed=true}
  QA.open=true;
  if(changed||!$('#q'))render();
 }else if(view==='today'){
  let changed=false;
  if(innerWidth<900&&tmode!=='list'){tmode='list';changed=true}
  QA.open=true;
  if(changed||!$('#q'))render();
 }else return false;
 qaSyncUi();
 const inp=$('#q');
 if(inp){inp.focus({preventScroll:true});$('#qa-box')?.scrollIntoView({block:'nearest',behavior:'smooth'})}
 return true;
}
function qadd(v){
 const raw=String(v??'');
 const r=qaResolve(raw);
 if(!r.t){
  const box=$('#qa-box');if(box){box.classList.add('shake');setTimeout(()=>box.classList.remove('shake'),360)}
  $('#q')?.focus();
  return toast('Nhập tên nhiệm vụ trước nhé','warn',2200);
 }
 const o={id:uid(),t:r.t,done:false,l:r.l||'inbox',p:r.p||0,tags:[],due:r.due||'',est:r.est>=15?Math.min(480,Math.round(r.est)):0};
 if(r.tm)o.tm=r.tm;
 if(r.rep)o.rep=r.rep;
 applyPri(o,o.p);
 S.tasks.push(o);
 const inp=$('#q');if(inp)inp.value='';
 qaResetOverrides();
 QA.open=true;
 clearTimeout(QA.justAddedT);
 QA.justAddedId=o.id;
 QA.justAddedT=setTimeout(()=>{if(QA.justAddedId===o.id){QA.justAddedId='';$$('.row.just-added').forEach(x=>x.classList.remove('just-added'))}},1800);
 FocusSound?.play?.('uiAdd');
 save();render();
 const nInp=$('#q');if(nInp)nInp.focus();
 toast('Đã thêm “'+o.t+'”','ok',5500,{actionLabel:'Hoàn tác',onAction:()=>{
  S.tasks=S.tasks.filter(x=>x.id!==o.id);
  if(QA.justAddedId===o.id)QA.justAddedId='';
  if(typeof P!=='undefined'&&P.tid===o.id&&!P.run){P.tid=null;P.taskTitle='';if(typeof pSave==='function')pSave()}
  save();render();toast('Đã hoàn tác','info',2200);
 }});
}
document.addEventListener('focusin',e=>{if(e.target?.id==='q'){QA.open=true;qaSyncUi()}});
document.addEventListener('pointerdown',e=>{
 if(e.target?.closest?.('.qa-ac-i')){e.preventDefault();return}
 if(QA.open&&!e.target.closest?.('#qa-box,.pop')){
  const hasTxt=!!($('#q')?.value||'').trim();
  const hasOv=QA.dueSet||QA.tmSet||QA.pSet||QA.lSet||QA.repSet;
  if(!hasTxt&&!hasOv){QA.open=false;qaCloseAc();qaSyncUi()}
  else qaCloseAc();
 }
});
document.addEventListener('input',e=>{if(e.target?.id==='q'){QA.open=true;qaSyncUi();qaRenderAc()}});
document.addEventListener('click',e=>{if(e.target?.id==='q')qaRenderAc()});
document.addEventListener('keyup',e=>{if(e.target?.id==='q'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Home'||e.key==='End'))qaRenderAc()});
document.addEventListener('keydown',e=>{
 const closeTaskCard=()=>{sel=null;selPos=null;selFocus=false;render()};
 const tag=(e.target?.tagName||'').toUpperCase();
 const inField=tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||e.target?.isContentEditable;
 const modalOpen=!!($('#dl')?.open||$('#ui')?.open);
 const popOpenNow=typeof POP!=='undefined'&&!!POP;
 const dragNow=(typeof D!=='undefined'&&!!D)||(typeof rz!=='undefined'&&!!rz);
 if(e.target.classList?.contains('sk-inp')&&sel){
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(e.ctrlKey||e.metaKey){e.target.blur();closeTaskCard()}else e.target.blur()}
  else if(e.key==='Escape'){const t=task(sel),idx=+e.target.dataset.sk,orig=e.target.dataset.orig||'';e.target.value=orig;e.target.style.height='auto';e.target.style.height=e.target.scrollHeight+'px';if(t&&t.sub&&t.sub[idx]){t.sub[idx].t=orig;save(1)}e.target.blur()}
  return;
 }
 if(e.target?.id==='q'){
  if(QA.acItems.length){
   if(e.key==='ArrowDown'){e.preventDefault();QA.acMoved=true;QA.acIdx=(QA.acIdx+1)%QA.acItems.length;$$('#qa-ac .qa-ac-i').forEach((x,i)=>{const on=i===QA.acIdx;x.classList.toggle('on',on);x.setAttribute('aria-selected',String(on))});return}
   if(e.key==='ArrowUp'){e.preventDefault();QA.acMoved=true;QA.acIdx=(QA.acIdx-1+QA.acItems.length)%QA.acItems.length;$$('#qa-ac .qa-ac-i').forEach((x,i)=>{const on=i===QA.acIdx;x.classList.toggle('on',on);x.setAttribute('aria-selected',String(on))});return}
   if(e.key==='Tab'){e.preventDefault();qaApplyAc(QA.acIdx);return}
   if(e.key==='Enter'&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&(QA.acMoved||!QA.acItems.some(it=>it.exact))){e.preventDefault();qaApplyAc(QA.acIdx);return}
   if(e.key==='Escape'){e.preventDefault();qaCloseAc();return}
  }
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();qaCloseAc();qadd(e.target.value||'');return}
  if(e.key==='Escape'){
   if(popOpenNow)return;
   e.preventDefault();QA.open=false;qaCloseAc();qaSyncUi();e.target.blur();return;
  }
 }
 if(e.key==='Escape'&&e.target.classList?.contains('mq-inp')){e.target.value='';e.target.closest('.mq-add')?.classList.remove('open');return}
 if(e.key==='Escape'){const openDds=$$('.dd.open');if(openDds.length){e.preventDefault();openDds.forEach(x=>x.classList.remove('open'));return}}
 if(sel&&!modalOpen&&!popOpenNow&&!dragNow){
  const inDbub=!!e.target?.closest?.('.dbub');
  if(e.key==='Escape'){e.preventDefault();closeTaskCard();return}
  if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&e.target?.classList?.contains('dt')&&inDbub){e.preventDefault();closeTaskCard();return}
  if(e.key==='Enter'&&!e.isComposing&&(e.ctrlKey||e.metaKey)&&(inDbub||!inField)){e.preventDefault();closeTaskCard();return}
  if((e.key==='d'||e.key==='D')&&(e.ctrlKey||e.metaKey)&&!e.altKey){e.preventDefault();A.dup(sel);return}
  if(!inField&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   if(/^[0-3]$/.test(e.key)){e.preventDefault();A.pri(e.key);return}
   if(e.key==='t'||e.key==='T'){const t=task(sel);if(t){e.preventDefault();const td=dstr();setTaskDue(t,td);save();render();toast('Đã đặt hạn: Hôm nay','ok');return}}
   if(e.key==='m'||e.key==='M'){const t=task(sel);if(t){e.preventDefault();const nd=new Date();nd.setDate(nd.getDate()+1);setTaskDue(t,ds(nd));save();render();toast('Đã đặt hạn: Ngày mai','ok');return}}
   if(e.key==='s'||e.key==='S'){const sa=$('.dbub #sa');if(sa){e.preventDefault();sa.focus({preventScroll:true});return}}
   if(e.key==='n'||e.key==='N'){const nt=$('.dbub textarea[data-f="note"]');if(nt){e.preventDefault();nt.focus({preventScroll:true});return}}
   if(e.key==='f'||e.key==='F'){e.preventDefault();A.play(sel);return}
   if(e.key==='Delete'){e.preventDefault();delTask(sel);return}
  }
 }
 if(!inField&&!modalOpen&&!sel&&!popOpenNow&&!dragNow&&(view==='plan'||view==='today')){
  const openSlashOrN=(e.key==='n'||e.key==='N'||e.key==='/')&&!e.ctrlKey&&!e.metaKey&&!e.altKey;
  const openCmdK=(e.key==='k'||e.key==='K')&&(e.ctrlKey||e.metaKey)&&!e.altKey;
  if(openSlashOrN||openCmdK){e.preventDefault();qaOpen();return}
  if(e.key==='?'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const hb=$('.qa-help'),hr=hb?.getBoundingClientRect?.(),anc=(hr&&hr.width>0)?hb:($('#qa-box')||hb);if(anc){e.preventDefault();if(popOpenNow&&$('.qa-help-pop'))popClose();else A.qahelp(null,anc);return}}
 }
 if(e.key!=='Enter'||e.isComposing)return;
 const v=e.target.value?.trim();if(!v)return;
 if(e.target.id==='sa'){const t=task(sel);if(!t)return;e.target.value='';(t.sub=t.sub||[]).push({t:v,d:false});FocusSound?.play?.('uiAdd');sortSubtasks(t);save();render();$('#sa')?.focus()}
 else if(e.target.id==='pm-sa'){const t=task(P.tid);if(!t)return;e.target.value='';(t.sub=t.sub||[]).push({t:v,d:false});FocusSound?.play?.('uiAdd');sortSubtasks(t);save();render();$('#pm-sa')?.focus()}
 else if(e.target.classList.contains('mq-inp')){const q=+e.target.dataset.q,lid=view==='today'&&flt.startsWith('l:')?flt.slice(2):'inbox',o=applyQuad({id:uid(),t:v,done:false,l:lid,p:0,tags:[],due:(q===1||q===3)?dstr():'',est:0},q);e.target.value='';S.tasks.push(o);FocusSound?.play?.('uiAdd');save();render();const w=$(`.mq-add[data-qa="${q}"]`);if(w){w.classList.add('open');w.querySelector('input')?.focus()}}
});
const setF=(t,f,el)=>{const v=el.value;if(f==='l'){const lid=v||'inbox';t.l=lid;if(typeof syncQ12TaskList==='function')syncQ12TaskList(t.id,lid)}else if(f==='due')setTaskDue(t,v);else t[f]=v};
document.addEventListener('input',e=>{
 if(e.target.classList.contains('sk-inp')&&sel){
  e.target.style.height='auto';e.target.style.height=e.target.scrollHeight+'px';
  const t=task(sel),idx=+e.target.dataset.sk;if(t&&t.sub&&t.sub[idx]){t.sub[idx].t=e.target.value;save(1)}
  return;
 }
 const f=e.target.dataset.f;if(f&&sel){const tkObj=task(sel);if(!tkObj)return;if(f==='note'){e.target.style.height='auto';e.target.style.height=Math.min(220,Math.max(82,e.target.scrollHeight))+'px'}setF(tkObj,f,e.target);save()}
});
document.addEventListener('focusout',e=>{
 if(e.target.classList?.contains('sk-inp')&&sel){
  const t=task(sel),idx=+e.target.dataset.sk;
  if(t&&t.sub&&t.sub[idx]){
   const v=e.target.value.trim();
   if(!v)t.sub.splice(idx,1);
   else{t.sub[idx].t=v;e.target.value=v;e.target.dataset.orig=v}
   save();render(true);return;
  }
 }
 if(typeof _pendingRender!=='undefined'&&_pendingRender){setTimeout(()=>{if(typeof flushPendingRender==='function')flushPendingRender();else if(_pendingRender&&typeof activeViewField==='function'&&!activeViewField()){_pendingRender=false;render('bg')}},60)}
});
let chT=0;document.addEventListener('change',e=>{const f=e.target.dataset.f;if(f&&sel){const t=task(sel);if(!t)return;setF(t,f,e.target);save();clearTimeout(chT);chT=setTimeout(()=>render(true),260)}});
let dragTid=null,dragQ12Id=null,dragQ12GoalId=null,dragWkQ12Id=null;
const clearRowDnd=()=>$$('.dnd-before,.dnd-after').forEach(x=>x.classList.remove('dnd-before','dnd-after'));
const clearAllDnd=()=>{$$('.quad.over').forEach(x=>x.classList.remove('over'));$$('.dnd-over').forEach(x=>x.classList.remove('dnd-over'));clearRowDnd();tgPreviewClear()};
document.addEventListener('dragstart',e=>{
 if(e.target.closest('input,textarea,select,.dd-m')){e.preventDefault();return}
 const wqa=e.target.closest('[data-wkq12drag]');
 if(wqa){dragWkQ12Id=wqa.dataset.wkq12drag;dragQ12Id=null;dragQ12GoalId=null;dragTid=null;e.dataTransfer.setData('text/plain','wkq12:'+dragWkQ12Id);return}
 const qa=e.target.closest('[data-q12drag]');
 if(qa){dragQ12Id=qa.dataset.q12drag;dragQ12GoalId=null;dragWkQ12Id=null;dragTid=null;e.dataTransfer.setData('text/plain','q12:'+dragQ12Id);return}
 const qg=e.target.closest('[data-q12gdrag]');
 if(qg){dragQ12GoalId=qg.dataset.q12gdrag;dragQ12Id=null;dragWkQ12Id=null;dragTid=null;e.dataTransfer.setData('text/plain','q12g:'+dragQ12GoalId);return}
 const c=e.target.closest('[data-drag]');
 if(c){dragTid=c.dataset.drag;dragQ12Id=null;dragQ12GoalId=null;dragWkQ12Id=null;e.dataTransfer.setData('text/plain',dragTid)}
});
document.addEventListener('dragend',()=>{dragTid=null;dragQ12Id=null;dragQ12GoalId=null;dragWkQ12Id=null;clearAllDnd()});
const DZ='.wk > button[data-a="day"],.wkc-dh,[data-list]';
document.addEventListener('dragover',e=>{
 if(dragQ12Id){
  const li=e.target.closest('[data-list]');
  const ar=e.target.closest('.q12-ar[data-aid]');
  $$('.dnd-over').forEach(x=>{if(x!==li)x.classList.remove('dnd-over')});
  clearRowDnd();
  if(li){e.preventDefault();li.classList.add('dnd-over');return}
  if(ar&&ar.dataset.aid!==dragQ12Id&&typeof q12Cur==='function'){
   const acts=q12Cur().actions,sa=acts.find(x=>x.id===dragQ12Id),da=acts.find(x=>x.id===ar.dataset.aid);
   if(sa&&da&&!!sa.done===!!da.done){
    e.preventDefault();
    const rc=ar.getBoundingClientRect(),after=e.clientY>rc.top+rc.height/2;
    ar.classList.add(after?'dnd-after':'dnd-before');
   }
  }
  return;
 }
 if(dragQ12GoalId){
  const gi=e.target.closest('.q12-gitem[data-gid]');
  clearRowDnd();
  if(gi&&gi.dataset.gid!==dragQ12GoalId){
   e.preventDefault();
   const rc=gi.getBoundingClientRect(),after=e.clientY>rc.top+rc.height/2;
   gi.classList.add(after?'dnd-after':'dnd-before');
  }
  return;
 }
 const q=e.target.closest('.quad'),w=e.target.closest(DZ),g=e.target.closest('.tg'),rw=e.target.closest('.row[data-drag]'),lst=rw&&rw.closest('.lst[data-grp]');
 const sameGrp=!!(dragTid&&rw&&lst&&rw.dataset.drag!==dragTid&&lst.querySelector(`:scope > .row[data-drag="${dragTid}"]`));
 if(q||w||g||sameGrp)e.preventDefault();
 $$('.quad.over').forEach(x=>{if(x!==q)x.classList.remove('over')});
 $$('.dnd-over').forEach(x=>{if(x!==w)x.classList.remove('dnd-over')});
 if(q)q.classList.add('over');if(w)w.classList.add('dnd-over');
 if(g&&(dragTid||dragWkQ12Id)){
  const q12a=dragWkQ12Id&&typeof q12Cur==='function'?q12Cur()?.actions?.find(x=>x.id===dragWkQ12Id):null;
  tgPreview(g,e.clientY,dragTid||(q12a?.tid||null),q12a);
 }else tgPreviewClear();
 clearRowDnd();
 if(sameGrp&&!q&&!w&&!g){const rc=rw.getBoundingClientRect(),after=e.clientY>rc.top+rc.height/2;rw.classList.add(after?'dnd-after':'dnd-before')}
});
document.addEventListener('dragleave',e=>{
 const q=e.target.closest('.quad');if(q&&!q.contains(e.relatedTarget))q.classList.remove('over');
 const g=e.target.closest('.tg');if(g&&!g.contains(e.relatedTarget))tgPreviewClear();
 const l=e.target.closest('.lst[data-grp]');if(l&&!l.contains(e.relatedTarget))clearRowDnd();
 const qa=e.target.closest('.q12-abody');if(qa&&!qa.contains(e.relatedTarget))clearRowDnd();
 const qg=e.target.closest('.q12-glist');if(qg&&!qg.contains(e.relatedTarget))clearRowDnd();
});
document.addEventListener('drop',e=>{
 const raw=e.dataTransfer.getData('text/plain');
 const q12Id=dragQ12Id||(raw&&raw.startsWith('q12:')?raw.slice(4):'');
 if(q12Id){
  const li=e.target.closest('[data-list]');
  const ar=e.target.closest('.q12-ar[data-aid]');
  const rc=ar&&ar.getBoundingClientRect(),after=rc?e.clientY>rc.top+rc.height/2:false;
  clearAllDnd();dragQ12Id=null;dragQ12GoalId=null;dragTid=null;
  if(li&&typeof q12AssignList==='function'){e.preventDefault();q12AssignList(q12Id,li.dataset.list)}
  else if(ar&&ar.dataset.aid!==q12Id&&typeof q12ReorderAction==='function'){e.preventDefault();q12ReorderAction(q12Id,ar.dataset.aid,after)}
  return;
 }
 const q12Gid=dragQ12GoalId||(raw&&raw.startsWith('q12g:')?raw.slice(5):'');
 if(q12Gid){
  const gi=e.target.closest('.q12-gitem[data-gid]');
  const rc=gi&&gi.getBoundingClientRect(),after=rc?e.clientY>rc.top+rc.height/2:false;
  clearAllDnd();dragQ12Id=null;dragQ12GoalId=null;dragTid=null;
  if(gi&&gi.dataset.gid!==q12Gid&&typeof q12ReorderGoal==='function'){e.preventDefault();q12ReorderGoal(q12Gid,gi.dataset.gid,after)}
  return;
 }
 const wkQ12Id=dragWkQ12Id||(raw&&raw.startsWith('wkq12:')?raw.slice(6):'');
 if(wkQ12Id){
  const g=e.target.closest('.tg'),w=e.target.closest(DZ);
  clearAllDnd();dragWkQ12Id=null;dragQ12Id=null;dragQ12GoalId=null;dragTid=null;
  if(g||w){
   e.preventDefault();
   const t=ensureQ12Task(wkQ12Id,{due:''});
   if(!t)return;
   if(g)place(t.id,minOf(e,g),g.dataset.day);
   else if(w.dataset.list)assignList(t.id,w.dataset.list);
   else if(w.dataset.id){setTaskDue(t,w.dataset.id);FocusSound?.play?.('uiSchedule');save();render()}
  }
  return;
 }
 const rw=e.target.closest('.row[data-drag]'),lst=rw&&rw.closest('.lst[data-grp]'),rc=rw&&rw.getBoundingClientRect(),after=rc?e.clientY>rc.top+rc.height/2:false;
 const id=raw||dragTid,t=task(id),q=e.target.closest('.quad'),g=e.target.closest('.tg'),w=e.target.closest(DZ);
 clearAllDnd();dragTid=null;if(!t)return;e.preventDefault();
 if(q){applyQuad(t,+q.dataset.q);FocusSound?.play?.('uiSchedule');save();render()}
 else if(g)place(id,minOf(e,g),g.dataset.day);
 else if(w&&w.dataset.list)assignList(id,w.dataset.list);
 else if(w){setTaskDue(t,w.dataset.id);FocusSound?.play?.('uiSchedule');save();render()}
 else if(rw&&lst&&rw.dataset.drag!==id&&lst.querySelector(`:scope > .row[data-drag="${id}"]`)){reorderInGroup(id,rw.dataset.drag,after,lst)}
});
/* Tắt gợi ý tự điền của trình duyệt ở mọi ô nhập */
document.addEventListener('focusin',e=>{const t=e.target;if((t.tagName==='INPUT'&&!/^(checkbox|radio|range|button|submit)$/.test(t.type))||t.tagName==='TEXTAREA'){t.setAttribute('autocomplete','off');t.setAttribute('autocorrect','off');t.setAttribute('autocapitalize','off')}});

/* Tương tác thanh timeline 24h & cột Xu hướng (rê chuột, bàn phím, chạm điện thoại) */
function tl24RenderInfo(el,mode){
 if(!el)return '';
 const tm=esc(el.dataset.tm||''),dur=esc(el.dataset.dur||''),sess=+(el.dataset.sess||0);
 if(el.classList.contains('tl24-seg')){
  const c=esc(el.dataset.c||'#4466f2'),nm=esc(el.dataset.nm||''),ln=esc(el.dataset.ln||'');
  const title=(ln?`<em class="tl24-ln" style="--lc:${c}">${ln}:</em> `:'')+nm;
  if(mode==='tip')return `<div class="tl24-tip-hd"><i style="background:${c}"></i><b>${title}</b></div><div class="tl24-tip-sub"><span>${tm}</span><b>${dur}</b></div>`;
  return `<i class="tl24-sw" style="background:${c}"></i><span class="tl24-dnm">${title}</span><span class="tl24-dtm">${tm}</span><b class="tl24-ddur">${dur}</b>`;
 }
 let items=[];try{items=JSON.parse(el.dataset.items||'[]')}catch(_){}
 if(mode==='tip'){
  const shown=items.slice(0,4),more=items.length-shown.length;
  return `<div class="tl24-tip-hd"><b>${tm}</b><b class="tl24-tip-tot">${dur}${sess?` · ${sess} phiên`:''}</b></div><div class="tl24-tip-ls">${shown.map(x=>`<div><i style="background:${esc(x.c)}"></i><span>${x.ln?esc(x.ln)+': ':''}${esc(x.nm)}</span><b>${esc(x.dur)}</b></div>`).join('')}${more>0?`<small>+${more} việc khác</small>`:''}</div>`;
 }
 const summary=items.slice(0,3).map(x=>`${x.ln?esc(x.ln)+': ':''}${esc(x.nm)} (${esc(x.dur)})`).join(' · ')+(items.length>3?` (+${items.length-3})`:'');
 return `<i class="tl24-sw" style="background:${esc(el.dataset.c||'#4466f2')}"></i><span class="tl24-dnm">${summary}</span><span class="tl24-dtm">${tm}${sess?` · ${sess} phiên`:''}</span><b class="tl24-ddur">${dur}</b>`;
}
function tl24Inspect(el,showTip){
 const wrap=el?.closest('.tl24, .tr-wrap');if(!wrap)return;
 const det=wrap.querySelector('.tl24-detail'),tip=wrap.querySelector('.tl24-tip');
 if(det)det.innerHTML=tl24RenderInfo(el,'det');
 if(tip&&showTip){
  tip.innerHTML=tl24RenderInfo(el,'tip');tip.hidden=false;
  const wr=wrap.getBoundingClientRect(),er=el.getBoundingClientRect();
  const left=Math.max(4,Math.min(wr.width-tip.offsetWidth-4,er.left+er.width/2-wr.left-tip.offsetWidth/2));
  tip.style.left=left+'px';
 }
}
function tl24Reset(wrap){
 if(!wrap)return;
 const tip=wrap.querySelector('.tl24-tip'),det=wrap.querySelector('.tl24-detail'),pin=wrap.querySelector('.tl24-seg.on, .tl24-col.on, .tr-bar.on');
 if(tip)tip.hidden=true;
 if(det)det.innerHTML=pin?tl24RenderInfo(pin,'det'):`<span class="tl24-hint">${wrap.classList.contains('tr-wrap')?'Rê chuột hoặc chạm vào cột có dữ liệu để xem chi tiết':'Rê chuột hoặc chạm vào khung giờ để xem tên việc, giờ chi tiết và số phút'}</span>`;
}
function ygShow(cell){
 const card=cell?.closest('.yg-card'),info=card?.querySelector('.yg-info');if(!info)return;
 info.innerHTML=`<b>${esc(cell.dataset.qd||'')}</b> · <em>${esc(cell.dataset.qm||'0p')}</em>`;
}
function ygReset(card){
 const info=card?.querySelector('.yg-info'),pin=card?.querySelector('.yg-c.on');if(!info)return;
 if(pin)info.innerHTML=`<b>${esc(pin.dataset.qd||'')}</b> · <em>${esc(pin.dataset.qm||'0p')}</em>`;
 else info.textContent='Rê chuột hoặc chạm vào ô ngày để xem chi tiết';
}
const TL_SEL='.tl24-seg, .tl24-col[data-tm], .tr-bar[data-tm]';
document.addEventListener('pointerover',e=>{
 if(e.pointerType==='touch')return;
 const el=e.target.closest(TL_SEL);
 if(el){tl24Inspect(el,true);return}
 const yc=e.target.closest('.yg-c[data-qd]');
 if(yc)ygShow(yc);
});
document.addEventListener('pointerout',e=>{
 if(e.pointerType==='touch')return;
 const el=e.target.closest(TL_SEL);
 if(el){
  const nxt=e.relatedTarget?.closest?.(TL_SEL);
  if(nxt&&nxt.closest('.tl24, .tr-wrap')===el.closest('.tl24, .tr-wrap'))return;
  tl24Reset(el.closest('.tl24, .tr-wrap'));return;
 }
 const yc=e.target.closest('.yg-c[data-qd]');
 if(yc){
  const nxt=e.relatedTarget?.closest?.('.yg-c[data-qd]');
  if(nxt&&nxt.closest('.yg-card')===yc.closest('.yg-card'))return;
  ygReset(yc.closest('.yg-card'));
 }
});
document.addEventListener('focusin',e=>{
 const el=e.target.closest(TL_SEL);
 if(el){tl24Inspect(el,true);return}
 const yc=e.target.closest('.yg-c[data-qd]');
 if(yc)ygShow(yc);
});
document.addEventListener('focusout',e=>{
 const el=e.target.closest(TL_SEL);
 if(el){
  const nxt=e.relatedTarget?.closest?.(TL_SEL);
  if(nxt&&nxt.closest('.tl24, .tr-wrap')===el.closest('.tl24, .tr-wrap'))return;
  tl24Reset(el.closest('.tl24, .tr-wrap'));return;
 }
 const yc=e.target.closest('.yg-c[data-qd]');
 if(yc){
  const nxt=e.relatedTarget?.closest?.('.yg-c[data-qd]');
  if(nxt&&nxt.closest('.yg-card')===yc.closest('.yg-card'))return;
  ygReset(yc.closest('.yg-card'));
 }
});
document.addEventListener('click',e=>{
 const el=e.target.closest(TL_SEL);
 if(el){
  const wrap=el.closest('.tl24, .tr-wrap'),was=el.classList.contains('on');
  wrap.querySelectorAll('.tl24-seg.on, .tl24-col.on, .tr-bar.on').forEach(x=>x.classList.remove('on'));
  if(!was){el.classList.add('on');tl24Inspect(el,false)}
  else tl24Reset(wrap);
  const tip=wrap.querySelector('.tl24-tip');if(tip&&was)tip.hidden=true;
  return;
 }
 const yc=e.target.closest('.yg-c[data-qd]');
 if(yc){
  const card=yc.closest('.yg-card'),was=yc.classList.contains('on');
  card.querySelectorAll('.yg-c.on').forEach(x=>x.classList.remove('on'));
  if(!was){yc.classList.add('on');ygShow(yc)}
  else ygReset(card);
  return;
 }
 if(!e.target.closest('.tl24, .tr-wrap'))$$('.tl24-tip').forEach(x=>x.hidden=true);
});

