// 実ブラウザの通しテスト。 node tests/e2e.mjs [グループ名...]  引数なしなら全部を並列で実行する。
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { readFile, writeFile, mkdir } from 'node:fs/promises'; import { cpus } from 'node:os';
import { device, begin, snap } from './browser.mjs';
const me = fileURLToPath(import.meta.url); const OUT = new URL('./.out/', import.meta.url).pathname; const G = {}; let n = 0; const bad = [];
const ok = (c, m) => { n++; if (!c) { bad.push(m); console.log('  NG', m); } }; const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); const clean = (D) => ok(!D.errors.length, 'エラーなし: ' + D.errors.slice(0, 4).join(' | '));

// ---------------------------------------------------------------- 初回起動 → 設定 → 記録 → 開き直し
G.first = async () => {
  const D = await device({ time: '2027-04-29T08:00:00+09:00' }); const p = D.p; await p.click('.tstart'); await p.waitForSelector('.pl', { timeout: 20e3 }); for (let i = 0; i < 4; i++) { ok(await p.isVisible('.pl'), `序章${i + 1}`); await p.click('.pl'); }
  await p.click('.nx'); await p.waitForTimeout(200); ok(await p.isVisible('[name=name]'), '名前が空なら進まない'); await p.fill('[name=name]', '<b>灯</b>'); await p.click('.nx'); await p.waitForSelector('.ruler'); await p.waitForTimeout(250);
  await p.click('.ruler-v input'); await p.fill('.ruler-v input', '64.5'); await p.press('.ruler-v input', 'Enter'); await p.waitForTimeout(200); await p.fill('[name=height]', '１７０'); await p.fill('[name=goal1]', '62'); await p.click('.nx');
  await p.click('[data-chips=work] [data-v="1"]'); await p.click('[data-chips=dinner] [data-v="18:00"]'); await p.click('.bk'); eq(await p.inputValue('.ruler-v input'), '64.5', '戻っても体重が残る'); eq(await p.inputValue('[name=height]'), '170', '全角の身長'); await p.click('.nx'); ok(await p.evaluate(() => document.querySelector('[data-chips=work] [data-v="1"]').classList.contains('on')), '戻っても曜日が残る'); await p.click('.nx');
  await p.click('[data-chips=care] [data-v="肩"]'); await p.fill('[name=start]', '2027-05-01'); await p.click('.nx'); await p.waitForSelector('.home', { timeout: 20e3 }); await p.waitForTimeout(600);
  const s = await D.S(() => ({ n: __game.S.profile.name, h: __game.S.profile.height, w: [...__game.S.weights.values()].map((w) => [w.day, w.kg]), care: __game.S.profile.care, wd: __game.S.profile.workdays, d: __game.S.profile.dinner, eq: Object.values(__game.S.game.equip).filter(Boolean).length })); eq(s, { n: '<b>灯</b>', h: 170, w: [['2027-04-29', 64.5]], care: ['肩'], wd: [1], d: '18:00', eq: 2 }, '設定内容'); eq(await p.textContent('.who strong'), '<b>灯</b>', '名前は文字として表示'); ok((await p.textContent('.soon')).includes('2日'), '開始日までの日数');
  await D.reload(); await p.click('.tstart'); await p.waitForSelector('.home', { timeout: 20e3 }); eq(await p.textContent('.who strong'), '<b>灯</b>', '開き直しても続きから'); eq(await D.S(() => __game.S.weights.size), 1, '体重が残る'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 任務・宝箱・日付変更・二重取得
G.missions = async () => {
  const D = await device({ time: '2027-01-04T21:00:00+09:00' }); const p = D.p; await begin(D); // 月曜=勤務日
  eq(await D.S(async () => (await import('./js/game/life.js')).peekDay().type), 'work', '勤務日になる'); const goal = await D.S(async () => (await import('./js/game/life.js')).goalOf('water'));
  const w = p.locator('.rune[data-k=water]'); await w.dispatchEvent('click'); await p.waitForTimeout(80); eq((await snap(D)).exp, 0, '1杯目では報酬なし'); for (let i = 1; i < goal; i++) { await w.dispatchEvent('click'); await p.waitForTimeout(60); } const a = await snap(D); ok(a.exp > 0, '目標到達で経験値'); for (let i = 0; i < 4; i++) { await w.dispatchEvent('click'); await p.waitForTimeout(40); } eq((await snap(D)).exp, a.exp, '超えて押しても増えない');
  await D.S(async () => { const L = await import('./js/game/life.js'); for (const k of ['veg', 'protein']) { L.check(k); L.uncheck(k); L.check(k); L.check(k); } }); const b = await snap(D); eq(await D.S(() => [...__game.S.ledger.keys()].filter((k) => k.startsWith('habit/2027-01-04')).length), 3, '取り消してやり直しても印は1つ');
  await p.click('[data-a=weight]'); await p.waitForSelector('.sheet-wrap.in .save'); await p.waitForTimeout(350); await p.dblclick('.sheet .save').catch(() => {}); await p.waitForTimeout(400); eq((await snap(D)).weights, 1, '二度押しでも体重は1件'); const c = await snap(D); ok(c.exp > b.exp || c.lv > b.lv, '体重の報酬');
  await D.S(async () => { const L = await import('./js/game/life.js'); const d = L.peekDay(); for (const k of d.list) L.check(k); }); await p.waitForTimeout(100); eq(await D.S(async () => (await import('./js/game/life.js')).chestState()), 'ready', '宝箱が開けられる'); const e0 = await snap(D); await p.click('.rune.chest'); await p.waitForSelector('.rwd.open .btn'); const e1 = await snap(D); ok(e1.gold > e0.gold, '宝箱の報酬'); await p.click('.rwd .btn'); await p.waitForTimeout(400); await p.click('.rune.chest'); await p.waitForTimeout(300); eq((await snap(D)).gold, e1.gold, '宝箱は1日1回'); await p.click('.sheet .x'); await p.waitForTimeout(350);
  await D.reload(); await p.click('.tstart'); await p.waitForSelector('.home'); await p.waitForTimeout(300); const f = await snap(D); eq([f.lv, f.exp, f.gold], [e1.lv, e1.exp, e1.gold], '開き直しても増減なし'); await D.S(async () => { const L = await import('./js/game/life.js'); for (const k of L.peekDay().list) L.check(k); L.openDailyChest(); }); eq((await snap(D)).gold, f.gold, '開き直し後も二重取得できない');
  // 深夜1:30 はまだ前日。4:00 で新しい日に変わる
  await p.clock.setSystemTime(new Date('2027-01-05T01:30:00+09:00')); eq(await D.S(async () => (await import('./js/core/store.js')).today()), '2027-01-04', '深夜1:30は前日'); await p.click('[data-a=meal]'); await p.waitForSelector('.mealsheet.in'); await p.waitForTimeout(350); ok((await p.textContent('.late')).includes('1月4日の深夜'), '深夜の案内'); await p.click('.sheet [data-tab=staple]'); await p.click('.pick[data-n="おにぎり"]'); await p.click('.sheet .save'); await p.waitForTimeout(400); eq(await D.S(() => [...__game.S.meals.values()].map((m) => [m.day, m.kind])), [['2027-01-04', 'night']], '夜食は前日の記録');
  await p.clock.setSystemTime(new Date('2027-01-05T04:00:05+09:00')); await p.clock.fastForward(31e3); await p.waitForTimeout(200); eq(await D.S(async () => { const L = await import('./js/game/life.js'); return [L.peekDay().day, L.doneCount(), L.chestState()]; }), ['2027-01-05', 0, 'locked'], '4時に新しい日へ自動で切り替わる'); ok((await p.textContent('.qh .num')).startsWith('0/'), '画面の任務も新しくなる'); const h = await snap(D); eq(h.active, 1, '累計はまだ1日');
  await p.locator('.rune[data-k=water]').dispatchEvent('click'); await p.waitForTimeout(100); eq((await snap(D)).active, 2, '新しい日の最初の記録で星が増える');
  await p.clock.setSystemTime(new Date('2027-01-04T22:00:00+09:00')); await D.S(async () => { const L = await import('./js/game/life.js'); L.onOpen(); for (const k of L.peekDay().list) L.check(k); L.openDailyChest(); }); const i = await snap(D); eq([i.active, i.bless >= h.bless], [2, true], '時計を戻しても累計は増えない'); clean(D); await D.close();
};
// ---------------------------------------------------------------- バックアップ・復元・控え
G.backup = async () => {
  await mkdir(OUT, { recursive: true }); const D = await device({ time: '2027-02-10T20:00:00+09:00' }); const p = D.p; await begin(D, { days: 40 }); await D.settle(); const a = await snap(D); await D.go('menu'); await p.click('[data-a=savedata]'); await p.waitForTimeout(350);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-x=ex]')]); const f = OUT + 'backup.json'; await dl.saveAs(f); ok(/^rebirth-backup-20270210-2000\.json$/.test(dl.suggestedFilename()), 'ファイル名 ' + dl.suggestedFilename()); const j = JSON.parse(await readFile(f, 'utf8')); eq([j.app, j.schema, j.data.weights.length, j.data.meals.length], ['project-rebirth', 1, a.weights, a.meals], '書き出した中身'); await p.waitForTimeout(200); ok((await p.textContent('.sheet-b')).includes('前回の書き出し'), '書き出し日時を表示');
  const pick = async (file) => { const [c] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-x=im]')]); await c.setFiles(file); await p.waitForTimeout(600); }; const open = async () => { if (!await p.isVisible('.sheet [data-x=im]')) { await p.click('[data-a=savedata]'); await p.waitForTimeout(350); } };
  const full = await D.S(async () => { const { dump } = await import('./js/core/store.js'); return JSON.stringify(dump()); });
  // 壊れたファイルでは何も変わらない
  await writeFile(OUT + 'x1.json', '{"app":"project-re'); await writeFile(OUT + 'x2.json', '{"hello":1}'); await writeFile(OUT + 'x3.json', JSON.stringify({ ...j, schema: 99 })); const j4 = JSON.parse(JSON.stringify(j)); j4.data.weights[0] = { day: 'x' }; await writeFile(OUT + 'x4.json', JSON.stringify(j4)); const j5 = JSON.parse(JSON.stringify(j)); j5.data.weights[0].kg = 1; await writeFile(OUT + 'x5.json', JSON.stringify(j5));
  for (const [x, w] of [['x1', '読み取れません'], ['x2', 'このゲームのバックアップでは'], ['x3', '新しいバージョン'], ['x4', '壊れている']]) { await open(); await pick(OUT + x + '.json'); ok((await p.textContent('#fx')).includes(w), `${x}: 理由を表示`); eq(await D.S(async () => { const { dump } = await import('./js/core/store.js'); return JSON.stringify(dump()); }) === full, true, `${x}: 今のデータは無傷`); await p.evaluate(() => { document.querySelector('#fx').innerHTML = ''; }); }
  await open(); await pick(OUT + 'x5.json'); ok((await p.textContent('.sheet-b')).includes('変わった形跡'), '改変を検知して知らせる'); await p.click('.sheet [data-v="0"]'); await p.waitForTimeout(350); eq((await snap(D)).weights, a.weights, 'やめれば変わらない');
  // 全消去 → 復元
  await D.S(async () => { const { wipe } = await import('./js/core/store.js'); await wipe(); }); await p.reload(); await D.ready(); eq(await D.S(() => __game.S.profile.ready), false, '消えている'); const [c] = await Promise.all([p.waitForEvent('filechooser'), p.click('.timport')]); await c.setFiles(f); await p.waitForSelector('.sheet [data-v="1"]'); await p.waitForTimeout(350); await p.click('.sheet [data-v="1"]'); await p.waitForSelector('.home'); const b = await snap(D); eq({ ...b, bless: 0 }, { ...a, bless: 0 }, '元どおりに復元'); await D.reload(); eq((await snap(D)).weights, a.weights, '復元後に開き直しても残る');
  // 上書き復元の前に控えが残り、戻せる
  await p.click('.tstart'); await p.waitForSelector('.home'); await D.S(async () => { const L = await import('./js/game/life.js'); L.saveWeight({ day: '2027-02-10', kg: 66.6 }); }); await D.settle(); const c1 = await snap(D); await D.go('menu'); await open(); await pick(f); await p.click('.sheet [data-v="1"]'); await p.waitForSelector('.home'); eq((await snap(D)).weights, a.weights, '別データで上書き'); await D.go('menu'); await open(); await p.click('[data-x=kp]'); await p.waitForTimeout(500); ok((await p.textContent('.sheet-b')).includes('復元する前の控え'), '控えの一覧'); await p.locator('.sheet .row', { hasText: '復元する前の控え' }).first().click(); await p.waitForTimeout(400); await p.click('.sheet [data-v="1"]'); await p.waitForSelector('.home'); await p.waitForTimeout(200); eq([(await snap(D)).weights, await D.S(() => [...__game.S.weights.values()].at(-1).kg)], [c1.weights, 66.6], '控えから戻せる');
  // 復元で報酬を取り直せない
  const g0 = await snap(D); await D.S(async () => { const L = await import('./js/game/life.js'); L.saveWeight({ day: '2027-02-10', kg: 66.6 }); }); eq((await snap(D)).exp, g0.exp, '復元後も同じ日の報酬は一度だけ'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 戦闘
G.battle = async () => {
  const D = await device({ time: '2027-01-08T20:00:00+09:00' }); const p = D.p; await begin(D); await D.S(() => __game.tx((t) => { __game.S.game.lv = 6; __game.S.game.speed = 2; t.kv('game'); })); const a = await snap(D); await p.click('.sortie'); await p.waitForSelector('.battle .foeinfo .fn'); await p.waitForSelector('.result.in', { timeout: 45e3 }); const b = await snap(D); ok(b.gold > a.gold && b.lv * 1e6 + b.exp > a.lv * 1e6 + a.exp, '勝利の報酬'); eq([b.bless, await D.S(() => __game.S.game.cleared['1-1'])], [a.bless - 1, 1], '加護を1つ使い、階を突破'); ok(await p.isVisible('[data-r=next]'), '次の階へ進める');
  eq(await D.S(async () => { const A = await import('./js/game/adventure.js'); return A.currentStage().id; }), 2, '次は第2階'); await p.dblclick('[data-r=next]'); await p.waitForSelector('.battle:not(:has(.result)) .foeinfo .fn'); await p.waitForTimeout(500); await p.click('[data-a=bskip]'); await p.waitForSelector('.result.in'); await p.waitForTimeout(100); const c = await snap(D); await p.waitForTimeout(700); eq(await snap(D), c, '結果のあとに増え続けない'); eq(await D.S(() => __game.S.game.count.battle), 2, '戦闘は2回と数える'); await p.click('[data-r=map]'); await p.waitForSelector('.adventure');
  // 途中でやめる・途中で閉じる
  await D.S(() => { __game.S.game.lv = 2; __game.S.game.speed = 1; }); await D.go('battle', { id: 3 }); await p.waitForTimeout(500); await p.click('[data-a=bquit]'); await p.waitForSelector('.adventure'); await p.waitForTimeout(500); const d = await snap(D); eq([d.gold, d.bless], [c.gold, c.bless], '途中でやめても損得なし'); D.go('battle', { id: 3 }).catch(() => {}); await p.waitForTimeout(900); await D.reload(); const e = await snap(D); eq([e.gold, e.exp, e.items], [d.gold, d.exp, d.items], '戦闘中に閉じても損失なし');
  // 手動の奥義
  await p.click('.tstart'); await p.waitForSelector('.home'); await D.S(() => __game.tx((t) => { __game.S.game.lv = 9; __game.S.game.speed = 2; for (let i = 1; i < 4; i++) __game.S.game.cleared['1-' + i] = 1; t.kv('game'); })); await D.go('battle', { id: 4 }); await p.waitForSelector('.battle .foeinfo .fn'); await p.click('[data-a=bauto]'); eq(await D.S(() => __game.S.game.auto), false, '手動へ切り替え'); await p.waitForSelector('.ult.ready:not(:disabled)', { timeout: 45e3 }); await p.click('.ult'); await p.waitForFunction(() => document.querySelector('.ultn') || document.querySelector('.result'), null, { timeout: 20e3 }); ok(true, '奥義が出る'); await p.click('[data-a=bskip]').catch(() => {}); await p.waitForSelector('.result.in');
  await p.click('[data-r=map]'); await p.waitForSelector('.adventure'); await D.S(() => __game.tx((t) => { __game.S.game.lv = 1; t.kv('game'); })); await D.go('battle', { id: 5 }); await p.waitForTimeout(500); await p.click('[data-a=bskip]'); await p.waitForSelector('.result.in'); ok(await p.isVisible('.result.lose'), '負けたときの画面'); ok((await p.textContent('.result')).includes('失ったものはありません'), '責めない文面'); await p.click('[data-r=grow]'); await p.waitForSelector('.grow'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 最初のボス → 進化 → 深度2(演出あり)
G.boss = async () => {
  const D = await device({ time: '2027-01-20T20:00:00+09:00' }); const p = D.p; await begin(D, { settings: { skipFx: false } }); await D.S(async () => { const E = await import('./js/game/equipment.js'); const { S, tx } = __game; tx((t) => { S.game.lv = 26; S.game.form = 2; for (let i = 1; i <= 9; i++) S.game.cleared['1-' + i] = 1; for (const [k, r] of [['w_king', 'UR'], ['a_king', 'UR'], ['c_ember', 'UR']]) t.put('items', { ...E.makeItem(k, r, 20), enh: 8 }); t.kv('game'); }); E.equipBest(); });
  await D.go('battle', { id: 10 }); await p.waitForSelector('.battle .foeinfo .fn'); ok((await p.textContent('.foeinfo')).includes('ヴァルグレイ'), 'ボスの名前'); await p.waitForTimeout(1200); await p.click('[data-a=bskip]'); await p.waitForSelector('.result.win.in'); await p.click('[data-r=map]'); await p.waitForSelector('.cine', { timeout: 20e3 });
  let seen = { lv: false, evo: false }; for (let i = 0; i < 60 && !(seen.evo && !await p.isVisible('.cine')); i++) { if (await p.isVisible('.lvup')) { seen.lv = true; await p.click('.veil'); } if (await p.isVisible('.evt')) { seen.evo = true; await p.click('.veil'); } await p.waitForTimeout(350); }
  ok(seen.evo, '進化の演出'); eq(await D.S(() => [__game.S.game.form, __game.S.game.maxDepth]), [3, 2], '黎明の翼・深度2が開く'); await p.waitForSelector('.adventure .depth', { timeout: 8000 }); await p.click('.depth [data-v="1"]'); eq(await D.S(() => __game.S.game.depth), 2, '深度2へ移れる'); ok(!await p.evaluate(() => document.querySelector('#ui').inert || document.querySelector('#app').classList.contains('cinema')), '演出後に操作できる'); ok(await p.waitForFunction(() => __game.app.stage.held, null, { timeout: 8000 }).then(() => true, () => false), '地図では描画を止めて電池を節約'); clean(D); await D.close();
};
// ---------------------------------------------------------------- お腹が空いた
G.hunger = async () => {
  const D = await device({ time: '2027-01-06T19:00:00+09:00' }); const p = D.p; await begin(D); await D.S(async () => { const L = await import('./js/game/life.js'); L.saveMeal({ day: '2027-01-06', at: Date.now(), kind: 'dinner', items: ['白ごはん'], drinks: [] }); L.setStock('ゆで卵', 2); L.planNight(['ゆで卵']); }); await p.clock.setSystemTime(new Date('2027-01-07T00:30:00+09:00')); const a = await snap(D);
  await p.click('[data-a=hungry]'); await p.waitForSelector('.hunger .ten'); ok((await p.textContent('.since')).match(/5時間(29|30)分/), '最後の食事からの経過時間'); await p.click('.ten [data-n="7"]'); await p.waitForTimeout(150); ok((await p.textContent('.camp')).includes('我慢せず'), '空腹度に合わせた言葉'); ok((await p.textContent('.camp')).includes('今夜のために決めておいたもの'), '準備したものが先頭'); for (const x of ['家にあるもの', '軽食の候補', '温かい飲み物', 'コンビニで選ぶなら']) ok((await p.textContent('.camp')).includes(x), x);
  await p.click('.fcard[data-f="ゆで卵"]'); await p.locator('.fcard[data-d]').first().click(); await p.click('[data-a=eat]'); await p.waitForSelector('.home'); await p.waitForTimeout(200); const b = await snap(D); ok(b.lv * 1e6 + b.exp > a.lv * 1e6 + a.exp && b.gold > a.gold, '夜食の記録で報酬'); eq(await D.S(() => { const m = [...__game.S.meals.values()].at(-1); return [m.kind, m.day, m.hunger, m.items, __game.S.pantry.stock.find((s) => s.name === 'ゆで卵').n]; }), ['night', '2027-01-06', 7, ['ゆで卵'], 1], '夜食として保存し、在庫を減らす');
  await p.click('[data-a=hungry]'); await p.waitForSelector('.hunger .ten'); await p.click('.ten [data-n="3"]'); await p.click('[data-a=hungerOnly]'); await p.waitForTimeout(150); eq(await D.S(async () => (await import('./js/game/life.js')).peekDay().vals.hungers.map((h) => h.v)), [7, 3], '空腹度だけの記録'); await p.click('[data-a=hungerOther]'); await p.waitForSelector('.mealsheet.in'); await p.waitForTimeout(350); await p.click('.sheet .x'); await p.waitForTimeout(350); await p.click('.note [data-a=prep]'); await p.waitForTimeout(350); ok(await p.isVisible('.sheet .stock'), '食料庫の編集'); await p.click('.sheet .x'); await p.waitForTimeout(350); await p.click('[data-a=hungerBack]'); await p.waitForSelector('.home'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 記録の追加・編集・削除・グラフ・暦
G.records = async () => {
  const D = await device({ time: '2027-03-15T21:00:00+09:00' }); const p = D.p; await begin(D, { days: 60 }); await D.go('records', { tab: 'weight' }); ok(await p.isVisible('.chart svg path'), 'グラフ'); const bx = await p.locator('.chart svg').boundingBox(); await p.touchscreen.tap(bx.x + bx.width * 0.6, bx.y + 100); ok(await p.isVisible('.tip'), '触れると数値'); for (const v of [90, 365, 0, 30]) { await p.click(`[data-a=range][data-v="${v}"]`); ok(await p.isVisible('.chart svg path'), `期間 ${v}`); }
  const a = await snap(D); await p.locator('.rows .row').first().click(); await p.waitForTimeout(400); await p.click('.ruler-v input'); await p.fill('.ruler-v input', '70.2'); await p.click('summary'); await p.fill('[name=fat]', '22.5'); await p.click('.sheet .save'); await p.waitForTimeout(350); eq(await D.S(() => { const w = [...__game.S.weights.values()].sort((a, b) => a.day < b.day ? 1 : -1)[0]; return [w.kg, w.fat]; }), [70.2, 22.5], '過去の体重を編集'); eq((await snap(D)).weights, a.weights, '件数は同じ');
  await p.locator('.rows .row').first().click(); await p.waitForTimeout(400); await p.click('.sheet .del'); await p.waitForTimeout(450); await p.click('.ask [data-v="0"]'); await p.waitForTimeout(450); eq((await snap(D)).weights, a.weights, 'やめれば消えない'); await p.click('.sheet .del'); await p.waitForTimeout(450); await p.click('.ask [data-v="1"]'); await p.waitForTimeout(400); const c = await snap(D); eq([c.weights, c.active, c.exp], [a.weights - 1, a.active + 1, a.exp], '今日の星が灯り、削除しても累計と経験値は減らない');
  await p.click('[data-a=rtab][data-k=meal]'); await p.click('.pager .ib:first-child'); ok(await p.isVisible('.row.meal'), '前日の食事'); await p.click('.row.meal'); await p.waitForTimeout(400); await p.click('.sheet [data-tab=main]'); await p.click('.pick[data-n="サラダ"]'); await p.click('.sheet .save'); await p.waitForTimeout(400); ok((await p.textContent('.rows')).includes('サラダ'), '食事を編集'); await p.click('.rbody [data-a=meal]'); await p.waitForTimeout(400); ok((await p.textContent('.sheet h2')).includes('3月14日'), '過去の日に追加'); await p.click('.sheet [data-copy]'); await p.click('.sheet .fav'); await p.waitForTimeout(150); ok(await p.isVisible('.sheet [data-set]'), 'お気に入りに登録'); await p.fill('.sheet [name=free]', '手作りスープ、パン'); await p.click('.sheet .addf'); await p.click('.sheet .save'); await p.waitForTimeout(400); eq(await p.locator('.row.meal').count(), 2, '2件になる'); ok((await p.textContent('.rows')).includes('手作りスープ'), '自由入力'); eq((await snap(D)).exp, c.exp, '過去の日の記録では任務の報酬は出ない');
  await p.click('[data-a=rtab][data-k=cal]'); await p.click('[data-a=mon][data-v="-1"]'); ok((await p.textContent('.pager')).includes('2027年2月'), '前の月'); await p.click('[data-a=mon][data-v="-1"]'); ok((await p.textContent('.pager')).includes('2027年1月'), '1月へ'); await p.click('[data-a=mon][data-v="1"]'); await p.click('[data-a=mon][data-v="1"]'); ok((await p.textContent('.pager')).includes('2027年3月'), '3月へ戻る'); await p.click('[data-day="2027-03-10"]'); await p.waitForTimeout(400); ok((await p.textContent('.sheet-b')).includes('体重'), '日ごとの詳細'); await p.click('.sheet [data-g=nm]'); await p.waitForTimeout(500); ok(await p.isVisible('.mealsheet'), '詳細から追加'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 離れていたとき・14日目・休養・量の変更
G.return = async () => {
  const D = await device({ time: '2027-01-10T20:00:00+09:00' }); const p = D.p; await begin(D, { offer: true }); await D.S(async () => { const L = await import('./js/game/life.js'); L.saveWeight({ day: '2027-01-10', kg: 70 }); }); await D.settle(); const a = await snap(D); await p.clock.setSystemTime(new Date('2027-02-14T20:00:00+09:00')); await D.reload(); await p.click('.tstart'); await p.waitForSelector('.rwd.open', { timeout: 20e3 }); ok((await p.textContent('.rwd')).includes('おかえりなさい'), '復帰の贈り物'); const b = await snap(D); ok(b.lv >= a.lv && b.gold > a.gold && b.active === a.active && b.weights === a.weights, '35日空いても減らない'); await p.click('.rwd .btn'); await p.waitForSelector('.ask.in', { timeout: 9000 }); ok((await p.textContent('.ask')).includes('歩幅をゆるめますか'), '14日目以降の提案'); await p.waitForTimeout(300); await p.click('.ask [data-v="1"]'); await p.waitForTimeout(400); eq(await D.S(async () => (await import('./js/game/life.js')).peekDay().list.length), 2, '灯火モードは2つ');
  await D.reload(); await p.click('.tstart'); await p.waitForSelector('.home'); await p.waitForTimeout(700); eq((await snap(D)).gold, b.gold, '復帰の贈り物は1日1回'); ok(!await p.isVisible('.ask'), '提案は一度だけ');
  await D.go('menu'); await p.click('[data-a=pace]'); await p.waitForTimeout(350); for (const [k, c] of [['easy', 3], ['hard', 7], ['normal', 5]]) { await p.click(`[data-df=${k}]`); eq(await D.S(async () => (await import('./js/game/life.js')).peekDay().list.length), c, `任務の数 ${k}`); } await p.click('[data-rest]'); eq(await D.S(async () => { const d = (await import('./js/game/life.js')).peekDay(); return [d.type, d.list.includes('train') || d.list.includes('walk')]; }), ['rest', false], '休養モードでは運動が出ない'); await p.click('[data-df=normal]'); eq(await D.S(async () => (await import('./js/game/life.js')).peekDay().type !== 'rest'), true, '休養モードを終える'); await p.click('.sheet .x'); await p.waitForTimeout(350);
  await D.go('home'); await p.click('[data-a=missions]'); await p.waitForTimeout(350); const l0 = await D.S(async () => (await import('./js/game/life.js')).peekDay().list); await p.locator('.sheet [data-swap]').last().click(); const l1 = await D.S(async () => (await import('./js/game/life.js')).peekDay().list); ok(JSON.stringify(l0) !== JSON.stringify(l1) && l1.length === l0.length, '任務の入れ替え'); await p.click('.sheet [data-type=sick]'); ok(await p.isVisible('.sheet [data-do=rest]'), '体調がすぐれない日'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 装備・称号・記念・設定の全操作
G.grow = async () => {
  const D = await device({ time: '2027-03-15T21:00:00+09:00' }); const p = D.p; await begin(D, { days: 60 }); await D.go('grow', { tab: 'gear' }); const pw = () => D.S(async () => (await import('./js/game/stats.js')).calcStats().power); const a = await pw(); await p.click('[data-a=best]'); ok(await pw() > a, '最強装備'); await p.locator('.grid .tile').first().click(); await p.waitForTimeout(350); const g0 = await snap(D); await p.click('[data-x=e1]'); const g1 = await snap(D); ok(g1.gold < g0.gold && g1.stone < g0.stone, '強化で素材を使う'); await p.dblclick('[data-x=e10]').catch(() => {}); ok((await snap(D)).stone >= 0 && (await snap(D)).gold >= 0, '素材は負にならない'); await p.click('[data-x=roll]'); await p.waitForTimeout(400); await p.click('.ask [data-v="1"]'); await p.waitForTimeout(400); eq((await snap(D)).gem, g0.gem - 10, '追加能力の選び直し'); await p.click('[data-x=lock]'); await p.click('.sheet .x >> nth=0'); await p.waitForTimeout(350);
  const n0 = (await snap(D)).items; await p.click('[data-a=meltStart]'); eq(await D.S(() => [...document.querySelectorAll('.grid .tile')].some((t) => t.querySelector('.on') || t.querySelector('.lk'))), false, '装備中・鍵つきは分解に出ない'); await p.click('[data-a=meltAuto]'); await p.click('[data-a=meltDo]'); await p.waitForTimeout(350); await p.click('.ask [data-v="1"]'); await p.waitForTimeout(350); ok((await snap(D)).items < n0, '分解'); await p.locator('.worn .tile').first().click(); await p.waitForTimeout(350); await p.click('[data-x=off]'); await p.waitForTimeout(350); eq(await D.S(() => __game.S.game.equip.weapon), null, '装備を外す'); await p.click('[data-a=slot][data-slot=weapon]'); await p.click('[data-a=best]');
  await p.click('[data-k=titles]'); await p.click('[data-a=title][data-k=t_7]'); eq(await D.S(() => __game.S.game.title), 't_7', '称号の変更'); await p.click('[data-a=gtab][data-k=sky]'); await p.waitForTimeout(300); const m0 = await snap(D); await p.evaluate(() => { const b = document.querySelector('[data-a=mile]'); b.click(); b.click(); }); await p.waitForSelector('.rwd.open'); const m1 = await snap(D); eq(m1.gold - m0.gold, 200, '記念の報酬は一度だけ'); await p.click('.rwd .btn'); await p.waitForTimeout(400); await p.click('[data-a=gtab][data-k=marks]'); eq(await p.locator('.marks li').count(), 14, '刻印14種'); await p.click('[data-a=gtab][data-k=stats]'); ok(await p.isVisible('.forms'), '姿の覚醒');
  await D.go('menu'); await p.click('[data-a=sound]'); await p.waitForTimeout(350); for (const k of ['skipFx', 'light', 'haptic', 'showWeight']) { const v = await D.S((k) => __game.S.settings[k], k); await p.click(`[data-tk=${k}]`); eq(await D.S((k) => __game.S.settings[k], k), !v, `設定 ${k}`); } await p.locator('input[name=sfx]').fill('40'); eq(await D.S(() => __game.S.settings.sfx), 0.4, '音量'); await p.click('.sheet .x'); await p.waitForTimeout(350); await p.click('[data-a=system]'); await p.waitForTimeout(350); await p.click('[data-chips=bd] [data-v="5"]'); await p.click('[data-chips=as] [data-v=R]'); eq(await D.S(() => [__game.S.settings.boundary, __game.S.settings.autoSalvage]), [5, 'R'], '区切りと自動分解'); await p.click('.sheet .x'); await p.waitForTimeout(350);
  await p.click('[data-a=profile]'); await p.waitForTimeout(350); await p.fill('[name=name]', ''); await p.click('.sheet .save'); ok(await p.isVisible('.sheet .save'), '名前が空なら保存しない'); await p.fill('[name=name]', '新しい名'); await p.fill('[name=goal2]', '60'); await p.click('.sheet .save'); await p.waitForTimeout(350); eq(await D.S(() => [__game.S.profile.name, __game.S.profile.goal2, __game.S.profile.bed]), ['新しい名', 60, '24:00'], 'プロフィール'); for (const k of ['help', 'about', 'stock']) { await p.click(`[data-a=${k}]`); await p.waitForTimeout(350); ok(await p.isVisible('.sheet-b'), k); await p.click('.sheet .x'); await p.waitForTimeout(350); } await D.go('home'); ok((await p.textContent('.wing.l')).includes('＊＊'), '体重を隠す'); await D.reload(); eq(await D.S(() => __game.S.settings.boundary), 5, '設定が残る'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 記録の各シート
G.habits = async () => {
  const D = await device({ time: '2027-01-09T20:00:00+09:00' }); const p = D.p; await begin(D, { profile: { care: ['肩'] } }); const open = async (k) => { await D.S(async (k) => { (await import('./js/ui/sheets/habit.js')).doHabit(k); }, k); await p.waitForTimeout(380); }; const done = (k) => D.S(async (k) => !!(await import('./js/game/life.js')).peekDay().done[k], k);
  await open('walk'); await p.click('.sheet .save'); ok(await p.isVisible('.sheet .save'), '時間なしでは記録しない'); await p.click('[data-chips=min] [data-v="5"]'); await p.click('.sheet .save'); await p.waitForTimeout(350); eq(await done('walk'), false, '5分では未達成'); await open('walk'); await p.click('[data-chips=min] [data-v="20"]'); await p.click('.sheet .save'); await p.waitForTimeout(350); eq(await done('walk'), true, '20分で達成');
  await open('train'); eq(await D.S(() => [...document.querySelectorAll('[data-mv]')].map((b) => b.dataset.mv).some((m) => /スクワット|プランク|ひざつき/.test(m))), false, 'いたわる設定では負担の少ない種目だけ'); await p.click('[data-chips=pain] [data-v="4"]'); ok((await p.textContent('.advice')).includes('医療機関'), '痛みがあれば医療機関を案内'); ok(!await p.isVisible('.sheet .save'), '痛むときは運動を記録させない'); await p.click('[data-chips=pain] [data-v="0"]'); await p.locator('[data-mv]').first().click(); await p.click('.sheet .save'); await p.waitForTimeout(350); eq(await done('train'), true, '運動の記録');
  await open('sleep'); await p.fill('[name=b]', '00:30'); await p.fill('[name=w]', '07:15'); ok((await p.textContent('.slp')).replace(/\s/g, '').includes('6時間45分'), '睡眠時間の計算'); await p.click('.sheet .save'); await p.waitForTimeout(350); eq(await done('sleep'), true, '睡眠'); await open('reflect'); await p.locator('[data-chips=t] .chip').first().click(); await p.click('.sheet .save'); await p.waitForTimeout(350); eq(await done('reflect'), true, 'ふり返り'); await open('prep'); await p.locator('[data-pl]').first().click(); await p.locator('.ideas .chip').first().click(); await p.fill('[name=own]', '冷凍チャーハン'); await p.click('[data-own]'); eq(await D.S(() => __game.S.pantry.stock.length), 2, '食料庫'); await p.click('.sheet .save'); await p.waitForTimeout(350); eq(await done('prep'), true, '夜食の準備'); await open('cond'); await p.click('[data-chips=c] [data-v="1"]'); await p.click('.sheet .save'); await p.waitForTimeout(1100); ok((await p.textContent('.ask')).includes('今日は休む日にしますか'), '体調が悪い日は休む提案'); await p.click('.ask [data-v="1"]'); await p.waitForTimeout(350); eq(await D.S(async () => (await import('./js/game/life.js')).peekDay().type), 'sick', '休む日へ'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 保存の失敗・多重起動・古いセーブ
G.safety = async () => {
  const D = await device({ dpr: 1, time: '2027-01-09T20:00:00+09:00' }); const p = D.p; await begin(D); await D.settle(); await p.evaluate(() => { const o = IDBObjectStore.prototype.put; window.__fix = () => { IDBObjectStore.prototype.put = o; }; IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; }); await D.S(async () => { (await import('./js/game/life.js')).saveWeight({ day: '2027-01-09', kg: 71.4 }); }); await p.waitForSelector('.toast.warn'); ok((await p.textContent('.toast.warn')).includes('保存できませんでした'), '保存失敗を知らせる'); await p.evaluate(() => window.__fix()); await p.click('.toast.warn .btn'); await p.waitForTimeout(500); await p.reload(); await D.ready(); eq(await D.S(() => [...__game.S.weights.values()].map((w) => w.kg)), [71.4], '再保存で取り戻す'); D.errors.length = 0;
  // 端末が描画の記憶を捨てたとき(背景から戻った直後の iPhone など)も絵が戻る
  await p.click('.tstart'); await p.waitForSelector('.home', { timeout: 20e3 }); await p.waitForTimeout(700); const art = async () => (await p.screenshot({ clip: { x: 120, y: 200, width: 200, height: 300 } })).length; const full = await art(); await p.evaluate(async () => { const c = document.querySelector('#stage'); const x = c.getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise((r) => setTimeout(r, 400)); x.restoreContext(); }); await p.waitForTimeout(900); const back = await art(); ok(full > 3e4 && back > full * 0.8, `描画が戻る ${full} → ${back}`); D.errors.splice(0, D.errors.length, ...D.errors.filter((e) => !/CONTEXT_LOST/.test(e)));
  const q = await D.page(); await D.open(q); await p.waitForSelector('.fatal', { timeout: 9000 }); ok((await p.textContent('.fatal')).includes('別の画面'), '古い画面を止める'); eq(await q.evaluate(() => __game.S.weights.size), 1, '新しい画面で続けられる'); await q.close();
  // 項目が足りない古いセーブでも開ける
  await p.click('.fatal .btn'); await D.ready(); await D.S(async () => { const { write } = await import('./js/core/db.js'); const g = JSON.parse(JSON.stringify(__game.S.game)); delete g.count.break; delete g.speed; const s = { ...__game.S.settings }; delete s.autoSalvage; await write([['put', 'kv', { k: 'game', v: g }], ['put', 'kv', { k: 'settings', v: s }]]); }); await p.reload(); await D.ready(); eq(await D.S(() => [__game.S.game.speed, __game.S.game.count.break, __game.S.settings.autoSalvage, __game.S.weights.size]), [1, 0, 'off', 1], '新しい項目は初期値で補い、記録は残る'); clean(D); await D.close();
};
// ---------------------------------------------------------------- PWA: サブパス配信・オフライン・更新
G.pwa = async () => {
  const D = await device({ base: '/project-rebirth/', query: '?dev&sw' }); const p = D.p; await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30e3 }); await begin(D); await D.settle(); await D.ctx.setOffline(true); D.server.close(); D.server.closeAllConnections?.(); await p.reload(); await D.ready(); eq(await D.S(() => __game.S.profile.name), 'テスト', 'オフラインで起動し、記録が残る'); await p.click('.tstart'); await p.waitForSelector('.home', { timeout: 20e3 }); await D.go('battle', { id: 1 }); await p.waitForSelector('.battle .foeinfo .fn'); await p.waitForTimeout(400); await p.click('[data-a=bskip]'); await p.waitForSelector('.result.in'); await D.go('hunger'); await p.waitForSelector('.camp'); await D.go('records'); ok(!(await p.evaluate(() => [...document.images].some((i) => i.complete && !i.naturalWidth))), '画像が欠けない'); ok(await p.evaluate(() => document.fonts.check('700 20px Decol') && document.fonts.check('600 20px Gotisch')), 'フォントも表示できる'); const m = await p.evaluate(async () => { const c = await caches.keys(); return c.length; }); eq(m, 1, 'キャッシュは1世代'); clean(D); await D.browser.close();
};
G.update = async () => { // 新しい版を公開したとき: 知らせ → 更新 → 記録が残る。公開途中で版が混ざったら入れ替えない
  const { createHash } = await import('node:crypto'); const D = await device({ base: '/project-rebirth/', query: '?dev&sw' }); const p = D.p; await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30e3 }); await begin(D, { days: 10 }); const a = await snap(D); const body = (s) => s.replace(/VERSION = '.+?'/, "VERSION = '9.9.9'"); const V = body(await readFile(new URL('../js/version.js', import.meta.url), 'utf8')); const h = createHash('sha256').update(V).digest('hex').slice(0, 10); const sw = (s) => s.replace(/VERSION = '.+?'/, "VERSION = '9.9.9-next'").replace(/("js\/version\.js": ")[0-9a-f]+/, `$1${h}`);
  const up = () => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => {}); }); D.hook = (f, b) => (f === 'sw.js' ? sw(b.toString()) : b); await up(); await p.waitForTimeout(1500); ok(!await p.isVisible('.toast.act'), '版が混ざっている間は知らせない'); eq(await p.evaluate(async () => (await import('./js/version.js')).VERSION !== '9.9.9'), true, '今の版で動き続ける');
  D.hook = (f, b) => (f === 'sw.js' ? sw(b.toString()) : f === 'js/version.js' ? V : b); await up(); await p.waitForSelector('.toast.act', { timeout: 20e3 }); ok((await p.textContent('.toast.act')).includes('新しい版が届いています'), '新しい版の知らせ'); await Promise.all([p.waitForEvent('load'), p.click('.toast.act .btn')]); await D.ready(); eq(await p.evaluate(async () => (await import('./js/version.js')).VERSION), '9.9.9', '新しい版に替わる'); const b = await snap(D); eq([b.weights, b.meals, b.lv, b.gold, b.items], [a.weights, a.meals, a.lv, a.gold, a.items], '更新しても記録が残る'); eq(await p.evaluate(async () => (await caches.keys()).length), 1, '古いキャッシュを消す'); clean(D); await D.close();
};
// ---------------------------------------------------------------- 表示崩れの検査(各画面 × 画面サイズ)
const audit = () => { // 横はみ出し・重なり・押せないボタン・小さすぎる文字を機械的に探す
  const out = []; const app = document.querySelector('#app').getBoundingClientRect(); const layer = [...document.querySelectorAll('#layers > .sheet-wrap, #layers > .veil')].at(-1); const root = layer ?? document.querySelector('.screen');
  const vis = (e) => { if (e.closest('[inert]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }; const name = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}「${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 14)}」`;
  const scroller = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY + getComputedStyle(p).overflowX)) return p; return null; };
  const outOf = (e, r) => { const p = scroller(e); if (!p) return false; const q = p.getBoundingClientRect(); return r.top < q.top - 1 || r.bottom > q.bottom + 1 || r.left < q.left - 1 || r.right > q.right + 1; }; const more = (e) => { const p = scroller(e); return p && p.scrollTop + p.clientHeight < p.scrollHeight - 2; }; // まだ下へ送れる
  for (const b of [...root.querySelectorAll('button, input, summary'), ...(layer ? [] : document.querySelectorAll('#nav:not(.off) button'))].filter(vis)) {
    const r = b.getBoundingClientRect(); if (outOf(b, r)) continue; if (r.left < app.left - 1 || r.right > app.right + 1 || r.top < app.top - 1 || r.bottom > app.bottom + 1) { out.push(`はみ出し ${name(b)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); continue; }
    const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!b.disabled && h && h !== b && !b.contains(h) && !h.contains(b) && !more(b)) out.push(`隠れて押せない ${name(b)} ← ${name(h)}`); const lo = Math.min(r.width, r.height), hi = Math.max(r.width, r.height); if (lo < 34 && !(lo >= 28 && hi >= 60) && b.type !== 'range' && !b.classList.contains('txt')) out.push(`小さい ${name(b)} ${r.width | 0}x${r.height | 0}`);
  }
  const T = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode());) { // 文字の見える高さ(行の枠ではなく字の大きさ)で比べる
    const e = t.parentElement; if (!t.data.trim() || !vis(e) || e.closest('.vh, .ruler-t, svg, .nums, .calls, .tip, [aria-hidden=true]')) continue; const g = document.createRange(); g.selectNodeContents(t); const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 10.4) out.push(`文字が小さい「${t.data.trim().slice(0, 12)}」${fs}`);
    for (const r of g.getClientRects()) { if (r.width < 1 || outOf(e, r) || more(e) && r.bottom > app.bottom - 150) continue; const clip = e.closest('strong, .eat p'); const right = clip && getComputedStyle(clip).overflow === 'hidden' ? Math.min(r.right, clip.getBoundingClientRect().right) : r.right; if (right > app.right + 1 || r.left < app.left - 1) out.push(`文字がはみ出す「${t.data.trim().slice(0, 16)}」`); const m = (r.top + r.bottom) / 2; T.push({ l: r.left, r: right, t: m - fs * 0.36, b: m + fs * 0.36, s: t.data.trim().slice(0, 12), e }); }
  }
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) out.push(`重なり「${a.s}」と「${b.s}」`); }
  for (const e of root.querySelectorAll('strong, b, p, small, h2, span')) if (getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && vis(e) && !e.closest('.eat')) out.push('省略 ' + name(e));
  if (document.querySelector('#app').scrollWidth > app.width + 1) out.push('横スクロール'); return [...new Set(out)];
};
const SIZES = { max: [440, 956, 59, 34], pro: [402, 874, 59, 34], std: [390, 844, 47, 34], mini: [375, 812, 50, 34], se: [375, 667, 20, 0], small: [360, 640, 24, 0] };
for (const [k, [w, h, sat, sab]] of Object.entries(SIZES)) G['layout-' + k] = async () => {
  const D = await device({ w, h, sat, sab, time: '2027-03-15T21:00:00+09:00' }); const p = D.p; const A = async (n) => { await p.waitForTimeout(310); for (const x of await p.evaluate(audit)) ok(false, `[${k}] ${n}: ${x}`); ok(true, n); }; const end = (sel) => p.evaluate((s) => { document.querySelector(s).scrollTop = 1e5; }, sel); const still = () => p.evaluate(() => __game.app.stage.stop()); const run = () => p.evaluate(() => __game.app.stage.start());
  await A('タイトル'); await begin(D, { days: 60, profile: { name: '長い名前の旅人十二文字だ' } }); await p.waitForTimeout(600); await p.evaluate(() => { const f = document.querySelector('#fx'); f.style.display = 'none'; }); await still(); await A('ホーム');
  const sh = async (sel, n) => { await p.locator(sel).first().click(); await A(n); await end('.sheet-b'); await A(n + '(下端)'); await p.locator('#layers .x').last().click(); await p.waitForTimeout(290); }; await sh('[data-a=weight]', '体重'); await sh('[data-a=meal]', '食事'); await sh('[data-a=missions]', '任務'); for (const x of ['walk', 'train', 'sleep', 'cond', 'reflect', 'prep']) { await D.S(async (x) => { (await import('./js/ui/sheets/habit.js')).doHabit(x); }, x); await A(x); await p.click('.sheet .x'); await p.waitForTimeout(290); }
  for (const t of ['stats', 'marks', 'gear', 'titles', 'sky']) { await run(); await D.go('grow', { tab: t }); await still(); await A('育成 ' + t); } await D.go('grow', { tab: 'gear' }); await still(); await sh('.grid .tile:nth-child(3)', '装備の詳細'); await D.go('adventure'); await A('地図'); await sh('.node.now', '階の詳細'); for (const t of ['weight', 'meal', 'cal']) { await D.go('records', { tab: t }); await A('記録 ' + t); await end('.rbody'); await A('記録(下端) ' + t); }
  await D.go('menu'); await A('メニュー'); await end('.menu .scroll'); await A('メニュー(下端)'); for (const x of ['profile', 'pace', 'sound', 'system', 'savedata', 'help', 'about', 'stock']) await sh(`.menu [data-a=${x}]`, x); await D.go('hunger'); await still(); await A('空腹'); await p.click('.ten [data-n="7"]'); await p.locator('.fcard').first().click(); await A('空腹(選択)'); await end('.camp'); await A('空腹(下端)');
  await run(); await D.go('battle', { id: 7 }); await p.waitForTimeout(800); await A('戦闘'); await p.click('[data-a=bskip]'); await p.waitForSelector('.result.in'); await still(); await A('結果'); clean(D); await D.close();
};

// ---------------------------------------------------------------- 実行
// 旧版にない項目の補完と、新しい育成の一巡。端末内で書き出し・復元を行う。
G.lunar = async () => {
  const D = await device({time:'2027-01-10T12:00:00+09:00'});
  const p = D.p;
  const click = sel => p.click(sel);
  const close = async () => { await click('.sheet-wrap.in .x'); await D.wait(320); };
  await begin(D, {days:10});
  await D.S(async () => {
    const {dump} = await import('./js/core/store.js');
    const {restore} = await import('./js/core/backup.js');
    const old = dump(), game = old.kv.find(r => r.k === 'game').v;
    for (const k of ['learned','legacySP','rebirths','gifts','pity','pulls','collection']) delete game[k];
    game.lv = 30;
    await restore(old);
  });
  await D.reload();
  await click('.tstart');
  await p.waitForSelector('.home');
  const history = () => D.S(async () => {
    const {weights,meals,days} = (await import('./js/core/store.js')).dump();
    return {weights,meals,days};
  });
  const old = await history();
  await click('[data-a=skills]');
  eq(await p.locator('[data-node]').count(),35,'1系統35ノード');
  await click('[data-zoom="1"]');
  await click('[data-zoom="-1"]');
  await click('[data-path="2"]');
  await click('[data-learn]');
  eq(await D.S(()=>__game.S.game.learned),[72],'精神力の核を解放');
  await click('[data-reset]');
  await click('.ask [data-v="1"]');
  await D.wait(320);
  await click('[data-path="0"]');
  await click('[data-learn]');
  await click('[data-node="1"]');
  await click('[data-learn]');
  await close();
  const start = await snap(D);
  await click('[data-a=summon]');
  await click('[data-pool=acc]');
  await click('[data-draw="1"]');
  eq((await snap(D)).gem,start.gem,'初回無料');
  await click('[data-pool=armor]');
  await click('[data-draw="10"]');
  eq(await p.locator('.relics div').count(),10,'10連の結果');
  eq((await snap(D)).gem,start.gem-50,'宝石で10連');
  for (const summary of await p.locator('summary').all()) {
    await summary.click();
    ok(await summary.evaluate(s=>s.parentNode.open),'召喚情報を開く');
    await summary.click();
  }
  await click('[data-gear]');
  await p.waitForSelector('.grow .grid');
  await click('#nav [data-to=home]');
  await click('[data-a=rebirth]');
  await click('[data-reborn]');
  await click('.ask [data-v="1"]');
  await D.wait(320);
  await click('[data-gift="0"]');
  await click('.ask [data-v="1"]');
  await D.wait(320);
  await close();
  eq(await history(),old,'転生後も記録が一致');
  const summary = () => D.S(() => {
    const g=__game.S.game;
    return [g.lv,g.learned,g.rebirths,g.gifts,g.pulls.length,__game.S.items.size];
  });
  const expected = [1,[2,1],1,[0],11,start.items+11];
  eq(await summary(),expected,'転生と装備の保持');
  await D.S(async () => {
    const {build,inspect,restore} = await import('./js/core/backup.js');
    const saved = build();
    (await import('./js/game/skills.js')).resetSkills();
    await restore(inspect(saved).raw);
  });
  await D.reload();
  eq(await summary(),expected,'再起動後の復元');
  eq(await history(),old,'復元後も記録が一致');
  await click('.tstart');
  await p.waitForSelector('.home');
  await D.go('battle',{id:1});
  await p.waitForSelector('.battle .foeinfo .fn');
  for (const speed of [2,3,4,1]) {
    await click('[data-a=bspeed]');
    eq(await D.S(()=>__game.S.game.speed),speed,'速度変更');
  }
  clean(D);
  await D.close();
};

const want = process.argv.slice(2);
if (want.length === 1 && G[want[0]]) {
  const t = Date.now(); try { await G[want[0]](); } catch (e) { bad.push(e.message); console.log('  NG 中断: ' + e.message.split('\n').slice(0, 6).join('\n     ') + '\n     ' + (e.stack.split('\n').find((l) => l.includes('e2e.mjs')) ?? '')); } console.log(`${bad.length ? '×' : '○'} ${want[0]}  ${n}項目 ${bad.length ? `不合格${bad.length}` : '合格'}  ${((Date.now() - t) / 1000).toFixed(1)}秒`); process.exit(bad.length ? 1 : 0);
} else {
  const q = want.length ? want : Object.keys(G); let fail = 0; await Promise.all(Array.from({ length: Math.min(Number(process.env.E2E_WORKERS) || 4, cpus().length) }, async () => { for (let k; (k = q.shift());) { const c = spawn(process.execPath, [me, k], { stdio: ['ignore', 'pipe', 'inherit'] }); let o = ''; c.stdout.on('data', (d) => { o += d; }); const f = await new Promise((r) => c.on('close', (x) => { process.stdout.write(o); r(x ? 1 : 0); })); fail += f; } })); console.log(fail ? `${fail}グループが不合格` : 'すべて合格'); process.exit(fail ? 1 : 0);
}
