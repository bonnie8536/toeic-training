/* 課程引擎(js/pack-core.js)的題目級別選題:選題 ctx 的 levelAware 是 true 時照 level(D1–D4)選,最難一級 D4 的份不夠先借 D3、再 D2、D1;
   不是 true 時跟原本一字不差(照 difficulty 三級,D4 的份照 D2→D3→D1 補)。小檢核的預留題也帶同一個 levelAware。
   開放的級別:入門、門檻、進階(高分對到進階,自己沒有包)。
   node + vm:載真的題目索引與 js/bank.js;課程題用假的索引(題號 p5-zz、l2-zz 開頭)。不開瀏覽器、不連網。用法:node tools/test_pack_level.js */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const plain = (x) => JSON.parse(JSON.stringify(x));
const J = JSON.stringify;
const lv = (n) => 'D' + n;
const NOW = 1764000000;

function sandbox(dbItems) {
  const ctx = { console: { log() {}, warn() {}, error() {}, info() {} }, Promise, Map, Set, JSON, Object, Array, Math, Number, String, Date, TypeError, Error, isNaN, TextEncoder };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['data/bank-meta.js', 'data/ear.js', 'js/move-rules.js', 'js/sync-merge.js', 'js/sync-merge-lesson.js', 'js/move-merge.js', 'js/lesson-rules.js', 'js/bank.js', 'js/pack-util.js', 'js/pack-core.js']
    .forEach((f) => vm.runInContext(read(f), ctx, { filename: f }));
  if (dbItems) ctx.BANK_META_DB = { v: 1, items: dbItems };
  return ctx;
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ctxOf = (C, extra) => Object.assign({ bank: C.BANK, records: { 1: {}, 2: {}, 3: {}, 4: {}, 5: {}, 6: {}, 7: {} }, seen: [], ear: C.TOEIC.ear, earRecords: {}, random: rng(7), now: NOW }, extra || {});
/* 一堂只有一個 P5 區塊的課(條件與配比自訂) */
function oneBlock(count, legacyWhere, levelMix) {
  return {
    no: 3, week: 2, kind: 'lesson', lessonId: { listening: 'x', reading: 'x' }, packVersion: { listening: '1', reading: '1' }, levels: { listening: 'advanced', reading: 'advanced' }, mix: { listening: {}, reading: {} },
    segments: [{ slot: 'reading', order: 1, minutes: 10, fixed: true, blocks: [{ idx: 0, module: 'p5', track: 'reading', count, select: { legacyWhere, levelMix } }] }],
  };
}
const pub = (C, cat, d) => C.BANK_META.items.filter((r) => r.part === '5' && r.category === cat && r.difficulty === d).map((r) => r.id);
const diffOf = (C) => { const m = new Map(C.BANK_META.items.map((r) => [r.id, r.difficulty])); (C.BANK_META_DB ? C.BANK_META_DB.items : []).forEach((r) => m.set(r.id, r.level || r.difficulty)); return m; };
async function pickOne(C, lesson, extra) {
  const r = await C.PACK_CORE.pickFixed(lesson, C.PACK_CORE.newState(lesson, NOW), ctxOf(C, extra));
  return { ids: r.state.pk[0].ids, need: r.need };
}
const D4_ONLY = { D1: 0, D2: 0, D3: 0, D4: 1 };
const T = {};

T['L1 開放的級別:入門、門檻、進階;高分丟「還沒開放」;進階沒載入丟「格式不對」;MODULES 列出選得到的模組'] = () => {
  const P = sandbox().PACK_CORE;
  assert.deepStrictEqual(plain(P.OPEN_LEVELS), ['entry', 'threshold', 'advanced']);
  const PACKS = { entry: JSON.parse(read('data/packs/pack_entry.json')), threshold: JSON.parse(read('data/packs/pack_threshold.json')) };
  assert.throws(() => P.compose(PACKS, { listening: 'high', reading: 'entry' }, 3), /還沒開放/);
  assert.throws(() => P.compose(PACKS, { listening: 'advanced', reading: 'entry' }, 3), /格式不對/);
  const m = plain(P.MODULES);
  ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'grammar', 'ear_dictation', 'ear_pairs', 'ear_numbers', 'ear_shadow', 'article_vocab'].forEach((x) => assert.ok(m.indexOf(x) > -1, x));
  ['articles', 'vocab_transfer', 'word_cards', 'tip_cards'].forEach((x) => assert.ok(m.indexOf(x) < 0, x));
  return m.length + ' 種';
};

T['L2 levelAware 不是 true:D4 的份照舊(D2→D3→D1 補),標了 D4 的課程題照 difficulty 算進階;給 false 與不給一樣'] = async () => {
  const C = sandbox([{ id: 'p5-zz01', part: '5', difficulty: '進階', category: '分詞', level: lv(4) }]);
  const l = oneBlock(4, { category: ['分詞'] }, D4_ONLY);
  const a = await pickOne(C, l), b = await pickOne(C, l, { levelAware: false });
  assert.deepStrictEqual(plain(a), plain(b));
  const d = diffOf(C);
  assert.ok(a.ids.every((id) => d.get(id) === '中級'), '關著時 D4 的份先借中級：' + J(a.ids.map((id) => d.get(id))));
  return J(a.ids);
};

T['L3 levelAware 開、D4 0 題:D4 的份先借 D3,D3 不夠再借 D2、D1;need 的格式跟原本一樣'] = async () => {
  const C = sandbox();
  const d3 = pub(C, '分詞', '進階'), d2 = pub(C, '分詞', '中級'), d1 = pub(C, '分詞', '基礎');
  const small = await pickOne(C, oneBlock(d3.length, { category: ['分詞'] }, D4_ONLY), { levelAware: true });
  assert.deepStrictEqual(plain(small.ids).sort(), plain(d3).sort(), 'D3 夠時全部是 D3');
  const n = d3.length + d2.length + 1;
  const big = await pickOne(C, oneBlock(n, { category: ['分詞'] }, D4_ONLY), { levelAware: true });
  const d = diffOf(C), lvls = big.ids.map((id) => d.get(id));
  const first = lvls.slice(0, d3.length), next = lvls.slice(d3.length, d3.length + d2.length);
  assert.ok(first.every((x) => x === '進階') && next.every((x) => x === '中級') && lvls[n - 1] === '基礎', J(lvls));
  const huge = await pickOne(C, oneBlock(999, { category: ['分詞'] }, D4_ONLY), { levelAware: true });
  assert.deepStrictEqual(plain(huge.need), [{ idx: 0, module: 'p5', want: 999, got: d3.length + d2.length + d1.length, relaxed: false }]);
  return 'D3 ' + d3.length + '、D2 ' + d2.length + '、D1 ' + d1.length;
};

T['L4 levelAware 開、有 D4 題:D4 的份選 D4;D3 的份不選標了 D4 的題;公開題照舊難度算'] = async () => {
  const items = [1, 2, 3].map((i) => ({ id: 'p5-zz0' + i, part: '5', difficulty: '進階', category: '分詞', level: lv(4) }))
    .concat([{ id: 'p5-zz04', part: '5', difficulty: '進階', category: '分詞', level: lv(3) }]);
  const C = sandbox(items);
  const l4 = await pickOne(C, oneBlock(3, { category: ['分詞'] }, D4_ONLY), { levelAware: true });
  assert.deepStrictEqual(plain(l4.ids).sort(), ['p5-zz01', 'p5-zz02', 'p5-zz03']);
  const d3 = pub(C, '分詞', '進階');
  const l3 = await pickOne(C, oneBlock(d3.length + 1, { category: ['分詞'] }, { D1: 0, D2: 0, D3: 1, D4: 0 }), { levelAware: true });
  assert.ok(l3.ids.indexOf('p5-zz04') > -1 && l3.ids.every((id) => !/^p5-zz0[123]$/.test(id)), J(l3.ids));
  const mix = await pickOne(C, oneBlock(12, { category: ['分詞'] }, { D1: 0.1, D2: 0.3, D3: 0.45, D4: 0.15 }), { levelAware: true });
  const d = diffOf(C), count = (x) => mix.ids.filter((id) => d.get(id) === x).length;
  assert.equal(mix.ids.length, 12);
  assert.equal(count(lv(4)), 2, '配比 15% 的 D4 份 2 題,選標了 D4 的題');
  return J(mix.ids.length);
};

T['L5 levelAware 開:學習包 legacyWhere 寫的難度換成級別(基礎→D1、中級→D2、進階→D3 與 D4)'] = async () => {
  const items = [{ id: 'p5-zz01', part: '5', difficulty: '進階', category: '分詞', level: lv(4) }];
  const C = sandbox(items);
  const seen = [];
  const spy = Object.assign({}, C.BANK, { pick: (spec) => { seen.push(spec.where); return C.BANK.pick(spec); } });
  await pickOne(C, oneBlock(3, { category: ['分詞'], difficulty: ['進階'] }, null), { levelAware: true, bank: spy });
  assert.ok(seen.length && seen.every((w) => !('difficulty' in w)), J(seen));
  assert.deepStrictEqual(plain(seen[0].level), [lv(3), lv(4)]);
  seen.length = 0;
  await pickOne(C, oneBlock(3, { category: ['分詞'], difficulty: ['基礎', '中級'] }, null), { levelAware: true, bank: spy });
  assert.deepStrictEqual(plain(seen[0].level), [lv(1), lv(2)]);
  seen.length = 0;
  await pickOne(C, oneBlock(3, { category: ['分詞'], difficulty: ['進階'] }, null), { bank: spy });
  assert.ok(seen.every((w) => !('level' in w)) && J(seen[0].difficulty) === J(['進階']), '關著時照舊用 difficulty');
  return 'ok';
};

T['L6 小檢核的預留題:reserveFor 的 ctx 帶 levelAware 時預留題也照級別選(跟小檢核同一套規則);沒帶跟原本一樣'] = async () => {
  const C = sandbox();
  const P = C.PACK_CORE;
  const PACKS = { entry: JSON.parse(read('data/packs/pack_entry.json')), threshold: JSON.parse(read('data/packs/pack_threshold.json')) };
  const pool = JSON.parse(read('data/packs/checkpoint_pool.json')).ids;
  const TT = { listening: 'threshold', reading: 'threshold' };
  const seen = [];
  const spy = Object.assign({}, C.BANK, { pick: (spec) => { seen.push(spec.where); return C.BANK.pick(spec); } });
  const off = await P.reserveFor(PACKS, TT, 1, { account: 'cabc', pool, bank: spy });
  assert.ok(seen.length && seen.every((w) => !('level' in w)), '沒帶 levelAware 不用 level');
  seen.length = 0;
  const on = await P.reserveFor(PACKS, TT, 1, { account: 'cabc', pool, bank: spy, levelAware: true });
  assert.ok(seen.some((w) => Array.isArray(w.level)), '帶了就照級別選');
  assert.equal(on.ids.length, off.ids.length);
  return off.ids.length + ' 題';
};

T['L7 每天堂數:unlockState 的 dailyMax 有給就照它(新帳號的進階學生一天 1 堂),沒給是 2'] = () => {
  const C = sandbox(), P = C.PACK_CORE;
  const PACKS = { entry: JSON.parse(read('data/packs/pack_entry.json')), threshold: JSON.parse(read('data/packs/pack_threshold.json')) };
  const TT = { listening: 'threshold', reading: 'threshold' }, today = P.dayOf(NOW);
  const s1 = P.newState(P.compose(PACKS, TT, 1), NOW), seg = {};
  Object.keys(s1.seg).forEach((k) => { seg[k] = { st: 'done', t0: NOW, t1: NOW + 10 }; });
  const done1 = Object.assign(s1, { doneAt: NOW + 10, seg });
  const st = (opt) => P.unlockState(Object.assign({ packs: PACKS, levels: TT, states: { 1: done1 }, today }, opt)).lessons[1].status;
  assert.deepStrictEqual([st({}), st({ dailyMax: 2 }), st({ dailyMax: 1 })], ['open', 'open', 'daily_limit']);
  return 'ok';
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let detail = '', ok = true;
    try { detail = await T[name](); } catch (e) {
      ok = false;
      detail = (e && e.actual !== undefined ? '實際 ' + J(e.actual) + ' 預期 ' + J(e.expected) + ' ' : '') + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : String(e));
    }
    if (ok) pass++;
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  →  ' + String(detail).slice(0, 500) : ''));
  }
  console.log(pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
