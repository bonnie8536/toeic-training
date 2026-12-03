/* 改程度的確認視窗那一句「學習包會換成…」什麼時候說(js/onboard-core.js 的 courseTable、js/onboard-data.js 的 courseNote):
   進階課程開著時,只有這一期的課表真的會從下一堂換(入門、門檻之間)才說;跨進或跨出進階要到課程總覽換課表,不說。關著時照舊(有課程進度就說)。
   courseTable 跟 js/lesson-core.js 的 courseLevels(開著)逐格比對。不開瀏覽器、不連網。用法:node tools/test_course_note.js */
'use strict';
const vm = require('vm');
const assert = require('assert');
const O = require('./onboard_kit.js');
const K = require('./lesson_kit.js');

const LV = ['entry', 'threshold', 'advanced', 'high'];
const lv = (l, r) => ({ listening: l, reading: r || l });
const T = {};

T['courseTable 跟課程頁的 courseLevels(開著)逐格相同:四級 × 兩科 × 錨(沒有、入門、門檻、進階、壞值)'] = () => {
  const L = K.env().C;
  let n = 0;
  LV.forEach((l) => LV.forEach((r) => [null, 'entry', 'threshold', 'advanced', 'high', 'x'].forEach((a) => ['listening', 'reading'].forEach((k) => {
    const anchor = a ? { listening: a, reading: a } : null, levels = lv(l, r);
    assert.equal(O.C.courseTable(levels, k, anchor), L.courseLevels(levels, { advanced: true, anchor })[k], [l, r, a, k].join('/'));
    n++;
  }))));
  assert.equal(O.C.courseTable(lv('x'), 'listening', null), null);
  return n + ' 格';
};

/* 一個帳號:levels、plan 的課表(沒給就沒有 plan)、第 1 堂進度的課表 */
function course(on, cur, planTable, first) {
  const e = O.dataEnv(O.signedIn());
  e.ctx.PACKS_ADVANCED = on;
  e.store.set('levels', cur);
  if (planTable) e.store.set('plan', { v: 1, term: 1, packs: { listening: 'pack-' + planTable + '-v1', reading: 'pack-' + planTable + '-v1' } });
  if (first) e.store.set('les_t1_01', { startedAt: 1, levels: lv(first) });
  return e.D;
}
T['courseNote:關著一律 true;開著只有入門、門檻之間(錨也在這兩級)才 true;跨進階 false;沒有開期照程度對的課表比'] = () => {
  const got = [
    course(false, lv('threshold'), 'threshold').courseNote(lv('advanced')),
    course(false, lv('entry')).courseNote(lv('entry')),
    course(true, lv('threshold'), 'threshold').courseNote(lv('entry')),
    course(true, lv('threshold'), 'threshold').courseNote(lv('advanced')),
    course(true, lv('advanced'), 'threshold').courseNote(lv('high')),
    course(true, lv('advanced'), 'advanced').courseNote(lv('threshold')),
    course(true, lv('threshold')).courseNote(lv('advanced')),
    course(true, lv('advanced'), 'threshold', 'advanced').courseNote(lv('threshold')),
    course(true, lv('threshold', 'entry'), 'threshold').courseNote(lv('threshold', 'threshold')),
  ];
  assert.deepEqual(got, [true, true, true, false, false, false, true, false, true]);
};

T['頁面:檢測結果頁載 js/packs-config.js(在 js/cloud.js 前);程度結果頁、檢測結果頁、我的頁的確認都看 courseNote'] = () => {
  const src = (f) => Array.from(O.read(f).matchAll(/<script src="([^"]+)"/g)).map((m) => m[1]);
  const p = src('placement.html');
  assert.ok(p.indexOf('js/packs-config.js') > -1 && p.indexOf('js/packs-config.js') < p.indexOf('js/cloud.js'), 'placement.html');
  assert.ok(/confirmLevel\(D\.courseNote\(s\)\)/.test(O.read('js/onboard.js')), 'js/onboard.js');
  assert.ok(/confirmLevel\(root\.ONBOARD_DATA\.courseNote\(lv\.suggest\)\)/.test(O.read('js/placement.js')), 'js/placement.js');
  assert.ok(/courseNote/.test(O.read('js/estimate-cards.js')), 'js/estimate-cards.js');
};

/* 我的頁的估分卡:js/estimate-cards.js 在假的頁面裡跑,接住它交給 ESTIMATE_UI.card 的 hasCourse */
function cardsOf(on, notes) {
  const ls = new Map([['tr_ucp1_plan', '{}']]);
  const got = {};
  const win = {
    PACKS_ADVANCED: on, __PROFILE_ID: 'cp1',
    localStorage: { get length() { return ls.size; }, key: (i) => [...ls.keys()][i] || null, getItem: (k) => (ls.has(k) ? ls.get(k) : null) },
    store: { get: (k, d) => (k === 'levels' ? lv('threshold') : d) },
    ESTIMATE_STORE: { peek: () => ({ ok: true, mode: 'me' }), load: () => new Promise(() => {}), suggestions: () => [] },
    ESTIMATE_UI: { card: (o) => { got.opt = o; return { el: {}, destroy() {} }; } },
    ONBOARD_DATA: { courseNote: (next) => { notes.push(next); return next.listening === 'entry'; } },
  };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(O.read('js/estimate-cards.js'), win);
  win.ESTIMATE_CARDS.mount({ replaceChildren() {} }, { suggest: true });
  return got.opt.hasCourse;
}
T['我的頁:開著時確認視窗那一句照那一列的建議問 courseNote(帶改完的程度);關著照舊是布林'] = () => {
  const notes = [];
  const h = cardsOf(true, notes);
  assert.equal(typeof h, 'function');
  assert.deepEqual([h({ sec: 'L', level: 'entry' }), h({ sec: 'R', level: 'advanced' })], [true, false]);
  assert.deepEqual(JSON.parse(JSON.stringify(notes)), [{ listening: 'entry', reading: 'threshold' }, { listening: 'threshold', reading: 'advanced' }]);
  assert.equal(cardsOf(false, []), true);
};

T['上課頁開頁時先釘住期數,再合併第 1 堂、決定級別'] = () => {
  const src = O.read('js/lesson.js');
  const pin = src.indexOf('D.pinTerm();'), sync = src.indexOf('await D.anchorSync();');
  assert.ok(pin > -1 && sync > pin && src.slice(pin, sync).split('\n').length <= 2, 'js/lesson.js');
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let detail = '', ok = true;
    try { detail = (await T[name]()) || ''; } catch (e) { ok = false; detail = (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' ') : String(e)).slice(0, 500); }
    if (ok) pass++;
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  →  ' + detail : ''));
  }
  console.log(pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
