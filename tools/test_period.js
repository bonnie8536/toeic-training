/* 自動續訂(信用卡定期定額)的 Edge Function 測試(不連網路、不碰資料庫、不需要 Deno)。
   1. _shared/period.ts:期間屆滿、扣款日、建單封鎖時段(臺北時間)
   2. _shared/newebpay.ts:makePeriodFields、parsePeriodNotify、parsePayTime(YmdHis)、小寫 status/result、
      修改委託狀態與委託單查詢兩支(只在這裡被呼叫)
   3. newebpay-checkout 的自動續訂路徑:自動續訂打開時一定是定期定額的表單,不能變成一次付清
   4. newebpay-notify 的 period、period/return 路徑
   金鑰一律是這裡當場產生的假值;藍新的回應都用假金鑰加密的假資料。用法:node tools/test_period.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');

process.removeAllListeners('warning');
process.on('warning', (w) => { if (w.code !== 'MODULE_TYPELESS_PACKAGE_JSON') console.warn(w); });

const REPO = path.join(__dirname, '..');
const FN = path.join(REPO, 'supabase', 'functions');
const V = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'newebpay.vectors.json'), 'utf8'));
const imp = (rel) => import(require('url').pathToFileURL(path.join(FN, rel)).href);
const LIB = imp('_shared/newebpay.ts');
const PER = imp('_shared/period.ts');
const PROD_MOD = imp('_shared/products.ts');
const CHECKOUT = imp('newebpay-checkout/handler.ts');
const NOTIFY = imp('newebpay-notify/handler.ts');

/* 當場產生的假金鑰(32、16 個英數字) */
const rnd = (n) => nodeCrypto.randomBytes(n).toString('base64').replace(/[^A-Za-z0-9]/g, '').padEnd(n, 'x').slice(0, n);
const HK = rnd(32), HI = rnd(16);
const MID = 'MS' + '0'.repeat(9) + '1';
const KEYS = { merchantId: MID, hashKey: HK, hashIV: HI };
const ORDER = 'S261201101500ABCDEFG';

const SB_URL = 'https://abcdefghijklmnopqrst.supabase.co';
const SERVICE_KEY = 'service-role-key-for-tests-only';
const USER_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.c2lnbmF0dXJl';
const USER = { id: '3f2b8c1e-7d4a-4b9e-9c21-5a6e8f0d1b72', email: 'student@example.com' };
const CV = /export const CONSENT_VERSION = '([^']+)';/.exec(fs.readFileSync(path.join(FN, '_shared', 'products.ts'), 'utf8'))[1];
const AUTO_ITEMS = ['terms', 'exclusion_auto', 'auto_renew', 'age_auto'];
const SINGLE_ITEMS = ['terms', 'exclusion_single', 'age_single'];
const SITE = (() => {
  const src = fs.readFileSync(path.join(FN, '_shared', 'site.ts'), 'utf8');
  const m = (re) => re.exec(src)[1];
  return m(/export const LIVE: 'old' \| 'new' = '(old|new)';/) === 'new' ? m(/export const NEW_SITE = '([^']+)';/) : m(/export const OLD_SITE = '([^']+)';/);
})();

function baseEnv(over = {}) {
  return { SUPABASE_URL: SB_URL, SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY, SUPABASE_ANON_KEY: 'anon-k', NEWEBPAY_ENV: 'production',
    NEWEBPAY_MERCHANT_ID: MID, NEWEBPAY_HASH_KEY: HK, NEWEBPAY_HASH_IV: HI, NEWEBPAY_SALES_START: '2026-11-01T00:00:00+08:00', ...over };
}
function fakeSupabase({ user = USER, rpcReply } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const u = new URL(url);
    calls.push({ path: u.pathname, body: init.body ? JSON.parse(init.body) : null });
    if (u.pathname === '/auth/v1/user') return new Response(JSON.stringify(user), { status: 200 });
    const m = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(u.pathname);
    if (m) {
      const r = rpcReply ? rpcReply(m[1], JSON.parse(init.body)) : null;
      const rr = r || { status: 200, body: { outcome: 'ok' } };
      return new Response(JSON.stringify(rr.body), { status: rr.status });
    }
    return new Response('nf', { status: 404 });
  };
  return { fetch, calls, rpc: (fn) => calls.filter((c) => c.path === `/rest/v1/rpc/${fn}`) };
}
const makeLog = () => { const lines = []; const rec = (l) => (...a) => lines.push(l + ' ' + a.join(' ')); return { lines, info: rec('info'), warn: rec('warn'), error: rec('error') }; };

async function checkout({ env = baseEnv(), sb = fakeSupabase(), now, autoOpen } = {}) {
  const { createCheckoutHandler } = await CHECKOUT;
  return { h: createCheckoutHandler({ env: (k) => env[k], fetch: sb.fetch, log: makeLog(), now: () => now, autoOpen }), sb };
}
const req = (body) => new Request(`${SB_URL}/functions/v1/newebpay-checkout`, { method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${USER_JWT}`, Origin: SITE }, body: JSON.stringify(body) });
const AUTO = (over = {}) => ({ sku: 'student_month', mode: 'auto', consents: AUTO_ITEMS, version: CV, ...over });
const T = (s) => new Date(s);
const decrypt = async (hex) => { const { aesDecryptHex } = await LIB; return new URLSearchParams(await aesDecryptHex(hex, HK, HI)); };

/* 假藍新:把 JSON 用假金鑰加密成 Period */
async function periodBody(obj, { keys = KEYS, extra = {} } = {}) {
  const { aesEncryptHex } = await LIB;
  return new URLSearchParams({ Period: await aesEncryptHex(JSON.stringify(obj), keys.hashKey, keys.hashIV, { blockSize: 16 }), ...extra });
}
const created = (over = {}, status = 'SUCCESS') => ({ Status: status, Message: '委託單成立，且首次授權成功',
  Result: { MerchantID: MID, MerchantOrderNo: ORDER, PeriodType: 'M', PeriodAmt: '199', AuthTimes: 12,
    DateArray: '2026-12-01,2027-01-01,2027-02-01', TradeNo: '26120110150012345', AuthCode: '230297', RespondCode: '00',
    AuthTime: '20261201101530', CardNo: '400022******1111', EscrowBank: 'HNCB', AuthBank: 'KGI', PeriodNo: 'P261201101530aMDNWZ',
    PaymentMethod: 'CREDIT', ...over } });
const charge = (over = {}, status = 'SUCCESS') => ({ Status: status, Message: '授權成功',
  Result: { RespondCode: '00', MerchantID: MID, MerchantOrderNo: ORDER, OrderNo: ORDER + '_2', TradeNo: '27010107181712345',
    AuthDate: '2027-01-01 07:18:17', TotalTimes: '12', AlreadyTimes: 2, AuthAmt: 199, AuthCode: '123456', EscrowBank: 'HNCB',
    AuthBank: 'KGI', NextAuthDate: '2027-02-01', PeriodNo: 'P261201101530aMDNWZ', ...over } });

// ---------- 1. 日期 ----------

test('期間與扣款日:四個錨點各算 13 期,扣款日是前一期屆滿的前一天', async () => {
  const { autoEnd, chargeOn } = await PER;
  const tp = (iso) => { const d = new Date(Date.parse(iso) + 8 * 3600e3); return d.toISOString().slice(0, 10) + (d.getUTCHours() ? ' ' + d.getUTCHours() : ''); };
  const rows = [
    ['2027-01-31T10:00:00+08:00', '2027-03-01', '2027-02-28', '2027-04-01', '2027-03-31', '2028-02-01', '2028-03-01'],
    ['2028-02-29T09:00:00+08:00', '2028-03-30', '2028-03-29', '2028-04-30', '2028-04-29', '2029-03-01', '2029-03-30'],
    ['2026-12-31T23:59:00+08:00', '2027-02-01', '2027-01-31', '2027-03-01', '2027-02-28', '2028-01-01', '2028-02-01'],
    ['2027-03-01T00:00:00+08:00', '2027-04-02', '2027-04-01', '2027-05-02', '2027-05-01', '2028-03-02', '2028-04-02'],
  ];
  for (const [a, e1, c2, e2, c3, e12, e13] of rows) {
    assert.equal(tp(autoEnd(a, 1)), e1, a + ' E1');
    assert.equal(chargeOn(a, 2), c2, a + ' C2');
    assert.equal(tp(autoEnd(a, 2)), e2, a + ' E2');
    assert.equal(chargeOn(a, 3), c3, a + ' C3');
    assert.equal(tp(autoEnd(a, 12)), e12, a + ' E12');
    assert.equal(tp(autoEnd(a, 13)), e13, a + ' E13');
    for (let n = 2; n <= 13; n++) {
      const prev = new Date(Date.parse(autoEnd(a, n - 1)) + 8 * 3600e3 - 1).toISOString().slice(0, 10);
      assert.equal(chargeOn(a, n), prev, a + ' C' + n);
    }
  }
  assert.equal(autoEnd('x', 1), null);
  assert.equal(autoEnd('2027-01-01T00:00:00Z', 0), null);
  assert.equal(chargeOn('2027-01-01T00:00:00Z', 1), null);
});

test('建單封鎖時段:臺北 23:29:59 放行、23:30:00 到 23:59:59 擋、0 時放行;扣款日用臺北日期', async () => {
  const { lateNight, chargeDay } = await PER;
  assert.equal(lateNight(T('2026-12-01T15:29:59Z')), false);
  assert.equal(lateNight(T('2026-12-01T15:30:00Z')), true);
  assert.equal(lateNight(T('2026-12-01T15:59:59Z')), true);
  assert.equal(lateNight(T('2026-12-01T16:00:00Z')), false);
  assert.equal(chargeDay(T('2026-12-01T15:30:00Z')), 1);
  assert.equal(chargeDay(T('2026-12-01T16:01:00Z')), 2);
  assert.equal(chargeDay(T('2026-12-31T23:30:00Z')), 1);
});

// ---------- 2. 加解密與通知 ----------

test('makePeriodFields:欄位表每一欄;PostData_ 用 16 位元組補齊', async () => {
  const { makePeriodFields, PERIOD_BLOCK } = await LIB;
  const f = await makePeriodFields({ ...KEYS, timeStamp: 1764555300, order: { MerOrderNo: ORDER, ProdDesc: '衝衝英文 學生方案 每月自動續訂',
    PeriodAmt: 199, PeriodPoint: '01', ReturnURL: SB_URL + '/functions/v1/newebpay-notify/period/return',
    NotifyURL: SB_URL + '/functions/v1/newebpay-notify/period', BackURL: SITE + '/pay-result.html?back=1', PayerEmail: 'a@b.c' } });
  assert.deepEqual(Object.keys(f), ['MerchantID_', 'PostData_']);
  assert.equal(f.MerchantID_, MID);
  assert.equal(PERIOD_BLOCK, 16);
  assert.equal(f.PostData_.length % 32, 0);
  const p = await decrypt(f.PostData_);
  assert.deepEqual([...p.keys()], ['RespondType', 'TimeStamp', 'Version', 'MerOrderNo', 'ProdDesc', 'PeriodAmt', 'PeriodType', 'PeriodPoint',
    'PeriodStartType', 'PeriodTimes', 'ReturnURL', 'NotifyURL', 'BackURL', 'PayerEmail', 'EmailModify', 'PaymentInfo', 'OrderInfo']);
  const want = { RespondType: 'JSON', TimeStamp: '1764555300', Version: '1.5', MerOrderNo: ORDER, ProdDesc: '衝衝英文 學生方案 每月自動續訂',
    PeriodAmt: '199', PeriodType: 'M', PeriodPoint: '01', PeriodStartType: '2', PeriodTimes: '99', PayerEmail: 'a@b.c',
    EmailModify: '0', PaymentInfo: 'N', OrderInfo: 'N' };
  for (const [k, v] of Object.entries(want)) assert.equal(p.get(k), v, k);
  for (const k of ['LangType', 'PeriodFirstdate', 'PeriodMemo', 'MerchantID', 'TradeSha', 'CREDIT']) assert.equal(p.has(k), false, k);
});

test('makePeriodFields:品名有符號、網址超過 100 字、Email 超過 50 字、扣款日不對都丟錯', async () => {
  const { makePeriodFields } = await LIB;
  const base = { MerOrderNo: ORDER, ProdDesc: '衝衝英文 學生方案 每月自動續訂', PeriodAmt: 199, PeriodPoint: '01',
    ReturnURL: 'https://x.co/r', NotifyURL: 'https://x.co/n', BackURL: 'https://x.co/b', PayerEmail: 'a@b.c' };
  const bad = async (o) => assert.rejects(makePeriodFields({ ...KEYS, order: { ...base, ...o } }));
  await bad({ ProdDesc: '學生方案（一個月）' });
  await bad({ ProdDesc: 'a-b' });
  await bad({ NotifyURL: 'https://x.co/' + 'a'.repeat(100) });
  await bad({ PayerEmail: 'a'.repeat(45) + '@b.com' });
  await bad({ PeriodPoint: '1' });
  await bad({ PeriodPoint: '32' });
  await bad({ MerOrderNo: 'x' });
  await bad({ PeriodAmt: 0 });
});

test('藍新手冊的公開範例(建立委託回傳):解得開,分成 created;不是我們的商店代號就不收', async () => {
  const { parsePeriodNotify } = await LIB;
  const v = V.ndnp_104;
  const keys = { merchantId: 'TEK1682407426', hashKey: v.hashKey, hashIV: v.hashIV };
  // 範例的訂單編號不是本站格式:只驗解密與分類到格式那一步
  const r = await parsePeriodNotify({ Period: v.createResponse }, keys);
  assert.equal(r.error, 'no_order');
  const other = await parsePeriodNotify({ Period: v.createResponse }, { ...keys, merchantId: 'MS1' });
  assert.equal(other.error, 'merchant_mismatch');
});

test('parsePeriodNotify:created、charge 分得出來;一次付清的 TradeInfo、我們的 PostData_、別的商店、缺 PeriodNo、帶請求欄位都拒絕', async () => {
  const { parsePeriodNotify, periodSuccess, makePeriodFields, aesEncryptHex } = await LIB;
  const p = async (obj) => parsePeriodNotify(await periodBody(obj), KEYS);
  const c = await p(created());
  assert.equal(c.ok, true); assert.equal(c.kind, 'created'); assert.equal(periodSuccess(c), true);
  const g = await p(charge());
  assert.equal(g.kind, 'charge'); assert.equal(periodSuccess(g), true);
  assert.equal(periodSuccess(await p(charge({ RespondCode: '0000' }))), true);
  assert.equal(periodSuccess(await p(charge({ RespondCode: '05' }))), false);
  assert.equal(periodSuccess(await p(charge({}, 'TRA10061'))), false);
  // 一次付清的結果(只有 MerchantOrderNo,沒有 PeriodNo)
  const mpg = { Status: 'SUCCESS', Result: { MerchantID: MID, MerchantOrderNo: ORDER, Amt: 199, TradeNo: '1', PayTime: '2026-12-01 10:00:00' } };
  assert.equal((await p(mpg)).error, 'unknown_kind');
  // 我們自己的 PostData_(query string)
  const own = await makePeriodFields({ ...KEYS, order: { MerOrderNo: ORDER, ProdDesc: 'x', PeriodAmt: 1, PeriodPoint: '01',
    ReturnURL: 'https://x.co/r', NotifyURL: 'https://x.co/n', BackURL: 'https://x.co/b', PayerEmail: 'a@b.c' } });
  assert.equal((await parsePeriodNotify({ Period: own.PostData_ }, KEYS)).error, 'bad_payload');
  // 請求欄位包成 JSON 也擋
  assert.equal((await p(created({ NotifyURL: 'https://x.co/n' }))).error, 'request_echo');
  assert.equal((await p(created({ MerchantID: 'MS2' }))).error, 'merchant_mismatch');
  assert.equal((await p(charge({ PeriodNo: undefined }))).error, 'unknown_kind');
  assert.equal((await p({ Result: charge().Result })).error, 'no_status');
  // 別的金鑰
  const other = { ...KEYS, hashKey: rnd(32) };
  assert.equal((await parsePeriodNotify(await periodBody(created(), { keys: other }), KEYS)).ok, false);
  // 沒有 Period、不是 hex、太長
  assert.equal((await parsePeriodNotify(new URLSearchParams({ TradeInfo: 'ab' }), KEYS)).error, 'missing_fields');
  assert.equal((await parsePeriodNotify({ Period: 'zz' }, KEYS)).error, 'bad_period');
  assert.equal((await parsePeriodNotify({ Period: 'ab'.repeat(9000) }, KEYS)).error, 'bad_period');
  const plainBad = await aesEncryptHex('{"Status":"SUCCESS","Result":5}', HK, HI, { blockSize: 16 });
  assert.equal((await parsePeriodNotify({ Period: plainBad }, KEYS)).error, 'bad_payload');
});

test('小寫 status/result 也能讀(委託單查詢);parsePeriodTime 收 YmdHis,不收不存在的日期;一次付清的 parsePayTime 照舊不收 YmdHis', async () => {
  const { parsePeriodQuery, parsePeriodTime: parsePayTime, parsePayTime: mpgTime, aesEncryptHex } = await LIB;
  assert.equal(mpgTime('20231115153213'), null);
  const hex = await aesEncryptHex(JSON.stringify({ status: 'SUCCESS', message: 'ok', result: { MerchantID: MID, PeriodNo: 'P1', AlreadyTimes: 3 } }), HK, HI, { blockSize: 16 });
  const q = await parsePeriodQuery(hex, KEYS);
  assert.equal(q.ok, true); assert.equal(q.result.AlreadyTimes, 3);
  assert.equal(parsePayTime('20231115153213'), '2023-11-15T15:32:13+08:00');
  assert.equal(parsePayTime('2022-06-24 07:18:17'), '2022-06-24T07:18:17+08:00');
  assert.equal(parsePayTime('20230230101010'), null);
  assert.equal(parsePayTime('20231115253213'), null);
  assert.equal(parsePayTime('2023111515321'), null);
});

test('修改委託狀態與委託單查詢:欄位對;只在測試裡被呼叫,沒有任何函式引用', async () => {
  const { makeAlterStatusFields, makePeriodQueryFields } = await LIB;
  const a = await makeAlterStatusFields({ ...KEYS, merOrderNo: ORDER, periodNo: 'P261201101530aMDNWZ', timeStamp: 1 });
  const ap = await decrypt(a.PostData_);
  assert.equal(ap.get('AlterType'), 'terminate'); assert.equal(ap.get('Version'), '1.0'); assert.equal(ap.get('PeriodNo'), 'P261201101530aMDNWZ');
  const q = await makePeriodQueryFields({ ...KEYS, merOrderNo: ORDER, periodNo: 'P1', version: '1.0', timeStamp: 1 });
  assert.equal((await decrypt(q.PostData_)).get('MerOrderNo'), ORDER);
  await assert.rejects(makePeriodQueryFields({ ...KEYS, merOrderNo: ORDER, periodNo: 'P1', version: '' }));
  for (const d of fs.readdirSync(FN).filter((x) => x !== '_shared')) {
    for (const f of fs.readdirSync(path.join(FN, d))) {
      const src = fs.readFileSync(path.join(FN, d, f), 'utf8');
      assert.equal(/makeAlterStatusFields|makePeriodQueryFields|parsePeriodQuery|PERIOD_ALTER_URL/.test(src), false, d + '/' + f);
    }
  }
});

test('價格表:自動續訂的品名只有月繳的學生、老師方案有,而且只用中文、英文、數字、空格、底線', async () => {
  const { PRODUCTS } = await PROD_MOD;
  const got = Object.fromEntries([...PRODUCTS.values()].filter((p) => p.autoDesc).map((p) => [p.sku, p.autoDesc]));
  assert.deepEqual(got, { student_month: '衝衝英文 學生方案 每月自動續訂', teacher10_month: '衝衝英文 老師方案 10位以內 每月自動續訂',
    teacher30_month: '衝衝英文 老師方案 30位以內 每月自動續訂', teacher60_month: '衝衝英文 老師方案 60位以內 每月自動續訂' });
});

// ---------- 3. checkout 的自動續訂路徑 ----------

const DAY_NOW = T('2026-12-01T02:15:00Z'); // 臺北 2026-12-01 10:15

test('自動續訂打開時:mode auto 回定期定額的網址與兩個欄位,絕不是一次付清', async () => {
  const { h, sb } = await checkout({ now: DAY_NOW, autoOpen: true });
  const r = await h(req(AUTO({ charge_day: 1 })));
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.action, 'https://core.newebpay.com/MPG/period');
  assert.notEqual(j.action, 'https://core.newebpay.com/MPG/mpg_gateway');
  assert.deepEqual(Object.keys(j.fields).sort(), ['MerchantID_', 'PostData_']);
  const p = await decrypt(j.fields.PostData_);
  assert.equal(p.has('CREDIT'), false);
  assert.equal(p.get('PeriodAmt'), '199');
  assert.equal(p.get('PeriodPoint'), '01');
  assert.equal(p.get('MerOrderNo'), j.order_no);
  assert.equal(p.get('PayerEmail'), USER.email);
  assert.equal(p.get('NotifyURL'), `${SB_URL}/functions/v1/newebpay-notify/period`);
  assert.equal(p.get('ReturnURL'), `${SB_URL}/functions/v1/newebpay-notify/period/return`);
  assert.equal(p.get('BackURL'), `${SITE}/pay-result.html?back=1`);
  assert.equal(sb.rpc('newebpay_begin_checkout').length, 0);
  const b = sb.rpc('newebpay_begin_subscription');
  assert.equal(b.length, 1);
  assert.deepEqual(b[0].body, { p_user: USER.id, p_sku: 'student_month', p_item: 'student', p_seats: null, p_amount: 199,
    p_order_no: j.order_no, p_env: 'production', p_consent: CV, p_items: [...AUTO_ITEMS].sort(), p_period_point: 1 });
  const t = await (await checkout({ env: baseEnv({ NEWEBPAY_ENV: 'test' }), now: DAY_NOW, autoOpen: true })).h(req(AUTO({ sku: 'teacher30_month', charge_day: 1 })));
  const tj = await t.json();
  assert.equal(tj.action, 'https://ccore.newebpay.com/MPG/period');
  assert.equal((await decrypt(tj.fields.PostData_)).get('ProdDesc'), '衝衝英文 老師方案 30位以內 每月自動續訂');
});

test('自動續訂沒打開(現在的常數):auto 回 409 auto_not_open,不建單', async () => {
  const { AUTO_RENEW_OPEN } = await PROD_MOD;
  assert.equal(AUTO_RENEW_OPEN, false);
  const { h, sb } = await checkout({ now: DAY_NOW });
  const r = await h(req(AUTO({ charge_day: 1 })));
  assert.equal(r.status, 409);
  assert.deepEqual(await r.json(), { error: 'auto_not_open', message: '自動續訂尚未開放。' });
  assert.equal(sb.calls.filter((c) => c.path.startsWith('/rest/')).length, 0);
});

test('臺北 23:30–24:00 擋;charge_day 缺 400、跟臺北日期不同 409,都不建單;單次購買不看 charge_day', async () => {
  const run = async (now, body) => { const { h, sb } = await checkout({ now: T(now), autoOpen: true }); const r = await h(req(body)); return { r, n: sb.rpc('newebpay_begin_subscription').length, sb }; };
  let x = await run('2026-12-01T15:29:59Z', AUTO({ charge_day: 1 }));
  assert.equal(x.r.status, 200); assert.equal(x.n, 1);
  x = await run('2026-12-01T15:30:00Z', AUTO({ charge_day: 1 }));
  assert.equal(x.r.status, 409); assert.equal((await x.r.json()).error, 'auto_late_night'); assert.equal(x.n, 0);
  x = await run('2026-12-01T15:59:00Z', AUTO({ charge_day: 1 }));   // 臺北 23:59
  assert.equal(x.r.status, 409); assert.equal(x.n, 0);
  x = await run('2026-12-01T16:01:00Z', AUTO({ charge_day: 1 }));   // 臺北隔天 0:01,畫面寫的是 1 日
  assert.equal(x.r.status, 409); assert.equal((await x.r.json()).error, 'charge_day_changed'); assert.equal(x.n, 0);
  x = await run('2026-12-01T16:01:00Z', AUTO({ charge_day: 2 }));
  assert.equal(x.r.status, 200);
  for (const cd of [undefined, 0, 32, '1', 1.5]) {
    x = await run('2026-12-01T02:00:00Z', AUTO({ charge_day: cd }));
    assert.equal(x.r.status, 400, String(cd)); assert.equal((await x.r.json()).error, 'charge_day_missing'); assert.equal(x.n, 0);
  }
  // 單次購買:23:45 照樣建單,欄位跟原本一樣是一次付清
  x = await run('2026-12-01T15:45:00Z', { sku: 'student_month', mode: 'single', consents: SINGLE_ITEMS, version: CV, charge_day: 9 });
  assert.equal(x.r.status, 200);
  const j = await x.r.json();
  assert.equal(j.action, 'https://core.newebpay.com/MPG/mpg_gateway');
  assert.deepEqual(Object.keys(j.fields).sort(), ['MerchantID', 'TradeInfo', 'TradeSha', 'Version']);
  assert.equal(x.sb.rpc('newebpay_begin_checkout').length, 1);
  assert.equal('p_charge_day' in x.sb.rpc('newebpay_begin_checkout')[0].body, false);
});

test('自動續訂:年繳、寫作批改、站長測試不能選;Email 超過 50 字不建單;資料庫擋下的訊息照回', async () => {
  for (const sku of ['student_year', 'test10']) {
    const { h, sb } = await checkout({ now: DAY_NOW, autoOpen: true });
    const r = await h(req(AUTO({ sku, charge_day: 1 })));
    assert.ok(r.status === 400 || r.status === 409, sku);
    assert.equal(sb.rpc('newebpay_begin_subscription').length, 0, sku);
  }
  const long = { ...USER, email: 'a'.repeat(45) + '@b.com' };
  const { h, sb } = await checkout({ now: DAY_NOW, autoOpen: true, sb: fakeSupabase({ user: long }) });
  const r = await h(req(AUTO({ charge_day: 1 })));
  assert.equal(r.status, 409); assert.equal((await r.json()).error, 'email_too_long'); assert.equal(sb.rpc('newebpay_begin_subscription').length, 0);
  const sb2 = fakeSupabase({ rpcReply: (fn) => (fn === 'newebpay_begin_subscription' ? { status: 400, body: { code: 'P0001', message: '已有自動續訂中之學生方案。' } } : null) });
  const d = await (await checkout({ now: DAY_NOW, autoOpen: true, sb: sb2 })).h(req(AUTO({ charge_day: 1 })));
  assert.equal(d.status, 409);
  assert.deepEqual(await d.json(), { error: 'not_allowed', message: '已有自動續訂中之學生方案。' });
});

// ---------- 4. notify 的 period 路徑 ----------

async function notify({ sb = fakeSupabase(), env = baseEnv(), now = T('2026-12-01T02:16:00Z') } = {}) {
  const { createNotifyHandler } = await NOTIFY;
  const log = makeLog();
  return { h: createNotifyHandler({ env: (k) => env[k], fetch: sb.fetch, log, now: () => now }), sb, log };
}
const nreq = (body, { p = '/functions/v1/newebpay-notify/period', method = 'POST', type } = {}) => {
  const init = { method };
  if (method === 'POST') {
    if (body instanceof FormData) init.body = body;
    else { init.body = String(body); init.headers = { 'Content-Type': type || 'application/x-www-form-urlencoded' }; }
  }
  return new Request(SB_URL + p, init);
};

test('period:委託建立 → newebpay_period_created,參數正確、卡號只留後四碼;每期 → newebpay_period_charged', async () => {
  const { h, sb, log } = await notify();
  const r = await h(nreq(await periodBody(created())));
  assert.equal(r.status, 200); assert.equal(await r.text(), 'OK');
  const c = sb.rpc('newebpay_period_created');
  assert.equal(c.length, 1);
  const b = c[0].body;
  assert.equal(b.p_order_no, ORDER); assert.equal(b.p_ok, true); assert.equal(b.p_code, '00');
  assert.equal(b.p_period_no, 'P261201101530aMDNWZ'); assert.equal(b.p_auth_times, 12);
  assert.deepEqual(b.p_date_array, ['2026-12-01', '2027-01-01', '2027-02-01']);
  assert.equal(b.p_trade_no, '26120110150012345'); assert.equal(b.p_auth_at, '2026-12-01T10:15:30+08:00');
  assert.equal(b.p_amount, 199); assert.equal(b.p_card4, '1111'); assert.equal(b.p_source, 'period_notify');
  assert.equal(JSON.stringify(b.p_payload).includes('400022'), false);
  assert.equal('CardNo' in b.p_payload, false);
  assert.equal(b.p_payload.time_suspect, false);
  const all = log.lines.join('\n');
  assert.equal(all.includes(HK) || all.includes(HI) || all.includes('student@example.com'), false);

  const { h: h2, sb: sb2 } = await notify({ now: T('2027-01-01T00:00:00Z') });
  assert.equal((await h2(nreq(await periodBody(charge())))).status, 200);
  const g = sb2.rpc('newebpay_period_charged')[0].body;
  assert.deepEqual({ ...g, p_payload: undefined }, { p_order_no: ORDER, p_ok: true, p_code: '00', p_period_no: 'P261201101530aMDNWZ',
    p_seq: 2, p_trade_no: '27010107181712345', p_auth_at: '2027-01-01T07:18:17+08:00', p_amount: 199, p_next_on: '2027-02-01',
    p_total: 12, p_payload: undefined, p_source: 'period_notify' });
});

test('period:失敗通知 p_ok false;授權時間比收到晚或早超過 6 小時改用收到時間並標記', async () => {
  const { h, sb } = await notify({ now: T('2027-01-01T00:00:00Z') });
  await h(nreq(await periodBody(charge({ RespondCode: '05' }, 'TRA10061'))));
  const f = sb.rpc('newebpay_period_charged')[0].body;
  assert.equal(f.p_ok, false); assert.equal(f.p_code, '05');
  const { h: h2, sb: sb2 } = await notify({ now: T('2027-01-01T00:00:00Z') });   // 臺北 08:00
  await h2(nreq(await periodBody(charge({ AuthDate: '2027-01-01 19:18:17' }))));
  const s = sb2.rpc('newebpay_period_charged')[0].body;
  assert.equal(s.p_auth_at, '2027-01-01T00:00:00.000Z'); assert.equal(s.p_payload.time_suspect, true);
});

test('period:urlencoded 與 multipart 都收;超過 64 KB 413;其他格式 415;GET 405;驗不過 400 不呼叫資料庫', async () => {
  const body = await periodBody(charge());
  const fd = new FormData(); fd.append('Period', body.get('Period'));
  const { h, sb } = await notify();
  assert.equal((await h(nreq(fd))).status, 200);
  assert.equal(sb.rpc('newebpay_period_charged').length, 1);
  const big = new URLSearchParams({ Period: 'a'.repeat(70000) });
  const { h: h2, sb: sb2 } = await notify();
  assert.equal((await h2(nreq(big))).status, 413);
  assert.equal((await h2(nreq(JSON.stringify({ Period: body.get('Period') }), { type: 'application/json' }))).status, 415);
  assert.equal((await h2(nreq(null, { method: 'GET' }))).status, 405);
  assert.equal((await h2(nreq(new URLSearchParams({ Period: 'abcd' })))).status, 400);
  assert.equal((await h2(nreq(await periodBody(charge({ MerchantID: 'MS9' }))))).status, 400);
  const fd2 = new FormData(); fd2.append('Period', new Blob(['x']), 'f.txt');
  assert.equal((await h2(nreq(fd2))).status, 400);
  assert.equal(sb2.calls.filter((c) => c.path.startsWith('/rest/')).length, 0);
});

test('period:資料庫錯誤回 500(讓藍新重送);duplicate 回 200', async () => {
  const sb = fakeSupabase({ rpcReply: () => ({ status: 500, body: { code: 'XX000', message: 'x' } }) });
  const { h } = await notify({ sb });
  assert.equal((await h(nreq(await periodBody(charge())))).status, 500);
  const sb2 = fakeSupabase({ rpcReply: () => ({ status: 200, body: { outcome: 'duplicate' } }) });
  const { h: h2 } = await notify({ sb: sb2 });
  assert.equal((await h2(nreq(await periodBody(created())))).status, 200);
});

test('period/return:只轉址,解得開帶訂單編號、解不開不帶;不呼叫任何資料庫函式', async () => {
  const { h, sb } = await notify();
  const r = await h(nreq(await periodBody(created()), { p: '/functions/v1/newebpay-notify/period/return' }));
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), `${SITE}/pay-result.html?o=${ORDER}`);
  const bad = await h(nreq(new URLSearchParams({ Period: 'abcd' }), { p: '/newebpay-notify/period/return' }));
  assert.equal(bad.headers.get('location'), `${SITE}/pay-result.html`);
  const get = await h(nreq(null, { p: '/newebpay-notify/period/return', method: 'GET' }));
  assert.equal(get.status, 303);
  assert.equal(sb.calls.filter((c) => c.path.startsWith('/rest/')).length, 0);
});

test('一次付清的通知路徑不變:period 的 Period 送到 notify 回 400,不碰資料庫', async () => {
  const { h, sb } = await notify();
  const r = await h(nreq(await periodBody(charge()), { p: '/functions/v1/newebpay-notify' }));
  assert.equal(r.status, 400);
  assert.equal(sb.calls.filter((c) => c.path.startsWith('/rest/')).length, 0);
});
