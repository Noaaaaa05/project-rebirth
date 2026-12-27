import { bonuses } from './skills.js';
// 能力値と戦闘力。レベル・刻印(習慣の累計)・装備から毎回計算し直す。体重は一切使わない。
import { HABITS, HABIT_KEYS } from '../data/habits.js';
import { ITEMS, RARITY, SETS } from '../data/items.js';
import { S } from '../core/store.js';
import { MILESTONES } from '../data/titles.js';

export const needExp = (lv) => Math.round(50 + 30 * (lv - 1) + 0.8 * (lv - 1) ** 2);
/** 任務や戦闘の経験値はレベルに合わせて増える(先へ進んでも1日の手応えが薄れない)。 */
export const scaleExp = (base, lv) => Math.round(base * (1 + 0.15 * (lv - 1)));
export const scaleGold = (base, lv) => Math.round(base * (1 + 0.08 * (lv - 1)));

/** 刻印: 記録した日数 n → レベル。1,3,6,10…日で上がり、上限はない。 */
export const markLevel = (n = 0) => Math.floor((Math.sqrt(8 * n + 1) - 1) / 2);
export const markNext = (n = 0) => { const l = markLevel(n) + 1; return { need: (l * (l + 1)) / 2, from: ((l - 1) * l) / 2 }; };

export const RANKS = [[1, 'F'], [5, 'E'], [10, 'D'], [18, 'C'], [28, 'B'], [40, 'A'], [55, 'S'], [75, 'SS'], [100, 'SSS'], [130, '星'], [170, '月'], [220, '暁']];
export const rankOf = (lv) => RANKS.reduce((r, [l, n]) => (lv >= l ? n : r), 'F');

export function itemMain(it) {
  const b = ITEMS[it.base]; const r = RARITY[it.rar];
  const k = (1 + 0.075 * ((it.lv ?? 1) - 1)) * r.mult * (1 + 0.08 * it.enh);
  return Object.fromEntries(Object.entries(b.main).map(([s, v]) => [s, Math.max(1, Math.round(v * k))]));
}
export const equipped = (g = S.game) => Object.values(g.equip).filter(Boolean).map((id) => S.items.get(id)).filter(Boolean);

export function calcStats(g = S.game, gear = equipped(g)) {
  const L = g.lv - 1;
  const base = { hp: 120 + 20 * L, atk: 14 + 3.2 * L, def: 7 + 1.7 * L, agi: 10 + 0.9 * L, spi: 10 + 0.9 * L, luk: 6 + 0.5 * L };
  let marks = 0;
  for (const k of HABIT_KEYS) {
    const m = markLevel(g.habits[k]); marks += m;
    for (const [s, v] of Object.entries(HABITS[k].stat)) base[s] += v * m;
  }
  const pct = {}; const ex = { crit: 0, critd: 0, gauge: 0, guard: 0 };
  const add = (o) => { for (const [s, v] of Object.entries(o)) (s in ex ? (ex[s] += v) : (pct[s] = (pct[s] ?? 0) + v)); };
  const sets = {};
  for (const it of gear) {
    for (const [s, v] of Object.entries(itemMain(it))) base[s] += v;
    for (const { k, v } of it.subs) add({ [k]: k === 'crit' || k === 'critd' ? v : v / 100 });
    const set = ITEMS[it.base].set; sets[set] = (sets[set] ?? 0) + 1;
  }
  const { stats, ...passives } = bonuses(g);
  add(stats);
  const active = [];
  for (const [k, n] of Object.entries(sets)) {
    if (n >= 2) { add(SETS[k].two); active.push([k, 2]); }
    if (n >= 3) { add(SETS[k].three); active.push([k, 3]); }
  }
  // 刻印の総レベルと累計記念の星は、全能力をわずかに底上げし続ける(永続)
  const stars = MILESTONES.filter((m) => S.ledger?.has?.('mile/' + m.n)).length;
  const all = 1 + g.rebirths * 0.1 + marks * 0.004 + stars * 0.015;
  const st = { ...passives };
  for (const s of ['hp', 'atk', 'def', 'agi', 'spi', 'luk']) st[s] = Math.round(base[s] * all * (1 + (pct[s] ?? 0)));
  st.crit = Math.min(75, 5 + st.luk * 0.12 + ex.crit);
  st.critd = 150 + ex.critd;
  st.gauge = 1 + ex.gauge + st.spi * 0.002;
  st.guard = ex.guard;
  const w = gear.find((i) => ITEMS[i.base].slot === 'weapon');
  st.elem = w ? ITEMS[w.base].elem ?? 'none' : 'none';
  st.power = Math.round(st.hp * 0.5 + st.atk * 6 * (1 + (st.crit / 100) * (st.critd / 100 - 1)) + st.def * 4 + st.agi * 3 + st.spi * 3 + st.luk * 2);
  st.sets = active; st.marks = marks;
  return st;
}
