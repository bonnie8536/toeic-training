/* 教師後台遇到課程題(題目在雲端):老師看學生的錯題清單寫「課程題」;站長在題目回報按「看題目」時向雲端取這一題。
   用 tools/owner_test_kit.js 的假 DOM 與假 Supabase、假的課程題索引與 BANK_DB;題文一看就是假的。不連網。用法:node tools/test_bank_admin.js */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const K = require('./owner_test_kit.js');
const F = require('./fixtures/bank_db/fake_env.js');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const J = (x) => JSON.stringify(x);
const S1 = '5b000000-0000-4000-8000-000000000001';
const NOW = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const row = (uid, k, v) => ({ user_id: uid, k, v, updated_at: iso(NOW - 3600e3) });
const ITEMS = ['p5-zz01', 'p6-zz01'].map((id) => F.fakeItem(id));
const META = { v: 1, items: ITEMS.map(F.metaOf) };

/* 假的 BANK_DB:have 是雲端拿得到的題、gone 是下架的,fail 時每次都取不到 */
function fakeDb(o) {
  const mem = new Map(), calls = [];
  const ids = new Set(META.items.map((r) => r.id));
  return {
    calls, isDb: (id) => ids.has(id), gone: (id) => (o.gone || []).indexOf(id) > -1, ready: () => Promise.resolve(),
    cached: (list) => list.map((id) => (mem.has(id) ? JSON.parse(J(mem.get(id))) : null)),
    prepare: (list) => {
      calls.push(list.slice());
      if (o.fail) return Promise.resolve({ ok: false, ready: [], gone: [], missing: list, error: 'offline' });
      list.forEach((id) => { const it = ITEMS.find((x) => x.id === id); if (it && (o.gone || []).indexOf(id) < 0) mem.set(id, it); });
      return Promise.resolve({ ok: true, ready: list, gone: [], missing: [], error: null });
    },
  };
}
async function open(rows, db) {
  const w = K.world();
  w.progressRows = rows;
  const L = K.context(w, { paid: false });
  const ctx = L.ctx;
  ctx.CLOUD.isOwner = async () => true;
  ctx.CLOUD.accountCheck = () => '';
  ctx.TOEIC = {};
  ctx.window.TOEIC = ctx.TOEIC;
  ['part5', 'part6', 'part7', 'listening', 'grammar', 'articles', 'phrases', 'ear'].forEach((f) => vm.runInContext(read('data/' + f + '.js'), ctx, { filename: f }));
  ctx.bandEstimate = () => ({ band: '-' });
  ctx.BANK_META_DB = META;
  ctx.BANK_DB = db;
  const root = new L.dom.Node('div'); root.attrs.id = 'admin-root'; L.dom.body.append(root);
  ctx.$ = (sel) => (sel === '#admin-root' ? root : null);
  ['js/sync-merge.js', 'js/wrongbook.js', 'js/report.js', 'js/admin-classes.js', 'js/admin-reports.js', 'js/admin.js'].forEach((f) => vm.runInContext(read(f), ctx, { filename: f }));
  await K.settle();
  return { ctx, root, items: () => root.byClass('rpa-item') };
}
const btn = (scope, t) => scope.byText(t)[0];
async function look(db) {
  const A = await open([row(S1, '_meta', { name: '小安', email: 'a@example.com' }), row(S1, 'q_reports', { 'p5:p5-zz01': { c: 'typo', n: '', t: NOW, f: NOW } })], db);
  const it = A.items()[0];
  await it.byClass('rpa-head')[0].fire('click');
  await K.settle();
  await btn(it, '看題目').click();
  await K.settle();
  return it;
}

const T = {};
T['老師看學生:錯題清單裡的課程題寫「課程題」,不寫成已淘汰的題,也不向雲端取'] = async () => {
  const db = fakeDb({});
  const p5 = { 'p5-zz01': { c: 0, ok: false, t: NOW - 5000 }, 'p5-b1-01': { c: 0, ok: false, t: NOW - 4000 } };
  const A = await open([row(S1, '_meta', { name: '小安', email: 'a@example.com' }), row(S1, 'drill_p5', p5), row(S1, 'drill_p6', { 'p6-zz01:2': { c: 0, ok: false, t: NOW } })], db);
  for (const c of A.root.byClass('ad-caret')) await c.fire('click');
  await K.settle();
  const text = A.root.textContent;
  const ok = /Part 5 錯題\(2\)：[^\n]*課程題/.test(text) && /Part 6 錯題\(1\)：課程題/.test(text) && !/已淘汰的題/.test(text) && db.calls.length === 0;
  return { ok, detail: (text.match(/Part [56] 錯題[^P]{0,60}/g) || []).join(' | ') + ' 取題 ' + db.calls.length };
};
T['站長看題目:課程題向雲端取這一題,顯示題幹與正解'] = async () => {
  const db = fakeDb({});
  const it = await look(db);
  const ok = db.calls.length === 1 && it.byClass('q-text').length === 1 && /測試題一/.test(it.textContent) && /（正解）/.test(it.textContent) && !/已淘汰/.test(it.textContent);
  return { ok, detail: J(db.calls) + ' ' + it.textContent.slice(0, 120) };
};
T['站長看題目:課程題已下架寫「這題已下架。」不放更正紀錄連結;取不到寫載入失敗'] = async () => {
  const a = await look(fakeDb({ gone: ['p5-zz01'] }));
  const b = await look(fakeDb({ fail: true }));
  const ok = a.textContent.includes('這題已下架。') && !a.find((n) => n.tagName === 'A' && /corrections/.test(n.attrs.href || '')).length
    && b.textContent.includes('題目資料載入失敗') && !b.textContent.includes('這題已淘汰');
  return { ok, detail: a.textContent.slice(-40) + ' / ' + b.textContent.slice(-40) };
};

K.run(T);
