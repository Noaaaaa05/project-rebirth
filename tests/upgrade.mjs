// Git履歴のある環境で node tests/upgrade.mjs を実行。架空の記録のみを使う。
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { device, begin } from './browser.mjs';

const base = '688711a';
const D = await device({ quiet:true, time:'2027-03-15T12:00:00+09:00' });
try {
  D.hook = path => execFileSync('git',['show',base+':'+path],{maxBuffer:4*1024*1024});
  await D.open();
  await begin(D,{days:60});
  await D.settle();
  const backup = () => D.S(async () => (await import('./js/core/backup.js')).build());
  const original = await backup();
  const old = JSON.parse(original).data;
  assert.ok(!('learned' in old.kv.find(r=>r.k==='game').v));
  const check = async () => {
    const data = JSON.parse(await backup()).data;
    const game = data.kv.find(r=>r.k==='game').v;
    assert.deepEqual(game.learned,[]);
    assert.equal(game.rebirths,0);
    for (const key of ['learned','legacySP','rebirths','gifts','pity','pulls','collection']) delete game[key];
    // IndexedDB はキー順に返すため、挿入順の違いを除いて照合する。
    const sorted = a => a.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
    for (const key of Object.keys(old)) assert.deepEqual(sorted(data[key]), sorted(old[key]),key);
  };
  D.hook = null;
  await D.reload();
  await check();
  await D.S(async text => {
    const {restore,inspect} = await import('./js/core/backup.js');
    const file = inspect(text);
    if (file.damaged) throw Error('旧版の検査失敗');
    await restore(file.raw);
  },original);
  await D.reload();
  await check();
  assert.deepEqual(D.errors,[]);
  console.log('Claude版のIndexedDBとJSONの全ストアが一致');
} finally { await D.close(); }
