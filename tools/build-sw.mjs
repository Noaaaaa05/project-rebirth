// sw.js を作り直す。公開前に npm run build:sw を実行すると、変わったファイルだけが利用者の端末へ届く。
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const walk = async (d) => (await Promise.all((await readdir(join(ROOT, d), { withFileTypes: true })).map((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])))).flat();
const files = ['index.html', 'manifest.webmanifest', ...(await Promise.all(['css', 'js', 'assets'].map(walk))).flat()].filter((f) => /\.(html|css|js|webp|png|woff2|webmanifest)$/.test(f)).map((f) => relative('.', f).replaceAll('\\', '/')).sort();
const list = {}; for (const f of files) list[f] = createHash('sha256').update(await readFile(join(ROOT, f))).digest('hex').slice(0, 10);
const ver = createHash('sha256').update(JSON.stringify(list)).digest('hex').slice(0, 10); const appV = (await readFile(join(ROOT, 'js/version.js'), 'utf8')).match(/VERSION = '(.+?)'/)[1];
const tpl = await readFile(join(ROOT, 'tools/sw.template.js'), 'utf8');
await writeFile(join(ROOT, 'sw.js'), tpl.replace('__VERSION__', `${appV}-${ver}`).replace('__FILES__', JSON.stringify(list, null, 1)));
console.log(`sw.js を更新しました: 版 ${appV}-${ver}、${files.length} ファイル`);
