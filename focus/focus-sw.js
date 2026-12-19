/* focus-sw.js — Legacy scope fallback service worker. */
const VER='focus-v84',SHELL=['../','../index.html','widget.html','focus.css','focus-core.js','focus-sound.js','focus-yt.js','audio/amb-rain.mp3','audio/amb-wind.mp3','audio/amb-brown.mp3','audio/amb-pink.mp3','audio/amb-green.mp3','audio/amb-white.mp3','audio/amb-alpha.mp3','audio/amb-beta.mp3','audio/amb-gamma.mp3','audio/tick-wood-a.mp3','audio/tick-wood-b.mp3','audio/tick-quartz-a.mp3','audio/tick-quartz-b.mp3','audio/ui-wood-tap.mp3','audio/ui-pop.mp3','audio/ring-bell.mp3','audio/ring-crystal.mp3','focus-ui.js','focus-pickers.js','focus-views.js','focus-actions.js','focus-quarter.js','focus-pomodoro.js','focus-float.js','focus-calendar.js','focus-dnd.js','focus-sync.js','focus-manifest.json','focus-icon.svg','focus-icon-192.png','focus-icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VER).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('focus-v')&&x!==VER).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
 e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(VER).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('../index.html'))))});
self.addEventListener('notificationclick',e=>{e.notification.close();const act=e.action;
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l[0];
  if(c){if(act)c.postMessage({type:'pomo',act});return c.focus()}
  return clients.openWindow('../'+(act?'?pomo='+act:''))}))});
