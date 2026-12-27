// 報酬の付与。必ず「受取の印(ledger)」と同じ保存にまとめ、同じ印では二度と付与しない。
import { S, today } from '../core/store.js';
import { needExp } from './stats.js';
import { TITLES, MILESTONES } from '../data/titles.js';
import { makeItem } from './equipment.js';
import { FORMS } from '../data/world.js';

/** key が受取済みなら null。初回だけ印を付けて報酬を足し、結果をまとめて返す。 */
export function claim(t, key, r = {}) {
  if (key) {
    if (S.ledger.has(key)) return null;
    t.put('ledger', { k: key, at: Date.now() });
  }
  return grant(t, r);
}
export function grant(t, r = {}) {
  const g = S.game;
  const out = { exp: Math.round((r.exp ?? 0) * (1 + g.rebirths * 0.15)), gold: Math.round(r.gold ?? 0), gem: r.gem ?? 0, stone: r.stone ?? 0, bless: r.bless ?? 0, items: r.items ?? [], from: g.lv, to: g.lv };
  g.gold += out.gold; g.gem += out.gem; g.stone += out.stone; g.bless += out.bless; g.exp += out.exp;
  while (g.exp >= needExp(g.lv)) { g.exp -= needExp(g.lv); g.lv++; }
  out.to = g.lv;
  for (const it of out.items) t.put('items', it);
  t.kv('game');
  if (out.to > out.from) t.emit('levelup', { from: out.from, to: out.to });
  return out;
}
export const merge = (list) => list.filter(Boolean).reduce((a, r) => ({
  exp: a.exp + r.exp, gold: a.gold + r.gold, gem: a.gem + r.gem, stone: a.stone + r.stone, bless: a.bless + r.bless, items: [...a.items, ...r.items], from: Math.min(a.from, r.from), to: Math.max(a.to, r.to),
}), { exp: 0, gold: 0, gem: 0, stone: 0, bless: 0, items: [], from: Infinity, to: 0 });

/** その生活日で初めての行動なら、星を1つ灯す。累計は減らない。 */
export function touchDay(t, day = today()) {
  const g = S.game;
  const key = 'star/' + day;
  if (S.ledger.has(key)) return false;
  t.put('ledger', { k: key, at: Date.now() });
  g.active++; if (day > (g.lastActive || '')) g.lastActive = day;
  t.kv('game');
  t.emit('star', { n: g.active });
  return true;
}
export function checkTitles(t) {
  const got = [];
  for (const [k, d] of Object.entries(TITLES)) if (!S.game.titles.includes(k) && d.test(S.game)) { S.game.titles.push(k); got.push(k); }
  if (got.length) { t.kv('game'); t.emit('titles', got); }
  return got;
}
export const openMilestones = () => MILESTONES.filter((m) => S.game.active >= m.n && !S.ledger.has('mile/' + m.n));
export const nextMilestone = () => MILESTONES.find((m) => S.game.active < m.n);
export function claimMilestone(t, n) {
  const m = MILESTONES.find((x) => x.n === n);
  if (!m || S.game.active < n) return null;
  const items = m.item ? [makeItem(m.item[0], m.item[1], Math.max(3, S.game.lv))] : [];
  return claim(t, 'mile/' + n, { gold: m.gold, gem: m.gem, stone: m.stone, items });
}
export function checkForm(t) {
  const c = S.game.cleared; let f = 1;
  if (c['1-5'] >= 1) f = 2;
  if (c['1-10'] >= 1) f = 3;
  if (c['1-10'] >= 3) f = 4;
  if (f > S.game.form) { const from = S.game.form; S.game.form = f; t.kv('game'); t.emit('evolve', { from, to: f, name: FORMS[f].name }); return f; }
  return 0;
}
