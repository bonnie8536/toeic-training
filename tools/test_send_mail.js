/* 寄信函式 send-mail(supabase/functions/send-mail/handler.ts、_shared/resend.ts)的測試。
   不連網路:Supabase 與 Resend 都是假的 fetch。金鑰、密語都是這裡當場產生的假值。
   用法:node tools/test_send_mail.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');

process.removeAllListeners('warning');
process.on('warning', (w) => { if (w.code !== 'MODULE_TYPELESS_PACKAGE_JSON') console.warn(w); });

const FN = path.join(__dirname, '..', 'supabase', 'functions');
const imp = (rel) => import(require('url').pathToFileURL(path.join(FN, rel)).href);
const HANDLER = imp('send-mail/handler.ts');

const rnd = (n) => nodeCrypto.randomBytes(n).toString('hex').slice(0, n);
const SECRET = rnd(40);
const API_KEY = 're_' + rnd(30);
const SB_URL = 'https://abcdefghijklmnopqrst.supabase.co';
const SERVICE_KEY = 'service-role-key-for-tests-only';
const TO = 'learner@example.com';
const OWNER_TO = 'owner@example.com';
const NOW = new Date('2026-12-05T02:00:00Z');

const env = (over = {}) => ({ SUPABASE_URL: SB_URL, SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY, CRON_SECRET: SECRET, MAIL_SEND_OPEN: 'true',
  RESEND_API_KEY: API_KEY, MAIL_FROM: 'notice@example.com', MAIL_REPLY_TO: OWNER_TO, MAIL_OWNER_TO: OWNER_TO, ...over });

/* 待寄的信:owner_stop(有字)與 pre_charge(還沒有公告全文) */
const OWNER_MAIL = (over = {}) => ({ id: '11111111-1111-4111-8111-111111111111', kind: 'owner_stop', to_email: null,
  data: { rows: [{ email: TO, plan: '學生方案<script>', next_charge_on: '2026-12-08', days_left: 3 }] }, first_sent_at: null, ...over });

function world({ claim = [OWNER_MAIL()], resend = () => ({ status: 200, body: { id: 'em_123' } }) } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const u = new URL(url);
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ host: u.host, path: u.pathname, headers: init.headers || {}, body });
    if (u.host === 'api.resend.com') {
      const r = resend(body, calls.filter((c) => c.host === 'api.resend.com').length);
      if (r === 'throw') throw new TypeError('network');
      return new Response(JSON.stringify(r.body), { status: r.status });
    }
    const m = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(u.pathname);
    if (m && m[1] === 'mail_claim') return new Response(JSON.stringify(claim), { status: 200 });
    if (m && m[1] === 'mail_done') return new Response('null', { status: 200 });
    return new Response('nf', { status: 404 });
  };
  return { fetch, calls, done: () => calls.filter((c) => c.path === '/rest/v1/rpc/mail_done').map((c) => c.body),
    resend: () => calls.filter((c) => c.host === 'api.resend.com') };
}
const makeLog = () => { const lines = []; const rec = (l) => (...a) => lines.push(l + ' ' + a.join(' ')); return { lines, info: rec('info'), warn: rec('warn'), error: rec('error') }; };
async function run(w, { e = env(), secret = SECRET, method = 'POST', now = NOW } = {}) {
  const { createSendMailHandler } = await HANDLER;
  const log = makeLog();
  const h = createSendMailHandler({ env: (k) => e[k], fetch: w.fetch, log, now: () => now });
  const headers = secret === null ? {} : { 'x-cron-secret': secret };
  const r = await h(new Request('https://x.supabase.co/functions/v1/send-mail', { method, headers, body: method === 'POST' ? '{}' : undefined }));
  return { r, log };
}

test('沒有 x-cron-secret 或不對 401;CRON_SECRET 沒設(空字串或沒有)一律 401;GET 405;都不碰資料庫', async () => {
  for (const [secret, e] of [[null, env()], ['wrong', env()], ['', env({ CRON_SECRET: '' })], ['', env({ CRON_SECRET: undefined })], [SECRET.slice(0, -1), env()]]) {
    const w = world();
    const { r } = await run(w, { secret, e });
    assert.equal(r.status, 401);
    assert.equal(w.calls.length, 0);
  }
  const w = world();
  assert.equal((await run(w, { method: 'GET' })).r.status, 405);
  const src = fs.readFileSync(path.join(FN, 'send-mail', 'handler.ts'), 'utf8');
  assert.match(src, /timingSafeEqual\(secret, got\)/, '要用固定時間比對');
});

test('MAIL_SEND_OPEN 不是 true:不呼叫 Resend,每封記 held', async () => {
  for (const v of [undefined, 'false', 'TRUE', '1']) {
    const w = world({ claim: [OWNER_MAIL(), OWNER_MAIL({ id: '22222222-2222-4222-8222-222222222222', kind: 'pre_charge', to_email: TO })] });
    const { r } = await run(w, { e: env({ MAIL_SEND_OPEN: v }) });
    assert.equal(r.status, 200);
    assert.equal(w.resend().length, 0);
    assert.deepEqual(w.done().map((d) => [d.p_ok, d.p_retry, d.p_error]), [[false, 'held', 'held'], [false, 'held', 'held']]);
  }
});

test('Resend 回 200:mail_done ok 並記 provider id;Idempotency-Key 等於信件 id;站長信寄到客服信箱;HTML 代入值跳脫', async () => {
  const w = world();
  const { r } = await run(w);
  assert.deepEqual(await r.json(), { claimed: 1, sent: 1, held: 0, retry: 0, failed: 0 });
  const [s] = w.resend();
  assert.equal(s.headers['Idempotency-Key'], OWNER_MAIL().id);
  assert.equal(s.headers.Authorization, 'Bearer ' + API_KEY);
  assert.deepEqual(s.body.to, [OWNER_TO]);
  assert.equal(s.body.reply_to, OWNER_TO);
  assert.equal(s.body.html.includes('<script>'), false);
  assert.ok(s.body.html.includes('&lt;script&gt;'));
  assert.deepEqual(w.done(), [{ p_id: OWNER_MAIL().id, p_ok: true, p_provider_id: 'em_123', p_error: null, p_retry: null }]);
});

test('500 與 429、連線錯誤 → retry;422 → failed 不重試;第一次送出超過 24 小時 → failed 不再送', async () => {
  const cases = [[{ status: 500, body: { name: 'internal_server_error' } }, 'retry', 'http_500:internal_server_error'],
    [{ status: 429, body: { name: 'rate_limit_exceeded' } }, 'retry', 'http_429:rate_limit_exceeded'],
    ['throw', 'retry', 'http_0:network'],
    [{ status: 422, body: { name: 'validation_error', message: 'Invalid `to` field ' + TO } }, 'fail', 'http_422:validation_error']];
  for (const [resp, retry, err] of cases) {
    const w = world({ resend: () => resp });
    await run(w);
    assert.deepEqual(w.done().map((d) => [d.p_ok, d.p_retry, d.p_error]), [[false, retry, err]]);
  }
  const w = world({ claim: [OWNER_MAIL({ first_sent_at: '2026-12-04T01:59:00Z' })] });
  await run(w);
  assert.equal(w.resend().length, 0);
  assert.deepEqual(w.done().map((d) => [d.p_ok, d.p_retry, d.p_error]), [[false, 'fail', 'idem_expired']]);
  const w2 = world({ claim: [OWNER_MAIL({ first_sent_at: '2026-12-04T02:30:00Z' })] });
  await run(w2);
  assert.equal(w2.resend().length, 1);
});

test('還沒有公告全文的使用者信:不寄,記 held(no_text)', async () => {
  const w = world({ claim: [OWNER_MAIL({ kind: 'pre_charge', to_email: TO, data: { amount: 199 } })] });
  await run(w);
  assert.equal(w.resend().length, 0);
  assert.deepEqual(w.done().map((d) => [d.p_ok, d.p_retry, d.p_error]), [[false, 'held', 'no_text']]);
});

test('log 與 last_error 不含 Authorization、API Key、收件地址、內容', async () => {
  const w = world({ resend: () => ({ status: 422, body: { name: 'validation_error', message: 'bad ' + TO } }) });
  const { log } = await run(w);
  const all = log.lines.join('\n') + JSON.stringify(w.done());
  for (const s of [API_KEY, 'Bearer', TO, OWNER_TO, SECRET, '學生方案']) assert.equal(all.includes(s), false, s);
});

test('寄信開關打開但設定不完整:500,不取信', async () => {
  const w = world();
  const { r } = await run(w, { e: env({ RESEND_API_KEY: '' }) });
  assert.equal(r.status, 500);
  assert.equal(w.calls.length, 0);
});
