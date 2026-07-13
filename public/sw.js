/* AJAY OS  Service Worker v11 */
const CACHE = "ajayos-v11";
const PRECACHE = ["/", "/app.js", "/style.css", "/manifest.json", "/icon.svg"];

//  INSTALL 
self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

//  ACTIVATE 
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

//  FETCH 
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (e.request.url.includes("/api/")) return; // never cache API calls
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});

//  PUSH NOTIFICATIONS 
self.addEventListener("push", e => {
  let data = { title: "AJAY OS", body: "Time to check in!", icon: "/icon.svg" };
  try {
    if (e.data) data = { ...data, ...e.data.json() };
  } catch {}

  e.waitUntil(
    self.registration.showNotification(data.title, {
      body:    data.body,
      icon:    data.icon || "/icon.svg",
      badge:   "/icon.svg",
      tag:     "ajayos-notification",
      vibrate: [200, 100, 200],
      data:    { url: "/" }
    })
  );
});

//  NOTIFICATION CLICK 
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      const existing = list.find(c => c.url.includes(self.location.origin));
      if (existing) return existing.focus();
      return clients.openWindow(e.notification.data?.url || "/");
    })
  );
});