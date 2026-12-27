import { S, today, tx } from '../core/store.js';
import { rng, uid } from '../core/util.js';
import { ITEMS, SLOTS, RARITY_KEYS } from '../data/items.js';
import { makeItem } from './equipment.js';

export const rates = [40, 35, 17, 6, 1.5, 0.3, 0.12, 0.05, 0.02, 0.01];
export const ceiling = 20;
const daily = () => 'summon/' + today();
export const cost = count => (count - Number(!S.ledger.has(daily()))) * 5;
export const pool = (slot, rank) => Object.keys(ITEMS).filter(k => {
  const it = ITEMS[k];
  return it.slot === slot && rank >= RARITY_KEYS.indexOf(it.min) && rank <= RARITY_KEYS.indexOf(it.max);
});
export function summon(slot, count, expectedCost, r = rng(uid())) {
  const g = S.game, price = cost(count);
  if (!Object.hasOwn(SLOTS, slot) || ![1, 10].includes(count) || price !== expectedCost || price > g.gem) return null;
  const day = today();
  return tx(t => {
    if (!S.ledger.has(daily())) t.put('ledger', { k: daily(), at: Date.now() });
    g.gem -= price;
    const results = [];
    for (let i = 0; i < count; i++) {
      const roll = r.weighted(rates.map((v, j) => [j, v]));
      const guaranteed = g.pity === ceiling - 1;
      const rank = guaranteed ? Math.max(3, roll) : roll;
      g.pity = rank >= 3 ? 0 : g.pity + 1;
      const base = r.pick(pool(slot, rank)), rar = RARITY_KEYS[rank];
      const item = makeItem(base, rar, g.lv, r);
      t.put('items', item);
      const duplicate = g.collection.includes(base);
      if (duplicate) g.stone += 2;
      else g.collection.push(base);
      g.pulls.unshift({ day, base, rar });
      results.push({ item, duplicate, guaranteed, promoted: rank > roll });
    }
    g.pulls.length = Math.min(100, g.pulls.length);
    t.kv('game');
    return results;
  });
}
