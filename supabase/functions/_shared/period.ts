// period.ts:自動續訂的日期(一律臺北時間,整天以 0 時切)。跟資料庫的 _auto_end、_auto_charge_on 同一個算法。
//   錨點 A = 首期扣款成功時;a = A 的臺北日期。
//   第 n 期屆滿 E(n) = 「a 加 n 個月(該月沒有相當日取月底)」那一天 24 時(次日 0 時)。A 剛好是 0 時也照這個算。
//   第 n 期(n ≥ 2)的扣款日 C(n) = 「a 加 n−1 個月、取月底」那一天 = E(n−1) 的前一天。
//   建單封鎖:臺北 23:30–24:00 不建自動續訂的單(建單日與首期扣款日不要跨日)。
// 全部是純函式:輸入不合法回 null。

const TZ_MS = 8 * 3600e3;
const DAY_MS = 864e5;

type Ymd = { y: number; m: number; d: number };

function taipei(ms: number): Ymd & { hh: number; mi: number } {
  const t = new Date(ms + TZ_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), hh: t.getUTCHours(), mi: t.getUTCMinutes() };
}
function daysIn(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
// a 加 k 個月,沒有相當日取月底
function addMonths(a: Ymd, k: number): Ymd {
  const idx = a.m - 1 + k;
  const y = a.y + Math.floor(idx / 12), m = (idx % 12) + 1;
  return { y, m, d: Math.min(a.d, daysIn(y, m)) };
}
function midnightMs(p: Ymd): number {
  return Date.UTC(p.y, p.m - 1, p.d) - TZ_MS;
}
const two = (n: number) => String(n).padStart(2, '0');
function ymd(p: Ymd): string {
  return `${p.y}-${two(p.m)}-${two(p.d)}`;
}
function msOf(v: string | Date | number): number {
  const t = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : Date.parse(v);
  return Number.isFinite(t) ? t : NaN;
}

// 臺北日期的日(1–31)
export function chargeDay(now: Date | string | number): number | null {
  const t = msOf(now);
  return Number.isFinite(t) ? taipei(t).d : null;
}

// 臺北 23:30:00 起到 24:00 前:不建自動續訂的單
export function lateNight(now: Date | string | number): boolean {
  const t = msOf(now);
  if (!Number.isFinite(t)) return false;
  const p = taipei(t);
  return p.hh === 23 && p.mi >= 30;
}

// 第 n 期屆滿時點(ISO)
export function autoEnd(anchor: Date | string | number, n: number): string | null {
  const t = msOf(anchor);
  if (!Number.isFinite(t) || !Number.isInteger(n) || n < 1 || n > 1200) return null;
  return new Date(midnightMs(addMonths(taipei(t), n)) + DAY_MS).toISOString();
}

// 第 n 期(n ≥ 2)的扣款日('YYYY-MM-DD')
export function chargeOn(anchor: Date | string | number, n: number): string | null {
  const t = msOf(anchor);
  if (!Number.isFinite(t) || !Number.isInteger(n) || n < 2 || n > 1200) return null;
  return ymd(addMonths(taipei(t), n - 1));
}
