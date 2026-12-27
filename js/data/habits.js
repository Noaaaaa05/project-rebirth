// 習慣(現実の行動)の定義。任務・刻印(永続成長)・記録の軸になる。
// stat: 刻印レベルごとに伸びる能力 / how: 任務をタップしたときの動き
export const HABITS = {
  weigh: { short: '体重', name: '体重をはかる', done: '体重を記録した', icon: 'scale', stat: { def: 1.2 }, how: 'weight', exp: 34, gold: 40 },
  meal: { short: '食事', name: '食事を1つ記録する', done: '食事を記録した', icon: 'meal', stat: { hp: 14 }, how: 'meal', exp: 34, gold: 40 },
  water: { short: '水分', name: '水やお茶を飲む', done: '水分をとった', icon: 'water', stat: { hp: 8, spi: 0.6 }, how: 'count', unit: '杯', goal: { easy: 2, normal: 4, hard: 6 }, exp: 34, gold: 30 },
  veg: { short: '野菜', name: '野菜を取り入れる', done: '野菜をとった', icon: 'leaf', stat: { def: 1.2 }, how: 'check', exp: 32, gold: 40 },
  protein: { short: 'たんぱく', name: 'たんぱく質を取り入れる', done: 'たんぱく質をとった', icon: 'egg', stat: { atk: 1.3 }, how: 'check', exp: 32, gold: 40 },
  nosugar: { short: '無糖', name: '甘い飲み物を無糖に替える', done: '無糖の飲み物を選んだ', icon: 'cup', stat: { agi: 0.9 }, how: 'check', exp: 34, gold: 50 },
  prep: { short: '夜食準備', name: '夜食を先に決めておく', done: '夜食を準備した', icon: 'moon', stat: { luk: 0.8 }, how: 'prep', exp: 42, gold: 60, gem: 1 },
  hunger: { short: '空腹度', name: '空腹度を記録する', done: '空腹度を記録した', icon: 'flame', stat: { spi: 0.9 }, how: 'hunger', exp: 28, gold: 30 },
  walk: { short: '歩く', name: '歩く', done: '歩いた', icon: 'boot', stat: { agi: 1.1 }, how: 'walk', goal: { easy: 5, normal: 15, hard: 25 }, unit: '分', exp: 44, gold: 50, stone: 1 },
  train: { short: '運動', name: '体を動かす', done: '体を動かした', icon: 'dumbbell', stat: { atk: 1.5 }, how: 'train', exp: 48, gold: 60, stone: 1 },
  sleep: { short: '睡眠', name: '睡眠を記録する', done: '睡眠を記録した', icon: 'bed', stat: { spi: 0.8, hp: 8 }, how: 'sleep', exp: 34, gold: 40 },
  rest: { short: '休む', name: 'しっかり休む', done: '体を休めた', icon: 'rest', stat: { hp: 12 }, how: 'check', exp: 40, gold: 50 },
  cond: { short: '体調', name: '体調をひとこと残す', done: '体調を記録した', icon: 'heart', stat: { spi: 0.7, def: 0.6 }, how: 'cond', exp: 30, gold: 30 },
  reflect: { short: 'ふり返り', name: '今日をふり返る', done: '1日をふり返った', icon: 'quill', stat: { luk: 0.7, spi: 0.4 }, how: 'reflect', exp: 34, gold: 40 },
};
export const HABIT_KEYS = Object.keys(HABITS);

export const DAY_TYPES = {
  work: { name: '勤務日', note: '手早く終わる任務が中心', core: ['meal', 'weigh', 'water'], pool: ['prep', 'nosugar', 'protein', 'sleep', 'veg', 'hunger', 'walk', 'reflect'] },
  off: { name: '休日', note: '体を動かす任務も混ざる', core: ['weigh', 'walk', 'meal'], pool: ['train', 'water', 'veg', 'protein', 'nosugar', 'prep', 'sleep', 'reflect', 'cond'] },
  rest: { short: '休む', name: '休養日', note: '休むことも鍛錬のうち', core: ['rest', 'water', 'meal'], pool: ['sleep', 'cond', 'reflect', 'weigh', 'veg', 'hunger', 'prep'] },
  sick: { name: '体調がすぐれない日', note: '記録は最低限でかまわない', core: ['rest', 'water', 'cond'], pool: ['sleep', 'meal', 'hunger'] },
};
// 任務の数を減らしても1日の合計報酬がほぼ変わらないよう、mult で埋め合わせる
export const DIFFICULTY = {
  easy: { name: 'やさしい', count: 3, mult: 1.6, note: '1日3つ' },
  normal: { name: 'ふつう', count: 5, mult: 1.0, note: '1日5つ' },
  hard: { name: 'しっかり', count: 7, mult: 0.78, note: '1日7つ' },
};
export const GENTLE = { name: '灯火モード', count: 2, mult: 2.3 };

// 無理をさせない運動の例。体の部位をいたわる設定のときは care: true の種目だけを出す。
export const MOVES = {
  home: [
    { id: 'breath', name: '仰向けで深呼吸', part: '腹', note: 'ひざを立てて、息を長く吐く', care: true },
    { id: 'heel', name: 'かかとの上げ下げ', part: '脚', note: '壁や椅子に手を添えて', care: true },
    { id: 'wallpush', name: '壁を使った腕立て', part: '胸', note: '体を一直線にしてゆっくり', care: true },
    { id: 'shoulder', name: '肩甲骨まわし', part: '肩', note: '座ったままでもできる', care: true },
    { id: 'curl', name: 'ペットボトルで腕の曲げ伸ばし', part: '腕', note: '座って行うと腰が楽', care: true },
    { id: 'kneepush', name: 'ひざつき腕立て', part: '胸', note: '腰を反らさない範囲で', care: false },
    { id: 'squat', name: '椅子スクワット', part: '脚', note: '椅子に触れたら立ち上がる', care: false },
    { id: 'plank', name: 'ひざつきプランク', part: '腹', note: '10秒から', care: false },
  ],
  gym: [
    { id: 'chestpress', name: 'チェストプレス', part: '胸', note: '背もたれに体を預けて', care: true },
    { id: 'pulldown', name: 'ラットプルダウン', part: '背中', note: '軽い重さで動きを確認', care: true },
    { id: 'legext', name: 'レッグエクステンション', part: '脚', note: '反動を使わない', care: true },
    { id: 'shoulderp', name: 'ショルダープレス(マシン)', part: '肩', note: '腰を反らさない', care: false },
    { id: 'legpress', name: 'レッグプレス', part: '脚', note: '浅めの角度から', care: false },
    { id: 'row', name: 'シーテッドロー', part: '背中', note: '胸を張って引く', care: false },
  ],
};
export const PAIN_ADVICE = '痛みがあるときは運動を休んでください。強い痛みやしびれ、発熱があるとき、数日たっても良くならないときは、整形外科などの医療機関に相談してください。';
