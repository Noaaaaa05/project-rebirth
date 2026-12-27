// 実ブラウザで試すための土台。Playwright は環境に入っているものを使う(このリポジトリの依存には含めない)。
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
let port = 8200 + (process.pid % 700);
/** 1つの端末(保存領域つき)を開く。safe-area は iPhone の値をまねる。 */
export async function device({ w = 440, h = 956, dpr = Number(process.env.E2E_DPR) || 1, sat = 59, sab = 34, time = null, base = '/', query = '?dev', quiet = false } = {}) {
  const pt = port++; const D = { hook: null }; const server = await serve(pt, base, (p, body) => (D.hook ? D.hook(p, body) : body));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: [...(process.env.E2E_SOFTWARE ? ['--disable-gpu-compositing'] : []), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', acceptDownloads: true });
  const errors = []; const url = `http://localhost:${pt}${base}${query}`; Object.assign(D, { ctx, browser, errors, url, server });
  D.page = async () => {
    const p = await ctx.newPage(); if (time) { await p.clock.install({ time: new Date(time) }); }
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); p.on('pageerror', (e) => errors.push(String(e.message) + (e.stack?.split('\n')[1] ?? ''))); p.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    p.on('request', (r) => { const u = new URL(r.url()); if (!['localhost', ''].includes(u.hostname) && u.protocol.startsWith('http')) errors.push('外部への通信: ' + r.url()); }); return p;
  };
  D.p = await D.page(); D.ready = async (p = D.p) => { await p.waitForSelector('#app.ready', { timeout: 25e3 }); await p.addStyleTag({ content: `:root{--sat:${sat}px;--sab:${sab}px}` }); };
  D.open = async (p = D.p) => { await p.goto(url); await D.ready(p); }; D.reload = async (p = D.p) => { await D.settle(p); await p.reload(); await D.ready(p); };
  D.settle = (p = D.p) => p.evaluate(async () => { const m = await import('./js/core/store.js'); await m.settled(); });
  D.go = (n, a, p = D.p) => p.evaluate(async ([n, a]) => { await __game.go(n, a); }, [n, a]); D.S = (fn, a, p = D.p) => p.evaluate(fn, a);
  D.wait = (ms) => D.p.waitForTimeout(ms); D.close = async () => { await browser.close(); server.close(); };
  if (!quiet) await D.open(); return D;
}
/** 初回設定を画面を使わずに済ませる。既定では演出・音を切り、軽量にする。 */
export const begin = (D, o = {}) => D.p.evaluate(async (o) => {
  const { S, tx, go } = __game; const st = await import('./js/core/store.js'), L = await import('./js/game/life.js'), E = await import('./js/game/equipment.js'), R = await import('./js/game/rewards.js'), T = await import('./js/core/time.js');
  tx((t) => { Object.assign(S.profile, { name: 'テスト', height: 170, goal1: 68, goal2: 62, workdays: [1, 2, 4], ready: true, startDay: st.today() }, o.profile); Object.assign(S.settings, { sfx: 0, bgm: 0, light: true, skipFx: true }, o.settings); S.meta.createdAt = Date.now(); S.game.blessDay = st.today(); for (const k of ['w_traveler', 'a_traveler']) { const i = E.makeItem(k, 'N', 1); i.isNew = false; t.put('items', i); S.game.equip[E.slotOf(i)] = i.id; } R.grant(t, { gold: 300, gem: 20, stone: 6 }); t.kv('meta', 'profile', 'settings', 'game'); });
  __game.app.stage.setLight(S.settings.light);
  if (o.days) tx((t) => { const d0 = st.today(); for (let i = o.days; i > 0; i--) { const day = T.addDays(d0, -i); if (i % 9 === 4) continue; t.put('weights', { id: 'w' + i, day, at: T.atOf(day, '07:30'), kg: Math.round((74 - (o.days - i) * 0.05 + Math.sin(i * 1.7) * 0.7) * 10) / 10, fat: i % 5 ? null : 24.1, waist: i % 10 ? null : 84, muscle: null, memo: i % 11 ? '' : '長めのメモの例です。朝に測定。' }); t.put('ledger', { k: 'star/' + day, at: 1 }); S.game.active++; for (const h of ['weigh', 'meal', 'water', 'veg']) S.game.habits[h] = (S.game.habits[h] ?? 0) + 1; t.put('meals', { id: 'm' + i, day, at: T.atOf(day, i % 2 ? '19:10' : '00:40'), kind: i % 2 ? 'dinner' : 'night', items: i % 2 ? ['白ごはん', '焼き魚', 'みそ汁'] : ['おにぎり', 'ゆで卵'], drinks: ['お茶'], kcal: null, protein: null, hunger: 6, full: 7, memo: '' }); } S.game.lastActive = T.addDays(d0, -1); Object.assign(S.game, { lv: 14, form: 2, gold: 12800, gem: 340, stone: 96 }); for (let i = 1; i <= 6; i++) S.game.cleared['1-' + i] = 1; for (const [k, r] of [['w_lamp', 'SR'], ['w_thunder', 'SSR'], ['a_soul', 'SR'], ['c_tear', 'R'], ['a_fur', 'R'], ['w_fang', 'N'], ['c_ember', 'UR']]) t.put('items', E.makeItem(k, r, 12)); R.checkTitles(t); t.kv('game'); });
  if (!o.offer) L.markOffer('gentle14'); L.reshuffle(); await go('home');
}, o);
export const snap = (D) => D.S(async () => { const { S } = __game; return { lv: S.game.lv, exp: S.game.exp, gold: S.game.gold, gem: S.game.gem, stone: S.game.stone, bless: S.game.bless, active: S.game.active, weights: S.weights.size, meals: S.meals.size, items: S.items.size, days: S.days.size, ledger: S.ledger.size }; });
