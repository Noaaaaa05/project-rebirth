import { CELL } from './gl.js';
const R = (a, b) => a + Math.random() * (b - a);
/** 使い回し式の粒子。色・大きさは寿命に沿って変化する。 */
export class Particles {
  constructor(max = 420) { this.max = max; this.p = []; this.scale = 1; }
  add(o) { if (this.p.length < this.max) this.p.push({ vx: 0, vy: 0, g: 0, drag: 0, life: 1, t: 0, s0: 8, s1: 0, rot: 0, vr: 0, c: [1, 1, 1], a: 1, cell: CELL.glow, add: 1, inn: 0.15, str: 1, ...o }); }
  burst(n, f) { for (let i = 0; i < Math.ceil(n * this.scale); i++) this.add(f(i, R)); }
  update(dt) {
    let j = 0;
    for (const q of this.p) {
      q.t += dt; if (q.t >= q.life) continue;
      const d = Math.exp(-q.drag * dt); q.vx *= d; q.vy = q.vy * d + q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
      if (q.wob) q.x += Math.sin(q.t * q.wob + q.y * 0.02) * dt * 10;
      this.p[j++] = q;
    }
    this.p.length = j;
  }
  draw(gl, ox = 0, oy = 0) {
    for (const q of this.p) {
      if (q.t < 0) continue;
      const k = q.t / q.life; const f = k < q.inn ? k / q.inn : 1 - (k - q.inn) / (1 - q.inn); const s = q.s0 + (q.s1 - q.s0) * k;
      gl.fx(q.cell, q.x + ox, q.y + oy, s * q.str, s, { a: q.a * f, c: q.c, add: q.add, sqz: q.sqz, rot: q.align ? Math.atan2(q.vy, q.vx) : q.rot });
    }
  }
}
export { R };
