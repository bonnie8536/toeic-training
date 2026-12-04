/* 學習記錄(history.html)兩層的無頭 Chrome 測試:真的頁面、假雲端(tools/fixtures/lesson_cloud_stub.js 加課程題的 bank_get)。
   假資料:三天、好幾種類型(聽寫、Part 5 含一題課程題、記憶吐司、單字考題、聽力、文法、不規則動詞、模擬考、程度檢測、課程前測、翻牌配對)。
   驗:清單 → 點進去 → 每題的回答直接看得到 → 上一頁回清單(捲動位置與焦點)→ 帶 ?g= 重新整理 → 只看錯的 →
   點進有課程題的那一次不向雲端取題 → 375 與 320 沒有橫向捲動 → 主控台沒有錯誤。
   用法:node tools/test_history_e2e.js --port <埠> --tmp <Chrome 使用者資料的資料夾> [--debug-port <埠>] [--shots <截圖資料夾>](沒給 --port 或 --tmp 就略過) */
'use strict';
const path = require('path');
const assert = require('assert');
const X = require('./lesson_e2e_kit.js');
const K = require('./lesson_kit.js');
const F = require('./fixtures/bank_db/fake_env.js');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
if (!opt('--port') || !opt('--tmp')) { console.info('略過:要給 --port 與 --tmp'); process.exit(0); }
const PORT = Number(opt('--port')), DEBUG = Number(opt('--debug-port')) || PORT + 1;
X.configure({ port: PORT, debug: DEBUG, tmp: path.resolve(opt('--tmp')), shots: opt('--shots') ? path.resolve(opt('--shots')) : null });
const { J, sleep, SV, user, tab, shot, noErrors, freshCloud, seedUser, pilotUser } = X;
const SP = '\u3000';

/* 課程題一題(Part 5) */
const ITEMS = [F.fakeItem('p5-zz01')];
function cloud() {
  SV.bankMeta = 'window.BANK_META_DB = ' + J({ v: 1, items: ITEMS.map(F.metaOf) }) + ';';
  SV.bankConfig = "window.BANK_CONFIG = Object.freeze({ mediaBase: 'http://127.0.0.1:" + PORT + "/media/', pickDb: true });";
  SV.bankDelay = 0;
  return freshCloud({ bank: { items: ITEMS.map((it) => Object.assign({}, it)) } });
}

/* 時間:今天(從現在往前最多 4 小時、不早於今天 00:05)、昨天晚上、前天下午 */
const MIN = 60 * 1000;
function dayAt(back, hh, mm) { const d = new Date(); d.setDate(d.getDate() - back); d.setHours(hh, mm, 0, 0); return d.getTime(); }
const BASE0 = Math.max(dayAt(0, 0, 5), Date.now() - 4 * 60 * MIN);
const Y = dayAt(1, 20, 0), D2 = dayAt(2, 15, 0);
const MOCK_T = dayAt(1, 21, 0), MOCK_T2 = dayAt(2, 18, 0);
function data() {
  const hist = [];
  const add = (m, t, id, c, ok, extra) => hist.push(Object.assign({ m, id, c, ok, t }, extra || {}));
  const ed = [['The meeting starts at nine.', 'The meeting starts at nine.'], ['Please sign the form.', 'Please sign the form.'], ['Our office is closed today.', 'Our office closed today.'],
    ['The bus is late again.', 'The bus is late again.'], ['Send me the file.', 'Send me the file.']];
  ed.forEach(([q, x], i) => add('ed', BASE0 + i * MIN, 'd-' + i, i === 2 ? 3 : q.split(' ').length, i !== 2, { q, x, w: q.split(' ').length }));
  [['p5-b1-01', 1, true], ['p5-b1-02', 0, false], ['p5-zz01', 1, false], ['p5-b1-03', 3, true], ['p5-b1-04', -1, false]]
    .forEach(([id, c, ok], i) => add('p5', BASE0 + (10 + i) * MIN, id, c, ok));
  [['apple', '蘋果'], ['river', '河流'], ['chair', '椅子'], ['cloud', '雲']].forEach(([w, zh], i) =>
    add('vq', BASE0 + (20 + i) * MIN, w, 0, true, { q: w, o: [zh, '香蕉', '橘子', '葡萄'], a: 0, g: 'toast' }));
  add('tq', BASE0 + 30 * MIN, 'art-1a', 8, false, { n: 10 });
  [['l2-01', 0], ['l2-03', 2], ['l2-05', 1]].forEach(([id, c], i) => add('l2', Y + i * MIN, id, c, true));
  [[0, 3, true], [1, 1, false], [2, 2, true]].forEach(([qi, c, ok], i) => add('g', Y + (10 + i) * MIN, 'ga-01:' + qi, c, ok));
  add('iv', Y + 20 * MIN, 'iv-001', 1, true, { q: 'be', x: 'was / been', a: 'was / were / been' });
  add('iv', Y + 21 * MIN, 'iv-002', 0, false, { q: 'have', x: 'haved / had', a: 'had / had' });
  add('vq', D2 + 120 * MIN, 'pairs', 14, true, { q: '翻牌配對 自訂：6 對', x: '14 步 · 52 秒', g: 'pairs' });
  hist.sort((a, b) => a.t - b.t);
  const placement = { v: 1, runs: [{ at: new Date(D2).toISOString(), end: new Date(D2 + 25 * MIN).toISOString(), sec: 'LR', tm: {}, res: {},
    items: [['L', 'l2-01', 0, 1, 9], ['L', 'l3-11:0', 1, 0, 20], ['L', 'l3-11:1', 2, 1, 18], ['R', 'p5-b1-05', 2, 1, 30], ['R', 'p5-b1-06', 1, 0, 25], ['R', 'p6-b1-1:1', 2, 1, 40]] }] };
  const tests = { t1: { pre: { form: 'interim_half', at: Math.floor((D2 + 60 * MIN) / 1000), parts: {}, items: [['p5-b1-07', 0, 1, true], ['p5-b1-08', 0, 2, false], ['l2-03', 0, 2, true], ['p7-b1-1', 1, 2, true]] } } };
  /* 第一場錯 7 題、對得回的只有 2 題(不齊,只列成績);第二場錯 2 題、2 題都對得回(列出來) */
  const mock = [{ d: new Date(MOCK_T2).toISOString(), size: 'quick', lRaw: 11, lTotal: 12, rRaw: 12, rTotal: 13, lScore: 400, rScore: 250 },
    { d: new Date(MOCK_T).toISOString(), size: 'quick', lRaw: 9, lTotal: 12, rRaw: 14, rTotal: 18, lScore: 330, rScore: 300 }];
  const mockWrong = { 'p5-b1-06': { c: 0, ok: false, t: MOCK_T }, 'l2-01': { c: 1, ok: false, t: MOCK_T }, 'p5-b1-02': { c: 0, ok: true, t: MOCK_T },
    'l2-05': { c: 0, ok: false, t: MOCK_T2 }, 'p5-b1-10': { c: 0, ok: false, t: MOCK_T2 } };
  return { hist, placement_v1: placement, tests_v1: tests, mock_history: mock, mock_wrong: mockWrong };
}

const texts = (p, sel) => p.eval('[...document.querySelectorAll(' + J(sel) + ')].map((e) => e.textContent.trim())');
const noHScroll = (p) => p.eval('document.documentElement.scrollWidth <= window.innerWidth');
async function enterBy(p, title) {
  const ok = await p.eval('(() => { const a = [...document.querySelectorAll(".hist-sess")].find((e) => e.querySelector(".hist-sess-name").textContent.trim() === ' + J(title) + '); if (!a) return false; a.click(); return true; })()');
  assert.ok(ok, '清單上找不到 ' + title);
  await p.wait("!!document.querySelector('.hist-qs') && document.querySelector('h1').textContent.trim() === " + J(title), '點進 ' + title);
}
async function backList(p) {
  await p.eval('history.back(); true');
  await p.wait("!!document.querySelector('.hist-sess') && !document.querySelector('.hist-qs')", '回清單');
  await sleep(200);
}
async function open(c) {
  const u = user(81, '記錄');
  pilotUser(c, u, K.TT);
  seedUser(c, u, data());
  const p = await tab(u, { url: 'history.html', mobile: true });
  await p.wait("!!document.querySelector('.hist-sess')", '學習記錄清單');
  await sleep(600);
  return { u, p };
}

const T = {};
T['清單:一列是一次練習(類型加題數、對幾題),三天照日期分組;模擬考、程度檢測、課程前測也列;有錯的列有標;375 與 320 沒有橫向捲動'] = async () => {
  const c = cloud();
  const { p } = await open(c);
  const names = await texts(p, '.hist-sess-name');
  const want = ['單字考題', '記憶吐司' + SP + '4 題', 'Part 5' + SP + '5 題', '聽寫' + SP + '5 題', '模擬考' + SP + '30 題', '不規則動詞' + SP + '2 題', '文法' + SP + '3 題',
    '聽力 P2' + SP + '3 題', '模擬考' + SP + '25 題', '翻牌配對', '課程前測' + SP + '4 題', '程度檢測' + SP + '6 題'];
  assert.deepStrictEqual(names, want, J(names));
  const vals = await texts(p, '.hist-sess .me-row-val');
  assert.deepStrictEqual(vals, ['8 / 10', '對 4 題', '對 2 題', '對 4 題', '630 分', '對 1 題', '對 2 題', '對 3 題', '650 分', '14 步 · 52 秒', '對 3 題', '對 4 題'], J(vals));
  const wrong = await p.eval("[...document.querySelectorAll('.hist-list li')].map((li) => li.classList.contains('wrong'))");
  assert.deepStrictEqual(wrong, [true, false, true, true, true, true, true, false, true, false, true, true], J(wrong));
  assert.strictEqual((await texts(p, '.hist-day-head')).length, 3);
  assert.ok(await p.eval("[...document.querySelectorAll('.hist-sess')].every((a) => a.tagName === 'A' && /^history\\.html\\?g=\\d+-/.test(a.getAttribute('href')))"), '整列是連結');
  assert.ok(await noHScroll(p), '375 橫向捲動');
  await shot(p, '01_清單');
  await p.metrics(320, 700, true); await sleep(400);
  assert.ok(await noHScroll(p), '320 橫向捲動');
  await p.metrics(...p.size); await sleep(300);
  noErrors(p, '清單');
  return names.length + ' 次';
};
T['點進聽寫:標題、時間、每題的回答直接看得到,答錯的多一行正解;上一頁回清單、捲動位置與焦點回來;網址帶 ?g='] = async () => {
  const c = cloud();
  const { p } = await open(c);
  await p.metrics(375, 500, true); await sleep(300);
  await p.eval('window.scrollTo(0, 260); true'); await sleep(200);
  const y0 = await p.eval('window.scrollY');
  const key = await p.eval("[...document.querySelectorAll('.hist-sess')].find((e) => /^聽寫/.test(e.textContent.replace(/^\\d\\d:\\d\\d ?/, ''))).getAttribute('data-g')");
  await enterBy(p, '聽寫' + SP + '5 題');
  assert.strictEqual(await p.eval('location.search'), '?g=' + key);
  assert.ok(/對 4 題$/.test(await p.text('.hist-sess-meta')), await p.text('.hist-sess-meta'));
  const ans = await texts(p, '.hist-qs .hist-ans');
  assert.deepStrictEqual(ans, ['你的答案：✓ The meeting starts at nine.　5 / 5 字', '你的答案：✓ Please sign the form.　4 / 4 字', '你的答案：✗ Our office closed today.　3 / 5 字',
    '正解：Our office is closed today.', '你的答案：✓ The bus is late again.　5 / 5 字', '你的答案：✓ Send me the file.　4 / 4 字'], J(ans));
  assert.strictEqual(await p.eval("document.querySelectorAll('.hist-qs .hist-row.wrong').length"), 1);
  assert.ok(await noHScroll(p));
  await p.metrics(...p.size); await sleep(300);
  await shot(p, '02_聽寫5題');
  await p.metrics(375, 500, true); await sleep(300);
  await backList(p);
  const back = await p.eval("({ y: window.scrollY, g: document.activeElement && document.activeElement.getAttribute('data-g'), s: location.search })");
  assert.ok(Math.abs(back.y - y0) <= 2 && back.g === key && back.s === '', J([y0, back, key]));
  await p.metrics(...p.size);
  noErrors(p, '聽寫');
  return J(back);
};
T['點進 Part 5(有一題課程題):不向雲端取題,課程題寫「課程題」;選擇題寫選項字;點一題展開四個選項;帶 ?g= 重新整理直接開;返回連結回清單'] = async () => {
  const c = cloud();
  const { u, p } = await open(c);
  const n0 = c.bank.callsOf(u.id).length;
  await enterBy(p, 'Part 5' + SP + '5 題');
  await sleep(800);
  assert.strictEqual(c.bank.callsOf(u.id).length, n0, '點進去不取題');
  const stems = await texts(p, '.hist-qs .hist-stem');
  assert.strictEqual(stems[2], '課程題');
  const ans = await texts(p, '.hist-qs .hist-ans');
  assert.ok(ans[0].indexOf('你的答案：✓ (B) ') === 0 && ans.some((a) => a.indexOf('正解：(C) ') === 0) && ans.indexOf('你的答案：✗ 未作答') > -1 && ans.indexOf('你的答案：✗ B') > -1, J(ans));
  await p.eval("document.querySelectorAll('.hist-qs .hist-row-head')[1].click(); true");
  await p.wait("document.querySelectorAll('.hist-qs .hist-row')[1].querySelectorAll('.opt').length === 4", '展開第 2 題');
  assert.strictEqual(c.bank.callsOf(u.id).length, n0, '展開題庫題不取題');
  await shot(p, '03_Part5_展開一題');
  const url = await p.eval('location.pathname + location.search');
  await p.reload();
  await p.wait("!!document.querySelector('.hist-qs')", '重新整理後直接開那一次');
  assert.strictEqual(await p.eval("document.querySelector('h1').textContent.trim()"), 'Part 5' + SP + '5 題');
  assert.strictEqual(await p.eval('location.pathname + location.search'), url);
  await p.click('.hist-back a');
  await p.wait("!!document.querySelector('.hist-sess')", '返回連結回清單');
  assert.strictEqual(await p.eval('location.search'), '');
  for (const bad of ['history.html?g=abc', 'history.html?g=123-p5', 'history.html?g=' + encodeURIComponent('1-p5<x>')]) {
    await p.go(bad);
    await p.wait("!!document.querySelector('.hist-sess')", bad);
    assert.strictEqual(await p.eval('location.search'), '', bad + ' 參數要拿掉');
  }
  assert.strictEqual(c.bank.callsOf(u.id).length, n0, '整段都不取題');
  noErrors(p, 'Part 5');
  return url;
};
T['點進模擬考:三格成績;答錯的題對得齊才列(跟這一場同一毫秒、還是答錯的),不齊只列成績;點進程度檢測、課程前測照一般題'] = async () => {
  const c = cloud();
  const { p } = await open(c);
  await enterBy(p, '模擬考' + SP + '30 題');
  const st = await texts(p, '.hist-mock .stat');
  assert.deepStrictEqual(st, ['330聽力 9 / 12', '300閱讀 14 / 18', '630參考總分'], J(st));
  assert.deepStrictEqual(await texts(p, '.hist-day-head'), [], '不齊不列答錯的題');
  assert.strictEqual(await p.eval("document.querySelectorAll('.hist-qs .hist-row').length"), 0);
  await backList(p);
  await enterBy(p, '模擬考' + SP + '25 題');
  assert.deepStrictEqual(await texts(p, '.hist-day-head'), ['答錯的題']);
  assert.strictEqual(await p.eval("document.querySelectorAll('.hist-qs .hist-row.wrong').length"), 2);
  await shot(p, '04_模擬考');
  await backList(p);
  await enterBy(p, '程度檢測' + SP + '6 題');
  assert.strictEqual(await p.eval("document.querySelectorAll('.hist-qs .hist-row.wrong').length"), 2);
  await backList(p);
  await enterBy(p, '課程前測' + SP + '4 題');
  const stems = await texts(p, '.hist-qs .hist-stem');
  assert.ok(stems.length === 4 && stems.indexOf('題目已移除') < 0, J(stems));
  noErrors(p, '模擬考');
  return J(st);
};
T['只看錯的:清單只留有答錯的那幾次;點進去整次的題都列出來'] = async () => {
  const c = cloud();
  const { p } = await open(c);
  await p.click('.hist-tab.wrong-only');
  await sleep(300);
  const names = await texts(p, '.hist-sess-name');
  assert.strictEqual(names.length, 9, J(names));
  assert.ok(await p.eval("[...document.querySelectorAll('.hist-list li')].every((li) => li.classList.contains('wrong'))"));
  await shot(p, '05_只看錯的');
  await enterBy(p, 'Part 5' + SP + '5 題');
  assert.strictEqual(await p.eval("document.querySelectorAll('.hist-qs .hist-row').length"), 5);
  await backList(p);
  assert.strictEqual(await p.eval("document.querySelector('.hist-tab.wrong-only').getAttribute('aria-pressed')"), 'true', '回清單時篩選還在');
  assert.ok(await noHScroll(p));
  noErrors(p, '只看錯的');
  return names.length + ' 次';
};

T['聽寫打了一長串沒空格的字:點開那一題只補重聽(打的字不再出現第二次),375 與 320 都沒有橫向捲動'] = async () => {
  const c = cloud();
  const u = user(82, '長字');
  pilotUser(c, u, K.TT);
  const long = 'leadershipconference'.repeat(7);
  seedUser(c, u, { hist: [{ m: 'ed', id: 'd-9', c: 1, ok: false, t: BASE0, q: 'The leadership conference starts on Monday.', x: long, w: 6 }] });
  const p = await tab(u, { url: 'history.html', mobile: true });
  await p.wait("!!document.querySelector('.hist-sess')", '學習記錄清單');
  await enterBy(p, '聽寫' + SP + '1 題');
  await p.eval("document.querySelector('.hist-qs .hist-row-head').click(); true");
  await p.wait("getComputedStyle(document.querySelector('.hist-qs .hist-row-body')).display !== 'none'", '點開');
  await sleep(300);
  const n = await p.eval('document.body.textContent.split(' + J(long) + ').length - 1');
  assert.strictEqual(n, 1, '打的字只出現一次');
  assert.ok(await noHScroll(p), '375 橫向捲動');
  await p.metrics(320, 700, true); await sleep(400);
  assert.ok(await noHScroll(p), '320 橫向捲動');
  await p.metrics(...p.size); await sleep(300);
  noErrors(p, '長字');
  return 'ok';
};

/* 一段字從第一個數字起到結尾佔幾行(看字的位置,不看外框) */
const FRAC_LINES = "[...document.querySelectorAll('.hist-mock .stat span')].filter((sp) => !sp.parentElement.closest('.hist-mock .stat span')).map((sp) => {"
  + " const ns = []; const w = document.createTreeWalker(sp, NodeFilter.SHOW_TEXT); while (w.nextNode()) ns.push(w.currentNode);"
  + " let at = -1, n0 = null; for (const n of ns) { const i = n.data.search(/\d/); if (i > -1) { at = i; n0 = n; break; } } if (!n0) return 1;"
  + " const r = document.createRange(); r.setStart(n0, at); const last = ns[ns.length - 1]; r.setEnd(last, last.data.length);"
  + " return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size; })";
T['完整一回模擬考(200 題):320 寬清單列的名稱不截字;點進去三格成績的分數不從中間斷行'] = async () => {
  const c = cloud();
  const u = user(83, '整回');
  pilotUser(c, u, K.TT);
  seedUser(c, u, { hist: [], mock_history: [{ d: new Date(MOCK_T).toISOString(), size: 'full', lRaw: 88, lTotal: 100, rRaw: 77, rTotal: 100, lScore: 400, rScore: 455 }], mock_wrong: {} });
  const p = await tab(u, { url: 'history.html', mobile: true });
  await p.wait("!!document.querySelector('.hist-sess')", '學習記錄清單');
  await p.metrics(320, 700, true); await sleep(400);
  const cut = await p.eval("[...document.querySelectorAll('.hist-sess-name')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)");
  assert.deepStrictEqual(cut, [], '名稱被截:' + J(cut));
  assert.strictEqual(await p.eval("document.querySelector('.hist-sess .me-row-val').textContent"), '855 分');
  await enterBy(p, '模擬考' + SP + '200 題');
  await sleep(300);
  const lines = await p.eval(FRAC_LINES);
  assert.deepStrictEqual(lines, [1, 1, 1], '分數斷行:' + J(lines));
  assert.ok(await noHScroll(p), '320 橫向捲動');
  await p.metrics(...p.size); await sleep(300);
  noErrors(p, '整回');
  return J(lines);
};

async function main() {
  let pass = 0, fail = 0;
  const names = Object.keys(T);
  try {
    await X.start();
    for (const n of names) {
      try { const note = await T[n](); pass++; console.info('PASS ' + n + (note ? '  →  ' + note : '')); }
      catch (e) {
        fail++;
        const at = e && e.stack ? e.stack.split('\n').filter((l) => /test_history_e2e|lesson_e2e_kit/.test(l)).slice(0, 3).join(' ').trim() : '';
        console.info('FAIL ' + n + '  →  ' + String(e && e.message ? e.message : e).replace(/\s+/g, ' ').slice(0, 1200) + (at ? '  ' + at : ''));
      }
      await X.closeAll();
    }
  } finally {
    await X.stop();
  }
  console.info(pass + ' / ' + names.length + ' 通過');
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
