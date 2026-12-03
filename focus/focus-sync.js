'use strict';
/* focus-sync.js — Đồng bộ Firebase (đăng nhập, lưu đám mây) và khởi chạy app.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let fb=null,user=null,saveT=0;
const status=(m,k='cloud')=>{const el=$('#sync');if(el)el.innerHTML=ic(k)+`<span>${esc(m)}</span>`};
async function cloudInit(){try{const b='https://www.gstatic.com/firebasejs/13.4.0/',[A_,Au,F]=await Promise.all([import(b+'firebase-app.js'),import(b+'firebase-auth.js'),import(b+'firebase-firestore.js')]);
 const app=A_.initializeApp(CFG);fb={Au,F,auth:Au.getAuth(app),db:F.getFirestore(app)};Au.onAuthStateChanged(fb.auth,u=>{user=u;status(u?(u.displayName||'Đã đăng nhập').split(' ').pop():'Đăng nhập',u?'cloudCheck':'cloud');if(u)pull().then(listen);else unlisten()})}catch(e){status('Ngoại tuyến','cloudOff')}}
const ref=()=>fb.F.doc(fb.db,'focus',user.uid),push=()=>fb.F.setDoc(ref(),{json:JSON.stringify(S),upd:S.upd});
async function pull(){try{const r=await fb.F.getDoc(ref()),d=r.exists()?JSON.parse(r.data().json):null;if(d&&d.upd>S.upd){S=norm(d);localStorage.setItem(KEY,JSON.stringify(S));render()}else await push();status('Đã đồng bộ','cloudCheck')}catch(e){status('Lỗi Firestore','cloudOff')}}
/* Đồng bộ thời gian thực: nghe thay đổi từ thiết bị / tab khác, không cần tải lại trang */
let unsub=null,rtT=0;
function listen(){if(unsub||!fb||!user)return;
 unsub=fb.F.onSnapshot(ref(),snap=>{if(snap.metadata.hasPendingWrites||!snap.exists())return;let d;try{d=JSON.parse(snap.data().json)}catch(e){return}if(d&&d.upd>S.upd)applyRemote(d)},()=>status('Mất kết nối','cloudOff'))}
function unlisten(){if(unsub){unsub();unsub=null}}
function applyRemote(d){const a=document.activeElement,typing=a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!a.closest('dialog');
 if(typing){clearTimeout(rtT);rtT=setTimeout(()=>applyRemote(d),1500);return}
 S=norm(d);localStorage.setItem(KEY,JSON.stringify(S));render();remind();status('Đã đồng bộ','cloudCheck')}
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{const d=JSON.parse(e.newValue);if(d.upd>S.upd)applyRemote(d)}catch(_){}}});
function cloudSave(){if(!user||!fb)return;clearTimeout(saveT);saveT=setTimeout(()=>push().then(()=>status('Đã đồng bộ','cloudCheck')).catch(()=>status('Lỗi đồng bộ','cloudOff')),1500)}
async function cloudBtn(){if(!fb)return;try{if(user){if(await uiConfirm('Đăng xuất khỏi đồng bộ?','Dữ liệu vẫn còn trên máy này, chỉ ngừng đồng bộ lên đám mây.','Đăng xuất'))await fb.Au.signOut(fb.auth)}else{const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await fb.Au.signInWithPopup(fb.auth,p)}}catch(e){if(e&&e.code&&!/popup-closed|cancelled-popup/.test(e.code))toast('Không đăng nhập được ('+e.code.replace('auth/','')+')','err',4800)}}

const setDt=()=>{$('#dt').textContent=new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})};setDt();
navigator.serviceWorker?.register('focus-sw.js').catch(()=>{});render();cloudInit();setTimeout(remind,1500);setTimeout(()=>{if(S.gs)gSync(true)},2500);setInterval(()=>{if(S.gs&&!document.hidden)gSync(true)},9e4);

/* Thanh thời gian hiện tại + qua ngày: tự cập nhật mỗi 15 giây, không cần tải lại */
let lastDay=dstr();
function tickClock(){const n=new Date(),el=$('.now');if(el)el.style.top=(n.getHours()*60+n.getMinutes())+'px';
 if(dstr()!==lastDay){const was=day===lastDay;lastDay=dstr();if(was)day=lastDay;setDt();render(true);if(!sel)renderDetail()}}
setInterval(tickClock,15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tickClock();if(S.gs)gSync(true)}});
addEventListener('online',()=>{if(S.gs)gSync(true)});

/* Cài đặt như một ứng dụng (PWA) */
let dip=null;const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
 isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const instBtn=()=>{const b=$('#inst');if(b)b.hidden=standalone()||!(dip||isIOS)};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e;instBtn()});
addEventListener('appinstalled',()=>{dip=null;instBtn()});
A.install=async()=>{if(dip){dip.prompt();try{await dip.userChoice}catch(e){}dip=null;instBtn()}else uiDialog({icon:'info',title:'Cài đặt trên iPhone / iPad',msg:'Bấm nút Chia sẻ (hình vuông có mũi tên) ở thanh công cụ Safari, rồi chọn “Thêm vào MH chính”.',cancel:false,ok:'Đã hiểu'})};
instBtn();

/* Mở app từ nút trên thông báo khi trang đã đóng */
{const q=new URLSearchParams(location.search).get('pomo');if(q){history.replaceState(null,'',location.pathname);setTimeout(()=>pomoCmd(q),900)}}
