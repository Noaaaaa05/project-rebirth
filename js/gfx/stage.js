// 画面の奥に置く1枚のキャンバス。場面の切り替え・フレーム制御・省電力を受け持つ。
import { GL } from './gl.js';
import { clamp, lerp } from '../core/util.js';

export const ease = { out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t * t, io: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, lin: (t) => t };

export class Scene {
  constructor(st) { this.st = st; this.gl = st.gl; this.t = 0; this.tw = []; this.sh = 0; this.flashA = 0; this.flashC = [1, 1, 1]; }
  get W() { return this.st.w; } get H() { return this.st.h; }
  /** dur 秒かけて fn(0→1) を呼ぶ。await できる。skip 中は即座に終点へ。 */
  tween(dur, fn, e = ease.out) {
    if (this.st.skipping || dur <= 0) { fn(1); return Promise.resolve(); }
    return new Promise((ok) => this.tw.push({ t: 0, dur, fn, e, ok }));
  }
  wait(s) { return this.tween(s, () => {}, ease.lin); }
  shake(v) { this.sh = Math.max(this.sh, this.st.calm ? v * 0.25 : v); }
  flash(a, c = [1, 1, 1]) { this.flashA = this.st.calm ? Math.min(a, 0.25) : a; this.flashC = c; }
  tick(dt) {
    this.t += dt; const list = this.tw; this.tw = [];
    for (const w of list) { w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(w.e(k)); if (k >= 1) w.ok(); else this.tw.push(w); }
    this.sh *= Math.exp(-dt * 7); this.flashA *= Math.exp(-dt * 6); if (this.sh < 0.2) this.sh = 0;
    this.ox = this.sh ? (Math.random() - 0.5) * 2 * this.sh : 0; this.oy = this.sh ? (Math.random() - 0.5) * 2 * this.sh : 0;
    this.update(dt);
  }
  finishTweens() { const l = this.tw; this.tw = []; for (const w of l) { w.fn(1); w.ok(); } }
  update() {} draw() {} enter() {} leave() {}
  /** 縦長背景(1000x2160)を画面いっぱいに敷く。anchor: 画像内の y(0..1) を画面の y に合わせる。 */
  cover(name, anchorImg, anchorY, o = {}) {
    const T = this.gl.load(name); const z = o.z ?? 1; const s = Math.max(this.W / 1000, this.H / 2160) * z; const w = 1000 * s, h = 2160 * s;
    const x = this.W / 2 + (o.dx ?? 0); let y = anchorY - anchorImg * h + (o.dy ?? 0); if (!o.free) y = clamp(y, this.H - h, 0);
    this.gl.quad(T, x + this.ox, y + this.oy, w, h, { ax: 0.5, ay: 0, a: o.a ?? 1, c: o.c });
    if (o.free && y + this.oy > 0) this.gl.quad(T, x + this.ox, y + this.oy, w, h * 0.13, { ax: 0.5, ay: 1, uv: [0, 0.13, 1, 0], a: o.a ?? 1, c: o.c }); // 上に足りないぶんは空を鏡映しにして継ぐ
    return { x: x - w / 2, y, s };
  }
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.gl = new GL(canvas); this.scene = null; this.scenes = {}; this.w = 1; this.h = 1; this.light = false; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.fade = 0; this.raf = 0; this.last = 0; this.acc = 0; this.touched = performance.now(); this.skipping = false; this.held = false; this.fpsLog = [];
    const wake = () => { this.touched = performance.now(); }; addEventListener('pointerdown', wake, { passive: true }); addEventListener('scroll', wake, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
  }
  resize() { const r = this.canvas.parentElement.getBoundingClientRect(); this.w = r.width; this.h = r.height; this.gl.resize(r.width, r.height, Math.min(devicePixelRatio || 1, this.light ? 1.25 : 2)); this.dirty = true; }
  setLight(v) { this.light = v; this.resize(); }
  add(name, s) { this.scenes[name] = s; }
  /** 場面を切り替える。暗転を挟み、前の場面の動きを片づける。 */
  async go(name, arg, { fade = 0.28 } = {}) {
    const entry = this.scenes[name]; const next = typeof entry === "function" ? entry() : entry; const tk = (this.token = (this.token ?? 0) + 1);
    if (this.scene && fade) await this.#fadeTo(1, fade);
    if (tk !== this.token) return;
    this.scene?.finishTweens(); this.scene?.leave(); this.scene = next; this.name = name; this.skipping = false;
    // 戦闘では必須画像の準備を待つ。失敗や時間切れを開始許可として扱わない。
    if (name === 'battle') await next.enter(arg);
    else await Promise.race([Promise.resolve(next?.enter(arg)).catch(() => {}), new Promise((r) => setTimeout(r, 6000))]);
    if (tk !== this.token) return;
    this.start(); await this.#fadeTo(0, fade || 0.2);
    if (tk === this.token) return next;
  }
  #fadeTo(v, d) { const token = this.token; const a = this.fade; const t0 = performance.now(); return new Promise((ok) => { const f = () => { if (token !== this.token) return ok(); const k = Math.min(1, (performance.now() - t0) / 1000 / d); this.fade = lerp(a, v, k); if (k < 1 && !document.hidden) setTimeout(f, 16); else { this.fade = v; ok(); } }; f(); }); }
  /** 画面が不透明な紙面で覆われている間は止める(電池対策)。 */
  hold(v) { if (this.held === v) return; this.held = v; v ? this.stop() : this.start(); }
  start() { if (!this.raf && !document.hidden && !this.held) { this.last = performance.now(); this.raf = requestAnimationFrame(this.#loop); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  #loop = (now) => {
    this.raf = requestAnimationFrame(this.#loop);
    const s = this.scene; const idle = now - this.touched > 45e3; const fps = s?.fast ? (this.light ? 30 : 60) : this.light ? 20 : idle ? 15 : 30;
    const el = now - this.last; if (el < 1000 / fps - 3) return; this.last = now;
    if (!s || this.gl.lost) return;
    const dt = Math.min(0.05, el / 1000) * (s.speed ?? 1);
    if (s.freeze > 0) { s.freeze -= dt; return; }
    s.tick(dt); const g = this.gl; g.begin(); s.draw(g);
    if (s.flashA > 0.01) g.rect(0, 0, this.w, this.h, s.flashC, s.flashA, 0);
    if (this.fade > 0.003) g.rect(0, 0, this.w, this.h, [0.015, 0.018, 0.04], this.fade);
    g.flush();
  };
}
