// 冒険の地図。森の入口(下)から玉座(上)へ、一本の道を登っていく。
import { $, on } from '../dom.js';
import { app, register, go } from '../app.js';
import { S } from '../../core/store.js';
import { icon } from '../icons.js';
import { sheet } from '../sheet.js';
import { elem, itemImg } from '../parts.js';
import { fmt } from '../../core/util.js';
import { calcStats } from '../../game/stats.js';
import { CHAPTER, ENEMIES, STATUS } from '../../data/world.js';
import { ITEMS } from '../../data/items.js';
import { isCleared, isOpen, currentStage, recommend, stageLv, setDepth, depthName } from '../../game/adventure.js';
const X = [0.30, 0.62, 0.74, 0.44, 0.27, 0.56, 0.76, 0.50, 0.28, 0.50]; const STEP = 118, PAD = 120;
const H = PAD * 2 + STEP * 9 + 60; const Y = (i) => H - PAD - i * STEP - (i === 9 ? 40 : 0);
function view() {
  const cur = currentStage(); const g = S.game; const pts = X.map((x, i) => [x * 400, Y(i)]); let d = `M${pts[0][0]} ${pts[0][1]}`; let done = d;
  for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i]; const s = ` C${a} ${b - STEP * 0.55} ${c} ${e + STEP * 0.55} ${c} ${e}`; d += s; if (isCleared(i)) done += s; }
  return `<div class="mapbg" aria-hidden="true"></div><header class="top glass"><div><h1>${CHAPTER.name}</h1><p>${CHAPTER.lead}</p></div>${g.maxDepth > 1 ? `<div class="depth"><button data-a="depth" data-v="-1" ${g.depth <= 1 ? 'disabled' : ''} aria-label="浅い深度へ">${icon('left')}</button><b>深度<span class="num">${g.depth}</span></b><button data-a="depth" data-v="1" ${g.depth >= g.maxDepth ? 'disabled' : ''} aria-label="深い深度へ">${icon('right')}</button></div>` : ''}</header>
    <div class="scroll map"><div class="path" style="height:${H}px"><svg viewBox="0 0 400 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" class="p0"/><path d="${done}" class="p1"/></svg>
      ${CHAPTER.stages.map((s, i) => { const c = isCleared(s.id), o = isOpen(s.id); const big = s.boss || s.elite; const art = ENEMIES[s.waves.at(-1)[0]].art; return `<button class="node ${c ? 'clear' : ''} ${o ? '' : 'shut'} ${s.id === cur.id && o ? 'now' : ''} ${s.boss ? 'boss' : s.elite ? 'elite' : ''} ${X[i] > 0.55 ? 'lft' : ''}" style="left:${X[i] * 100}%;top:${Y(i)}px" data-a="stage" data-id="${s.id}" aria-label="第${s.id}階 ${s.name}${c ? ' 突破済み' : o ? '' : ' 未開放'}"><span class="nf">${big ? `<img src="assets/enemy/${art}.webp" alt="" loading="lazy">` : c ? icon('flame') : o ? `<b class="num">${s.id}</b>` : icon('lock')}</span><span class="nl"><small>${s.boss ? '最奥' : s.elite ? '精鋭' : `第${s.id}階`}</small><b>${o || s.boss ? s.name : '？？？'}</b></span></button>`; }).join('')}</div></div>
    <footer class="blessbar">${icon('bless')}<p><b>加護 <span class="num">${g.bless}</span></b><small>ある間は戦闘の報酬が2倍。毎日の訪問と記録で増えます</small></p></footer>`;
}
const draw = (root) => { const m = $('.map', root); const y = m?.scrollTop; root.innerHTML = view(); const n = $('.map', root); n.scrollTop = y ?? Y(currentStage().id - 1) - n.clientHeight * 0.55; };
register('adventure', { nav: true, bgm: 'home', html: view, stage: () => { app.stage.hold(true); }, mount(root) { const m = $('.map', root); m.scrollTop = Y(currentStage().id - 1) - m.clientHeight * 0.55; }, refresh: draw });
on('depth', (b, d) => { setDepth(S.game.depth + +d.v); });
on('stage', (b, d) => {
  const st = CHAPTER.stages[d.id - 1]; const open = isOpen(st.id); const rec = recommend(st), pow = calcStats().power; const ens = [...new Set(st.waves.flat())]; const drops = [...new Set(ens.flatMap((k) => ENEMIES[k].drop))];
  sheet({ title: `第${st.id}階 ${open || st.boss ? st.name : '？？？'}`, cls: 'stagesheet', body: `<p class="line">${open ? st.line : `第${st.id - 1}階を突破すると開きます。`}</p>${open ? `<div class="foes">${ens.map((k) => `<div class="foe"><img src="assets/enemy/${ENEMIES[k].art}.webp" alt=""><b>${ENEMIES[k].name}</b><span>${elem(ENEMIES[k].elem)} Lv<span class="num">${stageLv(st)}</span></span></div>`).join('')}</div>
      <div class="cmp"><p><small>推奨戦闘力</small><b class="num">${fmt(rec)}</b></p><p><small>あなたの戦闘力</small><b class="num ${pow < rec * 0.85 ? 'hard' : 'fine'}">${fmt(pow)}</b></p></div><p class="hint">${pow >= rec * 1.1 ? '余裕をもって挑めます。' : pow >= rec * 0.85 ? 'よい勝負になりそうです。' : '手強い相手です。負けても失うものはなく、経験値の一部が手に入ります。'}</p>
      <h3>落とすことがある装備</h3><div class="drops">${drops.map((k) => `<span><img src="${itemImg(k)}" alt=""><small>${ITEMS[k].name}</small></span>`).join('')}</div>` : ''}`, foot: open ? `<button class="btn main wide">出発する</button>` : '', mount: (n, close) => { const x = $('.btn.main', n); if (x) x.onclick = () => { close(); go('battle', { id: st.id }); }; } });
});
export { STATUS, depthName };
