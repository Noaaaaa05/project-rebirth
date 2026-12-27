// 開発用の簡易サーバー。 node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
/** base を付けると GitHub Pages と同じサブパス配信を再現できる。 */
export function serve(port = 8080, base = '/', hook = (p, body) => body) {
  return new Promise((ok) => {
    const s = createServer(async (q, r) => {
      let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      if (!p.startsWith(base)) { r.writeHead(302, { location: base }).end(); return; }
      p = p.slice(base.length); if (p === '' || p.endsWith('/')) p += 'index.html';
      const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT) || f.includes('/.git')) { r.writeHead(403).end(); return; }
      try { await stat(f); r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(hook(p, await readFile(f))); } catch { r.writeHead(404).end('not found'); }
    }).listen(port, () => ok(s));
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const p = +(process.argv[2] ?? 8080); await serve(p); console.log(`http://localhost:${p}/ で開けます(Ctrl+C で終了)`); }
