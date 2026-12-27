// 画面づくりの小道具。data-a="名前" を持つ要素のタップを、on() で登録した処理へ渡す。
import { sfx } from '../audio/sound.js';
import { S } from '../core/store.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const acts = new Map();
export const on = (name, fn) => acts.set(name, fn);
let busy = null;
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
  const fn = acts.get(b.dataset.a); if (!fn) return;
  if (busy === b) return; // 同じボタンの連打で二重に走らせない
  busy = b; sfx(b.dataset.s ?? 'tap'); buzz(6);
  try { await fn(b, b.dataset, e); } finally { if (busy === b) busy = null; }
});
export const release = () => { busy = null; };
export function buzz(ms) { if (S.settings?.haptic) navigator.vibrate?.(ms); }
/** 内容を入れ替えつつ、スクロール位置と入力中の欄を保つ。 */
export function paint(root, html) {
  const y = root.scrollTop; const keep = $$('[data-keep]', root).map((n) => [n.dataset.keep, n.scrollLeft, n.scrollTop]);
  root.innerHTML = html; root.scrollTop = y;
  for (const [k, x, t] of keep) { const n = $(`[data-keep="${k}"]`, root); if (n) { n.scrollLeft = x; n.scrollTop = t; } }
}
/** 数字をなめらかに増やす。 */
export function countUp(node, from, to, ms = 700, f = (n) => Math.round(n).toLocaleString('ja-JP')) {
  const t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / ms); node.textContent = f(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1 && node.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
