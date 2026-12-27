// バックアップの書き出し・読み込み・控えからの復元(画面側)
import { $, el } from './dom.js';
import { sheet, ask } from './sheet.js';
import { icon } from './icons.js';
import { S, tx } from '../core/store.js';
import { exportFile, inspect, restore, listKept } from '../core/backup.js';
import { say, warn, toast } from './show.js';
import { esc, fmt } from '../core/util.js';
import { jst } from '../core/time.js';
import { sfx, applyVolume } from '../audio/sound.js';
import { app, go } from './app.js';
const when = (ts) => { const d = jst(ts); return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${d.getUTCHours()}時${String(d.getUTCMinutes()).padStart(2, '0')}分`; };
export { when };
export async function doExport() {
  try { const r = await exportFile(); if (r.ok) { sfx('record'); toast('<b>バックアップを書き出した</b><span>健康の記録が入っています。人に渡さず、自分だけの場所に保管してください</span>', { ic: 'save', ms: 5200 }); } return r.ok; } catch (e) { warn('書き出せませんでした。端末の空き容量を確認してから、もう一度お試しください'); console.error(e); return false; }
}
/** ファイルを選ぶ → 検査 → 内容を見せて確認 → 復元 */
export function pickBackup() {
  const i = el('<input type="file" accept=".json,application/json,text/plain" hidden>'); document.body.append(i);
  i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; if (f.size > 80e6) { warn('ファイルが大きすぎます。書き出したJSONファイルを選んでください'); return; } let v; try { v = inspect(await f.text()); } catch (e) { warn(e.message); return; } confirmRestore(v); };
  i.addEventListener('cancel', () => i.remove()); i.click();
}
async function confirmRestore(v) {
  const s = v.summary; const has = S.profile.ready;
  const ok = await sheet({ title: 'このデータを復元しますか', cls: 'ask', body: `${v.damaged ? `<div class="advice"><p>書き出したあとに中身が変わった形跡があります。心当たりがなければ、別のバックアップを使ってください。</p></div>` : ''}<dl class="sum"><div><dt>名前</dt><dd>${esc(s.name)}</dd></div><div><dt>レベル</dt><dd class="num">${fmt(s.lv)}</dd></div><div><dt>累計の記録</dt><dd><span class="num">${s.active}</span>日</dd></div><div><dt>体重 / 食事</dt><dd><span class="num">${s.weights}</span>件 / <span class="num">${s.meals}</span>件</dd></div>${v.exportedAt ? `<div><dt>書き出した日時</dt><dd>${when(Date.parse(v.exportedAt))}</dd></div>` : ''}</dl>${has ? `<p class="lead">今のデータ（Lv${S.game.lv}、累計${S.game.active}日）と置き換わります。今のデータは自動の控えに残すので、あとから戻せます。</p>` : ''}`, foot: '<button class="btn ghost" data-v="0">やめる</button><button class="btn main" data-v="1">復元する</button>', mount: (n, close) => n.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => close(b.dataset.v === '1'); }) });
  if (!ok) return; await runRestore(v.raw);
}
async function runRestore(raw) {
  try { await restore(raw); applyVolume(); app.stage.setLight(S.settings.light); sfx('record'); await go(S.profile.ready ? 'home' : 'title'); toast('<b>復元した</b><span>続きから遊べます</span>', { ic: 'check', cls: 'gold' }); } catch (e) { console.error(e); warn('復元できませんでした。今のデータはそのまま残っています'); }
}
const WHY = { daily: '毎日の控え', weekly: '毎週の控え', import: '復元する前の控え', migrate: '更新する前の控え', manual: '手動の控え' };
export async function keptSheet() {
  let l = []; try { l = await listKept(); } catch { warn('控えを読み込めませんでした'); return; }
  await sheet({ title: '自動の控えから戻す', cls: 'tall', body: `<p class="lead">1日1回、本体とは別の場所に控えを取っています。端末やブラウザのデータを消すと控えも消えるため、バックアップの書き出しも併用してください。</p><div class="rows">${l.map((s, i) => `<button class="row" data-i="${i}"><span class="rt"><b>${when(s.at)}</b><small>${WHY[s.reason] ?? s.reason}　Lv${s.lv}　累計${s.active}日</small></span>${icon('right', 'go')}</button>`).join('') || '<p class="hint">控えはまだありません。</p>'}</div>`, mount: (n, close) => n.addEventListener('click', async (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const s = l[b.dataset.i]; close(); if (await ask({ title: 'この控えに戻す', text: `${when(s.at)}の状態に戻します。今のデータも控えに残します。`, ok: '戻す' })) runRestore(s.raw); }) });
}
export { $, tx, say };
