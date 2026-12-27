// 育成: 能力・刻印・装備・称号・累計の星空
import { $, $$, on } from '../dom.js';
import { app, register, go, homeArg } from '../app.js';
import { S, tx } from '../../core/store.js';
import { icon } from '../icons.js';
import { bar, seg, tile, slotTile, purse, itemImg, itemName, itemLines, statVal, h2, empty, elem, rewards } from '../parts.js';
import { sheet, ask } from '../sheet.js';
import { fmt, esc } from '../../core/util.js';
import { calcStats, needExp, rankOf, RANKS, markLevel, markNext, equipped, itemMain } from '../../game/stats.js';
import { HABITS, HABIT_KEYS } from '../../data/habits.js';
import { STATS, SLOTS, ITEMS, RARITY, RARITY_KEYS, SETS } from '../../data/items.js';
import { TITLES, MILESTONES } from '../../data/titles.js';
import { FORMS } from '../../data/world.js';
import { equip, unequip, enhance, enhCost, reroll, REROLL_COST, toggleLock, salvage, salvageGain, isOn, slotOf, equipBest, powerWith } from '../../game/equipment.js';
import { claimMilestone, openMilestones, nextMilestone } from '../../game/rewards.js';
import { say, warn, toast, showReward, enqueueFirst } from '../show.js';
import { sfx } from '../../audio/sound.js';
let tab = 'stats', filt = 'all', melt = null;
const TABS = () => [['stats', '能力'], ['marks', '刻印'], ['gear', '装備', [...S.items.values()].some((i) => i.isNew)], ['titles', '称号'], ['sky', '星空', openMilestones().length > 0]];
const T = {
  stats() {
    const g = S.game, s = calcStats(); const nr = RANKS.find(([l]) => l > g.lv);
    return `<div class="lead2"><p><small>レベル</small><b class="num">${fmt(g.lv)}</b></p><p><small>ランク</small><b class="rank">${rankOf(g.lv)}</b></p><p><small>戦闘力</small><b class="num">${fmt(s.power)}</b></p></div><div class="xpline">${bar(g.exp, needExp(g.lv), 'exp', '経験値')}<small>次のレベルまで <span class="num">${fmt(needExp(g.lv) - g.exp)}</span>${nr ? `　Lv${nr[0]}でランク${nr[1]}` : ''}</small></div>
      <div class="branches"><button data-a="skills">スキル</button><button data-a="summon">装備ガチャ</button><button data-a="rebirth">転生</button></div>
      <dl class="stats cols">${Object.keys(STATS).map((k) => `<div><dt>${STATS[k].name}</dt><dd class="num">${statVal(k, s[k])}</dd></div>`).join('')}<div><dt>武器の属性</dt><dd>${elem(s.elem)}</dd></div><div><dt>刻印の合計</dt><dd>Lv<span class="num">${s.marks}</span></dd></div></dl><p class="hint">刻印と累計の記念は、全能力を少しずつ底上げします。体重の増減は能力に影響しません。</p>
      ${h2('姿の覚醒')}<ol class="forms">${Object.entries(FORMS).map(([k, f]) => `<li class="${+k <= g.form ? 'got' : ''} ${+k === g.form ? 'cur' : ''}"><i>${icon(+k <= g.form ? 'star' : 'lock')}</i><span><b>${+k <= g.form + 1 ? f.name : '？？？'}</b><small>${+k === g.form ? '今の姿' : +k < g.form ? '覚醒済み' : f.need}</small></span></li>`).join('')}</ol>`;
  },
  marks() {
    const st = (o) => Object.entries(o).map(([k, v]) => `${STATS[k].name}+${v}`).join('、');
    return `<p class="lead">現実で行動した日数が、消えない力として刻まれます。空いた日があっても下がりません。</p><ul class="marks">${HABIT_KEYS.map((k) => { const n = S.game.habits[k] ?? 0; const l = markLevel(n), x = markNext(n); return `<li class="${l ? 'lit' : ''}"><span class="gemf">${icon(HABITS[k].icon)}</span><div><b>${HABITS[k].name}</b><small>${l ? `${n}日　` : ''}1Lvごとに ${st(HABITS[k].stat)}</small>${bar(n - x.from, x.need - x.from, 'mk')}</div><p>Lv<b class="num">${l}</b><small>あと${x.need - n}日</small></p></li>`; }).join('')}</ul>`;
  },
  gear() {
    const g = S.game; const s = calcStats(); const all = [...S.items.values()].filter((i) => filt === 'all' || slotOf(i) === filt).sort((a, b) => isOn(b) - isOn(a) || RARITY_KEYS.indexOf(b.rar) - RARITY_KEYS.indexOf(a.rar) || b.lv + b.enh * 3 - a.lv - a.enh * 3);
    if (melt) return `<div class="meltbar"><p><b>分解する装備を選ぶ</b><small>装備中と鍵つきは対象外です</small></p><button class="btn small" data-a="meltAuto">N・Rをまとめて選ぶ</button></div><div class="grid">${all.filter((i) => !isOn(i) && !i.lock).map((i) => tile(i, 'meltPick', `aria-pressed="${melt.has(i.id)}"`)).join('') || '<p class="hint">分解できる装備はありません。</p>'}</div><div class="meltf"><button class="btn ghost" data-a="meltEnd">やめる</button><button class="btn main" data-a="meltDo" ${melt.size ? '' : 'disabled'}>${melt.size}個を分解する<small>${icon('stone')}+${fmt([...melt].reduce((a, id) => a + salvageGain(S.items.get(id)), 0))}</small></button></div>`;
    return `<div class="worn">${Object.keys(SLOTS).map((k) => `<div><small>${SLOTS[k].name}</small>${slotTile(k, S.items.get(g.equip[k]))}</div>`).join('')}<div class="wb"><p><small>戦闘力</small><b class="num">${fmt(s.power)}</b></p><button class="btn main small" data-a="best">最強装備にする</button></div></div>
      ${s.sets.length ? `<ul class="sets2">${s.sets.map(([k, n]) => `<li><b>${SETS[k].name}一式 ${n}</b><span>${n === 2 ? SETS[k].t2 : SETS[k].t3}</span></li>`).join('')}</ul>` : ''}
      <div class="line tools"><div class="chips">${[['all', 'すべて'], ...Object.entries(SLOTS).map(([k, v]) => [k, v.name])].map(([k, t]) => `<button class="chip ${filt === k ? 'on' : ''}" data-a="gfilt" data-k="${k}" aria-pressed="${filt === k}">${t}</button>`).join('')}</div><button class="btn ghost small" data-a="meltStart">分解</button></div>
      ${all.length ? `<div class="grid">${all.map((i) => tile(i)).join('')}</div>` : empty('sword', '装備がありません', '冒険で魔物を倒すと手に入ります。', '<button class="btn main small" data-a="nav" data-to="adventure">冒険へ行く</button>')}`;
  },
  titles() { const g = S.game; const ks = Object.keys(TITLES); return `<p class="lead">集めた称号 <b class="num">${g.titles.length}</b> / ${ks.length}。タップすると名前の上に付きます。</p><ul class="ttls">${ks.map((k) => { const has = g.titles.includes(k); const t = TITLES[k]; return `<li><button class="row ${has ? '' : 'no'}" data-a="title" data-k="${k}" ${has ? '' : 'disabled'} aria-pressed="${g.title === k}"><span class="mk">${icon(has ? 'flag' : 'lock')}</span><span class="rt"><b>${has || !t.hidden ? t.name : '？？？'}</b><small>${has || !t.hidden ? t.how : '隠された称号'}</small></span>${g.title === k ? '<em>使用中</em>' : ''}</button></li>`; }).join('')}</ul>`; },
  sky() {
    const a = S.game.active; const nm = nextMilestone(); const prev = MILESTONES.filter((m) => m.n <= a).at(-1)?.n ?? 0;
    return `<div class="skyh"><p><b class="num">${fmt(a)}</b>日ぶんの星</p><small>記録した日の数だけ星が灯ります。休んでも消えません。</small>${nm ? `<div class="nxm">${bar(a - prev, nm.n - prev, 'star')}<small>あと${nm.n - a}日で「${nm.name}」</small></div>` : ''}</div><ul class="miles">${MILESTONES.map((m) => { const got = S.ledger.has('mile/' + m.n); const can = a >= m.n && !got; return `<li class="${got ? 'got' : can ? 'can' : ''}"><span class="n"><b class="num">${m.n}</b>日</span><span class="rt"><b>${m.name}</b><small>宝石${m.gem}、ゴールド${fmt(m.gold)}${m.item ? `、${m.item[1]} ${ITEMS[m.item[0]].name}` : ''}</small></span>${can ? `<button class="btn gold small" data-a="mile" data-n="${m.n}">受け取る</button>` : got ? icon('check', 'ok') : icon('lock', 'lk')}</li>`; }).join('')}</ul>`;
  },
};
const view = () => `<div class="gspace" aria-hidden="true"></div><div class="gpanel"><div class="gh">${seg('gtab', TABS(), tab)}${tab === 'gear' ? purse(true) : ''}</div><div class="scroll gbody" data-keep="g">${T[tab]()}</div></div>`;
const draw = (root) => { const y = $('.gbody', root)?.scrollTop ?? 0; root.innerHTML = view(); root.dataset.tab = tab; $('.gbody', root).scrollTop = y; if (app.stage.name === 'home') app.stage.scene.set({ active: S.game.active, elem: calcStats().elem }); };
register('grow', {
  nav: true, bgm: 'home', view: 'grow', html: view,
  stage(a) { if (a?.tab) tab = a.tab; this.view = tab === 'sky' ? 'sky' : 'grow'; const st = app.stage; st.hold(false); if (st.name === 'home') { st.scene.set(homeArg()); st.scene.setView(this.view); return null; } return st.go('home', homeArg(this.view)); },
  mount(root, a) { melt = null; if (a) a.tab = null; draw(root); }, refresh: draw, leave() { melt = null; if ([...S.items.values()].some((i) => i.isNew) && tab === 'gear') tx((t) => { for (const i of S.items.values()) if (i.isNew) { i.isNew = false; t.put('items', i); } }); },
});
on('gtab', (b, d) => { tab = d.k; melt = null; const s = app.screen; s.view = tab === 'sky' ? 'sky' : 'grow'; app.stage.scene.setView?.(s.view); draw(s.root); $('.gbody', s.root).scrollTop = 0; });
on('gfilt', (b, d) => { filt = d.k; draw(app.screen.root); }); on('slot', (b, d) => { filt = d.slot; draw(app.screen.root); if (![...S.items.values()].some((i) => slotOf(i) === filt)) say(`${SLOTS[filt].name}はまだ持っていません`, 'info'); });
on('best', () => { const p = calcStats().power; if (equipBest()) { sfx('equip'); toast(`<b>最強装備にした</b><span>戦闘力 ${fmt(p)} から ${fmt(calcStats().power)}</span>`, { ic: 'sword', cls: 'gold' }); } else say('今の装備が最強です', 'sword'); });
on('title', (b, d) => { tx((t) => { S.game.title = d.k; t.kv('game'); }); sfx('equip'); });
on('mile', (b, d) => { const m = MILESTONES.find((x) => x.n === +d.n); const r = tx((t) => claimMilestone(t, m.n)); if (r) enqueueFirst(() => showReward({ title: m.name, text: `記録した日が累計${m.n}日になりました。ここまでの歩みは消えません。`, reward: r })); });
on('meltStart', () => { melt = new Set(); draw(app.screen.root); }); on('meltEnd', () => { melt = null; draw(app.screen.root); });
on('meltPick', (b, d) => { melt.has(d.id) ? melt.delete(d.id) : melt.add(d.id); draw(app.screen.root); });
on('meltAuto', () => { for (const i of S.items.values()) if (!isOn(i) && !i.lock && !i.enh && (i.rar === 'N' || i.rar === 'R')) melt.add(i.id); draw(app.screen.root); });
on('meltDo', async () => { const l = [...melt].map((id) => S.items.get(id)); const hi = l.filter((i) => RARITY_KEYS.indexOf(i.rar) >= 2 || i.enh > 0).length; if (await ask({ title: `${l.length}個を分解`, text: `強化石に変えます。元には戻せません。${hi ? `<b>SR以上や強化済みの装備が${hi}個</b>含まれています。` : ''}`, ok: '分解する', danger: hi > 0 })) { const n = salvage([...melt]); melt = null; sfx('enhance'); draw(app.screen.root); toast(`<b>強化石を${fmt(n)}個得た</b>`, { ic: 'stone', cls: 'gold' }); } });

on('item', (b, d) => itemSheet(d.id));
export function itemSheet(id) {
  const html = () => {
    const it = S.items.get(id); const base = ITEMS[it.base]; const R = RARITY[it.rar]; const cur = S.items.get(S.game.equip[slotOf(it)]); const diff = powerWith(it) - calcStats().power; const c = enhCost(it); const max = it.enh >= R.cap; const can = !max && S.game.gold >= c.gold && S.game.stone >= c.stone; const set = SETS[base.set]; const have = equipped().filter((x) => ITEMS[x.base].set === base.set).length;
    const nx = max ? null : itemMain({ ...it, enh: it.enh + 1 }); const m = itemMain(it);
    return `<div class="ihead" style="--r:${R.color}"><img src="${itemImg(it.base)}" alt=""><div><p><b class="rarl">${it.rar}</b>${SLOTS[base.slot].name} Lv<span class="num">${it.lv}</span>${base.elem && base.elem !== 'none' ? elem(base.elem) : ''}</p><p class="flav">${base.text}</p><p class="df ${diff > 0 ? 'up' : diff < 0 ? 'dn' : ''}">${isOn(it) ? '装備中' : `戦闘力 ${diff > 0 ? '+' : ''}<span class="num">${fmt(diff)}</span>${cur ? `（${esc(itemName(cur))}と比べて）` : ''}`}</p></div></div>
      ${itemLines(it)}<p class="setl"><b>${set.name}一式</b><span class="${have >= 2 ? 'on' : ''}">2つ: ${set.t2}</span><span class="${have >= 3 ? 'on' : ''}">3つ: ${set.t3}</span></p>
      <div class="enhb"><h3>強化 <span class="num">+${it.enh}</span><small>最大 +${R.cap}</small></h3>${max ? '<p class="hint">最大まで強化しました。</p>' : `<p class="hint">次の強化で ${Object.keys(m).map((k) => `${STATS[k].name} ${fmt(m[k])}→<b>${fmt(nx[k])}</b>`).join('、')}</p><p class="cost ${can ? '' : 'short'}">${icon('gold')}<span class="num">${fmt(c.gold)}</span><small>所持${fmt(S.game.gold)}</small>${icon('stone')}<span class="num">${fmt(c.stone)}</span><small>所持${fmt(S.game.stone)}</small></p><div class="two"><button class="btn main" data-x="e1" ${can ? '' : 'disabled'}>1回強化する</button><button class="btn" data-x="e10" ${can ? '' : 'disabled'}>まとめて強化する</button></div>${can ? '' : '<p class="hint">任務や冒険、装備の分解で素材が手に入ります。</p>'}`}</div>
      <div class="two sm">${it.subs.length ? `<button class="btn ghost small" data-x="roll" ${S.game.gem >= REROLL_COST ? '' : 'disabled'}>追加能力を選び直す${icon('gem')}${REROLL_COST}</button>` : ''}<button class="btn ghost small" data-x="lock">${icon(it.lock ? 'unlock' : 'lock')}${it.lock ? '鍵を外す' : '鍵をかける'}</button>${isOn(it) || it.lock ? '' : `<button class="btn ghost small" data-x="melt">${icon('stone')}分解 +${salvageGain(it)}</button>`}</div>`;
  };
  const foot = () => (isOn(S.items.get(id)) ? '<button class="btn ghost wide" data-x="off">装備を外す</button>' : '<button class="btn main wide" data-x="on">装備する</button>');
  if (S.items.get(id)?.isNew) tx((t) => { const i = S.items.get(id); i.isNew = false; t.put('items', i); });
  return sheet({ title: itemName(S.items.get(id)), cls: 'itemsheet tall', body: html(), foot: foot(), mount(n, close) {
    const draw = () => { $('.sheet-b', n).innerHTML = html(); $('.sheet-f', n).innerHTML = foot(); $('.sheet-h h2', n).textContent = itemName(S.items.get(id)); };
    n.addEventListener('click', async (e) => {
      const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return; const it = S.items.get(id);
      if (x === 'on') { const p = calcStats().power; equip(id); sfx('equip'); close(); toast(`<b>${itemName(it)}を装備した</b><span>戦闘力 ${fmt(p)} から ${fmt(calcStats().power)}</span>`, { ic: SLOTS[slotOf(it)].icon }); } else if (x === 'off') { unequip(slotOf(it)); sfx('back'); close(); }
      else if (x === 'e1' || x === 'e10') { const k = enhance(id, x === 'e1' ? 1 : 10); if (k) { sfx('enhance'); draw(); $('.ihead', n).classList.add('hit'); } else warn('素材が足りません'); } else if (x === 'lock') { toggleLock(id); sfx('tick'); draw(); }
      else if (x === 'roll') { if (it.rollOk || await confirmRoll()) { if (reroll(id)) { sfx('enhance'); draw(); $('.stats.sub', n)?.classList.add('flash'); } } } else if (x === 'melt') { close(); if (await ask({ title: '装備を分解', text: `${it.rar} ${itemName(it)} を強化石${salvageGain(it)}個に変えます。元には戻せません。`, ok: '分解する', danger: RARITY_KEYS.indexOf(it.rar) >= 2 || it.enh > 0 })) { const g = salvage([id]); sfx('enhance'); toast(`<b>強化石を${fmt(g)}個得た</b>`, { ic: 'stone', cls: 'gold' }); } }
    });
    let ok = false; const confirmRoll = async () => { if (ok) return true; ok = await ask({ title: '追加能力を選び直す', text: `宝石${REROLL_COST}個で、追加能力の種類と数値を引き直します。今の追加能力は消えます。`, ok: '選び直す' }); return ok; };
  } });
}
export { $$, go, rewards };
