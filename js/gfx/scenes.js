// 各場面の絵づくり。数値は 440x956(iPhone 16 Pro Max)を基準に、比率で他の画面へ合わせる。
import { Scene, ease } from './stage.js';
import { CELL, rgb } from './gl.js';
import { Particles, R } from './particles.js';
import { starField } from './sky.js';
import { lerp, clamp } from '../core/util.js';
import { ELEMENTS, ENEMIES } from '../data/world.js';

const PORTRAITS = ['', 'hero/lunar', 'hero/azure', 'hero/moon', 'hero/stellar'];
const FRONT = { w: 1180, h: 1600, foot: 1512, cx: 552, blink: [480 / 1180, 190 / 1600, 140 / 1180, 80 / 1600], palm: [958, 520] };
const GLOW = { 1: [0.35, 0.7, 1], 2: [0.35, 0.7, 1], 3: [0.5, 0.8, 1], 4: [0.7, 0.88, 1] };

/** 足元の魔法陣。外輪と内輪が逆に回る。 */
function magic(g, x, y, r, t, a, c = [0.42, 0.72, 1], sqz = 0.27) {
  g.fx(CELL.glow, x, y, r * 2.9, r * 2.9 * sqz, { a: 0.5 * a, c, add: 1 });
  g.quad(g.load('fx/circle_o'), x, y, r * 2, r * 2, { rot: t * 0.12, a, c, add: 1, sqz });
  g.quad(g.load('fx/circle_i'), x, y, r * 1.62, r * 1.62, { rot: -t * 0.19, a: a * 0.9, c, add: 1, sqz });
}

export class TitleScene extends Scene {
  constructor(st) { super(st); this.ps = new Particles(100); }
  async enter() {
    this.zoom = 1;
    await Promise.all(['bg/gate', 'fx/atlas'].map(n => this.gl.load(n).p));
  }
  leave() { this.gl.free('bg/gate'); }
  update(dt) {
    if (!this.st.calm && Math.random() < dt * 10) this.ps.add({
      x: R(0, this.W), y: this.H * R(0.35, 1), vx: R(-6, 10), vy: -24,
      life: 5, s0: R(3, 10), s1: 1, c: [0.56, 0.83, 1], a: 0.8, wob: 1,
    });
    this.ps.update(dt);
  }
  async wake() {
    await this.tween(0.64, k => { this.zoom = 1 + (this.st.calm ? 0 : k * 0.12); }, ease.in);
    this.flash(0.6, [0.56, 0.8, 1]);
    this.ps.burst(50, (i, r) => ({ x: this.W / 2, y: this.H * 0.45, vx: r(-240, 240), vy: r(-260, 260), life: 1, s0: 7, s1: 1, cell: CELL.star }));
  }
  draw(g) {
    const { W, H } = this;
    const h = Math.max(H, W * 1672 / 941) * this.zoom;
    g.quad(g.load('bg/gate'), W / 2, H / 2, h * 941 / 1672, h);
    this.ps.draw(g);
  }
}

/** 主人公が立つ月夜の聖堂。ホーム・育成・星空・演出で使い、カメラだけを動かす。 */
export class HomeScene extends Scene {
  constructor(st) {
    super(st); this.ps = new Particles(260); this.cam = { z: 1, y: 0, x: 0, dim: 0, sky: 0 }; this.view = 'home'; this.form = 1; this.active = 0; this.blinkAt = 2; this.elem = 'none'; this.power = { pillar: 0, ring: 0, aura: 0, wing: 0, white: 0 }; this.newStar = -9; this.fast = false; this.tint = null;
  }
  async enter({ form = 1, active = 0, elem = 'none', view = 'home' } = {}) {
    this.form = form; this.active = active; this.elem = elem; this.setView(view, true); const g = this.gl;
    await Promise.all([this.portraitName(), 'bg/home', `hero/front${form}`, `hero/front${form}.map`, 'fx/atlas', 'fx/circle_o'].map((n) => g.load(n).p));
    for (const n of ['hero/blink', 'bg/home_fg', 'fx/circle_i', `hero/front${form}_blink`]) g.load(n);
  }
  leave() {
    this.gl.free(this.portraitName());
    this.gl.free('hero/blink');
  }
  set(o) { if (o.active > this.active && this.active > 0) this.newStar = this.t; Object.assign(this, o); }
  setView(v, now) {
    this.view = v; const to = { home: { z: 1, y: 0, x: 0, dim: 0, sky: 0 }, grow: { z: 1.5, y: -0.095, x: 0, dim: 0.15, sky: 0 }, sky: { z: 1.0, y: -0.30, x: 0, dim: 0, sky: 1 }, altar: { z: 1.16, y: -0.01, x: 0, dim: 0.3, sky: 0 }, back: { z: 1.05, y: 0, x: 0, dim: 0.55, sky: 0 } }[v];
    const from = { ...this.cam }; if (now) { this.cam = { ...to }; return; }
    this.tween(0.75, (k) => { if (this.view === v) for (const i in to) this.cam[i] = lerp(from[i], to[i], k); }, ease.io);
  }
  // 世界座標 → 画面。d は奥行き(0=遠い,1=主人公の位置,>1=手前)
  P(x, y, d = 1) { const z = 1 + (this.cam.z - 1) * d; return [this.W / 2 + (x - this.W / 2 - this.cam.x * this.W * d) * z + this.ox * d, this.H * 0.42 + (y - this.H * 0.42 - this.cam.y * this.H * d) * z + this.oy * d, z]; }
  get foot() { return this.H * (this.H / this.W > 1.95 ? 0.668 : 0.655); }
  get size() { return Math.min(this.H * 0.595, this.W * 1.32); }
  hero() { const h = this.size, s = h / FRONT.h; return { s, x: this.W / 2 - FRONT.cx * s, y: this.foot - FRONT.foot * s, w: FRONT.w * s, h }; }
  portraitName() { return PORTRAITS[this.form]; }
  portrait() {
    const w = Math.max(this.W, this.H * 0.50);
    const h = w * 1672 / 941;
    return { w, h, x: (this.W - w) / 2, y: this.H * 0.303 - h * 0.156 };
  }
  palm() {
    if (this.view === 'home') {
      const { x, y, w, h } = this.portrait();
      return [x + w * 0.29, y + h * (this.form === 1 ? 0.707 : 0.414), 1];
    }
    const b = this.hero(); return this.P(b.x + FRONT.palm[0] * b.s, b.y + FRONT.palm[1] * b.s); }
  update(dt) {
    const { W, H } = this; const lt = this.st.light ? 0.35 : 1; this.ps.scale = lt; const c = GLOW[this.form];
    if (Math.random() < dt * 7 * lt) this.ps.add({ x: R(0, W), y: this.foot + R(-20, 60), vx: R(-5, 9), vy: R(-24, -9), life: R(4, 9), s0: R(3, 8), s1: 2, c: Math.random() < 0.2 ? [0.72, 0.55, 1] : Math.random() < 0.15 ? [1, 0.85, 0.55] : [0.45, 0.76, 1], a: R(0.3, 0.8), wob: 1.1, inn: 0.3 });
    const f = clamp(0.55 + Math.log2(this.active + 1) * 0.13, 0.55, 1.9); const [px, py, z] = this.palm();
    if (this.view !== 'sky' && Math.random() < dt * 20 * lt) this.ps.add({ x: px + R(-5, 5) * f, y: py + R(-2, 6), vx: R(-4, 4), vy: R(-46, -22) * z, life: R(0.45, 1.0), s0: R(9, 17) * f * z, s1: 0, cell: CELL.flame, c, a: 0.8, inn: 0.25, str: 0.8 });
    if (this.view !== 'sky' && Math.random() < dt * 1.6 * f) this.ps.add({ x: px + R(-8, 8), y: py - 14 * f, vx: R(-14, 14), vy: R(-54, -26), life: R(1, 2.2), s0: R(4, 9), s1: 0, cell: CELL.star, c: [0.8, 0.94, 1], a: 0.9 });
    this.ps.update(dt); if (this.t > this.blinkAt + 0.13) this.blinkAt = this.t + (Math.random() < 0.2 ? 0.28 : R(2.4, 6));
  }
  drawStars(g, a) {
    const { stars } = starField(); const n = Math.min(this.active, stars.length); if (!n || a <= 0) return; const { W, H, t } = this; const sk = this.cam.sky;
    // 普段は月の上の空に小さく、星空の画面では大きく広げる
    const y0 = lerp(H * 0.075, H * 0.115, sk), y1 = lerp(H * 0.40, H * 0.60, sk); const at = (s) => [s.x * W + this.ox * 0.2, lerp(y0, y1, s.y) + this.oy * 0.2];
    for (let i = 1; i < n; i++) { const s = stars[i]; if (!s.link) continue; const [x, y] = at(s), [u, v] = at(stars[i - 1]); g.quad(g.white, (x + u) / 2, (y + v) / 2, Math.hypot(x - u, y - v), 0.8 + sk * 0.4, { rot: Math.atan2(y - v, x - u), a: a * (0.17 + sk * 0.25), c: [0.62, 0.78, 1], add: 1 }); }
    for (let i = 0; i < n; i++) { const s = stars[i]; const [x, y] = at(s); const last = i === n - 1; const tw = 0.75 + 0.25 * Math.sin(t * 1.4 + s.p); let k = (s.big ? 1.7 : 1) * s.m * lerp(9, 14, sk); if (n > 120) k *= 0.75; g.fx(CELL.glow, x, y, k, k, { a: a * tw * 0.95, c: s.c, add: 1 }); if (s.big || last) { const b = last ? 1 + 2.2 * Math.max(0, 1 - (t - this.newStar) / 1.6) : 1; g.fx(CELL.star, x, y, k * 3.1 * b, k * 3.1 * b, { a: a * tw, c: s.c, add: 1 }); } }
  }
  draw(g) {
    const { W, H, t, cam } = this; const b = this.hero(); const c = GLOW[this.form]; const P = this.power; const drift = Math.sin(t * 0.13) * 3;
    g.rect(0, 0, W, H, [0.03, 0.035, 0.09]);
    if (this.view === 'home' && g.load(this.portraitName()).ok) {
      const { x, y, w, h } = this.portrait();
      const still = this.st.calm || this.st.light;
      const o = { mode: 2, t: still ? 0 : t, em: 0, sway: still ? 0 : 0.005, breath: still ? 0 : 0.002 };
      g.puppet(this.portraitName(), x, y, w, h, o);
      if (this.form === 1 && !still && t > this.blinkAt && t < this.blinkAt + 0.13) {
        g.puppet(this.portraitName(), x, y, w, h, { ...o, tex: 'hero/blink', box: [377/941, 224/1672, 180/941, 76/1672] });
      }
      const tint = this.elem === 'none' ? c : rgb(ELEMENTS[this.elem].color);
      const pulse = still ? 0.4 : 0.45 + 0.25 * Math.sin(t * 1.55);
      for (const [u, v, size] of [[0.56, 0.335, 0.19], [0.29, this.form === 1 ? 0.707 : 0.414, 0.46], [0.455, 0.16, 0.045], [0.54, 0.155, 0.045]]) {
        g.fx(CELL.glow, x + w * u, y + h * v, w * size, w * size, { a: pulse, c: tint, add: 1 });
      }
      if (!this.st.calm) this.ps.draw(g);
      return;
    }
    const zz = 1 + (cam.z - 1) * 0.55; const sk = cam.sky; const dm = 1 - cam.dim * 0.55;
    this.cover('bg/home', 1440 / 2160, lerp(this.P(0, this.foot, 0.55)[1], H * 0.76, sk), { z: zz * 1.02, dx: -drift * 0.5, free: sk > 0.01 || cam.z > 1.01, c: [dm, dm, dm], a: 1 - sk });
    if (sk > 0) { // 星図: 夜空の霞と、まだ名のない小さな星
      for (let i = 0; i < 6; i++) g.fx(CELL.smoke, W * (0.5 + 0.5 * Math.sin(i * 2.1 + t * 0.02)), H * (0.08 + i * 0.09), W * 1.3, H * 0.4, { a: 0.2 * sk, c: i % 2 ? [0.24, 0.3, 0.85] : [0.4, 0.22, 0.75], add: 1, rot: i * 1.1 + t * 0.008 });
      const { stars } = starField(); for (let i = 0; i < 90; i++) { const s = stars[(i * 3 + 90) % stars.length]; g.fx(CELL.glow, s.x * W, (s.y * 0.62 + 0.02) * H, 3.2 * s.m, 3.2 * s.m, { a: 0.42 * sk, c: [0.6, 0.7, 1], add: 1 }); }
    }
    this.drawStars(g, cam.sky > 0.5 ? 1 : 0.9 * (1 - cam.dim * 0.5));
    if (cam.sky < 0.98) {
      const show = 1 - cam.sky; const [fx, fy, z] = this.P(W / 2, this.foot);
      const pulse = 0.75 + 0.25 * Math.sin(t * 1.55); magic(g, fx, fy - 4 * z, W * 0.375 * z * (1 + P.ring * 0.25), t * (1 + P.ring * 5), show * (0.50 + 0.16 * pulse + P.ring * 0.4), c);
      if (P.pillar > 0) { // 光の柱。足元へ向かって薄くし、脚の間に白い塊が残らないようにする
        const at = g.load('fx/atlas'), uv = [0.02, 0.25, 0.23, 0.26], n = 10, sh = H * 0.024 * z; const col = (y, h, k) => { g.quad(at, fx, y, W * 0.95 * z, h, { uv, ay: 1, a: 0.55 * P.pillar * k, c, add: 1 }); g.quad(at, fx, y, W * 0.4 * z, h, { uv, ay: 1, a: 0.6 * P.pillar * k * k, c: [0.9, 0.97, 1], add: 1 }); };
        for (let i = 0; i < n; i++) col(fy - i * sh, sh, (i + 0.5) / n); col(fy - n * sh, H * 1.9, 1);
      }
      const [x, y] = this.P(b.x, b.y); const w = b.w * z, h = b.h * z;
      g.fx(CELL.glow, x + (FRONT.cx / FRONT.w) * w, fy, w * 0.72, w * 0.16, { a: 0.55 * show, c: [0, 0.01, 0.05] });
      const au = (this.form - 1) * 0.16 + 0.12 * pulse + P.aura; const name = `hero/front${this.form}`;
      if (!this.st.light && au > 0.05) g.puppet(name, x, y, w, h, { mode: 1, t, emc: c, a: Math.min(1.1, au) * show });
      const el = this.elem !== 'none' ? rgb(ELEMENTS[this.elem].color) : c; const o = { t, sway: 0.0125 + P.aura * 0.012, breath: 0.0024, em: 0.16 + 0.22 * pulse + P.aura * 0.8, emc: el, a: show, flash: P.white, fc: [0.86, 0.95, 1] };
      g.puppet(name, x, y, w, h, o); if (t > this.blinkAt && t < this.blinkAt + 0.13) g.puppet(name, x, y, w, h, { ...o, tex: name + '_blink', box: FRONT.blink });
      const f = clamp(0.55 + Math.log2(this.active + 1) * 0.13, 0.55, 1.9) * z; const [px, py] = this.palm(); const fl = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3);
      g.fx(CELL.glow, px, py - 8 * f, 120 * f * fl, 120 * f * fl, { a: 0.55 * show, c, add: 1 }); g.fx(CELL.flame, px, py - 13 * f, 30 * f, 46 * f * fl, { a: 0.95 * show, c, add: 1 }); g.fx(CELL.flame, px, py - 7 * f, 15 * f, 26 * f * fl, { a: show, c: [1, 1, 1], add: 1 });
    }
    this.ps.draw(g);
    for (let i = 0; i < 3; i++) g.fx(CELL.smoke, W * (0.5 + 0.6 * Math.sin(t * 0.045 + i * 2.1)), this.P(0, this.foot + H * (0.03 + i * 0.05), 1.2)[1], W * 1.5, H * 0.2, { a: 0.13 * (1 - cam.sky), c: [0.42, 0.5, 0.95], add: 1, rot: i * 1.3 });
    if (cam.sky < 0.6) this.cover('bg/home_fg', 1440 / 2160, this.P(0, this.foot, 1.35)[1], { z: (1 + (cam.z - 1) * 1.35) * 1.03, dx: drift, free: true, a: (1 - cam.sky * 1.6) * (cam.z > 1.3 ? 0 : 1) });
  }
  async levelUp() {
    this.fast = true; const P = this.power; this.setView('altar'); await this.wait(0.35);
    this.tween(0.5, (k) => { P.ring = k; P.aura = k * 0.9; }); await this.wait(0.3);
    const [fx, fy] = this.P(this.W / 2, this.foot); this.flash(0.55, [0.6, 0.84, 1]); this.shake(9); this.tween(0.25, (k) => { P.pillar = k; P.white = 0.7 * (1 - k); });
    this.ps.burst(70, (i, r) => ({ x: fx + r(-90, 90), y: fy + r(-10, 20), vx: r(-40, 40), vy: r(-560, -160), drag: 0.8, life: r(0.8, 2.2), s0: r(6, 20), s1: 0, c: i % 3 ? [0.55, 0.84, 1] : [1, 0.86, 0.5], cell: i % 4 ? CELL.glow : CELL.star }));
    for (let i = 0; i < 2; i++) this.ps.add({ x: fx, y: fy - this.size * 0.42, life: 0.8, t: -i * 0.16, s0: 50, s1: this.W * 2.6, cell: CELL.ring, c: [0.6, 0.86, 1], a: 0.7, inn: 0.05 });
  }
  async settleDown(view = 'home') { const P = this.power; const a = { ...P }; await this.tween(0.7, (k) => { for (const i of ['pillar', 'ring', 'aura', 'white']) P[i] = a[i] * (1 - k); }); this.fast = false; this.setView(view); }
  /** 姿の進化。光に包まれ、白い影になり、新しい姿で現れる。 */
  async evolve(to) {
    this.fast = true; const P = this.power; const g = this.gl; const ready = Promise.all([g.load(`hero/front${to}`).p, g.load(`hero/front${to}.map`).p, g.load(`hero/front${to}_blink`).p]);
    g.load(PORTRAITS[to]);
    this.setView('altar'); await this.wait(0.7); this.tween(1.9, (k) => { P.ring = k * 1.4; P.aura = k; P.white = k; }, ease.in); const [fx, fy] = this.P(this.W / 2, this.foot);
    for (let i = 0; i < 9; i++) { this.ps.burst(12, (j, r) => { const a = r(0, 6.28), d = r(180, 330); return { x: fx + Math.cos(a) * d, y: fy - 220 + Math.sin(a) * d, vx: -Math.cos(a) * d * 1.5, vy: -Math.sin(a) * d * 1.5, life: 0.62, s0: r(5, 13), s1: 3, c: [0.62, 0.86, 1], inn: 0.4 }; }); this.shake(2 + i); await this.wait(0.2); }
    await ready; g.free(this.portraitName()); this.form = to; this.flash(1, [1, 1, 1]); this.shake(20); P.pillar = 1; this.tween(1.1, (k) => { P.white = 1 - k; });
    this.ps.burst(120, (i, r) => { const a = r(0, 6.28), v = r(120, 640); return { x: fx, y: fy - 240, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.8, life: r(0.8, 2.4), s0: r(6, 24), s1: 0, c: i % 3 ? [0.6, 0.86, 1] : [1, 0.86, 0.5], cell: i % 3 ? CELL.glow : CELL.star }; });
    for (let i = 0; i < 4; i++) this.ps.add({ x: fx, y: fy - 240, life: 0.9, t: -i * 0.12, s0: 40, s1: this.W * 3, cell: CELL.ring, c: [0.75, 0.9, 1], a: 0.8, inn: 0.05 });
    if (to >= 3) this.ps.burst(36, (i, r) => ({ x: r(0, this.W), y: r(-40, this.H * 0.4), vx: r(-20, 20), vy: r(20, 60), life: r(3, 6), s0: r(10, 20), s1: 8, cell: CELL.shard, c: [0.75, 0.9, 1], a: 0.8, rot: r(0, 6), vr: r(-1.4, 1.4), wob: 2 }));
    await this.wait(1.2);
  }
}

/** 夜営の焚き火。空腹の画面だけが暖かい色になる。 */
export class CampScene extends Scene {
  constructor(st) { super(st); this.ps = new Particles(220); }
  async enter() { await Promise.all([this.gl.load('bg/camp').p, this.gl.load('fx/atlas').p]); }
  leave() { this.gl.free('bg/camp'); }
  get fire() { const s = Math.max(this.W / 1000, this.H / 2160); return [this.W / 2, this.H * 0.27, s]; }
  update(dt) {
    const [x, y, s] = this.fire; const lt = this.st.light ? 0.4 : 1;
    if (Math.random() < dt * 40 * lt) this.ps.add({ x: x + R(-60, 60) * s, y: y + R(-14, 14) * s, vx: R(-8, 8), vy: R(-130, -60) * s * 2, life: R(0.5, 1.0), s0: R(70, 130) * s, s1: 8, cell: CELL.flame, c: Math.random() < 0.5 ? [1, 0.48, 0.16] : [1, 0.72, 0.3], a: 0.6, inn: 0.2, str: 0.7 });
    if (Math.random() < dt * 9 * lt) this.ps.add({ x: x + R(-40, 40) * s, y: y - 40 * s, vx: R(-16, 16), vy: R(-90, -40), life: R(1.4, 3.4), s0: R(3, 6), s1: 1, c: [1, 0.66, 0.3], wob: 2 });
    if (Math.random() < dt * 3 * lt) this.ps.add({ x: x + 282 * s, y: y - 40 * s, vx: R(-4, 4), vy: R(-22, -12), life: R(2, 3.4), s0: 30 * s, s1: 120 * s, cell: CELL.smoke, c: [0.9, 0.85, 0.85], a: 0.16, vr: R(-0.4, 0.4), inn: 0.3 });
    this.ps.update(dt);
  }
  draw(g) {
    const [x, y, s] = this.fire; const f = 0.86 + 0.08 * Math.sin(this.t * 9) + 0.06 * Math.sin(this.t * 13.7); this.cover('bg/camp', 1190 / 2160, y, { free: true }); const h = 2160 * s; const bot = y - (1190 / 2160) * h + h; if (bot < this.H) g.rect(0, bot - 2, this.W, this.H - bot + 2, [0.035, 0.025, 0.035]);
    g.fx(CELL.glow, x, y, 1500 * s * f, 1100 * s * f, { a: 0.28, c: [1, 0.46, 0.16], add: 1 }); this.ps.draw(g); g.fx(CELL.glow, x, y - 40 * s, 260 * s * f, 300 * s * f, { a: 0.6, c: [1, 0.76, 0.4], add: 1 });
  }
}

/** 戦闘。敵を奥、主人公の背中を手前に置き、見上げる構図にする。 */
export class BattleScene extends Scene {
  constructor(st) { super(st); this.ps = new Particles(420); this.fast = true; this.speed = 1; this.onNumber = () => {}; }
  async enter({ form, bg, enemy, enemies, elem }) {
    this.form = form; this.bg = bg; this.elem = elem;
    this.sl = []; this.ghost = []; this.dimv = 0; this.cut = 0; this.zoom = 0;
    this.h = { x: 0, y: 0, s: 1, flash: 0, a: 1, fc: [1, 1, 1], pose: 'idle' };
    this.embers = bg === 'throne';
    this.foes = new Map();
    this.poses = new Map();
    this.setEnemy(enemy);
    // 読み込みに失敗した画像を描画ループで要求し続けない。全WAVEを事前に確定する。
    const need = async name => {
      let timer;
      try {
        const t = await Promise.race([this.gl.load(name).p, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(name)), 8000);
        })]);
        if (!t.ok || this.closed) throw new Error(name);
        return name;
      } finally { clearTimeout(timer); }
    };
    const prefix = `duel/${form}-`;
    const prepare = async key => {
      const art = ENEMIES[key].art;
      const name = await need('enemy/' + art).catch(err => {
        if (this.closed) throw err;
        return need('duel/' + art);
      });
      this.foes.set(key, name);
    };
    await Promise.all([
      ...[...new Set(enemies)].map(prepare),
      ...['idle','wind','dash','slash','guard','evade','ult','win'].map(async pose => {
        try { this.poses.set(pose, await need(prefix + pose)); }
        catch (e) { if (pose === 'idle') throw e; }
      }),
      need('bg/' + bg), need('fx/atlas'),
      need('hero/strike').catch(() => { this.noCut = true; }),
      ...(form >= 3 ? ['fx/circle_i','fx/circle_o'].map(need) : []),
      ...(form === 4 ? [need('duel/blade')] : []),
    ]);
    this.ready = !this.closed;
  }
  leave() {
    this.closed = true;
    for (const key of ['bg/' + this.bg, 'enemy/', 'duel/', 'hero/strike']) this.gl.free(key);
  }
  setEnemy(k) {
    this.ek = k; this.ed = ENEMIES[k];
    this.e = { x: 0, y: 0, s: 1, flash: 0, a: 1, dis: 0, rage: 0, charge: 0, fc: [1, 1, 1] };
  }
  async appear() {
    const e = this.e;
    const [x, y] = this.ec();
    this.ps.burst(15, (i,r) => ({ x:x+r(-90,90), y:y+70, vy:r(-70,-12),
      life:r(0.5,1), s0:r(40,90), s1:120, cell:CELL.smoke, c:rgb(ELEMENTS[this.ed.elem].color), a:0.23 }));
    if (this.ed.boss) { this.shake(9); this.flash(0.24, [1, 0.5, 0.2]); }
    // 不透明度は常に1のまま、接近と着地で出現を表す。
    await this.tween(this.ed.boss ? 0.85 : 0.42, k => {
      e.s = 0.85 + 0.15*k; e.y = -10*(1-k); e.dark = 0.35*(1-k);
    });
  }
  get reduced() { return this.st.light || this.st.calm; }
  get span() { return this.floor - this.ceiling; }
  get floor() { return this.H - (this.bottom ?? 154); }
  get ceiling() { return this.top ?? 138; }
  ec() {
    const x = this.ed.boss ? 0.535 : this.ed.elite ? 0.575 : 0.604;
    return [this.W*x + this.e.x, this.ceiling + this.span*0.244 + this.e.y];
  }
  get height() { return Math.min(this.W*0.755, this.span*0.495); }
  hc() { return [this.W*0.345 + this.h.x, this.floor - this.height*0.5 + this.h.y]; }
  land() {
    const [x] = this.hc();
    this.ps.add({x, y:this.floor-7, life:0.32, s0:18, s1:this.W*0.75, cell:CELL.ring, c:[0.38,0.74,1], a:0.62, sqz:0.16});
    this.ps.burst(9,(i,r)=>({x:x+r(-60,60), y:this.floor-7, vx:r(-85,85), vy:r(-130,-15), g:360, life:0.38, s0:6, s1:0, cell:CELL.shard}));
  }
  async evade() {
    const h = this.h;
    h.pose = 'evade';
    await this.tween(0.36,k=>{
      h.x = -this.W*0.06*Math.sin(k*Math.PI);
      h.y = -26*Math.sin(k*Math.PI);
      this.trail();
    },ease.io);
    h.pose = 'idle'; this.land();
  }
  async victory() {
    this.h.pose = 'win';
    this.land();
    await this.wait(0.64);
  }
  trail() {
    if (this.reduced || this.ghost.length >= 5) return;
    const [x,y] = this.hc();
    this.ghost.push({x,y,pose:this.h.pose,s:this.h.s,t:0});
  }

  update(dt) {
    const { W, H } = this; const lt = this.st.light ? 0.3 : 1; this.ps.scale = this.st.light ? 0.45 : 1;
    if (Math.random() < dt * 9 * lt) this.ps.add({ x: R(0, W), y: this.embers ? H * R(0.5, 0.9) : R(-10, H * 0.5), vx: R(-14, 14), vy: this.embers ? R(-60, -20) : R(14, 34), life: R(3, 6), s0: R(3, 8), s1: 2, c: this.embers ? [1, 0.55, 0.2] : [0.72, 0.68, 0.9], a: 0.6, wob: 1.5, inn: 0.3 });
    if (this.e.charge > 0.1 && Math.random() < dt * 60 * lt) { const [x, y] = this.ec(); const a = R(0, 6.28), d = R(120, 220); this.ps.add({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d * 1.7, vy: -Math.sin(a) * d * 1.7, life: 0.55, s0: R(5, 12), s1: 2, c: [1, 0.42, 0.25], inn: 0.4 }); }
    this.ps.update(dt); for (const s of this.sl) s.t += dt; this.sl = this.sl.filter((s) => s.t < s.life);
    for (const u of [this.h, this.e]) u.flash *= Math.exp(-dt * 12); for (const q of this.ghost) q.t += dt; this.ghost = this.ghost.filter((q) => q.t < 0.3);
  }
  draw(g) {
    if (!this.ready) return;
    const { W, H, e, h } = this;
    const t = this.st.calm ? 0 : this.t;
    const el = rgb(ELEMENTS[this.ed.elem].color);
    const zoom = this.reduced ? 0 : this.zoom;
    const bg = g.load('bg/' + this.bg);
    const z = Math.max(W/bg.w, H/bg.h)*(1.06+zoom*0.09);
    g.quad(bg,W/2+this.ox+Math.sin(t*0.2)*4,H/2+this.oy,bg.w*z,bg.h*z,
      { c:[0.78-this.dimv*0.55,0.80-this.dimv*0.55,0.88-this.dimv*0.60] });
    const [targetX,ey] = this.ec();
    const nm = this.foes.get(this.ek);
    const T = g.load(nm);
    const big = this.ed.boss, elite = this.ed.elite;
    const scale = Math.min(W*(big ? 0.88 : elite ? 0.78 : 0.72)/T.w,
      this.span*(big ? 0.49 : elite ? 0.445 : 0.39)/T.h)*e.s*(1+zoom*0.075);
    const ew = T.w*scale, eh = T.h*scale;
    const ex = clamp(targetX,ew/2+2,W-ew/2-2);
    const flies = ['crystal','moth','priest'].includes(this.ek);
    const bob = Math.sin(t*1.9)*(flies ? 6 : 0.8);
    const shadow = (x,y,w,a) => {
      for (const [s,k] of [[1.35,0.55],[0.9,0.86]]) {
        g.fx(CELL.glow,x+this.ox,y+this.oy,w*s,w*0.165*s,{a:a*k,c:[0.008,0.012,0.026],add:0});
      }
    };
    shadow(ex,ey+eh*0.46+(flies?18:0),ew,e.a*(1-e.dis));
    g.fx(CELL.glow, ex,ey,ew*1.45,eh*1.36,{a:(0.27+e.charge*0.35)*e.a, c:el, add:1});
    const eo = {
      mode:4, t:t+3, sway:this.ek === 'moth'?0.023:0.007, breath:0.005,
      em:0.13+0.1*Math.sin(t*2.4)+e.rage*0.34+e.charge*0.35, emc:el,
      a:e.a, flash:e.flash, fc:e.fc, dis:e.dis, dark:e.dark ?? 0,
    };
    g.puppet(nm,ex-ew/2+this.ox,ey-eh/2+bob+this.oy,ew,eh,eo);
    for (const s of this.sl) if (s.back) this.#slash(g,s);
    const [hx,hy] = this.hc();
    const base = this.height;
    const foot = hy + base*0.5*h.s;
    shadow(hx,foot-5,base*0.82,h.a);
    const aura = this.form === 4 ? [0.22,0.55,1] : [0.38,0.82,1];
    if (this.form >= 3 && h.a && h.pose !== 'dash') {
      const radius = Math.min(base*(this.form === 4 ? 0.48 : 0.355),hx-5);
      const y = hy-base*0.07;
      magic(g,hx,y,radius,t,this.reduced?0.23:0.48,aura,1);
      if (this.form === 4) {
        const sword = g.load('duel/blade');
        for (const dir of [-1,1]) for (const j of [0,1]) {
          const angle = dir*(0.39+j*0.34);
          const hh = base*(0.40-j*0.06);
          g.quad(sword,hx+Math.sin(angle)*radius*0.94,y-Math.cos(angle)*radius*0.87+4*Math.sin(t*1.7+j),
            hh*sword.w/sword.h,hh,{rot:angle,a:0.95});
        }
      }
    }
    const drawH = (x,y,s,pose,o) => {
      const name = this.poses.get(pose) ?? this.poses.get('idle');
      const texture = g.load(name);
      const ratio = {idle:1,guard:0.86,wind:1.02,slash:0.78,dash:0.86,ult:1.19,win:1,evade:0.56}[pose];
      const height = Math.min(base*ratio,W*0.83*texture.h/texture.w)*s;
      const width = height*texture.w/texture.h;
      const left = clamp(x-width*0.5,3,W-width-3);
      g.puppet(name,left+this.ox,y+base*0.5*s-height+this.oy,width,height,{
        mode:3, t, sway:0.023, breath:0.004, em:0.22+0.13*Math.sin(t*3), emc:aura,...o,
      });
    };
    for (const q of this.ghost) drawH(q.x,q.y,q.s,q.pose,{a:(1-q.t/0.3)*0.36,flash:0.75,fc:aura});
    drawH(hx,hy,h.s,h.pose,{a:h.a,flash:h.flash,fc:h.fc});
    for (const s of this.sl) if (!s.back) this.#slash(g,s);
    this.ps.draw(g);
    if (this.cut>0 && !this.noCut) this.#cutin(g);
  }

  #slash(g, s) { if (s.t < 0) return; const k = s.t / s.life; const o = k < 0.35 ? ease.out(k / 0.35) : 1; const a = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65; const w = s.w * (0.6 + 0.4 * o); g.fx(CELL.slash, s.x, s.y, w, w * s.thin, { rot: s.rot + (o - 1) * 0.9, a, c: s.c, add: 1 }); g.fx(CELL.streak, s.x, s.y, w * 1.35 * o, w * 0.55, { rot: s.rot + 1.57, a: a * 0.9, c: [1, 1, 1], add: 1 }); }
  #cutin(g) {
    const { W, H, t } = this; const k = this.cut; const y = H * 0.40; const hh = W * 0.52 * Math.min(1, k * 1.2); g.rect(0, y - hh / 2, W, hh, [0.01, 0.015, 0.05], 0.92 * Math.min(1, k * 2)); const T = g.load('hero/strike'); if (T.ok) { const iw = W * 1.16, ih = iw * (T.h / T.w); const v = clamp(hh / ih, 0, 1); g.quad(T, W / 2 + (1 - ease.out(Math.min(1, k * 1.3))) * W * 0.5 - (k > 1 ? (k - 1) * 40 : 0), y, iw, ih * v, { uv: [0, 0.5 - v / 2, 1, 0.5 + v / 2], a: Math.min(1, k * 2) }); }
    for (let i = 0; i < 14; i++) { const yy = y - hh / 2 + ((i * 47.3) % 1) * hh + (i / 14) * hh; const sp = ((t * (2.4 + (i % 5) * 0.5) + i * 0.37) % 1.4) - 0.2; g.fx(CELL.streak, sp * W, yy, W * 0.9, 26, { a: 0.35 * Math.min(1, k * 2), c: [0.55, 0.82, 1], add: 1 }); }
    for (const s of [-1, 1]) g.rect(0, y + (s * hh) / 2 - 1, W, 2, [0.62, 0.86, 1], Math.min(1, k * 2), 1);
  }
  addSlash(o) { this.sl.push({ t: 0, life: 0.34, thin: 0.95, c: [0.45, 0.76, 1], w: this.W * 0.9, rot: 0, ...o }); }
  sparks(x, y, n, c, v = 420) { this.ps.burst(n, (i, r) => { const a = r(0, 6.28), s = r(v * 0.25, v); return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 3.4, g: 260, life: r(0.25, 0.8), s0: r(14, 40), s1: 6, cell: CELL.streak, align: true, str: 2, c: i % 3 ? c : [1, 1, 1] }; }); this.ps.add({ x, y, life: 0.28, s0: 40, s1: 230, cell: CELL.ring, c, a: 0.7, inn: 0.05 }); this.ps.add({ x, y, life: 0.2, s0: 190, s1: 60, cell: CELL.glow, c: [1, 1, 1], a: 0.8, inn: 0.05 }); }
  async heroHit(ev, big) {
    const h = this.h, e = this.e;
    const c = rgb(ELEMENTS[ev.elem].color).map(v => v*0.8+0.12);
    const tx = this.W*0.105, ty = -this.span*0.265;
    h.pose = 'wind';
    await this.wait(ev.i === 0 ? 0.105 : 0.07);
    if (ev.i === 0) {
      h.pose = 'dash';
      await this.tween(0.16,k=>{
        h.x = tx*k; h.y = ty*k-16*Math.sin(k*Math.PI); h.s = 1-0.16*k;
        this.trail();
      },ease.in);
    }
    h.pose = 'slash';
    if (ev.crit && !this.reduced) {
      this.zoom = 1;
      this.freeze = 0.065;
    }
    const [ex, ey] = this.ec(); const rot = [-0.6, 0.7, -2.2, 2.5][(ev.i + (Math.random() * 4 | 0)) % 4] + R(-0.2, 0.2); this.addSlash({ x: ex + R(-16, 16), y: ey + R(-24, 24), rot, c, w: this.W * (big ? 1.25 : ev.crit ? 1.05 : 0.86) * Math.min(1.3, this.ed.size) });
    if ((big || ev.crit || ev.skill === 'counter') && !this.st.light && !this.st.calm) {
      this.addSlash({ x: ex, y: ey, rot: rot + 1.45, c: [0.9, 0.83, 1], w: this.W, life: 0.28 });
      this.ps.add({ x: ex, y: ey, life: 0.38, s0: 30, s1: this.W * 1.55, cell: CELL.ring, c, a: 0.85, inn: 0.06 });
      this.tween(0.35, k => { this.zoom = 1-k; });
    }
    this.sparks(ex, ey, ev.crit ? 24 : 13, c, ev.crit ? 620 : 420); e.flash = ev.crit ? 0.58 : 0.39; this.shake(ev.crit ? 9 : 4); if (ev.crit) this.flash(0.16, [0.8, 0.92, 1]);
    this.onNumber(ex + R(-46, 46), ey - 30 + R(-26, 20), ev); this.tween(0.09, (k) => { e.x = R(-5, 5) * (1 - k); e.y = -10 * k; e.s = 1 - 0.03 * k; }).then(() => this.tween(0.16, (k) => { e.y = -10 * (1 - k); e.s = 0.97 + 0.03 * k; e.x = 0; }));
    await this.wait(ev.n > 1 ? 0.115 : 0.185);
    if (ev.i === ev.n - 1 || !ev.hp) {
      h.pose = 'guard';
      await this.tween(0.17,k=>{
        h.x = tx*(1-k); h.y = ty*(1-k)-18*Math.sin(Math.PI*k); h.s = 0.84+0.16*k;
      },ease.io);
      h.pose = 'idle';
      this.land();
    }
  }
  async ult(ev) {
    const h = this.h, e = this.e; h.pose = 'ult'; const [ex, ey] = this.ec(); this.tween(0.2, (k) => { this.dimv = k; }); await this.tween(0.22, (k) => { this.cut = k; }); await this.tween(0.52, (k) => { this.cut = 1 + k; }, ease.lin); await this.tween(0.12, (k) => { this.cut = 2 * (1 - k) * 0.4; }); this.cut = 0;
    h.pose = 'dash';
    await this.tween(0.12, (k) => { h.x = this.W * 0.13 * k; h.y = -this.H * 0.2 * k; h.s = 1 - 0.25 * k; this.trail(); }, ease.in); h.a = 0;
    for (let i = 0; i < 6; i++) { this.addSlash({ x: ex + R(-50, 50), y: ey + R(-60, 60), rot: R(0, 6.28), c: i % 2 ? [0.45, 0.76, 1] : [0.72, 0.6, 1], w: this.W * R(0.8, 1.3), life: 0.3 }); e.flash = 0.5; this.shake(6); await this.wait(0.07); }
    await this.wait(0.14); this.flash(0.9, [0.9, 0.96, 1]); this.shake(24); this.addSlash({ x: ex, y: ey, rot: -0.9, c: [0.7, 0.9, 1], w: this.W * 2, life: 0.6 }); this.sparks(ex, ey, 60, [0.55, 0.84, 1], 900); for (let i = 0; i < 3; i++) this.ps.add({ x: ex, y: ey, life: 0.7, t: -i * 0.08, s0: 40, s1: this.W * 2.6, cell: CELL.ring, c: [0.6, 0.86, 1], a: 0.9, inn: 0.05 });
    e.flash = 1; this.onNumber(ex, ey - 40, { ...ev, ult: true }); this.tween(0.4, (k) => { e.x = Math.sin(k * 30) * 12 * (1 - k); }); h.a = 1; h.x = 0; h.y = 0; h.s = 1; h.pose = 'slash'; this.land(); this.tween(0.5, (k) => { this.dimv = 1 - k; }); await this.wait(0.5); h.pose = 'idle';
  }
  async enemyHit(ev) {
    const h = this.h, e = this.e; const c = rgb(ELEMENTS[this.ed.elem].color); const heavy = ev.skill === 'heavy';
    if (ev.i === 0) { if (heavy) await this.tween(0.22, (k) => { e.s = 1 + 0.1 * k; e.y = -24 * k; }); await this.tween(0.12, (k) => { e.y = (heavy ? -24 : 0) + 74 * k; e.s = 1 + (this.ed.boss ? 0.08 : 0.16) * k; }, ease.in); }
    const [hx, hy] = this.hc();
    h.pose = 'guard';
    if (this.ek === 'armor' || this.ek === 'crystal') {
      for (let i=-2; i<=2; i++) this.addSlash({x:hx+i*26,y:hy-42,rot:i*0.13,w:240,c,thin:0.32});
    } else if (this.ek === 'priest') {
      this.ps.add({x:hx,y:hy,life:0.52,s0:360,s1:24,cell:CELL.ring,c,a:0.95});
    } else if (this.ek === 'boss') {
      this.ps.burst(20,(i,r)=>({x:hx+r(-80,80),y:hy+70,vy:r(-340,-80),life:0.6,s0:55,s1:0,cell:CELL.flame,c}));
    }
    if (ev.skill === 'cast') { this.ps.burst(26, (i, r) => ({ x: hx + r(-70, 70), y: hy + r(-110, 60), vx: r(-60, 60), vy: r(-160, -20), life: r(0.4, 1), s0: r(20, 50), s1: 0, cell: CELL.flame, c, a: 0.8 })); } else for (let i = 0; i < (ev.skill === 'claw' || ev.skill === 'bite' ? 3 : 1); i++) this.addSlash({ x: hx + (i - 1) * 26, y: hy - 30 + i * 6, rot: 0.5 + ev.i * 1.7, c: heavy ? [1, 0.45, 0.25] : c, w: this.W * (heavy ? 1.3 : 0.62), thin: heavy ? 1 : 0.7 });
    this.sparks(hx, hy - 20, heavy ? 30 : 10, heavy ? [1, 0.5, 0.25] : c, heavy ? 700 : 360); h.flash = 0.75; h.fc = [1, 0.4, 0.4]; this.shake(heavy ? 18 : 6); if (heavy) this.flash(0.4, [1, 0.45, 0.25]); this.onNumber(hx + R(-30, 40), hy - 90, ev); this.tween(0.08, (k) => { h.y = 16 * k; h.x = -8 * k; }).then(() => this.tween(0.18, (k) => { h.y = 16 * (1 - k); h.x = -8 * (1 - k); }));
    if (ev.i === ev.n - 1) this.tween(0.24, (k) => { e.y = 74 * (1 - k); e.s = 1 + (this.ed.boss ? 0.08 : 0.16) * (1-k); }, ease.io); await this.wait(ev.n > 1 ? 0.14 : 0.24); h.pose = 'idle';
  }
  async die() { const e = this.e; e.dead = true; e.charge = 0; { const h = this.h, x0 = h.x, y0 = h.y, s0 = h.s; if (x0 || y0) this.tween(0.25, (k) => { h.x = x0 * (1 - k); h.y = y0 * (1 - k); h.s = s0 + (1 - s0) * k; }, ease.io); } const [x, y] = this.ec(); const c = rgb(ELEMENTS[this.ed.elem].color); if (this.ed.boss) { for (let i = 0; i < 6; i++) { this.sparks(x + R(-110, 110), y + R(-150, 130), 18, [1, 0.6, 0.3], 600); this.shake(10); e.flash = 0.7; await this.wait(0.18); } this.flash(1); this.shake(26); } this.ps.burst(60, (i, r) => ({ x: x + r(-110, 110), y: y + r(-130, 130), vx: r(-60, 60), vy: r(-170, -20), life: r(0.7, 2), s0: r(5, 18), s1: 0, c: i % 3 ? c : [1, 0.9, 0.7], cell: i % 5 ? CELL.glow : CELL.star })); await this.tween(this.ed.boss ? 1.7 : 0.75, (k) => { e.dis = 0.02 + k * 1.02; }, ease.lin); e.a = 0; }
  async lose() { const h = this.h; h.pose = 'guard'; await this.tween(0.9, (k) => { h.y = 60 * k; h.a = 1 - 0.55 * k; this.dimv = 0.7 * k; }); }
  heal() { const [x, y] = this.hc(); this.ps.burst(34, (i, r) => ({ x: x + r(-70, 70), y: y + r(-40, 110), vy: r(-190, -60), life: r(0.6, 1.4), s0: r(6, 16), s1: 0, c: i % 2 ? [0.5, 1, 0.8] : [0.6, 0.86, 1], cell: i % 3 ? CELL.glow : CELL.star })); this.h.flash = 0.4; this.h.fc = [0.6, 1, 0.86]; return this.wait(0.35); }
  charge(v) { return this.tween(0.3, (k) => { this.e.charge = v ? k : 1 - k; }); }
  async phase() { this.shake(16); this.flash(0.6, [1, 0.4, 0.15]); const [x, y] = this.ec(); for (let i = 0; i < 3; i++) this.ps.add({ x, y, life: 0.8, t: -i * 0.12, s0: 60, s1: this.W * 2.4, cell: CELL.ring, c: [1, 0.5, 0.25], a: 0.8, inn: 0.05 }); this.tween(0.6, (k) => { this.e.rage = k; }); await this.wait(0.8); }
}
