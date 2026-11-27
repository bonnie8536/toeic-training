/* 課程題:題目不放在網站的檔案裡,登入後向雲端的 bank_get 取,取到的存在這台的 IndexedDB(rushup-bank),每筆記帳號 id。
   題號與分類在公開索引 data/bank-meta-db.js(window.BANK_META_DB);音檔位置與開關在 js/bank-config.js。
   window.BANK_DB = { isDb(id)、sizeOf(id)(小題數,不是課程題回 null)、gone(id)(已知下架或雲端沒有)、cached(ids)(這一頁已備好的題,複本,沒有是 null):都是同步;
     ready() → Promise:讀這位使用者的停用清單與「雲端沒有」的紀錄,有網路時叫一次 bank_rev(最多等 3 秒);一頁只做一次,不會失敗
     prepare(ids, { cacheOnly }) → Promise<{ ok, ready, gone, missing, error, detail }>,一律 resolve:ready 備好的(不是課程題的也算),
       gone 下架或雲端沒有的,missing 還沒拿到的,error 是 CODES 之一;cacheOnly 只讀快取、不向雲端取
     audioUrl(id)、photoUrl(id) → 課程題是設定的位置 + 相對路徑(沒有或不合格回 null),其他題跟現在一樣是 audio/、img/listening/ 的路徑;CODES }
   取題:一次最多 20 小題、8 組,照順序一批一批送、不並發;15 秒沒回算逾時;被拒說一次太多就對半切再送;不用 GET、不加任何標頭。
   快取:第一次用到才開(索引裡沒有課程題、沒登入的頁不開);帳號跟資料庫記的不一樣就整個清掉;訪客開頁時整個刪掉;最多 3,000 筆,
   超過刪最久沒用的;打不開(隱私模式、被封鎖)就只存在這一頁的記憶體裡。題目不寫進 localStorage(那裡的鍵會同步上傳、搬家會打包)。 */
(function () {
  'use strict';
  const W = window;
  const DB_NAME = 'rushup-bank';
  const ID_RE = /^(l[1-4]|p[5-7])-[a-z0-9][a-z0-9_-]{0,46}$/;
  const MEDIA_RE = /^[a-z0-9][a-z0-9/_-]{0,80}\.(mp3|jpg|webp)$/;
  const SINGLE = { '1': true, '2': true, '5': true };
  const MAX_Q = 20, MAX_SETS = 8, TIMEOUT_MS = 15000, OPEN_MS = 5000, REV_WAIT_MS = 3000, MAX_ROWS = 3000;
  const CODES = Object.freeze({ offline: 'offline', reload: 'reload', timeout: 'timeout', login: 'login', account: 'account',
    day_limit: 'day_limit', hour_limit: 'hour_limit', closed: 'closed', failed: 'failed' });
  const clone = x => JSON.parse(JSON.stringify(x));
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const partOf = id => (typeof id === 'string' && ID_RE.test(id) ? id.charAt(1) : null);
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
  /* ---------- 索引 ---------- */
  let index = null;
  function rows() {
    if (index) return index;
    index = new Map();
    const M = W.BANK_META_DB;
    (M && Array.isArray(M.items) ? M.items : []).forEach(r => {
      const id = r && r.id;
      const ok = partOf(id) && r.part === partOf(id) && !index.has(id) && (SINGLE[r.part] || (Number.isInteger(r.size) && r.size > 0));
      if (ok) index.set(id, r);
      else console.error('課程題索引有一筆格式不對或重複,略過:' + String(id));
    });
    return index;
  }
  const isDb = id => rows().has(id);
  function sizeOf(id) {
    const r = rows().get(id);
    return r ? (SINGLE[r.part] ? 1 : r.size) : null;
  }
  /* ---------- 這一頁的狀態 ---------- */
  const S = { uid: null, meta: { uid: null, rev: null, live: null, retired: [], gone: {}, checkedAt: 0 }, retired: new Set(), mem: new Map(), storeP: null, readyP: null, queue: Promise.resolve() };
  const blankMeta = uid => ({ uid, rev: null, live: null, retired: [], gone: {}, checkedAt: 0 });
  function setMeta(m) {
    S.meta = m;
    S.retired = new Set(m.retired);
  }
  function gone(id) {
    return isDb(id) && !!S.meta && (S.retired.has(id) || Object.prototype.hasOwnProperty.call(S.meta.gone, id));
  }
  let warned = false;
  const warnOnce = (msg) => { if (!warned) { warned = true; console.warn(msg); } };
  /* ---------- 存放:IndexedDB,打不開就用記憶體 ---------- */
  function memoryStore() {
    const items = new Map(), metas = new Map();
    let owner = null;
    return {
      owner: async () => owner, setOwner: async uid => { owner = { uid }; },
      wipe: async () => { items.clear(); metas.clear(); owner = null; },
      meta: async uid => (metas.has(uid) ? clone(metas.get(uid)) : null), putMeta: async m => { metas.set(m.uid, clone(m)); },
      items: async (uid, ids) => ids.map(id => { const r = items.get(uid + '|' + id); return r && r.uid === uid ? clone(r) : null; }),
      put: async recs => { recs.forEach(r => items.set(r.k, clone(r))); }, del: async keys => { keys.forEach(k => items.delete(k)); },
      count: async () => items.size,
      oldest: async n => Array.from(items.values()).sort((a, b) => a.used - b.used).slice(0, n).map(r => r.k),
    };
  }
  function idbStore(db) {
    const tx = (names, mode, fn) => new Promise((ok, bad) => {
      const out = {};
      let t;
      try { t = db.transaction(names, mode); fn(t, out); } catch (e) { bad(e); return; }
      t.oncomplete = () => ok(out.v);
      t.onerror = () => bad(t.error || new Error('transaction'));
      t.onabort = () => bad(t.error || new Error('abort'));
    });
    const keep = (r, out, f) => { r.onsuccess = () => { out.v = f ? f(r.result) : r.result; }; };
    const ALL = ['items', 'meta', 'owner'];
    return {
      owner: () => tx(['owner'], 'readonly', (t, o) => keep(t.objectStore('owner').get('owner'), o, x => x || null)),
      setOwner: uid => tx(['owner'], 'readwrite', t => { t.objectStore('owner').put({ uid }, 'owner'); }),
      wipe: () => tx(ALL, 'readwrite', t => { ALL.forEach(n => t.objectStore(n).clear()); }),
      meta: uid => tx(['meta'], 'readonly', (t, o) => keep(t.objectStore('meta').get(uid), o, x => x || null)),
      putMeta: m => tx(['meta'], 'readwrite', t => { t.objectStore('meta').put(m); }),
      items: (uid, ids) => tx(['items'], 'readonly', (t, o) => {
        const s = t.objectStore('items');
        o.v = ids.map(() => null);
        ids.forEach((id, i) => { const r = s.get(uid + '|' + id); r.onsuccess = () => { const x = r.result; o.v[i] = x && x.uid === uid ? x : null; }; });
      }),
      put: recs => tx(['items'], 'readwrite', t => { const s = t.objectStore('items'); recs.forEach(r => s.put(r)); }),
      del: keys => tx(['items'], 'readwrite', t => { const s = t.objectStore('items'); keys.forEach(k => s.delete(k)); }),
      count: () => tx(['items'], 'readonly', (t, o) => keep(t.objectStore('items').count(), o)),
      oldest: n => tx(['items'], 'readonly', (t, o) => keep(t.objectStore('items').index('used').getAllKeys(null, n), o)),
    };
  }
  function openIdb() {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('open timeout')), OPEN_MS);
      const fail = e => { clearTimeout(t); reject(e); };
      const req = W.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result, has = n => db.objectStoreNames.contains(n);
        if (!has('items')) { const s = db.createObjectStore('items', { keyPath: 'k' }); s.createIndex('uid', 'uid'); s.createIndex('used', 'used'); }
        if (!has('meta')) db.createObjectStore('meta', { keyPath: 'uid' });
        if (!has('owner')) db.createObjectStore('owner');
      };
      req.onsuccess = () => {
        clearTimeout(t);
        const db = req.result;
        /* 別的分頁要刪掉這個資料庫(登出):關掉,這一頁之後只用記憶體 */
        db.onversionchange = () => { try { db.close(); } catch (e) { /* 已經關了 */ } S.storeP = Promise.resolve(memoryStore()); };
        resolve(db);
      };
      req.onerror = () => fail(req.error || new Error('open'));
      req.onblocked = () => fail(new Error('blocked'));
    });
  }
  function openStore() {
    if (!S.storeP) {
      S.storeP = (async () => {
        try {
          if (!W.indexedDB || typeof W.indexedDB.open !== 'function') throw new Error('沒有 IndexedDB');
          return idbStore(await openIdb());
        } catch (e) {
          warnOnce('課程題的快取打不開,這一頁改存在記憶體裡(重新整理後要重拿):' + (e && e.message));
          return memoryStore();
        }
      })();
    }
    return S.storeP;
  }
  /* 存放的讀寫失敗不擋取題:讀當作沒有、寫當作沒寫 */
  async function safe(fn, fallback) {
    try { return await fn(await openStore()); } catch (e) { warnOnce('課程題的快取讀寫失敗:' + (e && e.message)); return fallback; }
  }
  /* ---------- 訪客:開頁時整個刪掉(只刪不開,不會建出資料庫) ---------- */
  function sweepGuest() {
    const C = W.CLOUD;
    if (!C || !C.ready || typeof C.ready.then !== 'function') return;
    C.ready.then(() => {
      if (C.user) return;
      let cp = null;
      try { cp = W.localStorage.getItem('tr_current_profile'); } catch (e) { /* 讀不到就照刪 */ }
      if (/^"c[0-9a-f]{32}"$/.test(cp || '')) return;
      try { if (W.indexedDB) W.indexedDB.deleteDatabase(DB_NAME); } catch (e) { /* 被封鎖 */ }
    }, () => {});
  }
  /* ---------- 呼叫雲端 ---------- */
  function timeoutError() { const e = new Error('timeout'); e.isTimeout = true; return e; }
  function call(make) {
    return new Promise((resolve, reject) => {
      let done = false, ac = null, q;
      try { ac = typeof AbortController === 'function' ? new AbortController() : null; } catch (e) { ac = null; }
      const end = f => v => { if (done) return; done = true; clearTimeout(timer); f(v); };
      const timer = setTimeout(() => { try { if (ac) ac.abort(); } catch (e) { /* 不能中止就算了 */ } end(reject)(timeoutError()); }, TIMEOUT_MS);
      try { q = make(); if (ac && q && typeof q.abortSignal === 'function') q = q.abortSignal(ac.signal); } catch (e) { end(reject)(e); return; }
      Promise.resolve(q).then(end(resolve), end(reject));
    });
  }
  function parseDetail(d) {
    if (isObj(d)) return d;
    try { const j = JSON.parse(d); return isObj(j) ? j : null; } catch (e) { return null; }
  }
  /* 雲端的錯誤 → CODES(per_call 只在這個檔裡用:對半切再送) */
  function classify(e, status) {
    const msg = String((e && e.message) || e || '');
    const code = String((e && e.code) || '');
    const st = Number(status || (e && e.status) || 0);
    const detail = parseDetail(e && (e.details !== undefined ? e.details : e.detail));
    if ((e && e.isTimeout) || (e && e.name === 'AbortError') || /abort/i.test(msg)) return { code: CODES.timeout };
    if (/^bank:per_call_limit/.test(msg)) return { code: 'per_call', detail };
    if (/^bank:day_limit/.test(msg)) return { code: CODES.day_limit, detail };
    if (/^bank:hour_limit/.test(msg)) return { code: CODES.hour_limit, detail };
    if (/^bank:(closed|rule_missing)/.test(msg) || code === 'PGRST202' || st === 404) return { code: CODES.closed };
    if (/^bank:login_required/.test(msg) || code === '42501' || code === 'PGRST301' || st === 401) return { code: CODES.login };
    if (/failed to fetch|networkerror|network request failed|load failed/i.test(msg)) return { code: CODES.offline };
    console.error('取題失敗:' + msg.slice(0, 200) + (code ? '(' + code + ')' : ''));
    return { code: CODES.failed };
  }
  const online = () => !(W.navigator && W.navigator.onLine === false);
  /* 送出前:離線、雲端元件沒載(離線開站之後連上網路,這一頁也不會補載)、沒登入、別的分頁換了帳號 */
  function blocked() {
    const C = W.CLOUD;
    if (!online()) return { code: CODES.offline };
    if (!C) return { code: CODES.failed };
    if (!C.client) return { code: CODES.reload };
    if (!C.user || !C.user.id) return { code: CODES.login };
    const msg = typeof C.accountCheck === 'function' ? C.accountCheck() : '';
    if (msg) return { code: CODES.account, detail: msg };
    if (S.uid && S.uid !== C.user.id) return { code: CODES.account, detail: null };
    return null;
  }
  async function checkRev() {
    const C = W.CLOUD;
    if (blocked()) return;
    let res;
    try { res = await call(() => C.client.rpc('bank_rev')); } catch (e) { return; }
    const d = res && !res.error ? res.data : null;
    if (!isObj(d) || typeof d.rev !== 'string') return;
    const live = Number.isInteger(d.live) ? d.live : null;
    if (d.rev === S.meta.rev) { S.meta = Object.assign({}, S.meta, { live }); return; }
    const retired = Array.isArray(d.retired) ? d.retired.filter(x => typeof x === 'string') : [];
    retired.forEach(id => S.mem.delete(id));
    setMeta(Object.assign({}, S.meta, { rev: d.rev, live, retired, gone: {}, checkedAt: Date.now() }));
    const uid = S.uid, m = S.meta;
    await safe(st => st.del(retired.map(id => uid + '|' + id)));
    await safe(st => st.putMeta(m));
  }
  function ready() {
    if (S.readyP) return S.readyP;
    if (!rows().size) { S.readyP = Promise.resolve(); return S.readyP; }
    S.readyP = (async () => {
      const C = W.CLOUD;
      if (C && C.ready) { try { await C.ready; } catch (e) { /* 照沒登入 */ } }
      const user = C && C.user;
      if (!user || !user.id) return;
      S.uid = user.id;
      setMeta(blankMeta(S.uid));
      const m = await safe(async st => {
        const o = await st.owner();
        if (!o || o.uid !== S.uid) { await st.wipe(); await st.setOwner(S.uid); }   // 換了帳號:上一位的全部清掉
        return st.meta(S.uid);
      }, null);
      if (m && m.uid === S.uid) setMeta(Object.assign(blankMeta(S.uid), m, { retired: Array.isArray(m.retired) ? m.retired : [], gone: isObj(m.gone) ? m.gone : {} }));
      /* 版本碼最多等 3 秒就先往下走(開頁不卡);晚到的結果照樣套用 */
      const rev = checkRev().catch(() => null);
      await new Promise(done => { const t = setTimeout(done, REV_WAIT_MS); rev.then(() => { clearTimeout(t); done(); }); });
    })().catch(e => { console.error('課程題的快取讀取失敗:' + (e && e.message)); });
    return S.readyP;
  }
  /* ---------- 把題目組回來 ---------- */
  const okQ = q => isObj(q) && Array.isArray(q.options) && q.options.length > 0
    && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length;
  /* 畫面會用的欄位(跟題庫題同一套);資料庫多給的(照片提示、審題紀錄之類)不收、不存 */
  const KEEP = {
    '1': ['difficulty', 'photoAlt', 'options', 'answer', 'explanation', 'transcriptZh'],
    '2': ['difficulty', 'category', 'accent', 'question', 'options', 'answer', 'explanation', 'transcriptZh'],
    '3': ['difficulty', 'title', 'dialogue', 'questions', 'transcriptZh'],
    '4': ['difficulty', 'type', 'speaker', 'talk', 'questions', 'transcriptZh'],
    '5': ['difficulty', 'category', 'question', 'options', 'answer', 'translation', 'explanation'],
    '6': ['passageType', 'title', 'passage', 'questions', 'translation'],
    '7': ['format', 'passages', 'questions', 'translation'],
  };
  const KEEP_Q = { '3': ['q', 'options', 'answer', 'explanation'], '4': ['q', 'options', 'answer', 'explanation'],
    '6': ['num', 'type', 'options', 'answer', 'explanation'], '7': ['q', 'options', 'answer', 'explanation'] };
  const KEEP_SUB = { dialogue: ['s', 'text'], passages: ['type', 'label', 'content', 'blocks'] };
  function pickKeys(o, keys) {
    const out = {};
    keys.forEach(k => { if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k]; });
    return out;
  }
  function trim(part, item) {
    const out = Object.assign({ id: item.id }, pickKeys(item, KEEP[part]));
    if (Array.isArray(out.questions)) out.questions = out.questions.map(q => (isObj(q) ? pickKeys(q, KEEP_Q[part]) : q));
    Object.keys(KEEP_SUB).forEach(k => { if (Array.isArray(out[k])) out[k] = out[k].map(x => (isObj(x) ? pickKeys(x, KEEP_SUB[k]) : x)); });
    return out;
  }
  function assemble(id, row) {
    const item = assembleAll(id, row);
    return item ? trim(partOf(id), item) : null;
  }
  function assembleAll(id, row) {
    const bad = f => { console.error('課程題的資料不完整,略過:' + id + '(' + f + ')'); return null; };
    const part = partOf(id);
    if (String(row.part) !== part) return bad('part');
    if (!isObj(row.body)) return bad('body');
    const body = clone(row.body), key = isObj(row.key) ? clone(row.key) : {};
    if (SINGLE[part]) {
      const item = Object.assign({ id }, body, key, { id });
      if (!okQ(item)) return bad('answer');
      return row.n_q === undefined || row.n_q === 1 ? item : bad('n_q');
    }
    const qs = body.questions, ks = key.questions;
    if (!Array.isArray(qs) || !qs.length) return bad('questions');
    if (!Array.isArray(ks) || ks.length !== qs.length) return bad('key.questions');
    if (qs.length !== row.n_q || qs.length !== sizeOf(id)) return bad('n_q');
    const rest = Object.assign({}, key);
    delete rest.questions;
    const item = Object.assign({ id }, body, rest, { id, questions: qs.map((q, i) => Object.assign({}, q, ks[i])) });
    for (let i = 0; i < item.questions.length; i++) {
      if (!okQ(item.questions[i])) return bad('questions[' + i + ']');
      if (part === '6' && item.questions[i].num !== i + 1) return bad('questions[' + i + '].num');   // 作答紀錄的鍵是「組id:空格號」
    }
    return item;
  }
  const okPath = p => typeof p === 'string' && MEDIA_RE.test(p) && p.indexOf('//') < 0 && p.indexOf('..') < 0;
  /* 路徑裡有這一題的題號(或去掉 Part 前綴的那一段)就不用:題號是公開的,用題號命名的檔不用登入就能逐題下載 */
  function namedById(id, p) {
    const s = '-' + p.replace(/[/_.]/g, '-') + '-';
    return [id, id.slice(id.indexOf('-') + 1)].some(t => s.indexOf('-' + t + '-') > -1);
  }
  function mediaOf(m, id) {
    const out = {};
    if (isObj(m)) {
      ['audio', 'photo'].forEach(k => {
        if (!okPath(m[k])) return;
        if (id && namedById(id, m[k])) { console.error('課程題的' + (k === 'audio' ? '音檔' : '照片') + '檔名含題號,不用:' + id); return; }
        out[k] = m[k];
      });
    }
    return out;
  }
  /* 同網域只收 /media/ 底下(sw.js 不經手、不進圖片快取,登出後不會留在這台) */
  const SAME_SITE = /^\/media\/([a-z0-9_-]+\/)*$/;
  function mediaBase() {
    const b = W.BANK_CONFIG && W.BANK_CONFIG.mediaBase;
    if (typeof b !== 'string' || !b || b.slice(-1) !== '/') return '';
    if (b.charAt(0) === '/' && b.charAt(1) !== '/') return SAME_SITE.test(b) ? b : '';
    let u;
    try { u = new URL(b); } catch (e) { return ''; }
    if (u.search || u.hash || u.username || u.password) return '';
    const here = W.location && W.location.origin;
    if (here && u.origin === here && !SAME_SITE.test(u.pathname)) return '';
    if (u.protocol === 'https:') return b;
    return u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost') ? b : '';
  }
  function mediaUrl(id, kind, plain) {
    if (!isDb(id)) return plain;
    const x = !gone(id) && S.mem.get(id);
    const p = x && x.media[kind];
    const base = mediaBase();
    return base && okPath(p) && !namedById(id, p) ? base + p : null;
  }
  /* ---------- 備題 ---------- */
  function pack(ids) {
    const boxes = [];
    let cur = [], q = 0, sets = 0;
    ids.forEach(id => {
      const n = sizeOf(id) || 1, s = SINGLE[partOf(id)] ? 0 : 1;
      if (cur.length && (q + n > MAX_Q || sets + s > MAX_SETS)) { boxes.push(cur); cur = []; q = 0; sets = 0; }
      cur.push(id); q += n; sets += s;
    });
    if (cur.length) boxes.push(cur);
    return boxes;
  }
  async function keepItems(recs) {
    if (!recs.length || !S.uid) return;
    await safe(async st => {
      await st.put(recs);
      const n = await st.count();
      if (n > MAX_ROWS) await st.del(await st.oldest(n - MAX_ROWS));
    });
  }
  function remember(id, item, media, at) {
    S.mem.set(id, { item, media });
    return { k: S.uid + '|' + id, uid: S.uid, id, part: partOf(id), n: sizeOf(id), item, media, at, used: Date.now() };
  }
  /* 送一批;回 null(成功)或錯誤 { code, detail } */
  async function fetchIds(ids, out) {
    const stop = blocked();
    if (stop) return stop;
    let res;
    try { res = await call(() => W.CLOUD.client.rpc('bank_get', { ids })); } catch (e) { return classify(e, 0); }
    if (!res || res.error) {
      const err = classify(res ? res.error : null, res && res.status);
      if (err.code !== 'per_call') return err;
      if (ids.length < 2) { console.error('取題失敗:一題也超過一次的上限(' + ids[0] + ')'); return { code: CODES.failed }; }
      const h = Math.ceil(ids.length / 2);
      return (await fetchIds(ids.slice(0, h), out)) || fetchIds(ids.slice(h), out);
    }
    if (!Array.isArray(res.data)) { console.error('取題失敗:回應的格式不對'); return { code: CODES.failed }; }
    /* 一題都沒回,而且不知道雲端有題(題還沒匯入、被整批還原):當作暫停,不當成下架 */
    if (!res.data.length && !(S.meta.live > 0)) return { code: CODES.closed };
    const byId = new Map(res.data.filter(r => isObj(r) && typeof r.id === 'string').map(r => [r.id, r]));
    const recs = [], gone0 = {}, now = Date.now();
    ids.forEach(id => {
      const row = byId.get(id);
      const item = row ? assemble(id, row) : null;
      if (!item) { if (!row) console.warn('找不到這一題,略過:' + id); gone0[id] = now; out.gone.push(id); return; }
      recs.push(remember(id, item, mediaOf(row.media, id), now));
      out.ready.push(id);
    });
    if (Object.keys(gone0).length) {
      setMeta(Object.assign({}, S.meta, { gone: Object.assign({}, S.meta.gone, gone0) }));
      const m = S.meta;
      await safe(st => st.putMeta(m));
    }
    await keepItems(recs);
    return null;
  }
  async function doPrepare(ids, opt) {
    const out = { ok: true, ready: [], gone: [], missing: [], error: null, detail: null };
    if (!Array.isArray(ids) || ids.some(x => typeof x !== 'string')) { console.error('prepare 要給題目 id 字串的陣列'); return Object.assign(out, { ok: false, error: CODES.failed }); }
    const want = [];
    uniq(ids).forEach(id => { if (isDb(id)) want.push(id); else out.ready.push(id); });
    if (!want.length) return out;
    await ready();
    let need = [];
    want.forEach(id => { (gone(id) ? out.gone : S.mem.has(id) ? out.ready : need).push(id); });
    if (need.length && S.uid) {
      const uid = S.uid;
      const got = await safe(st => st.items(uid, need), []);
      const touch = [];
      need.forEach((id, i) => {
        const r = got[i];
        if (!r || !isObj(r.item)) return;
        S.mem.set(id, { item: trim(partOf(id), r.item), media: mediaOf(r.media, id) });
        touch.push(Object.assign({}, r, { used: Date.now() }));
        out.ready.push(id);
      });
      if (touch.length) await safe(st => st.put(touch));
      need = need.filter(id => !S.mem.has(id));
    }
    if (!need.length) return out;
    if (opt && opt.cacheOnly) { out.missing = need; return out; }
    for (const box of pack(need)) {
      const err = await fetchIds(box, out);
      if (err) { Object.assign(out, { ok: false, error: err.code, detail: err.detail === undefined ? null : err.detail }); break; }
    }
    out.missing = need.filter(id => out.ready.indexOf(id) < 0 && out.gone.indexOf(id) < 0);
    return out;
  }
  /* 一次只跑一個(依序送,不並發) */
  function prepare(ids, opt) {
    const run = S.queue.then(() => doPrepare(ids, opt)).catch(e => {
      console.error('取題失敗:' + (e && e.message));
      return { ok: false, ready: [], gone: [], missing: Array.isArray(ids) ? ids.slice() : [], error: CODES.failed, detail: null };
    });
    S.queue = run.then(() => null, () => null);
    return run;
  }
  function cached(ids) {
    return (Array.isArray(ids) ? ids : []).map(id => {
      const x = isDb(id) && !gone(id) ? S.mem.get(id) : null;
      return x ? clone(x.item) : null;
    });
  }
  sweepGuest();
  /* 備過或畫過課程題的頁從上一頁的快取原樣回來、這台已經換人或登出時重新載入(不讓上一位的題目留在畫面上) */
  if (typeof W.addEventListener === 'function') {
    W.addEventListener('pageshow', e => {
      const C = W.CLOUD;
      if (e && e.persisted && S.mem.size && C && typeof C.accountCheck === 'function' && C.accountCheck()) W.location.reload();
    });
  }
  W.BANK_DB = Object.freeze({
    isDb, sizeOf, ready, prepare, cached, gone, CODES,
    audioUrl: id => mediaUrl(id, 'audio', 'audio/' + id + '.mp3'),
    photoUrl: id => mediaUrl(id, 'photo', 'img/listening/' + id + '.jpg'),
  });
})();
