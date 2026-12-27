// 物語の序章と、初回のプロフィール設定。ここで入力した内容は端末の中だけに保存される。
import { $, $$, el } from '../dom.js';
import { app, register, go, homeArg } from '../app.js';
import { S, tx, today, keep, bus } from '../../core/store.js';
import { STORY } from '../../data/world.js';
import { DIFFICULTY } from '../../data/habits.js';
import { chips, bindChips, ruler, numField, readNum } from '../controls.js';
import { DOW, fmtDay, validDay, diffDays, addDays } from '../../core/time.js';
import { esc } from '../../core/util.js';
import { warn, toast } from '../show.js';
import { sfx } from '../../audio/sound.js';
import { grant } from '../../game/rewards.js';
import { makeItem } from '../../game/equipment.js';
import { saveWeight, reshuffle } from '../../game/life.js';
import { icon } from '../icons.js';
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const CARE = ['首', '肩', '腰', 'ひざ', '足首'];
export const installHelp = () => `<ol class="steps"><li>Safari の共有ボタン（四角から上向きの矢印）を押す</li><li>「ホーム画面に追加」を選ぶ</li><li>ホーム画面にできたアイコンから開く</li></ol>`;

const P = { name: '', height: null, kg: null, goal1: null, goal2: null, ideal: '', workdays: [], dinner: '19:00', bed: '24:00', care: [], place: 'home', difficulty: 'normal', startDay: '' };
let step = 0, rw = null;
const DINNER = [['18:00', '18時ごろ'], ['19:00', '19時ごろ'], ['20:00', '20時ごろ'], ['21:00', '21時以降']]; const BED = [['22:00', '22時ごろ'], ['23:00', '23時ごろ'], ['24:00', '24時ごろ'], ['25:00', '25時ごろ'], ['26:00', '26時以降']];
const STEPS = [
  { t: 'あなたの名を、灯に告げる', s: 'ゲームの中で呼ばれる名前です。', b: () => `<label class="field big"><span>名前</span><input name="name" maxlength="12" autocomplete="off" value="${esc(P.name)}" placeholder="12文字まで" enterkeyhint="next"></label>`,
    ok: (n) => { P.name = $('[name=name]', n).value.trim(); if (!P.name) { warn('名前を入力してください'); return false; } return true; } },
  { t: '旅のはじまりを記す', s: '分からない項目は空けたままで進めます。体重の増減で主人公が弱くなることはありません。', skip: 'あとで入力する',
    b: () => `<div class="rul"></div><div class="grid3">${numField('height', '身長', 'cm', P.height)}${numField('goal1', '最初の目標', 'kg', P.goal1)}${numField('goal2', '長期の目標', 'kg', P.goal2)}</div><label class="field"><span>なりたい姿（任意）</span><input name="ideal" maxlength="40" value="${esc(P.ideal)}" placeholder="例：階段で息が切れない体"></label>`,
    m: (n) => { rw = ruler({ value: P.kg ?? 70, min: 25, max: 250, unit: 'kg', label: '今の体重' }); $('.rul', n).append(rw.node); rw.init(); requestAnimationFrame(rw.init); },
    ok: (n, skip) => { P.height = readNum(n, 'height', 80, 250); P.goal1 = readNum(n, 'goal1', 25, 250); P.goal2 = readNum(n, 'goal2', 25, 250); P.ideal = $('[name=ideal]', n).value.trim(); P.kg = skip ? null : rw.value; return true; } },
  { t: '暮らしの時刻を合わせる', s: '勤務日は手早い任務に、夜は「お腹が空いた」の案内に使います。あとから変えられます。',
    b: () => `<h3>仕事や学校のある日</h3>${chips('work', DOW.map((d, i) => [String(i), d]), P.workdays.map(String), true)}<h3>夕食の時間</h3>${chips('dinner', DINNER, P.dinner)}<h3>寝る時間</h3>${chips('bed', BED, P.bed)}`,
    m: (n) => { bindChips(n, 'work', (v) => { P.workdays = v.map(Number); }); bindChips(n, 'dinner', (v) => { P.dinner = v; }); bindChips(n, 'bed', (v) => { P.bed = v; }); }, ok: () => true },
  { t: '無理のない歩幅を選ぶ', s: '任務の数を減らしても、1日の報酬の合計はほとんど変わりません。',
    b: () => `<h3>いたわりたいところ</h3>${chips('care', CARE.map((x) => [x, x]), P.care, true)}<p class="hint">選ぶと、負担の少ない運動だけを案内します。</p><h3>運動する場所</h3>${chips('place', [['home', '自宅'], ['gym', 'ジム']], P.place)}<h3>1日の任務</h3>${chips('diff', Object.entries(DIFFICULTY).map(([k, v]) => [k, `${v.name}<small>${v.note}</small>`]), P.difficulty)}<h3>旅をはじめる日</h3><label class="field date"><span>開始日</span><input type="date" name="start" value="${P.startDay || today()}"></label>`,
    m: (n) => { bindChips(n, 'care', (v) => { P.care = v; }); bindChips(n, 'place', (v) => { P.place = v; }); bindChips(n, 'diff', (v) => { P.difficulty = v; }); },
    ok: (n) => { const d = $('[name=start]', n).value; P.startDay = validDay(d) && Math.abs(diffDays(today(), d)) < 800 ? d : today(); return true; } },
];
function page(root) {
  const s = STEPS[step]; root.innerHTML = `<div class="setup"><div class="prog" role="progressbar" aria-valuenow="${step + 1}" aria-valuemax="${STEPS.length}" aria-label="設定の進み具合">${STEPS.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div><h1>${s.t}</h1><p class="lead">${s.s}</p><div class="scroll sbody">${s.b()}</div><footer>${step ? `<button class="btn ghost bk">戻る</button>` : ''}${s.skip ? `<button class="btn ghost sk">${s.skip}</button>` : ''}<button class="btn main nx">${step === STEPS.length - 1 ? '旅をはじめる' : '次へ'}</button></footer></div>`;
  s.m?.(root); void root.offsetWidth; $('.setup', root).classList.add('in');
  const next = (skip) => { document.activeElement?.blur?.(); if (!s.ok(root, skip)) return; sfx('open'); step++; step < STEPS.length ? page(root) : finish(root); };
  $('.nx', root).onclick = () => next(false); const sk = $('.sk', root); if (sk) sk.onclick = () => next(true); const bk = $('.bk', root); if (bk) bk.onclick = () => { s.ok(root, true); sfx('back'); step--; page(root); };
  const nm = $('[name=name]', root); if (nm) nm.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) next(false); };
}
async function finish(root) {
  root.innerHTML = '';
  tx((t) => {
    const { kg, difficulty, ...pf } = P; Object.assign(S.profile, pf, { ready: true }); S.settings.difficulty = difficulty; S.meta.createdAt = Date.now(); S.game.blessDay = today();
    const gear = ['w_traveler', 'a_traveler'].map((k) => { const it = makeItem(k, 'N', 1); it.isNew = false; t.put('items', it); return it; }); S.game.equip.weapon = gear[0].id; S.game.equip.armor = gear[1].id;
    grant(t, { gold: 300, gem: 20, stone: 6 }); t.kv('meta', 'profile', 'settings', 'game');
  });
  reshuffle(); if (P.kg) saveWeight({ day: today(), kg: P.kg });
  keep('manual').catch(() => {}); navigator.storage?.persist?.().catch(() => {}); await go('home', { first: true });
}
register('intro', {
  bgm: 'title', stage: () => { app.stage.hold(false); return app.stage.go('home', homeArg('back')); },
  html: () => '<div class="story"></div>',
  mount(root) {
    step = 0; const box = $('.story', root); const lines = STORY.prologue; let i = 0;
    const start = () => { if (isIOS() && !standalone()) install(root); else page(root); };
    const show = () => { if (i >= lines.length) { start(); return; } box.innerHTML = ''; box.append(el(`<button class="pl"><span>${lines[i].t}</span><small>${i === lines.length - 1 ? 'タップで名前の入力へ' : 'タップで進む'}</small></button>`)); i++; $('.pl', box).onclick = () => { sfx('tap'); show(); }; };
    const sk = el('<button class="skip">序章を飛ばす</button>'); sk.onclick = start; root.append(sk); show();
  },
});
function install(root) {
  root.innerHTML = `<div class="setup in"><h1>先にホーム画面へ追加</h1><p class="lead">iPhone では、ホーム画面のアイコンから開いたほうが記録が安全に残り、全画面で遊べます。Safari で始めた記録は、ホーム画面版には自動で移りません。</p><div class="scroll sbody">${installHelp()}<p class="hint">このまま Safari で始めても遊べます。その場合、しばらく開かないと Safari が記録を消すことがあるため、メニューの「セーブデータ」からこまめにバックアップを書き出してください。</p></div><footer><button class="btn main nx">${icon('right')}このまま始める</button></footer></div>`;
  $('.nx', root).onclick = () => { sfx('open'); page(root); };
}
export { fmtDay, toast, addDays, $$, bus };
