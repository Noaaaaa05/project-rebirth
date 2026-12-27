import { bonuses } from './skills.js';
// 冒険: 段階の開放・戦闘の用意・結果の確定。
import { S, tx } from '../core/store.js';
import { uid, rng } from '../core/util.js';
import { CHAPTER, ENEMIES } from '../data/world.js';
import { calcStats, scaleExp } from './stats.js';
import { claim, grant, checkTitles, checkForm } from './rewards.js';
import { Battle, enemyStats } from './battle.js';
import { makeItem, dropTable, salvageGain } from './equipment.js';
import { ITEMS } from '../data/items.js';

export const DEPTH_STEP = 20; // 深度が1つ上がるごとの敵レベル
export const stageKey = (id) => `${CHAPTER.id}-${id}`;
export const stageLv = (st, depth = S.game.depth) => st.rl + DEPTH_STEP * (depth - 1);
export const clearedDepth = (id) => S.game.cleared[stageKey(id)] ?? 0;
export const isCleared = (id, depth = S.game.depth) => clearedDepth(id) >= depth;
export const isOpen = (id, depth = S.game.depth) => (id === 1 ? depth <= S.game.maxDepth : isCleared(id - 1, depth));
export const currentStage = (depth = S.game.depth) => CHAPTER.stages.find((s) => !isCleared(s.id, depth)) ?? CHAPTER.stages.at(-1);
export const depthName = (d) => (d === 1 ? '' : `深度${d}`);

/** 推奨戦闘力: その段階の敵レベルと同じレベルの主人公(標準装備)を目安にする。 */
export const recommend = (st, depth = S.game.depth) => { const L = stageLv(st, depth); return Math.round((330 + 78 * (L - 1) + 0.9 * (L - 1) ** 2) * (st.boss ? 1.1 : 1)); };

export function startBattle(st, depth = S.game.depth) {
  const lv = stageLv(st, depth); const s = calcStats();
  const waves = st.waves.map((w) => enemyStats(w[0], lv));
  const b = new Battle({ ...s, gaugeRate: s.gauge, lv: S.game.lv }, waves, uid(), { auto: S.game.auto });
  b.stage = st; b.depth = depth; b.id = uid();
  return b;
}
const table = (st, depth) => dropTable(depth, st.elite, st.boss);

/** 勝敗を一度だけ確定する。戦闘ごとの印があるので、二重に呼ばれても報酬は増えない。 */
export function settle(b) {
  const st = b.stage; const g = S.game; const lv = stageLv(st, b.depth); const r = rng(b.id);
  return tx((t) => {
    if (S.ledger.has('battle/last') && S.ledger.get('battle/last').id === b.id) return null;
    t.put('ledger', { k: 'battle/last', id: b.id, at: Date.now() });
    g.count.battle++; g.count.break += b.stats.breaks; g.count.ult += b.stats.ults;
    const win = b.over === 'win';
    const blessed = g.bless > 0; if (blessed) g.bless--;
    const k = (blessed ? 2 : 1) * (win ? 1 : 0.35) * (st.boss ? 2.2 : st.elite ? 1.5 : 1) * (0.7 + 0.3 * st.waves.length);
    const base = { exp: scaleExp(11, lv) * k, gold: Math.round((18 + 5 * lv) * k), stone: win ? r.int(0, 2) + (st.elite ? 2 : 0) + (st.boss ? 4 : 0) : 0 };
    const traits = bonuses();
    base.gold = Math.round(base.gold * (1 + traits.stats.gold));
    if (win) base.stone += traits.stones;
    const items = [];
    if (win) {
      g.count.win++;
      const last = ENEMIES[st.waves.at(-1)[0]];
      if (st.elite) g.count.elite++; if (st.boss) g.count.boss++;
      if (r() < (st.boss ? 1 : st.elite ? 0.75 : 0.34) * (blessed ? 1.25 : 1)) items.push(drop(r, last.drop, lv, table(st, b.depth)));
    } else g.count.lose++;
    const cut = { off: -1, N: 0, R: 1 }[S.settings.autoSalvage] ?? -1; let melted = 0;
    for (let i = items.length - 1; i >= 0; i--) if (['N', 'R'].indexOf(items[i].rar) >= 0 && ['N', 'R'].indexOf(items[i].rar) <= cut) { melted++; base.stone += salvageGain(items[i]); items.splice(i, 1); }
    const reward = { ...grant(t, { ...base, items }), melted };
    let first = null;
    if (win && !isCleared(st.id, b.depth)) {
      const key = `clear/${b.depth}/${stageKey(st.id)}`;
      const fi = st.boss || st.elite || st.id === 2 ? [makeItem(st.id === 2 ? 'w_fang' : r.pick(ENEMIES[st.waves.at(-1)[0]].drop), st.boss ? 'SSR' : st.elite ? 'SR' : 'R', lv, r)] : [];
      first = claim(t, key, { exp: scaleExp(st.boss ? 160 : st.elite ? 90 : 45, lv), gold: Math.round(80 + 22 * lv), gem: st.boss ? 50 : st.elite ? 20 : 6, stone: st.boss ? 20 : st.elite ? 10 : 4, items: fi });
      g.cleared[stageKey(st.id)] = b.depth;
      if (st.boss && b.depth === g.maxDepth) { g.maxDepth++; t.emit('depth', g.maxDepth); }
      t.kv('game');
    }
    checkTitles(t); checkForm(t);
    return { win, blessed, reward, first, stage: st, depth: b.depth, stats: b.stats };
  });
}
function drop(r, bases, lv, tb) {
  const rar = r.weighted(tb); const all = Object.keys(ITEMS); const order = ['N', 'R', 'SR', 'SSR', 'UR'];
  const fit = (k) => order.indexOf(ITEMS[k].min) <= order.indexOf(rar) && order.indexOf(ITEMS[k].max) >= order.indexOf(rar);
  const c = bases.filter(fit);
  return makeItem(c.length && r() < 0.8 ? r.pick(c) : r.pick(all.filter(fit)), rar, lv, r);
}
export const setDepth = (d) => tx((t) => { S.game.depth = Math.min(Math.max(1, d), S.game.maxDepth); t.kv('game'); });
