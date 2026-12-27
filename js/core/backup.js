// JSON バックアップの書き出しと読み込み。通信は一切しない。
import { STORES, KEY, snap } from './db.js';
import { S, dump, replaceAll, keep, settled, tx } from './store.js';
import { SCHEMA } from './schema.js';
import { digest } from './util.js';
import { jst } from './time.js';

export function build() {
  const data = dump();
  const body = JSON.stringify(data);
  return JSON.stringify({ app: 'project-rebirth', format: 1, schema: SCHEMA, exportedAt: new Date().toISOString(), check: digest(body), data });
}
export function fileName() {
  const d = jst(Date.now()).toISOString();
  return `rebirth-backup-${d.slice(0, 10).replaceAll('-', '')}-${d.slice(11, 16).replace(':', '')}.json`;
}
/** 共有シートが使える端末(iPhone)では「ファイルに保存」へ、それ以外はダウンロード。 */
export async function exportFile() {
  await settled();
  const text = build(); const name = fileName();
  const file = new File([text], name, { type: 'application/json' });
  let how = 'download';
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); how = 'share'; } catch (e) {
      if (e.name === 'AbortError') return { ok: false, cancelled: true };
      how = 'download';
    }
  }
  if (how === 'download') {
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30e3);
  }
  tx((t) => { S.meta.lastBackupAt = Date.now(); t.kv('meta'); });
  return { ok: true, how, name };
}

const fail = (m) => { throw new Error(m); };
/** 読み込む前の検査。問題があれば理由つきで止め、今のデータには触れない。 */
export function inspect(text) {
  let j;
  try { j = JSON.parse(text); } catch { fail('ファイルを読み取れませんでした。書き出したJSONファイルを選んでください'); }
  if (j?.app !== 'project-rebirth' || !j.data) fail('このゲームのバックアップではないようです');
  if (j.schema > SCHEMA) fail('新しいバージョンのバックアップです。先にアプリを更新してください');
  for (const s of STORES) {
    if (j.data[s] === undefined) j.data[s] = [];
    if (!Array.isArray(j.data[s]) || j.data[s].some((r) => r == null || r[KEY[s]] === undefined)) fail('データの一部が壊れているため読み込めません。別のバックアップを選んでください');
  }
  const kv = Object.fromEntries(j.data.kv.map((r) => [r.k, r.v]));
  if (!kv.profile || !kv.game) fail('主人公のデータが見つかりません。別のバックアップを選んでください');
  const damaged = j.check !== undefined && digest(JSON.stringify(j.data)) !== j.check;
  return {
    raw: j.data, damaged, exportedAt: j.exportedAt,
    summary: { name: kv.profile.name, lv: kv.game.lv, active: kv.game.active, weights: j.data.weights.length, meals: j.data.meals.length, days: j.data.days.length, items: j.data.items.length },
  };
}
export async function restore(raw) {
  if (S.profile?.ready) await keep('import'); // 読み込み前の状態へ戻れるように
  await replaceAll(raw);
}
export async function listKept() {
  return (await snap.all()).sort((a, b) => b.at - a.at).map((s) => {
    const kv = Object.fromEntries(s.data.kv.map((r) => [r.k, r.v]));
    return { id: s.id, at: s.at, reason: s.reason, lv: kv.game?.lv ?? 1, active: kv.game?.active ?? 0, raw: s.data };
  });
}
