/* 付費頁開頁時記「開始使用」(js/paywall.js 的 notePage、pageWhat、initPage)。
   - PAID_UI 不是 true:一個節點都不碰,也不送 note_paid_use。
   - 十個付費頁(含寫作)、伺服器說有還沒記的付費期(paid_use_pending)、沒有蓋遮罩、登入中:各送一次,頁面代號照白名單。
   - 動詞表、首頁、後台、課程列表、付款結果頁、「我的」頁:不送。蓋遮罩、沒登入、沒有待記的期:不送。
   - 送不出去:頁面照常、沒有遮罩、主控台一行 warn;同一頁同一次載入只送一次。
   - 付款完成畫面的主要按鈕不能直接開付費頁(開了就算開始使用)。
   用法:node tools/test_paid_use.js(PAYWALL_SRC=<檔案> 可以換成別的版本跑) */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const REPO = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const CLOUD_SRC = read('js/cloud.js');
const PAYWALL_SRC = process.env.PAYWALL_SRC ? fs.readFileSync(process.env.PAYWALL_SRC, 'utf8') : read('js/paywall.js');
const CHECKOUT_SRC = read('js/checkout.js');
const PAGES = { reading: 'reading', practice: 'practice', listening: 'listening', grammar: 'grammar', vocab: 'vocab',
  mock: 'mock', review: 'review', dialogue: 'dialogue', phonics: 'phonics', writing: 'writing' };
const NOW = '2026-12-03T12:15:00Z';

function storage() { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: () => null, get length() { return 0; } }; }

/* 載入 cloud.js(雲端沒開)與 paywall.js;document 記下被碰了幾次 */
function load(o) {
  o = o || {};
  const touched = [], warns = [];
  const doc = new Proxy({}, { get(t, k) { touched.push(String(k)); if (k === 'addEventListener') return () => {}; if (k === 'body') return o.body || null; return undefined; } });
  const ctx = {
    console: { warn: (...a) => warns.push(a.map(String).join(' ')), log() {}, error() {} },
    setTimeout, clearTimeout, URLSearchParams, Promise,
    localStorage: storage(), sessionStorage: storage(),
    location: { hash: '', search: o.search || '', pathname: o.pathname || '/reading.html', origin: 'https://x', href: 'https://x/', reload() {} },
    history: { replaceState() {} }, document: doc, navigator: { onLine: true }, addEventListener() {},
  };
  ctx.window = ctx;
  if (o.MutationObserver) ctx.MutationObserver = o.MutationObserver;
  if (o.paid !== undefined) ctx.PAID_UI = o.paid;
  vm.createContext(ctx);
  vm.runInContext(CLOUD_SRC, ctx);
  touched.length = 0;
  vm.runInContext(PAYWALL_SRC, ctx);
  return { ctx, P: ctx.PAYWALL, touched, warns };
}

/* 假的 CLOUD:access 照給的,notePaidUse 記下每一次 */
function stub(ctx, access, o) {
  o = o || {};
  const calls = [];
  ctx.CLOUD = {
    enabled: true, user: o.user === undefined ? { id: 'u1' } : o.user, access,
    accessReady: Promise.resolve(access), locked: () => o.locked === true,
    notePaidUse: what => { calls.push(what); return o.fail ? Promise.reject(new Error('連不上雲端伺服器')) : Promise.resolve({ ok: true }); },
    trialEndsSoon: () => false, accessStatus: () => null,
  };
  return calls;
}
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };
const ACTIVE = { active: true, source: 'paid', plan: 'student', is_owner: false, classes: [], paid_use_pending: true, server_now: NOW };

/* 跑一次開頁:pathname、search、access、選項;回送了哪些代號 */
async function open(pathname, search, access, o) {
  const L = load({ paid: true, pathname, search, body: (o && o.body) || null, MutationObserver: o && o.MutationObserver });
  const calls = stub(L.ctx, access, o);
  L.P.initPage();
  await settle();
  return { calls, L };
}

const cases = {
  '1 PAID_UI 不是 true:paywall.js 不碰 document;直接跑 initPage 也不送': async () => {
    const a = load({ paid: false }), b = load({});
    const calls = stub(a.ctx, ACTIVE);
    a.P.initPage(); await settle();
    return { ok: a.touched.length === 0 && b.touched.length === 0 && calls.length === 0, detail: a.touched.length + '/' + b.touched.length + '/' + calls.join() };
  },
  '1b pageWhat 跟 pageKind 對同一組網址:一個是 null 另一個也是 null': async () => {
    const { P } = load({ paid: true });
    const urls = [['/reading.html', ''], ['/grammar.html', ''], ['/grammar.html', '?ref=tenses'], ['/grammar.html', '?ref=verbs'],
      ['/grammar.html', '?ref=verbs&u=present-simple'], ['/GRAMMAR.HTML', '?ref=verbs'], ['/Reading.html', ''], ['/writing.html', ''],
      ['/verbs.html', ''], ['/index.html', ''], ['/admin.html', ''], ['/me.html', ''], ['/', ''], ['/sub/mock.html', '?x=1']];
    const bad = urls.filter(([p, s]) => (P.pageKind(p, s) === null) !== (P.pageWhat(p, s) === null));
    const codes = urls.map(([p, s]) => P.pageWhat(p, s));
    return { ok: bad.length === 0 && codes[1] === 'grammar' && codes[2] === 'grammar' && codes[3] === null && codes[6] === 'reading' && codes[13] === 'mock',
      detail: JSON.stringify({ bad, codes }) };
  },
  '2 十個付費頁(含寫作)、有待記的期、沒蓋遮罩、登入中:各送一次,代號照白名單': async () => {
    const got = {};
    for (const [file, code] of Object.entries(PAGES)) { const r = await open('/' + file + '.html', '', ACTIVE); got[file] = r.calls.join(); if (r.calls.join() !== code) got.bad = true; }
    return { ok: !got.bad && Object.keys(got).length === 10, detail: JSON.stringify(got) };
  },
  '3 動詞表、首頁、後台、課程列表、付款結果頁、「我的」頁:不送': async () => {
    const got = [];
    for (const [p, s] of [['/grammar.html', '?ref=verbs'], ['/index.html', ''], ['/admin.html', ''], ['/lessons.html', ''], ['/pay-result.html', ''], ['/me.html', '']]) {
      got.push((await open(p, s, ACTIVE)).calls.length);
    }
    return { ok: got.every(n => n === 0), detail: got.join() };
  },
  '4 蓋遮罩時不送;沒登入不送;沒有待記的期不送': async () => {
    /* 蓋遮罩:作答中(遮罩等作答結束才蓋),先確定判斷是要蓋 */
    const body = { dataset: { leaveConfirm: '1' } };
    function MO() { this.observe = () => {}; this.disconnect = () => {}; }
    const locked = await open('/reading.html', '', Object.assign({}, ACTIVE, { active: false, paid_through: '2026-11-01T00:00:00Z' }), { locked: true, body, MutationObserver: MO });
    const anon = await open('/reading.html', '', ACTIVE, { user: null });
    const none = await open('/reading.html', '', Object.assign({}, ACTIVE, { paid_use_pending: false }));
    const missing = await open('/reading.html', '', Object.assign({}, ACTIVE, { paid_use_pending: undefined }));
    return { ok: [locked, anon, none, missing].every(r => r.calls.length === 0), detail: [locked, anon, none, missing].map(r => r.calls.length).join() };
  },
  '5 送不出去:頁面照常、沒有遮罩、主控台一行 warn': async () => {
    const r = await open('/practice.html', '', ACTIVE, { fail: true });
    const overlay = r.L.touched.filter(k => k === 'body' || k === 'createElement').length;
    return { ok: r.calls.join() === 'practice' && r.L.warns.length === 1 && /使用紀錄沒有送出/.test(r.L.warns[0]) && overlay === 0,
      detail: JSON.stringify({ calls: r.calls, warns: r.L.warns, overlay }) };
  },
  '6 同一頁同一次載入只送一次(initPage 跑兩次、notePage 再叫一次)': async () => {
    const r = await open('/mock.html', '', ACTIVE);
    r.L.P.initPage(); await settle();
    r.L.P.notePage(r.L.ctx.CLOUD, ACTIVE, '/mock.html', ''); await settle();
    return { ok: r.calls.join() === 'mock', detail: r.calls.join() };
  },
  '7 付款成功畫面的主要按鈕(學生、老師)不是十個付費頁': async () => {
    const ctx = { console, setTimeout, clearTimeout, URLSearchParams, localStorage: storage(), sessionStorage: storage(),
      location: { search: '', pathname: '/pay-result.html', href: 'https://x/pay-result.html' }, document: { addEventListener() {} }, addEventListener() {} };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(CHECKOUT_SRC, ctx);
    const K = ctx.CHECKOUT;
    const hrefs = ['student', 'teacher'].map(item => {
      const v = K.stateView({ state: 'paid', row: { item, months: 1, seats: item === 'teacher' ? 10 : null, amount: 199 } });
      return (v.actions.find(x => x.primary) || {}).href || '';
    });
    const paid = hrefs.filter(x => Object.keys(PAGES).includes(String(x).replace(/\.html.*$/, '')));
    return { ok: hrefs.length === 2 && hrefs.every(Boolean) && paid.length === 0, detail: hrefs.join() };
  },
};

(async () => {
  let pass = 0;
  for (const [name, fn] of Object.entries(cases)) {
    let r;
    try { r = await fn(); } catch (e) { r = { ok: false, detail: '例外 ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' ') : e) }; }
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + r.detail);
  }
  console.log(pass + ' / ' + Object.keys(cases).length + ' 通過');
  process.exit(pass === Object.keys(cases).length ? 0 : 1);
})();
