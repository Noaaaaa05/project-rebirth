import { bonuses } from './skills.js';
// 現実の記録とゲームをつなぐ層。記録の保存・任務・報酬・復帰・休養を扱う。
import { S, tx, today, bus } from '../core/store.js';
import { uid, rng, clamp } from '../core/util.js';
import { dow, diffDays, atOf, addDays } from '../core/time.js';
import { HABITS, DAY_TYPES, DIFFICULTY, GENTLE } from '../data/habits.js';
import { FOOD_GROUPS, DRINKS, NIGHT_FOODS } from '../data/foods.js';
import { scaleExp, scaleGold } from './stats.js';
import { claim, touchDay, checkTitles, merge } from './rewards.js';
import { makeItem, dropTable } from './equipment.js';
import { ITEMS } from '../data/items.js';

// ---------------------------------------------------------------- 1日の記録
export function dayDoc(t, day = today()) {
  let d = S.days.get(day);
  if (!d) { d = { day, type: autoType(day), water: 0, done: {}, vals: {}, list: [], swaps: 0 }; S.days.set(day, d); }
  if (!d.list.length) d.list = pickMissions(d);
  t?.put('days', d);
  return d;
}
export const autoType = (day) => (S.settings.restMode ? 'rest' : S.profile.workdays.includes(dow(day)) ? 'work' : 'off');
/** 保存せずに今日の内容を見るだけの版。 */
export function peekDay(day = today()) {
  const d = S.days.get(day);
  if (d?.list?.length) return d;
  const v = { ...(d ?? { day, type: autoType(day), water: 0, done: {}, vals: {}, swaps: 0 }) };
  v.list = pickMissions(v); return v;
}
export const plan = () => {
  if (S.settings.gentle || S.settings.restMode) return GENTLE;
  return DIFFICULTY[S.settings.difficulty];
};
function pool(d) {
  const T = DAY_TYPES[d.type];
  const ok = (k) => !(S.settings.restMode && (k === 'train' || k === 'walk')) && !(k === 'train' && (d.vals.pain ?? 0) >= 4);
  const r = rng('mission' + d.day + d.type);
  return [...T.core, ...r.shuffle(T.pool)].filter(ok);
}
function pickMissions(d) {
  const n = plan().count; const p = pool(d);
  const kept = (d.list ?? []).filter((k) => d.done[k]);
  return [...kept, ...p.filter((k) => !kept.includes(k))].slice(0, Math.max(n, kept.length));
}
export function reshuffle(day = today()) { tx((t) => { const d = dayDoc(t, day); d.list = pickMissions({ ...d }); }); }
export function setDayType(type, day = today()) {
  tx((t) => { const d = dayDoc(t, day); d.type = type; d.list = pickMissions({ ...d }); });
}
/** 未達成の任務を、今日の候補から別のものへ入れ替える(何度でも可)。 */
export function swapMission(key, day = today()) {
  return tx((t) => {
    const d = dayDoc(t, day); const i = d.list.indexOf(key);
    if (i < 0 || d.done[key]) return null;
    const cand = pool(d).filter((k) => !d.list.includes(k) && !d.done[k]);
    if (!cand.length) return null;
    d.swaps++; const next = cand[d.swaps % cand.length]; d.list[i] = next; return next;
  });
}
export const goalOf = (k) => { const g = HABITS[k].goal; return g ? g[S.settings.gentle || S.settings.restMode ? 'easy' : S.settings.difficulty] : 0; };

// ---------------------------------------------------------------- 習慣の達成
/** 1日1習慣につき一度だけ報酬。任務に入っていない行動にも控えめな報酬を付ける。 */
export function achieve(t, key, day = today()) {
  const d = dayDoc(t, day); const h = HABITS[key];
  const listed = d.list.includes(key);
  const first = !d.done[key];
  d.done[key] = d.done[key] || Date.now();
  t.put('days', d);
  touchDay(t, day);
  const k = `habit/${day}/${key}`;
  if (S.ledger.has(k)) { checkTitles(t); return null; }
  S.game.habits[key] = (S.game.habits[key] ?? 0) + 1;
  const m = listed ? plan().mult : 0.4; const lv = S.game.lv;
  const r = claim(t, k, { exp: scaleExp(h.exp * m, lv) * (1 + bonuses().stats.xp), gold: scaleGold(h.gold * m, lv), gem: listed ? h.gem ?? 0 : 0, stone: (h.stone ?? 0) + (listed ? 1 : 0), bless: 2 });
  checkTitles(t);
  if (r) t.emit('habit', { key, reward: r, listed, first });
  return r;
}
export const doneCount = (d = peekDay()) => d.list.filter((k) => d.done[k]).length;
export const chestNeed = (d = peekDay()) => Math.min(3, d.list.length);
export const chestState = (d = peekDay()) => (S.ledger.has('chest/' + d.day) ? 'taken' : doneCount(d) >= chestNeed(d) ? 'ready' : 'locked');
export function openDailyChest() {
  return tx((t) => {
    const d = dayDoc(t); if (chestState(d) !== 'ready') return null;
    const r = rng('chest' + d.day + S.meta.createdAt); const lv = S.game.lv;
    const tier = r.weighted([['wood', 62], ['silver', 28], ['gold', 9], ['star', 1]]);
    const k = { wood: 1, silver: 1.6, gold: 2.8, star: 6 }[tier];
    const items = [];
    if (tier !== 'wood' || r() < 0.45) items.push(randomItem(r, Math.max(1, lv), dropTable(tier === 'star' ? 6 : tier === 'gold' ? 3 : 1, tier !== 'wood')));
    S.game.count.chest++;
    const out = claim(t, 'chest/' + d.day, { exp: scaleExp(40 * k, lv), gold: scaleGold(120 * k, lv), gem: Math.round(r.int(4, 8) * k), stone: Math.round(r.int(3, 6) * k), bless: 2, items });
    checkTitles(t);
    return out && { ...out, tier };
  });
}
export function randomItem(r, lv, table) {
  const rar = r.weighted(table);
  const order = Object.keys({ N: 0, R: 0, SR: 0, SSR: 0, UR: 0 }); const i = order.indexOf(rar);
  const ok = Object.keys(ITEMS).filter((k) => order.indexOf(ITEMS[k].min) <= i && order.indexOf(ITEMS[k].max) >= i);
  return makeItem(r.pick(ok), rar, lv, r);
}

export function check(key) { return tx((t) => achieve(t, key)); }
/** 押し間違えた印を外す。受け取った報酬は減らない。 */
export function uncheck(key, day = today()) { tx((t) => { const d = dayDoc(t, day); delete d.done[key]; t.put('days', d); }); }
export function addWater(n = 1, day = today()) {
  return tx((t) => {
    const d = dayDoc(t, day); d.water = clamp((d.water ?? 0) + n, 0, 30); touchDay(t, day);
    return d.water >= goalOf('water') && !d.done.water ? achieve(t, 'water', day) : null;
  });
}
/** 歩数・睡眠・体調などの値つき記録。 */
export function logValue(key, vals, day = today()) {
  return tx((t) => {
    const d = dayDoc(t, day); Object.assign(d.vals, vals); t.put('days', d);
    if (key === 'walk' && (d.vals.walk ?? 0) < goalOf('walk')) { touchDay(t, day); return null; }
    const r = achieve(t, key, day);
    if (vals.pain >= 4 && d.list.includes('train') && !d.done.train) d.list = pickMissions({ ...d });
    return r;
  });
}

// ---------------------------------------------------------------- 体重
export function saveWeight(rec) {
  return tx((t) => {
    const old = rec.id ? S.weights.get(rec.id) : [...S.weights.values()].find((w) => w.day === rec.day);
    const row = { id: old?.id ?? uid(), day: rec.day, at: old?.at ?? Date.now(), kg: rec.kg, fat: rec.fat ?? null, waist: rec.waist ?? null, muscle: rec.muscle ?? null, memo: rec.memo ?? '' };
    if (rec.id && old && old.day !== rec.day) for (const w of S.weights.values()) if (w.day === rec.day && w.id !== rec.id) t.del('weights', w.id);
    t.put('weights', row);
    return { row, reward: rec.day === today() ? achieve(t, 'weigh') : (touchDay(t), null) };
  });
}
export const deleteRow = (store, id) => tx((t) => t.del(store, id));
export const weightList = () => [...S.weights.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
export const latestWeight = () => weightList().at(-1) ?? null;
/** 末日から遡って n 日ぶんの平均。 */
export function avg(list, day, n) {
  const from = addDays(day, -n + 1); const v = list.filter((w) => w.day >= from && w.day <= day);
  return v.length ? v.reduce((s, w) => s + w.kg, 0) / v.length : null;
}
export const bmi = (kg, cm) => (kg && cm ? kg / (cm / 100) ** 2 : null);
/** 直近2週間の平均どうしを比べ、週1%を超える減り方ならやさしく知らせる。 */
export function paceNote(list = weightList()) {
  const last = list.at(-1); if (!last) return null;
  const a = avg(list, last.day, 7); const b = avg(list, addDays(last.day, -7), 7);
  const n = list.filter((w) => w.day > addDays(last.day, -14)).length;
  if (!a || !b || n < 6) return null;
  return (b - a) / b > 0.012 ? '減り方がやや速めです。食事の量や体調をふり返ってみてください。だるさや立ちくらみがあるときは、量を戻して医療機関にも相談を。' : null;
}

// ---------------------------------------------------------------- 食事
const TAGS = new Map([...FOOD_GROUPS.flatMap((g) => g.items), ...DRINKS].map(([n, t]) => [n, t ?? '']));
for (const f of NIGHT_FOODS) if (!TAGS.has(f.name)) TAGS.set(f.name, f.tag);
export const tagOf = (name) => S.foods.get('f:' + name)?.tag ?? TAGS.get(name) ?? '';
export function saveMeal(m, { prepared = false } = {}) {
  return tx((t) => {
    const old = m.id ? S.meals.get(m.id) : null;
    const row = { id: old?.id ?? uid(), day: m.day, at: m.at, kind: m.kind, items: m.items, drinks: m.drinks ?? [], kcal: m.kcal ?? null, protein: m.protein ?? null, hunger: m.hunger ?? null, full: m.full ?? null, memo: m.memo ?? '' };
    t.put('meals', row);
    for (const n of [...row.items, ...row.drinks]) { // よく使う順に並べるための回数
      const f = S.foods.get('f:' + n) ?? { id: 'f:' + n, name: n, tag: TAGS.get(n) ?? '', drink: row.drinks.includes(n), n: 0, custom: !TAGS.has(n) };
      if (!old) { f.n++; f.last = Date.now(); } t.put('foods', f);
    }
    if (old || row.day !== today()) { touchDay(t); return { row, rewards: [] }; }
    const rs = [achieve(t, 'meal')];
    const tags = [...row.items, ...row.drinks].map(tagOf).join('');
    if (tags.includes('v')) rs.push(achieve(t, 'veg'));
    if (tags.includes('p')) rs.push(achieve(t, 'protein'));
    if (tags.includes('n')) rs.push(achieve(t, 'nosugar'));
    if (row.hunger != null) rs.push(achieve(t, 'hunger'));
    if (row.kind === 'night') {
      S.game.count.night++;
      const lv = S.game.lv;
      rs.push(claim(t, 'night/' + row.day, { exp: scaleExp(26, lv), gold: scaleGold(40, lv), gem: 2, bless: 1 }));
      const p = S.pantry.plan;
      if (prepared || (p?.day === row.day && p.items.some((x) => row.items.includes(x)))) rs.push(claim(t, 'nightplan/' + row.day, { exp: scaleExp(24, lv), gold: scaleGold(40, lv), stone: 2 }));
      checkTitles(t);
    }
    return { row, rewards: rs.filter(Boolean) };
  });
}
export const mealsOf = (day) => [...S.meals.values()].filter((m) => m.day === day).sort((a, b) => a.at - b.at);
export const recentMeals = (n = 8) => [...S.meals.values()].sort((a, b) => b.at - a.at).slice(0, n);
export const lastMeal = (now = Date.now()) => [...S.meals.values()].filter((m) => m.at <= now + 60e3).sort((a, b) => b.at - a.at)[0] ?? null;
export function guessKind(ts = Date.now()) {
  const h = new Date(ts + 9 * 3600e3).getUTCHours();
  return h >= 4 && h < 10 ? 'breakfast' : h < 4 || h >= 22 ? 'night' : h < 15 ? 'lunch' : h < 17 ? 'snack' : 'dinner';
}
export const favorites = () => [...S.foods.values()].filter((f) => f.id.startsWith('set:')).sort((a, b) => (b.last ?? 0) - (a.last ?? 0));
export function saveFavorite(name, m) { return tx((t) => t.put('foods', { id: 'set:' + uid(), name, items: m.items, drinks: m.drinks ?? [], kind: m.kind, kcal: m.kcal ?? null, protein: m.protein ?? null, last: Date.now() })); }
export const topFoods = (drink, n = 10) => [...S.foods.values()].filter((f) => f.id.startsWith('f:') && !!f.drink === drink).sort((a, b) => b.n - a.n).slice(0, n);

// ---------------------------------------------------------------- 夜食・食料庫
export function planNight(items) {
  return tx((t) => {
    S.pantry.plan = { day: today(), items }; t.kv('pantry');
    if (!items.length) return null;
    if (!S.ledger.has(`habit/${today()}/prep`)) S.game.count.prep++;
    return achieve(t, 'prep');
  });
}
export function setStock(name, n) {
  tx((t) => {
    const s = S.pantry.stock; const i = s.findIndex((x) => x.name === name);
    if (n <= 0) { if (i >= 0) s.splice(i, 1); } else if (i >= 0) s[i].n = n; else s.push({ name, n });
    t.kv('pantry');
  });
}
export const nightGapHours = () => {
  const m = (s) => { const [h, mi] = s.split(':').map(Number); return h * 60 + mi; };
  const g = m(S.profile.bed) - m(S.profile.dinner); return Math.round(((g + 1440) % 1440) / 6) / 10;
};

// ---------------------------------------------------------------- 起動時の点検: 復帰・加護・14日目の提案
export function onOpen() {
  const g = S.game; const day = today(); const out = { back: null, offerGentle: false, newDay: false };
  tx((t) => {
    if (g.blessDay !== day) { if (day > (g.blessDay || '')) { g.bless += 3; out.newDay = true; } g.blessDay = day; t.kv('game'); }
    const away = g.lastActive ? diffDays(g.lastActive, day) : 0;
    if (away >= 3 && !S.ledger.has('back/' + day)) {
      // 不在の間も主人公は旅を続けていた、という形の贈り物。空けた日数で損得が出ないよう上限は低め
      const k = Math.min(away, 7); g.count.back++;
      const reward = claim(t, 'back/' + day, { exp: scaleExp(30 + 18 * k, g.lv), gold: scaleGold(80 + 40 * k, g.lv), gem: 10, stone: 4 + k, bless: 6 });
      checkTitles(t); out.back = { away, reward };
    }
  });
  const since = S.profile.startDay && day >= S.profile.startDay ? diffDays(S.profile.startDay, day) : 0;
  out.offerGentle = !S.settings.gentle && !S.settings.restMode && S.settings.difficulty !== 'easy' && (g.active >= 14 || since >= 14) && !S.ledger.has('offer/gentle14');
  return out;
}
export const markOffer = (k) => tx((t) => t.put('ledger', { k: 'offer/' + k, at: Date.now() }));
export { merge, bus, atOf };
