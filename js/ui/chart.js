// 体重の推移グラフ。主役は7日平均の線。日々の値は小さな点に抑え、短期の上下に目が行かないようにする。
import { el } from './dom.js';
import { avg } from '../game/life.js';
import { addDays, diffDays, fmtDay } from '../core/time.js';
import { kg } from '../core/util.js';
const C = { a7: '#4a9ff0', a30: '#c9883f' };
/** list: 日付順の体重 / from〜to: 表示範囲 / goal: 目標体重 */
export function weightChart(box, { list, from, to, goal }) {
  const W = box.clientWidth || 380, H = 236, L = 40, R = 14, T = 14, B = 26; const days = Math.max(1, diffDays(from, to)); const vis = list.filter((w) => w.day >= from && w.day <= to); if (!vis.length) return;
  const pts = vis.map((w) => ({ ...w, x: diffDays(from, w.day), a7: avg(list, w.day, 7), a30: avg(list, w.day, 30) }));
  const all = pts.flatMap((p) => [p.kg, p.a7, p.a30]); let lo = Math.min(...all), hi = Math.max(...all); const near = goal && goal > lo - Math.max(4, hi - lo) && goal < hi + Math.max(4, hi - lo); if (near) { lo = Math.min(lo, goal); hi = Math.max(hi, goal); }
  const span = Math.max(4, (hi - lo) * 1.25); const mid = (hi + lo) / 2; const step = [0.5, 1, 2, 5, 10, 20, 50].find((s) => span / s <= 5) ?? 50; lo = Math.floor((mid - span / 2) / step) * step; hi = Math.ceil((mid + span / 2) / step) * step;
  const X = (d) => L + (d / days) * (W - L - R), Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B); const f = (n) => n.toFixed(1);
  const line = (k) => { let d = '', pv = null; for (const p of pts) { d += `${pv && p.x - pv.x <= 21 ? 'L' : 'M'}${f(X(p.x))} ${f(Y(p[k]))}`; pv = p; } return d; };
  const ticks = []; for (let v = lo; v <= hi + 1e-6; v += step) ticks.push(v); const nx = Math.min(4, days); const xt = Array.from({ length: nx + 1 }, (_, i) => Math.round((days * i) / nx)); const r = pts.length > 200 ? 1.4 : pts.length > 60 ? 2 : 2.8;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="体重の推移。${fmtDay(vis[0].day)}から${fmtDay(vis.at(-1).day)}まで。最新の7日平均は${kg(pts.at(-1).a7)}キログラム"><g class="gr">${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text x="${L - 7}" y="${f(Y(v) + 4)}" text-anchor="end">${step < 1 ? v.toFixed(1) : v}</text>`).join('')}${xt.map((d, i) => `<text x="${f(X(d))}" y="${H - 7}" text-anchor="${i === 0 ? 'start' : i === nx ? 'end' : 'middle'}">${fmtDay(addDays(from, d), 'short')}</text>`).join('')}</g>
    ${near ? `<line class="goal" x1="${L}" x2="${W - R}" y1="${f(Y(goal))}" y2="${f(Y(goal))}"/><text class="gt" x="${W - R}" y="${f(Y(goal) - 6)}" text-anchor="end">目標 ${kg(goal)}</text>` : ''}
    <g class="dots">${pts.map((p) => `<circle cx="${f(X(p.x))}" cy="${f(Y(p.kg))}" r="${r}"/>`).join('')}</g>${pts.length > 1 ? `<path d="${line('a30')}" fill="none" stroke="${C.a30}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="${line('a7')}" fill="none" stroke="${C.a7}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
    <g class="cur" hidden><line y1="${T}" y2="${H - B}"/><circle r="5" class="k0"/><circle r="5" fill="${C.a30}"/><circle r="5" fill="${C.a7}"/></g></svg><div class="tip" hidden></div>`;
  const cur = box.querySelector('.cur'), tip = box.querySelector('.tip'), svg = box.querySelector('svg');
  const at = (cx) => { const q = cx - svg.getBoundingClientRect().left; let b = pts[0]; for (const p of pts) if (Math.abs(X(p.x) - q) < Math.abs(X(b.x) - q)) b = p; const x = X(b.x); cur.removeAttribute('hidden'); const [ln, c0, c1, c2] = cur.children; ln.setAttribute('x1', x); ln.setAttribute('x2', x); [[c0, b.kg], [c1, b.a30], [c2, b.a7]].forEach(([c, v]) => { c.setAttribute('cx', x); c.setAttribute('cy', Y(v)); });
    tip.hidden = false; tip.innerHTML = `<b>${fmtDay(b.day, 'mdw')}</b><span><i class="k0"></i>この日 <b class="num">${kg(b.kg)}</b>kg</span><span><i style="background:${C.a7}"></i>7日平均 <b class="num">${kg(b.a7)}</b>kg</span><span><i style="background:${C.a30}"></i>30日平均 <b class="num">${kg(b.a30)}</b>kg</span>`; const w = tip.offsetWidth; tip.style.left = `${Math.min(W - w - 4, Math.max(4, x > W / 2 ? x - w - 12 : x + 12))}px`; };
  const off = () => { cur.setAttribute('hidden', ''); tip.hidden = true; }; svg.addEventListener('pointerdown', (e) => at(e.clientX)); svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) at(e.clientX); }); svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
}
export const legend = () => el(`<ul class="legend"><li><i style="background:${C.a7}"></i>7日平均</li><li><i style="background:${C.a30}"></i>30日平均</li><li><i class="dot"></i>毎日の記録</li><li class="hint2">グラフに触れると数値が出ます</li></ul>`);
