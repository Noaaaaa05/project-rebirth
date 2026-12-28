// 起動と見張り役: 読み込み → 場面の用意 → タイトル。日付の変わり目・保存失敗・多重起動もここで受け持つ。
import { $, el, on } from './ui/dom.js';
import { app, go, refresh } from './ui/app.js';
import { Stage } from './gfx/stage.js';
import { TitleScene, HomeScene, CampScene, BattleScene } from './gfx/scenes.js';
import { S, bus, load, today, dailyKeep, retrySave, settled, tx } from './core/store.js';
import { onOpen, markOffer } from './game/life.js';
import { applyVolume, unlock, sfx } from './audio/sound.js';
import { toast, warn, enqueue, showReward, say } from './ui/show.js';
import { sheet, sheetOpen } from './ui/sheet.js';
import { icon } from './ui/icons.js';
import { diffDays } from './core/time.js';
import { doExport } from './ui/save.js';
import './ui/screens/title.js'; import './ui/screens/intro.js'; import './ui/screens/home.js'; import './ui/screens/hunger.js'; import './ui/screens/adventure.js'; import './ui/screens/battle.js'; import './ui/screens/grow.js'; import './ui/screens/records.js'; import './ui/screens/menu.js';

const fatal = (t, d = '') => { $('#layers').append(el(`<div class="fatal"><p><b>${t}</b><br>${d}</p><button class="btn main">もう一度開く</button></div>`)); $('.fatal .btn').onclick = () => location.reload(); };

async function boot() {
  try { await load(); } catch (e) { console.error(e); fatal(e.code === 'NEWER' ? 'アプリの更新が必要です' : 'セーブデータを開けませんでした', e.code === 'NEWER' ? e.message : 'ほかの画面で開いていたら閉じてください。プライベートブラウズでは保存できないため、通常の画面で開いてください。'); return; }
  const c = $('#stage'); try { app.stage = new Stage(c); } catch (e) { console.error(e); fatal('画面の描画を始められませんでした', '端末を再起動するか、ブラウザを最新の版に更新してください。'); return; }
  const st = app.stage; st.setLight(S.settings.light); st.add('title', new TitleScene(st)); st.add('home', new HomeScene(st)); st.add('camp', new CampScene(st)); st.add('battle', () => new BattleScene(st));
  app.day = today(); await go('title'); $('#app').classList.add('ready');
  st.gl.load(`hero/front${S.game.form}`); st.gl.load('bg/home'); // タイトルを見ている間に次の場面を用意する
  watch(); worker();
}
// ---------------------------------------------------------------- 日々の来訪: 加護・復帰・14日目の提案・バックアップの案内
let greeted = '';
export async function greet() {
  if (!S.profile.ready || greeted === today()) return; greeted = today(); const r = onOpen();
  if (r.back) enqueue(() => showReward({ title: 'おかえりなさい', text: `あなたが離れていた${r.back.away}日の間も、灯は消えていませんでした。旅の土産を受け取ってください。`, reward: r.back.reward }));
  else if (r.newDay && S.game.active > 0) setTimeout(() => toast('<b>新しい日の加護を3つ得た</b><span>加護がある間は、戦闘の報酬が2倍になります</span>', { ic: 'bless', cls: 'gold', ms: 3600 }), 900);
  if (r.offerGentle) enqueue(gentle14); else if (S.game.active >= 3 && Date.now() - Math.max(S.meta.lastBackupAt, S.meta.createdAt) > 7 * 864e5 && S.meta.backupNagDay !== today() && (!S.meta.backupNagDay || diffDays(S.meta.backupNagDay, today()) >= 7)) enqueue(nagBackup);
  dailyKeep().catch((e) => console.warn('控えを取れませんでした', e));
}
const gentle14 = () => sheet({ title: '歩幅をゆるめますか', cls: 'ask', body: '<p class="lead">2週目を過ぎると、疲れや忙しさで続けにくくなることがよくあります。任務を1日2つに減らす「灯火モード」に切り替えられます。</p><p class="hint">報酬の合計はほとんど変わりません。いつでもメニューの「任務の量と休み方」で戻せます。</p>', foot: '<button class="btn ghost" data-v="0">このまま続ける</button><button class="btn main" data-v="1">灯火モードにする</button>', mount: (n, close) => n.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => close(b.dataset.v); }) }).then(async (v) => { markOffer('gentle14'); if (v === '1') { tx((t) => { S.settings.gentle = true; t.kv('settings'); }); (await import('./game/life.js')).reshuffle(); sfx('fire'); say('灯火モードにした', 'flame'); } });
const nagBackup = () => sheet({ title: 'バックアップを取りませんか', cls: 'ask', body: `<p class="lead">累計${S.game.active}日ぶんの記録がこの端末にあります。ファイルに書き出しておくと、機種変更や不具合のときも続きから遊べます。</p>`, foot: '<button class="btn ghost" data-v="0">また今度</button><button class="btn main" data-v="1">書き出す</button>', mount: (n, close) => { n.querySelectorAll('[data-v]').forEach((b) => { b.onclick = async () => { if (b.dataset.v === '1') await doExport(); close(); }; }); } }).then(() => tx((t) => { S.meta.backupNagDay = today(); t.kv('meta'); }));

function watch() {
  const tick = () => { if (document.hidden || !S.profile.ready) return; const d = today(); if (d !== app.day) { app.day = d; if (!['title', 'intro', 'battle'].includes(app.name)) { refresh(); greet(); } } else if (app.name === 'hunger' && !sheetOpen()) refresh(); };
  setInterval(tick, 30e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(tick, 200); }); addEventListener('pageshow', tick);
  new MutationObserver(() => { if ($('#app').dataset.on === 'home') greet(); }).observe($('#app'), { attributes: true, attributeFilter: ['data-on'] });
  bus.on('replaced', () => { greeted = ''; }); for (const k of ['pointerdown', 'touchend', 'click']) addEventListener(k, unlock, { passive: true, capture: true }); // iOS は指を離した瞬間しか音の再開を許さない
  let warned = 0; bus.on('save-error', () => { if (Date.now() - warned < 8e3) return; warned = Date.now(); const n = toast('<b>保存できませんでした</b><span>端末の空き容量を確認してください。データはまだ画面の中に残っています</span>', { ic: 'info', cls: 'warn act', ms: 12e3, now: true }); const b = el('<button class="btn small">もう一度保存する</button>'); b.onclick = async () => { await retrySave(); }; n.append(b); });
  let wasErr = false; bus.on('saved', (s) => { if (s.error) wasErr = true; else if (wasErr) { wasErr = false; say('保存できた', 'shield'); } });
  const vv = window.visualViewport; if (vv) { const f = () => { const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--kb', kb > 80 ? `${kb}px` : '0px'); if (kb < 80) scrollTo(0, 0); }; vv.addEventListener('resize', f); vv.addEventListener('scroll', f); }
  document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
  // 2つの画面で同時に開くと互いの記録を上書きしてしまうため、古いほうを止める
  if ('BroadcastChannel' in window) { const ch = new BroadcastChannel('project-rebirth'); const id = Math.random(); ch.onmessage = (e) => { if (e.data?.open && e.data.id !== id && !$('.fatal')) { app.stage.hold(true); $('#layers').replaceChildren(); $('#ui').inert = true; fatal('別の画面でゲームを開きました', '記録を守るため、この画面は止めています。こちらで続けるときは開き直してください。'); } }; ch.postMessage({ open: true, id }); }
}
function worker() {
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) return; let reloading = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    const ready = (w) => { if (!w) return; const n = toast('<b>新しい版が届いています</b><span>記録はそのまま引き継がれます</span>', { ic: 'star', cls: 'act', ms: 20e3, now: true }); const b = el('<button class="btn small">更新する</button>'); b.onclick = async () => { b.disabled = true; await settled(); reloading = true; w.postMessage('skip'); }; n.append(b); };
    if (reg.waiting) ready(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ready(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch((e) => console.warn('オフラインの準備に失敗しました', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
}
addEventListener('unhandledrejection', (e) => console.error('unhandled', e.reason));
on('noop', () => {}); applyVolume(); boot(); if (new URLSearchParams(location.search).has('dev')) window.__game = { app, S, tx, bus, go, warn, icon };
