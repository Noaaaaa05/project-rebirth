import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, setClock } from './setup.mjs';
import { S, tx } from '../js/core/store.js';
import * as T from '../js/core/time.js';
import { migrate, normalize, SCHEMA, DEFAULTS } from '../js/core/schema.js';
import { digest } from '../js/core/util.js';
import * as L from '../js/game/life.js';
import * as A from '../js/game/adventure.js';
import * as E from '../js/game/equipment.js';
import { calcStats, needExp, markLevel } from '../js/game/stats.js';
import { claim, claimMilestone, openMilestones } from '../js/game/rewards.js';
import { Battle, enemyStats, affinity } from '../js/game/battle.js';
import { HABITS, DAY_TYPES } from '../js/data/habits.js';
import { ITEMS, SETS } from '../js/data/items.js';
import { ENEMIES, CHAPTER } from '../js/data/world.js';

test('日付: 日本時間と生活日の区切り', () => {
  const at = (s) => Date.parse(s);
  assert.equal(T.lifeDay(at('2030-01-02T01:30:00+09:00'), 4), '2030-01-01', '深夜1:30は前日の生活日');
  assert.equal(T.lifeDay(at('2030-01-02T03:59:59+09:00'), 4), '2030-01-01');
  assert.equal(T.lifeDay(at('2030-01-02T04:00:00+09:00'), 4), '2030-01-02');
  assert.equal(T.lifeDay(at('2030-01-02T00:10:00+09:00'), 0), '2030-01-02');
  assert.equal(T.lifeDay(at('2029-12-31T20:00:00Z'), 4), '2030-01-01', '端末がUTCでも日本の日付');
  assert.equal(T.hm(T.atOf('2030-01-01', '01:20', 4)), '01:20');
  assert.equal(T.lifeDay(T.atOf('2030-01-01', '01:20', 4), 4), '2030-01-01', '保存→復元で生活日が変わらない');
  assert.equal(T.hmLate(T.atOf('2030-01-01', '00:30', 4), 4), '24:30');
  assert.equal(T.addDays('2032-02-28', 1), '2032-02-29');
  assert.equal(T.diffDays('2029-12-31', '2030-01-02'), 2);
  assert.ok(!T.validDay('2030-02-30'));
});

test('報酬: 同じ日・同じ習慣は一度だけ', () => {
  fresh(); setClock('2030-01-01T12:00:00+09:00');
  const a = L.saveWeight({ day: '2030-01-01', kg: 70 });
  assert.ok(a.reward.exp > 0);
  const snap = JSON.stringify([S.game.exp, S.game.lv, S.game.gold]);
  assert.equal(L.saveWeight({ day: '2030-01-01', kg: 71 }).reward, null, '上書きでは増えない');
  L.deleteRow('weights', a.row.id);
  assert.equal(L.saveWeight({ day: '2030-01-01', kg: 70 }).reward, null, '削除→再登録でも増えない');
  L.uncheck('weigh'); assert.equal(L.check('weigh'), null, '印を外して付け直しても増えない');
  assert.equal(JSON.stringify([S.game.exp, S.game.lv, S.game.gold]), snap);
  assert.equal(S.weights.size, 1, '同じ日の体重は1件にまとまる');
  assert.equal(S.game.active, 1);
});

test('報酬: 日付が変われば新しい任務、時計を戻しても二重にならない', () => {
  fresh(); setClock('2030-01-01T23:50:00+09:00');
  assert.ok(L.check('veg'));
  setClock('2030-01-02T03:30:00+09:00'); assert.equal(L.check('veg'), null, '区切り前はまだ同じ日');
  setClock('2030-01-02T04:05:00+09:00'); assert.ok(L.check('veg')); assert.equal(S.game.active, 2);
  setClock('2030-01-01T12:00:00+09:00'); assert.equal(L.check('veg'), null); assert.equal(S.game.active, 2);
});

test('宝箱・累計記念・加護も一度だけ', () => {
  fresh(); setClock('2030-01-01T12:00:00+09:00');
  assert.equal(L.openDailyChest(), null, '達成前は開かない');
  for (const k of L.peekDay().list) L.check(k);
  assert.ok(L.openDailyChest()); assert.equal(L.openDailyChest(), null);
  assert.equal(openMilestones().length, 1);
  assert.ok(tx((t) => claimMilestone(t, 1))); assert.equal(tx((t) => claimMilestone(t, 1)), null);
  assert.equal(tx((t) => claimMilestone(t, 7)), null, '未到達は受け取れない');
  const b = S.game.bless; L.onOpen(); const c = S.game.bless; L.onOpen(); assert.equal(S.game.bless, c); assert.equal(c, b + 3);
});

test('復帰: 長く空けても何も減らず、贈り物がある', () => {
  fresh(); setClock('2030-01-01T12:00:00+09:00'); L.check('meal');
  const before = structuredClone(S.game);
  setClock('2030-06-01T12:00:00+09:00');
  const o = L.onOpen();
  assert.ok(o.back.reward.exp > 0); assert.equal(o.back.away, 151);
  assert.ok(S.game.lv >= before.lv && S.game.gold >= before.gold && S.game.active === before.active);
  assert.equal(L.onOpen().back, null, '同じ日に二度は出ない');
});

test('14日目の提案は一度だけ、灯火モードで任務は2つ・報酬は大きく減らない', () => {
  fresh({ profile: { startDay: '2030-01-01' } }); setClock('2030-01-15T12:00:00+09:00');
  assert.ok(L.onOpen().offerGentle); L.markOffer('gentle14'); assert.ok(!L.onOpen().offerGentle);
  const n = L.peekDay().list; assert.equal(n.length, 5);
  S.settings.gentle = true; const g = L.peekDay().list; assert.equal(g.length, 2);
  const sum = (l, m) => l.reduce((s, k) => s + HABITS[k].exp * m, 0);
  assert.ok(sum(g, 2.3) > sum(n, 1) * 0.8);
});

test('日の種類: 体調不良・痛みのある日は運動の任務を出さない', () => {
  fresh(); setClock('2030-01-01T12:00:00+09:00');
  for (const diff of ['easy', 'normal', 'hard']) {
    S.settings.difficulty = diff; L.setDayType('sick');
    assert.ok(!L.peekDay().list.some((k) => ['train', 'walk', 'weigh'].includes(k)));
  }
  L.setDayType('off'); S.settings.difficulty = 'hard';
  L.logValue('cond', { feel: 2, pain: 6 }); L.reshuffle();
  assert.ok(!L.peekDay().list.includes('train'));
  for (const t of Object.values(DAY_TYPES)) for (const k of [...t.core, ...t.pool]) assert.ok(HABITS[k], k);
});

test('任務の入れ替え・難易度変更でも達成済みは残る', () => {
  fresh(); setClock('2030-01-01T12:00:00+09:00');
  const first = L.peekDay().list[0]; L.check(first);
  assert.equal(L.swapMission(first), null);
  const target = L.peekDay().list[2]; const nx = L.swapMission(target);
  assert.ok(nx && !L.peekDay().list.includes(target) && L.peekDay().list.includes(nx));
  S.settings.difficulty = 'easy'; L.reshuffle(); assert.ok(L.peekDay().list.includes(first)); assert.equal(L.peekDay().list.length, 3);
});

test('食事: 夜食は減点なし、準備した品なら追加報酬、過去日の追記は任務報酬なし', () => {
  fresh(); setClock('2030-01-02T00:40:00+09:00');
  L.planNight(['ゆで卵', 'みそ汁・スープ']);
  const g0 = S.game.gold;
  const r = L.saveMeal({ day: '2030-01-01', at: Date.now(), kind: 'night', items: ['ゆで卵'], drinks: ['お茶'], hunger: 8 });
  assert.ok(r.rewards.length >= 4); assert.ok(S.game.gold > g0); assert.equal(S.game.count.night, 1);
  assert.equal(L.saveMeal({ day: '2029-12-20', at: Date.now(), kind: 'lunch', items: ['うどん'] }).rewards.length, 0);
  assert.equal(L.guessKind(), 'night'); assert.equal(L.lastMeal().items[0], 'ゆで卵');
});

test('体重は能力に影響しない', () => {
  fresh(); setClock('2030-01-05T12:00:00+09:00'); L.saveWeight({ day: '2030-01-05', kg: 80 });
  const p = calcStats().power; L.saveWeight({ day: '2030-01-05', kg: 120 }); assert.equal(calcStats().power, p);
  L.saveWeight({ day: '2030-01-04', kg: 50 }); assert.equal(calcStats().power, p);
});

test('平均・BMI・ペースの知らせ', () => {
  fresh();
  const l = []; for (let i = 0; i < 14; i++) l.push({ day: T.addDays('2030-01-01', i), kg: 80 - i * 0.05 });
  assert.equal(L.avg(l, '2030-01-14', 7).toFixed(2), '79.50'); assert.equal(L.paceNote(l), null);
  assert.ok(L.paceNote(l.map((w, i) => ({ ...w, kg: 80 - i * 0.4 })))); assert.equal(L.bmi(68, 170).toFixed(1), '23.5');
  assert.equal(L.bmi(68, null), null);
});

test('レベル: 上限なし・刻印は累計で育つ', () => {
  fresh();
  tx((t) => claim(t, null, { exp: 5e7 })); assert.ok(S.game.lv > 400); assert.ok(S.game.exp < needExp(S.game.lv));
  assert.deepEqual([0, 1, 2, 3, 6, 10, 55].map(markLevel), [0, 1, 1, 2, 3, 4, 10]);
});

test('装備: 強化・分解・施錠・おすすめ', () => {
  fresh();
  const a = E.makeItem('w_fang', 'N', 1); const b = E.makeItem('w_king', 'UR', 5); const c = E.makeItem('w_tear', 'N', 3);
  assert.equal(c.rar, 'R', '下限より低いレアリティにはならない'); assert.equal(b.subs.length, 4);
  tx((t) => { for (const i of [a, b, c]) t.put('items', i); });
  assert.ok(E.equipBest()); assert.equal(S.game.equip.weapon, b.id); assert.ok(!E.equipBest());
  assert.equal(E.enhance(b.id), 0, '資源が足りなければ何も起きない');
  S.game.gold = 1e6; S.game.stone = 1e4; const p = calcStats().power; assert.equal(E.enhance(b.id, 99), 40); assert.ok(calcStats().power > p);
  E.toggleLock(a.id); assert.ok(E.salvage([a.id, b.id, c.id]) > 0); assert.deepEqual([...S.items.keys()].sort(), [a.id, b.id].sort(), '施錠中・装備中は分解されない');
  for (const [k, d] of Object.entries(ITEMS)) assert.ok(SETS[d.set], k);
});

test('戦闘: 必ず決着し、結果の確定は一度だけ', () => {
  fresh(); setClock('2030-01-01T12:00:00+09:00');
  const b = A.startBattle(CHAPTER.stages[0]); assert.equal(b.finish(), 'win');
  const r = A.settle(b); assert.ok(r.win && r.first); const g = JSON.stringify(S.game);
  assert.equal(A.settle(b), null); assert.equal(JSON.stringify(S.game), g);
  const b2 = A.startBattle(CHAPTER.stages[0]); b2.finish(); assert.equal(A.settle(b2).first, null, '初回報酬は一度だけ');
  assert.ok(A.isOpen(2) && !A.isOpen(3));
  const lose = A.startBattle(CHAPTER.stages[9]); assert.equal(lose.finish(), 'lose'); const e = S.game.gold; const lr = A.settle(lose); assert.ok(!lr.win && S.game.gold > e, '敗北でも何かを持ち帰る');
  for (let i = 0; i < 200; i++) { const x = new Battle({ ...calcStats(), lv: 20, gaugeRate: 1 }, [enemyStats('boss', 5), enemyStats('armor', 9)], i); assert.ok(['win', 'lose'].includes(x.finish())); }
  assert.equal(affinity('fire', 'ice'), 1.35); assert.equal(affinity('ice', 'fire'), 0.8); assert.equal(affinity('light', 'dark'), 1.35); assert.equal(affinity('dark', 'light'), 1.35);
  for (const s of CHAPTER.stages) for (const w of s.waves) assert.ok(ENEMIES[w[0]]);
});

test('戦闘: 溜めを奥義で崩せる', () => {
  fresh();
  const b = new Battle({ ...calcStats(), hp: 1e6, lv: 10, gaugeRate: 1 }, [enemyStats('armor', 60)], 3, { auto: false });
  let broke = false;
  for (let i = 0; i < 200 && !broke; i++) { if (b.e.charge && b.ultReady) b.wantUlt = true; broke = b.step().some((e) => e.type === 'break'); }
  assert.ok(broke); assert.equal(b.stats.breaks, 1);
});

test('ボス撃破で深度が開き、姿が進化する', () => {
  fresh(); S.game.lv = 60;
  for (const st of CHAPTER.stages) { const b = A.startBattle(st); assert.equal(b.finish(), 'win', st.name); A.settle(b); }
  assert.equal(S.game.maxDepth, 2); assert.equal(S.game.form, 3); assert.ok(S.game.titles.includes('t_king'));
  A.setDepth(99); assert.equal(S.game.depth, 2); assert.ok(A.isOpen(1) && !A.isOpen(2));
});

test('セーブ: 古い形式に項目が増えても補われ、新しすぎる版は拒む', () => {
  const old = { kv: [{ k: 'meta', v: { schema: 1 } }, { k: 'profile', v: { name: 'x', ready: true } }, { k: 'game', v: { lv: 9, count: { win: 5 } } }] };
  const n = normalize(old); assert.equal(n.game.lv, 9); assert.equal(n.game.count.win, 5); assert.equal(n.game.count.boss, 0); assert.equal(n.settings.boundary, 4);
  assert.throws(() => migrate({ kv: [{ k: 'meta', v: { schema: SCHEMA + 1 } }] }), { code: 'NEWER' });
  assert.equal(DEFAULTS.profile().height, null, '個人情報は初期値に入れない'); assert.deepEqual(DEFAULTS.profile().workdays, []);
  assert.notEqual(digest('abc'), digest('abd'));
});

test('公開用: sw.js が今のファイルと一致している(違えば npm run build:sw)', async () => {
  const { readFile } = await import('node:fs/promises'); const { createHash } = await import('node:crypto'); const root = new URL('../', import.meta.url);
  const list = JSON.parse((await readFile(new URL('sw.js', root), 'utf8')).match(/const FILES = (\{[\s\S]*?\});/)[1]);
  for (const [f, h] of Object.entries(list)) assert.equal(createHash('sha256').update(await readFile(new URL(f, root))).digest('hex').slice(0, 10), h, f);
});

import { nodes, points, learn, resetSkills, bonuses, rebirth, inherit } from '../js/game/skills.js';
import { cost, summon, pool, rates } from '../js/game/summon.js';
import { rng } from '../js/core/util.js';
import { grant } from '../js/game/rewards.js';
import { dump } from '../js/core/store.js';

test('旧版のレベルからSPを計算し、全210ノードに分岐を辿って到達できる', () => {
  fresh();
  S.game = normalize({kv:[{k:'game', v:{lv:210, gem:13}}]}).game;
  assert.equal(points(), 210);
  assert.equal(S.game.gem,13);
  assert.equal(nodes.length,210);
  assert.equal(learn(7), false);
  for (let i=0; i<210; i+=5) {
    for (const j of [2,3,4,1,0]) assert.ok(learn(i+j));
  }
  assert.equal(points(),0);
  assert.equal(learn(2),false);
  const b = bonuses();
  assert.ok(b.follow && b.evade && b.counter && b.startGauge === 35);
  assert.ok(b.stats.critd > 30 && b.stats.guard > 0);
  resetSkills();
  assert.equal(points(),210);
  assert.equal(bonuses().follow,false);
});

test('転生は任意。生活記録・称号・装備・SPを保持し恩恵は1PTごとに1つ', () => {
  fresh();
  assert.equal(rebirth(),false);
  S.game.lv=30;
  learn(2);
  for (const k of ['weights','meals','days','items','ledger']) S[k].set('demo',{id:'demo'});
  const before = dump(), sp = points();
  assert.ok(rebirth());
  assert.equal(rebirth(),false);
  assert.equal(points(),sp);
  assert.equal(S.game.lv,1);
  assert.ok(inherit(0));
  assert.equal(inherit(1),false);
  const after = dump();
  for (const k of Object.keys(before)) if (k !== 'kv') assert.deepEqual(before[k],after[k]);
  const old = before.kv.find(r=>r.k==='game').v;
  assert.deepEqual(S.game,{...old,lv:1,legacySP:29,rebirths:1,gifts:[0]});
  assert.equal(tx(t => grant(t,{exp:20})).exp,23);
});

test('装備召喚は生活日ごとに1回無料。旧価格での連打と残高不足を拒否し天井を共有', () => {
  fresh();
  setClock('2027-01-01T01:30:00+09:00');
  for (const s of ['weapon','armor','acc']) rates.forEach((v,i)=>assert.ok(pool(s,i).length));
  assert.ok(Math.abs(rates.reduce((a,b)=>a+b,0)-100)<0.0001);
  const r = rng('test');
  r.weighted = () => 0;
  assert.equal(cost(10),45);
  assert.ok(summon('weapon',1,0,r));
  assert.equal(summon('acc',1,0,r),null);
  assert.equal(summon('acc',1,5,r),null);
  assert.equal(S.items.size,1);
  S.game.gem=95;
  summon('armor',10,50,r);
  for(let i=0;i<8;i++) summon('acc',1,5,r);
  assert.equal(S.game.pity,19);
  const last = summon('weapon',1,5,r)[0];
  assert.ok(last.promoted);
  assert.equal(last.item.rar,'SSR');
  assert.equal(S.game.gem,0);
  assert.equal(S.game.pity,0);
  assert.equal(S.game.pulls.length,20);
  assert.equal(S.game.stone,(20-S.game.collection.length)*2);
  setClock('2027-01-01T04:00:00+09:00');
  assert.equal(cost(1),0);
});

test('追撃、反撃での撃破、開幕奥義ゲージを戦闘計算に反映する', () => {
  fresh();
  S.game.lv=30;
  for (const p of [0,1,2]) for (const j of [2,1,0,7]) assert.ok(learn(p*35+j));
  const hero = {...calcStats(),lv:1};
  const battle = new Battle(hero,[enemyStats('wolf',70)],'passive');
  assert.equal(battle.h.gauge,35);
  assert.ok(battle.step().some(e=>e.skill==='follow'));
  battle.e.hp=1;
  battle.e.atk=1;
  assert.ok(battle.step().some(e=>e.skill==='counter'));
  assert.equal(battle.over,'win');
});
