// 記録: 体重・食事・暦
import { $, on } from '../dom.js';
import { app, register } from '../app.js';
import { S, today } from '../../core/store.js';
import { icon } from '../icons.js';
import { head, seg, h2, empty } from '../parts.js';
import { sheet } from '../sheet.js';
import { kg, esc } from '../../core/util.js';
import { addDays, fmtDay, dow, DOW, diffDays } from '../../core/time.js';
import { weightList, avg, bmi, mealsOf } from '../../game/life.js';
import { weightChart, legend } from '../chart.js';
import { nextGoal } from './home.js';
import { mealRow } from '../sheets/meal.js';
import { vals } from '../sheets/habit.js';
import { HABITS } from '../../data/habits.js';
let tab = 'weight', range = 30, mday = null, month = null, more = 14;
const sgn = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${kg(Math.abs(v))}`);
const recorded = (day) => { const d = S.days.get(day); return S.ledger.has('star/' + day) || !!(d && Object.keys(d.done).length); };
const T = {
  weight() {
    const l = weightList(); if (!l.length) return empty('scale', '体重の記録はまだありません', '1回目を記録すると、ここに推移と平均が出ます。', '<button class="btn main" data-a="weight">体重を記録する</button>');
    const w = l.at(-1); const a7 = avg(l, w.day, 7), a30 = avg(l, w.day, 30); const goal = nextGoal(w.kg); const b = bmi(w.kg, S.profile.height);
    const ms = {}; for (const x of l) (ms[x.day.slice(0, 7)] ??= []).push(x); const mk = Object.keys(ms).sort(); const rows = mk.map((k, i) => { const m = ms[k].reduce((s, x) => s + x.kg, 0) / ms[k].length; const pr = i ? ms[mk[i - 1]].reduce((s, x) => s + x.kg, 0) / ms[mk[i - 1]].length : null; const f = (q) => { const v = ms[k].map((x) => x[q]).filter((x) => x != null); return v.length ? kg(v.reduce((s, x) => s + x, 0) / v.length) : '—'; }; return `<tr><th scope="row">${+k.slice(0, 4)}年${+k.slice(5)}月</th><td class="num">${kg(m)}</td><td class="num">${pr ? sgn(Math.round((m - pr) * 10) / 10) : '—'}</td><td class="num">${f('fat')}</td><td class="num">${f('waist')}</td></tr>`; }).reverse();
    return `<div class="wnow"><p class="wbig"><small>7日平均</small><b class="num">${kg(a7)}</b><i>kg</i></p><dl><div><dt>最新（${fmtDay(w.day, 'short')}）</dt><dd><span class="num">${kg(w.kg)}</span>kg</dd></div><div><dt>30日平均</dt><dd><span class="num">${kg(a30)}</span>kg</dd></div><div><dt>BMI</dt><dd>${b ? `<span class="num">${b.toFixed(1)}</span>` : '<button class="txt" data-a="profile">身長を入力</button>'}</dd></div><div><dt>${goal ? `目標 ${kg(goal)}kg まで` : '目標'}</dt><dd>${goal ? (a7 <= goal ? '到達' : `<span class="num">${kg(a7 - goal)}</span>kg`) : '<button class="txt" data-a="profile">決める</button>'}</dd></div></dl></div>
      <div class="chips rng">${[[30, '1か月'], [90, '3か月'], [365, '1年'], [0, 'すべて']].map(([v, t]) => `<button class="chip ${range === v ? 'on' : ''}" data-a="range" data-v="${v}" aria-pressed="${range === v}">${t}</button>`).join('')}</div><div class="chart"></div>
      <p class="hint">1日の上下は、水分や食事、睡眠で自然に起こります。平均の線がゆっくり動いていれば十分です。</p>
      ${h2('月ごとの比較')}<div class="tw"><table><thead><tr><th scope="col">月</th><th scope="col">平均</th><th scope="col">前月との差</th><th scope="col">体脂肪率</th><th scope="col">ウエスト</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      ${h2('これまでの記録')}<div class="rows">${l.slice(-more).reverse().map((x) => `<button class="row" data-a="weight" data-id="${x.id}"><span class="rt"><b>${fmtDay(x.day, 'mdw')}</b>${x.fat || x.waist || x.muscle || x.memo ? `<small>${[x.fat && `体脂肪率 ${x.fat}%`, x.waist && `ウエスト ${x.waist}cm`, x.muscle && `筋肉量 ${x.muscle}kg`, esc(x.memo)].filter(Boolean).join('　')}</small>` : ''}</span><span class="vl"><b class="num">${kg(x.kg)}</b>kg</span>${icon('edit', 'go')}</button>`).join('')}</div>${l.length > more ? '<button class="btn ghost wide" data-a="moreW">もっと見る</button>' : ''}`;
  },
  meal() {
    const day = mday ?? today(); const l = mealsOf(day); const k = l.reduce((s, m) => s + (m.kcal ?? 0), 0), p = l.reduce((s, m) => s + (m.protein ?? 0), 0);
    return `${pager(day)}${l.length ? `<div class="rows">${l.map((m) => mealRow(m)).join('')}</div>${k || p ? `<p class="hint">入力した分の合計${k ? `　<span class="num">${k}</span>kcal` : ''}${p ? `　たんぱく質 <span class="num">${Math.round(p * 10) / 10}</span>g` : ''}</p>` : ''}` : empty('meal', `${day === today() ? '今日' : fmtDay(day)}の食事はまだありません`, '食べたものを選ぶだけで記録できます。')}<button class="btn main wide" data-a="meal" data-day="${day}">食事を記録する</button><p class="hint">深夜${S.settings.boundary}時までに食べたものは、前の日の記録になります（メニューの設定で変更可）。</p>`;
  },
  cal() {
    const m = month ?? today().slice(0, 7); const first = m + '-01'; const lead = dow(first); const n = diffDays(first, addDays(first, 32).slice(0, 7) + '-01'); const t = today(); const cnt = Array.from({ length: n }, (_, i) => addDays(first, i)).filter(recorded).length; const wmap = new Map(weightList().map((w) => [w.day, w]));
    return `<div class="pager"><button class="ib" data-a="mon" data-v="-1" aria-label="前の月">${icon('left')}</button><b>${+m.slice(0, 4)}年${+m.slice(5)}月</b><button class="ib" data-a="mon" data-v="1" ${m >= t.slice(0, 7) ? 'disabled' : ''} aria-label="次の月">${icon('right')}</button></div>
      <div class="cal"><div class="cw">${DOW.map((d) => `<span>${d}</span>`).join('')}</div><div class="cd">${'<span></span>'.repeat(lead)}${Array.from({ length: n }, (_, i) => { const d = addDays(first, i); const r = recorded(d); const w = wmap.get(d); const ml = mealsOf(d).length; return `<button data-a="dayView" data-day="${d}" class="${r ? 'lit' : ''} ${d === t ? 'today' : ''}" ${d > t ? 'disabled' : ''} aria-label="${fmtDay(d)}${r ? ' 記録あり' : ''}"><i>${i + 1}</i>${r ? icon('star') : ''}<small>${w ? kg(w.kg) : ml ? `食${ml}` : ''}</small></button>`; }).join('')}</div></div><p class="hint">この月は<b class="num">${cnt}</b>日ぶんの星が灯っています。空いた日があっても、累計<b class="num">${S.game.active}</b>日は変わりません。</p>`;
  },
};
const pager = (day) => `<div class="pager"><button class="ib" data-a="mdayTo" data-day="${addDays(day, -1)}" aria-label="前の日">${icon('left')}</button><b>${day === today() ? '今日　' : ''}${fmtDay(day, 'mdw')}</b><button class="ib" data-a="mdayTo" data-day="${addDays(day, 1)}" ${day >= today() ? 'disabled' : ''} aria-label="次の日">${icon('right')}</button></div>`;
const view = () => `${head('記録', `<button class="btn main small" data-a="${tab === 'meal' ? 'meal' : 'weight'}" ${tab === 'meal' && mday ? `data-day="${mday}"` : ''}>${icon('plus')}${tab === 'meal' ? '食事' : '体重'}</button>`)}${seg('rtab', [['weight', '体重'], ['meal', '食事'], ['cal', '暦']], tab)}<div class="scroll rbody">${T[tab]()}</div>`;
const draw = (root, top) => {
  const y = top ? 0 : $('.rbody', root)?.scrollTop ?? 0; root.innerHTML = view(); const c = $('.chart', root);
  if (c) { const l = weightList(); const to = today() > l.at(-1).day ? today() : l.at(-1).day; const from = range ? (addDays(to, -range + 1)) : l[0].day; const f = range && l[0].day > from ? (diffDays(l[0].day, to) < 13 ? addDays(to, -13) : l[0].day) : from; weightChart(c, { list: l, from: f === to ? addDays(to, -13) : f, to, goal: nextGoal(l.at(-1).kg) }); c.after(legend()); if (!$('svg', c)) c.innerHTML = '<p class="hint">この期間の記録はありません。期間を広げてみてください。</p>'; }
  $('.rbody', root).scrollTop = y;
};
register('records', { nav: true, bgm: 'home', cls: 'paper records', html: view, stage: (a) => { app.stage.hold(true); if (a?.tab) tab = a.tab; }, mount(root) { mday = null; month = null; more = 14; draw(root, true); }, refresh: (r) => draw(r) });
on('rtab', (b, d) => { tab = d.k; draw(app.screen.root, true); }); on('range', (b, d) => { range = +d.v; draw(app.screen.root); }); on('moreW', () => { more += 60; draw(app.screen.root); });
on('mdayTo', (b, d) => { mday = d.day >= today() ? null : d.day; draw(app.screen.root, true); }); on('mon', (b, d) => { const m = month ?? today().slice(0, 7); month = addDays(m + (+d.v > 0 ? '-28' : '-01'), +d.v > 0 ? 7 : -1).slice(0, 7); draw(app.screen.root); });
on('dayView', (b, { day }) => {
  const d = S.days.get(day); const w = weightList().find((x) => x.day === day); const ms = mealsOf(day); const v = d ? vals(d.vals ?? {}) : []; const dn = d ? Object.keys(d.done) : [];
  sheet({ title: fmtDay(day, 'full'), body: `${w ? `<button class="row" data-g="w"><span class="mk">${icon('scale')}</span><span class="rt"><b>体重 <span class="num">${kg(w.kg)}</span>kg</b></span>${icon('edit', 'go')}</button>` : ''}${ms.map((m) => mealRow(m, 'x')).join('')}${v.map(([i, t]) => `<div class="row still"><span class="mk">${icon(i)}</span><span class="rt"><b>${t}</b></span></div>`).join('')}${d?.water ? `<div class="row still"><span class="mk">${icon('water')}</span><span class="rt"><b>水分 ${d.water}杯</b></span></div>` : ''}${dn.length ? `<h3>達成したこと</h3><div class="chips">${dn.map((k) => `<span class="chip on">${icon(HABITS[k].icon)}${HABITS[k].short}</span>`).join('')}</div>` : ''}${!w && !ms.length && !v.length && !dn.length ? '<p class="lead">この日の記録はありません。思い出せる分だけ、あとから書き足せます。</p>' : ''}`,
    foot: `${w ? '' : '<button class="btn ghost" data-g="nw">体重を追加</button>'}<button class="btn main" data-g="nm">食事を追加</button>`,
    mount: (n, close) => n.addEventListener('click', async (e) => { const m = e.target.closest('.row.meal'), g = e.target.closest('[data-g]')?.dataset.g; if (!m && !g) return; close(); const W = await import('../sheets/weight.js'), M = await import('../sheets/meal.js'); if (m) M.mealSheet({ id: m.dataset.id }); else if (g === 'w') W.weightSheet({ id: w.id }); else if (g === 'nw') W.weightSheet({ day }); else M.mealSheet({ day }); }) });
});
