// ホーム。中央の主人公を隠さないよう、情報は上下の端に寄せる。
import { $, $$, on, countUp } from '../dom.js';
import { app, register, go, homeArg } from '../app.js';
import { S, today } from '../../core/store.js';
import { icon } from '../icons.js';
import { purse, bar } from '../parts.js';
import { esc, fmt, kg } from '../../core/util.js';
import { calcStats, needExp, rankOf } from '../../game/stats.js';
import { TITLES } from '../../data/titles.js';
import { HABITS, DAY_TYPES } from '../../data/habits.js';
import { peekDay, latestWeight, chestState, chestNeed, doneCount } from '../../game/life.js';
import { currentStage, depthName, recommend } from '../../game/adventure.js';
import { openMilestones, nextMilestone } from '../../game/rewards.js';
import { runeState } from '../sheets/habit.js';
import { diffDays, fmtDay } from '../../core/time.js';
import { toast } from '../show.js';

import { points } from '../../game/skills.js';
import { cost } from '../../game/summon.js';
import '../sheets/lunar.js';

let pw = 0;
const nextGoal = (w) => { const p = S.profile; if (!w) return p.goal1 ?? p.goal2; return p.goal1 && w > p.goal1 ? p.goal1 : p.goal2 ?? p.goal1; };
export { nextGoal };
function view() {
  const g = S.game; const s = calcStats(); const d = peekDay(); const w = latestWeight(); const st = currentStage(); const need = needExp(g.lv); const cs = chestState(d); const goal = nextGoal(w?.kg); const show = S.settings.showWeight; const nm = nextMilestone(); const open = openMilestones().length; const wait = S.profile.startDay ? diffDays(today(), S.profile.startDay) : 0;
  return `<header class="hud">
      <button class="me" data-a="nav" data-to="grow" aria-label="${esc(S.profile.name)} レベル${g.lv} 育成を開く"><span class="lv"><small>Lv</small><b class="num">${g.lv}</b></span><span class="who"><em>${TITLES[g.title].name}</em><strong style="--fs:${[...S.profile.name].length > 10 ? 11 : [...S.profile.name].length > 7 ? 14.5 : 18}px">${esc(S.profile.name)}</strong><span class="xp">${bar(g.exp, need, 'exp', '経験値')}<small>次まで <span class="num">${fmt(need - g.exp)}</span></small></span></span></button>
      ${purse()}
    </header>
    <div class="wing l"><button class="fact" data-a="nav" data-to="records"><small>現在の体重</small><b><span class="num">${w ? (show ? kg(w.kg) : '＊＊') : '—'}</span><i>kg</i></b><small>目標 <span class="num">${goal ? (show ? kg(goal) : '＊＊') : '—'}</span>kg</small></button>
      <button class="orbit gold" data-a="summon">${icon('gem')}装備ガチャ${!cost(1) ? '<em>無料</em>' : ''}</button>
      <button class="orbit" data-a="skills">${icon('grow')}スキル<em>${points()} SP</em></button></div>
    <div class="wing r"><button class="fact" data-a="growTab" data-k="stats"><small>戦闘力</small><b class="pwv"><span class="num">${fmt(s.power)}</span></b><small>ランク <span class="rank">${rankOf(g.lv)}</span></small></button><button class="fact sky ${open ? 'ready' : ''}" data-a="growTab" data-k="sky"><small>累計活動</small><b><span class="num">${g.active}</span><i>日</i></b><small>${open ? '記念の報酬あり' : nm ? `あと${nm.n - g.active}日で${nm.name}` : 'すべての星座がそろった'}</small></button>
      <button class="orbit" data-a="rebirth">${icon('swap')}転生</button>
      <button class="orbit gold" data-a="growTab" data-k="titles">${icon('star')}称号</button></div>
    <div class="low">
      ${wait > 0 ? `<p class="soon">旅立ちの日 ${fmtDay(S.profile.startDay)} まであと<b class="num">${wait}</b>日。今日から遊べます</p>` : S.settings.restMode ? '<p class="soon">休養モード中。ゆっくりで大丈夫です</p>' : ''}
      <section class="quests" aria-label="今日の任務"><button class="qh" data-a="missions"><b>今日の任務</b><span class="num">${doneCount(d)}/${d.list.length}</span><em>${DAY_TYPES[d.type].name}${icon('right')}</em></button>
        <div class="runes">${d.list.map((k) => { const r = runeState(k, d); return `<button class="rune ${r.done ? 'done' : ''}" data-a="habit" data-k="${k}" style="--p:${r.p}" aria-label="${HABITS[k].name}${r.done ? '（達成）' : ''}"><span class="gemf">${icon(r.done ? 'check' : HABITS[k].icon)}</span><small>${r.done || !r.txt ? HABITS[k].short : r.txt}</small></button>`; }).join('')}<button class="rune chest ${cs}" data-a="chest" aria-label="今日の宝箱"><img src="assets/ui/chest${cs === 'taken' ? 1 : 0}.webp" alt=""><small>${cs === 'taken' ? '開封済み' : cs === 'ready' ? '開ける' : `あと${chestNeed(d) - doneCount(d)}つ`}</small></button></div></section>
      <div class="acts"><button class="act" data-a="weight">${icon('scale')}<span>体重を記録</span></button><button class="act" data-a="meal">${icon('meal')}<span>食事を記録</span></button><button class="act ember" data-a="hungry" data-s="fire">${icon('flame')}<span>お腹が空いた</span></button></div>
      <button class="sortie" data-a="sortie" data-s="open"><span class="gt"><b>冒険をはじめる</b><small>${depthName(g.depth) ? depthName(g.depth) + ' ' : ''}第${st.id}階 ${st.name}</small></span><span class="gr"><small>推奨戦闘力</small><b class="num ${s.power < recommend(st) * 0.85 ? 'hard' : ''}">${fmt(recommend(st))}</b></span>${g.bless ? `<span class="gb" title="加護">${icon('bless')}<b class="num">${g.bless}</b><small>報酬2倍</small></span>` : ''}</button>
    </div>`;
}
register('home', {
  nav: true, bgm: 'home', view: 'home', html: view,
  stage: (a, back) => { const st = app.stage; st.hold(false); if (st.name === 'home') { st.scene.set(homeArg()); st.scene.setView('home'); return null; } return st.go('home', homeArg(), { fade: back ? 0.2 : 0.28 }); },
  mount(root, arg) { pw = calcStats().power; if (arg?.first) { root.classList.add('first'); setTimeout(() => toast('<b>まずは任務を1つ</b><span>光っている印をタップすると記録できます。経験値と宝箱が手に入ります</span>', { ic: 'star', ms: 7000 }), 4200); } },
  refresh(root) {
    const x = $('.runes', root)?.scrollLeft; root.innerHTML = view(); if (x) $('.runes', root).scrollLeft = x; const p = calcStats().power; if (p !== pw && pw) { const n = $('.pwv .num', root); countUp(n, pw, p, 800); n.classList.add('up'); } pw = p; if (app.stage.name === 'home') app.stage.scene.set({ active: S.game.active, elem: calcStats().elem });
  },
});
on('growTab', (b, d) => go('grow', { tab: d.k })); on('hungry', () => go('hunger')); on('sortie', () => go('battle', { id: currentStage().id }));
export { $$ };
