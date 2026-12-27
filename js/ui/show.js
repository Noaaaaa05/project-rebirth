// 知らせと演出。toast は操作を止めない小さな通知、cinema は画面を使った大きな演出。
import { $, el, countUp, buzz } from './dom.js';
import { app, restage, homeArg } from './app.js';
import { icon } from './icons.js';
import { rewards, tile, itemImg, itemName, itemLines } from './parts.js';
import { sheetOpen } from './sheet.js';
import { sfx, bgm } from '../audio/sound.js';
import { S, bus } from '../core/store.js';
import { fmt, wait, esc } from '../core/util.js';
import { merge } from '../game/rewards.js';
import { calcStats, needExp, rankOf } from '../game/stats.js';
import { HABITS } from '../data/habits.js';
import { TITLES } from '../data/titles.js';
import { STATS, RARITY, RARITY_KEYS, ITEMS } from '../data/items.js';
import { STORY, FORMS } from '../data/world.js';
import { chestState } from '../game/life.js';

let later = []; // 戦闘中に届いた知らせ。敵や体力を隠さないよう、終わってから出す
export function toast(html, { cls = '', ms = 2600, ic = '', now = false } = {}) {
  if (hold && !now && cls !== 'warn') { later.push([html, { cls, ms, ic }]); return null; }
  const n = el(`<div class="toast ${cls}">${ic ? icon(ic) : ''}<div>${html}</div></div>`); const box = $('#fx'); box.append(n);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 300); }, ms); return n;
}
export const say = (t, ic = 'check', now = false) => toast(`<b>${t}</b>`, { ic, now });
export const warn = (t) => { sfx('error'); toast(`<b>${t}</b>`, { ic: 'info', cls: 'warn', ms: 3600 }); };

// ------------------------------------------------------------------ 大きな演出は順番に、1つずつ
const q = []; let running = false, hold = 0;
export const enqueue = (fn) => { q.push(fn); pump(); };
export const enqueueFirst = (fn) => { q.unshift(fn); pump(); };
export const pause = () => { hold++; $('#fx').replaceChildren(); }; export const resume = () => { hold = Math.max(0, hold - 1); if (hold) return; pump(); const l = later.slice(-6); later = []; l.forEach((a, i) => setTimeout(() => toast(...a), i * 700)); };
export const idle = () => !running && !q.length;
async function pump() {
  if (running || hold) return; running = true; await wait(20); // 同じ操作で起きた演出が出そろってから、先頭のものを始める
  try { while (q.length && !hold) { while (sheetOpen()) await wait(120); await q.shift()(); } } catch (e) { console.error(e); } finally { running = false; }
}
/** 画面を覆う演出の入れ物。node を返し、タップで進む。 */
function veil(html, cls = '') { const n = el(`<div class="veil ${cls}" role="dialog" aria-modal="true">${html}</div>`); $('#ui').inert = true; $('#layers').append(n); void n.offsetWidth; n.classList.add('in'); return n; }
async function lift(n) { n.classList.remove('in'); n.classList.add('gone'); if (!sheetOpen()) $('#ui').inert = false; await wait(240); n.remove(); }
const tapped = (n) => new Promise((ok) => { const f = (e) => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; n.removeEventListener('click', f); removeEventListener('keydown', f); ok(); }; n.addEventListener('click', f); addEventListener('keydown', f); });

/** 演出の間だけ主人公の場面を前に出し、終わったら元の画面へ戻す。 */
async function onAltar(play, form = S.game.form) {
  const st = app.stage; $('#app').classList.add('cinema'); st.hold(false); if (st.name !== 'home') await st.go('home', { ...homeArg('altar'), form }); else if (st.scene.form !== form) { await st.gl.load(`hero/front${form}`).p; st.scene.form = form; }
  try { await play(st.scene, st); } finally {
    st.skipping = false; const back = app.screen?.view ?? 'home'; const p = st.scene.settleDown?.(back); $('#app').classList.remove('cinema'); await p; bgm(app.screen?.bgm ?? 'home'); await restage();
  }
}
export async function showLevelUp({ from, to }) {
  if (S.settings.skipFx) { sfx('level'); toast(`<b>レベル ${to} になった　+${to-from} SP</b><span>戦闘力 ${fmt(calcStats().power)}</span>`, { cls: 'gold', ic: 'power' }); return; }
  await onAltar(async (sc, st) => {
    const a = calcStats({ ...S.game, lv: from }), b = calcStats({ ...S.game, lv: to }); sfx('level'); buzz([20, 60, 40]);
    const fx = sc.levelUp(); const n = veil(`<div class="lvup"><h2>レベルアップ</h2><p>+${to-from} SP</p><p class="lvn"><span class="num">${from}</span>${icon('right')}<b class="num">${to}</b></p><p class="pw">戦闘力 <b class="num">${fmt(a.power)}</b></p><ul>${['hp', 'atk', 'def', 'agi', 'spi', 'luk'].map((k) => `<li><span>${STATS[k].name}</span><b class="num">${fmt(b[k])}</b><em class="num">+${fmt(b[k] - a[k])}</em></li>`).join('')}</ul>${rankOf(from) !== rankOf(to) ? `<p class="rk">ランク ${rankOf(to)} に昇格</p>` : ''}<p class="tap">タップで進む</p></div>`, 'cine');
    setTimeout(() => countUp($('.pw b', n), a.power, b.power, 900), 700);
    const quick = () => { if (performance.now() - t0 < 900) { st.skipping = true; sc.finishTweens(); } }; const t0 = performance.now(); n.addEventListener('click', quick, { once: true });
    await fx; await Promise.race([tapped(n), wait(12e3)]); await lift(n);
  });
}
export async function showEvolve({ to }) {
  const d = STORY['form' + to] ?? { title: FORMS[to].name, text: '' };
  if (S.settings.skipFx) { toast(`<b>${d.title} に姿が変わった</b>`, { cls: 'gold', ic: 'star', ms: 4000 }); app.stage.scene?.set?.({ form: to }); return; }
  await onAltar(async (sc, st) => {
    const n = veil('<button class="skip">演出を飛ばす</button>', 'cine evo'); $('.skip', n).onclick = (e) => { e.stopPropagation(); st.skipping = true; sc.finishTweens(); };
    sfx('evolve'); setTimeout(() => { if (!st.skipping) sfx('awaken'); }, 2550); await sc.evolve(to); buzz([40, 80, 120]); st.skipping = false; $('.skip', n)?.remove();
    n.append(el(`<div class="evt"><p>覚醒</p><h2>${d.title}</h2><p class="tx">${d.text}</p><p class="tap">タップで進む</p></div>`)); await tapped(n); await lift(n);
  }, to - 1);
}
/** 報酬の開封。chest を渡すと宝箱が開くところから見せる。 */
export async function showReward({ title, text = '', reward, chest = null, ok = '受け取る', tier = '' }) {
  const items = reward?.items ?? []; const best = items.reduce((m, i) => Math.max(m, RARITY_KEYS.indexOf(i.rar)), 0); const color = best >= 0 && items.length ? RARITY[RARITY_KEYS[best]].color : '#d9b36a'; const skip = S.settings.skipFx;
  const n = veil(`<div class="rwd ${chest ? 'has-chest' : ''} ${skip ? 'now' : ''}" style="--r:${color}"><div class="rays" aria-hidden="true"></div>${chest ? `<div class="cbox t-${tier}"><img class="c0" src="assets/ui/chest0.webp" alt=""><img class="c1" src="assets/ui/chest1.webp" alt=""></div>` : ''}<div class="rin"><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}${rewards(reward, true)}${items.length ? `<div class="got">${items.map((i) => `<div class="gi" style="--r:${RARITY[i.rar].color}"><img src="${itemImg(i.base)}" alt=""><b>${itemName(i)}</b><em>${i.rar}</em>${itemLines(i)}</div>`).join('')}</div>` : ''}<button class="btn gold wide">${ok}</button></div></div>`, 'dim');
  const box = $('.rwd', n);
  if (chest && !skip) { sfx('fire'); await Promise.race([wait(950), tapped(n)]); sfx(best >= 3 ? 'rare' : 'chest'); buzz([15, 30, 30]); } else sfx(best >= 3 ? 'rare' : items.length ? 'chest' : 'coin');
  box.classList.add('open'); $('.btn', n).focus({ preventScroll: true }); await new Promise((r) => { $('.btn', n).onclick = (e) => { e.stopPropagation(); sfx('coin'); r(); }; }); await lift(n);
}
// ------------------------------------------------------------------ 出来事 → 知らせ
let habits = []; let chestWas = '';
bus.on('habit', (h) => { if (!habits.length) setTimeout(() => { const l = habits; habits = []; const r = merge(l.map((x) => x.reward)); sfx('record'); buzz(12); toast(`<b>${l.map((x) => HABITS[x.key].done).join('<br>')}</b>${rewards(r)}`, { ic: HABITS[l[0].key].icon, cls: 'gold', ms: 2800 + l.length * 300 }); const c = chestState(); if (c === 'ready' && chestWas !== S.game.active + c) { chestWas = S.game.active + c; toast('<b>今日の宝箱が開けられます</b>', { ic: 'chest', cls: 'gold', ms: 3200 }); } }, 60); habits.push(h); });
bus.on('star', ({ n }) => setTimeout(() => { sfx('star'); toast(`<b>星がひとつ灯った</b><span>記録した日が累計${n}日になりました</span>`, { ic: 'star', ms: 3400 }); }, 700));
bus.on('titles', (l) => l.forEach((k) => toast(`<b>称号「${TITLES[k].name}」を得た</b><span>${TITLES[k].how}</span>`, { ic: 'flag', cls: 'gold', ms: 4200 })));
bus.on('depth', (d) => enqueue(async () => { toast(`<b>灰哭の森 深度${d} が開いた</b><span>より強い魔物と、上質な装備が待っています</span>`, { ic: 'adventure', ms: 5000 }); }));
let lvq = null; bus.on('levelup', ({ from, to }) => { if (lvq) { lvq.to = Math.max(lvq.to, to); lvq.from = Math.min(lvq.from, from); return; } lvq = { from, to }; enqueue(async () => { const v = lvq; lvq = null; await showLevelUp(v); }); });
bus.on('evolve', (v) => enqueue(() => showEvolve(v)));
export { needExp, tile, esc, ITEMS };
