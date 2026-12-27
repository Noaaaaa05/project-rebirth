import { S, tx } from '../core/store.js';
import { STATS } from '../data/items.js';

// 各段は中心から左右に分岐。片方の端に届けば次の中心へ進める。
export const paths = [
  ['筋力', 'sword', 'atk', 'critd', '残月', '通常攻撃に威力60%の追撃'],
  ['持久力', 'coat', 'def', 'hp', '返し刃', '敵の通常攻撃に威力70%で反撃'],
  ['精神力', 'power', 'spi', 'gauge', '月光', '戦闘開始時に奥義ゲージ+35'],
  ['生活習慣', 'leaf', 'hp', 'xp', '灯守', '任務の経験値+20%'],
  ['冒険', 'adventure', 'agi', 'gold', '風渡り', '敵の通常攻撃を20%で回避'],
  ['幸運', 'star', 'luk', 'crit', '星の雨', '戦闘勝利ごとに強化石+2'],
];
export const gifts = [
  ['星剣', '攻撃力+10%'], ['月盾', '被ダメージ−10%'], ['黎明', '開戦時の奥義ゲージ+30'],
];
export const nodes = paths.flatMap(([path, icon, main, sub, art, desc], p) =>
  Array.from({ length: 35 }, (_, i) => {
    const tier = Math.floor(i / 5), col = i % 5, id = p * 35 + i;
    const req = col === 2 ? (tier ? [id - 7, id - 3] : []) : [id + (col < 2 ? 1 : -1)];
    const key = col > 2 ? sub : main;
    const amount = (key === 'crit' ? 0.5 : key === 'critd' ? 3 : col === 2 ? 3 : 2);
    const label = STATS[key]?.name ?? { xp: '任務経験値', gold: '戦闘金貨', gauge: '奥義ゲージ獲得量' }[key];
    const special = i === 7;
    return { id, p, tier, col, req, icon, key, amount, special,
      name: special ? art : path + '・' + ['極', '剛', '核', '巧', '煌'][col] + (tier + 1),
      text: special ? desc : label + ' +' + amount + '%' };
  }));
export const points = (g = S.game) => g.lv + g.legacySP - g.learned.length;
export const ready = (n, g = S.game) => !n.req.length || n.req.some(id => g.learned.includes(id));
export function learn(id) {
  const g = S.game;
  if (!nodes[id] || !Number.isInteger(id) || points() < 1 || g.learned.includes(id) || !ready(nodes[id])) return false;
  return tx(t => { g.learned.push(id); t.kv('game'); return true; });
}
export function resetSkills() {
  tx(t => { S.game.learned = []; t.kv('game'); });
}
export const threshold = 30;
export function rebirth() {
  const g = S.game;
  if (g.lv < threshold) return false;
  return tx(t => {
    g.legacySP += g.lv - 1;
    g.lv = 1;
    g.exp = 0;
    g.rebirths++;
    t.kv('game');
    return true;
  });
}
export function inherit(id) {
  const g = S.game;
  if (!Number.isInteger(id) || !gifts[id] || g.gifts.includes(id) || g.gifts.length >= g.rebirths) return false;
  return tx(t => { g.gifts.push(id); t.kv('game'); return true; });
}
export function bonuses(g = S.game) {
  const b = { atk: 0, hp: 0, def: 0, luk: 0, agi: 0, spi: 0, guard: 0, crit: 0, critd: 0, gauge: 0, xp: 0, gold: 0 };
  for (const id of g.learned) {
    const n = nodes[id];
    if (n && !n.special) b[n.key] += n.amount / (['crit', 'critd'].includes(n.key) ? 1 : 100);
  }
  const has = p => g.learned.includes(p * 35 + 7);
  if (has(3)) b.xp += 0.2;
  if (has(0) && has(2)) b.critd += 30;
  if (has(1) && has(4)) b.guard += 0.08;
  if (has(3) && has(5)) b.gold += 0.25;
  if (g.gifts.includes(0)) b.atk += 0.1;
  if (g.gifts.includes(1)) b.guard += 0.1;
  return { stats: b, follow: has(0), counter: has(1), evade: has(4), stones: has(5) ? 2 : 0,
    startGauge: (has(2) ? 35 : 0) + (g.gifts.includes(2) ? 30 : 0) };
}
