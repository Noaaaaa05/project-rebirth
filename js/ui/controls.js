// 入力部品: 体重の目盛り、10段階、選択チップ
import { el, $, $$, buzz } from './dom.js';
import { sfx } from '../audio/sound.js';
import { clamp } from '../core/util.js';

/** 指で滑らせる目盛り。数字をタップすれば直接入力もできる。 */
export function ruler({ value, min, max, step = 0.1, unit, label }) {
  const T = 11; const n = Math.round((max - min) / step); const dig = step < 1 ? 1 : 0; const major = step < 1 ? 1 : 10;
  const node = el(`<div class="ruler"><div class="ruler-v"><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="${label}（${unit}）"><span>${unit}</span></div>
    <div class="ruler-s" tabindex="0" role="slider" aria-label="${label}" aria-valuemin="${min}" aria-valuemax="${max}"><div class="ruler-t" style="width:${n * T}px"></div></div><i class="ruler-n" aria-hidden="true"></i></div>`);
  const inp = $('input', node), sc = $('.ruler-s', node), tr = $('.ruler-t', node); let v = value, typing = false, lastTick = 0;
  for (let k = Math.ceil(min / major) * major; k <= max; k += major) tr.append(el(`<b style="left:${((k - min) / step) * T}px">${k}</b>`));
  const show = () => { if (!typing) inp.value = v.toFixed(dig); sc.setAttribute('aria-valuenow', v.toFixed(dig)); };
  const seek = (smooth) => sc.scrollTo({ left: ((v - min) / step) * T, behavior: smooth ? 'smooth' : 'instant' });
  let ready = false;
  sc.addEventListener('scroll', () => { if (typing || !ready) return; const nv = clamp(Math.round(min / step + sc.scrollLeft / T) * step, min, max); if (Math.abs(nv - v) > step / 2) { v = Math.round(nv * 10) / 10; show(); const t = performance.now(); if (t - lastTick > 45) { sfx('tick'); buzz(3); lastTick = t; } } }, { passive: true });
  sc.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); v = clamp(Math.round((v + d * step) * 10) / 10, min, max); show(); seek(); } });
  inp.addEventListener('focus', () => { typing = true; inp.select(); });
  inp.addEventListener('input', () => { const x = parseFloat(inp.value.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))); if (x >= min && x <= max) v = Math.round(x * 10) / 10; });
  inp.addEventListener('blur', () => { typing = false; show(); seek(); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
  const init = () => { seek(); show(); setTimeout(() => { ready = true; }, 80); };
  return { node, init, get value() { return v; } };
}
/** 1〜10 の目盛り。色ではなく高さで強さを示す。 */
export function scale10({ name, value, low, high }) {
  return `<fieldset class="ten" data-name="${name}"><div class="ten-b" role="radiogroup" aria-label="${name}">${Array.from({ length: 10 }, (_, i) => `<button type="button" role="radio" aria-checked="${value === i + 1}" class="${value && i < value ? 'on' : ''}" data-n="${i + 1}" style="--h:${30 + i * 7.5}%"><i></i><span>${i + 1}</span></button>`).join('')}</div><div class="ten-l"><span>${low}</span><span>${high}</span></div></fieldset>`;
}
export function bindTen(root, name, cb) {
  const f = $(`.ten[data-name="${name}"]`, root); if (!f) return;
  f.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const v = +b.dataset.n; $$('button', f).forEach((x, i) => { x.classList.toggle('on', i < v); x.setAttribute('aria-checked', String(i + 1 === v)); }); sfx('tick'); buzz(4); cb(v); });
}
/** 選択チップ。items: [[値, 表示]] */
export const chips = (name, items, val, multi = false) => `<div class="chips" data-chips="${name}" ${multi ? 'data-multi' : 'role="radiogroup"'}>${items.map(([v, t]) => { const s = multi ? val.includes(v) : val === v; return `<button type="button" class="chip ${s ? 'on' : ''}" data-v="${v}" aria-pressed="${s}">${t}</button>`; }).join('')}</div>`;
export function bindChips(root, name, cb) {
  const c = $(`[data-chips="${name}"]`, root); if (!c) return; const multi = 'multi' in c.dataset;
  c.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b || !c.contains(b)) return; sfx('tick'); if (multi) b.classList.toggle('on'); else $$('.chip', c).forEach((x) => x.classList.toggle('on', x === b)); $$('.chip', c).forEach((x) => x.setAttribute('aria-pressed', String(x.classList.contains('on')))); cb(multi ? $$('.chip.on', c).map((x) => x.dataset.v) : b.dataset.v, b); });
}
export const numField = (name, label, unit, v, ph = '任意') => `<label class="field num"><span>${label}</span><span class="in"><input name="${name}" type="text" inputmode="decimal" autocomplete="off" placeholder="${ph}" value="${v ?? ''}"><em>${unit}</em></span></label>`;
export const readNum = (root, name, lo, hi) => { const i = $(`[name="${name}"]`, root); const x = parseFloat((i?.value ?? '').replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))); return Number.isFinite(x) && x >= lo && x <= hi ? Math.round(x * 10) / 10 : null; };
