// タイトル。目を閉じた主人公が、触れると目を開く。
import { $, el } from '../dom.js';
import { app, register, go } from '../app.js';
import { S } from '../../core/store.js';
import { unlock, sfx, applyVolume } from '../../audio/sound.js';
import { icon } from '../icons.js';
import { pickBackup } from '../save.js';
let started = false;
register('title', {
  bgm: 'title',
  stage: () => { app.stage.hold(false); return app.stage.go('title', null, { fade: 0 }); },
  html: () => `<button class="tstart" aria-label="はじめる"><img class="logo" src="assets/ui/logo.webp" alt="PROJECT REBIRTH" width="900" height="420"><span class="subt">理想の自分への覚醒</span><span class="press">${S.profile.ready ? `タップして旅をつづける` : 'タップしてはじめる'}</span></button>${S.profile.ready ? '' : `<button class="btn ghost small timport">${icon('load')}バックアップから復元する</button>`}`,
  mount(root) {
    started = false;
    $('.tstart', root).onclick = async () => {
      if (started) { app.stage.skipping = true; app.stage.scene.finishTweens(); return; }
      started = true; unlock(); applyVolume(); root.classList.add('awake'); setTimeout(() => sfx('awaken'), 620);
      if (S.settings.skipFx) app.stage.skipping = true;
      await app.stage.scene.wake(); await app.stage.scene.wait(0.75); root.classList.add('bye'); await go(S.profile.ready ? 'home' : 'intro', { fresh: true });
    };
    const b = $('.timport', root); if (b) b.onclick = () => { unlock(); pickBackup(); };
  },
});
export { el };
