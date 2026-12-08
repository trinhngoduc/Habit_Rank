'use strict';
/* focus-sync.js — Đồng bộ Firebase (đăng nhập, lưu đám mây) và khởi chạy app.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */
let fb=null,user=null,saveT=0,syncReady=false,resolvingConflict=false,pushChain=Promise.resolve();
const CID=Date.now()+'-'+Math.random().toString(36).slice(2);
const status=(m,k='cloud')=>{const el=$('#sync');if(el)el.innerHTML=ic(k)+`<span>${esc(m)}</span>`};
const hasFocusData=s=>!!(s&&(s.tasks?.length||s.blocks?.length||s.log?.length||(s.lists?.length||0)>1||s.gs||s.gk||Object.keys(s.cfg||{}).length>1||(s.cfg&&s.cfg.f!==25)));
const syncComparable=s=>{const c={...norm(s)};delete c.upd;return JSON.stringify(c)};
const ref=()=>fb.F.doc(fb.db,'focus',user.uid);
function reportFirestoreError(error,operationType,path){
 const u=fb?.auth?.currentUser;
 const errInfo={
  error:error instanceof Error?error.message:String(error),
  authInfo:{
   userId:u?.uid||null,
   email:u?.email||null,
   emailVerified:u?.emailVerified??null,
   isAnonymous:u?.isAnonymous??null,
   tenantId:u?.tenantId||null,
   providerInfo:(u?.providerData||[]).map(p=>({providerId:p.providerId,email:p.email}))
  },
  operationType,
  path
 };
 console.error('Firestore Error: ',JSON.stringify(errInfo));
 return errInfo;
}
function applyRemoteData(d,remoteRev,msg='Đã đồng bộ'){
 S=norm(d);localStorage.setItem(KEY,JSON.stringify(S));
 syncMeta={uid:user?.uid||null,rev:remoteRev,dirty:false};saveSyncMeta();
 render('bg');remind();status(msg,'cloudCheck');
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
 }catch(e){reportFirestoreError(e,'write',user?'focus/'+user.uid:'focus');status('Lỗi đồng bộ','cloudOff');return false}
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
   applyRemote(d,remoteRev);
   syncReady=true;
   return true;
  }
  if(syncMeta.uid===uid&&syncMeta.rev===remoteRev&&remoteRev>0){
   syncReady=true;
   return await push();
  }
  await resolveFocusConflict(d,remoteRev);
  return true;
 }catch(e){reportFirestoreError(e,'get',user?'focus/'+user.uid:'focus');syncReady=false;status('Lỗi Firestore','cloudOff');return false}
}
let fbPromise=null,lastCloudErr='';
async function testFirestoreConnection(){
 if(!fb)return;
 try{
  await fb.F.getDocFromServer(fb.F.doc(fb.db,'test','connection'));
 }catch(error){
  if(error instanceof Error&&error.message.includes('the client is offline')){
   console.error('Please check your Firebase configuration.');
  }
 }
}
async function loadFocusFirebaseConfig(){
 try{
  const r=await fetch('/api/firebase-config',{cache:'no-store'});
  if(r.ok){
   const d=await r.json();
   if(d?.configured&&d.config?.apiKey)return d.config;
  }
 }catch(_){}
 for(const p of ['./firebase-applet-config.json','../firebase-applet-config.json','/firebase-applet-config.json']){
  try{
   const r=await fetch(p,{cache:'no-store'});
   if(r.ok){
    const d=await r.json();
    if(d?.apiKey)return d;
   }
  }catch(_){}
 }
 return null;
}
function cloudInit(){
 if(fbPromise)return fbPromise;
 fbPromise=(async()=>{
  lastCloudErr='';
  try{
   if(!CFG){
    CFG=await loadFocusFirebaseConfig();
    if(!CFG?.apiKey){lastCloudErr='Chưa tìm thấy cấu hình Firebase.';status('Ngoại tuyến','cloudOff');return}
   }
   const b='https://www.gstatic.com/firebasejs/13.4.0/',[A_,Au,F]=await Promise.all([import(b+'firebase-app.js'),import(b+'firebase-auth.js'),import(b+'firebase-firestore.js')]);
   const app=A_.getApps().length?A_.getApp():A_.initializeApp(CFG);
   const db=CFG.firestoreDatabaseId?F.getFirestore(app,CFG.firestoreDatabaseId):F.getFirestore(app);
   fb={Au,F,auth:Au.getAuth(app),db};
   void testFirestoreConnection();
   Au.onAuthStateChanged(fb.auth,u=>{
    user=u;syncReady=false;clearTimeout(saveT);saveT=0;unlisten();
    status(u?(u.displayName||'Đã đăng nhập').split(' ').pop():'Đăng nhập',u?'cloud':'cloud');
    if(u)pull().then(ok=>{if(ok)listen()});
   });
  }catch(e){
   fb=null;
   lastCloudErr=e?.message||String(e||'');
   console.error('Firebase init failed:',e);
   status('Ngoại tuyến','cloudOff');
  }
 })();
 return fbPromise;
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
 },err=>{reportFirestoreError(err,'get',user?'focus/'+user.uid:'focus');status('Mất kết nối','cloudOff')});
}
function unlisten(){if(unsub){unsub();unsub=null}}
function applyRemote(d,remoteRev=syncMeta.rev){
 const a=document.activeElement,typing=a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!a.closest('dialog');
 if(typing){clearTimeout(rtT);rtT=setTimeout(()=>applyRemote(d,remoteRev),1500);return}
 if(syncMeta.dirty&&hasFocusData(S)){void resolveFocusConflict(d,remoteRev);return}
 applyRemoteData(d,remoteRev);
}
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{const d=norm(JSON.parse(e.newValue));syncMeta=loadSyncMeta();if(d.upd>S.upd){S=d;render('bg');remind()}}catch(_){}}});
function cloudSave(){if(!user||!fb||!syncReady||resolvingConflict)return;clearTimeout(saveT);saveT=setTimeout(()=>{void push()},900)}
async function cloudBtn(){
 if(!fb){fbPromise=null;await cloudInit();}
 if(!fb){toast(lastCloudErr?'Chưa kết nối được Firebase ('+lastCloudErr+')':'Chưa kết nối được dịch vụ đồng bộ Firebase. Dữ liệu vẫn đang lưu trên máy.','warn',4800);return}
 try{
  if(user){
   if(await uiConfirm('Đăng xuất khỏi đồng bộ?','Dữ liệu vẫn còn trên máy này, chỉ ngừng đồng bộ lên đám mây.','Đăng xuất')){
    if(syncReady&&syncMeta.dirty&&!(await push()))return;
    unlisten();syncReady=false;await fb.Au.signOut(fb.auth);
   }
  }else if(window.FocusDesktop?.signInWithGoogle||window.FocusAndroid?.signInWithGoogle){
   status('Chờ trình duyệt...','cloud');
   const r=window.FocusDesktop?.signInWithGoogle
    ?await window.FocusDesktop.signInWithGoogle()
    :await new Promise(res=>{
     const nonce=Math.random().toString(36).slice(2)+Date.now().toString(36);
     const done=val=>{delete window.__focusAndroidAuthResult;res(val)};
     window.__focusAndroidAuthResult=done;
     const ok=window.FocusAndroid.signInWithGoogle(nonce);
     if(ok===false)done({ok:false,error:'open_browser_failed'});
    });
   if(!r||!r.ok){
    status('Đăng nhập','cloud');
    if(!r?.cancelled){
     toast(r?.error==='auth/timeout'?'Hết thời gian chờ đăng nhập từ trình duyệt.':'Không đăng nhập được ('+(r?.error||'thử lại')+')','err',4800);
    }
    return;
   }
   const cred=fb.Au.GoogleAuthProvider.credential(r.idToken||null,r.accessToken||null);
   await fb.Au.signInWithCredential(fb.auth,cred);
  }else{
   const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await fb.Au.signInWithPopup(fb.auth,p);
  }
 }catch(e){
  status(user?(user.displayName||'Đã đăng nhập').split(' ').pop():'Đăng nhập','cloud');
  if(e?.code==='auth/unauthorized-domain'){
   const host=location.hostname||location.origin;
   void uiDialog({
    icon:'alert',kind:'warn',title:'Tên miền chưa được cấp phép đăng nhập',
    msg:`Firebase dự án "${CFG?.projectId||''}" chưa cho phép đăng nhập Google từ tên miền "${host}".\n\nHãy vào Firebase Console → Authentication → Settings → Authorized domains và thêm "${host}" vào danh sách (hoặc mở app qua URL AI Studio đã cấp phép).`,
    cancel:false,ok:'Đã hiểu'
   });
  }else if(e&&e.code&&!/popup-closed|cancelled-popup/.test(e.code)){
   toast('Không đăng nhập được ('+e.code.replace('auth/','')+')','err',4800);
  }
 }
}

const setDt=()=>{$('#dt').textContent=new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})};setDt();
const _swPath=/\/focus\//.test(location.pathname)?'focus-sw.js':'sw.js';
navigator.serviceWorker?.register(_swPath,{updateViaCache:'none'}).catch(()=>{});render();cloudInit();setTimeout(remind,1500);setTimeout(()=>{if(S.gs)gSync(true)},2500);setInterval(()=>{if(S.gs&&!document.hidden)gSync(true)},9e4);

/* Thanh thời gian hiện tại + qua ngày: tự cập nhật mỗi 15 giây, không cần tải lại */
let lastDay=dstr();
function tickClock(){const n=new Date(),m=n.getHours()*60+n.getMinutes();$$('.tl .now, .wkc-now').forEach(el=>el.style.top=m+'px');
 if(dstr()!==lastDay){const was=day===lastDay;lastDay=dstr();if(was)day=lastDay;setDt();render('bg')}}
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

/* Cầu nối đăng nhập Google qua trình duyệt thật cho Focus Desktop */
{
 const qp=new URLSearchParams(location.search);
 const port=Number(qp.get('port')),nonce=qp.get('nonce'),isAnd=qp.get('android')==='1';
 if(qp.get('desktop_auth')==='1'&&nonce&&!window.FocusDesktop?.isDesktop&&!window.FocusAndroid?.isAndroid&&(isAnd||(Number.isInteger(port)&&port>=1024&&port<=65535))){
  const appLabel=isAnd?'Focus Android':'Focus Desktop';
  const box=document.createElement('div');
  box.className='desk-auth';
  box.innerHTML=`<div class="desk-auth-c">
   <div class="desk-auth-h"><img src="/focus/focus-icon.svg" alt="" width="34" height="34"><h2>Đăng nhập ${appLabel}</h2></div>
   <p id="deskAuthMsg">Bấm nút bên dưới để đăng nhập Google bằng trình duyệt này, sau đó ứng dụng Focus sẽ tự động đồng bộ.</p>
   <button type="button" class="desk-auth-b" id="deskAuthBtn">Đăng nhập bằng Google</button>
   <p class="desk-auth-s" id="deskAuthSub">Google yêu cầu đăng nhập qua trình duyệt chuẩn (Chrome / Edge) để bảo mật.</p>
  </div>`;
  document.body.appendChild(box);
  const btn=$('#deskAuthBtn'),msgEl=$('#deskAuthMsg'),subEl=$('#deskAuthSub');
  const sendTokens=async payload=>{
   if(isAnd){
    const q=new URLSearchParams({nonce:payload.nonce||'',idToken:payload.idToken||'',accessToken:payload.accessToken||''});
    location.href='focusapp://auth-callback?'+q.toString();
    return true;
   }
   const cbUrl=`http://127.0.0.1:${port}/auth-callback`;
   try{
    const resp=await fetch(cbUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    if(resp.ok)return true;
   }catch(_){}
   const f=document.createElement('form');
   f.method='POST';f.action=cbUrl;f.style.display='none';
   for(const [k,v] of Object.entries(payload)){
    const inp=document.createElement('input');inp.type='hidden';inp.name=k;inp.value=String(v??'');f.appendChild(inp);
   }
   document.body.appendChild(f);f.submit();return 'form';
  };
  btn.addEventListener('click',async()=>{
   btn.disabled=true;btn.textContent='Đang mở Google...';
   try{
    await cloudInit();
    if(!fb)throw new Error('Không kết nối được Firebase.');
    const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
    const res=await fb.Au.signInWithPopup(fb.auth,p);
    const cred=fb.Au.GoogleAuthProvider.credentialFromResult(res);
    if(!cred||(!cred.idToken&&!cred.accessToken))throw new Error('Không lấy được mã xác thực Google.');
    btn.textContent='Đang chuyển về Focus...';
    const sent=await sendTokens({nonce,idToken:cred.idToken||'',accessToken:cred.accessToken||''});
    if(sent===true){
     msgEl.textContent='Đăng nhập thành công! Bạn có thể quay lại ứng dụng Focus.';
     subEl.textContent='Phiên đăng nhập đã được chuyển sang ứng dụng.';
     btn.hidden=true;
     history.replaceState(null,'',location.pathname);
     if(!isAnd)setTimeout(()=>{try{window.close()}catch(_){}},1200);
    }
   }catch(e){
    btn.disabled=false;btn.textContent='Thử đăng nhập lại bằng Google';
    if(e&&e.code&&/popup-closed|cancelled-popup/.test(e.code)){
     subEl.textContent='Bạn đã đóng cửa sổ chọn tài khoản. Bấm nút trên để thử lại.';
    }else if(e?.code==='auth/unauthorized-domain'){
     const host=location.hostname||location.origin;
     subEl.textContent=`Tên miền "${host}" chưa có trong Authorized domains của Firebase (${CFG?.projectId||''}). Hãy thêm "${host}" trong Firebase Console → Authentication → Settings → Authorized domains.`;
    }else{
     subEl.textContent='Lỗi: '+(e?.code?e.code.replace('auth/',''):e?.message||'Không đăng nhập được');
    }
   }
  });
 }
}

/* Mở app từ nút trên thông báo khi trang đã đóng */
{const q=new URLSearchParams(location.search).get('pomo');if(q){history.replaceState(null,'',location.pathname);setTimeout(()=>pomoCmd(q),900)}}
