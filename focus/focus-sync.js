'use strict';
/* focus-sync.js — Đồng bộ Firebase (đăng nhập, lưu đám mây) và khởi chạy app.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let fb=null,user=null,saveT=0,syncReady=false,resolvingConflict=false,pushChain=Promise.resolve();
const CID=Date.now()+'-'+Math.random().toString(36).slice(2);
const status=(m,k='cloud')=>{const el=$('#sync');if(el)el.innerHTML=ic(k)+`<span>${esc(m)}</span>`};
const hasFocusData=s=>!!(s&&(s.tasks?.length||s.blocks?.length||s.log?.length||(s.lists?.length||0)>1||s.gs||s.gk||Object.keys(s.cfg||{}).length>1||(s.cfg&&s.cfg.f!==25)));
const syncComparable=s=>{const c={...norm(s)};delete c.upd;return JSON.stringify(c)};
const ref=()=>fb.F.doc(fb.db,'focus',user.uid);
function applyRemoteData(d,remoteRev,msg='Đã đồng bộ'){
 S=norm(d);localStorage.setItem(KEY,JSON.stringify(S));
 syncMeta={uid:user?.uid||null,rev:remoteRev,dirty:false};saveSyncMeta();
 render();remind();status(msg,'cloudCheck');
}
async function resolveFocusConflict(d,remoteRev){
 if(resolvingConflict||!user)return false;
 resolvingConflict=true;
 try{
  const r=await uiDialog({
   icon:'alert',title:'Xung đột đồng bộ',
   msg:'Trên thiết bị này có dữ liệu thay đổi khi chưa đồng bộ, khác với dữ liệu đang lưu trên đám mây.\n\nBạn nên tải dữ liệu từ đám mây về để tránh ghi đè nhầm dữ liệu máy khác.',
   ok:'Tải từ đám mây',cancel:false,extra:'Giữ bản máy này'
  });
  if(!user)return false;
  if(r&&r.__x){
   if(await uiConfirm('Ghi đè dữ liệu đám mây?','Dữ liệu trên đám mây (và các thiết bị khác) sẽ bị thay thế bằng dữ liệu hiện tại của thiết bị này.','Ghi đè','dg')){
    syncMeta={uid:user.uid,rev:remoteRev,dirty:true};saveSyncMeta();
    syncReady=true;
    return await push();
   }
  }
  applyRemoteData(d,remoteRev);
  syncReady=true;
  return true;
 }finally{resolvingConflict=false}
}
async function push(){
 if(!user||!fb||!syncReady||resolvingConflict)return false;
 const uid=user.uid;
 clearTimeout(saveT);saveT=0;
 const run=pushChain.catch(()=>{}).then(async()=>{
  if(typeof fb.F.runTransaction==='function'){
   return fb.F.runTransaction(fb.db,async tx=>{
    const snap=await tx.get(ref());
    let remoteRev=0;
    if(snap.exists()){
     const rd=snap.data();
     remoteRev=Number.isFinite(Number(rd?.rev))?Number(rd.rev):0;
     if(syncMeta.uid!==uid||syncMeta.rev!==remoteRev){
      return{conflict:true,data:rd,remoteRev};
     }
    }
    const nextRev=remoteRev+1;
    tx.set(ref(),{json:JSON.stringify(S),upd:S.upd,rev:nextRev,writer:CID});
    return{conflict:false,rev:nextRev};
   });
  }
  const nextRev=(syncMeta.uid===uid?syncMeta.rev:0)+1;
  await fb.F.setDoc(ref(),{json:JSON.stringify(S),upd:S.upd,rev:nextRev,writer:CID});
  return{conflict:false,rev:nextRev};
 });
 pushChain=run;
 try{
  const res=await run;
  if(!user||user.uid!==uid)return false;
  if(res?.conflict){
   const d=norm(JSON.parse(res.data.json));
   if(syncComparable(S)===syncComparable(d)){
    syncMeta={uid,rev:res.remoteRev,dirty:false};saveSyncMeta();
    status('Đã đồng bộ','cloudCheck');
    return true;
   }
   return await resolveFocusConflict(d,res.remoteRev);
  }
  syncMeta={uid,rev:res?.rev??syncMeta.rev+1,dirty:false};saveSyncMeta();
  status('Đã đồng bộ','cloudCheck');
  return true;
 }catch(e){status('Lỗi đồng bộ','cloudOff');return false}
}
async function pull(){
 if(!user||!fb||resolvingConflict)return false;
 const uid=user.uid;
 try{
  const r=typeof fb.F.getDocFromServer==='function'?await fb.F.getDocFromServer(ref()):await fb.F.getDoc(ref());
  if(!user||user.uid!==uid)return false;
  if(!r.exists()){
   if(r.metadata?.fromCache){status('Ngoại tuyến','cloudOff');return false}
   syncReady=true;
   if(hasFocusData(S)||syncMeta.dirty){
    syncMeta={uid,rev:0,dirty:true};saveSyncMeta();
    await push();
   }else{
    syncMeta={uid,rev:0,dirty:false};saveSyncMeta();
    status('Đã đồng bộ','cloudCheck');
   }
   return true;
  }
  const rd=r.data(),d=norm(JSON.parse(rd.json)),remoteRev=Number.isFinite(Number(rd.rev))?Number(rd.rev):0;
  if(syncComparable(S)===syncComparable(d)){
   syncMeta={uid,rev:remoteRev,dirty:false};saveSyncMeta();
   syncReady=true;status('Đã đồng bộ','cloudCheck');
   return true;
  }
  if(!syncMeta.dirty||!hasFocusData(S)){
   applyRemoteData(d,remoteRev);
   syncReady=true;
   return true;
  }
  if(syncMeta.uid===uid&&syncMeta.rev===remoteRev&&remoteRev>0){
   syncReady=true;
   return await push();
  }
  await resolveFocusConflict(d,remoteRev);
  return true;
 }catch(e){syncReady=false;status('Lỗi Firestore','cloudOff');return false}
}
async function cloudInit(){
 try{
  const b='https://www.gstatic.com/firebasejs/13.4.0/',[A_,Au,F]=await Promise.all([import(b+'firebase-app.js'),import(b+'firebase-auth.js'),import(b+'firebase-firestore.js')]);
  const app=A_.initializeApp(CFG);fb={Au,F,auth:Au.getAuth(app),db:F.getFirestore(app)};
  Au.onAuthStateChanged(fb.auth,u=>{
   user=u;syncReady=false;clearTimeout(saveT);saveT=0;unlisten();
   status(u?(u.displayName||'Đã đăng nhập').split(' ').pop():'Đăng nhập',u?'cloud':'cloud');
   if(u)pull().then(ok=>{if(ok)listen()});
  });
 }catch(e){status('Ngoại tuyến','cloudOff')}
}
/* Đồng bộ thời gian thực: nghe thay đổi từ thiết bị / tab khác, không cần tải lại trang */
let unsub=null,rtT=0;
function listen(){
 if(unsub||!fb||!user||!syncReady)return;
 unsub=fb.F.onSnapshot(ref(),snap=>{
  if(snap.metadata.hasPendingWrites||snap.metadata.fromCache||!snap.exists()||resolvingConflict)return;
  const rd=snap.data();
  const remoteRev=Number.isFinite(Number(rd.rev))?Number(rd.rev):0;
  if(rd.writer===CID&&remoteRev<=syncMeta.rev)return;
  let d;try{d=norm(JSON.parse(rd.json))}catch(e){return}
  if(syncComparable(S)===syncComparable(d)){
   syncMeta={uid:user.uid,rev:Math.max(syncMeta.rev,remoteRev),dirty:false};saveSyncMeta();
   status('Đã đồng bộ','cloudCheck');return;
  }
  if(remoteRev>syncMeta.rev||(!remoteRev&&d.upd>S.upd)){
   if(!syncMeta.dirty)applyRemote(d,remoteRev);
   else void resolveFocusConflict(d,remoteRev);
  }
 },()=>status('Mất kết nối','cloudOff'));
}
function unlisten(){if(unsub){unsub();unsub=null}}
function applyRemote(d,remoteRev=syncMeta.rev){
 const a=document.activeElement,typing=a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!a.closest('dialog');
 if(typing){clearTimeout(rtT);rtT=setTimeout(()=>applyRemote(d,remoteRev),1500);return}
 applyRemoteData(d,remoteRev);
}
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{const d=norm(JSON.parse(e.newValue));syncMeta=loadSyncMeta();if(d.upd>S.upd){S=d;render();remind()}}catch(_){}}});
function cloudSave(){if(!user||!fb||!syncReady||resolvingConflict)return;clearTimeout(saveT);saveT=setTimeout(()=>{void push()},900)}
async function cloudBtn(){
 if(!fb)return;
 try{
  if(user){
   if(await uiConfirm('Đăng xuất khỏi đồng bộ?','Dữ liệu vẫn còn trên máy này, chỉ ngừng đồng bộ lên đám mây.','Đăng xuất')){
    if(syncReady&&syncMeta.dirty&&!(await push()))return;
    unlisten();syncReady=false;await fb.Au.signOut(fb.auth);
   }
  }else{
   const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await fb.Au.signInWithPopup(fb.auth,p);
  }
 }catch(e){if(e&&e.code&&!/popup-closed|cancelled-popup/.test(e.code))toast('Không đăng nhập được ('+e.code.replace('auth/','')+')','err',4800)}
}

const setDt=()=>{$('#dt').textContent=new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})};setDt();
navigator.serviceWorker?.register('focus-sw.js').catch(()=>{});render();cloudInit();setTimeout(remind,1500);setTimeout(()=>{if(S.gs)gSync(true)},2500);setInterval(()=>{if(S.gs&&!document.hidden)gSync(true)},9e4);

/* Thanh thời gian hiện tại + qua ngày: tự cập nhật mỗi 15 giây, không cần tải lại */
let lastDay=dstr();
function tickClock(){const n=new Date(),el=$('.now');if(el)el.style.top=(n.getHours()*60+n.getMinutes())+'px';
 if(dstr()!==lastDay){const was=day===lastDay;lastDay=dstr();if(was)day=lastDay;setDt();render(true);if(!sel)renderDetail()}}
setInterval(tickClock,15000);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(saveT&&syncReady&&user&&syncMeta.dirty)void push()}
 else{tickClock();if(user&&fb)void pull().then(ok=>{if(ok)listen()});if(S.gs)gSync(true)}
});
addEventListener('pagehide',()=>{if(saveT&&syncReady&&user&&syncMeta.dirty)void push()});
addEventListener('online',()=>{if(user&&fb)void pull().then(ok=>{if(ok)listen()});if(S.gs)gSync(true)});

/* Cài đặt như một ứng dụng (PWA) */
let dip=null;const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
 isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const instBtn=()=>{const b=$('#inst');if(b)b.hidden=standalone()||!(dip||isIOS)};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e;instBtn()});
addEventListener('appinstalled',()=>{dip=null;instBtn()});
A.install=async()=>{if(dip){dip.prompt();try{await dip.userChoice}catch(e){}dip=null;instBtn()}else uiDialog({icon:'info',title:'Cài đặt trên iPhone / iPad',msg:'Bấm nút Chia sẻ (hình vuông có mũi tên) ở thanh công cụ Safari, rồi chọn “Thêm vào MH chính”.',cancel:false,ok:'Đã hiểu'})};
instBtn();
{const du=$('#deskUpd');if(du)du.hidden=!window.FocusDesktop?.isDesktop}
A.deskupd=()=>{if(window.FocusDesktop?.checkForUpdates)void window.FocusDesktop.checkForUpdates();else location.reload()};

/* Mở app từ nút trên thông báo khi trang đã đóng */
{const q=new URLSearchParams(location.search).get('pomo');if(q){history.replaceState(null,'',location.pathname);setTimeout(()=>pomoCmd(q),900)}}
