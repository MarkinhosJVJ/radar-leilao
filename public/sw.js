// Recebe os avisos do Radar, mesmo com o app fechado. Não guarda páginas nem dados.
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {}
  e.waitUntil(
    self.registration.showNotification(d.titulo || "Radar 2ª Praça", {
      body: d.texto || "",
      icon: "/icone-192.png",
      badge: "/icone-192.png",
      lang: "pt-BR",
      data: { url: d.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const alvo = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin);
  // Só abre páginas do próprio Radar.
  const url = alvo.origin === self.location.origin ? alvo.href : self.location.origin;
  e.waitUntil(
    (async () => {
      const abertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of abertas) {
        try {
          await c.focus();
          await c.navigate(url);
          return;
        } catch {}
      }
      await self.clients.openWindow(url);
    })(),
  );
});
