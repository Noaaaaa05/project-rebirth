// 第一章の舞台・魔物・段階。
export const ELEMENTS = {
  fire: { name: '炎', color: '#ff8a4a', beats: 'ice' }, ice: { name: '氷', color: '#7fd4ff', beats: 'thunder' }, thunder: { name: '雷', color: '#c9b4ff', beats: 'fire' },
  light: { name: '光', color: '#ffe0a0', beats: 'dark' }, dark: { name: '闇', color: '#b06bff', beats: 'light' }, none: { name: '無', color: '#9fb4e0', beats: null },
};
export const STATUS = { burn: { name: '炎上', color: '#ff8a4a' }, freeze: { name: '凍結', color: '#7fd4ff' }, shock: { name: '感電', color: '#c9b4ff' }, guard: { name: '守り', color: '#ffe0a0' } };

export const ENEMIES = {
  wolf: { name: '影狼', art: 'wolf', elem: 'dark', hp: 0.9, atk: 1.0, def: 0.8, agi: 1.25, size: 1.0, special: 'double', skill: '連牙', drop: ['w_fang', 'a_fur'] },
  crystal: { name: '涙晶', art: 'crystal', elem: 'ice', hp: 1.05, atk: 0.85, def: 1.3, agi: 0.8, size: 0.9, special: 'freeze', skill: '凍る涙', drop: ['w_tear', 'c_tear'] },
  moth: { name: '灯喰い蛾', art: 'moth', elem: 'fire', hp: 0.85, atk: 0.95, def: 0.7, agi: 1.1, size: 1.05, special: 'burn', skill: '燐粉', drop: ['c_moth', 'w_lamp', 'a_lamp'] },
  armor: { name: '朽ち鎧', art: 'armor', elem: 'thunder', hp: 1.35, atk: 1.15, def: 1.35, agi: 0.7, size: 1.12, special: 'charge', skill: '断罪の大剣', drop: ['w_thunder', 'a_soul'] },
  priest: { name: '骸の司祭', art: 'priest', elem: 'dark', hp: 2.2, atk: 1.15, def: 1.1, agi: 1.0, size: 1.25, special: 'curse', skill: '紫焔の祈り', drop: ['c_seal', 'a_lamp', 'w_lamp'], elite: true },
  boss: { name: '灰冠の巨王 ヴァルグレイ', art: 'boss', elem: 'fire', hp: 4.6, atk: 1.3, def: 1.25, agi: 0.9, size: 1.5, special: 'king', skill: '灰燼の咆哮', drop: ['w_king', 'a_king', 'c_ember'], boss: true },
};

export const CHAPTER = {
  id: 1, name: '灰哭の森', bg: 'forest',
  lead: '眠りから覚めた森は、灰が降りつづけている。奥の玉座で、灰冠の王が火を抱えて待つ。',
  stages: [
    { id: 1, name: '灰の降る道', rl: 1, waves: [['wolf']], line: '足跡がひとつ。まだ新しい。' },
    { id: 2, name: '涙のほとり', rl: 2, waves: [['wolf'], ['crystal']], line: '泉が凍っている。誰かの涙で。' },
    { id: 3, name: '灯喰いの梢', rl: 4, waves: [['moth'], ['wolf']], line: '灯りを隠せ、と木々がささやく。' },
    { id: 4, name: '錆びた関所', rl: 7, waves: [['crystal'], ['armor']], line: '門番は、交代を待ったまま朽ちた。' },
    { id: 5, name: '骸の礼拝堂', rl: 10, waves: [['moth'], ['priest']], line: '祈りの声が、こちらを向いた。', elite: true },
    { id: 6, name: '沈む参道', rl: 12, waves: [['wolf'], ['armor']], line: '石段は下へ、下へと続いていく。' },
    { id: 7, name: '氷涙の回廊', rl: 14, waves: [['crystal'], ['moth'], ['crystal']], line: '息が白い。手の灯だけが温かい。' },
    { id: 8, name: '鎧たちの夜警', rl: 16, waves: [['armor'], ['wolf'], ['armor']], line: '眠らない兵が、まだ城を守っている。' },
    { id: 9, name: '灰の大階段', rl: 18, waves: [['moth'], ['priest']], line: '玉座の火が、階段の上で揺れた。', elite: true },
    { id: 10, name: '灰冠の玉座', rl: 20, waves: [['boss']], line: '「その灯を、よこせ」', boss: true, bg: 'throne' },
  ],
};

export const STORY = {
  prologue: [
    { t: '灰色の空の下で、\nあなたは目を覚ました。' },
    { t: '名前と、手のひらの小さな灯。\n残っていたのは\nそれだけだった。' },
    { t: '灯は、あなたが今日を\n記すたびに強くなる。' },
    { t: '休んだ日も、\n消えることはない。' },
  ],
  form2: { title: '蒼刃の覚醒者', text: '司祭の祈りが解け、剣に蒼い文字が走る。外套が夜風をはらんだ。' },
  form3: { title: '黎明の翼', text: '王の火が灯に溶けた。背に、朝の色をした翼がひらく。' },
  form4: { title: '暁光の継承者', text: '深い森の底で、灯は冠になった。夜はもう、あなたを隠せない。' },
};
// 形態は冒険の進み具合だけで決まる(体重では変わらない)
export const FORMS = {
  1: { name: '灰の旅人', need: '物語のはじまり' },
  2: { name: '蒼刃の覚醒者', need: '第5階「骸の礼拝堂」を突破' },
  3: { name: '黎明の翼', need: '第10階「灰冠の玉座」を突破' },
  4: { name: '暁光の継承者', need: '深度3の「灰冠の玉座」を突破' },
};
