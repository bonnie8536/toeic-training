/* 課程題的快取(js/bank-db.js 的 IndexedDB 與版本碼):node tools/test_bank_db_cache.js
   幾個「頁面」共用同一個假 IndexedDB 就是同一台裝置的重新整理、關分頁再開;換帳號、訪客、打不開、上限、bank_rev 各一組。 */
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('./fixtures/bank_db/fake_env.js');

const J = JSON.stringify;
const HAVE = fs.existsSync(path.join(E.REPO, 'js/bank-db.js'));
const ids = (p, n) => Array.from({ length: n }, (_, i) => p + '-zz' + String(i + 1).padStart(2, '0'));
const LIST = ids('p5', 3).concat(ids('p6', 2), ['l2-zz01']);
const ITEMS = LIST.map((id) => E.fakeItem(id));
const META = { v: 1, items: ITEMS.concat([E.fakeItem('p5-zz09')]).map(E.metaOf) };   // p5-zz09 在索引裡、雲端一開始沒有
/* 同一台裝置上開一頁;net 省略就是這個帳號的新雲端連線 */
function open(idb, o) {
  const opt = o || {};
  const net = E.fakeCloud({ items: opt.items || ITEMS, uid: opt.uid, user: opt.user });
  if (opt.rev) net.server.rev = opt.rev;
  (opt.retired || []).forEach((id) => net.server.retired.add(id));
  if (opt.revFail) net.server.mode = (fn) => (fn === 'bank_rev' ? E.errRes('TypeError: Failed to fetch', '', 0) : null);
  const pg = E.page({ dbMeta: META, config: { mediaBase: '', pickDb: true }, cloud: net.cloud, idb: idb && idb.factory ? idb : undefined, local: opt.local });
  if (idb === null) delete pg.ctx.indexedDB;
  return Object.assign(pg, { net });
}
const T = {};

T['寫進去之後,新的一頁(重新整理、關分頁再開)讀得到,不再呼叫 bank_get;讀到的跟原本的題目相同'] = async () => {
  const idb = E.fakeIdb();
  const a = open(idb);
  const r1 = await a.B.prepare(LIST);
  const b = open(idb);
  const r2 = await b.B.prepare(LIST);
  const got = await b.B.get(LIST);
  const rows = idb.rows(E.DB_NAME, 'items');
  const ok = r1.ok && r2.ok && a.net.gets().length === 1 && b.net.gets().length === 0 && E.canon(got) === E.canon(ITEMS) && rows.length === LIST.length
    && rows.every((r) => r.uid === E.UID_A && r.k === E.UID_A + '|' + r.id && typeof r.used === 'number');
  return { ok, detail: J({ calls: [a.net.gets().length, b.net.gets().length], rows: rows.length }) };
};
T['換帳號:讀不到上一位的;資料庫記的帳號不是現在的就整個清掉,只留現在這位的'] = async () => {
  const idb = E.fakeIdb();
  await open(idb).B.prepare(LIST);
  const b = open(idb, { uid: E.UID_B });
  await b.B.prepare(LIST.slice(0, 2));
  const rows = idb.rows(E.DB_NAME, 'items');
  const owner = idb.rows(E.DB_NAME, 'owner');
  const ok = b.net.gets().length === 1 && rows.length === 2 && rows.every((r) => r.uid === E.UID_B) && J(owner) === J([{ uid: E.UID_B }])
    && idb.rows(E.DB_NAME, 'meta').every((m) => m.uid === E.UID_B);
  return { ok, detail: J({ rows: rows.map((r) => r.uid.slice(0, 4)), owner }) };
};
T['訪客開頁時整個刪掉(只刪不開);這台的目前帳號還是雲端帳號時不刪'] = async () => {
  const idb = E.fakeIdb();
  await open(idb).B.prepare(LIST);
  const before = idb.has(E.DB_NAME);
  const keep = open(idb, { user: null, local: { tr_current_profile: J('c' + E.UID_A.replace(/-/g, '')) } });
  await E.tick();
  const kept = idb.has(E.DB_NAME) && idb.counts.del === 0;
  const opens = idb.counts.open;
  const guest = open(idb, { user: null, local: { tr_current_profile: J('p1a2b3c') } });
  await E.tick();
  const r = await guest.B.prepare(LIST);
  const ok = before && kept && !idb.has(E.DB_NAME) && idb.counts.del === 1 && idb.counts.open === opens && r.error === 'login' && keep.net.calls.length === 0;
  return { ok, detail: J({ before, kept, del: idb.counts.del, open: idb.counts.open - opens, err: r.error }) };
};
T['最多 3,000 筆:超過時刪最久沒用到的'] = async () => {
  const idb = E.fakeIdb();
  await open(idb).B.prepare(LIST.slice(0, 1));
  const d = idb.factory;
  const req = d.open(E.DB_NAME, 1);
  await new Promise((r) => { req.onsuccess = r; });
  const tx = req.result.transaction(['items'], 'readwrite');
  const s = tx.objectStore('items');
  for (let i = 0; i < 3000; i++) s.put({ k: E.UID_A + '|p5-old' + i, uid: E.UID_A, id: 'p5-old' + i, part: '5', n: 1, item: {}, media: {}, at: 1, used: 10 + i });
  await new Promise((r) => { tx.oncomplete = r; });
  req.result.close();
  await open(idb).B.prepare(LIST.slice(1, 2));
  const rows = idb.rows(E.DB_NAME, 'items');
  const left = new Set(rows.map((r) => r.id));
  const ok = rows.length === 3000 && !left.has('p5-old0') && !left.has('p5-old1') && left.has('p5-old2') && left.has(LIST[0]) && left.has(LIST[1]);
  return { ok, detail: J({ rows: rows.length }) };
};
T['IndexedDB 打不開、或這個瀏覽器沒有:改存在這一頁的記憶體,取題照常,只警告一次'] = async () => {
  const idb = E.fakeIdb();
  idb.broken = true;
  const a = open(idb);
  const r1 = await a.B.prepare(LIST);
  const r1b = await a.B.prepare(LIST);
  const got = await a.B.get(LIST);
  const b = open(null);
  const r2 = await b.B.prepare(LIST);
  const ok = r1.ok && r1b.ok && r2.ok && a.net.gets().length === 1 && E.canon(got) === E.canon(ITEMS) && a.logs.warn.length === 1 && b.logs.warn.length === 1 && (await b.B.get(LIST)).every(Boolean);
  return { ok, detail: J({ warn: [a.logs.warn.length, b.logs.warn.length] }) };
};
T['別的分頁要刪資料庫(登出)時,這一頁關掉連線,之後照常取題'] = async () => {
  const idb = E.fakeIdb();
  const a = open(idb);
  await a.B.prepare(LIST.slice(0, 2));
  idb.factory.deleteDatabase(E.DB_NAME);
  await E.tick();
  const r = await a.B.prepare(LIST);
  const ok = !idb.has(E.DB_NAME) && r.ok && r.ready.length === LIST.length;
  return { ok, detail: J({ has: idb.has(E.DB_NAME), ready: r.ready.length }) };
};
T['bank_rev:一頁最多叫一次;版本碼一樣什麼都不動;換了版本碼就刪掉停用的題、清掉「雲端沒有」的紀錄;叫不到照用快取'] = async () => {
  const idb = E.fakeIdb();
  const extra = 'p5-zz09';
  const a = open(idb);
  await a.B.ready(); await a.B.prepare(LIST); await a.B.prepare(LIST.concat([extra])); await a.B.ready();
  const once = a.net.revs().length === 1 && a.B.gone(extra);
  const meta1 = idb.rows(E.DB_NAME, 'meta')[0];
  const b = open(idb);
  await b.B.prepare(LIST.concat([extra]));
  const same = b.net.gets().length === 0 && b.B.gone(extra) && J(idb.rows(E.DB_NAME, 'meta')[0]) === J(meta1);
  const c = open(idb, { rev: 'rev000000002', retired: [LIST[0]], items: ITEMS.concat([E.fakeItem(extra)]) });
  await c.B.ready();
  const rows = idb.rows(E.DB_NAME, 'items').map((r) => r.id);
  const changed = c.B.gone(LIST[0]) && !c.B.gone(extra) && rows.indexOf(LIST[0]) < 0 && rows.length === LIST.length - 1;
  const r = await c.B.prepare([LIST[0], extra]);
  const d = open(idb, { revFail: true });
  const r2 = await d.B.prepare(LIST.slice(1));
  const fallback = r2.ok && d.net.gets().length === 0 && d.B.gone(LIST[0]);
  const ok = once && same && changed && J(r.gone) === J([LIST[0]]) && J(r.ready) === J([extra]) && fallback;
  return { ok, detail: J({ once, same, changed, gone: r.gone, fallback }) };
};
T['快取只放在 IndexedDB:不寫 localStorage、sessionStorage(那裡的鍵會同步、搬家會打包)'] = async () => {
  const src = fs.readFileSync(path.join(E.REPO, 'js/bank-db.js'), 'utf8');
  return { ok: !/localStorage\.(setItem|removeItem)|sessionStorage|store\.set/.test(src), detail: '' };
};

T['登出(forgetAccount)會送出刪除 rushup-bank,在重新載入之前;登出的其他行為不變(帳號資料夾清掉、重新載入)'] = async () => {
  const h = require('./sync_harness.js');
  const w = h.makeWorld(3);
  const dev = h.makeDevice(w, 'a');
  await h.signIn(dev);
  const dels = [];
  const pg = dev.pg;
  pg.ctx.indexedDB = { deleteDatabase: (n) => { dels.push([n, dev.reloads]); return {}; } };
  const r0 = dev.reloads;
  const done = await h.logout(dev);
  const left = Array.from({ length: dev.local.length }, (_, i) => dev.local.key(i)).filter((k) => k && k.startsWith(h.PREFIX));
  const ok = done && J(dels) === J([['rushup-bank', r0]]) && !h.loggedIn(dev) && left.length === 0;
  return { ok, detail: J({ done, dels, r0, left: left.length, loggedIn: h.loggedIn(dev) }) };
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let r;
    try { r = await T[name](); } catch (e) { r = { ok: false, detail: '丟錯:' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e) }; }
    if (!r.ok && !HAVE) r.detail = '(還沒有 js/bank-db.js)' + r.detail;
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + String(r.detail).slice(0, 600));
  }
  console.log(pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
