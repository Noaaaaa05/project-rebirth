// ブラウザなしでロジックを試すための初期化。保存先(IndexedDB)は使わず、メモリだけで動かす。
import { S } from '../js/core/store.js';
import { DEFAULTS } from '../js/core/schema.js';
export function fresh(over = {}) {
  for (const k of Object.keys(DEFAULTS)) S[k] = DEFAULTS[k]();
  for (const k of ['weights', 'meals', 'days', 'ledger', 'foods', 'items']) S[k] = new Map();
  Object.assign(S.profile, { name: 'テスト', height: 170, ready: true, workdays: [2, 4] }, over.profile);
  Object.assign(S.settings, over.settings);
  return S;
}
export function setClock(iso) { const t = Date.parse(iso); Date.now = () => t; return t; }
