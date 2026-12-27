// 日付はすべて日本時間。「生活日」= 日本時間から区切り時刻ぶん戻した日付。
// 例: 区切り4時なら、1月2日 1:30 の夜食は「1月1日」の記録になる。
const H = 3600e3;
const JST = 9 * H;
const p2 = (n) => String(n).padStart(2, '0');

export const jst = (ts) => new Date(ts + JST); // getUTC* で日本時間の値を読む
export const lifeDay = (ts, boundary = 4) => new Date(ts + JST - boundary * H).toISOString().slice(0, 10);
const utc = (day) => Date.parse(day + 'T00:00:00Z');
export const addDays = (day, n) => new Date(utc(day) + n * 24 * H).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / (24 * H));
export const dow = (day) => new Date(utc(day)).getUTCDay();
export const DOW = ['日', '月', '火', '水', '木', '金', '土'];
export const hm = (ts) => { const d = jst(ts); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };

/** 生活日と時刻から実時刻を復元。区切りより前の時刻は翌暦日の深夜とみなす。 */
export function atOf(day, time, boundary = 4) {
  const [h, m] = time.split(':').map(Number);
  return utc(day) - JST + (h * 60 + m) * 60e3 + (h < boundary ? 24 * H : 0);
}
export function fmtDay(day, style = 'md') {
  const [y, m, d] = day.split('-').map(Number);
  if (style === 'full') return `${y}年${m}月${d}日（${DOW[dow(day)]}）`;
  if (style === 'mdw') return `${m}月${d}日（${DOW[dow(day)]}）`;
  if (style === 'short') return `${m}/${d}`;
  return `${m}月${d}日`;
}
/** 深夜0〜区切り時刻を 24:30 のように見せる(夜食の時刻感覚に合わせる)。 */
export function hmLate(ts, boundary = 4) {
  const d = jst(ts); const h = d.getUTCHours();
  return `${h < boundary ? h + 24 : h}:${p2(d.getUTCMinutes())}`;
}
export function ago(ms) {
  const m = Math.max(0, Math.floor(ms / 60e3));
  if (m < 60) return { h: 0, m, text: `${m}分` };
  return { h: Math.floor(m / 60), m: m % 60, text: `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ''}` };
}
export const validDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(utc(d)) && new Date(utc(d)).toISOString().slice(0, 10) === d;
