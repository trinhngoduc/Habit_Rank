'use strict';
/* focus-sync.js — Đồng bộ Firebase (đăng nhập, lưu đám mây) và khởi chạy app.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
/* ---------- Đồng bộ Firebase (cùng dự án & tài khoản với app thói quen) ---------- */
let fb=null,user=null,saveT=0;const status=m=>{$('#sync').textContent=m};
async function cloudInit(){try{const b='https://www.gstatic.com/firebasejs/13.4.0/',[A_,Au,F]=await Promise.all([import(b+'firebase-app.js'),import(b+'firebase-auth.js'),import(b+'firebase-firestore.js')]);
 const app=A_.initializeApp(CFG);fb={Au,F,auth:Au.getAuth(app),db:F.getFirestore(app)};Au.onAuthStateChanged(fb.auth,u=>{user=u;status(u?'☁ '+(u.displayName||'Đã đăng nhập').split(' ').pop():'☁ Đăng nhập');if(u)pull()})}catch(e){status('☁ Ngoại tuyến')}}
const ref=()=>fb.F.doc(fb.db,'focus',user.uid),push=()=>fb.F.setDoc(ref(),{json:JSON.stringify(S),upd:S.upd});
async function pull(){try{const r=await fb.F.getDoc(ref()),d=r.exists()?JSON.parse(r.data().json):null;if(d&&d.upd>S.upd){S=norm(d);localStorage.setItem(KEY,JSON.stringify(S));render()}else await push();status('☁ Đã đồng bộ')}catch(e){status('☁ Lỗi luật Firestore')}}
function cloudSave(){if(!user||!fb)return;clearTimeout(saveT);saveT=setTimeout(()=>push().then(()=>status('☁ Đã đồng bộ')).catch(()=>status('☁ Lỗi đồng bộ')),1500)}
async function cloudBtn(){if(!fb)return;try{if(user){if(confirm('Đăng xuất khỏi đồng bộ?'))await fb.Au.signOut(fb.auth)}else{const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await fb.Au.signInWithPopup(fb.auth,p)}}catch(e){}}

$('#dt').textContent=new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'});
navigator.serviceWorker?.register('../sw.js').catch(()=>{});render();cloudInit();setTimeout(remind,1500);setTimeout(()=>{if(S.gs)gSync()},2500);setInterval(()=>{if(S.gs&&!document.hidden)gSync()},3e5);
