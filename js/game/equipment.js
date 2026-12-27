import { S, tx } from '../core/store.js';
import { uid, rng, clamp } from '../core/util.js';
import { ITEMS, RARITY, RARITY_KEYS, SUBS, SLOTS } from '../data/items.js';
import { calcStats, equipped } from './stats.js';

const rank = (r) => RARITY_KEYS.indexOf(r);

export function rollSubs(rar, r) {
  const n = RARITY[rar].subs;
  return r.shuffle(Object.keys(SUBS)).slice(0, n).map((k) => ({ k, v: Math.round((r.range(...SUBS[k]) + rank(rar) * (SUBS[k][1] - SUBS[k][0]) * 0.12) * 10) / 10 }));
}
/** 指定がなければ、段階・深度に応じた確率でレアリティを決める。 */
export const dropTable = (depth = 1, elite = false, boss = false) => {
  const d = Math.min(depth - 1, 8);
  if (boss) return [['SR', 70 - d * 5], ['SSR', 27 + d * 3], ['UR', 3 + d * 2]];
  if (elite) return [['R', 50 - d * 4], ['SR', 42], ['SSR', 7.5 + d * 3], ['UR', 0.5 + d]];
  return [['N', 52 - d * 5], ['R', 35], ['SR', 11 + d * 3], ['SSR', 1.8 + d * 1.6], ['UR', 0.2 + d * 0.4]];
};
export function makeItem(base, rar, lv, r = rng(uid())) {
  const b = ITEMS[base];
  const x = RARITY_KEYS[clamp(rank(rar), rank(b.min), rank(b.max))];
  return { id: uid(), base, rar: x, lv, enh: 0, lock: false, subs: rollSubs(x, r), at: Date.now(), isNew: true };
}
export const enhCost = (it) => ({ gold: Math.round(60 * RARITY[it.rar].mult * (1 + it.enh) ** 1.35), stone: Math.ceil((1 + it.enh * 0.7) * (0.6 + RARITY[it.rar].mult * 0.5)) });
export const salvageGain = (it) => Math.round(2 * RARITY[it.rar].mult ** 1.6 + it.enh * RARITY[it.rar].mult * 1.2);
export const slotOf = (it) => ITEMS[it.base].slot;
export const isOn = (it) => S.game.equip[slotOf(it)] === it.id;

export function equip(id) {
  return tx((t) => { const it = S.items.get(id); if (!it) return false; S.game.equip[slotOf(it)] = id; it.isNew = false; t.put('items', it); t.kv('game'); return true; });
}
export function unequip(slot) { tx((t) => { S.game.equip[slot] = null; t.kv('game'); }); }

export function enhance(id, times = 1) {
  return tx((t) => {
    const it = S.items.get(id); let n = 0;
    while (it && n < times && it.enh < RARITY[it.rar].cap) {
      const c = enhCost(it);
      if (S.game.gold < c.gold || S.game.stone < c.stone) break;
      S.game.gold -= c.gold; S.game.stone -= c.stone; it.enh++; n++;
    }
    if (n) { t.put('items', it); t.kv('game'); }
    return n;
  });
}
export const REROLL_COST = 10;
export function reroll(id) {
  return tx((t) => {
    const it = S.items.get(id);
    if (!it || !it.subs.length || S.game.gem < REROLL_COST) return false;
    S.game.gem -= REROLL_COST; it.subs = rollSubs(it.rar, rng(uid())); t.put('items', it); t.kv('game'); return true;
  });
}
export function toggleLock(id) { tx((t) => { const it = S.items.get(id); it.lock = !it.lock; t.put('items', it); }); }
export function salvage(ids) {
  return tx((t) => {
    let gain = 0;
    for (const id of ids) { const it = S.items.get(id); if (!it || it.lock || isOn(it)) continue; gain += salvageGain(it); t.del('items', id); }
    if (gain) { S.game.stone += gain; t.kv('game'); }
    return gain;
  });
}
/** 他の部位を今の装備のままにして、その品に替えたときの戦闘力。 */
export function powerWith(it) {
  const others = equipped().filter((x) => slotOf(x) !== slotOf(it));
  return calcStats(S.game, [...others, it]).power;
}
export function bestSet() {
  const by = Object.fromEntries(Object.keys(SLOTS).map((s) => [s, []]));
  for (const it of S.items.values()) by[slotOf(it)].push(it);
  let cur = { ...S.game.equip };
  const gear = (e) => Object.values(e).filter(Boolean).map((id) => S.items.get(id)).filter(Boolean);
  for (let round = 0; round < 3; round++) for (const s of Object.keys(by)) {
    let best = calcStats(S.game, gear(cur)).power;
    for (const it of by[s]) { const p = calcStats(S.game, gear({ ...cur, [s]: it.id })).power; if (p > best) { best = p; cur = { ...cur, [s]: it.id }; } }
  }
  return cur;
}
export function equipBest() {
  const next = bestSet(); const changed = Object.keys(next).some((s) => next[s] !== S.game.equip[s]);
  if (changed) tx((t) => { S.game.equip = next; t.kv('game'); });
  return changed;
}
