// 効果音とBGM。音声ファイルは使わず、その場で合成する(オリジナル・容量ゼロ)。
import { S } from '../core/store.js';
let ac = null, master, fxBus, bgBus, rev, noise; const last = {};
const vol = (k) => S.settings?.[k] ?? 0.5;
function boot() {
  if (ac) return true; const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return false;
  try { ac = new C({ latencyHint: 'interactive' }); } catch { return false; }
  master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.connect(ac.destination);
  fxBus = ac.createGain(); bgBus = ac.createGain(); fxBus.connect(master); bgBus.connect(master); rev = ac.createConvolver();
  const n = ac.sampleRate * 2.2, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  rev.buffer = b; const rg = ac.createGain(); rg.gain.value = 0.35; rev.connect(rg); rg.connect(master);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolume(); return true;
}
export function applyVolume() { if (!ac) return; fxBus.gain.setTargetAtTime(vol('sfx') ** 1.5, ac.currentTime, 0.05); bgBus.gain.setTargetAtTime(vol('bgm') ** 1.5 * 0.7, ac.currentTime, 0.2); if (vol('bgm') > 0) startBgm(); else stopBgm(); }
export function unlock() { if (!boot()) return; if (ac.state !== 'running') ac.resume().catch(() => {}); }
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend().catch(() => {}) : ac.resume().catch(() => {}); });

function tone(f, t, d, { type = 'sine', v = 0.2, to = null, a = 0.004, wet = 0.4, det = 0, bus = fxBus, lp = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); o.detune.value = det;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); let n = o; if (lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; o.connect(f2); n = f2; }
  n.connect(g); g.connect(bus); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); } o.start(t); o.stop(t + d + 0.05);
}
function hiss(t, d, { f = 3000, to = null, q = 1, v = 0.2, type = 'bandpass', a = 0.004, wet = 0.2 } = {}) {
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(fxBus); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); } s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
}
const arp = (t, fs, gap, o) => fs.forEach((f, i) => tone(f, t + i * gap, o.d ?? 0.6, o));
const FX = {
  tap: (t) => { tone(1320, t, 0.07, { v: 0.07, to: 1760, wet: 0.2 }); hiss(t, 0.03, { f: 6000, v: 0.04 }); }, tick: (t) => tone(2300, t, 0.025, { v: 0.045, wet: 0, type: 'triangle' }), back: (t) => tone(880, t, 0.09, { v: 0.07, to: 520, wet: 0.2 }), open: (t) => { hiss(t, 0.18, { f: 900, to: 4200, v: 0.05, a: 0.05 }); tone(660, t, 0.18, { v: 0.04, to: 990 }); },
  record: (t) => { arp(t, [784, 1175, 1568], 0.06, { v: 0.12, d: 0.7, type: 'triangle' }); tone(3136, t + 0.16, 0.6, { v: 0.03 }); }, star: (t) => arp(t, [1047, 1319, 1568, 2093, 2637], 0.09, { v: 0.08, d: 1.4 }), coin: (t) => { tone(1976, t, 0.12, { v: 0.07, type: 'square', lp: 5000 }); tone(2637, t + 0.05, 0.3, { v: 0.06, type: 'square', lp: 5000 }); },
  slash: (t) => { hiss(t, 0.16, { f: 6500, to: 1300, q: 0.8, v: 0.34 }); tone(420, t, 0.09, { type: 'sawtooth', to: 120, v: 0.09, lp: 2400, wet: 0.1 }); }, hit: (t) => { hiss(t, 0.12, { f: 900, to: 200, q: 0.6, v: 0.36, type: 'lowpass' }); tone(150, t, 0.16, { to: 50, v: 0.3, wet: 0.1 }); }, crit: (t) => { FX.slash(t); hiss(t + 0.02, 0.35, { f: 8000, to: 2500, q: 2, v: 0.2 }); tone(1760, t, 0.4, { v: 0.07, to: 880, type: 'triangle' }); tone(110, t, 0.3, { to: 38, v: 0.38 }); },
  heavy: (t) => { tone(90, t, 0.7, { to: 28, v: 0.55, type: 'triangle' }); hiss(t, 0.5, { f: 1400, to: 120, v: 0.5, type: 'lowpass', q: 0.4 }); }, charge: (t) => { tone(110, t, 0.9, { to: 440, v: 0.12, type: 'sawtooth', lp: 1500, a: 0.4 }); tone(113, t, 0.9, { to: 446, v: 0.12, type: 'sawtooth', lp: 1500, a: 0.4 }); }, cast: (t) => { arp(t, [392, 466, 554], 0.05, { v: 0.09, d: 0.5, type: 'triangle' }); hiss(t, 0.4, { f: 600, to: 3000, v: 0.12 }); },
  cutin: (t) => { hiss(t, 0.7, { f: 400, to: 7000, v: 0.24, a: 0.45 }); tone(220, t, 0.75, { to: 1760, v: 0.12, type: 'sawtooth', lp: 3500, a: 0.5 }); }, ult: (t) => { tone(65, t, 1.4, { to: 26, v: 0.6 }); hiss(t, 1.1, { f: 5000, to: 200, v: 0.5, q: 0.3 }); arp(t, [523, 784, 1047, 1568], 0.03, { v: 0.12, d: 1.6 }); }, die: (t) => { hiss(t, 0.9, { f: 3500, to: 300, v: 0.18, a: 0.08 }); tone(330, t, 0.8, { to: 82, v: 0.1, type: 'triangle' }); }, heal: (t) => arp(t, [659, 880, 1109, 1319], 0.07, { v: 0.09, d: 0.8 }), break: (t) => { hiss(t, 0.5, { f: 9000, to: 1800, q: 3, v: 0.4 }); arp(t, [2093, 1568, 2637], 0.03, { v: 0.1, d: 0.6, type: 'triangle' }); }, freeze: (t) => arp(t, [2637, 3136, 3951], 0.03, { v: 0.05, d: 0.5 }),
  level: (t) => { arp(t, [523, 659, 784, 1047], 0.10, { v: 0.16, d: 1.2, type: 'triangle' }); arp(t + 0.42, [1047, 1319, 1568, 2093], 0.0, { v: 0.09, d: 2.2 }); tone(131, t + 0.4, 1.8, { v: 0.24 }); hiss(t + 0.36, 1.2, { f: 6000, to: 1200, v: 0.1 }); }, evolve: (t) => { tone(82, t, 2.4, { to: 330, v: 0.2, type: 'sawtooth', lp: 1400, a: 1.8 }); hiss(t, 2.4, { f: 300, to: 8000, v: 0.24, a: 2.1 }); }, awaken: (t) => { tone(55, t, 2.4, { v: 0.5, to: 41 }); hiss(t, 1.4, { f: 7000, to: 300, v: 0.24 }); arp(t, [440, 659, 880, 1319, 1760], 0.05, { v: 0.1, d: 2.6 }); },
  win: (t) => { arp(t, [523, 523, 659, 784], 0.13, { v: 0.13, d: 0.5, type: 'triangle' }); arp(t + 0.55, [523, 784, 1047, 1319], 0.0, { v: 0.1, d: 2.2 }); }, lose: (t) => arp(t, [392, 330, 262, 196], 0.2, { v: 0.1, d: 1.4, type: 'triangle' }), chest: (t) => { hiss(t, 0.2, { f: 700, v: 0.25, type: 'lowpass' }); arp(t + 0.18, [784, 988, 1175, 1568, 1976], 0.05, { v: 0.1, d: 1.4 }); }, rare: (t) => { arp(t, [1047, 1319, 1568, 2093, 2637, 3136], 0.06, { v: 0.09, d: 1.8 }); tone(131, t, 1.6, { v: 0.25 }); }, enhance: (t) => { hiss(t, 0.1, { f: 3200, q: 4, v: 0.4 }); tone(1245, t, 0.7, { v: 0.1, type: 'triangle' }); tone(1865, t + 0.02, 0.6, { v: 0.06 }); }, equip: (t) => { hiss(t, 0.14, { f: 4200, to: 8000, q: 3, v: 0.18 }); tone(988, t + 0.05, 0.4, { v: 0.07, type: 'triangle' }); }, error: (t) => tone(220, t, 0.16, { v: 0.1, to: 180, type: 'triangle' }), fire: (t) => { hiss(t, 0.5, { f: 500, to: 1600, v: 0.16, a: 0.12 }); tone(196, t, 0.8, { v: 0.06 }); tone(294, t + 0.1, 0.9, { v: 0.05 }); },
};
export function sfx(name) {
  if (!name || name === 'none' || vol('sfx') <= 0) return; if (!ac || ac.state !== 'running') return; const n = performance.now(); if (n - (last[name] ?? 0) < 35) return; last[name] = n; try { FX[name]?.(ac.currentTime + 0.005); } catch { /* 音が鳴らなくても遊べる */ }
}
// ---------------------------------------------------------------- BGM: 和音と鐘を場面ごとに紡ぐ
const M = {
  home: { bpm: 54, ch: [[45, 52, 57, 60, 64], [41, 48, 57, 60, 65], [43, 50, 55, 59, 62], [40, 47, 55, 59, 64]], bell: 0.55, pulse: 0 }, title: { bpm: 46, ch: [[45, 52, 57, 60, 71], [41, 53, 57, 60, 67]], bell: 0.35, pulse: 0 },
  camp: { bpm: 60, ch: [[48, 55, 60, 64, 67], [45, 52, 60, 64, 69], [41, 48, 57, 60, 65], [43, 50, 59, 62, 67]], bell: 0.7, pulse: 0 }, battle: { bpm: 116, ch: [[45, 52, 57, 60, 64], [45, 52, 57, 60, 65], [43, 50, 55, 59, 62], [40, 52, 56, 59, 64]], bell: 0.5, pulse: 1 }, boss: { bpm: 128, ch: [[40, 47, 52, 55, 59], [41, 48, 53, 56, 60], [40, 47, 52, 55, 62], [38, 45, 50, 53, 57]], bell: 0.4, pulse: 1.3 },
};
let mode = 'title', timer = 0, nextT = 0, stepN = 0; const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export function bgm(name) { if (mode === name) return; mode = name; stepN = 0; if (ac && timer) nextT = Math.max(nextT, ac.currentTime + 0.3); }
function startBgm() { if (timer || !ac) return; nextT = ac.currentTime + 0.2; timer = setInterval(sched, 200); }
function stopBgm() { clearInterval(timer); timer = 0; }
function sched() {
  if (!ac || ac.state !== 'running') return; if (nextT < ac.currentTime) nextT = ac.currentTime + 0.1;
  while (nextT < ac.currentTime + 0.6) {
    const m = M[mode] ?? M.home; const s = 60 / m.bpm / 2; const bar = Math.floor(stepN / 16); const k = stepN % 16; const ch = m.ch[bar % m.ch.length]; const L = s * 16;
    if (k === 0) { ch.slice(0, 4).forEach((n, i) => { for (const d of [-6, 6]) tone(hz(n), nextT, L * 1.15, { type: m.pulse ? 'sawtooth' : 'triangle', v: (m.pulse ? 0.022 : 0.05) / (1 + i * 0.25), a: m.pulse ? 0.2 : L * 0.3, det: d, bus: bgBus, lp: m.pulse ? 900 : 1300, wet: 0.5 }); }); tone(hz(ch[0] - 12), nextT, L, { v: 0.09, a: 0.3, bus: bgBus, wet: 0.1 }); }
    if (Math.random() < m.bell * (k % 4 === 0 ? 0.75 : k % 2 === 0 ? 0.45 : 0.12)) { const n = ch[1 + ((Math.random() * 4) | 0)] + 12 * (1 + ((Math.random() * 2) | 0)); tone(hz(n), nextT, 2.2, { v: 0.032, bus: bgBus, wet: 0.9, type: 'sine' }); }
    if (m.pulse) { if (k % 2 === 0) tone(hz(ch[0] - 12 + (k % 8 === 6 ? 7 : 0)), nextT, s * 1.6, { type: 'sawtooth', v: 0.06 * m.pulse, bus: bgBus, lp: 420, wet: 0.05 }); if (k % 8 === 0 || k === 6 || k === 14) tone(120, nextT, 0.2, { to: 40, v: 0.22 * m.pulse, bus: bgBus, wet: 0.1 }); }
    stepN++; nextT += s;
  }
}
