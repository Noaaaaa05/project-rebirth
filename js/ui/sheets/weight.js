// 体重の記録。目盛りを指で滑らせるだけで終わる。詳しい項目は開いたときだけ見せる。
import { $, on } from '../dom.js';
import { sheet, ask } from '../sheet.js';
import { ruler, numField, readNum } from '../controls.js';
import { S, today } from '../../core/store.js';
import { saveWeight, latestWeight, weightList, avg, deleteRow, paceNote } from '../../game/life.js';
import { kg, esc } from '../../core/util.js';
import { fmtDay, validDay } from '../../core/time.js';
import { say, toast, warn } from '../show.js';
import { sfx } from '../../audio/sound.js';

export async function weightSheet({ id = null, day = today() } = {}) {
  const cur = id ? S.weights.get(id) : weightList().find((w) => w.day === day); if (cur) day = cur.day;
  const base = cur?.kg ?? latestWeight()?.kg ?? 70;
  const r = ruler({ value: base, min: 25, max: 250, unit: 'kg', label: '体重' });
  await sheet({
    title: cur ? '体重を直す' : '体重を記録する', cls: 'weight',
    body: `<label class="field date"><span>はかった日</span><input type="date" name="day" value="${day}" max="${today()}"></label><div class="rul"></div><p class="hint">目盛りを左右に滑らせるか、数字をタップして入力</p>
      <details ${cur && (cur.fat || cur.waist || cur.muscle || cur.memo) ? 'open' : ''}><summary>体脂肪率・ウエスト・筋肉量・メモ</summary><div class="grid3">${numField('fat', '体脂肪率', '%', cur?.fat)}${numField('waist', 'ウエスト', 'cm', cur?.waist)}${numField('muscle', '筋肉量', 'kg', cur?.muscle)}</div><label class="field"><span>メモ</span><input name="memo" maxlength="80" placeholder="気づいたことなど" value="${esc(cur?.memo ?? '')}"></label></details>`,
    foot: `${cur ? '<button class="btn ghost del">削除する</button>' : ''}<button class="btn main save">${cur ? '保存する' : '記録する'}</button>`,
    mount(n, close) {
      $('.rul', n).append(r.node); r.init(); requestAnimationFrame(r.init);
      $('.save', n).onclick = () => {
        document.activeElement?.blur?.(); const d = $('[name=day]', n).value; if (!validDay(d) || d > today()) { warn('日付を今日か、それより前にしてください'); return; }
        const out = saveWeight({ id: cur?.id, day: d, kg: r.value, fat: readNum(n, 'fat', 1, 80), waist: readNum(n, 'waist', 30, 250), muscle: readNum(n, 'muscle', 5, 150), memo: $('[name=memo]', n).value.trim() });
        close(true); if (!out.reward) { sfx('record'); say(cur ? `${fmtDay(d)}の体重を保存した` : `${fmtDay(d)}の体重を記録した`); }
        const l = weightList(); const a = avg(l, d, 7); if (d === today() && l.length >= 3) setTimeout(() => toast(`<b>7日平均は ${kg(a)}kg</b><span>日々の上下は水分や食事で動きます。平均の流れを見ていきましょう</span>`, { ic: 'scale', ms: 4600 }), 1500);
        const p = d === today() && paceNote(l); if (p) setTimeout(() => toast(`<b>体を大切に</b><span>${p}</span>`, { ic: 'heart', ms: 9000 }), 3200);
      };
      const del = $('.del', n); if (del) del.onclick = async () => { close(); if (await ask({ title: '体重を削除', text: `${fmtDay(cur.day)}の ${kg(cur.kg)}kg を削除します。得た経験値や報酬は減りません。`, ok: '削除する', danger: true })) { deleteRow('weights', cur.id); say('削除した', 'trash'); } else weightSheet({ id: cur.id }); };
    },
  });
}
on('weight', (b, d) => { weightSheet({ id: d.id, day: d.day }); });
