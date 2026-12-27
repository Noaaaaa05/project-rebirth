// 食事の記録。よく食べるものを選ぶだけで終わる作り。栄養の数値は自動で埋めない。
import { $, $$, on } from '../dom.js';
import { sheet, ask } from '../sheet.js';
import { chips, bindChips, scale10, bindTen, numField, readNum } from '../controls.js';
import { S, today } from '../../core/store.js';
import { saveMeal, mealsOf, recentMeals, guessKind, favorites, saveFavorite, topFoods, deleteRow } from '../../game/life.js';
import { FOOD_GROUPS, DRINKS, MEAL_KINDS } from '../../data/foods.js';
import { esc, clone } from '../../core/util.js';
import { fmtDay, hm, hmLate, atOf } from '../../core/time.js';
import { say, warn } from '../show.js';
import { sfx } from '../../audio/sound.js';
import { icon } from '../icons.js';

const text = (m) => [...m.items, ...(m.drinks ?? [])].map(esc).join('、') || '（内容なし）';
export const mealText = text;
export function mealRow(m, act = 'mealEdit') { return `<button class="row meal" data-a="${act}" data-id="${m.id}"><span class="mk">${icon(MEAL_KINDS[m.kind].icon)}</span><span class="rt"><small>${MEAL_KINDS[m.kind].name} <span class="num">${hmLate(m.at, S.settings.boundary)}</span>${m.kcal ? ` <span class="num">${m.kcal}</span>kcal` : ''}${m.protein ? ` たんぱく質<span class="num">${m.protein}</span>g` : ''}</small><b>${text(m)}</b></span>${icon('right', 'go')}</button>`; }

export async function mealSheet({ id = null, day = today(), kind = null, from = null, items = null, drinks = null } = {}) {
  const cur = id ? S.meals.get(id) : null; const isToday = day === today();
  const m = cur ? clone(cur) : { kind: kind ?? (isToday ? guessKind() : 'breakfast'), items: items ?? clone(from?.items) ?? [], drinks: drinks ?? clone(from?.drinks) ?? [], kcal: from?.kcal ?? null, protein: from?.protein ?? null, hunger: null, full: null, memo: '' };
  if (cur) day = cur.day; const TIMES = { breakfast: '07:30', lunch: '12:30', dinner: S.profile.dinner, snack: '15:00', night: '00:30' };
  const time = cur ? hm(cur.at) : isToday ? hm(Date.now()) : TIMES[m.kind];
  let tab = 'recent';
  const sel = () => new Set([...m.items, ...m.drinks]);
  const pick = (name, drink) => `<button type="button" class="chip pick ${sel().has(name) ? 'on' : ''}" data-n="${esc(name)}" data-d="${drink ? 1 : ''}" aria-pressed="${sel().has(name)}">${esc(name)}</button>`;
  const shelf = () => {
    if (tab === 'recent') {
      const fav = favorites(); const rec = []; const seen = new Set(); for (const x of recentMeals(40)) { const k = text(x); if (x.id !== cur?.id && !seen.has(k) && k !== '（内容なし）') { seen.add(k); rec.push(x); } if (rec.length >= 6) break; }
      const top = topFoods(false, 12);
      if (!fav.length && !rec.length) return '<p class="hint">記録した食事がここに並び、次からは1回のタップで選べます。最初は隣の一覧から選んでください。</p>';
      return `${fav.length ? `<h3>お気に入り</h3><div class="sets">${fav.map((f) => `<span class="set"><button type="button" class="copy" data-set="${f.id}"><b>${esc(f.name)}</b><small>${text(f)}</small></button><button type="button" class="rmset" data-rm="${f.id}" aria-label="お気に入り「${esc(f.name)}」を外す">${icon('close')}</button></span>`).join('')}</div>` : ''}${rec.length ? `<h3>前の食事と同じ</h3><div class="sets">${rec.map((x) => `<span class="set"><button type="button" class="copy" data-copy="${x.id}"><b>${text(x)}</b><small>${fmtDay(x.day)}の${MEAL_KINDS[x.kind].name}</small></button></span>`).join('')}</div>` : ''}${top.length ? `<h3>よく食べるもの</h3><div class="chips">${top.map((f) => pick(f.name)).join('')}</div>` : ''}`;
    }
    if (tab === 'drink') { const own = topFoods(true, 30).filter((f) => f.custom); return `<div class="chips">${[...DRINKS.map(([n]) => pick(n, true)), ...own.map((f) => pick(f.name, true))].join('')}</div>`; }
    return `<div class="chips">${FOOD_GROUPS.find((g) => g.id === tab).items.map(([n]) => pick(n)).join('')}</div>`;
  };
  const picked = () => { const all = [...m.items.map((n) => [n, 0]), ...m.drinks.map((n) => [n, 1])]; return all.length ? all.map(([n, d]) => `<button type="button" class="tag" data-off="${esc(n)}" data-d="${d || ''}" aria-label="${esc(n)}を外す">${esc(n)}${icon('close')}</button>`).join('') : '<span class="hint">下から選ぶか、名前を入力してください</span>'; };
  if (cur || (!favorites().length && !recentMeals(1).length)) tab = cur ? 'recent' : 'staple';
  await sheet({
    title: cur ? '食事を直す' : isToday ? '食事を記録する' : `${fmtDay(day)}の食事を記録する`, cls: 'mealsheet tall',
    body: `${chips('kind', Object.entries(MEAL_KINDS).map(([k, v]) => [k, `${icon(v.icon)}${v.name}`]), m.kind)}
      <div class="line"><label class="field time"><span>食べた時間</span><input type="time" name="time" value="${time}"></label><p class="hint late"></p></div>
      <div class="tags" aria-live="polite"></div>
      <div class="add"><input name="free" maxlength="40" placeholder="食べたもの・飲んだものを入力" aria-label="食べたもの・飲んだものを入力" enterkeyhint="done"><button type="button" class="btn small addf">食べ物に追加</button><button type="button" class="btn small addd">飲み物に追加</button></div>
      <div class="seg scrollx" data-keep="mtab">${[['recent', '最近'], ...FOOD_GROUPS.map((g) => [g.id, g.name]), ['drink', '飲み物']].map(([k, t]) => `<button type="button" data-tab="${k}" aria-selected="${k === tab}">${t}</button>`).join('')}</div>
      <div class="shelf"></div>
      <details class="more" ${cur && (cur.hunger || cur.full || cur.kcal || cur.protein || cur.memo) ? 'open' : ''}><summary>空腹度・満腹度・カロリーなど（任意）</summary>
        <h3>食べる前の空腹度</h3>${scale10({ name: '空腹度', value: m.hunger, low: '空いていない', high: 'とても空いた' })}
        <h3>食べたあとの満腹度</h3>${scale10({ name: '満腹度', value: m.full, low: 'もの足りない', high: 'お腹いっぱい' })}
        <div class="grid2">${numField('kcal', 'カロリー', 'kcal', m.kcal)}${numField('protein', 'たんぱく質', 'g', m.protein)}</div><p class="hint">数値はパッケージなどで分かるときだけで大丈夫です。</p>
        <label class="field"><span>メモ</span><input name="memo" maxlength="120" value="${esc(m.memo)}"></label></details>`,
    foot: `${cur ? '<button class="btn ghost del">削除する</button>' : `<button class="btn ghost fav">${icon('star')}お気に入り</button>`}<button class="btn main save">${cur ? '保存する' : '記録する'}</button>`,
    mount(n, close) {
      const draw = () => { $('.tags', n).innerHTML = picked(); $('.shelf', n).innerHTML = shelf(); $$('[data-tab]', n).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab))); };
      const late = () => { const [h] = $('[name=time]', n).value.split(':').map(Number); $('.late', n).textContent = h < S.settings.boundary ? `${fmtDay(day)}の深夜として記録します` : ''; };
      const flip = (name, d) => { const l = d ? m.drinks : m.items; const i = l.indexOf(name); i >= 0 ? l.splice(i, 1) : l.push(name); };
      const add = (d) => { const i = $('[name=free]', n); const names = i.value.split(/[、,，\n]/).map((x) => x.trim()).filter(Boolean); if (!names.length) { i.focus(); return; } for (const x of names) if (!sel().has(x)) flip(x, d); i.value = ''; sfx('tick'); draw(); };
      draw(); late(); bindChips(n, 'kind', (v) => { m.kind = v; if (!isToday && !cur) { $('[name=time]', n).value = TIMES[v]; late(); } }); bindTen(n, '空腹度', (v) => { m.hunger = v; }); bindTen(n, '満腹度', (v) => { m.full = v; });
      $('[name=time]', n).oninput = late; $('.addf', n).onclick = () => add(false); $('.addd', n).onclick = () => add(true); $('[name=free]', n).onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) add(false); };
      n.addEventListener('click', (e) => {
        const p = e.target.closest('.pick'), o = e.target.closest('[data-off]'), t = e.target.closest('[data-tab]'), c = e.target.closest('[data-copy]'), s = e.target.closest('[data-set]'), x = e.target.closest('[data-rm]');
        if (p) flip(p.dataset.n, p.dataset.d); else if (o) flip(o.dataset.off, o.dataset.d); else if (t) tab = t.dataset.tab;
        else if (c || s) { const src = c ? S.meals.get(c.dataset.copy) : S.foods.get(s.dataset.set); m.items = [...src.items]; m.drinks = [...(src.drinks ?? [])]; for (const k of ['kcal', 'protein']) { m[k] = src[k] ?? null; $(`[name=${k}]`, n).value = src[k] ?? ''; } $('.sheet-b', n).scrollTo({ top: 0, behavior: 'smooth' }); } else if (x) { deleteRow('foods', x.dataset.rm); } else return;
        sfx('tick'); draw();
      });
      const collect = () => { document.activeElement?.blur?.(); if ($('[name=free]', n).value.trim()) add(false); m.kcal = readNum(n, 'kcal', 0, 9999); m.protein = readNum(n, 'protein', 0, 500); m.memo = $('[name=memo]', n).value.trim(); return m.items.length + m.drinks.length > 0; };
      $('.save', n).onclick = () => {
        if (!collect()) { warn('食べたものか飲んだものを1つ選んでください'); return; } const tm = $('[name=time]', n).value || time; const at = atOf(day, tm, S.settings.boundary);
        const out = saveMeal({ ...m, id: cur?.id, day, at: isToday && !cur && at > Date.now() + 60e3 ? Math.min(at, Date.now()) : at }); close(true); if (!out.rewards.length) { sfx('record'); say(cur ? '食事を保存した' : '食事を記録した'); }
      };
      const fav = $('.fav', n); if (fav) fav.onclick = () => { if (!collect()) { warn('先に食べたものを選んでください'); return; } saveFavorite([...m.items, ...m.drinks].slice(0, 2).join('と') + (m.items.length + m.drinks.length > 2 ? 'など' : ''), m); sfx('record'); say('お気に入りに登録した', 'star'); tab = 'recent'; draw(); };
      const del = $('.del', n); if (del) del.onclick = async () => { close(); if (await ask({ title: '食事を削除', text: `「${text(cur)}」の記録を削除します。得た経験値や報酬は減りません。`, ok: '削除する', danger: true })) { deleteRow('meals', cur.id); say('削除した', 'trash'); } else mealSheet({ id: cur.id }); };
    },
  });
}
on('meal', (b, d) => { mealSheet({ day: d.day, kind: d.kind }); });
on('mealEdit', (b, d) => { mealSheet({ id: d.id }); });
export { mealsOf };
