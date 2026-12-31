'use strict';
/* focus-ui.js — Hộp thoại và thông báo tự thiết kế, thay alert / confirm / prompt gốc của trình duyệt.
   uiDialog({icon,kind,title,msg,fields,ok,cancel,extra}) → Promise: null nếu hủy, {tên:giá trị} nếu OK, {__x:1} nếu bấm nút phụ.
   toast(nội dung, 'ok' | 'info' | 'warn' | 'err'). Các file focus-*.js dùng chung biến toàn cục. */
let uiRes=null;
function uiField(f){
 if(f.type==='swatch'){const cols=!f.value||LCOL.includes(f.value)?LCOL:[f.value,...LCOL];
  return `<div class="ui-fl"><span class="ui-lb">${esc(f.label||'')}</span><div class="ui-sws" role="radiogroup">${cols.map(c=>`<label class="ui-sw"><input type="radio" name="${f.name}" value="${c}" ${c===f.value?'checked':''}><i style="--c:${c}"></i></label>`).join('')}</div></div>`}
 return `<label class="ui-fl"><span class="ui-lb">${esc(f.label||'')}</span><input name="${f.name}" type="${f.type||'text'}" value="${esc(f.value??'')}" placeholder="${esc(f.ph||'')}" autocomplete="off" ${f.max?`maxlength="${f.max}"`:''}></label>`}
function uiDialog(o){return new Promise(res=>{
 const d=$('#ui');if(uiRes){const r=uiRes;uiRes=null;r(null)}uiRes=res;
 const hasFields=Array.isArray(o.fields)&&o.fields.length>0;
 const isConfirm=!hasFields;
 const hasCancel=o.cancel!==false;
 const hasExtra=!!o.extra;
 const btnCnt=(hasCancel?1:0)+(hasExtra?1:0)+1;
 d.className=`ui${isConfirm?' is-confirm':' is-form'}${o.kind==='dg'?' is-dg':''}`;
 d.innerHTML=`<form class="ui-f" novalidate>
  <div class="ui-body">
   <div class="ui-h"><span class="ui-ic ${o.kind||''}">${ic(o.icon||'info')}</span><div class="ui-ht"><h3>${esc(o.title||'')}</h3>${o.msg?`<p>${esc(o.msg).replace(/\n/g,'<br>')}</p>`:''}</div></div>
   ${hasFields?`<div class="ui-fields">${o.fields.map(uiField).join('')}</div>`:''}
  </div>
  <div class="ui-b ${btnCnt===1?'is-1':btnCnt===2&&!hasExtra?'is-2':isConfirm&&btnCnt===3?'is-stack':hasExtra?'is-x':''}">${hasExtra?`<button type="button" class="ui-x${o.extraKind==='dg'?' dg':''}" data-ui="x">${esc(o.extra)}</button>`:''}${hasCancel?`<button type="button" class="ui-c" data-ui="c">${esc(o.cancel||'Hủy')}</button>`:''}<button type="submit" class="pri ${o.kind==='dg'?'dg':''}">${esc(o.ok||'OK')}</button></div></form>`;
 const f=d.querySelector('form'),fin=v=>{if(uiRes!==res)return;uiRes=null;if(d.open)d.close();res(v)};
 f.onsubmit=e=>{e.preventDefault();const out={};new FormData(f).forEach((v,k)=>out[k]=String(v));
  const bad=(o.fields||[]).find(x=>x.req&&!(out[x.name]||'').trim());
  if(bad){f.querySelector(`[name="${bad.name}"]`).focus();f.classList.add('shake');setTimeout(()=>f.classList.remove('shake'),400);return}
  fin(out)};
 d.onclick=e=>{if(e.target===d)return fin(null);const b=e.target.closest('[data-ui]');if(b)fin(b.dataset.ui==='x'?{__x:1}:null)};
 d.oncancel=e=>{e.preventDefault();fin(null)};
 d.showModal();
 const i=f.querySelector('input:not([type=radio])');if(i){i.focus();if(i.select&&i.type!=='password')i.select()}else f.querySelector('.pri').focus();
})}
const uiConfirm=(title,msg,ok='Đồng ý',kind='')=>uiDialog({icon:kind==='dg'?'trash':'help',kind,title,msg,ok}).then(v=>!!v&&!v.__x);
function toast(m,kind='info',ms=3400,opts=null){const w=$('#toasts');if(!w)return;const dur=Math.max(1200,Number(ms)||3400),msg=String(m??'');
 const dup=[...w.children].find(el=>el.dataset?.msg===msg&&el.dataset?.kind===kind&&!el.classList.contains('out'));
 if(dup&&!opts?.onAction){if(typeof dup._resetToast==='function'){dup._resetToast(dur);return}}
 const e=document.createElement('div');e.className='toast '+kind;e.dataset.msg=msg;e.dataset.kind=kind;e.setAttribute('role',kind==='err'?'alert':'status');
 const actHtml=opts&&opts.actionLabel&&typeof opts.onAction==='function'?`<button type="button" class="t-act">${esc(opts.actionLabel)}</button>`:'';
 e.innerHTML=`<span class="t-ic">${ic(kind==='ok'?'checkCircle':kind==='err'||kind==='warn'?'alert':'info')}</span><span class="t-m">${esc(msg)}</span>${actHtml}<button type="button" class="t-x" aria-label="Đóng thông báo">${ic('x')}</button><span class="t-bar" aria-hidden="true" style="--dur:${dur}ms"></span>`;
 w.appendChild(e);while(w.children.length>2)w.firstChild.remove();
 let dead=false,tm=0,rem=dur,started=Date.now();
 const kill=()=>{if(dead)return;dead=true;clearTimeout(tm);e.classList.add('out');setTimeout(()=>e.remove(),220)};
 const start=()=>{clearTimeout(tm);started=Date.now();e.classList.remove('paused');tm=setTimeout(kill,rem)};
 const pause=()=>{if(dead)return;clearTimeout(tm);rem=Math.max(400,rem-(Date.now()-started));e.classList.add('paused')};
 e._resetToast=nextDur=>{if(dead)return;rem=nextDur;const bar=e.querySelector('.t-bar');if(bar){bar.style.animation='none';bar.style.setProperty('--dur',nextDur+'ms');void bar.offsetWidth;bar.style.animation=''}start()};
 e.addEventListener('mouseenter',pause);
 e.addEventListener('mouseleave',()=>{if(!dead)start()});
 const ab=e.querySelector('.t-act');if(ab)ab.onclick=ev=>{ev.stopPropagation();opts.onAction();kill()};
 const xb=e.querySelector('.t-x');if(xb)xb.onclick=ev=>{ev.stopPropagation();kill()};
 e.onclick=kill;start()}
