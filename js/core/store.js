// ゲーム全体の状態。変更は必ず tx() を通す。
// tx() はメモリを書き換えると同時に、関係する行をまとめて1トランザクションで保存する。
// 「記録・報酬・受取済みの印」が必ず一緒に保存されるので、途中で落ちても報酬だけ二重になることがない。
import { STORES, KEY, readAll, write, snap } from './db.js';
import { normalize, migrate, SCHEMA } from './schema.js';
import { Bus, clone } from './util.js';
import { lifeDay } from './time.js';

export const bus = new Bus();
export const S = { meta: null, profile: null, settings: null, game: null, pantry: null, weights: new Map(), meals: new Map(), days: new Map(), ledger: new Map(), foods: new Map(), items: new Map() };
const KV = ['meta', 'profile', 'settings', 'game', 'pantry'];
const ROWS = STORES.filter((s) => s !== 'kv');

let queue = Promise.resolve();
let failed = false;
export const saveState = { pending: 0, error: null, at: 0 };

export const today = () => lifeDay(Date.now(), S.settings?.boundary ?? 4);

export async function load() {
  const raw = await readAll();
  const isNew = !raw.kv.length;
  if (!isNew) {
    const before = clone(raw);
    const m = migrate(raw);
    if (m.changed) {
      await keep('migrate', before);
      await write([...ROWS.flatMap((s) => [['clear', s], ...raw[s].map((r) => ['put', s, r])]), ...raw.kv.map((r) => ['put', 'kv', r])]);
    }
  }
  adopt(raw);
  return { isNew };
}
function adopt(raw) {
  Object.assign(S, normalize(raw));
  for (const s of ROWS) S[s] = new Map((raw[s] ?? []).map((r) => [r[KEY[s]], r]));
}

class Tx {
  ops = new Map();
  events = [];
  kv(...keys) { for (const k of keys) this.ops.set('kv/' + k, ['put', 'kv', k]); return this; }
  put(s, row) { S[s].set(row[KEY[s]], row); this.ops.set(s + '/' + row[KEY[s]], ['put', s, row]); return row; }
  del(s, id) { S[s].delete(id); this.ops.set(s + '/' + id, ['del', s, id]); }
  emit(k, v) { this.events.push([k, v]); }
}
/** fn の中で S を書き換え、t.kv / t.put / t.del で保存対象を伝える。返り値は fn の返り値。 */
export function tx(fn) {
  const t = new Tx();
  const out = fn(t);
  if (t.ops.size) flush([...t.ops.values()]);
  for (const [k, v] of t.events) bus.emit(k, v);
  bus.emit('change', t);
  return out;
}
const pack = (ops) => ops.map(([op, s, v]) => (s === 'kv' ? ['put', 'kv', { k: v, v: clone(S[v]) }] : [op, s, op === 'put' ? clone(v) : v]));

function flush(ops) {
  const job = pack(ops);
  saveState.pending++;
  queue = queue.then(async () => {
    try {
      await write(failed ? everything() : job); // 直前に失敗していたら、全体を書き直して追いつく
      failed = false; saveState.error = null; saveState.at = Date.now();
    } catch (e) {
      failed = true; saveState.error = e;
      bus.emit('save-error', e);
    } finally { saveState.pending--; bus.emit('saved', saveState); }
  });
  return queue;
}
const everything = () => pack([...KV.map((k) => ['put', 'kv', k]), ...ROWS.flatMap((s) => [...S[s].values()].map((r) => ['put', s, r]))]);
export const settled = () => queue;
export const retrySave = () => flush([['put', 'kv', 'meta']]);

/** 現在の全データを素のオブジェクトにする(バックアップ・控え用)。 */
export function dump() {
  const d = { kv: KV.map((k) => ({ k, v: clone(S[k]) })) };
  for (const s of ROWS) d[s] = clone([...S[s].values()]);
  return d;
}
/** 全データを差し替える。書き込みは1トランザクションなので、失敗すれば元のまま残る。 */
export async function replaceAll(raw) {
  await queue;
  const next = clone(raw);
  migrate(next);
  await write([['clear', 'kv'], ...ROWS.map((s) => ['clear', s]), ...STORES.flatMap((s) => (next[s] ?? []).map((r) => ['put', s, r]))]);
  adopt(next);
  bus.emit('replaced');
}

/** すべて消す。利用者が2回確認したときだけ呼ぶ。 */
export async function wipe() { await queue; await write(STORES.map((s) => ['clear', s])); await snap.clear(); }

// ---------------------------------------------------------------- 自動の控え
const LIMIT = { daily: 7, weekly: 5, import: 3, migrate: 3, manual: 3 };
export async function keep(reason, data = dump()) {
  const at = Date.now();
  const row = { id: `${reason}-${at}`, reason, at, schema: SCHEMA, data };
  await snap.put(row);
  const all = (await snap.all()).filter((s) => s.reason === reason).sort((a, b) => b.at - a.at);
  for (const s of all.slice(LIMIT[reason] ?? 3)) await snap.del(s.id);
  return row;
}
/** 1日1回、その日の最初に控えを取る。週に1回はさらに長く残す。 */
export async function dailyKeep() {
  if (!S.profile.ready) return;
  const all = await snap.all();
  const day = today();
  if (!all.some((s) => s.reason === 'daily' && lifeDay(s.at, S.settings.boundary) === day)) await keep('daily');
  const w = all.filter((s) => s.reason === 'weekly').sort((a, b) => b.at - a.at)[0];
  if (!w || Date.now() - w.at > 6.5 * 864e5) await keep('weekly');
}
