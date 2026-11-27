/* 課程題(題目在雲端,data/bank-meta-db.js 是索引)在錯題本、每日複習的待複習數、首頁待複習數的資料面。
   node + vm:載真題庫 data/*.js、js/sync-merge.js、js/wrongbook.js、js/hub.js;假的課程題索引與假的 BANK_DB(只做同步的 isDb、gone、cached 與 prepare)。
   題文一看就是假的(「測試題一」)。不開瀏覽器、不連網。用法:node tools/test_bank_pages.js */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const F = require('./fixtures/bank_db/fake_env.js');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const J = (x) => JSON.stringify(x);

function makeStore(init) {
  const m = new Map(Object.entries(init || {}).map(([k, v]) => [k, J(v)]));
  return { get: (k, fb) => (m.has(k) ? JSON.parse(m.get(k)) : fb), set: (k, v) => { m.set(k, J(v)); } };
}
/* 假的 BANK_DB:have 是雲端拿得到的題(prepare 拿到之後 cached 才有),gone 是下架的題 */
function fakeDb(meta, o) {
  const opt = o || {};
  const ids = new Set(meta.map((r) => r.id));
  const mem = new Map(), calls = [];
  const gone = new Set(opt.gone || []);
  return {
    calls,
    isDb: (id) => ids.has(id),
    gone: (id) => ids.has(id) && gone.has(id),
    sizeOf: (id) => { const r = meta.find((x) => x.id === id); return r ? r.size || 1 : null; },
    ready: () => Promise.resolve(),
    cached: (list) => list.map((id) => (mem.has(id) ? JSON.parse(J(mem.get(id))) : null)),
    prepare: (list, p) => {
      calls.push({ ids: list.slice(), cacheOnly: !!(p && p.cacheOnly) });
      if (opt.error && !(p && p.cacheOnly)) return Promise.resolve({ ok: false, ready: [], gone: [], missing: list.slice(), error: opt.error });
      const ready = list.filter((id) => (opt.have || {})[id] && (!(p && p.cacheOnly) || (opt.cache || []).indexOf(id) > -1));
      ready.forEach((id) => mem.set(id, opt.have[id]));
      return Promise.resolve({ ok: true, ready, gone: [], missing: list.filter((id) => ready.indexOf(id) < 0), error: null });
    },
  };
}
function sandbox(o) {
  const opt = o || {};
  const ctx = { console, Promise, setTimeout, clearTimeout };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['data/part5.js', 'data/part6.js', 'data/part7.js', 'data/listening.js'].forEach((f) => vm.runInContext(read(f), ctx, { filename: f }));
  const ptl = /function passTypeLabel\(t\) \{[\s\S]*?\n\}/.exec(read('js/common.js'));
  vm.runInContext(ptl[0], ctx);
  ctx.LETTERS = ['A', 'B', 'C', 'D'];
  ctx.store = makeStore(opt.store);
  if (opt.meta) ctx.BANK_META_DB = { v: 1, items: opt.meta };
  if (opt.db) ctx.BANK_DB = opt.db;
  vm.runInContext(read('js/sync-merge.js'), ctx, { filename: 'js/sync-merge.js' });
  vm.runInContext(read('js/wrongbook.js'), ctx, { filename: 'js/wrongbook.js' });
  if (opt.hub) {
    ctx.document = { readyState: 'complete', querySelector: () => null, addEventListener() {} };
    ctx.addEventListener = () => {};
    ctx.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ retired: [] }) });
    vm.runInContext(read('js/hub.js'), ctx, { filename: 'js/hub.js' });
  }
  return ctx;
}

/* 假的課程題:P5、聽力 1/2 各幾題,P6、P7、聽力 3 各一組 */
const ITEMS = ['p5-zz01', 'p5-zz02', 'p5-zz03', 'l1-zz01', 'l2-zz01', 'l2-zz02', 'p6-zz01', 'p7-zz01', 'l3-zz01'].map((id) => F.fakeItem(id));
const META = ITEMS.map(F.metaOf);
const HAVE = Object.fromEntries(ITEMS.map((it) => [it.id, it]));
const T0 = 1764000000000;
/* 作答紀錄:每個 Part 一些題庫題答錯、一些答對,課程題全部答錯(比題庫題早錯,一回複習先出) */
function records(unknown) {
  const B = sandbox();
  const s = {};
  const put = (k, key, ok, t) => { (s[k] = s[k] || {})[key] = { c: 0, ok, t }; };
  B.TOEIC.part5.slice(0, 30).forEach((q, i) => put('drill_p5', q.id, i % 3 === 0, T0 + i * 1000));
  B.TOEIC.listening.p2.slice(0, 12).forEach((q, i) => put('listen_p2', q.id, i % 2 === 0, T0 + i * 1000));
  B.TOEIC.listening.p1.slice(0, 6).forEach((q, i) => put('listen_p1', q.id, false, T0 + i * 1000));
  B.TOEIC.part6.slice(0, 4).forEach((set, si) => set.questions.forEach((q) => put('drill_p6', set.id + ':' + q.num, si % 2 === 1, T0 + si)));
  ['p5-zz01', 'p5-zz02', 'p5-zz03'].forEach((id, i) => put('drill_p5', id, false, T0 - 50000 + i));
  put('listen_p1', 'l1-zz01', false, T0 - 60000);
  ['l2-zz01', 'l2-zz02'].forEach((id) => put('listen_p2', id, false, T0 - 70000));
  [1, 3].forEach((n) => put('drill_p6', 'p6-zz01:' + n, false, T0 - 80000));
  [0, 2].forEach((n) => put('drill_p7', 'p7-zz01:' + n, false, T0 - 90000));
  put('listen_p3', 'l3-zz01:1', false, T0 - 95000);
  if (unknown !== false) put('drill_p5', 'p5-zz99', false, T0 + 99000);   // 索引裡沒有的題號(不認得;首頁的數字本來就會算進去,比對一致時不放)
  return s;
}
const PARTS = ['5', '6', '7', '1', '2', '3', '4'];
const shape = (W) => PARTS.map((p) => ({ p, items: W.items(p).map((x) => [x.key, x.group, x.src, x.c, x.t]), groups: W.groups(p).map((g) => [g.name, g.items.length]),
  count: W.count(p), sets: W.setCount(p), round: (() => { const r = W.round(p); return [r.n, r.rest, r.total, J(r.units).length]; })() }));

const T = {};
T['沒有課程題(索引是空的)時,錯題本的每個 Part、分組、一回複習、題數跟沒載課程題時逐一相同,也不向雲端要題'] = () => {
  const rec = records();
  const db = fakeDb([]);
  const a = sandbox({ store: rec }), b = sandbox({ store: rec, meta: [], db });
  const same = J(shape(a.WRONGBOOK)) === J(shape(b.WRONGBOOK));
  return { ok: same && db.calls.length === 0, detail: J({ same, calls: db.calls.length }) };
};
T['索引裡的課程題照題庫題一樣進錯題本:排在同一個 Part 的題庫題後面,題目還沒讀到時是 null,組名只看索引;不在索引的題號不算'] = () => {
  const W = sandbox({ store: records(), meta: META, db: fakeDb(META) }).WRONGBOOK;
  if (typeof W.attach !== 'function') return { ok: false, detail: '還沒有 WRONGBOOK.attach' };
  const p5 = W.items('5'), tail = p5.slice(-3);
  const ok1 = J(tail.map((x) => [x.key, x.q, x.group])) === J([['p5-zz01', null, '詞性變化'], ['p5-zz02', null, '詞性變化'], ['p5-zz03', null, '詞性變化']]);
  const p6 = W.items('6').filter((x) => /zz/.test(x.key)).map((x) => [x.key, x.group]);
  const p7 = W.items('7').filter((x) => /zz/.test(x.key)).map((x) => x.key);
  const l3 = W.items('3').filter((x) => /zz/.test(x.key)).map((x) => [x.key, x.group]);
  const ok2 = J(p6) === J([['p6-zz01:1', '詞彙'], ['p6-zz01:3', '詞彙']]) && J(p7) === J(['p7-zz01:0', 'p7-zz01:2']) && J(l3) === J([['l3-zz01:1', '課程對話']]);
  const ok3 = !p5.some((x) => x.key === 'p5-zz99') && W.stem(tail[0]) === '課程題' && W.count('5') === p5.length;
  return { ok: ok1 && ok2 && ok3, detail: J({ tail: tail.map((x) => [x.key, x.q, x.group]), p6, p7, l3, stem: W.stem(tail[0]) }) };
};
T['已知下架的課程題不進錯題本;首頁待複習數(Part 5、聽力 1/2)跟錯題本一致'] = async () => {
  const rec = records(false);
  const db = fakeDb(META, { gone: ['p5-zz02', 'l2-zz01'] });
  const c = sandbox({ store: rec, meta: META, db, hub: true });
  const W = c.WRONGBOOK;
  const keys = W.items('5').concat(W.items('2')).map((x) => x.key);
  const wb = W.count('5') + W.count('1') + W.count('2');
  const hub = await c.HUB.pending();
  const noPhrase = !Object.keys(rec).some((k) => k === 'phrase_drill');
  const bankUnknown = Object.keys(rec.drill_p5).filter((k) => !/zz/.test(k) && !c.TOEIC.part5.some((q) => q.id === k)).length;
  const ok = keys.indexOf('p5-zz02') < 0 && keys.indexOf('l2-zz01') < 0 && keys.indexOf('p5-zz01') > -1 && noPhrase && bankUnknown === 0 && hub === wb;
  return { ok, detail: J({ wb, hub, gone: keys.filter((k) => /zz0[12]/.test(k)) }) };
};
T['讀到題目之後(attach)列上有題目與正解;一回複習只出讀到的題,要先取的題號(need)照最早錯的排;沒讀到的不給練習引擎'] = async () => {
  const db = fakeDb(META, { have: HAVE });
  const W = sandbox({ store: records(), meta: META, db }).WRONGBOOK;
  if (typeof W.need !== 'function') return { ok: false, detail: '還沒有 WRONGBOOK.need' };
  const before = W.round('5');
  const need5 = W.need('5');
  const r0 = W.round('6'), need6 = W.need('6');
  await db.prepare(['p5-zz01', 'p6-zz01']);
  W.attach(db.cached(['p5-zz01', 'p6-zz01']));
  const p5 = W.items('5').filter((x) => /zz/.test(x.key));
  const after = W.round('5'), r6 = W.round('6');
  const unitIds = after.units.map((q) => q.id);
  const set6 = r6.units.filter((u) => u.set.id === 'p6-zz01')[0];
  const ok = before.units.every((q) => q && q.id) && !before.units.some((q) => /zz/.test(q.id)) && J(need6) === J(['p6-zz01'])
    && need5.indexOf('p5-zz01') > -1 && p5[0].q && /^測試題一/.test(p5[0].q.question) && p5[1].q === null
    && unitIds.indexOf('p5-zz01') > -1 && unitIds.indexOf('p5-zz02') < 0 && W.need('5').indexOf('p5-zz01') < 0
    && !!set6 && J(set6.wrongKeys) === J(['p6-zz01:1', 'p6-zz01:3']) && r0.units.every((u) => u.set && u.set.questions);
  return { ok, detail: J({ need5, need6, unitIds: unitIds.filter((x) => /zz/.test(x)), set6: set6 && set6.wrongKeys, q1: p5[1] && p5[1].q }) };
};
T['WRONGBOOK.fetch:要先取的題向雲端取、讀到的接上;取不到時回錯誤代碼、那幾題這一回不出;cacheOnly 只讀這台的快取'] = async () => {
  const ok1 = await (async () => {
    const db = fakeDb(META, { have: HAVE, cache: ['p5-zz03'] });
    const W = sandbox({ store: records(), meta: META, db }).WRONGBOOK;
    if (typeof W.fetch !== 'function') return { ok: false, detail: '還沒有 WRONGBOOK.fetch' };
    const c = await W.fetch(['5'], { cacheOnly: true });
    const onlyCache = W.items('5').filter((x) => x.q && /zz/.test(x.key)).map((x) => x.key);
    const r = await W.fetch(['5'], { round: true });
    const got = W.round('5').units.map((q) => q.id).filter((id) => /zz/.test(id));
    return { ok: c.ok && J(onlyCache) === J(['p5-zz03']) && r.ok && J(got.sort()) === J(['p5-zz01', 'p5-zz02', 'p5-zz03']) && db.calls[0].cacheOnly && !db.calls[1].cacheOnly, detail: J({ onlyCache, got, calls: db.calls }) };
  })();
  if (!ok1.ok) return ok1;
  const db = fakeDb(META, { have: HAVE, error: 'offline' });
  const W = sandbox({ store: records(), meta: META, db }).WRONGBOOK;
  const r = await W.fetch(['5'], { round: true });
  const got = W.round('5').units.map((q) => q.id).filter((id) => /zz/.test(id));
  return { ok: !r.ok && r.error === 'offline' && r.missing === 3 && got.length === 0 && W.round('5').n > 0, detail: J({ r, got }) };
};
T['模擬考交卷的作答碰到還沒讀到的課程題不會出錯(那一筆丟掉)'] = () => {
  const W = sandbox({ store: records(), meta: META, db: fakeDb(META) }).WRONGBOOK;
  let add;
  try { add = W.fromAnswers([['p5-zz01', 1], ['l2-zz01', 0]], T0 + 1e6); } catch (e) { return { ok: false, detail: '丟錯:' + e.message }; }
  return { ok: J(add) === '{}', detail: J(add) };
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let r;
    try { r = await T[name](); } catch (e) { r = { ok: false, detail: '丟錯:' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e) }; }
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + String(r.detail).slice(0, 600));
  }
  console.log(pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
