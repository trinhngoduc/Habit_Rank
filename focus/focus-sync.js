'use strict';
/* focus-sync.js — Đồng bộ Firebase (đăng nhập, lưu đám mây) và khởi chạy app.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let fb=null,user=null,saveT=0;
const status=(m,k='cloud')=>{const el=$('#sync');if(el)el.innerHTML=ic(k)+`<span>${esc(m)}</span>`};
async function cloudInit(){try{const b='https://www.gstatic.com/firebasejs/13.4.0/',[A_,Au,F]=await Promise.all([import(b+'firebase-app.js'),import(b+'firebase-auth.js'),import(b+'firebase-firestore.js')]);
 const app=A_.initializeApp(CFG);fb={Au,F,auth:Au.getAuth(app),db:F.getFirestore(app)};Au.onAuthStateChanged(fb.auth,u=>{user=u;status(u?(u.displayName||'Đã đăng nhập').split(' ').pop():'Đăng nhập',u?'cloudCheck':'cloud');if(u)pull()})}catch(e){status('Ngoại tuyến','cloudOff')}}
const ref=()=>fb.F.doc(fb.db,'focus',user.uid),push=()=>fb.F.setDoc(ref(),{json:JSON.stringify(S),upd:S.upd});
async function pull(){try{const r=await fb.F.getDoc(ref()),d=r.exists()?JSON.parse(r.data().json):null;if(d&&d.upd>S.upd){S=norm(d);localStorage.setItem(KEY,JSON.stringify(S));render()}else await push();status('Đã đồng bộ','cloudCheck')}catch(e){status('Lỗi Firestore','cloudOff')}}
function cloudSave(){if(!user||!fb)return;clearTimeout(saveT);saveT=setTimeout(()=>push().then(()=>status('Đã đồng bộ','cloudCheck')).catch(()=>status('Lỗi đồng bộ','cloudOff')),1500)}
async function cloudBtn(){if(!fb)return;try{if(user){if(await uiConfirm('Đăng xuất khỏi đồng bộ?','Dữ liệu vẫn còn trên máy này, chỉ ngừng đồng bộ lên đám mây.','Đăng xuất'))await fb.Au.signOut(fb.auth)}else{const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await fb.Au.signInWithPopup(fb.auth,p)}}catch(e){if(e&&e.code&&!/popup-closed|cancelled-popup/.test(e.code))toast('Không đăng nhập được ('+e.code.replace('auth/','')+')','err',4800)}}

$('#dt').textContent=new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'});
navigator.serviceWorker?.register('focus-sw.js').catch(()=>{});render();cloudInit();setTimeout(remind,1500);setTimeout(()=>{if(S.gs)gSync(true)},2500);setInterval(()=>{if(S.gs&&!document.hidden)gSync(true)},3e5);

/* Cài đặt như một ứng dụng (PWA) */
let dip=null;const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
 isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const instBtn=()=>{const b=$('#inst');if(b)b.hidden=standalone()||!(dip||isIOS)};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e;instBtn()});
addEventListener('appinstalled',()=>{dip=null;instBtn()});
A.install=async()=>{if(dip){dip.prompt();try{await dip.userChoice}catch(e){}dip=null;instBtn()}else uiDialog({icon:'info',title:'Cài đặt trên iPhone / iPad',msg:'Bấm nút Chia sẻ (hình vuông có mũi tên) ở thanh công cụ Safari, rồi chọn “Thêm vào MH chính”.',cancel:false,ok:'Đã hiểu'})};
instBtn();
