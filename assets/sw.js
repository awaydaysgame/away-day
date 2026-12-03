// Away Day service worker: lets phones install the game as an app.
// It deliberately caches nothing, so every visit gets the latest questions and fixes straight from the site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:18px system-ui;background:#121a26;color:#fff;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><p>Away Day needs an internet connection.<br>Check your signal and try again.</p>',
    {headers: {'Content-Type': 'text/html'}})));
});
