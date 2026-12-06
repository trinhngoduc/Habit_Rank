/* focus-sw.js — Service worker: chạy offline + nhận thông báo. Đổi VER khi sửa file để làm mới bộ nhớ đệm. */
const VER='focus-v42',SHELL=['focus.html','widget.html','focus.css','focus-core.js','focus-ui.js','focus-pickers.js','focus-views.js','focus-actions.js','focus-quarter.js','focus-pomodoro.js','focus-float.js','focus-calendar.js','focus-dnd.js','focus-sync.js','focus-manifest.json','focus-icon.svg','focus-icon-192.png','focus-icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VER).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('focus-v')&&x!==VER).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
/* Cùng nguồn: lấy mạng trước, lỗi thì dùng bản đã lưu. Khác nguồn và /api/: để trình duyệt tự xử lý. */
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
 e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(VER).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('focus.html'))))});
self.addEventListener('notificationclick',e=>{e.notification.close();const act=e.action;
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.includes('focus.html'))||l[0];
  if(c){if(act)c.postMessage({type:'pomo',act});return c.focus()}
  return clients.openWindow('./focus.html'+(act?'?pomo='+act:''))}))});
