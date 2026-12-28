// 戦闘画面の確認用。実際の戦闘を出現直後で静止して同一構図で撮る。
import { device, begin } from './browser.mjs';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const out = new URL('./.out/',import.meta.url);
await mkdir(out,{recursive:true});
const small = process.argv.includes('small');
const D = await device({dpr:1, ...(small ? {w:360,h:640,sat:24,sab:0} : {})});
try {
  await begin(D,{settings:{light:false}});
  const p = D.p;
  for (const [form,id] of (small ? [[1,2],[4,10]] : [[1,2],[2,3],[3,6],[4,10],[2,7],[3,5]])) {
    await D.S(form=>__game.tx(t=>{__game.S.game.form=form; t.kv('game');}),form);
    await D.go('battle',{id});
    await p.waitForSelector('.foeinfo .fn',{timeout:8000});
    await p.waitForFunction(()=>__game.app.stage.scene.e.s >= 0.98);
    await D.S(()=>__game.app.stage.stop());
    await D.wait(1400);
    const name = (small?'small':'battle')+id;
    await p.screenshot({path:new URL(name+'.png',out).pathname});
    console.log(name,D.errors);
    await D.S(()=>__game.app.stage.start());
  }
  assert.deepEqual(D.errors,[]);
} finally { await D.close(); }
