// 累計の星空。記録した日が1つ増えるごとに星が1つ灯り、節目ごとに星座がつながる。
import { rng } from '../core/util.js';
import { MILESTONES } from '../data/titles.js';
const cache = new Map();
/** i 番目(0始まり)の星の位置を 0..1 の画面座標で返す。並びは固定なので、昨日の星は明日も同じ場所にある。 */
export function starField(total = 365) {
  if (cache.has(total)) return cache.get(total);
  const r = rng('rebirth-sky'); const out = []; const groups = [];
  let prev = 0;
  const centers = [[0.24, 0.30], [0.74, 0.22], [0.47, 0.14], [0.20, 0.62], [0.80, 0.55], [0.50, 0.42], [0.30, 0.86], [0.72, 0.82], [0.5, 0.62], [0.5, 0.5]];
  MILESTONES.forEach((m, gi) => {
    const n = m.n - prev; const [cx, cy] = centers[gi]; const spread = gi < 2 ? 0.07 : gi < 6 ? 0.15 : gi === 6 ? 0.24 : gi === 7 ? 0.3 : 0.5;
    let a = r.range(0, 6.28); let x = cx - spread * 0.6, y = cy;
    const g = { from: prev, to: m.n, name: m.name };
    for (let i = 0; i < n; i++) {
      if (gi < 8) { // 星座: 折れ線状に連ねる
        a += r.range(-1.1, 1.1); const st = (spread * 2.4) / Math.sqrt(n) * r.range(0.55, 1.1);
        let nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st * 0.6;
        if (Math.abs(nx - cx) > spread || nx < 0.05 || nx > 0.95) { a = Math.PI - a; nx = x + Math.cos(a) * st; }
        if (Math.abs(ny - cy) > spread * 0.62 || ny < 0.04 || ny > 0.97) { a = -a; ny = y + Math.sin(a) * st * 0.6; }
        x = nx; y = ny;
      } else { x = r.range(0.04, 0.96); y = r.range(0.03, 0.97); }
      out.push({ x: Math.min(0.96, Math.max(0.04, x)), y: Math.min(0.97, Math.max(0.03, y)), m: r.range(0.6, 1.15), p: r.range(0, 6.28), link: gi < 8 && i > 0, big: i === n - 1, c: r() < 0.16 ? [1, 0.86, 0.62] : r() < 0.25 ? [0.78, 0.72, 1] : [0.72, 0.88, 1] });
    }
    groups.push(g); prev = m.n;
  });
  const v = { stars: out, groups }; cache.set(total, v); return v;
}
