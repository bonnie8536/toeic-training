/* 課表區塊的題型篩選(select.tagFilter):js/pack-core.js 的 bankWhereOf 把課表的題型條件換成題目索引的欄位,
   tools/check_packs.js 照同一份規則算可用量與檢查;進階課表第 16 堂與 P3、P4 一般題組的配比。
   node + vm:載真的題目索引、js/bank.js 與課程引擎;不開瀏覽器、不連網。用法:node tools/test_pack_tags.js */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');
const { spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const json = (f) => JSON.parse(read(f));
const plain = (x) => JSON.parse(JSON.stringify(x));
const J = JSON.stringify;
const NOW = 1764000000;
const PACKS = { entry: json('data/packs/pack_entry.json'), threshold: json('data/packs/pack_threshold.json'), advanced: json('data/packs/pack_advanced.json') };
const BANK_PART = { p1: '1', p2: '2', p3: '3', p4: '4', p5: '5', p6: '6', p7: '7' };

function sandbox(dbItems) {
  const ctx = { console: { log() {}, warn() {}, error() {}, info() {} }, Promise, Map, Set, JSON, Object, Array, Math, Number, String, Date, TypeError, Error, isNaN, TextEncoder };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['data/bank-meta.js', 'data/ear.js', 'js/move-rules.js', 'js/sync-merge.js', 'js/sync-merge-lesson.js', 'js/move-merge.js', 'js/lesson-rules.js', 'js/bank.js', 'js/pack-util.js', 'js/pack-core.js']
    .forEach((f) => vm.runInContext(read(f), ctx, { filename: f }));
  if (dbItems) ctx.BANK_META_DB = { v: 1, items: dbItems };
  return ctx;
}
const C0 = sandbox();
const P = C0.PACK_CORE;
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ctxOf = (C, extra) => Object.assign({ bank: C.BANK, records: { 1: {}, 2: {}, 3: {}, 4: {}, 5: {}, 6: {}, 7: {} }, seen: [], ear: C.TOEIC.ear, earRecords: {}, random: rng(7), now: NOW }, extra || {});
/* 一堂只有一個題庫區塊的課 */
function oneBlock(module, count, select, levelMix) {
  return {
    no: 9, week: 5, kind: 'lesson', lessonId: { listening: 'x', reading: 'x' }, packVersion: { listening: '1', reading: '1' }, levels: { listening: 'advanced', reading: 'advanced' },
    mix: { listening: PACKS.advanced.difficultyMix, reading: PACKS.advanced.difficultyMix },
    segments: [{ slot: 'listening', order: 1, minutes: 10, fixed: true, blocks: [{ idx: 0, module, track: 'listening', count, select: Object.assign({ levelMix: levelMix || 'pack' }, select) }] }],
  };
}
async function pickOne(C, lesson, extra) {
  const r = await C.PACK_CORE.pickFixed(lesson, C.PACK_CORE.newState(lesson, NOW), ctxOf(C, extra));
  return { ids: plain(r.state.pk[0].ids), need: plain(r.need) };
}
/* 每一包的題庫區塊 [{ pack, lesson, b }] */
function bankBlocks(pack) {
  const out = [];
  pack.lessons.forEach((l) => [].concat(...l.segments.map((s) => s.blocks || []), (l.checkpoint || {}).fill || [])
    .forEach((b) => { if (BANK_PART[b.module] && b.select) out.push({ lesson: l.no, b }); }));
  return out;
}
/* 加題型篩選之前的寫法(照原樣抄一份當對照) */
const LEGACY_OK = ['difficulty', 'category', 'type', 'format', 'maxWordCount', 'canYou'];
function oldBankWhereOf(sel) {
  const lw = sel.legacyWhere || {}, w = {};
  ['difficulty', 'category', 'type', 'format'].forEach((k) => { if (lw[k]) w[k] = lw[k].slice(); });
  if (lw.maxWordCount) w.maxWords = lw.maxWordCount;
  if (typeof lw.canYou === 'boolean') w.canYou = lw.canYou;
  if (sel.where && sel.where.setSize) w.size = sel.where.setSize.slice();
  return { where: w, ignored: Object.keys(lw).filter((k) => LEGACY_OK.indexOf(k) < 0) };
}
const qt = (C, part) => new Map(C.BANK_META.items.filter((r) => r.part === part).map((r) => [r.id, r.qtypes || []]));
const checkPacks = (() => { let out = null; return () => out || (out = spawnSync(process.execPath, [path.join(__dirname, 'check_packs.js')], { cwd: REPO, encoding: 'utf8' })); })();
const T = {};

T['T1 沒有 tagFilter 的區塊:bankWhereOf 的 where、ignored 跟原本的寫法逐欄相同(三包每個題庫區塊)'] = () => {
  let n = 0;
  Object.keys(PACKS).forEach((lv) => bankBlocks(PACKS[lv]).forEach(({ b }) => {
    if (b.select.tagFilter === true) return;
    n++;
    assert.deepStrictEqual(plain(P.bankWhereOf(b.select, BANK_PART[b.module])), oldBankWhereOf(b.select), b.blockId);
  }));
  assert.ok(n > 200, '區塊數 ' + n);
  return n + ' 個區塊';
};

T['T2 tagFilter:qType→qtypes、speakerCount→speakers、graphic→graphic、genre→ptypes、passages→format(沒有 format 時)'] = () => {
  const w3 = P.bankWhereOf({ tagFilter: true, where: { part: ['P3'], qType: ['gist', 'next'], speakerCount: [3], graphic: true, level: ['D3'], setSize: [3] }, levelMix: 'pack' }, '3');
  assert.deepStrictEqual(plain(w3), { where: { size: [3], qtypes: ['gist', 'next'], speakers: [3], graphic: true }, ignored: [] });
  const w4 = P.bankWhereOf({ tagFilter: true, where: { part: ['P4'], qType: ['intent'], graphic: false }, levelMix: 'pack' }, '4');
  assert.deepStrictEqual(plain(w4), { where: { qtypes: ['intent'], graphic: false }, ignored: [] });
  const w7 = P.bankWhereOf({ tagFilter: true, where: { part: ['P7'], qType: ['intent'], genre: ['text_chain', 'online_chat'], passages: [2] }, levelMix: 'pack' }, '7');
  assert.deepStrictEqual(plain(w7), { where: { qtypes: ['intent'], ptypes: plain(P.GENRE_PTYPES.text_chain).concat(plain(P.GENRE_PTYPES.online_chat)), format: ['double'] }, ignored: [] });
  const w7f = P.bankWhereOf({ tagFilter: true, where: { part: ['P7'], qType: ['not'], passages: [1] }, legacyWhere: { format: ['single'] }, levelMix: 'pack' }, '7');
  assert.deepStrictEqual(plain(w7f), { where: { format: ['single'], qtypes: ['not'] }, ignored: [] });
  assert.deepStrictEqual(plain(P.GENRE_PTYPES), { text_chain: ['text message chain', 'text message', 'text_message'], online_chat: ['online chat discussion', 'online chat'] });
  assert.deepStrictEqual(plain(P.LEGACY_OK), LEGACY_OK);
  assert.ok(P.TAG_CODES['3'].indexOf('speaker_place') > -1 && P.TAG_CODES['7'].indexOf('insertion') > -1 && !P.TAG_CODES['6']);
  return 'ok';
};

T['T3 tagFilter:evidenceScope、P7 qType cross_text、不在代碼表的值、不屬於該 Part 的條件進 ignored'] = () => {
  const a = P.bankWhereOf({ tagFilter: true, where: { part: ['P7'], qType: ['cross_text'], passages: [2], evidenceScope: ['cross_text'] }, legacyWhere: { format: ['double'] }, levelMix: 'pack' }, '7');
  assert.deepStrictEqual(plain(a.where), { format: ['double'] });
  assert.deepStrictEqual(plain(a.ignored).sort(), ['evidenceScope', 'qType']);
  const b = P.bankWhereOf({ tagFilter: true, where: { part: ['P3'], qType: ['what'], quote: true }, levelMix: 'pack' }, '3');
  assert.deepStrictEqual(plain(b.ignored).sort(), ['qType', 'quote']);
  const c = P.bankWhereOf({ tagFilter: true, where: { part: ['P4'], speakerCount: [2] }, legacyWhere: { stemKeyword: ['x'] }, levelMix: 'pack' }, '4');
  assert.deepStrictEqual(plain(c.ignored).sort(), ['speakerCount', 'stemKeyword']);
  return 'ok';
};

T['T4 check_packs:tagFilter 開著又有篩不了的條件是錯誤(未開放的堂也是)'] = async () => {
  const CP = require('./check_packs.js');
  const data = CP.loadData();
  const pack = Object.assign(JSON.parse(J(PACKS.advanced)), { liveThrough: 0 });   // 未開放的堂也要報錯:不管目前開放到第幾堂,先當作都沒開放
  const l20 = pack.lessons[19];
  const b = [].concat(...l20.segments.map((s) => s.blocks || [])).find((x) => x.blockId === 'advanced-L20-reading-1');
  b.select.tagFilter = true;
  b.select.where.evidenceScope = ['cross_text'];
  const opt = { schema: json('data/packs/pack_schema.json'), count: await CP.bankCounts([pack], data.bank), words: true, pool: true };
  const r = CP.checkPack(pack, data, opt);
  const hit = r.errors.filter((m) => /advanced-L20-reading-1/.test(m) && /evidenceScope/.test(m));
  assert.strictEqual(pack.liveThrough, 0);
  assert.strictEqual(hit.length, 1, J(r.errors));
  return hit[0];
};

T['T5 進階課表 needs_tags 只剩 4 個跨篇區塊、都沒有 tagFilter;check_packs 對進階沒有「題庫篩不了」也沒有 needs_tags 那一條'] = () => {
  const nt = bankBlocks(PACKS.advanced).filter(({ b }) => b.bankStatus === 'needs_tags');
  assert.deepStrictEqual(nt.map(({ b }) => b.blockId).sort(), ['advanced-L17-reading-2', 'advanced-L19-reading-2', 'advanced-L20-checkpoint-4', 'advanced-L24-checkpoint-4']);
  assert.ok(nt.every(({ b }) => b.select.tagFilter === undefined));
  const out = checkPacks().stdout.split('\n').filter((s) => /pack_advanced\.json/.test(s));
  const bad = out.filter((s) => /題庫篩不了|needs_tags/.test(s));
  assert.deepStrictEqual(bad, []);
  return out.slice(-1)[0];
};

T['T6 check_packs:門檻開放中的 needs_tags 區塊列出「開了題型篩選題庫可用 N 組」'] = () => {
  const lines = checkPacks().stdout.split('\n').filter((s) => /pack_threshold\.json/.test(s) && /開了題型篩選/.test(s));
  const got = lines.map((s) => { const m = /(threshold-L\d+-\w+-\d+) 開了題型篩選題庫可用 (\d+) 組（現在 (\d+) 組）/.exec(s); return m ? [m[1], +m[2], +m[3]] : s; });
  assert.deepStrictEqual(got, [['threshold-L07-listening-2', 15, 20], ['threshold-L07-listening-3', 15, 20], ['threshold-L08-checkpoint-2', 13, 20], ['threshold-L08-listening-1', 15, 20]]);
  return lines.length + ' 條';
};

T['T8 schema:select.tagFilter 只能是布林'] = () => {
  const { validate } = require('./schema_lite.js');
  const schema = json('data/packs/pack_schema.json');
  const pack = JSON.parse(J(PACKS.advanced));
  const b = pack.lessons[8].segments.find((s) => s.slot === 'listening').blocks.find((x) => /^p[34]$/.test(x.module));
  b.select.tagFilter = 'yes';
  const bad = validate(schema, pack);
  b.select.tagFilter = false;
  const good = validate(schema, pack);
  assert.ok(bad.some((e) => /tagFilter/.test(e.path)), J(bad.slice(0, 3)));
  assert.deepStrictEqual(good, []);
  return J(bad[0]);
};

T['T9 第 16 堂閱讀段:reading-1 是 P6 句子插入 1 組、reading-2 是 P5 6 題,練習秒數 480(100%)'] = () => {
  const seg = PACKS.advanced.lessons[15].segments.find((s) => s.slot === 'reading');
  const [a, b] = seg.blocks;
  assert.strictEqual(a.blockId, 'advanced-L16-reading-1');
  assert.deepStrictEqual([a.module, a.unit, a.count, a.secondsPerUnit, a.timing, a.bankStatus], ['p6', 'set', 1, 240, 'timed', 'available_legacy']);
  assert.deepStrictEqual(a.select.where, { part: ['P6'], qType: ['insertion'] });
  assert.deepStrictEqual(a.select.legacyWhere, { type: ['句子插入'] });
  assert.strictEqual(a.select.levelMix, 'pack');
  assert.ok(a.select.tagFilter === undefined);
  assert.deepStrictEqual([b.blockId, b.module, b.count], ['advanced-L16-reading-2', 'p5', 6]);
  const sec = seg.blocks.reduce((x, y) => x + y.count * y.secondsPerUnit, 0);
  assert.strictEqual(seg.blocks.length, 2);
  assert.strictEqual(sec, seg.minutes * 60);
  return sec + ' 秒';
};

T['T10 進階整包 P3、P4 一般組區塊用 allocate 都分不到 D4(第 7 堂限時簡短對話也改成同一個配比);意圖、圖表、三人區塊的配比沒動'] = () => {
  const U = C0.PACK_UTIL;
  const special = (w) => (w.qType || []).some((t) => t === 'intent' || t === 'graphic') || w.graphic === true || J(w.speakerCount) === '[3]';
  const NEW = { D1: 0.1, D2: 0.3, D3: 0.6, D4: 0 };
  const changed = [];
  bankBlocks(PACKS.advanced).forEach(({ lesson, b }) => {
    if (!/^p[34]$/.test(b.module)) return;
    const mix = b.select.levelMix === 'pack' ? PACKS.advanced.difficultyMix : b.select.levelMix;
    if (J(b.select.levelMix) === J(NEW)) changed.push(b.blockId);
    if (special(b.select.where)) { assert.notDeepStrictEqual(b.select.levelMix, NEW, b.blockId); return; }
    assert.strictEqual(U.allocate(b.count, mix, ['D1', 'D2', 'D3', 'D4']).D4 || 0, 0, b.blockId);
  });
  assert.deepStrictEqual(changed.sort(), ['advanced-L07-listening-5', 'advanced-L09-listening-6', 'advanced-L10-listening-1', 'advanced-L15-listening-5']);
  const l07 = bankBlocks(PACKS.advanced).find(({ b }) => b.blockId === 'advanced-L07-listening-5').b;
  assert.deepStrictEqual(plain(l07.select.levelMix), NEW);
  return changed.join('、');
};

T['T11 check_packs 進階錯誤 0;L16-reading-1 不再有「標成需要補題」'] = () => {
  const out = checkPacks().stdout;
  const sum = /data[\\/]packs[\\/]pack_advanced\.json：開放到第 \d+ 堂；錯誤 (\d+)/.exec(out);
  assert.ok(sum, out.slice(-500));
  assert.strictEqual(+sum[1], 0);
  assert.ok(!/L16-reading-1 標成需要補題/.test(out));
  return sum[0];
};

T['T12 進階課表開了 tagFilter 的區塊:原本 needs_tags 的 23 個與意圖、圖表、三人的 25 個;入門、門檻沒有'] = () => {
  const on = bankBlocks(PACKS.advanced).filter(({ b }) => b.select.tagFilter === true).map(({ b }) => b);
  assert.strictEqual(on.length, 48);
  assert.strictEqual(on.filter((b) => b.bankStatus === 'available').length, 23);
  assert.strictEqual(on.filter((b) => b.bankStatus === 'needs_items').length, 25);
  assert.ok(['entry', 'threshold'].every((lv) => bankBlocks(PACKS[lv]).every(({ b }) => b.select.tagFilter === undefined)));
  const l12 = on.find((b) => b.blockId === 'advanced-L12-checkpoint-5');
  assert.ok(!('stemKeyword' in (l12.select.legacyWhere || {})));
  return on.length + ' 個';
};

T['T13 tagFilter 區塊 0 組符合:ids 空、need 等於題數、不丟錯;不會選到不符合的組'] = async () => {
  const C = sandbox();
  const r = await pickOne(C, oneBlock('p3', 2, { tagFilter: true, where: { part: ['P3'], qType: ['intent'] } }));
  assert.deepStrictEqual(r.ids, []);
  assert.strictEqual(r.need.length, 1);
  assert.strictEqual(r.need[0].want - r.need[0].got, 2);
  const g = await pickOne(C, oneBlock('p4', 1, { tagFilter: true, where: { part: ['P4'], qType: ['graphic'], graphic: true } }), { levelAware: true });
  assert.deepStrictEqual(g.ids, []);
  return J(r.need[0]);
};

T['T14 符合的組不夠:借難度、放寬 14 天內做過、用預留題,每一步選到的都符合題型;levelAware 時題型條件還在'] = async () => {
  const C = sandbox();
  const map = qt(C, '3');
  const nextIds = [...map].filter(([, q]) => q.indexOf('next') > -1).map(([id]) => id);
  assert.strictEqual(nextIds.length, 9);
  const blk = () => oneBlock('p3', 12, { tagFilter: true, where: { part: ['P3'], qType: ['next'] } });
  for (const la of [false, true]) {
    const a = await pickOne(C, blk(), { levelAware: la });
    assert.deepStrictEqual(a.ids.slice().sort(), nextIds.slice().sort(), 'la ' + la);
    assert.strictEqual(a.need[0].got, 9);
    const b = await pickOne(C, blk(), { levelAware: la, seen: nextIds.slice(0, 5) });
    assert.ok(b.need[0].relaxed && b.ids.length === 9 && b.ids.every((id) => nextIds.indexOf(id) > -1), J(b));
    const c = await pickOne(C, blk(), { levelAware: la, reserve: nextIds.slice(0, 4).concat(['l3-11']) });
    assert.ok(c.need[0].reserved === 4 && c.ids.length === 9 && c.ids.every((id) => nextIds.indexOf(id) > -1), J(c));
  }
  return 'ok';
};

T['T15 課程題 P3 列有 qtypes 的選得到、沒有的選不到(假索引)'] = async () => {
  const C = sandbox([
    { id: 'l3-zz91', part: '3', difficulty: '進階', size: 3, qtypes: ['intent', 'detail', 'next'], speakers: 3, graphic: false },
    { id: 'l3-zz92', part: '3', difficulty: '進階', size: 3 },
  ]);
  const r = await pickOne(C, oneBlock('p3', 2, { tagFilter: true, where: { part: ['P3'], qType: ['intent'] } }), { db: true });
  const s = await pickOne(C, oneBlock('p3', 2, { tagFilter: true, where: { part: ['P3'], speakerCount: [3] } }), { db: true, levelAware: true });
  assert.deepStrictEqual(r.ids, ['l3-zz91']);
  assert.deepStrictEqual(s.ids, ['l3-zz91']);
  return 'ok';
};
T['T16 題型條件換算放在 js/pack-util.js(課程引擎沿用同一份),js/pack-core.js 不超過 800 行'] = () => {
  const U = C0.PACK_UTIL;
  assert.strictEqual(typeof U.bankWhereOf, 'function');
  assert.strictEqual(P.bankWhereOf, U.bankWhereOf);
  assert.strictEqual(P.TAG_CODES, U.TAG_CODES);
  assert.strictEqual(P.GENRE_PTYPES, U.GENRE_PTYPES);
  assert.strictEqual(P.LEGACY_OK, U.LEGACY_OK);
  const lines = read('js/pack-core.js').split('\n').length;
  assert.ok(lines <= 800, 'js/pack-core.js ' + lines + ' 行');
  return lines + ' 行';
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let ok = true, detail;
    try { detail = await T[name](); } catch (e) { ok = false; detail = e && e.message; }
    if (ok) pass++;
    console.log((ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + String(detail).slice(0, 500));
  }
  console.log(pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
