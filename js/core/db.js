// IndexedDB の薄い包み。本体(project-rebirth)と、控え専用(project-rebirth-vault)を
// 別データベースに分け、片方が壊れてももう片方から戻せるようにする。
export const STORES = ['kv', 'weights', 'meals', 'days', 'ledger', 'foods', 'items'];
export const KEY = { kv: 'k', weights: 'id', meals: 'id', days: 'day', ledger: 'k', foods: 'id', items: 'id' };

const req = (r) => new Promise((ok, ng) => { r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); });
const done = (tx) => new Promise((ok, ng) => { tx.oncomplete = () => ok(); tx.onabort = () => ng(tx.error ?? new Error('保存が中断されました')); tx.onerror = () => {}; });

class DB {
  constructor(name, version, upgrade) { this.name = name; this.version = version; this.upgrade = upgrade; this.db = null; }
  async open() {
    if (this.db) return this.db;
    const r = indexedDB.open(this.name, this.version);
    r.onupgradeneeded = (e) => this.upgrade(r.result, e.oldVersion, r.transaction);
    this.db = await new Promise((ok, ng) => {
      r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error);
      r.onblocked = () => ng(new Error('別の画面でゲームが開かれています。ほかの画面を閉じてから開き直してください'));
    });
    this.db.onclose = () => { this.db = null; };
    this.db.onversionchange = () => { this.db.close(); this.db = null; };
    return this.db;
  }
  /** iOS は復帰時に接続が切れることがあるため、一度だけ開き直して再試行する。 */
  async run(stores, mode, fn) {
    for (let i = 0; ; i++) {
      try {
        const db = await this.open();
        const tx = db.transaction(stores, mode, mode === 'readwrite' ? { durability: 'strict' } : undefined);
        const fin = done(tx);
        fin.catch(() => {});
        const out = fn(tx);
        const v = await out;
        await fin;
        return v;
      } catch (e) {
        try { this.db?.close(); } catch { /* 既に閉じている */ }
        this.db = null;
        if (i >= 1 || e?.name === 'QuotaExceededError') throw e;
      }
    }
  }
}

export const main = new DB('project-rebirth', 1, (db) => {
  for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: KEY[s] });
});
export const vault = new DB('project-rebirth-vault', 1, (db) => {
  if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots', { keyPath: 'id' });
});

export async function readAll() {
  return main.run(STORES, 'readonly', async (tx) => {
    const rows = await Promise.all(STORES.map((s) => req(tx.objectStore(s).getAll())));
    return Object.fromEntries(STORES.map((s, i) => [s, rows[i]]));
  });
}
/** ops: [['put','meals',obj],['del','meals',id],['clear','meals']]。すべて1つのトランザクションで成否が揃う。 */
export function write(ops) {
  const stores = [...new Set(ops.map((o) => o[1]))];
  return main.run(stores, 'readwrite', (tx) => {
    for (const [op, s, v] of ops) {
      const st = tx.objectStore(s);
      if (op === 'put') st.put(v); else if (op === 'del') st.delete(v); else st.clear();
    }
  });
}
export const snap = {
  put: (s) => vault.run(['snapshots'], 'readwrite', (tx) => { tx.objectStore('snapshots').put(s); }),
  del: (id) => vault.run(['snapshots'], 'readwrite', (tx) => { tx.objectStore('snapshots').delete(id); }),
  all: () => vault.run(['snapshots'], 'readonly', (tx) => req(tx.objectStore('snapshots').getAll())),
  clear: () => vault.run(['snapshots'], 'readwrite', (tx) => { tx.objectStore('snapshots').clear(); }),
};
