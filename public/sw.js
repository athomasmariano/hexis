// Service worker do Hexis: deixa o app abrir e funcionar sem internet.
const VERSION = "hexis-v5";
const CORE = ["/", "/fichas/", "/exercicios/", "/fichas/editar/", "/treino/", "/progresso/", "/ajustes/", "/exercicios/detalhe/", "/conquistas/", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  // páginas: tenta a rede primeiro (pega atualizações), cai pro cache offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("/"))),
    );
    return;
  }

  // arquivos estáticos (JS, CSS, ícones): cache primeiro
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

// ---------- Notificação de fim de descanso ----------
function readPending() {
  return new Promise((resolve) => {
    const req = indexedDB.open("hexis");
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      try {
        const db = req.result;
        const get = db.transaction("settings", "readonly").objectStore("settings").get("restPush");
        get.onsuccess = () => resolve(get.result ? get.result.value : null);
        get.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    };
  });
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {}
  event.waitUntil(
    (async () => {
      const pending = await readPending();
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visible = clients.some((c) => c.visibilityState === "visible");
      // descanso pulado/ajustado → id diferente; app aberto na tela → o próprio app já apita.
      // O iOS exige mostrar algo a cada push, então nesses casos vai um aviso discreto que some sozinho.
      const stale = !pending || pending.id !== data.id;
      if (stale || visible) {
        await self.registration.showNotification("Hexis", { body: "Descanso atualizado.", tag: "hexis-rest", silent: true });
        const list = await self.registration.getNotifications({ tag: "hexis-rest" });
        list.forEach((n) => n.close());
        return;
      }
      await self.registration.showNotification(data.title || "Descanso acabou", {
        body: data.body || "Bora pra próxima série.",
        tag: "hexis-rest",
        renotify: true,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        data: { url: data.url || "/treino/" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/treino/";
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of clients) {
        if ("focus" in c) {
          await c.focus();
          if ("navigate" in c) c.navigate(url).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
