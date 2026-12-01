'use strict';
/* focus-core.js — Dữ liệu, tiện ích, bộ lọc, tên hiển thị.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const pad=n=>String(n).padStart(2,'0'),ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dstr=(o=0)=>{const d=new Date();d.setDate(d.getDate()+o);return ds(d)},toD=s=>new Date(s+'T00:00:00');
const uid=()=>Math.random().toString(36).slice(2,9),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='focus-v1',CFG={apiKey:"AIzaSyBFntSvtaBMoy-XH60ZoL6NSpMMnv8wrro",authDomain:"habit-2ae11.firebaseapp.com",projectId:"habit-2ae11",storageBucket:"habit-2ae11.firebasestorage.app",messagingSenderId:"1041846308380",appId:"1:1041846308380:web:5b9889dffa1365542419d9"};
const norm=s=>({tasks:[],blocks:[],log:[],cfg:{f:25},lists:[{id:'inbox',n:'Hộp thư',c:'#4772fa'}],upd:0,...s});
let S=norm(JSON.parse(localStorage.getItem(KEY)||'{}'));
let P={mode:'f',run:false,end:0,left:S.cfg.f*60,tid:null,st:0,...JSON.parse(localStorage.getItem(KEY+'-p')||'{}')};
let view='today',flt='today',sel=null,cm=0,cmode='m',day=dstr(),pick=null,dctx=null;
let rmT=0;const save=q=>{S.upd=Date.now();localStorage.setItem(KEY,JSON.stringify(S));cloudSave();clearTimeout(rmT);rmT=setTimeout(remind,800);if(!q&&S.gs){clearTimeout(gT);gT=setTimeout(gSync,4000)}};
const pSave=()=>localStorage.setItem(KEY+'-p',JSON.stringify(P));
const task=id=>S.tasks.find(t=>t.id===id),fmt=m=>m>=60?Math.floor(m/60)+'g'+pad(Math.round(m%60)):Math.round(m)+'p';
const imp=t=>t.imp===undefined?(t.p||0)>=2:t.imp,urg=t=>t.u===true||t.u===false?t.u:!!(t.due&&t.due<=dstr(2)),quad=t=>imp(t)?(urg(t)?1:2):(urg(t)?3:4);
const QN={1:['Làm ngay','Quan trọng · Gấp'],2:['Lên lịch','Quan trọng · Chưa gấp'],3:['Làm nhanh','Gấp · Ít quan trọng'],4:['Bỏ bớt','Không quan trọng · Chưa gấp']};
const cmp=(a,b)=>quad(a)-quad(b)||(a.due||'9999').localeCompare(b.due||'9999');
const spent=id=>S.log.filter(l=>l.tid===id).reduce((a,l)=>a+l.m,0);
const dueTxt=d=>!d?'':d===dstr()?'Hôm nay':d===dstr(1)?'Ngày mai':d.slice(8)+'/'+d.slice(5,7);
const TT={plan:'Lịch',matrix:'Ma trận ưu tiên',focus:'Tập trung',stats:'Thống kê'};
const SM={today:['☀','Hôm nay'],tmr:['🌅','Ngày mai'],week:['📅','7 ngày tới'],all:['☑','Tất cả'],done:['✓','Đã hoàn thành']};
const PCOL=['#a0a7b8','#4772fa','#f5a524','#e5484d'],listOf=t=>S.lists.find(l=>l.id===t.l)||S.lists[0],tagsOf=()=>[...new Set(S.tasks.flatMap(t=>t.tags||[]))];
const cmp2=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(b.p||0)-(a.p||0)||(a.tm||'').localeCompare(b.tm||'');
function pass(t){const k=dstr();if(flt==='done')return t.done;if(t.done)return false;
 if(flt==='today')return t.due&&t.due<=k;if(flt==='tmr')return t.due===dstr(1);if(flt==='week')return t.due&&t.due<=dstr(6);if(flt==='all')return true;
 if(flt.startsWith('l:'))return listOf(t).id===flt.slice(2);if(flt.startsWith('t:'))return(t.tags||[]).includes(flt.slice(2));return true}
const cnt=f=>{const o=flt;flt=f;const n=S.tasks.filter(pass).length;flt=o;return n||''};
const title=()=>view!=='today'?TT[view]:SM[flt]?SM[flt][1]:flt.startsWith('l:')?(S.lists.find(l=>l.id===flt.slice(2))||{n:''}).n:'#'+flt.slice(2);

