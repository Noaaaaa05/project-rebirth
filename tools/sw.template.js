// オフライン用。tools/build-sw.mjs が作るので、直接は書き換えない(元は tools/sw.template.js)。
// ゲームのファイルだけを端末に置く。セーブデータ(IndexedDB)には一切触れない。
const VERSION = '__VERSION__';
const FILES = __FILES__;
const PREFIX = 'project-rebirth:'; const CACHE = PREFIX + VERSION; const key = (f) => new URL(f, self.registration.scope).href;

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE); const old = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE); const prev = {};
  for (const k of old) { const c = await caches.open(k); const m = await c.match(key('__files.json')); if (m) Object.assign(prev, Object.fromEntries(Object.entries(await m.json()).map(([f, h]) => [f + '#' + h, c]))); }
  const todo = Object.entries(FILES); // 変わっていないファイルは前の版から写し、通信を減らす
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let x; (x = todo.pop());) { const [f, h] = x; const hit = prev[f + '#' + h] && await prev[f + '#' + h].match(key(f)); if (hit) { await cache.put(key(f), hit); continue; } const r = await fetch(key(f), { cache: 'no-cache' }); if (!r.ok) throw new Error(`${f}: ${r.status}`);
      const buf = await r.clone().arrayBuffer(); const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 10); if (sum !== h) throw new Error(`${f}: 公開の途中で版が混ざっている`); // 次に開いたときにやり直す
      await cache.put(key(f), r); }
  }));
  await cache.put(key('__files.json'), new Response(JSON.stringify(FILES))); if (!old.length) await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return; u.search = ''; u.hash = '';
  const k = e.request.mode === 'navigate' ? key('index.html') : u.href;
  e.respondWith((async () => (await (await caches.open(CACHE)).match(k)) ?? fetch(e.request))());
});
