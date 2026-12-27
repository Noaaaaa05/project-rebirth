// 下から出る操作面。親指が届く位置に要素を集め、下へ払うと閉じる。
import { el, $ } from './dom.js';
import { icon } from './icons.js';
import { sfx } from '../audio/sound.js';
const stack = [];
export const sheetOpen = () => stack.length > 0;
export function sheet({ title = '', body = '', foot = '', cls = '', mount, dismiss = true }) {
  return new Promise((resolve) => {
    const last = document.activeElement;
    const n = el(`<div class="sheet-wrap ${cls}"><div class="scrim"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${title}"><div class="grab" aria-hidden="true"></div>
      <header class="sheet-h"><h2>${title}</h2>${dismiss ? `<button class="x" aria-label="閉じる">${icon('close')}</button>` : ''}</header><div class="sheet-b">${body}</div>${foot ? `<footer class="sheet-f">${foot}</footer>` : ''}</section></div>`);
    let done = false;
    const close = (v) => {
      if (done) return; done = true; stack.splice(stack.indexOf(close), 1); n.classList.remove('in'); n.append(el('<div class="shield"></div>')); // 二度押しの2回目が、下のボタンへ抜けないように受け止める
      setTimeout(() => n.remove(), 260); if (!stack.length) $('#ui').inert = false; last?.focus?.({ preventScroll: true }); resolve(v);
    };
    close.dismiss = dismiss; stack.push(close); $('#ui').inert = true; $('#layers').append(n); void n.offsetWidth; n.classList.add('in'); sfx('open'); const sh = el('<div class="shield"></div>'); n.append(sh); setTimeout(() => sh.remove(), 240);
    if (dismiss) { $('.scrim', n).onclick = () => close(); $('.x', n).onclick = () => { sfx('back'); close(); }; drag(n, close); }
    mount?.(n, close); $('.sheet', n).tabIndex = -1; $('.sheet', n).focus({ preventScroll: true });
  });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const c = stack.at(-1); if (c?.dismiss) c(); } });
function drag(n, close) {
  const s = $('.sheet', n); let y0 = null, dy = 0, t0 = 0;
  for (const h of [$('.grab', n), $('.sheet-h', n)]) {
    h.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; t0 = e.timeStamp; dy = 0; h.setPointerCapture(e.pointerId); s.style.transition = 'none'; });
    h.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); s.style.transform = `translateY(${dy}px)`; });
    const up = (e) => { if (y0 == null) return; const v = dy / Math.max(1, e.timeStamp - t0); y0 = null; s.style.transition = ''; s.style.transform = ''; if (dy > 110 || (v > 0.6 && dy > 30)) close(); };
    h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  }
}
/** はい/いいえの確認。主ボタンの言葉は、実際に起きることを書く。 */
export function ask({ title, text, ok, cancel = 'やめる', danger = false }) {
  return sheet({ title, cls: 'ask', body: `<p class="lead">${text}</p>`, foot: `<button class="btn ghost" data-v="0">${cancel}</button><button class="btn ${danger ? 'danger' : 'main'}" data-v="1">${ok}</button>`, mount: (n, close) => { n.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => { sfx('tap'); close(b.dataset.v === '1'); }; }); } }).then(Boolean);
}
