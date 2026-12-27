/* Focus & Habit — service worker: chạy offline, tự cập nhật và xử lý thông báo */
const VERSION = "atomic-focus-v56";
const CORE = [
  "./",
  "index.html",
  "app.js",
  "manifest.webmanifest",
  "focus/widget.html",
  "focus/focus.css",
  "focus/focus-core.js",
  "focus/focus-sound.js",
  "focus/audio/amb-rain.mp3",
  "focus/audio/amb-wind.mp3",
  "focus/audio/amb-brown.mp3",
  "focus/audio/amb-pink.mp3",
  "focus/audio/amb-green.mp3",
  "focus/audio/amb-white.mp3",
  "focus/audio/amb-alpha.mp3",
  "focus/audio/amb-beta.mp3",
  "focus/audio/amb-gamma.mp3",
  "focus/audio/tick-wood-a.mp3",
  "focus/audio/tick-wood-b.mp3",
  "focus/audio/tick-quartz-a.mp3",
  "focus/audio/tick-quartz-b.mp3",
  "focus/audio/ui-wood-tap.mp3",
  "focus/audio/ui-pop.mp3",
  "focus/audio/ring-bell.mp3",
  "focus/audio/ring-crystal.mp3",
  "focus/focus-ui.js",
  "focus/focus-pickers.js",
  "focus/focus-views.js",
  "focus/focus-actions.js",
  "focus/focus-quarter.js",
  "focus/focus-pomodoro.js",
  "focus/focus-float.js",
  "focus/focus-calendar.js",
  "focus/focus-dnd.js",
  "focus/focus-sync.js",
  "focus/focus-icon.svg",
  "focus/focus-icon-192.png",
  "focus/focus-icon-512.png",
  "focus/focus-icon-maskable-512.png",
  "focus/focus-favicon-32.png",
  "focus/focus-apple-touch-icon.png",
  "habit/css/base.css",
  "habit/css/cards.css",
  "habit/css/modals.css",
  "habit/css/themes.css",
  "habit/css/stats.css",
  "habit/js/core.js",
  "habit/js/svg.js",
  "habit/js/logic.js",
  "habit/js/ui.js",
  "habit/js/sync.js",
  "habit/js/views.js",
  "habit/js/actions.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => Promise.all(CORE.map(url => cache.add(new Request(url, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.includes("/__/") || url.pathname.startsWith("/api/")) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const act = event.action;
  const view = event.notification.data?.view || "";
  const targetUrl = event.notification.data?.url || (act ? `./?pomo=${act}` : "./");
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      const c = list.find(x => "focus" in x) || list[0];
      if (c) {
        if (act) c.postMessage({ type: "pomo", act });
        else if (view) c.postMessage({ type: "openView", view });
        return c.focus();
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
