// 戦闘画面。計算(Battle)の出来事を1つずつ演出へ変換する。
import { $, el, on, countUp, buzz } from '../dom.js';
import { app, register, go } from '../app.js';
import { S, tx } from '../../core/store.js';
import { icon } from '../icons.js';
import { bar, elem, rewards, tile, itemImg, itemName, itemLines } from '../parts.js';
import { fmt, wait } from '../../core/util.js';
import { CHAPTER, ENEMIES, STATUS } from '../../data/world.js';
import { RARITY, RARITY_KEYS } from '../../data/items.js';
import { calcStats, needExp } from '../../game/stats.js';
import { startBattle, settle, isOpen, depthName, recommend } from '../../game/adventure.js';
import { affinity } from '../../game/battle.js';
import { sfx, bgm } from '../../audio/sound.js';
import { merge } from '../../game/rewards.js';
import { sheet } from '../sheet.js';
import { pause, resume, say } from '../show.js';
let b = null, run = 0, quit = false, lvBefore = null;
const setBar = (root, sel, v, m) => { const n = $(sel, root); if (!n) return; $('i', n).style.transform = `scaleX(${Math.max(0, v / m)})`; };
function foe(root) {
  const e = b.e; $('.foeinfo', root).innerHTML = `<div class="fn">${elem(e.elem)}<b>${e.name}</b><small>Lv<span class="num">${e.lv}</span></small><em>${b.waves.length > 1 ? `${b.w + 1}/${b.waves.length}` : ''}</em></div>${bar(e.hp, e.maxHp, 'ehp', '敵のHP')}<div class="st est"></div>`;
  const a = affinity(b.h.elem, e.elem); if (a !== 1) $('.foeinfo .fn', root).append(el(`<i class="aff ${a > 1 ? 'good' : 'bad'}">${a > 1 ? '有利' : '不利'}</i>`));
}
function status(root) { const f = (st) => Object.entries(st).filter(([, n]) => n > 0).map(([k]) => `<i style="--c:${STATUS[k].color}">${STATUS[k].name}</i>`).join(''); $('.est', root).innerHTML = f(b.e.st); $('.hst', root).innerHTML = f(b.h.st); }
function hero(root) { const h = b.h; setBar(root, '.hhp', h.hp, h.maxHp); $('.hpn', root).textContent = `${fmt(h.hp)} / ${fmt(h.maxHp)}`; const g = Math.min(100, h.gauge); const u = $('.ult', root); u.style.setProperty('--g', g / 100); u.classList.toggle('ready', g >= 100); u.disabled = g < 100 || b.auto; $('.ult small', root).textContent = b.auto ? '自動' : g >= 100 ? '放つ' : `${Math.floor(g)}%`; }
const call = (root, t, cls = '') => { const n = el(`<p class="call ${cls}">${t}</p>`); $('.calls', root).replaceChildren(n); setTimeout(() => n.remove(), 1300); };
function number(root, x, y, ev) { const box = $('.nums', root); const n = el(`<span class="dmg ${ev.by === 'e' ? 'in' : ''} ${ev.crit ? 'crit' : ''} ${ev.ult ? 'ultn' : ''} ${ev.heal ? 'heal' : ''}" style="left:${x}px;top:${y}px">${ev.crit && !ev.ult ? '<small>会心</small>' : ''}<b class="num">${ev.heal ? '+' : ''}${fmt(ev.dmg)}</b>${ev.el > 1 ? '<small>弱点</small>' : ''}</span>`); box.append(n); while (box.children.length > 14) box.firstChild.remove(); setTimeout(() => n.remove(), 900); }

async function play(ev, root, sc) {
  const battle = b;
  switch (ev.type) {
    case 'hit': if (ev.by === 'h') { if (ev.skill === 'ult') break; if (ev.i === 0 && ev.name) { call(root, ev.name); sfx(ev.skill === 'flash' ? 'cast' : 'slash'); } const p = sc.heroHit(ev, ev.skill === 'flash'); setTimeout(() => { if (!root.isConnected || root.classList.contains('settling')) return; sfx(ev.crit ? 'crit' : 'slash'); if (ev.crit) buzz(14); }, 110 / sc.speed); await p; setBar(root, '.ehp', ev.hp, battle.cur.maxHp); } else { if (ev.i === 0 && ev.name) call(root, ev.name, 'foe'); const p = sc.enemyHit(ev); setTimeout(() => { if (!root.isConnected || root.classList.contains('settling')) return; sfx(ev.skill === 'heavy' ? 'heavy' : 'hit'); buzz(ev.skill === 'heavy' ? 40 : 8); }, 120 / sc.speed); await p; setBar(root, '.hhp', ev.hp, battle.h.maxHp); $('.hpn', root).textContent = `${fmt(ev.hp)} / ${fmt(battle.h.maxHp)}`; } break;
    case 'ult': { call(root, ev.name, 'ultc'); sfx('cutin'); setTimeout(() => { if (!root.isConnected || root.classList.contains('settling')) return; sfx('ult'); buzz([30, 30, 80]); }, 1500 / sc.speed); await sc.ult(battle.ultHit); setBar(root, '.ehp', battle.ultHit.hp, battle.cur.maxHp); break; }
    case 'evade': call(root, '風渡り・回避'); await sc.evade(); break;
    case 'break': sfx('break'); call(root, '大技を崩した', 'brk'); sc.charge(false); $('.warnc', root).hidden = true; await sc.wait(0.35); break;
    case 'charge': sfx('charge'); $('.warnc', root).hidden = false; $('.warnc span', root).textContent = `${ev.name}を溜めている`; await sc.charge(true); await sc.wait(0.35); break;
    case 'phase': sfx('heavy'); call(root, '王の火が燃え上がる', 'foe'); await sc.phase(); break;
    case 'heal': call(root, ev.name); sfx('heal'); { const [x, y] = sc.hc(); number(root, x, y - 90, { dmg: ev.v, heal: true, by: 'e' }); } setBar(root, '.hhp', ev.hp, battle.h.maxHp); await sc.heal(); break;
    case 'eheal': setBar(root, '.ehp', ev.hp, battle.cur.maxHp); { const [x, y] = sc.ec(); number(root, x, y - 60, { dmg: ev.v, heal: true }); } break;
    case 'status': if (ev.k === 'freeze') sfx('freeze'); status(root); break;
    case 'dot': { const [x, y] = ev.who === 'h' ? sc.hc() : sc.ec(); number(root, x + 40, y - 40, { dmg: ev.dmg, by: ev.who === 'h' ? 'e' : 'h' }); setBar(root, ev.who === 'h' ? '.hhp' : '.ehp', ev.hp, ev.who === 'h' ? battle.h.maxHp : battle.cur.maxHp); await sc.wait(0.15); break; }
    case 'frozen': call(root, ev.who === 'h' ? '凍りついて動けない' : `${battle.cur.name}は凍っている`, ev.who === 'h' ? 'foe' : ''); await sc.wait(0.4); break;
    case 'die': sfx('die'); $('.warnc', root).hidden = true; await sc.die(); break;
    case 'wave': battle.cur = battle.e; sc.setEnemy(battle.e.key); foe(root); hero(root); await sc.appear(); break;
    case 'win': await sc.victory(); break;
    case 'lose': sfx('lose'); $('.warnc', root).hidden = true; await sc.lose(); break;
    default:
  }
}
async function loop(root, id, sc) {
  sc.onNumber = (x, y, ev) => number(root, x, y, ev); sc.speed = S.game.speed; app.stage.skipping = false; const st = b.stage;
  bgm(st.boss ? 'boss' : 'battle'); foe(root); hero(root); call(root, st.boss ? st.line : st.name, 'stage'); await sc.appear(); if (st.boss) await sc.wait(0.5);
  while (!b.over && run === id && !quit) {
    b.cur = b.e; const evs = b.step(); b.ultHit = evs.find((e) => e.type === 'hit' && e.skill === 'ult');
    for (const ev of evs) { if (run !== id || quit) return; await play(ev, root, sc); } if (run !== id || quit) return;
    hero(root); status(root); if (evs.some((e) => e.type === 'hit' && e.skill === 'heavy')) { $('.warnc', root).hidden = true; sc.charge(false); } await sc.wait(0.08);
  }
  if (run === id && !quit) await finish(root, id);
}
async function finish(root, id) {
  if (run !== id) return;
  root.classList.add('settling');
  const g0 = lvBefore; const r = settle(b); if (!r) return; app.stage.skipping = false; const win = r.win; const items = [...r.reward.items, ...(r.first?.items ?? [])]; bgm('home'); await wait(win ? 250 : 500); if (id !== run) return; sfx(win ? 'win' : 'lose');
  const next = win && r.stage.id < 10 && isOpen(r.stage.id + 1, r.depth) ? r.stage.id + 1 : null; const tot = merge([r.reward, r.first]); const need = needExp(S.game.lv);
  root.querySelectorAll('.bh, .bf').forEach((x) => { x.inert = true; }); root.classList.add('ended');
  const n = el(`<div class="result ${win ? 'win' : 'lose'}"><div class="rin"><h2>${win ? '勝利' : '撤退'}</h2><p class="sub">${depthName(r.depth) ? depthName(r.depth) + ' ' : ''}第${r.stage.id}階 ${r.stage.name}${win ? (r.first ? 'を初めて突破した' : 'を突破した') : ''}</p>
    ${win ? '' : `<p class="lead">失ったものはありません。${calcStats().power < recommend(r.stage, r.depth) ? '装備の強化や今日の任務で力をつけて、また挑みましょう。' : 'あと少しでした。大技の溜めに奥義を合わせると有利になります。'}</p>`}
    <div class="xpb"><span>Lv <b class="num">${S.game.lv}</b>${S.game.lv > g0.lv ? '<em>レベルアップ</em>' : ''}</span>${bar(S.game.exp, need, 'exp', '経験値')}</div>
    ${rewards(tot, true)}${r.blessed ? `<p class="bl">${icon('bless')}加護で報酬が2倍（残り${S.game.bless}）</p>` : ''}${r.reward.melted ? `<p class="bl">${icon('stone')}低レアリティの装備を自動で分解した</p>` : ''}
    ${items.length ? `<div class="loot ${S.settings.light || S.settings.skipFx ? '' : 'prized'}">${items.map((i) => tile(i, 'lootItem')).join('')}</div>` : ''}<p class="stat">与えたダメージ <b class="num">${fmt(r.stats.dealt)}</b>　会心 <b class="num">${r.stats.crits}</b>回${r.stats.breaks ? `　大技崩し <b class="num">${r.stats.breaks}</b>回` : ''}</p>
    <div class="rf">${next ? `<button class="btn main wide" data-r="next">第${next}階へ進む</button>` : ''}<button class="btn ${next ? 'ghost' : 'main'}" data-r="again">もう一度挑む</button>${win ? '' : '<button class="btn ghost" data-r="grow">育成する</button>'}<button class="btn ghost" data-r="map">地図へ戻る</button></div></div></div>`);
  root.append(n); void n.offsetWidth; n.classList.add('in'); const best = items.reduce((m, i) => Math.max(m, RARITY_KEYS.indexOf(i.rar)), -1); if (best >= 3) setTimeout(() => sfx('rare'), 600);
  n.addEventListener('click', async (e) => { const t = e.target.closest('[data-r]'); if (!t || n.dataset.done) return; n.dataset.done = 1; sfx('tap'); const to = { next: ['battle', { id: next }], again: ['battle', { id: r.stage.id }], grow: ['grow', { tab: 'gear' }], map: ['adventure'] }[t.dataset.r]; await go(...to); });
}
register('battle', {
  bgm: 'battle', view: 'home',
  html: () => `<div class="nums" aria-hidden="true"></div><header class="bh"><button class="ib" data-a="bquit" aria-label="戦闘をやめる">${icon('close')}</button><div class="foeinfo"></div></header><p class="warnc" hidden role="status">${icon('flame')}<span></span><em>奥義で崩せる</em></p><div class="calls"></div>
    <footer class="bf"><div class="hstat"><div class="st hst"></div><p><b>${S.profile.name ? '' : ''}HP</b><span class="hpn num"></span></p>${bar(1, 1, 'hhp', '主人公のHP')}</div><div class="bctl"><button class="btn ghost small" data-a="bspeed" aria-label="戦闘の速さ">速さ <b class="num">×${S.game.speed}</b></button><button class="btn ghost small" data-a="bauto" aria-pressed="${S.game.auto}">奥義 ${S.game.auto ? '自動' : '手動'}</button><button class="btn ghost small" data-a="bskip">${icon('skip')}結果へ</button></div><button class="ult" data-a="bult" aria-label="奥義 黎明一閃"><span>${icon('power')}</span><b>奥義</b><small></small></button></footer>`,
  stage(a, back) {
    if (back) return null;
    app.stage.hold(false);
    const st = CHAPTER.stages[a.id - 1];
    b = startBattle(st);
    b.cur = b.e;
    lvBefore = { lv: S.game.lv };
    return app.stage.go('battle', {
      form: S.game.form, bg: st.bg ?? CHAPTER.bg, enemy: b.e.key,
      enemies: b.waves.map(w => w.key), elem: calcStats().elem,
    }, { fade: 0.3 }).catch(() => null);
  },
  mount(root, arg, staged) {
    quit = false;
    pause();
    const id = ++run;
    const footer = $('.bf', root);
    footer.inert = true;
    root.classList.add('preparing');
    const loading = el('<p class="encounter">戦場へ移動中…</p>');
    root.append(loading);
    // 前の戦闘がまだ画面に残っていても、今回の遷移が完了するまで操作も計算も開始しない。
    staged.then(async sc => {
      if (id !== run) return;
      if (!sc || sc !== app.stage.scene || !sc.ready) {
        loading.textContent = '戦闘画像を読み込めませんでした。報酬や加護は変わりません。';
        const retry = el('<button class="btn main">読み込み直す</button>');
        retry.onclick = () => go('battle', arg);
        loading.append(retry);
        return;
      }
      loading.remove();
      root.classList.remove('preparing');
      footer.inert = false;
      const measure = () => {
        const box = root.getBoundingClientRect();
        sc.top = $('.bh',root).getBoundingClientRect().bottom - box.top + 6;
        sc.bottom = box.bottom - footer.getBoundingClientRect().top + 6;
      };
      this.observer = new ResizeObserver(measure);
      for (const n of [root,footer,$('.bh',root)]) this.observer.observe(n);
      measure();
      await loop(root, id, sc);
    }).catch(err => {
      if (id !== run) return;
      console.error(err);
      go('adventure');
      say('戦闘を中断しました。もう一度挑めます。');
    });
  },
  leave() { this.observer?.disconnect(); run++; quit = true; app.stage.skipping = false; setTimeout(resume, 350); },
});
on('bspeed', (btn) => { const v = S.game.speed % 4 + 1; tx((t) => { S.game.speed = v; t.kv('game'); }); app.stage.scene.speed = v; $('b', btn).textContent = `×${v}`; });
on('bauto', (btn) => { b.auto = !b.auto; tx((t) => { S.game.auto = b.auto; t.kv('game'); }); btn.setAttribute('aria-pressed', b.auto); btn.innerHTML = `奥義 ${b.auto ? '自動' : '手動'}`; hero(app.screen.root); });
on('bult', () => { if (b && !b.over && b.ultReady) { b.wantUlt = true; say('次の行動で奥義を放つ', 'power', true); } });
on('bskip', () => { if (!b || app.screen.root.classList.contains('preparing') || app.screen.root.classList.contains('settling')) return; const id = ++run; b.finish(); app.stage.skipping = true; app.stage.scene.finishTweens(); const sc = app.stage.scene; sc.setEnemy(b.e.key); if (b.over === 'win') { sc.e.a = 0; sc.h.pose = 'win'; } finish(app.screen.root, id); });
on('bquit', () => { if (b?.over) return; quit = true; run++; go('adventure'); });
on('lootItem', (btn, d) => { const it = S.items.get(d.id); if (!it) return; sheet({ title: itemName(it), cls: 'itemsheet', body: `<div class="ihead" style="--r:${RARITY[it.rar].color}"><img src="${itemImg(it.base)}" alt=""><div><b class="rarl">${it.rar}</b></div></div>${itemLines(it)}<p class="hint">装備や強化は「育成」の「装備」でできます。</p>` }); });
export { countUp, ENEMIES };
