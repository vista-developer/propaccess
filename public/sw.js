self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Never store portal pages, documents or API responses for offline use.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/(api|_next)(\/|$)/.test(url.pathname)) return;

  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Offline | PropAccess</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 1rem system-ui; }
    main { padding: 1.5rem; text-align: center; }
    strong { color: #7008e7; }
    a { display: inline-block; background: #7008e7; color: white; padding: .8rem 1.5rem; text-decoration: none; }
  </style>
</head>
<body>
  <main>
    <strong>PropAccess</strong>
    <h1>You’re offline</h1>
    <p>Reconnect to the internet to access your portal.</p>
    <a href="">Try again</a>
  </main>
</body>
</html>`, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  })));
});
