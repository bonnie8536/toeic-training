/* 進階課程的開關關著時,課程的讀寫與選題跟改版前(起點的匯出副本)逐項相同。不開瀏覽器、不連網。
   用法:node tools/test_adv_off_equiv.js --base <起點的匯出副本> [--meta <bank-meta-db.js>]
   兩邊各用自己的 tools/lesson_kit.js 載入課程檔,同一個固定種子的 Math.random、同一個時鐘、同一份假 store。
   帳號:起始程度入門、門檻、進階、高分兩科的 16 種組合 × 三個狀態(沒開始、上到第 5 堂、第 1–8 堂上完)。
   比:上課級別 levels()、packs() 讀的網址、第 1–8 堂拼好的課表、unlockState、固定段選題(pickFixed)、預留題(reserveFor)、
   弱點補練、考點回顧、測驗檢討的選題、TEXT 整份、currentNo。--meta 給了時課程題索引換成那個檔再比一次(關著時選題不看 level)。 */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const arg = (k) => { const i = process.argv.indexOf(k); return i > -1 ? path.resolve(process.argv[i + 1]) : null; };
const BASE = arg('--base'), META = arg('--meta');
if (!BASE) { console.log('SKIP 沒給 --base(起點的匯出副本),沒有比對。用法:node tools/test_adv_off_equiv.js --base <資料夾> [--meta <bank-meta-db.js>]'); process.exit(0); }
const NEW = path.join(__dirname, '..');
const J = JSON.stringify;
const LV = ['entry', 'threshold', 'advanced', 'high'];
const OLD_COURSE = { entry: 'entry', threshold: 'threshold', advanced: 'threshold', high: 'threshold' };
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const metaDb = META ? (() => { const c = {}; c.window = c; vm.createContext(c); vm.runInContext(fs.readFileSync(META, 'utf8'), c); return J(c.BANK_META_DB); })() : null;

/* 一個帳號的全部觀察值(兩邊跑同一支) */
async function probe(dir, acct) {
  const K = require(path.join(dir, 'tools/lesson_kit.js'));
  const e = K.env({ bank: true, pilot: ['class-a'] });
  e.ctx.Math = Object.assign(Object.create(Math), { random: rng(acct.seed) });
  if (metaDb) e.ctx.BANK_META_DB = JSON.parse(metaDb);
  const { D, P, C } = e, NOW = K.NOW;
  const course = { listening: OLD_COURSE[acct.lv.listening], reading: OLD_COURSE[acct.lv.reading] };
  e.store.set('levels', acct.lv);
  if (acct.upto) {
    e.store.set('plan', { v: 1, source: 'self', classId: 'class-a', packs: { listening: 'pack-' + course.listening + '-v1', reading: 'pack-' + course.reading + '-v1' }, startDate: P.dayOf(NOW - 30 * 86400), term: 1, perWeek: [], updatedAt: 1 });
    for (let no = 1; no <= acct.upto; no++) {
      const l = P.compose(K.PACKS, course, no), s = P.newState(l, NOW - (30 - no) * 86400), seg = {};
      l.segments.forEach((x) => { seg[x.slot] = { st: 'done', t0: s.startedAt, t1: s.startedAt + 60 }; });
      e.store.set(P.lessonKey(1, no), no === acct.upto && acct.open ? s : Object.assign(s, { seg, doneAt: s.startedAt + 60 }));
    }
  }
  const out = { levels: D.levels() };
  const f = await D.packs();
  out.fetches = e.fetches.slice();
  out.unlock = P.unlockState({ packs: f.packs, levels: out.levels, states: D.states(), today: P.dayOf(NOW) });
  out.lessons = [];
  for (let no = 1; no <= 8; no++) {
    const l = P.compose(f.packs, out.levels, no), c = D.ctx(l, NOW);
    const row = { lesson: l };
    if (l.kind !== 'test') row.fixed = (await P.pickFixed(l, P.newState(l, NOW), c)).state.pk;
    const r = await c.reserve();
    row.reserve = r;
    if (l.segments.some((s) => s.slot === 'test_review')) {
      row.testReview = (await P.pickTestReview(l, P.newState(l, NOW), { P1: { n: 4, ok: 1 }, P5: { n: 10, ok: 3 } }, c)).state.pk;
    }
    if (l.segments.some((s) => s.slot === 'weak')) {
      const plans = e.R.planWeak({ pts: {}, levels: l.levels, today: P.dayOf(NOW), doneUnits: new Set(), seconds: 600, fallback: { testParts: { P2: { n: 5, ok: 1 }, P5: { n: 10, ok: 2 } }, nextFocus: [] } });
      row.weak = (await P.pickWeak(l, P.newState(l, NOW), plans, c)).state.pk;
      row.review = (await P.pickReview(l, P.newState(l, NOW), [{ k: 'P5.cat:分詞' }, { k: 'P2.wh' }], c)).state.pk;
    }
    out.lessons.push(row);
  }
  out.text = JSON.parse(J(C.TEXT, (k, v) => (typeof v === 'function' ? callText(v) : v)));
  delete out.text.calib.linesAdv;
  delete out.text.empty.limitNew;
  delete out.text.empty.teacher;   // 老師帳號開課程頁的空狀態(之後才加的字,起點沒有)
  delete out.text.empty.admin;
  delete out.text.admin.atLevel;
  out.currentNo = C.currentNo({ plan: e.store.get('plan', null), ...Object.fromEntries([...e.store.mem.keys()].filter((k) => /^les_t/.test(k)).map((k) => [k, e.store.get(k)])) });
  return JSON.parse(J(out));
}
const callText = (v) => { try { return String(v(12, 34)); } catch (e) { return String(v); } };
/* 第一個不同的地方(路徑) */
function diffPath(a, b, at) {
  if (J(a) === J(b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) { const d = diffPath(a[k], b[k], at + '.' + k); if (d) return d; }
  }
  return at + ':' + J(a).slice(0, 120) + ' ≠ ' + J(b).slice(0, 120);
}

(async () => {
  const accts = [];
  LV.forEach((l) => LV.forEach((r) => [[0, false], [5, true], [8, false]].forEach(([upto, open], i) => accts.push({ lv: { listening: l, reading: r }, upto, open, seed: accts.length * 7 + i + 1 }))));
  let pass = 0;
  const fails = [];
  for (const a of accts) {
    const x = await probe(BASE, a), y = await probe(NEW, a);
    const d = diffPath(x, y, '');
    if (d) fails.push([a.lv.listening, a.lv.reading, a.upto, d].join(' ')); else pass++;
  }
  fails.slice(0, 10).forEach((m) => console.log('FAIL ' + m));
  console.log((metaDb ? '課程題索引換成 ' + path.basename(META) + ';' : '') + pass + ' / ' + accts.length + ' 個帳號跟起點相同');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
