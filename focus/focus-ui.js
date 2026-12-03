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
 d.className='ui';
 d.innerHTML=`<form class="ui-f" novalidate>
  <div class="ui-h"><span class="ui-ic ${o.kind||''}">${ic(o.icon||'info')}</span><div><h3>${esc(o.title||'')}</h3>${o.msg?`<p>${esc(o.msg).replace(/\n/g,'<br>')}</p>`:''}</div></div>
  ${(o.fields||[]).map(uiField).join('')}
  <div class="ui-b">${o.extra?`<button type="button" class="ui-x" data-ui="x">${esc(o.extra)}</button>`:''}<span class="sp"></span>${o.cancel===false?'':`<button type="button" data-ui="c">${esc(o.cancel||'Hủy')}</button>`}<button type="submit" class="pri ${o.kind==='dg'?'dg':''}">${esc(o.ok||'OK')}</button></div></form>`;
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
function toast(m,kind='info',ms=3400){const w=$('#toasts');if(!w)return;const e=document.createElement('div');e.className='toast '+kind;e.setAttribute('role',kind==='err'?'alert':'status');
 e.innerHTML=`<span class="t-ic">${ic(kind==='ok'?'checkCircle':kind==='err'||kind==='warn'?'alert':'info')}</span><span class="t-m">${esc(m)}</span>`;
 w.appendChild(e);while(w.children.length>3)w.firstChild.remove();
 const kill=()=>{e.classList.add('out');setTimeout(()=>e.remove(),220)};e.onclick=kill;setTimeout(kill,ms)}
