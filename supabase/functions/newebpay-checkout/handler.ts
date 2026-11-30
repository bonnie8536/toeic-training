// newebpay-checkout 的處理邏輯(不碰 Deno,測試用 Node 直接跑:node tools/test_newebpay.js)。
// 瀏覽器(已登入)送 {sku, mode, consents, version} → 檢查購買方式與勾選項目 → 查伺服器價格表 → 產生新的訂單編號 → 組好藍新表單欄位 →
// 用 service role 在資料庫建一筆待付款(newebpay_begin_checkout)→ 回 {action, fields, order_no},
// 瀏覽器再把 fields 用 <form method=post> 整頁送到 action(藍新付款頁)。
//
// 安全:
//   * 金額只看 _shared/products.ts,瀏覽器送來的任何金額都不用。
//   * HashKey、HashIV、商店代號只從 Supabase Secrets 讀(NEWEBPAY_HASH_KEY、NEWEBPAY_HASH_IV、NEWEBPAY_MERCHANT_ID),
//     不寫在程式裡、不印在 log、不回給瀏覽器。
//   * 單次購買只開信用卡一次付清(CREDIT = 1)。
//   * 自動續訂(mode = auto,AUTO_RENEW_OPEN 為 true 才收):只有月繳的學生、老師方案;回定期定額的兩個欄位
//     (MerchantID_、PostData_)與 PERIOD_GATEWAY,資料庫 newebpay_begin_subscription 建委託。
//     臺北 23:30–24:00 不建單(auto_late_night);送來的 charge_day 要等於現在的臺北日期(charge_day_changed);
//     帳號 Email 超過 50 字不建單(藍新的付款人 Email 必填、最多 50 字)。這幾種只回英文代碼。
//   * test10(站長 NT$10 測試)由資料庫檢查是不是站長,不是就擋。
//   * 開賣時間只看 Secret NEWEBPAY_SALES_START。沒設、空白或格式錯都當成還沒開賣;開賣前除了 test10 什麼都不賣,
//     正式、測試環境都一樣,回 409 {error: 'not_open', message}。
//   * 停賣的商品(products.ts 的 STOPPED_SKUS)任何時候都回 409 {error: 'not_on_sale', message}。
//   * 資料庫自己 raise 的訊息(P0001)回 409 {error: 'not_allowed', message: 原文}。
//   * 購買方式與勾選項目(checkAgreement):沒有 mode 這個鍵(舊頁面)409 page_old;mode 不對 400 mode_bad;
//     自動續訂沒開放 409 auto_not_open;項目不是剛好那一組 400 consent_missing;條款版本不同 409 version_changed。
//     資料庫 newebpay_begin_checkout 會再檢查一次(_paid_consent_ok),記下購買方式、排序過的項目、版本與伺服器時間。
// 錯誤回應都帶 message(給人看的中文);error 是代碼(not_open、not_allowed)或跟 message 相同的文字。

import { MPG_GATEWAY, PERIOD_GATEWAY, makeMpgFields, makePeriodFields, type Env } from '../_shared/newebpay.ts';
import { chargeDay, lateNight } from '../_shared/period.ts';
import { AUTO_RENEW_OPEN, CONSENT_ITEMS, CONSENT_VERSION, findProduct, type Product, type PurchaseMode } from '../_shared/products.ts';
import { getAuthUser, makeRpc, type FetchLike, type RestError } from '../_shared/supabase_rest.ts';
import { SITE as LIVE_SITE, SITE_ORIGINS } from '../_shared/site.ts';

// 網址集中在 _shared/site.ts:SITE 是付款後帶回的網站,兩個網域在搬家期間都放行
export const SITE = LIVE_SITE;
export const ALLOWED_ORIGINS: readonly string[] = Object.freeze([
  ...SITE_ORIGINS,
  'http://127.0.0.1:8754', // 本機預覽(.claude/launch.json 的 site)
  'http://localhost:8754',
]);
const MAX_BODY = 4096;
const MSG_LOGIN = '請先登入';
const MSG_SKU = '找不到這個方案，請重新整理頁面再試';
const MSG_PAGE_OLD = '購買頁面已更新，請重新整理頁面後再購買。';
const MSG_MODE = '請選擇購買方式。'; // 下面三句跟資料庫 newebpay_begin_checkout 擋下時同一句
const MSG_AUTO = '自動續訂尚未開放。';
const MSG_ITEMS = '請勾選全部應勾選之項目後再購買。';
const MSG_VERSION = '條款已更新，請重新整理頁面後再購買。';
const MSG_RETRY = '暫時無法建立付款，請稍後再試';
const MSG_NOT_OPEN = '目前還沒開放購買。'; // 跟資料庫 newebpay_begin_checkout 擋下時同一句
const MSG_NOT_ON_SALE = '這個方案目前不開放購買。'; // 同上
// 開始收費的時間:只從 Secret NEWEBPAY_SALES_START 讀(帶時區的 ISO 時間,例如 2026-12-10T21:00:00+08:00)。
// 沒有預設值:沒設、空白、格式錯都當成還沒開賣(只賣站長的 test10),不會因為忘了設就開賣。
// 資料庫 newebpay_begin_checkout 也有同一道檢查,兩邊的時間要一樣,不然以比較晚的那一個為準。
const SALES_START_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})$/;

export type Log = { info: (...a: unknown[]) => void; warn: (...a: unknown[]) => void; error: (...a: unknown[]) => void };
export type CheckoutDeps = {
  env: (name: string) => string | undefined;
  fetch: FetchLike;
  log?: Log;
  now?: () => Date;
  // 只給測試用:代替 products.ts 的 AUTO_RENEW_OPEN(index.ts 不傳,正式環境一律看常數)
  autoOpen?: boolean;
};

type Config = {
  env: Env;
  supabaseUrl: string;
  serviceKey: string;
  anonKey: string | null;
  merchantId: string;
  hashKey: string;
  hashIV: string;
  notifyUrl: string;
  returnUrl: string;
  salesStart: number | null; // null = 沒設或格式錯,當成還沒開賣
  salesStartBad: boolean;
};

class ConfigError extends Error {}

// 通知網址:預設是這支專案的 newebpay-notify 函式;NEWEBPAY_NOTIFY_URL 可以換成自己網域的短網址
// (藍新舊手冊寫網址欄位最多 50 字,Supabase 的函式網址約 69 字)。
// ReturnURL 一律是通知網址後面加 /return(兩個網址不能一樣,藍新手冊的規定)。
function notifyBase(supabaseUrl: string, override: string | undefined): string {
  const raw = (override ?? '').trim() || `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/newebpay-notify`;
  let u: URL;
  try { u = new URL(raw); } catch { throw new ConfigError('NEWEBPAY_NOTIFY_URL 不是有效網址'); }
  if (u.protocol !== 'https:' || u.port !== '' || u.search !== '' || u.hash !== '' || u.username || u.password) {
    throw new ConfigError('NEWEBPAY_NOTIFY_URL 要是 https、不帶 port、查詢字串或 #');
  }
  return u.href.replace(/\/+$/, '');
}

// 讀開賣時間。日期、時間要真的存在(2 月 30 日、24 點都不算),否則回 null
export function parseSalesStart(raw: string | undefined): number | null {
  const text = (raw ?? '').trim();
  const m = SALES_START_RE.exec(text);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1, 7).map((x) => Number(x ?? 0));
  const back = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d
    || back.getUTCHours() !== h || back.getUTCMinutes() !== mi || back.getUTCSeconds() !== s) return null;
  const at = Date.parse(text);
  return Number.isFinite(at) ? at : null;
}

function readConfig(env: (name: string) => string | undefined): Config {
  const get = (k: string) => (env(k) ?? '').trim();
  const missing = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'NEWEBPAY_ENV', 'NEWEBPAY_MERCHANT_ID',
    'NEWEBPAY_HASH_KEY', 'NEWEBPAY_HASH_IV'].filter((k) => !get(k));
  if (missing.length) throw new ConfigError('缺少設定:' + missing.join('、')); // 只列名稱,不列值
  const e = get('NEWEBPAY_ENV');
  if (e !== 'production' && e !== 'test') throw new ConfigError('NEWEBPAY_ENV 只能是 production 或 test');
  const hashKey = env('NEWEBPAY_HASH_KEY') as string;
  const hashIV = env('NEWEBPAY_HASH_IV') as string;
  if (new TextEncoder().encode(hashKey).length !== 32 || new TextEncoder().encode(hashIV).length !== 16) {
    throw new ConfigError('NEWEBPAY_HASH_KEY 要 32 字、NEWEBPAY_HASH_IV 要 16 字(請檢查有沒有多貼空白)');
  }
  const merchantId = get('NEWEBPAY_MERCHANT_ID');
  if (!/^[A-Za-z0-9]{1,15}$/.test(merchantId)) throw new ConfigError('NEWEBPAY_MERCHANT_ID 格式不對');
  const supabaseUrl = get('SUPABASE_URL');
  const notifyUrl = notifyBase(supabaseUrl, env('NEWEBPAY_NOTIFY_URL'));
  const startRaw = get('NEWEBPAY_SALES_START');
  const salesStart = parseSalesStart(startRaw);
  return {
    env: e, supabaseUrl, serviceKey: get('SUPABASE_SERVICE_ROLE_KEY'), anonKey: get('SUPABASE_ANON_KEY') || null,
    merchantId, hashKey, hashIV, notifyUrl, returnUrl: `${notifyUrl}/return`, salesStart,
    salesStartBad: startRaw !== '' && salesStart === null,
  };
}

// 訂單編號:S(正式)/ T(測試)+ 台灣時間 yyMMddHHmmss + 7 碼隨機大寫英數 = 20 碼
// (payments.merchant_trade_no 規定英數 20 碼以內;藍新同一商店不能重複,每次按付款都產生新的)
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' + '0123456789'; // 分兩段寫:原始碼掃描會把 32 字以上的英數串當成疑似金鑰
export function makeOrderNo(env: Env, now: Date): string {
  const t = new Date(now.getTime() + 8 * 3600 * 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const stamp = two(t.getUTCFullYear() % 100) + two(t.getUTCMonth() + 1) + two(t.getUTCDate())
    + two(t.getUTCHours()) + two(t.getUTCMinutes()) + two(t.getUTCSeconds());
  let rnd = '';
  while (rnd.length < 7) {
    const buf = new Uint8Array(16);
    globalThis.crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < 252 && rnd.length < 7) rnd += ALNUM[b % 36]; // 252 = 36 × 7,去掉尾巴避免偏差
    }
  }
  return (env === 'production' ? 'S' : 'T') + stamp + rnd;
}

// 「12 月 10 日開放購買。」:日期照台北時間(跟資料庫 newebpay_begin_checkout 的訊息同一句);沒設開賣時間就不寫日期
function notOpenMessage(start: number | null): string {
  if (start === null) return MSG_NOT_OPEN;
  const t = new Date(start + 8 * 3600 * 1000);
  return `${t.getUTCMonth() + 1} 月 ${t.getUTCDate()} 日開放購買。`;
}

function corsHeaders(origin: string | null): Record<string, string> {
  const h: Record<string, string> = { Vary: 'Origin' };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'authorization, x-client-info, apikey, content-type, x-region';
    h['Access-Control-Max-Age'] = '600';
  }
  return h;
}

// 一般錯誤:error 與 message 同一句;前端讀 message,舊版前端讀 error 也看得到同一句
function fail(status: number, message: string, origin: string | null, code?: string): Response {
  return json(status, { error: code ?? message, message }, origin);
}

function json(status: number, body: unknown, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export type Agreement = { mode: PurchaseMode; items: string[] };
type AgreementFail = { status: number; code: string; message: string };

// 勾選的項目:陣列、6 項以內、每項是小寫英文與底線、不重複,而且剛好是那個購買方式的必填組合
function itemsOk(mode: PurchaseMode, v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > 6) return null;
  if (!v.every((x) => typeof x === 'string' && /^[a-z_]{1,20}$/.test(x))) return null;
  const items = [...(v as string[])].sort();
  if (new Set(items).size !== items.length) return null;
  const want = [...CONSENT_ITEMS[mode]].sort();
  return items.length === want.length && items.every((x, i) => x === want[i]) ? items : null;
}

// 購買方式與勾選的同意。回 { ok, agreement } 或 { ok: false, 失敗的狀態碼、代碼、訊息 }
export function checkAgreement(body: Record<string, unknown>, autoOpen: boolean = AUTO_RENEW_OPEN):
  { ok: true; agreement: Agreement } | ({ ok: false } & AgreementFail) {
  const no = (status: number, code: string, message: string) => ({ ok: false as const, status, code, message });
  if (!Object.prototype.hasOwnProperty.call(body, 'mode')) return no(409, 'page_old', MSG_PAGE_OLD);
  const mode = body.mode;
  if (mode !== 'single' && mode !== 'auto') return no(400, 'mode_bad', MSG_MODE);
  if (mode === 'auto' && autoOpen !== true) return no(409, 'auto_not_open', MSG_AUTO);
  const items = itemsOk(mode, body.consents);
  if (!items) return no(400, 'consent_missing', MSG_ITEMS);
  if (body.version !== CONSENT_VERSION) return no(409, 'version_changed', MSG_VERSION);
  return { ok: true, agreement: { mode, items } };
}

function emailForNewebpay(email: string | null): string | undefined {
  if (!email || email.length > 50 || !/^[^\s@]+@[^\s@]+$/.test(email)) return undefined; // 不帶就讓買方在付款頁自己填
  return email;
}

// 最多讀 MAX_BODY 個位元組,不管 Content-Length 寫多少(分段傳送根本沒有這個標頭):
// 讀到超過就停下、取消剩下的串流,回 null。跟 newebpay-notify 的 readCapped 同一種做法。
async function readCapped(req: Request): Promise<Uint8Array | null> {
  const lenHeader = req.headers.get('content-length');
  if (lenHeader !== null && Number(lenHeader) > MAX_BODY) return null;
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY) {
      try { await reader.cancel(); } catch { /* 取消失敗也一樣拒絕 */ }
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.byteLength; }
  return out;
}

async function readBody(req: Request): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; status: number }> {
  const bytes = await readCapped(req);
  if (!bytes) return { ok: false, status: 413 };
  try {
    const b = JSON.parse(new TextDecoder().decode(bytes));
    if (!b || typeof b !== 'object' || Array.isArray(b)) return { ok: false, status: 400 };
    return { ok: true, body: b as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400 };
  }
}

export function createCheckoutHandler(deps: CheckoutDeps): (req: Request) => Promise<Response> {
  const log: Log = deps.log ?? console;
  const now = deps.now ?? (() => new Date());
  let warnedLength = false;
  let warnedStart = false;

  async function beginOnce(cfg: Config, userId: string, email: string | null, p: Product, ag: Agreement) {
    const orderNo = makeOrderNo(cfg.env, now());
    // 先組欄位、後建單:欄位有問題(例如設定錯)就不會在資料庫留下一筆永遠不會付的單
    const fields = await makeMpgFields({
      merchantId: cfg.merchantId, hashKey: cfg.hashKey, hashIV: cfg.hashIV,
      timeStamp: Math.floor(now().getTime() / 1000),
      order: {
        MerchantOrderNo: orderNo,
        Amt: p.amount,
        ItemDesc: p.desc,
        Email: emailForNewebpay(email),
        LoginType: 0,
        NotifyURL: cfg.notifyUrl,
        ReturnURL: cfg.returnUrl,
        ClientBackURL: `${SITE}/pay-result.html?back=1`, // 在付款頁按「返回商店」= 沒付款就回來
        CREDIT: 1, // 只開信用卡一次付清(2026-10-16 決定)
        TradeLimit: 900, // 付款頁 15 分鐘逾時
      },
    });
    const rpc = makeRpc({ url: cfg.supabaseUrl, key: cfg.serviceKey, fetch: deps.fetch });
    const { error } = await rpc('newebpay_begin_checkout', {
      p_user: userId, p_sku: p.sku, p_item: p.item, p_months: p.months, p_seats: p.seats, p_credits: p.credits,
      p_amount: p.amount, p_order_no: orderNo, p_env: cfg.env, p_consent: CONSENT_VERSION,
      p_mode: ag.mode, p_items: ag.items,
    });
    return { orderNo, fields, error };
  }

  // 自動續訂:組定期定額的兩個欄位(首期當下授權,之後每月 PeriodPoint 日扣款),再建委託、待付款與同意紀錄
  async function beginAuto(cfg: Config, userId: string, email: string, p: Product, ag: Agreement, day: number) {
    const orderNo = makeOrderNo(cfg.env, now());
    const fields = await makePeriodFields({
      merchantId: cfg.merchantId, hashKey: cfg.hashKey, hashIV: cfg.hashIV,
      timeStamp: Math.floor(now().getTime() / 1000),
      order: {
        MerOrderNo: orderNo, ProdDesc: p.autoDesc as string, PeriodAmt: p.amount, PeriodPoint: String(day).padStart(2, '0'),
        ReturnURL: `${cfg.notifyUrl}/period/return`, NotifyURL: `${cfg.notifyUrl}/period`,
        BackURL: `${SITE}/pay-result.html?back=1`, PayerEmail: email,
      },
    });
    const rpc = makeRpc({ url: cfg.supabaseUrl, key: cfg.serviceKey, fetch: deps.fetch });
    const { error } = await rpc('newebpay_begin_subscription', {
      p_user: userId, p_sku: p.sku, p_item: p.item, p_seats: p.seats, p_amount: p.amount, p_order_no: orderNo,
      p_env: cfg.env, p_consent: CONSENT_VERSION, p_items: ag.items, p_period_point: day,
    });
    return { orderNo, fields, error };
  }

  // 自動續訂建單前的檢查。回 null = 可以建單,否則回錯誤回應。
  // 送出的 charge_day(購買視窗同意框寫的「每月幾日」)要等於現在的臺北日期:不同就是視窗開著跨日了,要重看重勾。
  function autoBlock(p: Product, body: Record<string, unknown>, email: string | null, origin: string | null): Response | null {
    if (!p.autoDesc) return fail(400, MSG_SKU, origin, 'auto_sku_bad');
    const day = body.charge_day;
    if (!Number.isInteger(day) || (day as number) < 1 || (day as number) > 31) return fail(400, MSG_PAGE_OLD, origin, 'charge_day_missing');
    const t = now();
    if (lateNight(t)) return fail(409, 'auto_late_night', origin, 'auto_late_night');
    if (day !== chargeDay(t)) return fail(409, 'charge_day_changed', origin, 'charge_day_changed');
    if (!email || email.length > 50 || !/^[^\s@]+@[^\s@]+$/.test(email)) return fail(409, 'email_too_long', origin, 'email_too_long');
    return null;
  }

  return async function handle(req: Request): Promise<Response> {
    const origin = req.headers.get('origin');
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (req.method !== 'POST') return fail(405, 'method not allowed', origin);

    let cfg: Config;
    try {
      cfg = readConfig(deps.env);
    } catch (e) {
      log.error('newebpay-checkout: 設定有問題', e instanceof ConfigError ? e.message : 'unknown');
      return fail(500, MSG_RETRY, origin);
    }
    if (!warnedLength && (cfg.notifyUrl.length > 50 || cfg.returnUrl.length > 50)) {
      warnedLength = true;
      log.warn(`newebpay-checkout: NotifyURL/ReturnURL longer than 50 chars (${cfg.notifyUrl.length}/${cfg.returnUrl.length})`);
    }
    if (!warnedStart && cfg.salesStartBad) {
      warnedStart = true;
      log.warn('newebpay-checkout: NEWEBPAY_SALES_START 格式不對,當成還沒開賣(要寫成 2026-12-10T21:00:00+08:00 這種帶時區的時間)');
    }

    try {
      const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
      const apikey = cfg.anonKey || (req.headers.get('apikey') ?? '').trim() || cfg.serviceKey;
      const user = jwt ? await getAuthUser({ url: cfg.supabaseUrl, apikey, jwt, fetch: deps.fetch }) : null;
      if (!user) return fail(401, MSG_LOGIN, origin);

      const b = await readBody(req);
      if (!b.ok) return fail(b.status, b.status === 413 ? MSG_RETRY : MSG_SKU, origin);
      const p = findProduct(b.body.sku);
      if (!p) return fail(400, MSG_SKU, origin);
      const ag = checkAgreement(b.body, deps.autoOpen ?? AUTO_RENEW_OPEN);
      if (!ag.ok) return fail(ag.status, ag.message, origin, ag.code);
      // 停賣的商品任何時候都不建單(直接呼叫函式也一樣)
      if (!p.onSale) return fail(409, MSG_NOT_ON_SALE, origin, 'not_on_sale');
      // 開始收費前只有 test10 可以建單(是不是站長由資料庫判斷):函式部署後到開賣之間,
      // 不能有人從瀏覽器主控台直接呼叫、買到真的方案。沒設開賣時間就一直是開賣前。
      if (p.sku !== 'test10' && (cfg.salesStart === null || now().getTime() < cfg.salesStart)) {
        return fail(409, notOpenMessage(cfg.salesStart), origin, 'not_open');
      }

      if (ag.agreement.mode === 'auto') {
        const blocked = autoBlock(p, b.body, user.email, origin);
        if (blocked) return blocked;
        const day = b.body.charge_day as number;
        let a = await beginAuto(cfg, user.id, user.email as string, p, ag.agreement, day);
        if (a.error && a.error.code === '23505') a = await beginAuto(cfg, user.id, user.email as string, p, ag.agreement, day);
        if (a.error) return dbError(a.error, origin);
        log.info(`newebpay-checkout: ${a.orderNo} ${p.sku} auto created`);
        return json(200, { action: PERIOD_GATEWAY[cfg.env], fields: a.fields, order_no: a.orderNo }, origin);
      }

      let r = await beginOnce(cfg, user.id, user.email, p, ag.agreement);
      if (r.error && r.error.code === '23505') r = await beginOnce(cfg, user.id, user.email, p, ag.agreement); // 撞號:換編號重試一次
      if (r.error) return dbError(r.error, origin);
      log.info(`newebpay-checkout: ${r.orderNo} ${p.sku} created`);
      return json(200, { action: MPG_GATEWAY[cfg.env], fields: r.fields, order_no: r.orderNo }, origin);
    } catch (e) {
      log.error('newebpay-checkout: 例外', e instanceof Error ? e.message.slice(0, 200) : 'unknown');
      return fail(500, MSG_RETRY, origin);
    }
  };

  // 只把資料庫自己 raise 的中文訊息給使用者(例如「你的帳號已經可以使用，不需要購買這個方案。」、
  // 「一小時內有太多筆還沒完成的付款」);其他錯誤不外洩細節
  function dbError(err: RestError, origin: string | null): Response {
    if (err.code === 'P0001' && typeof err.message === 'string' && err.message.trim()) {
      return fail(409, err.message.trim().slice(0, 200), origin, 'not_allowed');
    }
    log.error('newebpay-checkout: 資料庫錯誤', err.status, err.code);
    return fail(500, MSG_RETRY, origin);
  }
}
