/* Service worker, served from /sw.js (see next.config.ts for its headers).
   It is generated at build time so every deploy gets its own cache version,
   which means a new release can never be served stale chunks from an old one. */

export const dynamic = "force-static";

const VERSION = Date.now().toString(36);

const source = `
const V = "${VERSION}";
const STATIC = "lab-static-v1";          // content-hashed files: safe to keep across deploys
const PAGES = "lab-pages-" + V;          // HTML + RSC payloads: tied to this build
const SHELL = ["/system-design", "/protocols", "/system-design/request-journey", "/protocols/tcp", "/manifest-system-design.webmanifest", "/manifest-protocols.webmanifest", "/favicon.svg"];
const SCOPES = ["/system-design", "/protocols", "/learn", "/api-lab"];
const MAX_PAGES = 120;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGES).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith("lab-pages-") && k !== PAGES) await caches.delete(k);
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })()
  );
});

async function trim(name, max) {
  const c = await caches.open(name);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

// content-hashed assets never change: serve from cache, fill on first use
async function cacheFirst(req) {
  const c = await caches.open(STATIC);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}

// documents: answer instantly from cache, refresh in the background
async function staleWhileRevalidate(event) {
  const c = await caches.open(PAGES);
  const hit = await c.match(event.request, { ignoreVary: true });
  const refresh = (async () => {
    try {
      const res = (await event.preloadResponse) || (await fetch(event.request));
      if (res && res.ok) { await c.put(event.request, res.clone()); trim(PAGES, MAX_PAGES); }
      return res;
    } catch (e) { return undefined; }
  })();
  if (hit) { event.waitUntil(refresh); return hit; }
  const fresh = await refresh;
  return fresh || (await c.match(SCOPES.find((p) => new URL(event.request.url).pathname.startsWith(p)) || "/system-design")) || Response.error();
}

// Next's RSC payloads: prefer the network (they must match the HTML build), fall back to cache
async function networkFirst(req, ms) {
  const c = await caches.open(PAGES);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), ms)),
    ]);
    if (res.ok) c.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await c.match(req);
    if (hit) return hit;
    throw e;
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (!SCOPES.some((p) => url.pathname.startsWith(p))) return;

  if (req.mode === "navigate") {
    event.respondWith(staleWhileRevalidate(event));
  } else if (req.headers.get("RSC") || url.searchParams.has("_rsc")) {
    event.respondWith(networkFirst(req, 4000));
  }
});

// the page can ask us to warm every lesson so the whole lab works offline
self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== "warm") return;
  event.waitUntil(
    caches.open(PAGES).then((c) =>
      Promise.allSettled(
        event.data.urls.map(async (u) => {
          if (await c.match(u)) return;
          const res = await fetch(u, { headers: { Accept: "text/html" } });
          if (res.ok) await c.put(u, res);
        })
      )
    )
  );
});
`;

export function GET() {
  return new Response(source, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}
