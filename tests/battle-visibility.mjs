// 前戦の暗転、連戦、読み込み事故。HPだけが更新される描画漏れをピクセル差分でも検知する。
import assert from 'node:assert/strict';
import { device, begin, snap } from './browser.mjs';

const D = await device();
const p = D.p;
const click = selector => p.click(selector);
const result = () => p.waitForSelector('.result.in', { timeout: 45000 });
const ready = () => p.waitForSelector('.battle:not(.preparing) .foeinfo .fn');

try {
  await begin(D);
  await D.S(() => {
    const { app, tx, S } = __game;
    tx(t => { S.game.lv = 25; S.game.speed = 3; t.kv('game'); });
    const stage = app.stage;
    const g = stage.gl, gl = g.gl;
    window.drawn = [];
    const puppet = g.puppet.bind(g);
    const seen = new WeakSet();
    g.puppet = (name,...args) => {
      const sc = stage.scene;
      if (stage.name !== 'battle' || !sc.ready || !document.querySelector('.battle:not(.preparing) .fn') ||
          name !== sc.foes.get(sc.ek) || seen.has(sc.e)) return puppet(name,...args);
      const pixels = () => {
        g.flush();
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const data = new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
        return data;
      };
      const before = pixels();
      puppet(name,...args);
      const after = pixels();
      let diff = 0;
      for (let i=0;i<before.length;i+=4) if (Math.abs(before[i]-after[i])>8) diff++;
      seen.add(sc.e);
      window.drawn.push([name,sc.e.a,diff]);
    };
  });
  // デコード済み画像の再利用を避け、障害ごとに新しいURLを要求する。
  const freshImages = () => D.S(() => {
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    window.imageRevision = (window.imageRevision || 0) + 1;
    if (window.imageRevision === 1) Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...src, set(url) { src.set.call(this, url.endsWith("/wolf.webp") ? url+"?test="+window.imageRevision : url); }
    });
  });
  const read = () => D.S(()=>window.drawn);
  const check = async (keys) => {
    const rows = await read();
    console.log(rows);
    assert.deepEqual(rows.map(([name])=>name),keys);
    for (const [,opacity,pixels] of rows) {
      assert.equal(opacity,1);
      assert.ok(pixels>200,'敵本体のピクセルが描画される');
    }
  };
  await D.go('battle',{id:1});
  await result();
  await click('[data-r=again]');
  await result();
  await click('[data-r=next]');
  await result();
  const normal = ['enemy/wolf','enemy/wolf','enemy/wolf','enemy/crystal'];
  await check(normal);
  // HTTP成功でも全くデコードできない画像を注入。低解像度版で同じ敵を描画する。
  await freshImages();
  D.hook = (path, bytes) => path === 'assets/enemy/wolf.webp' ? Buffer.from('invalid') : bytes;
  await click('[data-r=again]');
  await result();
  await check([...normal,'duel/wolf','enemy/crystal']);
  const last = await snap(D);
  await freshImages();
  D.hook = (path, bytes) => path.endsWith('/wolf.webp') ? Buffer.from('invalid') : bytes;
  await click('[data-r=again]');
  await p.waitForSelector('.encounter button');
  assert.deepEqual(await snap(D),last,'両方の画像が壊れた場合は進行・消費なし');
  await freshImages();
  D.hook = null;
  await click('.encounter button');
  await ready();
  await result();
  await check([...normal,'duel/wolf','enemy/crystal','enemy/wolf','enemy/crystal']);
  // 直前の進入が完了する前に次の戦闘を開始。
  await D.S(async () => {
    const first = __game.go('battle',{id:10});
    await __game.go('battle',{id:3});
    await first;
  });
  await ready();
  assert.equal(await D.S(()=>__game.app.stage.scene.ek),'moth');
  await result();
  await check([...normal,'duel/wolf','enemy/crystal','enemy/wolf','enemy/crystal','enemy/moth','enemy/wolf']);
  assert.deepEqual(D.errors,[]);
  console.log('再挑戦、次階、WAVE、代替画像、再読込、同時遷移の描画に合格');
} finally { await D.close(); }
