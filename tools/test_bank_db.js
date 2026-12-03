/* 課程題取題(js/bank.js 的課程題部分與 js/bank-db.js):node tools/test_bank_db.js
   node + vm;假的 CLOUD 與 client.rpc、假的 IndexedDB(tools/fixtures/bank_db/fake_env.js)。不開瀏覽器、不連網。
   「守住現況」的項目在加課程題之前就該通過;tools/fixtures/bank_db/bank_static.js 是加課程題之前的 js/bank.js,拿來逐一比對。 */
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('./fixtures/bank_db/fake_env.js');

const J = JSON.stringify;
const HAVE = fs.existsSync(path.join(E.REPO, 'js/bank-db.js'));
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const counted = (r) => { let n = 0; return Object.assign(() => { n++; return r(); }, { calls: () => n }); };
const ids = (p, n, pre) => Array.from({ length: n }, (_, i) => p + '-' + (pre || 'zz') + String(i + 1).padStart(2, '0'));
const items = (list, size) => list.map((id) => E.fakeItem(id, size));
const metaFor = (list) => ({ v: 1, items: list.map(E.metaOf) });
/* 一個有課程題的頁面:索引、設定、雲端、IndexedDB 都是假的 */
function dbPage(list, o) {
  const opt = o || {};
  const net = opt.net || E.fakeCloud({ items: list, uid: opt.uid, user: opt.user, noClient: opt.noClient });
  const idb = opt.idb || E.fakeIdb();
  const pg = E.page({ dbMeta: metaFor(opt.meta || list), config: opt.config || { mediaBase: "", pickDb: true }, cloud: net.cloud, idb, offline: opt.offline, setTimeout: opt.setTimeout, location: opt.location });
  return Object.assign(pg, { net, idb });
}
const T = {};

/* ================= 沒有課程題時跟改之前一樣 ================= */
async function sameAsBefore(make) {
  const old = E.page({ bankFile: 'tools/fixtures/bank_db/bank_static.js', withDb: false });
  const pg = make();
  const bad = [];
  const eq = (what, a, b) => { if (J(a) !== J(b)) bad.push(what); };
  eq('meta()', await old.B.meta(), await pg.B.meta());
  for (const p of ['1', '2', '3', '4', '5', '6', '7']) eq('meta ' + p, await old.B.meta(p), await pg.B.meta(p));
  const all = (await old.B.meta()).map((r) => r.id);
  const probe = all.concat(['l2-02', 'p5-nope', 'x', 'l2-zz01', 'p7-b1-1:2']);
  eq('get', await old.B.get(probe), await pg.B.get(probe));
  const rows = await old.B.meta();
  let n = 0;
  for (const p of ['1', '2', '3', '4', '5', '6', '7']) {
    const mine = rows.filter((r) => r.part === p);
    const vals = (k) => [...new Set(mine.map((r) => r[k]).filter((v) => typeof v === 'string'))];
    const wheres = [{}, { difficulty: vals('difficulty').slice(0, 1) }, { category: vals('category').slice(0, 2) }, { type: vals('type').slice(0, 1) }, { format: vals('format').slice(0, 1), maxWords: 300 }]
      .filter((w) => Object.values(w).every((v) => !Array.isArray(v) || v.length));
    for (let seed = 1; seed <= 12; seed++) {
      const r0 = rng(seed * 7);
      const records = {};
      mine.forEach((r) => {
        const keys = r.size && r.part !== '1' && r.part !== '2' && r.part !== '5' ? Array.from({ length: r.size }, (_, i) => r.id + ':' + (p === '6' ? i + 1 : i)) : [r.id];
        keys.forEach((k) => { const x = r0(); if (x < 0.3) records[k] = { ok: false }; else if (x < 0.7) records[k] = { ok: true }; });
      });
      for (const where of wheres) {
        for (const order of [undefined, 'fresh', 'random', 'listed']) {
          for (const extra of [{}, { db: true }, { exclude: mine.slice(0, 3).map((r) => r.id) }, { within: mine.slice(2, 40).map((r) => r.id) }]) {
            const spec = Object.assign({ part: p, n: 1 + (seed * 5) % 30, where, order, records }, extra);
            const ra = counted(rng(seed)), rb = counted(rng(seed));
            const a = await old.B.pick(Object.assign({}, spec, { db: undefined, random: ra }));
            const b = await pg.B.pick(Object.assign({}, spec, { random: rb }));
            n++;
            if (J(a) !== J(b) || ra.calls() !== rb.calls()) bad.push('pick ' + J({ p, seed, where, order, extra: Object.keys(extra) }));
          }
        }
      }
    }
  }
  return { bad, n, pg };
}
T['守住現況:只載 js/bank.js 的頁(現在的上課頁、Node 的課程工具),meta、get、pick 跟改之前逐一相同(同樣的輸入、同樣的亂數)'] = async () => {
  const r = await sameAsBefore(() => E.page({ withDb: false }));
  return { ok: !r.bad.length && r.n > 3000, detail: r.n + ' 組 pick;不同:' + r.bad.slice(0, 3).join(' | ') };
};
T['空的課程題索引、設定與取題程式都載了(登入的頁):結果跟改之前逐一相同;不呼叫雲端、不開 IndexedDB(索引用空的,設定用 repo 的)'] = async () => {
  const net = E.fakeCloud({});
  const idb = E.fakeIdb();
  const r = await sameAsBefore(() => E.page({ dbMeta: { v: 1, items: [] }, config: 'repo', cloud: net.cloud, idb }));
  await r.pg.B.ready(); await r.pg.B.prepare(['p5-b1-01', 'l3-11']); await E.tick();
  const ok = !r.bad.length && net.calls.length === 0 && idb.counts.open === 0 && !!r.pg.D && r.pg.B.isDb('p5-b1-01') === false;
  return { ok, detail: J({ n: r.n, bad: r.bad.slice(0, 3), rpc: net.calls.length, open: idb.counts.open }) };
};

/* ================= 索引 ================= */
T['索引合併:課程題排在同一個 Part 的題庫題後面、帶 db: true、凍結;跟題庫題號重複、自己重複、格式不對、Part 對不上的丟掉並印錯誤'] = async () => {
  const good = ['l2-zz01', 'p5-zz01', 'p7-zz01', 'l3-zz01'];
  const meta = metaFor(items(good));
  meta.items.push({ id: 'l2-01', part: '2', difficulty: '基礎', category: 'WH問句', canYou: false }, Object.assign({}, meta.items[0]),
    { id: 'p5-ZZ', part: '5', difficulty: '基礎', category: 'x' }, { id: 'p5-zz09', part: '6', types: ['詞彙'], size: 1 }, { id: 'p6-zz09', part: '6', types: [] });
  const pg = E.page({ dbMeta: meta, config: { mediaBase: '', pickDb: true } });
  const all = await pg.B.meta();
  const p2 = await pg.B.meta('2');
  const old = await E.page({ withDb: false }).B.meta('2');
  const dbs = all.filter((r) => r.db).map((r) => r.id);
  const lastP2 = p2[p2.length - 1];
  const ok = J(dbs.slice().sort()) === J(good.slice().sort()) && J(p2.slice(0, -1).map((r) => r.id)) === J(old.map((r) => r.id)) && lastP2.id === 'l2-zz01' && lastP2.db === true
    && Object.isFrozen(lastP2) && Object.isFrozen(all) && Object.isFrozen(all.find((r) => r.id === 'p7-zz01').ptypes)
    && all.findIndex((r) => r.id === 'p5-zz01') === all.filter((r) => r.part <= '5').length - 1 && pg.logs.error.length === 5 && !all.some((r) => r.id === 'l2-01' && r.db);
  return { ok, detail: J({ dbs, errors: pg.logs.error.length }) };
};
T['課程題索引沒載到:有載設定或取題程式的頁 meta、get、pick 都失敗(不當成沒有課程題);沒載的頁照舊'] = async () => {
  const pg = E.page({ config: { mediaBase: '', pickDb: true } });
  const fail = async (p) => p.then(() => 'ok', () => 'fail');
  const r = [await fail(pg.B.meta()), await fail(pg.B.get(['p5-b1-01'])), await fail(pg.B.pick({ part: '5', n: 1 }))];
  const plain = E.page({ withDb: false });
  const ok = r.every((x) => x === 'fail') && (await plain.B.meta()).length > 500 && (await pg.B.prepare(['p5-b1-01'])).ok === false;
  return { ok, detail: r.join(',') };
};

/* ================= pick ================= */
T['pick:沒給 db: true 不選課程題;給了時同一狀態題庫題全部排在課程題前面(沒做過的題庫題還有就不選課程題);pickDb: false 時不選'] = async () => {
  const mine = ids('p5', 6);
  const pg = dbPage(items(mine));
  const p5 = (await pg.B.meta('5')).filter((r) => !r.db).map((r) => r.id);
  const none = await pg.B.pick({ part: '5', n: 999, records: {} });
  const fresh = await pg.B.pick({ part: '5', n: p5.length, records: {}, db: true, random: rng(3) });
  const allDone = Object.fromEntries(p5.map((id, i) => [id, { ok: i % 2 === 0 }]));
  const order = await pg.B.pick({ part: '5', n: 999, records: Object.assign({ [mine[0]]: { ok: false }, [mine[1]]: { ok: true } }, allDone), db: true, random: rng(4) });
  const cls = (id) => { const r = order.indexOf(id); return r; };
  const g = (id) => { const rec = Object.assign({ [mine[0]]: { ok: false }, [mine[1]]: { ok: true } }, allDone)[id]; const st = !rec ? 0 : rec.ok ? 4 : 2; return st + (mine.indexOf(id) > -1 ? 1 : 0); };
  const sorted = order.every((id, i) => i === 0 || g(order[i - 1]) <= g(id));
  const off = dbPage(items(mine), { config: { mediaBase: '', pickDb: false } });
  const offPick = await off.B.pick({ part: '5', n: 999, records: allDone, db: true });
  const ok = !none.some((id) => mine.indexOf(id) > -1) && !fresh.some((id) => mine.indexOf(id) > -1) && fresh.length === p5.length
    && J(order.slice(0, 4).sort()) === J(mine.slice(2).sort()) && cls(mine[0]) > -1 && sorted && order.length === p5.length + 6
    && !offPick.some((id) => mine.indexOf(id) > -1);
  return { ok, detail: J({ first: order.slice(0, 5), sorted }) };
};
T['pick:已知下架(雲端沒有、bank_rev 停用)的課程題不選'] = async () => {
  const mine = ids('l2', 4);
  const pg = dbPage(items(mine.slice(0, 3)), { meta: items(mine) });
  pg.net.server.retired.add(mine[1]);
  await pg.B.ready();
  await pg.B.prepare(mine);
  const p2 = (await pg.B.meta('2')).filter((r) => !r.db).map((r) => r.id);
  const done = Object.fromEntries(p2.map((id) => [id, { ok: true }]));
  const got = await pg.B.pick({ part: '2', n: 999, records: done, db: true, random: rng(5) });
  const ok = got.indexOf(mine[1]) < 0 && got.indexOf(mine[3]) < 0 && got.indexOf(mine[0]) > -1 && got.indexOf(mine[2]) > -1 && pg.B.gone(mine[3]) && pg.B.gone(mine[1]);
  return { ok, detail: J(got.slice(0, 4)) };
};

/* ================= prepare ================= */
T['prepare:照順序裝箱、依序送(21 題分 20+1、20 題一次、9 組分 8+1、P6 五組 20 小題一次、六組分 5+1);快取有的不再送'] = async () => {
  const s21 = ids('p5', 21), s20 = ids('l2', 20), g9 = ids('p7', 9), p6 = ids('p6', 11);
  const list = items(s21).concat(items(s20), items(g9, 2), items(p6));
  const pg = dbPage(list);
  const sizes = () => pg.net.gets().map((c) => c.args.ids.length);
  const a = await pg.B.prepare(s21); const r1 = sizes();
  pg.net.calls.length = 0; await pg.B.prepare(s20); const r2 = sizes();
  pg.net.calls.length = 0; await pg.B.prepare(g9); const r3 = sizes();
  pg.net.calls.length = 0; await pg.B.prepare(p6.slice(0, 5)); const r4 = sizes();
  pg.net.calls.length = 0; await pg.B.prepare(p6); const r5 = sizes();
  pg.net.calls.length = 0; await pg.B.prepare(s21.concat(s20)); const r6 = sizes();
  const order = a.ok && a.ready.length === 21;
  const ok = order && J(r1) === '[20,1]' && J(r2) === '[20]' && J(r3) === '[8,1]' && J(r4) === '[5]' && J(r5) === '[5,1]' && J(r6) === '[]';
  return { ok, detail: J({ r1, r2, r3, r4, r5, r6 }) };
};
T['prepare:組回來的題目跟原本的題目逐字相同(單題、題組、P6 空格號);雲端沒回的記成下架;形狀不對的當成下架、只印題號'] = async () => {
  const list = ['l1-zz01', 'l2-zz01', 'l3-zz01', 'l4-zz01', 'p5-zz01', 'p6-zz01', 'p7-zz01'];
  const bad = ['p6-zz02', 'p5-zz02', 'p7-zz02'];
  const src = items(list.concat(bad));
  const pg = dbPage(src.concat(), { meta: src.concat(items(['p5-zz03'])) });
  const broken = pg.net.server.items;
  broken.get('p6-zz02').questions[2].num = 7;
  broken.get('p5-zz02').answer = 9;
  broken.get('p7-zz02').questions.pop();
  const r = await pg.B.prepare(list.concat(bad, ['p5-zz03']));
  const got = await pg.B.get(list);
  /* 照片提示畫面不用(組回來時不收),其他逐字相同 */
  const want = items(list).map((it) => { const x = Object.assign({}, it); delete x.photoPrompt; return x; });
  const ok = E.canon(got) === E.canon(want) && !J(got).includes('photoPrompt') && J(r.gone.slice().sort()) === J(bad.concat(['p5-zz03']).sort()) && r.ok
    && pg.logs.error.length === 3 && !pg.logs.error.some((m) => /測試/.test(m)) && pg.logs.error.every((m) => bad.some((id) => m.indexOf(id) > -1));
  return { ok, detail: J({ gone: r.gone, errors: pg.logs.error }) };
};
T['prepare:送的參數只有 ids(不加標頭、不用 GET);格式不對的題號不送;重複的只送一次'] = async () => {
  const list = ids('p5', 3);
  const pg = dbPage(items(list));
  await pg.B.prepare([list[0], 'P5-BAD', list[1], list[0], 'p5-b1-01', list[2]]);
  const g = pg.net.gets();
  const ok = g.length === 1 && J(g[0].args) === J({ ids: list }) && g[0].argc === 2 && pg.net.revs().every((c) => c.argc === 1);
  return { ok, detail: J(g.map((c) => [c.args, c.argc])) };
};

/* ================= get ================= */
T['get:還沒備好的課程題整個失敗(code bank_not_ready,列出題號),soft 時那一格是 null;備好的回複本,改了不影響;題庫題照舊'] = async () => {
  const list = ids('p6', 2);
  const pg = dbPage(items(list));
  let err = null;
  try { await pg.B.get(['p5-b1-01', list[0]]); } catch (e) { err = e; }
  const soft = await pg.B.get(['p5-b1-01', list[0]], { soft: true });
  await pg.B.prepare([list[0]]);
  const [a] = await pg.B.get([list[0]]);
  a.questions[0].answer = 3; a.title = 'x';
  const [b, c] = await pg.B.get([list[0], 'p5-b1-01']);
  const ok = err && err.code === 'bank_not_ready' && J(err.ids) === J([list[0]]) && soft[0].id === 'p5-b1-01' && soft[1] === null
    && E.canon(b) === E.canon(E.fakeItem(list[0])) && c.id === 'p5-b1-01';
  return { ok, detail: J({ code: err && err.code, soft: soft.map((x) => x && x.id) }) };
};

/* ================= 錯誤對照 ================= */
async function codeOf(mode, o) {
  const opt = o || {};
  const list = ids('p5', 2);
  const pg = dbPage(items(list), opt);
  if (mode) pg.net.server.mode = (fn) => (fn === 'bank_get' ? mode() : null);
  if (opt.gone) pg.net.cloud.gone = opt.gone;
  if (opt.live !== undefined) pg.net.server.live = opt.live;
  const r = await pg.B.prepare(list);
  return { r, pg };
}
T['錯誤對照:雲端的每一種錯誤換成對的代碼;一律 resolve,不寫成下架'] = async () => {
  const thrown = () => { throw new TypeError('Failed to fetch'); };
  const cases = [
    ['bank:login_required', () => E.errRes('bank:login_required', 'PT401', 401), 'login'],
    ['42501', () => E.errRes('permission denied for function bank_get', '42501', 401), 'login'],
    ['PGRST301', () => E.errRes('JWT expired', 'PGRST301', 401), 'login'],
    ['bank:closed', () => E.errRes('bank:closed', 'PT503', 503), 'closed'],
    ['bank:rule_missing', () => E.errRes('bank:rule_missing', 'PT503', 503, 'day_q'), 'closed'],
    ['PGRST202', () => E.errRes('Could not find the function public.bank_get(ids) in the schema cache', 'PGRST202', 404), 'closed'],
    ['HTTP 404', () => E.errRes('Not Found', '', 404), 'closed'],
    ['bank:day_limit', () => E.errRes('bank:day_limit', 'PT429', 429, '{"used":140,"want":20,"max":150,"yday":0,"max2":225,"left":10}'), 'day_limit'],
    ['bank:hour_limit', () => E.errRes('bank:hour_limit', 'PT429', 429, '{"calls":30,"max":30}'), 'hour_limit'],
    ['bank:bad_ids', () => E.errRes('bank:bad_ids', 'PT400', 400), 'failed'],
    ['bank:no_rollback', () => E.errRes('bank:no_rollback', 'PT400', 400), 'failed'],
    ['HTTP 500', () => E.errRes('internal', 'XX000', 500), 'failed'],
    ['failed to fetch', () => E.errRes('TypeError: Failed to fetch', '', 0), 'offline'],
    ['丟出 Failed to fetch', thrown, 'offline'],
    ['NetworkError', () => E.errRes('NetworkError when attempting to fetch resource.', '', 0), 'offline'],
  ];
  const bad = [];
  let day = null;
  for (const [name, mode, want] of cases) {
    const { r } = await codeOf(mode);
    if (r.error !== want || r.ok || r.gone.length || r.missing.length !== 2) bad.push(name + '→' + r.error);
    if (name === 'bank:day_limit') day = r.detail;
  }
  const solo = [
    ['離線', { offline: true }, 'offline'], ['雲端元件沒載', { noClient: true }, 'reload'], ['沒登入', { user: null }, 'login'],
    ['別的分頁換了帳號', { gone: '這個分頁的帳號已經登出\n請重新整理' }, 'account'],
  ];
  for (const [name, opt, want] of solo) {
    const { r, pg } = await codeOf(null, opt);
    if (r.error !== want || pg.net.gets().length) bad.push(name + '→' + r.error);
    if (want === 'account' && !/重新整理/.test(String(r.detail))) bad.push('account detail');
  }
  const { r: z } = await codeOf(() => ({ data: [], error: null, status: 200 }), { live: 0 });
  if (z.error !== 'closed' || z.gone.length) bad.push('一題都沒回→' + z.error);
  return { ok: !bad.length && day && day.left === 10, detail: bad.join(' | ') + ' ' + J(day) };
};
T['錯誤對照:15 秒沒回算逾時;一次太多被拒時對半切再送,切到一題還被拒是 failed'] = async () => {
  const fast = (fn, ms) => setTimeout(fn, ms >= 3000 ? 0 : ms);
  const list = ids('p5', 2);
  const pg = dbPage(items(list), { setTimeout: fast });
  pg.net.server.mode = (fn) => (fn === 'bank_get' ? { then() {} } : null);
  const t = await pg.B.prepare(list);
  const p4 = ids('p5', 4);
  const cut = dbPage(items(p4));
  cut.net.server.mode = (fn, args) => (fn === 'bank_get' && args.ids.length > 1 ? E.errRes('bank:per_call_limit', 'PT400', 400, '{"q":21,"sets":0,"max_q":20,"max_sets":8}') : null);
  const c = await cut.B.prepare(p4);
  const one = dbPage(items(list));
  one.net.server.mode = (fn) => (fn === 'bank_get' ? E.errRes('bank:per_call_limit', 'PT400', 400) : null);
  const o = await one.B.prepare(list);
  const ok = t.error === 'timeout' && c.ok && c.ready.length === 4 && J(cut.net.gets().map((x) => x.args.ids.length)) === '[4,2,1,1,2,1,1]' && o.error === 'failed' && one.net.gets().length === 2;
  return { ok, detail: J({ t: t.error, cut: cut.net.gets().map((x) => x.args.ids.length), o: o.error }) };
};

/* ================= 音檔與照片 ================= */
T['媒體網址:設定空白回 null;合格的相對路徑接上設定的位置;..、//、完整網址、奇怪副檔名、不安全的位置回 null;題庫題回原本的路徑'] = async () => {
  const list = ['l1-zz01', 'l2-zz01', 'l3-zz01', 'l2-zz02', 'l2-zz03', 'l2-zz04', 'l2-zz05'];
  const run = async (base) => {
    const pg = dbPage(items(list), { config: { mediaBase: base, pickDb: true } });
    const m = pg.net.server.media;
    m.set('l1-zz01', { audio: 'a/k3x9.mp3', photo: 'p/q7w2.jpg' }); m.set('l2-zz01', { audio: 'z8.mp3' }); m.set('l3-zz01', { audio: 's/t5.webp' });
    m.set('l2-zz02', { audio: '../x.mp3' }); m.set('l2-zz03', { audio: 'a//b.mp3' }); m.set('l2-zz04', { audio: 'https://x.test/a.mp3' }); m.set('l2-zz05', { audio: 'a.exe' });
    await pg.B.prepare(list);
    return pg;
  };
  const off = await run('');
  const on = await run('https://media.example.test/c/');
  const local = await run('http://127.0.0.1:9601/__media/');
  const same = await run('/media/');
  const evil = await run('http://media.example.test/');
  const bad = [];
  if (off.B.audioUrl('l1-zz01') !== null || off.B.photoUrl('l1-zz01') !== null) bad.push('空白');
  if (on.B.audioUrl('l1-zz01') !== 'https://media.example.test/c/a/k3x9.mp3' || on.B.photoUrl('l1-zz01') !== 'https://media.example.test/c/p/q7w2.jpg') bad.push('https');
  if (on.B.audioUrl('l3-zz01') !== 'https://media.example.test/c/s/t5.webp' || on.B.photoUrl('l2-zz01') !== null) bad.push('組、沒有照片');
  if (['l2-zz02', 'l2-zz03', 'l2-zz04', 'l2-zz05'].some((id) => on.B.audioUrl(id) !== null)) bad.push('不合格的路徑');
  if (local.B.audioUrl('l2-zz01') !== 'http://127.0.0.1:9601/__media/z8.mp3' || same.B.audioUrl('l2-zz01') !== '/media/z8.mp3' || evil.B.audioUrl('l2-zz01') !== null) bad.push('位置');
  if (on.B.audioUrl('l2-01') !== 'audio/l2-01.mp3' || on.B.photoUrl('l1-01') !== 'img/listening/l1-01.jpg' || on.D.audioUrl('l3-11') !== 'audio/l3-11.mp3') bad.push('題庫題');
  if (E.page({ withDb: false }).B.audioUrl('l2-01') !== 'audio/l2-01.mp3') bad.push('沒載取題程式');
  return { ok: !bad.length, detail: bad.join(' | ') };
};

T['媒體位置:同網域只收 /media/ 底下(服務工作程式不經手的位置);/、/img/、/__media/、同網域的完整網址不在 /media/ 底下都當作沒設'] = async () => {
  const list = ['l2-zz01'];
  const url = async (base, loc) => {
    const pg = dbPage(items(list), { config: { mediaBase: base, pickDb: true }, location: loc });
    pg.net.server.media.set('l2-zz01', { audio: 'k3x9.mp3' });
    await pg.B.prepare(list);
    return pg.B.audioUrl('l2-zz01');
  };
  const got = {};
  for (const b of ['/media/', '/media/c/', '/', '/img/', '/__media/', '/mediax/', 'https://site.example.test/img/', 'https://site.example.test/media/', 'https://other.example.test/img/']) got[b] = await url(b);
  const want = { '/media/': '/media/k3x9.mp3', '/media/c/': '/media/c/k3x9.mp3', '/': null, '/img/': null, '/__media/': null, '/mediax/': null,
    'https://site.example.test/img/': null, 'https://site.example.test/media/': 'https://site.example.test/media/k3x9.mp3', 'https://other.example.test/img/': 'https://other.example.test/img/k3x9.mp3' };
  return { ok: J(got) === J(want), detail: J(got) };
};
T['媒體路徑含這一題的題號(或去掉 Part 前綴的那一段)當作沒有、記一行錯誤;只是剛好含那幾個字的隨機檔名照收'] = async () => {
  const list = ['l2-zz01', 'l2-zz02', 'l1-zz03', 'l2-zz04', 'p7-zz05', 'l2-zz06'];
  const pg = dbPage(items(list), { config: { mediaBase: 'https://media.example.test/', pickDb: true } });
  const m = pg.net.server.media;
  m.set('l2-zz01', { audio: 'l2-zz01.mp3' }); m.set('l2-zz02', { audio: 'audio/zz02.mp3' }); m.set('l1-zz03', { audio: 'a/k3.mp3', photo: 'img/listening/l1-zz03.jpg' });
  m.set('l2-zz04', { audio: 'q/kzz04x9.mp3' }); m.set('p7-zz05', { audio: 'b/p7-zz05_a.webp' }); m.set('l2-zz06', { audio: 'x/zz06/a.mp3' });
  await pg.B.prepare(list);
  const got = list.map((id) => pg.B.audioUrl(id));
  const photo = pg.B.photoUrl('l1-zz03');
  const want = [null, null, 'https://media.example.test/a/k3.mp3', 'https://media.example.test/q/kzz04x9.mp3', null, null];
  const errs = pg.logs.error.filter((e) => /題號/.test(e)).length;
  return { ok: J(got) === J(want) && photo === null && errs >= 4, detail: J({ got, photo, errs, logs: pg.logs.error.slice(0, 3) }) };
};
T['組回題目只留畫面用的欄位:資料庫多給的內部欄位(照片提示、審題紀錄、產生的模型)不收、不存進這台的快取'] = async () => {
  const list = ['l1-zz01', 'p5-zz01', 'p7-zz01', 'l3-zz01'];
  const its = items(list).map((it) => Object.assign({}, it, { reviewLog: ['測試紀錄'], sourceModel: '測試模型', promptVersion: 't1' }));
  its[2].questions = its[2].questions.map((q) => Object.assign({}, q, { distractorPattern: '測試' }));
  its[2].passages = its[2].passages.map((p) => Object.assign({}, p, { note: '測試' }));
  const pg = dbPage(its);
  await pg.B.prepare(list);
  const got = pg.D.cached(list);
  const s = J(got) + J(pg.idb.rows(E.DB_NAME, 'items'));
  const leaked = ['photoPrompt', 'reviewLog', 'sourceModel', 'promptVersion', 'distractorPattern', '"note"'].filter((k) => s.indexOf(k) > -1);
  const kept = got[0] && got[0].photoAlt && got[0].transcriptZh && got[1] && got[1].question && got[1].translation && got[2] && got[2].passages[0].content
    && got[2].questions[0].q && got[2].questions[0].explanation && got[3] && got[3].dialogue && got[3].questions.length === 3;
  return { ok: !leaked.length && !!kept, detail: J({ leaked, got: got.map((x) => x && Object.keys(x)) }) };
};
T['畫過或備過課程題的頁:從上一頁快取回來、帳號已經換了才重新載入;沒有課程題、帳號沒換、不是從快取回來都不重新載入'] = async () => {
  const list = ['p5-zz01'];
  const a = dbPage(items(list));
  a.fire('pageshow', { persisted: true });
  a.net.cloud.gone = '換人了';
  a.fire('pageshow', { persisted: true });
  const before = a.ctx.location.reloads;
  a.net.cloud.gone = '';
  await a.B.prepare(list);
  a.fire('pageshow', { persisted: true });
  a.net.cloud.gone = '換人了';
  a.fire('pageshow', { persisted: false });
  const quiet = a.ctx.location.reloads;
  a.fire('pageshow', { persisted: true });
  return { ok: before === 0 && quiet === 0 && a.ctx.location.reloads === 1, detail: J([before, quiet, a.ctx.location.reloads]) };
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
