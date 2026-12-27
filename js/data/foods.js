// すぐ選べる食品の一覧。栄養の数値は載せない(製品ごとに違い、推測で書けないため)。
// tag: v=野菜 p=たんぱく質 s=甘い飲み物 n=無糖の飲み物
export const FOOD_GROUPS = [
  { id: 'staple', name: '主食', items: [['白ごはん'], ['おにぎり'], ['食パン'], ['菓子パン'], ['惣菜パン'], ['サンドイッチ', 'v'], ['うどん'], ['そば'], ['ラーメン'], ['パスタ'], ['カレーライス'], ['シリアル']] },
  { id: 'main', name: 'おかず', items: [['卵焼き', 'p'], ['ゆで卵', 'p'], ['焼き魚', 'p'], ['鶏むね肉', 'p'], ['から揚げ', 'p'], ['ハンバーグ', 'p'], ['ミートボール', 'p'], ['納豆', 'p'], ['豆腐', 'p'], ['野菜炒め', 'v'], ['サラダ', 'v'], ['みそ汁', 'v'], ['煮物', 'v'], ['冷凍食品のおかず']] },
  { id: 'conv', name: 'コンビニ', items: [['コンビニ弁当'], ['サラダチキン', 'p'], ['おでん', 'p'], ['カップスープ'], ['カップ麺'], ['カットサラダ', 'v'], ['ホットスナック', 'p'], ['プロテインバー', 'p'], ['ヨーグルト', 'p'], ['チーズ', 'p']] },
  { id: 'fast', name: 'ファストフード', items: [['ハンバーガー', 'p'], ['チーズバーガー', 'p'], ['フライドポテト'], ['チキンナゲット', 'p'], ['牛丼', 'p'], ['フライドチキン', 'p'], ['ピザ'], ['回転寿司', 'p']] },
  { id: 'snack', name: '間食', items: [['果物'], ['ナッツ'], ['チョコレート'], ['クッキー'], ['アイス'], ['スナック菓子'], ['和菓子'], ['干しいも']] },
];
export const DRINKS = [['水', 'n'], ['お茶', 'n'], ['炭酸水(無糖)', 'n'], ['ブラックコーヒー', 'n'], ['紅茶(無糖)', 'n'], ['牛乳', 'p'], ['野菜ジュース', 'v'], ['カフェオレ', 's'], ['ミルクティー', 's'], ['ジュース', 's'], ['炭酸飲料', 's'], ['スポーツドリンク', 's']];
export const MEAL_KINDS = { breakfast: { name: '朝食', icon: 'dawn' }, lunch: { name: '昼食', icon: 'sun' }, dinner: { name: '夕食', icon: 'dusk' }, snack: { name: '間食', icon: 'cookie' }, night: { name: '夜食', icon: 'moon' } };

// 夜食の候補。feel は性質の言葉だけで、数値や効能は書かない。
// fill: 満たされやすさの目安(1〜3)。空腹度に合わせた並び替えに使う。
export const NIGHT_FOODS = [
  { id: 'egg', name: 'ゆで卵', feel: 'たんぱく質・すぐ食べられる', fill: 2, tag: 'p', where: 'both' },
  { id: 'tofu', name: '温かい豆腐', feel: 'たんぱく質・やわらかい', fill: 2, tag: 'p', where: 'home' },
  { id: 'soup', name: 'みそ汁・スープ', feel: '温かい・ほっとする', fill: 1, tag: '', where: 'both' },
  { id: 'onigiri', name: 'おにぎり', feel: 'しっかり満たされる', fill: 3, tag: '', where: 'both' },
  { id: 'yogurt', name: '無糖ヨーグルト', feel: 'たんぱく質・さっぱり', fill: 1, tag: 'p', where: 'both' },
  { id: 'chicken', name: 'サラダチキン', feel: 'たんぱく質・噛みごたえ', fill: 3, tag: 'p', where: 'conv' },
  { id: 'oden', name: 'おでん(卵・大根・豆腐)', feel: '温かい・ゆっくり食べられる', fill: 3, tag: 'p', where: 'conv' },
  { id: 'harusame', name: '春雨スープ', feel: '温かい・するっと入る', fill: 2, tag: '', where: 'conv' },
  { id: 'okayu', name: 'おかゆ・雑炊', feel: '温かい・やさしい味', fill: 3, tag: '', where: 'home' },
  { id: 'natto', name: '納豆ごはん(小盛り)', feel: 'たんぱく質・満たされる', fill: 3, tag: 'p', where: 'home' },
  { id: 'cheese', name: 'チーズ', feel: 'たんぱく質・少しだけ欲しいとき', fill: 1, tag: 'p', where: 'conv' },
  { id: 'banana', name: 'バナナ', feel: '甘いものが欲しいとき', fill: 2, tag: '', where: 'both' },
];
export const NIGHT_DRINKS = [
  { id: 'hottea', name: 'ほうじ茶・麦茶(温)', feel: 'カフェインが少なめ' },
  { id: 'hotmilk', name: 'ホットミルク', feel: 'ほんのり甘い' },
  { id: 'hotwater', name: '白湯', feel: '体が温まる' },
  { id: 'milktea', name: '甘さ控えめのミルクティー', feel: '甘さは自分で調整' },
  { id: 'ginger', name: 'しょうが湯', feel: '寒い夜に' },
];
export const PANTRY_IDEAS = ['ゆで卵', '豆腐', 'カップスープ', 'おにぎり', 'ヨーグルト', 'サラダチキン', '納豆', 'バナナ', '冷凍うどん', 'レトルトがゆ'];
