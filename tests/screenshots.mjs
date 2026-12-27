// 撮影専用のブラウザを起動。記録と名前は実在のデータを使わない。
import { mkdir } from 'node:fs/promises';
import { device, begin } from './browser.mjs';
import assert from 'node:assert/strict';

const out = new URL('./.out/',import.meta.url);
await mkdir(out,{recursive:true});
const D = await device({dpr:1,time:'2027-03-15T12:00:00+09:00'});
const p = D.p;
const shot = async name => {
  await D.wait(700);
  await p.screenshot({path:new URL(name+'.png',out).pathname});
  console.log(name);
};

try {
  await shot('title');
  await begin(D,{days:15,profile:{name:'旅人'},settings:{showWeight:false}});
  await D.wait(5000);
  await shot('home');
  await D.go('adventure');
  await shot('map');
  await D.go('home');
  for (const a of ['skills','summon','rebirth']) {
    await p.click('[data-a='+a+']');
    if (a==='skills') {
      for (const id of [2,1,0,7]) {
        await p.click('[data-node="'+id+'"]');
        await p.click('[data-learn]');
      }
    }
    await shot(a);
    if (a==='summon') {
      await p.click('[data-draw="10"]');
      await shot('results');
    }
    await p.click('.sheet .x');
    await D.wait(400);
  }
  for (const form of [1,3,4]) {
    await D.S(form=>__game.tx(t=>{ __game.S.game.form=form; t.kv('game'); }),form);
    await D.go('home');
    await p.waitForFunction(()=>{
      const sc=__game.app.stage.scene;
      return sc.gl.load(sc.portraitName()).ok;
    });
    await shot('form'+form);
  }
  await D.go('battle',{id:7});
  await p.waitForSelector('.battle .foeinfo .fn');
  await shot('battle');
  assert.deepEqual(D.errors,[]);
} finally { await D.close(); }
