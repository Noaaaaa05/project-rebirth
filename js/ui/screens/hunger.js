// 「お腹が空いた」。焚き火のそばで、我慢ではなく「何を食べるか」を一緒に決める画面。
import { $, $$, on } from '../dom.js';
import { app, register, go } from '../app.js';
import { S, today } from '../../core/store.js';
import { icon } from '../icons.js';
import { esc } from '../../core/util.js';
import { ago, hmLate } from '../../core/time.js';
import { lastMeal, logValue, peekDay, saveMeal, guessKind, setStock, nightGapHours } from '../../game/life.js';
import { NIGHT_FOODS, NIGHT_DRINKS, MEAL_KINDS } from '../../data/foods.js';
import { scale10, bindTen } from '../controls.js';
import { mealSheet } from '../sheets/meal.js';
import { prepSheet } from '../sheets/habit.js';
import { say, warn } from '../show.js';
import { sfx } from '../../audio/sound.js';
let h = null, food = new Set(), drink = new Set();
const word = (v) => (v == null ? '今の空腹度を選ぶと、合いそうな順に並べ替えます。' : v <= 3 ? '少し口さみしいくらい。温かい飲み物や、軽いものから試してみるのもよさそうです。' : v <= 6 ? 'ほどよく空いています。たんぱく質のあるものや、温かい汁ものが落ち着きます。' : 'しっかり空いています。我慢せず、満たされるものを選びましょう。');
const rank = (f) => { const want = h == null ? 2 : h <= 3 ? 1 : h <= 6 ? 2 : 3; return Math.abs(f.fill - want) - (f.tag === 'p' ? 0.3 : 0); };
const card = (f, kind) => `<button class="fcard ${(kind === 'd' ? drink : food).has(f.name) ? 'on' : ''}" data-${kind}="${esc(f.name)}" aria-pressed="${(kind === 'd' ? drink : food).has(f.name)}"><b>${esc(f.name)}</b><small>${esc(f.feel ?? '')}</small>${icon('check', 'ok')}</button>`;
function view() {
  const lm = lastMeal(); const st = S.pantry.stock; const plan = S.pantry.plan?.day === today() ? S.pantry.plan.items : []; const by = (w) => NIGHT_FOODS.filter((f) => f.where === w || f.where === 'both').sort((a, b) => rank(a) - rank(b)); const n = food.size + drink.size; const gap = nightGapHours();
  return `<header class="fh"><button class="ib" data-a="hungerBack" aria-label="ホームへ戻る">${icon('left')}</button><h1>お腹が空いた</h1></header>
    <div class="since">${lm ? `<p>最後の食事から</p><b><span>${ago(Date.now() - lm.at).text}</span></b><small>${MEAL_KINDS[lm.kind].name} ${hmLate(lm.at, S.settings.boundary)}</small>` : '<p>食事を記録すると、ここに経過時間が出ます</p>'}</div>
    <div class="camp scroll">
      <p class="lead">空腹は体からの合図です。食べて大丈夫。</p>
      <h2>今の空腹度</h2>${scale10({ name: '空腹度', value: h, low: '少し', high: 'とても' })}<p class="hint">${word(h)}</p>
      ${plan.length ? `<h2>今夜のために決めておいたもの</h2><div class="fcards">${plan.map((x) => card({ name: x, feel: '選ぶと準備の報酬が加わります' }, 'f')).join('')}</div>` : ''}
      <h2>家にあるもの<button class="txt" data-a="stock">編集</button></h2>${st.length ? `<div class="fcards">${st.filter((s) => !plan.includes(s.name)).map((s) => card({ name: s.name, feel: `残り${s.n}` }, 'f')).join('') || '<p class="hint">上の候補に入っています。</p>'}</div>` : '<p class="hint">家にある食品を登録しておくと、ここからすぐ選べます。</p>'}
      <h2>軽食の候補</h2><div class="fcards">${by('home').slice(0, 6).map((f) => card(f, 'f')).join('')}</div>
      <h2>温かい飲み物</h2><div class="fcards">${NIGHT_DRINKS.map((f) => card(f, 'd')).join('')}</div>
      <h2>コンビニで選ぶなら</h2><div class="fcards">${by('conv').slice(0, 8).map((f) => card(f, 'f')).join('')}</div>
      ${gap >= 5 ? `<div class="note">${icon('moon')}<p>夕食から寝るまで約${gap}時間あります。途中で軽く食べる前提で用意しておくと、夜が楽になります。</p><button class="btn small" data-a="prep">先に決めておく</button></div>` : ''}
      <button class="btn ghost wide" data-a="hungerOther">ほかのものを食べる・食べた</button>
    </div>
    <footer class="eat ${n || h != null ? 'on' : ''}"><p>${n ? [...food, ...drink].map(esc).join('、') : h != null ? `空腹度 ${h}` : ''}</p>${n ? '<button class="btn emberb" data-a="eat">これを食べて記録する</button>' : '<button class="btn emberb" data-a="hungerOnly">空腹度だけ記録する</button>'}</footer>`;
}
const draw = (root) => { const s = $('.camp', root); const y = s?.scrollTop ?? 0; root.innerHTML = view(); $('.camp', root).scrollTop = y; bindTen(root, '空腹度', (v) => { h = v; draw(root); }); };
register('hunger', {
  bgm: 'camp', view: 'home', html: view, stage: () => { app.stage.hold(false); return app.stage.name === 'camp' ? null : app.stage.go('camp'); },
  mount(root) { h = null; food = new Set(); drink = new Set(); draw(root); root.addEventListener('click', (e) => { const f = e.target.closest('[data-f]'), d = e.target.closest('[data-d]'); if (!f && !d) return; const s = f ? food : drink; const k = f ? f.dataset.f : d.dataset.d; s.has(k) ? s.delete(k) : s.add(k); sfx('tick'); draw(root); }); }, refresh: draw,
});
const log = () => (h == null ? null : logValue('hunger', { hungers: [...(peekDay().vals.hungers ?? []), { at: Date.now(), v: h }] }));
on('hungerBack', () => go('home')); on('hungerOnly', () => { const r = log(); if (!r) { sfx('record'); say('空腹度を記録した', 'flame'); } });
on('eat', () => {
  if (!food.size && !drink.size) { warn('食べるものか飲み物を選んでください'); return; } log(); const k = guessKind(); const kind = k === 'night' || k === 'dinner' ? 'night' : 'snack';
  saveMeal({ day: today(), at: Date.now(), kind, items: [...food], drinks: [...drink], hunger: h }); for (const x of food) { const s = S.pantry.stock.find((q) => q.name === x); if (s) setStock(x, s.n - 1); } go('home');
});
on('hungerOther', () => { log(); const k = guessKind(); mealSheet({ kind: k === 'night' || k === 'dinner' ? 'night' : 'snack', items: [...food], drinks: [...drink] }); });
export { $$, prepSheet };
