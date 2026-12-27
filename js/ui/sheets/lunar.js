import { go } from '../app.js';
import { $, on } from '../dom.js';
import { sheet, ask } from '../sheet.js';
import { icon } from '../icons.js';
import { itemImg } from '../parts.js';
import { S } from '../../core/store.js';
import { esc } from '../../core/util.js';
import { sfx } from '../../audio/sound.js';
import { nodes, paths, points, ready, learn, resetSkills, rebirth, gifts, inherit, threshold } from '../../game/skills.js';
import { rates, ceiling, pool, cost, summon } from '../../game/summon.js';
import { ITEMS, SLOTS, RARITY_KEYS, RARITY } from '../../data/items.js';

const active = yes => `aria-pressed="${yes}"`;
const disabled = yes => yes ? 'disabled' : '';
const animated = () => !S.settings.light && !S.settings.skipFx;
const xy = n => [36 + n.col * 56, 36 + n.tier * 96 + Math.abs(n.col - 2) * 18];

function constellation(p, selected, zoom) {
  const list = nodes.slice(p * 35, p * 35 + 35);
  const own = id => S.game.learned.includes(id);
  const lines = list.flatMap(n => n.req.map(id => {
    const [x,y] = xy(n), [a,b] = xy(nodes[id]);
    return `<line x1="${a}" y1="${b}" x2="${x}" y2="${y}" stroke="${own(id) ? '#ffda94' : '#4b639a'}"/>`;
  }));
  return `<div class="sky-paper" style="width:${296*zoom}px;height:${690*zoom}px">
    <svg viewBox="0 0 296 690" aria-hidden="true">${lines.join('')}</svg>
    ${list.map(n => {
      const [x,y] = xy(n);
      const locked = !ready(n);
      return `<button data-node="${n.id}" class="${own(n.id) ? 'known' : locked ? 'sealed' : 'open'}"
        style="left:${x*zoom}px;top:${y*zoom}px" ${active(selected === n.id)}
        aria-label="${locked && n.special ? '隠しスキル' : n.name}">${icon(own(n.id) ? 'check' : locked ? 'lock' : n.special ? 'star' : n.icon)}</button>`;
    }).join('')}</div>`;
}

on('skills', () => sheet({
  title: 'スキルボード', cls: 'tall board', foot: '<div></div>',
  body: `<div class="branches">${paths.map(([name,ic],p) => `<button data-path="${p}">${icon(ic)}${name}</button>`).join('')}</div>
    <div class="lunar-row"><b class="sp"></b><button data-reset>振り直す</button>
    <button data-zoom="-1" aria-label="縮小">−</button><button data-zoom="1" aria-label="拡大">＋</button></div>
    <div class="sky-pan"></div>`,
  mount(root) {
    let id = 2, zoom = 1;
    const pan = $('.sky-pan', root);
    function draw() {
      const n = nodes[id], g = S.game, known = g.learned.includes(id), locked = !ready(n);
      root.querySelectorAll('[data-path]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.path === n.p));
      $('.sp',root).textContent = `${points()} SP ・ ${g.learned.length}/210`;
      $('[data-reset]',root).disabled = !g.learned.length;
      $('[data-zoom="-1"]',root).disabled = zoom === 1;
      $('[data-zoom="1"]',root).disabled = zoom === 2;
      const left = pan.scrollLeft, top = pan.scrollTop;
      pan.innerHTML = constellation(n.p, id, zoom);
      pan.scrollLeft = left; pan.scrollTop = top;
      const link = [2,4,0,5,1,3][n.p];
      const both = [link,n.p].every(p => g.learned.includes(p*35+7));
      const effect = ['会心ダメージ+30%', '被ダメージ−8%', '会心ダメージ+30%', '戦闘金貨+25%', '被ダメージ−8%', '戦闘金貨+25%'][n.p];
      $('.sheet-f', root).innerHTML = `<div><b>${n.special && locked ? '隠しスキル' : n.name}</b>
        <p>${locked ? n.req.map(i => nodes[i].name).join(' または ') + ' が必要' : n.text}</p>
        <small>${both ? '共鳴中' : '第2段の中心で共鳴'} ・ ${paths[link][0]} × ${paths[n.p][0]}　${effect}</small></div>
        <button class="btn main" data-learn ${disabled(known || locked || !points())}>${known ? '解放済み' : '解放 1 SP'}</button>`;
    }
    draw();
    root.addEventListener('click', async e => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if ('path' in d) { id = +d.path * 35 + 2; pan.scrollTop = 0; }
      else if ('node' in d) id = +d.node;
      else if ('zoom' in d) zoom = Math.min(2, Math.max(1, zoom + Number(d.zoom)*0.25));
      else if ('reset' in d) {
        if (!await ask({ title:'スキルを振り直す', text:'全系統の解放を取り消し、使ったSPをすべて戻します。転生の恩恵は残ります。', ok:'SPを戻す' })) return;
        resetSkills();
      } else if ('learn' in d) {
        if (!learn(id)) return;
        sfx('equip');
      } else return;
      draw();
      if ('learn' in d && animated()) $('[aria-pressed=true]',pan).classList.add('ignite');
      if ('zoom' in d || 'path' in d) {
        const [x,y] = xy(nodes[id]);
        pan.scrollTo(x*zoom-pan.clientWidth/2, y*zoom-pan.clientHeight/2);
      }
    });
  },
}));

on('rebirth', () => sheet({
  title: '転生の祭壇', cls: 'altar-sheet',
  mount(root) {
    const g = S.game;
    function draw() {
      $('.sheet-b',root).innerHTML = `<div class="moon-banner"><b>転生 ${g.rebirths} 回</b>
        <p>全能力 +${g.rebirths*10}%　経験値 +${g.rebirths*15}%</p></div>
        <h3>転生の恩恵　残り ${g.rebirths-g.gifts.length} PT</h3>
        ${gifts.map(([name,desc],i) => `<button class="boon" data-gift="${i}" ${disabled(g.gifts.includes(i) || g.gifts.length >= g.rebirths)}>
        ${icon(['sword','shield','dawn'][i])}<b>${name}</b>${desc}<em>${g.gifts.includes(i) ? '獲得済み' : '1 PT'}</em></button>`).join('')}
        <p class="hint">Lv${threshold}から任意で転生できます。Lv1・経験値0に戻り、全能力+10%、経験値+15%、転生1 PTを獲得。生活記録、装備、覚醒、称号、スキル、SP、冒険の進行は残ります。</p>
        <button class="btn main wide" data-reborn ${disabled(g.lv < threshold)}>${g.lv < threshold ? `あと ${threshold-g.lv} レベル` : '転生する'}</button>`;
    }
    draw();
    root.addEventListener('click',async e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-reborn')) {
        if (!await ask({title:'転生の確認', text:`Lv${g.lv}からLv1に戻り、現在の経験値は0になります。生活記録は消えません。`, ok:'転生する'})) return;
        if (rebirth()) sfx('awaken');
      } else if (b.hasAttribute('data-gift')) {
        if (!await ask({title:'恩恵を選択', text:`1 PTで「${gifts[b.dataset.gift][0]}」を永久に獲得します。選び直しはできません。`, ok:'獲得する'})) return;
        if (inherit(+b.dataset.gift)) sfx('equip');
      } else return;
      draw();
    });
  },
}));

function summonInfo(slot) {
  const g = S.game;
  return `<details><summary>排出確率・天井</summary>
    <p>全種類共通でSSR以上が出ると天井をリセット。20回目はN〜SRがSSRに昇格し、SSRの確率は98%。各ランク内は均等です。</p>
    ${rates.map((v,i) => `<p><b>${RARITY_KEYS[i]}　${v}%</b>　${pool(slot,i).map(k => ITEMS[k].name).join('、')}</p>`).join('')}</details>
    <details><summary>召喚図鑑　${g.collection.length} / ${Object.keys(ITEMS).length}</summary>
      ${Object.keys(ITEMS).map(k => `<p>${g.collection.includes(k) ? '獲得済み' : '未獲得'}　${ITEMS[k].name}</p>`).join('')}</details>
    <details><summary>召喚履歴　最新100件</summary>
      ${g.pulls.map(r => `<p>${esc(r.day)}　${esc(r.rar)}　${esc(ITEMS[r.base]?.name ?? '不明')}</p>`).join('') || 'まだ召喚していません'}</details>`;
}
on('summon', () => sheet({
  title: '月影の装備ガチャ', cls: 'summons tall', foot:'<div></div>',
  mount(root, close) {
    let slot = 'weapon';
    function draw(results = []) {
      const g = S.game;
      const stars = results.some(r => RARITY_KEYS.indexOf(r.item.rar) >= 3);
      $('.sheet-b',root).innerHTML = `<div class="branches">${Object.entries(SLOTS).map(([k,v]) =>
        `<button data-pool="${k}" ${active(k===slot)}>${icon(v.icon)}${v.name}</button>`).join('')}</div>
        <div class="moon-banner ${stars ? 'radiant' : ''}">
          ${results.length ? `<b>${results.some(r=>r.promoted) ? '天井到達 ・ SSR昇格' : stars ? '虹の祝福' : '召喚成功'}</b>` :
          `<img src="${itemImg(pool(slot,4).at(-1))}" alt=""><b>月影の${SLOTS[slot].name}</b>`}
          <p>${icon('gem')} ${g.gem}　／　あと ${ceiling-g.pity} 回以内にSSR以上</p>
        </div>
        <div class="relics ${animated() ? 'reveal' : ''}">${results.map(({item,duplicate}) =>
          `<div style="--rar:${RARITY[item.rar].color}"><img src="${itemImg(item.base)}" alt="">
           <b>${item.rar}</b>${ITEMS[item.base].name}<small>${duplicate ? '強化石 +2' : '初獲得'}</small></div>`).join('')}</div>
        <p class="hint">毎日最初の1回は無料。10連にも適用されます。以降はゲーム内の宝石のみ。召喚で同じ種類が出ると強化石も2個獲得します。</p>
        ${results.length ? '<button class="btn wide" data-gear>育成で装備を確認</button>' : ''}
        ${summonInfo(slot)}`;
      $('.sheet-b',root).scrollTop = 0;
      $('.sheet-f',root).innerHTML = [1,10].map(n => `<button class="btn main" data-draw="${n}" data-price="${cost(n)}" ${disabled(cost(n)>g.gem)}>${n===1?'単発':'10連'}　${cost(n) ? icon('gem') + cost(n) : '無料'}</button>`).join('');
    }
    draw();
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.pool) { slot = b.dataset.pool; draw(); }
      if (b.dataset.draw) {
        const results = summon(slot, +b.dataset.draw, +b.dataset.price);
        if (results) sfx('equip');
        draw(results ?? []);
        // 結果が表示された直後のダブルタップで次の召喚を購入しない。
        const buttons = root.querySelectorAll('[data-draw]:enabled');
        buttons.forEach(btn => { btn.disabled = true; });
        setTimeout(() => buttons.forEach(btn => { btn.disabled = false; }), 600);
      }
      if (b.hasAttribute('data-gear')) { close(); go('grow',{tab:'gear'}); }
    });
  },
}));
