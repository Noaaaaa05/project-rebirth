// セーブデータの版管理。
// 形を変えるときは SCHEMA を1つ上げ、MIGRATIONS に「旧→新」を1件足す。既存の移行処理は書き換えない。
export const SCHEMA = 1;

/** data = { kv:[{k,v}], weights:[], meals:[], days:[], ledger:[], foods:[], items:[] } を受け取り、直接書き換える。 */
export const MIGRATIONS = {
  // 2: (data) => { ... },   // 版1 → 版2
};

export const DEFAULTS = {
  meta: () => ({ schema: SCHEMA, createdAt: Date.now(), lastBackupAt: 0, backupNagDay: '' }),
  profile: () => ({ name: '', age: null, height: null, goal1: null, goal2: null, ideal: '', workdays: [], dinner: '19:00', bed: '24:00', care: [], place: 'home', startDay: '', ready: false }),
  settings: () => ({ boundary: 4, difficulty: 'normal', gentle: false, restMode: false, sfx: 0.7, bgm: 0.35, light: false, skipFx: false, haptic: true, showWeight: true, autoSalvage: 'off' }),
  game: () => ({
    lv: 1, exp: 0, gold: 0, gem: 0, stone: 0, bless: 3, blessDay: '',
    learned: [], legacySP: 0, rebirths: 0, gifts: [], pity: 0, pulls: [], collection: [],
    habits: {}, active: 0, lastActive: '', equip: { weapon: null, armor: null, acc: null },
    title: 't_ash', titles: ['t_ash'], cleared: {}, depth: 1, maxDepth: 1, form: 1, story: [],
    count: { battle: 0, win: 0, lose: 0, elite: 0, boss: 0, chest: 0, night: 0, prep: 0, back: 0, rest: 0, break: 0, ult: 0 },
    auto: true, speed: 1, seen: {},
  }),
  pantry: () => ({ stock: [], plan: null }),
};
const KV = ['meta', 'profile', 'settings', 'game', 'pantry'];

/** 足りない項目だけを初期値で補う(古いセーブに新項目が増えても壊れない)。 */
export function fill(def, val) {
  if (val === undefined || val === null) return def;
  if (Array.isArray(def) || typeof def !== 'object' || def === null) return val;
  const out = { ...val };
  for (const k of Object.keys(def)) out[k] = k in val ? fill(def[k], val[k]) : def[k];
  return out;
}
export function normalize(raw) {
  const kv = Object.fromEntries((raw.kv ?? []).map((r) => [r.k, r.v]));
  const out = {};
  for (const k of KV) out[k] = fill(DEFAULTS[k](), kv[k]);
  return out;
}
export function migrate(raw) {
  const meta = raw.kv?.find((r) => r.k === 'meta');
  let v = meta?.v?.schema ?? 1;
  if (v > SCHEMA) throw Object.assign(new Error('このデータは新しいバージョンで作られています。アプリを更新してから読み込んでください'), { code: 'NEWER' });
  const from = v;
  while (v < SCHEMA) { MIGRATIONS[v + 1]?.(raw); v++; }
  if (meta) meta.v.schema = SCHEMA;
  return { from, changed: from !== SCHEMA };
}
