// 装備の定義。レアリティは将来の10段階をすべて先に用意し、第1段階では UR まで出現する。
export const RARITY = {
  N: { mult: 1.0, color: '#9aa4bc', cap: 10, subs: 0 }, R: { mult: 1.35, color: '#6fb4ff', cap: 15, subs: 1 }, SR: { mult: 1.8, color: '#b58cff', cap: 20, subs: 2 },
  SSR: { mult: 2.4, color: '#ffd07a', cap: 30, subs: 3 }, UR: { mult: 3.2, color: '#ff8a6a', cap: 40, subs: 4 }, LR: { mult: 4.2, color: '#ff6fa8', cap: 50, subs: 4 },
  MR: { mult: 5.5, color: '#6affd4', cap: 60, subs: 5 }, EX: { mult: 7.2, color: '#ffffff', cap: 80, subs: 5 }, 神話: { mult: 9.5, color: '#ffe9a8', cap: 100, subs: 6 }, 創世: { mult: 12.5, color: '#c8f0ff', cap: 120, subs: 6 },
};
export const RARITY_KEYS = Object.keys(RARITY);
export const SLOTS = { weapon: { name: '武器', icon: 'sword' }, armor: { name: '外套', icon: 'coat' }, acc: { name: '装飾', icon: 'ring' } };
export const STATS = {
  hp: { name: 'HP' }, atk: { name: '攻撃力' }, def: { name: '防御力' }, agi: { name: '敏捷性' }, spi: { name: '精神力' }, luk: { name: '幸運' },
  crit: { name: 'クリティカル率', pct: true }, critd: { name: 'クリティカルダメージ', pct: true },
};
export const ITEMS = {
  w_traveler: { slot: 'weapon', name: '旅人の剣', main: { atk: 8 }, elem: 'none', set: 'traveler', min: 'N', max: 'R', text: '柄に巻いた布だけが新しい。' },
  w_fang: { slot: 'weapon', name: '影狼の牙刃', main: { atk: 9, agi: 2 }, elem: 'dark', set: 'wolf', min: 'N', max: 'SSR', text: '月のない夜ほど、よく切れる。' },
  w_tear: { slot: 'weapon', name: '氷涙の細剣', main: { atk: 8, spi: 3 }, elem: 'ice', set: 'lamp', min: 'R', max: 'UR', text: '泣き止んだ泉から生まれた一振り。' },
  w_lamp: { slot: 'weapon', name: '灯守の長剣', main: { atk: 9, hp: 16 }, elem: 'light', set: 'lamp', min: 'R', max: 'UR', text: '消えかけた灯を、何度も守ってきた。' },
  w_thunder: { slot: 'weapon', name: '雷哭の大剣', main: { atk: 12 }, elem: 'thunder', set: 'soul', min: 'SR', max: 'UR', text: '振るうたび、遠くで空が泣く。' },
  w_king: { slot: 'weapon', name: '灰冠の王剣', main: { atk: 13, luk: 3 }, elem: 'fire', set: 'king', min: 'SR', max: 'UR', text: '王が最後まで手放さなかった熾火の剣。' },
  a_traveler: { slot: 'armor', name: '旅人の外套', main: { def: 4, hp: 20 }, set: 'traveler', min: 'N', max: 'R', text: '雨も灰も、これで越えてきた。' },
  a_fur: { slot: 'armor', name: '影狼の毛皮外套', main: { def: 4, hp: 22, agi: 1 }, set: 'wolf', min: 'N', max: 'SSR', text: '襟元だけが、まだ温かい。' },
  a_lamp: { slot: 'armor', name: '灯守の法衣', main: { def: 4, hp: 28, spi: 2 }, set: 'lamp', min: 'R', max: 'UR', text: '裏地に、灯した夜の数だけ刺繍がある。' },
  a_soul: { slot: 'armor', name: '魂鉄の胸甲', main: { def: 7, hp: 24 }, set: 'soul', min: 'SR', max: 'UR', text: '中身のない鎧が、最後に守ったもの。' },
  a_king: { slot: 'armor', name: '灰冠の王衣', main: { def: 6, hp: 36 }, set: 'king', min: 'SR', max: 'UR', text: '灰を払えば、深い紅が現れる。' },
  c_ring: { slot: 'acc', name: '銅の指輪', main: { luk: 3 }, set: 'traveler', min: 'N', max: 'R', text: '裏側に、読めない誰かの名前。' },
  c_tear: { slot: 'acc', name: '涙晶の耳飾り', main: { spi: 4, luk: 1 }, set: 'lamp', min: 'R', max: 'UR', text: '耳元で、水の音がする。' },
  c_moth: { slot: 'acc', name: '蛾翅の護符', main: { agi: 3, luk: 2 }, set: 'wolf', min: 'R', max: 'SSR', text: '灯りのほうへ、少しだけ引かれる。' },
  c_seal: { slot: 'acc', name: '司祭の聖印', main: { spi: 4, atk: 3 }, set: 'soul', min: 'SR', max: 'UR', text: '祈りの言葉は、もう誰も知らない。' },
  c_ember: { slot: 'acc', name: '熾火の心臓', main: { atk: 5, hp: 24 }, set: 'king', min: 'SR', max: 'UR', text: '王が抱えていた火。まだ脈打っている。' },
};
export const SETS = {
  traveler: { name: '旅人', two: { hp: 0.08 }, three: { hp: 0.1, luk: 0.1 }, t2: 'HP +8%', t3: 'さらに HP・幸運 +10%' },
  wolf: { name: '影狼', two: { agi: 0.12 }, three: { crit: 8 }, t2: '敏捷性 +12%', t3: 'クリティカル率 +8%' },
  lamp: { name: '灯守', two: { spi: 0.15 }, three: { gauge: 0.3 }, t2: '精神力 +15%', t3: '奥義ゲージの増加 +30%' },
  soul: { name: '魂鉄', two: { def: 0.15 }, three: { guard: 0.12 }, t2: '防御力 +15%', t3: '受けるダメージ −12%' },
  king: { name: '灰冠', two: { atk: 0.12 }, three: { critd: 40 }, t2: '攻撃力 +12%', t3: 'クリティカルダメージ +40%' },
};
export const SUBS = { hp: [5, 14], atk: [3, 9], def: [3, 9], agi: [3, 9], spi: [3, 9], luk: [3, 9], crit: [1.5, 5], critd: [5, 16] }; // % の範囲
