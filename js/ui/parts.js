// 複数の画面で使う見た目の部品
import { icon } from './icons.js';
import { esc, fmt } from '../core/util.js';
import { ITEMS, RARITY, STATS, SLOTS, SUBS } from '../data/items.js';
import { ELEMENTS } from '../data/world.js';
import { itemMain } from '../game/stats.js';
import { isOn } from '../game/equipment.js';
import { S } from '../core/store.js';

const RW = [['exp', '経験値', 'exp'], ['gold', 'ゴールド', 'gold'], ['gem', '宝石', 'gem'], ['stone', '強化石', 'stone'], ['bless', '加護', 'bless']];
export const rewards = (r, big) => `<ul class="rewards ${big ? 'big' : ''}">${RW.filter(([k]) => r?.[k]).map(([k, n, i]) => `<li class="r-${k}">${icon(i)}<span>${big ? `<em>${n}</em>` : `<span class="vh">${n}</span>`}<b class="num">+${fmt(r[k])}</b></span></li>`).join('')}</ul>`;
export const purse = (stone) => `<div class="purse"><span title="ゴールド">${icon('gold', 'c-gold')}<b class="num">${fmt(S.game.gold)}</b><span class="vh">ゴールド</span></span><span title="宝石">${icon('gem', 'c-gem')}<b class="num">${fmt(S.game.gem)}</b><span class="vh">宝石</span></span>${stone ? `<span title="強化石">${icon('stone', 'c-stone')}<b class="num">${fmt(S.game.stone)}</b><span class="vh">強化石</span></span>` : ''}</div>`;
export const bar = (v, max, cls = '', label = '') => `<span class="bar ${cls}" role="progressbar" aria-valuenow="${Math.round(v)}" aria-valuemax="${Math.round(max)}" ${label ? `aria-label="${label}"` : ''}><i style="transform:scaleX(${Math.max(0, Math.min(1, v / max || 0))})"></i></span>`;
export const elem = (k) => `<span class="elem" style="--e:${ELEMENTS[k].color}">${ELEMENTS[k].name}</span>`;
export const pct = (v) => (Math.round(v * 10) / 10).toFixed(1) + '%';
export const statVal = (k, v) => (STATS[k].pct ? pct(v) : fmt(v));
export const itemImg = (base) => `assets/items/${base}.webp`;
export const itemName = (it) => `${ITEMS[it.base].name}${it.enh ? ` +${it.enh}` : ''}`;
export function tile(it, act = 'item', extra = '') {
  const b = ITEMS[it.base]; const lbl = `${it.rar} ${itemName(it)} レベル${it.lv}${isOn(it) ? ' 装備中' : ''}`;
  return `<button class="tile r${it.rar}" style="--r:${RARITY[it.rar].color}" data-a="${act}" data-id="${it.id}" aria-label="${lbl}" ${extra}><img src="${itemImg(it.base)}" alt="" width="112" height="112" loading="lazy" decoding="async"><em class="rar">${it.rar}</em>${it.enh ? `<b class="enh num">+${it.enh}</b>` : ''}<small class="ilv">Lv${it.lv}</small>${isOn(it) ? `<i class="on" aria-hidden="true">装備中</i>` : it.isNew ? '<i class="new" aria-hidden="true">新</i>' : ''}${it.lock ? icon('lock', 'lk') : ''}</button>`;
}
export const slotTile = (slot, it) => (it ? tile(it) : `<button class="tile vacant" data-a="slot" data-slot="${slot}" aria-label="${SLOTS[slot].name}を選ぶ">${icon(SLOTS[slot].icon)}</button>`);
export const itemLines = (it) => { const m = itemMain(it); return `<dl class="stats">${Object.entries(m).map(([k, v]) => `<div><dt>${STATS[k].name}</dt><dd class="num">+${fmt(v)}</dd></div>`).join('')}</dl>${it.subs.length ? `<dl class="stats sub">${it.subs.map(({ k, v }) => `<div><dt>${STATS[k].name}</dt><dd><span class="num">+${v.toFixed(1)}%</span><span class="roll" aria-hidden="true"><i style="transform:scaleX(${Math.min(1, v / (SUBS[k][1] * 1.4))})"></i></span></dd></div>`).join('')}</dl>` : ''}`; };
export const empty = (ic, title, text, btn = '') => `<div class="empty">${icon(ic)}<p><b>${title}</b><br>${text}</p>${btn}</div>`;
export const head = (title, right = '') => `<header class="top"><h1>${title}</h1>${right}</header>`;
export const h2 = (t, right = '') => `<div class="h2"><h2>${t}</h2><i aria-hidden="true"></i>${right}</div>`;
export const seg = (act, list, cur) => `<div class="seg" role="tablist">${list.map(([k, t, dot]) => `<button role="tab" data-a="${act}" data-k="${k}" aria-selected="${k === cur}">${t}${dot ? '<b class="dot"><span class="vh">（新着）</span></b>' : ''}</button>`).join('')}</div>`;
export const toggle = (act, on, label, note = '', data = '') => `<button class="row toggle" role="switch" aria-checked="${on}" data-a="${act}" ${data}><span class="rt"><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><i class="sw" aria-hidden="true"></i></button>`;
export const e = esc;
