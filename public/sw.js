/* 푸시 알림만 담당한다. 화면이나 데이터를 저장해 두지 않으므로 사이트 업데이트에 영향을 주지 않는다. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    /* 내용이 깨져도 알림은 띄운다 (띄우지 않으면 브라우저가 알림 권한을 거둘 수 있다) */
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "베스트클라이밍", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: data.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => "navigate" in w);
      if (open) {
        try {
          await open.focus();
          await open.navigate(url.href);
          return;
        } catch {
          /* 옮길 수 없는 창이면 새로 연다 */
        }
      }
      await self.clients.openWindow(url.href);
    })()
  );
});
