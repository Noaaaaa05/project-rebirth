// 画面の切り替えと、奥の3D場面(stage)との受け渡し
import { $, on, el } from './dom.js';
import { bus, S } from '../core/store.js';
import { calcStats } from '../game/stats.js';
import { bgm } from '../audio/sound.js';
import { icon } from './icons.js';
export const app = { stage: null, name: '', screen: null, arg: null, screens: {}, day: '' };
const NAV = [['home', 'ホーム'], ['adventure', '冒険'], ['grow', '育成'], ['records', '記録'], ['menu', 'メニュー']];
export const register = (name, s) => { app.screens[name] = s; };
export const homeArg = (view = 'home') => ({ form: S.game.form, active: S.game.active, elem: calcStats().elem, view });

/** 画面を切り替える。screen = { html(), mount?(root,arg), leave?(), stage?(), refresh?(), nav, bgm, cls } */
export async function go(name, arg) {
  const s = app.screens[name]; if (!s) return; const ui = $('#ui');
  app.screen?.leave?.(name); app.name = name; app.screen = s; app.arg = arg;
  const root = el(`<section class="screen ${s.cls ?? name}" data-screen="${name}"></section>`); const old = $('.screen', ui);
  s.root = root; root.innerHTML = s.html?.(arg) ?? '';
  const swap = () => { old?.remove(); ui.prepend(root); void root.offsetWidth; root.classList.add('in'); };
  $('#app').dataset.on = name; nav(!!s.nav, name); bgm(s.bgm ?? 'home');
  const staged = s.stage?.(arg); swap(); s.mount?.(root, arg, staged); await staged;
}
/** 今の画面が必要とする場面へ戻す(割り込み演出のあとに使う)。 */
export const restage = () => app.screen?.stage?.(app.arg, true);
export const refresh = () => { if (app.screen?.refresh) app.screen.refresh(app.screen.root); };
function nav(show, name) {
  let n = $('#nav'); if (!n) { n = el(`<nav id="nav" aria-label="画面の切り替え">${NAV.map(([k, t]) => `<button data-a="nav" data-to="${k}" data-s="tap"><span class="ni">${icon(k)}</span><span>${t}</span></button>`).join('')}</nav>`); $('#ui').append(n); }
  n.classList.toggle('off', !show); n.inert = !show; n.querySelectorAll('button').forEach((b) => (b.dataset.to === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}
on('nav', (b, d) => { if (app.name !== d.to) go(d.to); else $('.scroll', app.screen.root)?.scrollTo({ top: 0, behavior: 'smooth' }); });
let raf = 0; bus.on('change', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(refresh); }); // まとめて一度だけ描き直す
