/* 課程題取題測試(tools/test_bank_db.js、tools/test_bank_db_cache.js)共用的假環境:不開瀏覽器、不連網。
   - fakeIdb():記憶體裡的 IndexedDB(只做 js/bank-db.js 用到的:open、升級時建 store 與索引、transaction 的 get/put/delete/clear/count、
     索引的 getAllKeys、deleteDatabase、versionchange),記 open 與 deleteDatabase 的次數。幾個「頁面」共用同一個就是同一台裝置。
   - fakeCloud(opt):假的 CLOUD 與 client.rpc(bank_get、bank_rev),照一次 20 小題、8 組的上限回應;記每次呼叫的函式與參數。
   - page(opt):一個頁面(vm 沙盒),載題庫檔、索引、js/bank-db.js、js/bank.js。
   - fakeItem(id):一看就是假的題目(題文寫「測試題」);split(item):拆成雲端回的 body 與 key;metaOf(item):索引的一列。 */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const REPO = path.join(__dirname, '..', '..', '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const later = (f) => setImmediate(f);
const scripts = new Map();
const script = (f) => {
  if (!scripts.has(f)) scripts.set(f, new vm.Script(read(f), { filename: f }));
  return scripts.get(f);
};
const DATA = ['data/part5.js', 'data/part6.js', 'data/part7.js', 'data/listening.js', 'data/bank-meta.js'];
const UID_A = '11111111-2222-4333-8444-555555555555';
const UID_B = '99999999-8888-4777-8666-555555555555';

/* ---------- 假 IndexedDB ---------- */
function fakeIdb() {
  const dbs = new Map();
  const counts = { open: 0, del: 0 };
  const request = () => ({ result: undefined, error: null, onsuccess: null, onerror: null });
  function makeTx(d, names, mode) {
    const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
    let pending = 0, failed = false;
    const finish = () => later(() => { if (!pending && !failed && tx.oncomplete) tx.oncomplete(); });
    const op = (fn) => {
      const req = request();
      pending++;
      later(() => {
        try { req.result = fn(); } catch (e) { failed = true; req.error = e; tx.error = e; if (req.onerror) req.onerror(); if (tx.onerror) tx.onerror(); return; }
        if (req.onsuccess) req.onsuccess();
        pending--;
        if (!pending) finish();
      });
      return req;
    };
    later(() => { if (!pending) finish(); });
    tx.objectStore = (n) => {
      if (names.indexOf(n) < 0 || !d.stores.has(n)) throw new Error('沒有這個 store:' + n);
      const s = d.stores.get(n);
      const w = () => { if (mode !== 'readwrite') throw new Error('readonly'); };
      const keyOf = (v, k) => (s.keyPath ? v[s.keyPath] : k);
      return {
        get: (k) => op(() => (s.data.has(k) ? JSON.parse(s.data.get(k)) : undefined)),
        put: (v, k) => { w(); return op(() => { s.data.set(keyOf(v, k), JSON.stringify(v)); return keyOf(v, k); }); },
        delete: (k) => { w(); return op(() => { s.data.delete(k); }); },
        clear: () => { w(); return op(() => { s.data.clear(); }); },
        count: () => op(() => s.data.size),
        index: (iname) => ({
          getAllKeys: (q, n) => op(() => {
            const p = s.indexes.get(iname);
            return [...s.data.entries()].map(([k, v]) => [k, JSON.parse(v)[p]]).sort((a, b) => a[1] - b[1]).slice(0, n == null ? undefined : n).map((x) => x[0]);
          }),
        }),
      };
    };
    return tx;
  }
  function makeConn(d) {
    const conn = {
      closed: false, onversionchange: null,
      objectStoreNames: { contains: (n) => d.stores.has(n) },
      createObjectStore(n, o) {
        const s = { keyPath: o && o.keyPath, indexes: new Map(), data: new Map() };
        d.stores.set(n, s);
        return { createIndex(iname, p) { s.indexes.set(iname, p); } };
      },
      close() { conn.closed = true; d.conns.delete(conn); },
      transaction(names, mode) { if (conn.closed) throw new Error('連線已經關了'); return makeTx(d, [].concat(names), mode); },
    };
    d.conns.add(conn);
    return conn;
  }
  const factory = {
    open(name, version) {
      counts.open++;
      const req = request();
      later(() => {
        if (api.broken) { req.error = new Error('打不開'); if (req.onerror) req.onerror(); return; }
        let d = dbs.get(name);
        if (!d) { d = { stores: new Map(), version: 0, conns: new Set() }; dbs.set(name, d); }
        const up = d.version < version;
        d.version = Math.max(d.version, version);
        req.result = makeConn(d);
        if (up && req.onupgradeneeded) req.onupgradeneeded();
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    },
    deleteDatabase(name) {
      counts.del++;
      const req = request();
      later(() => {
        const d = dbs.get(name);
        if (d) { [...d.conns].forEach((c) => { if (c.onversionchange) c.onversionchange(); }); dbs.delete(name); }
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    },
  };
  const api = {
    factory, counts, broken: false,
    has: (name) => dbs.has(name),
    rows: (name, store) => { const d = dbs.get(name); const s = d && d.stores.get(store); return s ? [...s.data.values()].map((v) => JSON.parse(v)) : []; },
  };
  return api;
}

/* ---------- 假題目 ---------- */
const OPT = ['測試選項 A', '測試選項 B', '測試選項 C', '測試選項 D'];
function fakeItem(id, size) {
  const part = id.charAt(1);
  const q = (i) => ({ q: '測試小題' + (i + 1), options: OPT.slice(), answer: i % 4, explanation: '測試詳解' + (i + 1) });
  if (part === '1') return { id, difficulty: '基礎', photoPrompt: '測試照片提示', photoAlt: '測試照片', options: OPT.slice(), answer: 1, explanation: '測試詳解', transcriptZh: '測試翻譯' };
  if (part === '2') return { id, difficulty: '基礎', category: 'WH問句', accent: 'US', question: '測試題一', options: OPT.slice(0, 3), answer: 0, explanation: '測試詳解', transcriptZh: '測試翻譯' };
  if (part === '5') return { id, difficulty: '中級', category: '詞性變化', question: '測試題一 -------', options: OPT.slice(), answer: 2, translation: '測試翻譯', explanation: '測試詳解' };
  if (part === '3') return { id, difficulty: '基礎', title: '測試對話', dialogue: [{ s: 'W', text: '測試對話一' }], questions: [0, 1, 2].map(q), transcriptZh: '測試翻譯' };
  if (part === '4') return { id, difficulty: '基礎', type: '電話留言', speaker: 'F', talk: '測試獨白', questions: [0, 1, 2].map(q), transcriptZh: '測試翻譯' };
  if (part === '6') {
    return { id, passageType: 'email', title: '測試文章', passage: '測試文章 {{1}} {{2}} {{3}} {{4}}',
      questions: [0, 1, 2, 3].map((i) => ({ num: i + 1, type: '詞彙', options: OPT.slice(), answer: i % 4, explanation: '測試詳解' })), translation: '測試翻譯' };
  }
  return { id, format: 'single', passages: [{ type: 'email', label: '', content: '測試文章 一 二 三' }], questions: Array.from({ length: size || 3 }, (_, i) => q(i)), translation: '測試翻譯' };
}
const KEY_SINGLE = ['answer', 'explanation', 'translation', 'transcriptZh'];
function split(item) {
  const body = clone(item), key = {};
  delete body.id;
  if (!item.questions) { KEY_SINGLE.forEach((k) => { if (k in body) { key[k] = body[k]; delete body[k]; } }); return { body, key }; }
  ['translation', 'transcriptZh'].forEach((k) => { if (k in body) { key[k] = body[k]; delete body[k]; } });
  key.questions = body.questions.map((q) => { const o = { answer: q.answer, explanation: q.explanation }; delete q.answer; delete q.explanation; return o; });
  return { body, key };
}
function metaOf(item) {
  const part = item.id.charAt(1);
  const r = { id: item.id, part };
  if (part === '1') return Object.assign(r, { difficulty: item.difficulty });
  if (part === '2') return Object.assign(r, { difficulty: item.difficulty, category: item.category, canYou: false });
  if (part === '3') return Object.assign(r, { difficulty: item.difficulty, size: item.questions.length });
  if (part === '4') return Object.assign(r, { difficulty: item.difficulty, type: item.type, size: item.questions.length });
  if (part === '5') return Object.assign(r, { difficulty: item.difficulty, category: item.category });
  if (part === '6') return Object.assign(r, { types: item.questions.map((q) => q.type), size: item.questions.length });
  return Object.assign(r, { format: item.format, size: item.questions.length, words: 4, ptypes: item.passages.map((p) => p.type) });
}

/* ---------- 假雲端 ---------- */
const nq = (it) => (it.questions ? it.questions.length : 1);
const errRes = (message, code, status, details) => ({ data: null, error: { message, code, details: details === undefined ? null : details, hint: null }, status });
function fakeCloud(opt) {
  const o = opt || {};
  const calls = [];
  const server = { items: new Map(), media: new Map(), retired: new Set(), rev: 'rev000000001', live: null, mode: null, hang: false };
  (o.items || []).forEach((it) => server.items.set(it.id, it));
  function bankGet(args) {
    const ids = Array.isArray(args && args.ids) ? args.ids : null;
    if (!ids || ids.some((x) => typeof x !== 'string' || !/^(l[1-4]|p[5-7])-[a-z0-9][a-z0-9_-]{0,46}$/.test(x))) return errRes('bank:bad_ids', 'PT400', 400);
    if (ids.length > 20) return errRes('bank:per_call_limit', 'PT400', 400, JSON.stringify({ ids: ids.length, max_q: 20, max_sets: 8 }));
    const live = ids.filter((x, i) => ids.indexOf(x) === i).map((x) => server.items.get(x)).filter((it) => it && !server.retired.has(it.id));
    const q = live.reduce((a, it) => a + nq(it), 0), sets = live.filter((it) => !!it.questions).length;
    if (q > 20 || sets > 8) return errRes('bank:per_call_limit', 'PT400', 400, JSON.stringify({ q, sets, max_q: 20, max_sets: 8 }));
    return { data: live.map((it) => Object.assign({ id: it.id, part: it.id.charAt(1), n_q: nq(it) }, split(it), { media: clone(server.media.get(it.id) || {}) })), error: null, status: 200 };
  }
  const client = {
    rpc(fn, args) {
      const call = { fn, args: clone(args), argc: arguments.length, signal: null };
      calls.push(call);
      const b = {
        abortSignal(sig) { call.signal = sig; return b; },
        then(ok, bad) {
          const p = server.hang ? new Promise(() => {}) : Promise.resolve().then(() => {
            const forced = typeof server.mode === 'function' ? server.mode(fn, args, calls.length) : null;
            if (forced) return forced;
            if (fn === 'bank_rev') return { data: { rev: server.rev, live: server.live === null ? server.items.size - server.retired.size : server.live, retired: [...server.retired] }, error: null, status: 200 };
            if (fn === 'bank_get') return bankGet(args);
            return errRes('Could not find the function', 'PGRST202', 404);
          });
          return p.then(ok, bad);
        },
      };
      return b;
    },
  };
  const cloud = {
    ready: Promise.resolve(null),
    user: o.user === null ? null : { id: o.uid || UID_A },
    client: o.noClient ? null : client,
    accountCheck: () => cloud.gone || '',
    gone: '',
  };
  return { cloud, calls, server, client, gets: () => calls.filter((c) => c.fn === 'bank_get'), revs: () => calls.filter((c) => c.fn === 'bank_rev') };
}

/* ---------- 頁面 ---------- */
function storage(init) {
  const m = new Map(Object.entries(init || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}
/* opt = { dbMeta: 物件(BANK_META_DB)或 'repo'(載 data/bank-meta-db.js)或省略(不載), config: 物件或 'repo', cloud, idb(fakeIdb()), offline,
           withDb: 是否載 js/bank-db.js(預設要;檔案不在就不載), bankFile: 換一份 bank.js, data: false 不載題庫, setTimeout, local } */
function page(opt) {
  const o = opt || {};
  const logs = { error: [], warn: [] };
  const ctx = {
    console: { log() {}, info() {}, error: (...a) => logs.error.push(a.join(' ')), warn: (...a) => logs.warn.push(a.join(' ')) },
    Promise, Map, Set, JSON, Object, Array, Math, Number, String, Boolean, TypeError, Error, Date, URL, AbortController,
    setTimeout: o.setTimeout || setTimeout, clearTimeout: o.clearTimeout || clearTimeout,
    navigator: { onLine: !o.offline },
    localStorage: storage(o.local),
  };
  ctx.window = ctx;
  /* 網址(location.origin、reload 的次數)與事件(fire(type, e) 送出 addEventListener 收的事件) */
  const u = new URL(o.location || 'https://site.example.test/lesson.html');
  ctx.location = { href: u.href, origin: u.origin, protocol: u.protocol, host: u.host, pathname: u.pathname, reloads: 0, reload() { ctx.location.reloads++; } };
  const listeners = {};
  ctx.addEventListener = (t, f) => { (listeners[t] = listeners[t] || []).push(f); };
  if (o.idb) ctx.indexedDB = o.idb.factory;
  vm.createContext(ctx);
  if (o.data !== false) DATA.forEach((f) => script(f).runInContext(ctx));
  if (o.dbMeta === 'repo') script('data/bank-meta-db.js').runInContext(ctx);
  else if (o.dbMeta !== undefined) ctx.BANK_META_DB = clone(o.dbMeta);
  if (o.config === 'repo') script('js/bank-config.js').runInContext(ctx);
  else if (o.config !== undefined) ctx.BANK_CONFIG = Object.freeze(clone(o.config));
  if (o.cloud) ctx.CLOUD = o.cloud;
  vm.runInContext('var store = { get: function (k, fb) { return fb; } };', ctx);
  if (o.withDb !== false && fs.existsSync(path.join(REPO, 'js/bank-db.js'))) script('js/bank-db.js').runInContext(ctx);
  script(o.bankFile || 'js/bank.js').runInContext(ctx);
  return { ctx, B: ctx.BANK, D: ctx.BANK_DB, logs, fire: (t, e) => (listeners[t] || []).forEach((f) => f(e)) };
}
/* 鍵的順序不算的比對字串 */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, kk) => { o[kk] = v[kk]; return o; }, {}) : v));
const tick = async (n) => { for (let i = 0; i < (n || 30); i++) await new Promise((r) => setImmediate(r)); };

module.exports = { REPO, read, clone, fakeIdb, fakeCloud, page, fakeItem, split, metaOf, errRes, tick, canon, UID_A, UID_B, DB_NAME: 'rushup-bank' };
