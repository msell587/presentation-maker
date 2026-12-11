// Keeps a copy of the app so it works without internet.
// Presentations, photos and videos are kept separately, in the browser's own storage.
const APP = "pm-app-v4";
const FILES = [
  "./", "css/style.css", "icon.svg", "icon-180.png", "icon-192.png", "icon-512.png", "manifest.webmanifest",
  "js/app.js", "js/ai.js", "js/deck.js", "js/dom.js", "js/offline.js", "js/pics.js", "js/present.js", "js/slides.js", "js/store.js", "js/templates.js",
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const app = await caches.open(APP);
    await app.addAll(FILES.map(url => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("pm-") && name !== APP) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

// On a weak connection, stop waiting and use the saved copy for a while.
let slowUntil = 0;

async function appFile(event) {
  const { request } = event;
  const cache = await caches.open(APP);
  const saved = await cache.match(request, { ignoreSearch: true })
    || (request.mode === "navigate" ? await cache.match("./") : undefined);

  const fresh = fetch(request.url, { cache: "no-cache" }).then(async response => {
    if (response.ok) await cache.put(request.mode === "navigate" ? "./" : request, response.clone());
    return response;
  });
  if (!saved) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  if (Date.now() < slowUntil) return saved;

  let timer;
  const late = new Promise(resolve => {
    timer = setTimeout(() => { slowUntil = Date.now() + 30000; resolve(saved); }, 2500);
  });
  try {
    const response = await Promise.race([fresh, late]);
    return response.ok ? response : saved;
  } catch {
    return saved;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", event => {
  const { request } = event;
  // Only this app's own files. Calls to Claude go straight to the internet.
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(appFile(event));
});
