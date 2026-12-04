/* 學習記錄分次(js/history-core.js)的純函式測試:相鄰同種類、同一天、30 分鐘內算同一次,夾別種類就斷開;
   單字遊戲照 g 分種類;單字考題、翻牌配對、掉落消除一筆自成一次;key 穩定;壞資料不丟錯;分完的紀錄跟輸入一筆不多一筆不少;
   程度檢測、課程前測、模擬考轉成「次」。不開瀏覽器、不連網。用法:node tools/test_history_core.js */
'use strict';
process.env.TZ = 'Asia/Taipei';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const FILE = 'js/history-core.js';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
function load() {
  const ctx = { console: { log() {}, warn() {}, error() {} } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read(FILE), ctx, { filename: FILE });
  return ctx.HISTORY_CORE;
}
const X = load();
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
const MIN = 60 * 1000;
/* 台北時間 2026-12-03 10:00 */
const T0 = Date.UTC(2026, 11, 3, 2, 0, 0);
const rec = (m, t, extra) => Object.assign({ m, id: m + '-' + t, c: 0, ok: true, t }, extra || {});
const sizes = (ss) => ss.map((s) => s.recs.length);
const kinds = (ss) => ss.map((s) => s.kind);

const T = {};
T['30 分鐘整還是同一次,多 1 毫秒就斷開;相鄰才比(一串每筆隔 20 分鐘算同一次)'] = () => {
  eq(sizes(X.fromHist([rec('p5', T0), rec('p5', T0 + 30 * MIN)])), [2]);
  eq(sizes(X.fromHist([rec('p5', T0), rec('p5', T0 + 30 * MIN + 1)])), [1, 1]);
  eq(sizes(X.fromHist([0, 20, 40, 60, 80].map((k) => rec('ed', T0 + k * MIN)))), [5]);
  assert.strictEqual(X.GAP_MS, 30 * MIN);
};
T['跨過當地午夜就斷開(就算只隔 10 分鐘)'] = () => {
  const late = Date.UTC(2026, 11, 3, 15, 55, 0);   // 台北 23:55
  const ss = X.fromHist([rec('p5', late), rec('p5', late + 10 * MIN)]);
  eq(sizes(ss), [1, 1]);
  assert.notStrictEqual(X.dayKey(ss[0].t), X.dayKey(ss[1].t));
  assert.strictEqual(X.dayKey(late), '2026-12-03');
};
T['中間夾了別種類就斷開;回到原種類是新的一次'] = () => {
  const ss = X.fromHist([rec('p5', T0), rec('p5', T0 + MIN), rec('l1', T0 + 2 * MIN), rec('p5', T0 + 3 * MIN)]);
  eq(kinds(ss), ['p5', 'l1', 'p5']);
  eq(sizes(ss), [2, 1, 1]);
};
T['單字遊戲照 g 分:記憶吐司、單字選擇題各自一次;沒有 g、不認得的 g 都是「單字遊戲」'] = () => {
  const ss = X.fromHist([rec('vq', T0, { g: 'toast' }), rec('vq', T0 + MIN, { g: 'toast' }), rec('vq', T0 + 2 * MIN, { g: 'mcq' }),
    rec('vq', T0 + 3 * MIN), rec('vq', T0 + 4 * MIN, { g: 'zzz' })]);
  eq(kinds(ss), ['vq.toast', 'vq.mcq', 'vq']);
  eq(sizes(ss), [2, 1, 2]);
  eq(ss.map((s) => s.label), ['記憶吐司', '單字選擇題', '單字遊戲']);
  eq(ss.map((s) => s.title), ['記憶吐司　2 題', '單字選擇題　1 題', '單字遊戲　2 題']);
};
T['單字考題、翻牌配對、掉落消除:一筆自成一次,列上不寫題數,右邊照原本的結果'] = () => {
  const ss = X.fromHist([rec('tq', T0, { c: 8, n: 10, ok: false }), rec('tq', T0 + MIN, { c: 10, n: 10 }),
    rec('vq', T0 + 2 * MIN, { g: 'pairs', c: 12, x: '12 步 · 30 秒' }), rec('vq', T0 + 3 * MIN, { g: 'pairs', c: 9, x: '9 步 · 20 秒' }),
    rec('vq', T0 + 4 * MIN, { g: 'fall', c: 300, ok: false, x: '完成 12 / 40 · 300 分' }), rec('vq', T0 + 5 * MIN, { g: 'fall', c: 50 })]);
  eq(sizes(ss), [1, 1, 1, 1, 1, 1]);
  assert.ok(ss.every((s) => s.solo));
  eq(ss.map((s) => s.title), ['單字考題', '單字考題', '翻牌配對', '翻牌配對', '掉落消除', '掉落消除']);
  eq(ss.map((s) => s.val), ['8 / 10', '10 / 10', '12 步 · 30 秒', '9 步 · 20 秒', '完成 12 / 40 · 300 分', '50']);
  eq(ss.map((s) => s.wrong), [true, false, false, false, true, false]);
};
T['一般的一次:名稱沿用 MOD 表、題數單位是「題」、右邊「對 N 題」、有錯就標'] = () => {
  const ss = X.fromHist([rec('ed', T0, { ok: false }), rec('ed', T0 + MIN), rec('ed', T0 + 2 * MIN), rec('l3', T0 + 3 * MIN), rec('g', T0 + 4 * MIN)]);
  eq(ss.map((s) => [s.title, s.val, s.n, s.ok, s.wrong, s.group, s.src]), [
    ['聽寫　3 題', '對 2 題', 3, 2, true, 'listen', 'hist'], ['聽力 P3　1 題', '對 1 題', 1, 1, false, 'listen', 'hist'], ['文法　1 題', '對 1 題', 1, 1, false, 'grammar', 'hist']]);
  assert.strictEqual(X.MOD.ed.label, '聽寫');
  assert.strictEqual(X.MOD.p5.label, 'Part 5');
};
T['順序:輸入亂序照時間排;每一次裡的題照作答順序;同一毫秒照原本順序'] = () => {
  const a = rec('p5', T0, { id: 'a' }), b = rec('p5', T0 + MIN, { id: 'b' }), c = rec('p5', T0 + MIN, { id: 'c' }), d = rec('l1', T0 + 2 * MIN);
  const ss = X.fromHist([d, b, a, c]);
  eq(ss.map((s) => s.recs.map((r) => r.id)), [['a', 'b', 'c'], [d.id]]);
};
T['key:第一筆的 t 加種類;重算、輸入亂序、後面多了紀錄,同一次的 key 不變;每個 key 都不一樣、都過得了格式檢查'] = () => {
  const base = [rec('p5', T0), rec('p5', T0 + MIN), rec('vq', T0 + 2 * MIN, { g: 'toast' }), rec('tq', T0 + 3 * MIN, { n: 5 })];
  const k1 = X.fromHist(base).map((s) => s.key);
  eq(k1, [T0 + '-p5', (T0 + 2 * MIN) + '-vq.toast', (T0 + 3 * MIN) + '-tq']);
  eq(X.fromHist(base.slice().reverse()).map((s) => s.key), k1);
  eq(X.fromHist(base.concat([rec('ed', T0 + 90 * MIN)])).map((s) => s.key).slice(0, 3), k1);
  const dup = X.fromHist([rec('tq', T0), rec('tq', T0), rec('tq', T0)]).map((s) => s.key);
  eq(dup, [T0 + '-tq', T0 + '-tq-2', T0 + '-tq-3']);
  dup.concat(k1).forEach((k) => assert.ok(X.keyOk(k), k));
};
T['key 的格式檢查很嚴:長度、字元、開頭都要對'] = () => {
  ['1733300000000-p5', '1-vq.toast', '1733300000000-tq-2', '0-_', '1733300000000-pl', '1733300000000-mk'].forEach((k) => assert.ok(X.keyOk(k), k));
  ['', '-p5', 'abc-p5', '1733300000000', '1733300000000-', '1733300000000-P5<', '1733300000000-p5-', '1733300000000-p5-0x', '1'.repeat(16) + '-p5',
    '1733300000000-abcdefghijklm', '1733300000000-p5/../x', ' 1733300000000-p5', '1733300000000-p5 ', null, undefined, 5, {}].forEach((k) => assert.ok(!X.keyOk(k), String(k)));
};
T['壞資料(不是物件、缺 t、缺 m、不認得的 m)不丟錯;不認得的 m 名稱寫代號;全部都分進某一次'] = () => {
  const bad = [null, 5, 'x', [1], { m: 'p5' }, { t: T0 }, rec('zz', T0 + MIN), rec('p5', T0 + 2 * MIN, { t: 'nope' }), rec('p5', T0 + 3 * MIN, { t: NaN }), rec('p5', T0 + 4 * MIN)];
  let ss;
  assert.doesNotThrow(() => { ss = X.fromHist(bad); });
  assert.strictEqual(ss.reduce((n, s) => n + s.recs.length, 0), bad.length);
  bad.forEach((r) => assert.ok(ss.some((s) => s.recs.includes(r)), J(r)));
  const zz = ss.find((s) => s.recs.some((r) => r && r.m === 'zz'));
  assert.strictEqual(zz.label, 'zz');
  ss.forEach((s) => { assert.ok(X.keyOk(s.key), s.key); assert.strictEqual(typeof s.title, 'string'); });
  assert.strictEqual(new Set(ss.map((s) => s.key)).size, ss.length);
  eq(X.fromHist(null), []);
  eq(X.fromHist({}), []);
  eq(X.fromHist('x'), []);
};
const J = JSON.stringify;
T['不變量(亂數):所有「次」的紀錄合起來跟輸入一筆不多一筆不少,每次只有一種、同一天、相鄰不超過 30 分鐘'] = () => {
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const MS = ['p5', 'p6', 'p7', 'l1', 'l2', 'l3', 'l4', 'g', 'iv', 'pn', 'r', 'tq', 'ph', 'vq', 'ed', 'zz'];
  const GS = [undefined, 'toast', 'mcq', 'pairs', 'fall', 'x'];
  for (let round = 0; round < 40; round++) {
    const hist = [];
    let t = T0 - 3 * 864e5;
    for (let i = 0; i < 300; i++) {
      t += Math.floor(rnd() * 50 * MIN);
      const m = MS[Math.floor(rnd() * MS.length)];
      const r = rec(m, rnd() < 0.3 ? t : t + 1, m === 'vq' ? { g: GS[Math.floor(rnd() * GS.length)] } : {});
      hist.push(rnd() < 0.02 ? null : r);
    }
    const shuffled = hist.slice().sort(() => rnd() - 0.5);
    const ss = X.fromHist(shuffled);
    const flat = [].concat(...ss.map((s) => s.recs));
    assert.strictEqual(flat.length, hist.length);
    const count = new Map();
    hist.forEach((r) => count.set(r, (count.get(r) || 0) + 1));
    flat.forEach((r) => count.set(r, (count.get(r) || 0) - 1));
    assert.ok([...count.values()].every((v) => v === 0), '每筆剛好出現一次');
    ss.forEach((s) => {
      const real = s.recs.filter((r) => r && Number.isFinite(r.t));
      assert.ok(s.recs.every((r) => X.kindOf(r) === s.kind));
      for (let i = 1; i < real.length; i++) {
        assert.ok(real[i].t - real[i - 1].t <= X.GAP_MS && real[i].t >= real[i - 1].t);
        assert.strictEqual(X.dayKey(real[i].t), X.dayKey(real[0].t));
      }
      if (s.solo) assert.strictEqual(s.recs.length, 1);
    });
    for (let i = 1; i < ss.length; i++) assert.ok(ss[i].t >= ss[i - 1].t, '照時間排');
    assert.strictEqual(new Set(ss.map((s) => s.key)).size, ss.length, 'key 不重複');
  }
};

/* ---------- 外來的三種 ---------- */
T['程度檢測:每一次一列「程度檢測　N 題」,題目 key 轉成學習記錄的 m 與 id;沒選是未作答;沒有題的那次、壞的不列'] = () => {
  const at = new Date(T0).toISOString(), at2 = new Date(T0 + 864e5).toISOString();
  const v = { v: 1, runs: [
    { at, end: new Date(T0 + 20 * MIN).toISOString(), items: [['R', 'p5-b1-01', 2, 1, 30], ['R', 'p6-b1-1:131', null, 0, 10], ['L', 'l3-11:1', 0, 0, 12], ['L', 'l1-01', 1, 1, 8], ['R', 'p7-b1-1:0', 3, 1, 40], ['X', 'zz-1', 1, 1, 1], 'bad'] },
    { at: at2, end: null, items: [] }, null, { at: 'nope', items: [['R', 'p5-b1-02', 1, 1, 3]] }] };
  const ss = X.fromPlacement(v);
  eq(ss.map((s) => [s.key, s.title, s.val, s.wrong, s.group, s.src]), [[T0 + '-pl', '程度檢測　5 題', '對 3 題', true, 'drill', 'pl']]);
  eq(ss[0].recs.map((r) => [r.m, r.id, r.c, r.ok, r.t]), [['p5', 'p5-b1-01', 2, true, T0], ['p6', 'p6-b1-1:131', -1, false, T0], ['l3', 'l3-11:1', 0, false, T0], ['l1', 'l1-01', 1, true, T0], ['p7', 'p7-b1-1:0', 3, true, T0]]);
  eq(X.fromPlacement(null), []);
  eq(X.fromPlacement({ runs: 'x' }), []);
};
T['課程前測:每期的 pre 一列「課程前測　N 題」;at 是秒;小題號照課程的規則轉成 id(單題 0、P6 空格號、其他 1 起算)'] = () => {
  const at = Math.floor(T0 / 1000);
  const v = { t1: { pre: { form: 'interim_half', at, parts: {}, items: [['p5-b1-01', 0, 1, true], ['p6-b1-1', 131, -1, false], ['l3-11', 2, 0, false], ['p7-b1-1', 1, 3, true], ['l2-01', 0, 2, true], ['??', 1, 1, true]] } },
    t2: { pre: { at: 'x', items: [] } }, junk: 5 };
  const ss = X.fromTests(v);
  eq(ss.map((s) => [s.key, s.title, s.val, s.wrong, s.group]), [[at * 1000 + '-pt', '課程前測　5 題', '對 3 題', true, 'drill']]);
  eq(ss[0].recs.map((r) => [r.m, r.id, r.c, r.ok]), [['p5', 'p5-b1-01', 1, true], ['p6', 'p6-b1-1:131', -1, false], ['l3', 'l3-11:1', 0, false], ['p7', 'p7-b1-1:0', 3, true], ['l2', 'l2-01', 2, true]]);
  eq(X.fromTests(null), []);
};
T['模擬考:一場一列「模擬考　N 題」右邊參考總分(「N 分」);答錯的題只收 ok 是 false 而且 t 跟這一場同一毫秒的'] = () => {
  const d = new Date(T0).toISOString(), T1 = T0 + 864e5;
  const hist = [{ d, size: 'quick', lRaw: 10, lTotal: 12, rRaw: 15, rTotal: 18, lScore: 400, rScore: 350 },
    { d: new Date(T1).toISOString(), size: 'half', lRaw: 36, lTotal: 36, rRaw: 39, rTotal: 39, lScore: 495, rScore: 495 }, null, { d: 'bad' }];
  const wrong = { 'p5-b1-01': { c: 1, ok: false, t: T0 }, 'l3-11:1': { c: 0, ok: false, t: T0 }, 'p5-b1-02': { c: 2, ok: true, t: T0 },
    'p5-b1-03': { c: 2, ok: false, t: T0 + 1 }, 'l2-01': { c: 2, ok: false, t: T1 }, bad: 5 };
  const ss = X.fromMock(hist, wrong);
  eq(ss.map((s) => [s.key, s.title, s.val, s.n, s.ok, s.wrong, s.group, s.src]), [
    [T0 + '-mk', '模擬考　30 題', '750 分', 30, 25, true, 'drill', 'mk'], [T1 + '-mk', '模擬考　75 題', '990 分', 75, 75, false, 'drill', 'mk']]);
  /* 這一場錯 5 題,對得回的只有 2 題:不齊就不列(只列成績) */
  eq(ss[0].recs, []);
  eq(ss[0].mock, { size: 'quick', lRaw: 10, lTotal: 12, rRaw: 15, rTotal: 18, lScore: 400, rScore: 350 });
  eq(ss[1].recs, []);
  eq(X.fromMock(null, null), []);
  eq(X.fromMock(hist, 'x').map((s) => [s.recs.length, s.wrong]), [[0, true], [0, false]]);
};
T['模擬考答錯的題:對得回的題數剛好等於答錯的題數才列;後來又錯、訂正過、沒作答使得不齊時只列成績'] = () => {
  const T1 = T0 + 864e5;
  const one = (t) => ({ d: new Date(t).toISOString(), size: 'quick', lRaw: 1, lTotal: 2, rRaw: 1, rTotal: 2, lScore: 5, rScore: 5 });
  const full = X.fromMock([one(T0)], { 'p5-b1-01': { c: 1, ok: false, t: T0 }, 'l3-11:1': { c: 0, ok: false, t: T0 } });
  eq(full[0].recs.map((r) => [r.m, r.id, r.c, r.ok, r.t]), [['l3', 'l3-11:1', 0, false, T0], ['p5', 'p5-b1-01', 1, false, T0]]);
  eq([full[0].n, full[0].ok, full[0].wrong], [4, 2, true]);
  /* 同一題後來在另一場又錯:mock_wrong 只留新的那筆,前一場少一題 → 前一場不列,後一場也不齊(錯 2 對回 1) */
  const later = X.fromMock([one(T0), one(T1)], { 'p5-b1-01': { c: 1, ok: false, t: T1 }, 'l3-11:1': { c: 0, ok: false, t: T0 } });
  eq(later.map((s) => s.recs.length), [0, 0]);
  /* 錯題本訂正過(ok 是 true、t 是後來) */
  eq(X.fromMock([one(T0)], { 'p5-b1-01': { c: 1, ok: true, t: T1 }, 'l3-11:1': { c: 0, ok: false, t: T0 } })[0].recs, []);
  /* 全對的那一場本來就沒有答錯的題 */
  const allOk = Object.assign(one(T0), { lRaw: 2, rRaw: 2 });
  eq(X.fromMock([allOk], { 'p5-b1-01': { c: 1, ok: false, t: T0 } })[0].recs, []);
};
T['認不得的 m 不會跟認得的種類撞:pl、vq.toast 這種字串、__proto__、constructor 都當代號'] = () => {
  const data = { hist: [rec('pl', T0), rec('mk', T0 + MIN)], placement: { v: 1, runs: [{ at: new Date(T0).toISOString(), items: [['R', 'p5-b1-01', 1, 1, 3]] }] },
    mock: [{ d: new Date(T0 + MIN).toISOString(), lRaw: 1, lTotal: 2, rRaw: 1, rTotal: 2, lScore: 5, rScore: 5 }] };
  const ss = X.all(data);
  assert.strictEqual(new Set(ss.map((s) => s.key)).size, ss.length, J(ss.map((s) => s.key)));
  eq(ss.filter((s) => s.src === 'hist').map((s) => [s.label, s.title]), [['mk', 'mk　1 題'], ['pl', 'pl　1 題']]);
  const vq = X.fromHist([rec('vq.toast', T0), rec('vq', T0 + MIN, { g: 'toast' }), rec('vq.xyz', T0 + 2 * MIN)]);
  eq(vq.map((s) => [s.label, s.title, s.recs.length]), [['vq.toast', 'vq.toast　1 題', 1], ['記憶吐司', '記憶吐司　1 題', 1], ['vq.xyz', 'vq.xyz　1 題', 1]]);
  const odd = X.fromHist(['__proto__', 'constructor', 'toString', 'hasOwnProperty'].map((m, i) => rec(m, T0 + i * 31 * MIN)));
  eq(odd.map((s) => [s.label, s.solo, s.val, s.group]), [['__proto__', false, '對 1 題', null], ['constructor', false, '對 1 題', null], ['toString', false, '對 1 題', null], ['hasOwnProperty', false, '對 1 題', null]]);
  odd.concat(vq, ss).forEach((s) => assert.ok(X.keyOk(s.key), s.key));
};
T['合起來:新的在前;外來的歸在刷題;全部 key 不重複'] = () => {
  const data = { hist: [rec('p5', T0), rec('p5', T0 + MIN)], placement: { v: 1, runs: [{ at: new Date(T0 + 5 * MIN).toISOString(), items: [['R', 'p5-b1-01', 1, 1, 3]] }] },
    tests: { t1: { pre: { at: Math.floor((T0 + 10 * MIN) / 1000), items: [['p5-b1-01', 0, 1, true]] } } }, mock: [{ d: new Date(T0 + 20 * MIN).toISOString(), lRaw: 1, lTotal: 2, rRaw: 1, rTotal: 2, lScore: 5, rScore: 5 }], mockWrong: {} };
  const ss = X.all(data);
  eq(ss.map((s) => s.src), ['mk', 'pt', 'pl', 'hist']);
  assert.strictEqual(new Set(ss.map((s) => s.key)).size, 4);
  eq(X.all({}), []);
};
T['檔案:純函式(不碰畫面、儲存、現在時間);≤800 行;對外的物件凍結'] = () => {
  const src = read(FILE), code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  eq(code.match(/\bdocument\b|localStorage|sessionStorage|\bstore\b|\bfetch\b|Math\.random|Date\.now|new Date\(\)|console\.log|innerHTML/g) || [], []);
  assert.ok(src.split('\n').length <= 800);
  assert.ok(Object.isFrozen(X) && Object.isFrozen(X.MOD));
};

let pass = 0, fail = 0;
Object.keys(T).forEach((name) => {
  try { T[name](); pass++; console.log('PASS ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n  ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n  ') : e)); }
});
console.log('\n' + pass + ' 通過,' + fail + ' 失敗');
process.exit(fail ? 1 : 0);
