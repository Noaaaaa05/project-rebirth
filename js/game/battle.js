// 自動戦闘の計算。描画とは切り離した純粋な処理で、step() ごとに出来事の列を返す。
import { rng } from '../core/util.js';
import { ELEMENTS, ENEMIES } from '../data/world.js';

export const enemyStats = (key, lv) => {
  const e = ENEMIES[key];
  return {
    key, name: e.name, elem: e.elem, special: e.special, skill: e.skill, lv,
    hp: Math.round((62 + 26 * lv + 0.55 * lv * lv) * e.hp), atk: (10 + 3.1 * lv + 0.03 * lv * lv) * e.atk, def: (5 + 1.7 * lv) * e.def, agi: (9 + 0.8 * lv) * e.agi,
    crit: 5, critd: 150, guard: 0,
  };
};
export const affinity = (a, d) => (ELEMENTS[a]?.beats === d ? 1.35 : ELEMENTS[d]?.beats === a && ELEMENTS[a]?.beats !== d ? 0.8 : 1);

const SKILLS = [
  { id: 'heal', name: '灯の守り', lv: 12, cd: 7 }, { id: 'multi', name: '残影連斬', lv: 8, cd: 5 }, { id: 'flash', name: '蒼閃', lv: 3, cd: 3 },
];
export const heroSkills = (lv) => [...SKILLS].reverse().filter((s) => s.lv <= lv);
export const ULT = '黎明一閃';

export class Battle {
  constructor(hero, waves, seed, { auto = true } = {}) {
    this.r = rng(seed); this.auto = auto; this.waves = waves; this.w = 0; this.turn = 0; this.over = null; this.wantUlt = false;
    this.h = { ...hero, maxHp: hero.hp, st: {}, gauge: hero.startGauge ?? 0, cd: {}, t: 0, hero: true };
    this.stats = { dealt: 0, taken: 0, crits: 0, breaks: 0, ults: 0 };
    this.#spawn();
  }
  #spawn() { this.e = { ...this.waves[this.w], maxHp: this.waves[this.w].hp, st: {}, t: 0, n: 0, charge: false, phase: 1 }; this.h.t = 0; this.e.t = 40; }
  get ultReady() { return this.h.gauge >= 100; }
  /** 次の行動1回ぶんを進める。 */
  step() {
    if (this.over) return [];
    const ev = []; const a = this.h.t <= this.e.t ? this.h : this.e; const b = a === this.h ? this.e : this.h;
    this.turn++; a.t += 1000 / (10 + a.agi ** 0.62);
    if (a.st.burn) {
      const d = Math.max(1, Math.round(a.maxHp * (a.hero ? 0.035 : 0.03))); a.hp = Math.max(0, a.hp - d); a.st.burn--; ev.push({ type: 'dot', who: a.hero ? 'h' : 'e', dmg: d, hp: a.hp });
      if (this.#dead(a, ev)) return ev;
    }
    if (a.st.freeze) { a.st.freeze--; ev.push({ type: 'frozen', who: a.hero ? 'h' : 'e' }); return this.#tick(a, ev); }
    a.hero ? this.#hero(a, b, ev) : this.#enemy(a, b, ev);
    if (!this.#dead(b, ev) && !this.#dead(a, ev)) this.#tick(a, ev);
    if (this.turn > 400 && !this.over) { this.over = 'lose'; ev.push({ type: 'lose' }); } // 決着がつかないときの保険
    return ev;
  }
  #tick(a, ev) { for (const k of ['shock', 'guard']) if (a.st[k]) a.st[k]--; return ev; }
  #hit(a, b, mult, ev, o = {}) {
    const crit = this.r() * 100 < a.crit; const el = affinity(o.elem ?? a.elem, b.elem);
    const def = b.def * (o.pierce ?? 1);
    let d = a.atk * mult * (a.atk / (a.atk + def * 1.15)) * el * (crit ? a.critd / 100 : 1) * this.r.range(0.94, 1.06);
    d *= (1 - (b.guard ?? 0)) * (b.st.shock ? 1.25 : 1) * (b.st.guard ? 0.7 : 1);
    d = Math.max(1, Math.round(d)); b.hp = Math.max(0, b.hp - d);
    if (a.hero) { this.stats.dealt += d; if (crit) this.stats.crits++; } else this.stats.taken += d;
    ev.push({ type: 'hit', by: a.hero ? 'h' : 'e', skill: o.skill, name: o.name, dmg: d, crit, el, hp: b.hp, i: o.i ?? 0, n: o.n ?? 1, elem: o.elem ?? a.elem });
    const g = this.h; g.gauge = Math.min(100, g.gauge + (a.hero ? 13 / (o.n ?? 1) : 9) * (g.gaugeRate ?? 1));
    return d;
  }
  #afflict(b, k, n, p, ev) { if (this.r() < p && !b.st[k]) { b.st[k] = n; ev.push({ type: 'status', who: b.hero ? 'h' : 'e', k }); } }
  #hero(a, b, ev) {
    for (const k in a.cd) if (a.cd[k] > 0) a.cd[k]--;
    if (this.ultReady && (this.auto || this.wantUlt)) {
      this.wantUlt = false; a.gauge = 0; this.stats.ults++;
      const br = b.charge; ev.push({ type: 'ult', name: ULT, brk: br });
      if (br) { b.charge = false; this.stats.breaks++; b.st.shock = 2; ev.push({ type: 'break' }); }
      this.#hit(a, b, br ? 5.4 : 4.0, ev, { skill: 'ult', name: ULT, pierce: 0.5 });
      a.gauge = 0; return;
    }
    const has = (id) => SKILLS.find((s) => s.id === id).lv <= a.lv && !(a.cd[id] > 0);
    const use = (id) => { a.cd[id] = SKILLS.find((s) => s.id === id).cd; };
    if (has('heal') && a.hp < a.maxHp * 0.5) {
      use('heal'); const v = Math.round(a.maxHp * (0.18 + Math.min(0.14, a.spi * 0.0006))); a.hp = Math.min(a.maxHp, a.hp + v); a.st.guard = 2;
      ev.push({ type: 'heal', v, hp: a.hp, name: '灯の守り' }); return;
    }
    if (has('multi')) { use('multi'); for (let i = 0; i < 3 && b.hp > 0; i++) this.#hit(a, b, 0.75, ev, { skill: 'multi', name: '残影連斬', i, n: 3 }); this.#element(a, b, ev, 0.45); return; }
    if (has('flash')) { use('flash'); this.#hit(a, b, 1.75, ev, { skill: 'flash', name: '蒼閃' }); this.#element(a, b, ev, 0.35); return; }
    this.#hit(a, b, 1, ev, { skill: 'slash' });
    if (a.follow && b.hp > 0) this.#hit(a, b, 0.6, ev, { skill: 'follow', name: '残月・追撃' });
    this.#element(a, b, ev, 0.12);
  }
  #element(a, b, ev, p) { if (b.hp <= 0) return; const k = { fire: 'burn', ice: 'freeze', thunder: 'shock' }[a.elem]; if (k) this.#afflict(b, k, k === 'freeze' ? 1 : 3, p, ev); }
  #enemy(a, b, ev) {
    a.n++;
    if (a.special === 'king' && a.phase === 1 && a.hp < a.maxHp * 0.5) { a.phase = 2; a.atk *= 1.22; a.agi *= 1.15; ev.push({ type: 'phase' }); }
    if (a.charge) { a.charge = false; this.#hit(a, b, a.special === 'king' ? 2.5 : 2.2, ev, { skill: 'heavy', name: a.skill }); if (a.special === 'king' && b.hp > 0) this.#afflict(b, 'burn', 2, 0.6, ev); return; }
    const sp = a.n % 3 === 0;
    if (sp && (a.special === 'charge' || a.special === 'king')) { a.charge = true; ev.push({ type: 'charge', name: a.skill }); return; }
    if (sp && a.special === 'double') { for (let i = 0; i < 2 && b.hp > 0; i++) this.#hit(a, b, 0.7, ev, { skill: 'bite', name: a.skill, i, n: 2 }); return; }
    if (sp && a.special === 'freeze') { this.#hit(a, b, 0.9, ev, { skill: 'cast', name: a.skill }); if (b.hp > 0) this.#afflict(b, 'freeze', 1, 0.4, ev); return; }
    if (sp && a.special === 'burn') { this.#hit(a, b, 0.7, ev, { skill: 'cast', name: a.skill }); if (b.hp > 0) this.#afflict(b, 'burn', 3, 0.75, ev); return; }
    if (sp && a.special === 'curse') {
      const v = Math.round(a.maxHp * 0.06); a.hp = Math.min(a.maxHp, a.hp + v); this.#hit(a, b, 1.35, ev, { skill: 'cast', name: a.skill }); ev.push({ type: 'eheal', v, hp: a.hp }); return;
    }
    if (b.evade && this.r() < 0.2) ev.push({ type: 'evade' });
    else this.#hit(a, b, 1, ev, { skill: 'claw' });
    if (b.counter && b.hp > 0) this.#hit(b, a, 0.7, ev, { skill: 'counter', name: '返し刃' });
  }
  #dead(u, ev) {
    if (u.hp > 0) return false;
    if (u.hero) { this.over = 'lose'; ev.push({ type: 'lose' }); return true; }
    ev.push({ type: 'die' });
    if (this.w + 1 < this.waves.length) { this.w++; this.h.hp = Math.min(this.h.maxHp, Math.round(this.h.hp + this.h.maxHp * 0.12)); this.#spawn(); ev.push({ type: 'wave', w: this.w, hp: this.h.hp }); } else { this.over = 'win'; ev.push({ type: 'win' }); }
    return true;
  }
  /** 最後まで一気に計算する(演出スキップ・検証用)。 */
  finish() { this.auto = true; while (!this.over) this.step(); return this.over; }
}
