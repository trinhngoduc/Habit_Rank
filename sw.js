/* Atomic Rank — service worker: chạy offline, tự cập nhật khi có bản mới */
const VERSION = "atomic-rank-v13";
const CORE = [
  "./",
  "index.html",
  "app.js",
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
  "habit/js/actions.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png"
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
  // Chỉ xử lý file cùng nguồn; Firebase / Google / API đi thẳng mạng
  if (url.origin !== location.origin || url.pathname.includes("/__/") || url.pathname.startsWith("/api/")) return;

  // Ưu tiên mạng (để luôn có bản mới), mất mạng thì dùng bản đã lưu
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});

// Bấm vào thông báo nhắc giờ: mở lại app
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      for (const c of list) if ("focus" in c) return c.focus();
      return self.clients.openWindow("./index.html");
    })
  );
});
