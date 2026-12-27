// 任務をタップしたときの動き。確認だけで済むものは1回のタップで終わらせる。
import { $, $$, on } from '../dom.js';
import { sheet } from '../sheet.js';
import { chips, bindChips, scale10, bindTen, numField, readNum } from '../controls.js';
import { S, tx, today } from '../../core/store.js';
import { check, uncheck, addWater, logValue, goalOf, peekDay, planNight, setStock, nightGapHours, swapMission, setDayType, doneCount, chestNeed, chestState, openDailyChest, plan } from '../../game/life.js';
import { HABITS, DAY_TYPES, MOVES, PAIN_ADVICE } from '../../data/habits.js';
import { NIGHT_FOODS, PANTRY_IDEAS } from '../../data/foods.js';
import { icon } from '../icons.js';
import { esc } from '../../core/util.js';
import { fmtDay } from '../../core/time.js';
import { say, toast, showReward, warn, enqueueFirst } from '../show.js';
import { weightSheet } from './weight.js';
import { mealSheet } from './meal.js';
import { go } from '../app.js';
import { sfx } from '../../audio/sound.js';

export function doHabit(key) {
  const d = peekDay(); const h = HABITS[key].how;
  if (h === 'weight') return weightSheet(); if (h === 'meal') return mealSheet(); if (h === 'hunger') return go('hunger'); if (h === 'prep') return prepSheet(); if (h === 'walk') return walkSheet(); if (h === 'train') return trainSheet(); if (h === 'sleep') return sleepSheet(); if (h === 'cond') return condSheet(); if (h === 'reflect') return reflectSheet();
  if (h === 'count') { const r = addWater(1); sfx('record'); const n = peekDay().water; if (!r) toast(`<b>水分 ${n}杯目</b><span>${n < goalOf('water') ? `あと${goalOf('water') - n}杯で任務達成` : '任務は達成済み'}</span>`, { ic: 'water', ms: 1800 }); return null; }
  if (d.done[key]) { say(`${HABITS[key].done}（今日は記録済み）`); return null; }
  return check(key);
}
on('habit', (b, d) => { doHabit(d.k); });

export function runeState(k, d = peekDay()) { const done = !!d.done[k]; if (k === 'water') { const g = goalOf('water'); return { done, p: Math.min(1, (d.water ?? 0) / g), txt: `${d.water ?? 0}/${g}${HABITS.water.unit}` }; } if (k === 'walk' && !done && d.vals.walk) return { done, p: d.vals.walk / goalOf('walk'), txt: `${d.vals.walk}/${goalOf('walk')}分` }; return { done, p: done ? 1 : 0, txt: '' }; }

/** 今日の任務の一覧。入れ替え・種別の変更・取り消しはここで行う。 */
export function missionSheet() {
  const html = () => {
    const d = peekDay(); const T = DAY_TYPES[d.type]; const st = chestState(d);
    return `<div class="chips types">${Object.entries(DAY_TYPES).map(([k, v]) => `<button class="chip ${k === d.type ? 'on' : ''}" data-type="${k}" aria-pressed="${k === d.type}">${v.name}</button>`).join('')}</div><p class="hint">${T.note}。${S.settings.gentle || S.settings.restMode ? '灯火モードのため任務は少なめです。' : `難易度「${plan().name}」で1日${plan().count}つ。`}数が少なくても、1日でもらえる報酬の合計はほとんど変わりません。</p>
      <ul class="mlist">${d.list.map((k) => { const h = HABITS[k]; const s = runeState(k, d); return `<li class="${s.done ? 'done' : ''}"><button class="mdo" data-do="${k}"><span class="mk">${icon(h.icon)}</span><span class="rt"><b>${s.done ? h.done : h.name}</b><small>${s.txt || (s.done ? '達成' : h.goal ? `目標 ${goalOf(k)}${h.unit}` : 'タップで記録')}</small></span>${s.done ? icon('check', 'ok') : ''}</button>${s.done ? (h.how === 'check' ? `<button class="mini" data-undo="${k}" aria-label="${h.name}の印を外す">取り消す</button>` : '') : `<button class="mini" data-swap="${k}" aria-label="${h.name}を別の任務に替える">${icon('swap')}</button>`}</li>`; }).join('')}</ul>
      <div class="chestline ${st}">${icon('chest')}<span>${st === 'taken' ? '今日の宝箱は開封済み' : st === 'ready' ? '宝箱が開けられます' : `あと${chestNeed(d) - doneCount(d)}つ達成すると宝箱が開きます`}</span>${st === 'ready' ? '<button class="btn gold small" data-chest>開ける</button>' : ''}</div>`;
  };
  return sheet({
    title: '今日の任務', cls: 'missions', body: html(), mount(n, close) {
      const b = $('.sheet-b', n); const redraw = () => { b.innerHTML = html(); };
      n.addEventListener('click', (e) => {
        const t = (a) => e.target.closest(`[data-${a}]`)?.dataset[a]; const type = t('type'), dk = t('do'), sw = t('swap'), un = t('undo');
        if (type) { setDayType(type); sfx('tick'); redraw(); } else if (sw) { const x = swapMission(sw); sfx('tick'); redraw(); if (!x) say('替えられる任務がほかにありません', 'info'); } else if (un) { uncheck(un); sfx('back'); redraw(); toast('<b>印を外した</b><span>受け取った報酬はそのままです</span>', { ic: 'check' }); } else if (e.target.closest('[data-chest]')) { close(); openChest(); } else if (dk) { const how = HABITS[dk].how; if (how === 'check' || how === 'count') { doHabit(dk); redraw(); } else { close(); setTimeout(() => doHabit(dk), 60); } }
      });
    },
  });
}
on('missions', () => { missionSheet(); });
export function openChest() { const r = openDailyChest(); if (r) enqueueFirst(() => showReward({ title: { wood: '宝箱を開けた', silver: '銀の宝箱を開けた', gold: '金の宝箱を開けた', star: '星の宝箱を開けた' }[r.tier], reward: r, chest: true, tier: r.tier })); }
on('chest', () => { chestState() === 'ready' ? openChest() : missionSheet(); });

export function walkSheet() {
  let v = peekDay().vals.walk ?? 0;
  return sheet({ title: '歩いた時間を記録する', body: `<p class="lead">今日の合計。買い物や通勤で歩いたぶんも数えてください。</p>${chips('min', [5, 10, 15, 20, 30, 45, 60].map((x) => [x, `${x}分`]), v)}<div class="grid2">${numField('walk', 'ほかの時間', '分', v || '')}${numField('steps', '歩数', '歩', peekDay().vals.steps)}</div><p class="hint">今日の目標は${goalOf('walk')}分。${S.profile.care.length ? 'つらいときは途中でやめて大丈夫です。' : ''}</p>`, foot: '<button class="btn main save">記録する</button>', mount(n, close) { bindChips(n, 'min', (x) => { $('[name=walk]', n).value = x; }); $('.save', n).onclick = () => { v = readNum(n, 'walk', 1, 1200); if (!v) { warn('時間を選んでください'); return; } const r = logValue('walk', { walk: v, steps: readNum(n, 'steps', 0, 200000) }); close(); if (!r) { sfx('record'); say(`歩いた時間を${v}分にした`, 'boot'); } }; } });
}
export function trainSheet() {
  const gentle = S.profile.care.length > 0; let place = S.profile.place; const done = new Set(peekDay().vals.moves ?? []); let pain = null;
  const list = () => MOVES[place].filter((m) => !gentle || m.care).map((m) => `<button class="row pickrow ${done.has(m.name) ? 'on' : ''}" data-mv="${m.name}" aria-pressed="${done.has(m.name)}"><span class="part">${m.part}</span><span class="rt"><b>${m.name}</b><small>${m.note}</small></span>${icon('check', 'ok')}</button>`).join('');
  return sheet({
    title: '体を動かす', cls: 'tall', body: `<h3>今の痛み・だるさ</h3>${chips('pain', [[0, 'ない'], [2, '少しある'], [4, 'つらい']], null)}<div class="advice" hidden><p>${PAIN_ADVICE}</p><button class="btn small restnow">今日は「しっかり休む」にする</button></div><div class="mv">${gentle ? `<p class="hint">${S.profile.care.map(esc).join('・')}をいたわる設定のため、負担の少ない種目だけを出しています。</p>` : ''}${chips('place', [['home', '自宅'], ['gym', 'ジム']], place)}<div class="mvl">${list()}</div><p class="hint">1種目、数回だけでも達成です。息を止めず、痛みが出たらすぐにやめてください。</p></div>`,
    foot: '<button class="btn main save">記録する</button>', mount(n, close) {
      bindChips(n, 'pain', (v) => { pain = +v; $('.advice', n).hidden = pain < 4; $('.mv', n).hidden = pain >= 4; $('.save', n).hidden = pain >= 4; }); bindChips(n, 'place', (v) => { place = v; $('.mvl', n).innerHTML = list(); });
      n.addEventListener('click', (e) => { const b = e.target.closest('[data-mv]'); if (!b) return; const k = b.dataset.mv; done.has(k) ? done.delete(k) : done.add(k); b.classList.toggle('on', done.has(k)); b.setAttribute('aria-pressed', done.has(k)); sfx('tick'); });
      $('.restnow', n).onclick = () => { logValue('cond', { pain }); setDayType(S.settings.restMode ? 'rest' : 'sick'); check('rest'); close(); };
      $('.save', n).onclick = () => { if (!done.size) { warn('行った種目を1つ選んでください'); return; } const r = logValue('train', { moves: [...done], pain }); close(); if (!r) say('運動の記録を更新した', 'dumbbell'); };
    },
  });
}
export function sleepSheet() {
  const v = peekDay().vals; let q = v.sleepq ?? null;
  return sheet({ title: '睡眠を記録する', body: `<div class="grid2"><label class="field"><span>寝た時刻</span><input type="time" name="b" value="${v.bed ?? (+S.profile.bed.split(':')[0] % 24 + '').padStart(2, '0') + ':' + S.profile.bed.split(':')[1]}"></label><label class="field"><span>起きた時刻</span><input type="time" name="w" value="${v.wake ?? '07:00'}"></label></div><p class="lead slp"></p><h3>目覚めの感じ</h3>${chips('q', [[1, '重い'], [2, 'ふつう'], [3, 'すっきり']], q)}`, foot: '<button class="btn main save">記録する</button>', mount(n, close) {
    const b = $('[name=b]', n), w = $('[name=w]', n); const mins = () => { const m = (s) => { const [h, x] = s.split(':').map(Number); return h * 60 + x; }; return b.value && w.value ? (m(w.value) - m(b.value) + 1440) % 1440 : 0; }; const show = () => { const x = mins(); $('.slp', n).innerHTML = `およそ <b class="num">${Math.floor(x / 60)}</b>時間<b class="num">${x % 60}</b>分`; }; b.oninput = w.oninput = show; show(); bindChips(n, 'q', (x) => { q = +x; });
    $('.save', n).onclick = () => { const r = logValue('sleep', { sleep: mins(), bed: b.value, wake: w.value, sleepq: q }); close(); if (!r) say('睡眠の記録を更新した', 'bed'); }; } });
}
export function condSheet() {
  const v = peekDay().vals; let c = v.cond ?? null, p = v.pain ?? null;
  return sheet({ title: '体調を残す', body: `<h3>今日の調子</h3>${chips('c', [[1, 'しんどい'], [2, 'いまひとつ'], [3, 'ふつう'], [4, '良い'], [5, 'とても良い']], c)}<h3>痛みやだるさ</h3>${chips('p', [[0, 'ない'], [2, '少しある'], [4, 'つらい']], p)}<div class="advice" ${p >= 4 ? '' : 'hidden'}><p>${PAIN_ADVICE}</p></div><label class="field"><span>ひとこと（任意）</span><input name="note" maxlength="120" value="${esc(v.condNote ?? '')}"></label>`, foot: '<button class="btn main save">記録する</button>', mount(n, close) {
    bindChips(n, 'c', (x) => { c = +x; }); bindChips(n, 'p', (x) => { p = +x; $('.advice', n).hidden = p < 4; });
    $('.save', n).onclick = () => { if (c == null && p == null) { warn('今日の調子を1つ選んでください'); return; } const r = logValue('cond', { cond: c, pain: p, condNote: $('[name=note]', n).value.trim() }); close(); if (!r) say('体調の記録を更新した', 'heart'); if ((c === 1 || p >= 4) && !['sick', 'rest'].includes(peekDay().type)) setTimeout(() => offerRest(), 500); }; } });
}
async function offerRest() { const { ask } = await import('../sheet.js'); if (await ask({ title: '今日は休む日にしますか', text: '任務を「休む・水分・体調」などの軽いものに替えます。報酬の合計はほとんど変わりません。', ok: '休む日にする', cancel: 'このままにする' })) { setDayType('sick'); say('今日を休む日にした', 'rest'); } }
export function reflectSheet() {
  const v = peekDay().vals;
  return sheet({ title: '今日をふり返る', body: `<p class="lead">できたことを1つだけ。小さなことで十分です。</p>${chips('t', ['ごはんを食べた', '水を飲んだ', '早めに休んだ', '夜食を選んで食べた', '少し歩いた', '記録を開いた'].map((x) => [x, x]), null)}<label class="field"><span>ひとこと</span><textarea name="t" rows="3" maxlength="300">${esc(v.reflect ?? '')}</textarea></label>`, foot: '<button class="btn main save">記録する</button>', mount(n, close) {
    const a = $('textarea', n); bindChips(n, 't', (x) => { a.value = a.value ? `${a.value}、${x}` : x; });
    $('.save', n).onclick = () => { if (!a.value.trim()) { warn('ひとことだけ書いてください'); return; } const r = logValue('reflect', { reflect: a.value.trim() }); close(); if (!r) say('ふり返りを更新した', 'quill'); }; } });
}
/** 夜食を先に決めておく + 家にある食品の管理 */
export function prepSheet({ onlyStock = false } = {}) {
  const sel = new Set(S.pantry.plan?.day === today() ? S.pantry.plan.items : []);
  const html = () => { const st = S.pantry.stock; const names = [...new Set([...st.map((s) => s.name), ...(onlyStock ? [] : NIGHT_FOODS.filter((f) => f.where !== 'conv').map((f) => f.name))])]; const ideas = PANTRY_IDEAS.filter((x) => !st.some((s) => s.name === x));
    return `${onlyStock ? '' : `<p class="lead">夕食から寝るまで約${nightGapHours()}時間。お腹が空く前提で、先に1つ決めておくと楽になります。</p><h3>今夜の候補</h3><div class="chips">${names.map((x) => `<button class="chip ${sel.has(x) ? 'on' : ''}" data-pl="${esc(x)}" aria-pressed="${sel.has(x)}">${esc(x)}</button>`).join('')}</div>`}<h3>家にある食品</h3>${st.length ? `<ul class="stock">${st.map((s) => `<li><span>${esc(s.name)}</span><button data-dec="${esc(s.name)}" aria-label="${esc(s.name)}を1つ減らす">${icon('minus')}</button><b class="num">${s.n}</b><button data-inc="${esc(s.name)}" aria-label="${esc(s.name)}を1つ増やす">${icon('plus')}</button></li>`).join('')}</ul>` : '<p class="hint">登録しておくと、「お腹が空いた」画面にすぐ出てきます。</p>'}<div class="chips ideas">${ideas.map((x) => `<button class="chip" data-inc="${x}">${icon('plus')}${x}</button>`).join('')}</div><div class="add one"><input name="own" maxlength="30" placeholder="ほかの食品を入力" aria-label="ほかの食品を入力" enterkeyhint="done"><button class="btn small" data-own>追加</button></div>`; };
  return sheet({
    title: onlyStock ? '家にある食品' : '夜食を先に決めておく', cls: 'tall', body: html(), foot: `<button class="btn main save">${onlyStock ? '閉じる' : '今夜はこれにする'}</button>`, mount(n, close) {
      const b = $('.sheet-b', n); const draw = () => { const y = b.scrollTop; b.innerHTML = html(); b.scrollTop = y; }; const own = () => { const i = $('[name=own]', n); const x = i.value.trim(); if (x) { setStock(x, (S.pantry.stock.find((s) => s.name === x)?.n ?? 0) + 1); sfx('tick'); draw(); } };
      n.addEventListener('click', (e) => { const g = (a) => e.target.closest(`[data-${a}]`)?.dataset[a]; const p = g('pl'), i = g('inc'), d = g('dec'); const cur = (x) => S.pantry.stock.find((s) => s.name === x)?.n ?? 0; if (p) sel.has(p) ? sel.delete(p) : sel.add(p); else if (i) setStock(i, cur(i) + 1); else if (d) setStock(d, cur(d) - 1); else if (e.target.closest('[data-own]')) { own(); return; } else return; sfx('tick'); draw(); });
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.name === 'own' && !e.isComposing) own(); });
      $('.save', n).onclick = () => { if (onlyStock) { close(); return; } if (!sel.size) { warn('今夜の候補を1つ選んでください'); return; } const r = planNight([...sel]); close(); if (!r) say('今夜の夜食を決め直した', 'moon'); };
    },
  });
}
on('stock', () => { prepSheet({ onlyStock: true }); }); on('prep', () => { prepSheet(); });
/** 過去の日の詳細。あとから書き足せる。 */
export function vals(v) {
  const o = []; if (v.walk) o.push(['boot', `歩いた時間 ${v.walk}分${v.steps ? `（${v.steps}歩）` : ''}`]); if (v.moves?.length) o.push(['dumbbell', v.moves.join('、')]); if (v.sleep) o.push(['bed', `睡眠 ${Math.floor(v.sleep / 60)}時間${v.sleep % 60}分`]); if (v.cond || v.pain != null) o.push(['heart', `体調 ${['', 'しんどい', 'いまひとつ', 'ふつう', '良い', 'とても良い'][v.cond] ?? ''}${v.pain ? `　痛み・だるさ ${v.pain >= 4 ? 'つらい' : '少しある'}` : ''}${v.condNote ? `　${esc(v.condNote)}` : ''}`]); if (v.hungers?.length) o.push(['flame', `空腹度 ${v.hungers.map((h) => h.v).join('、')}`]); if (v.reflect) o.push(['quill', esc(v.reflect)]); return o;
}
export { fmtDay, tx, $$ };
