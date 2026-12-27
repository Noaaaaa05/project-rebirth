// メニューと設定
import { $, on } from '../dom.js';
import { app, register, go } from '../app.js';
import { S, tx, today, keep, saveState, settled } from '../../core/store.js';
import { icon } from '../icons.js';
import { head, toggle, h2 } from '../parts.js';
import { sheet, ask } from '../sheet.js';
import { chips, bindChips, numField, readNum } from '../controls.js';
import { esc } from '../../core/util.js';
import { DOW, validDay } from '../../core/time.js';
import { DIFFICULTY, GENTLE } from '../../data/habits.js';
import { reshuffle, setDayType, autoType } from '../../game/life.js';
import { sfx, applyVolume } from '../../audio/sound.js';
import { say, toast, warn } from '../show.js';
import { doExport, pickBackup, keptSheet, when } from '../save.js';
import { installHelp, standalone, CARE } from './intro.js';
import { VERSION } from '../../version.js';
const row = (act, ic, t, note = '') => `<button class="row" data-a="${act}"><span class="mk">${icon(ic)}</span><span class="rt"><b>${t}</b>${note ? `<small>${note}</small>` : ''}</span>${icon('right', 'go')}</button>`;
const lastB = () => (S.meta.lastBackupAt ? `前回の書き出し ${when(S.meta.lastBackupAt)}` : 'まだ書き出していません');
const view = () => `${head('メニュー')}<div class="scroll mbody"><div class="rows">${row('profile', 'user', 'プロフィールと目標', esc(S.profile.name))}${row('pace', 'flag', '任務の量と休み方', S.settings.restMode ? '休養モード中' : S.settings.gentle ? '灯火モード（1日2つ）' : `${DIFFICULTY[S.settings.difficulty].name}（${DIFFICULTY[S.settings.difficulty].note}）`)}${row('stock', 'pot', '家にある食品', S.pantry.stock.length ? `${S.pantry.stock.length}品を登録中` : '登録すると夜食の候補に出ます')}</div>
  <div class="rows">${row('sound', 'sound', '音・演出・表示')}${row('system', 'clock', '1日の区切りと冒険の設定')}</div>
  <div class="rows">${row('savedata', 'shield', 'セーブデータ', lastB())}</div><div class="rows">${row('help', 'book', '遊び方')}${row('about', 'info', 'このゲームについて', `版 ${VERSION}`)}${row('toTitle', 'home', 'タイトルへ戻る')}</div></div>`;
register('menu', { nav: true, bgm: 'home', cls: 'paper menu', html: view, stage: () => { app.stage.hold(true); }, refresh: (r) => { const y = $('.scroll', r).scrollTop; r.innerHTML = view(); $('.scroll', r).scrollTop = y; } });
const set = (k, v) => tx((t) => { S.settings[k] = v; t.kv('settings'); });
on('toTitle', () => go('title'));
on('profile', () => {
  const p = { ...S.profile, workdays: [...S.profile.workdays], care: [...S.profile.care] };
  sheet({ title: 'プロフィールと目標', cls: 'tall', body: `<label class="field"><span>名前</span><input name="name" maxlength="12" value="${esc(p.name)}"></label><div class="grid2">${numField('age', '年齢', '歳', p.age)}${numField('height', '身長', 'cm', p.height)}${numField('goal1', '最初の目標', 'kg', p.goal1)}${numField('goal2', '長期の目標', 'kg', p.goal2)}</div><label class="field"><span>なりたい姿</span><input name="ideal" maxlength="40" value="${esc(p.ideal)}" placeholder="任意"></label><h3>仕事や学校のある日</h3>${chips('work', DOW.map((d, i) => [String(i), d]), p.workdays.map(String), true)}<div class="grid2"><label class="field"><span>夕食の時間</span><input type="time" name="dinner" value="${p.dinner}"></label><label class="field"><span>寝る時間</span><input type="time" name="bed" value="${String(+p.bed.split(':')[0] % 24).padStart(2, '0')}:${p.bed.split(':')[1]}"></label></div><h3>いたわりたいところ</h3>${chips('care', CARE.map((x) => [x, x]), p.care, true)}<h3>運動する場所</h3>${chips('place', [['home', '自宅'], ['gym', 'ジム']], p.place)}<label class="field date"><span>旅をはじめる日</span><input type="date" name="start" value="${p.startDay}"></label><p class="hint">すべてこの端末の中だけに保存されます。</p>`, foot: '<button class="btn main save">保存する</button>', mount(n, close) {
    bindChips(n, 'work', (v) => { p.workdays = v.map(Number); }); bindChips(n, 'care', (v) => { p.care = v; }); bindChips(n, 'place', (v) => { p.place = v; });
    $('.save', n).onclick = () => { const name = $('[name=name]', n).value.trim(); if (!name) { warn('名前を入力してください'); return; } const h = $('[name=bed]', n).value || '00:00'; const bh = +h.split(':')[0]; const st = $('[name=start]', n).value; const wd = JSON.stringify(p.workdays) !== JSON.stringify(S.profile.workdays);
      tx((t) => { Object.assign(S.profile, p, { name, age: readNum(n, 'age', 1, 120), height: readNum(n, 'height', 80, 250), goal1: readNum(n, 'goal1', 25, 250), goal2: readNum(n, 'goal2', 25, 250), ideal: $('[name=ideal]', n).value.trim(), dinner: $('[name=dinner]', n).value || p.dinner, bed: bh < 12 ? `${bh + 24}:${h.split(':')[1]}` : h, startDay: validDay(st) ? st : p.startDay }); t.kv('profile'); });
      if (wd && !Object.keys(S.days.get(today())?.done ?? {}).length) setDayType(autoType(today())); close(); say('プロフィールを保存した'); }; } });
});
on('pace', () => {
  const html = () => `<h3>1日の任務の数</h3><div class="picks">${Object.entries(DIFFICULTY).map(([k, v]) => `<button class="row ${!S.settings.gentle && !S.settings.restMode && S.settings.difficulty === k ? 'on' : ''}" data-df="${k}" aria-pressed="${!S.settings.gentle && !S.settings.restMode && S.settings.difficulty === k}"><span class="rt"><b>${v.name}</b><small>${v.note}</small></span>${icon('check', 'ok')}</button>`).join('')}<button class="row ${S.settings.gentle && !S.settings.restMode ? 'on' : ''}" data-df="gentle" aria-pressed="${S.settings.gentle}"><span class="rt"><b>${GENTLE.name}</b><small>1日2つだけ。2〜3週目の疲れが出るころや、忙しい時期に</small></span>${icon('check', 'ok')}</button></div><p class="hint">どれを選んでも、1日でもらえる報酬の合計はほとんど変わりません。</p>${toggle('x', S.settings.restMode, '休養モード', '体調不良やけがのとき用。運動の任務を出さず、休むことを任務にします', 'data-rest')}<p class="hint">休養モード中も、冒険や育成はいつもどおり遊べます。</p>`;
  sheet({ title: '任務の量と休み方', body: html(), mount: (n) => n.addEventListener('click', (e) => { const k = e.target.closest('[data-df]')?.dataset.df; const r = e.target.closest('[data-rest]'); if (!k && !r) return; sfx('tick'); if (k) { tx((t) => { if (k === 'gentle') S.settings.gentle = true; else { S.settings.gentle = false; S.settings.difficulty = k; } S.settings.restMode = false; t.kv('settings'); }); if (S.days.get(today())?.type === 'rest') setDayType(autoType(today())); } else { set('restMode', !S.settings.restMode); setDayType(autoType(today())); } reshuffle(); $('.sheet-b', n).innerHTML = html(); }) });
});
on('sound', () => {
  const sl = (k, t) => `<label class="slide"><span>${t}</span><input type="range" min="0" max="100" value="${Math.round(S.settings[k] * 100)}" name="${k}"><b class="num">${Math.round(S.settings[k] * 100)}</b></label>`;
  const T = [['skipFx', '大きな演出を省く', 'レベルアップや宝箱の演出を短い知らせに替えます'], ['light', '軽量モード', '粒子と解像度を抑え、電池の減りと発熱を減らします'], ['haptic', '振動', '対応している端末だけ'], ['showWeight', 'ホームに体重を表示する', '切ると数字が隠れます']];
  sheet({ title: '音・演出・表示', body: `${sl('sfx', '効果音')}${sl('bgm', '音楽')}<div class="tg">${T.map(([k, t, n]) => toggle('x', S.settings[k], t, n, `data-tk="${k}"`)).join('')}</div>`, mount(n) {
    n.addEventListener('input', (e) => { const k = e.target.name; if (!k) return; S.settings[k] = e.target.value / 100; e.target.nextElementSibling.textContent = e.target.value; applyVolume(); }); n.addEventListener('change', (e) => { const k = e.target.name; if (k) { set(k, e.target.value / 100); if (k === 'sfx') sfx('record'); } });
    n.addEventListener('click', (e) => { const b = e.target.closest('[data-tk]'); if (!b) return; const k = b.dataset.tk; set(k, !S.settings[k]); b.setAttribute('aria-checked', S.settings[k]); sfx('tick'); if (k === 'light') app.stage.setLight(S.settings.light); }); } });
});
on('system', () => sheet({ title: '1日の区切りと冒険の設定', body: `<h3>1日の区切り</h3>${chips('bd', [['0', '0時'], ['3', '3時'], ['4', '4時'], ['5', '5時'], ['6', '6時']], String(S.settings.boundary))}<p class="hint">この時刻までの夜食や記録は、前の日のものとして扱います。過去の記録の日付は変わりません。</p><h3>低レアリティの装備</h3>${chips('as', [['off', '残す'], ['N', 'Nを自動で分解'], ['R', 'N・Rを自動で分解']], S.settings.autoSalvage)}<p class="hint">戦闘で手に入れたとき、自動で強化石に変えます。</p>`, mount(n) { bindChips(n, 'bd', (v) => { set('boundary', +v); }); bindChips(n, 'as', (v) => set('autoSalvage', v)); } }));
on('savedata', () => {
  const html = () => `<div class="savest">${icon('shield')}<p><b>${saveState.error ? '保存に失敗しています' : '自動で保存しています'}</b><small>${saveState.error ? '端末の空き容量を確認し、バックアップを書き出してください' : '記録や戦闘のたびに、この端末の中へ保存します'}</small></p></div>
    <button class="btn main wide" data-x="ex">${icon('save')}バックアップを書き出す</button><p class="hint">${lastB()}。機種変更やデータの消失に備えて、週に1回が目安です。</p><button class="btn wide" data-x="im">${icon('load')}バックアップから復元する</button><button class="btn wide" data-x="kp">${icon('clock')}自動の控えから戻す</button><button class="btn ghost wide" data-x="now">今の状態の控えを取る</button>
    ${standalone() ? '' : `<h3>記録をより安全に</h3><p class="hint">ホーム画面に追加して、そのアイコンから開くと記録が消えにくくなります。すでに遊んでいる場合は、先に書き出しておき、ホーム画面版で復元してください。</p>${installHelp()}`}<p class="hint">記録はこの端末の中だけにあり、外部へは送信しません。</p>`;
  sheet({ title: 'セーブデータ', cls: 'tall', body: html(), mount: (n, close) => n.addEventListener('click', async (e) => { const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return; sfx('tap'); if (x === 'ex') { if (await doExport()) $('.sheet-b', n).innerHTML = html(); } else if (x === 'im') { close(); pickBackup(); } else if (x === 'kp') { close(); keptSheet(); } else { await settled(); try { await keep('manual'); say('控えを取った', 'shield'); } catch { warn('控えを取れませんでした。端末の空き容量を確認してください'); } } }) });
});
const HELP = [['まいにちの流れ', 'ホームの「今日の任務」から、できるものを1つ記録します。3つ達成すると宝箱が開きます。任務は入れ替えも減らすことも自由です。'], ['主人公の育ち方', '記録と冒険で経験値がたまり、レベルに上限はありません。続けた習慣は「刻印」として永続の力になり、体重の増減で弱くなることはありません。'], ['お腹が空いたとき', 'ホームの焚き火のボタンを押すと、家にあるものや温かい飲み物、コンビニの候補を一緒に選べます。夜食を食べても減点はなく、記録すると報酬が出ます。'], ['冒険と戦闘', '戦闘は自動で進みます。奥義を手動にすると、敵が大技を溜めた瞬間に放って崩せます。負けても失うものはありません。'], ['加護', '加護がある間は、戦闘の報酬が2倍になります。毎日ゲームを開くことと、記録することで増えます。'], ['休んだとき', '何日空いても、レベルも星も減りません。戻ってきた日には土産が届きます。体調がすぐれない日は、任務を休む日の内容に変えられます。'], ['体の安全', '痛みや強い疲れがあるときは運動を休んでください。急な減量や絶食はすすめていません。持病や治療中の方は、医師の指示を優先してください。']];
on('help', () => { sheet({ title: '遊び方', cls: 'tall help', body: HELP.map(([t, x]) => `<h3>${t}</h3><p>${x}</p>`).join('') }); });
on('about', () => { sheet({ title: 'このゲームについて', body: `<p class="lead">PROJECT REBIRTH ― 理想の自分への覚醒 ―<br>版 ${VERSION}</p><p>課金や広告はありません。記録は端末の中だけに保存され、外部への通信もありません。</p><p>このゲームは医療や栄養指導の代わりになるものではありません。体のことで心配があるときは、医療機関に相談してください。</p><h3>書体</h3><p>見出しに Kaisei Decol、数字に Grenze Gotisch を使っています（SIL Open Font License 1.1）。絵・音・文章はこのゲームのために制作したものです。</p><button class="btn ghost wide danger" data-x="wipe">すべてのデータを消す</button>`, mount: (n, close) => { $('[data-x=wipe]', n).onclick = async () => { close(); if (await ask({ title: 'すべてのデータを消す', text: '体重や食事の記録、主人公の成長をすべて消します。自動の控えも消え、元には戻せません。先にバックアップの書き出しをおすすめします。', ok: '続ける', danger: true }) && await ask({ title: '本当に消しますか', text: `累計${S.game.active}日ぶんの記録が消えます。`, ok: 'すべて消す', danger: true })) { const { wipe } = await import('../../core/store.js'); await wipe(); location.reload(); } }; } }); });
export { toast };
