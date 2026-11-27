/* 課程題在錯題本、錯題本複習、每日複習、學習記錄、能力分析的無頭 Chrome 測試:真的頁面、假雲端(tools/fixtures/lesson_cloud_stub.js 加
   bank_cloud_stub.js 的 bank_get、bank_rev)。假的課程題索引與設定由測試伺服器換掉 /data/bank-meta-db.js、/js/bank-config.js(repo 的檔不動);
   題文一看就是假的(「測試題一」)。不撥時鐘。
   用法:node tools/test_bank_pages_e2e.js [--port <埠>] [--debug-port <Chrome 的埠>] [--tmp <Chrome 使用者資料的資料夾>] [--shots <截圖資料夾>] [--only <名稱的一段>] */
'use strict';
const os = require('os');
const path = require('path');
const assert = require('assert');
const K = require('./lesson_kit.js');
const X = require('./lesson_e2e_kit.js');
const F = require('./fixtures/bank_db/fake_env.js');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
const PORT = Number(opt('--port')) || 8991, DEBUG = Number(opt('--debug-port')) || PORT + 1;
X.configure({ port: PORT, debug: DEBUG, tmp: path.resolve(opt('--tmp') || os.tmpdir()), shots: opt('--shots') ? path.resolve(opt('--shots')) : null });
const ONLY = opt('--only') || '';
const { J, sleep, DAY_MS, SV, user, nowMs, tab, shot, noErrors, freshCloud, seedUser, pilotUser } = X;

/* 假的課程題:P5 三題、聽力 2 兩題、P6 一組 */
const ITEMS = ['p5-zz01', 'p5-zz02', 'p5-zz03', 'l2-zz01', 'l2-zz02', 'p6-zz01'].map((id) => Object.assign(F.fakeItem(id), id.startsWith('l2') ? { media: { audio: 'zz/a.mp3' } } : {}));
const META = 'window.BANK_META_DB = ' + J({ v: 1, items: ITEMS.map(F.metaOf) }) + ';';
const CONFIG = "window.BANK_CONFIG = Object.freeze({ mediaBase: 'http://127.0.0.1:" + PORT + "/__media/', pickDb: true });";
function cloud(o) {
  SV.bankMeta = META;
  SV.bankConfig = CONFIG;
  SV.bankDelay = 0;
  const items = ITEMS.map((it) => { const x = Object.assign({}, it); delete x.media; return Object.assign(x, it.media ? { media: it.media } : {}); });
  return freshCloud({ bank: Object.assign({ items }, o) });
}
/* 一個學生:題庫題答錯幾題(比較新)、課程題答錯(比較早,錯題本複習先出),學習記錄最新一筆是課程題 */
function learner(c, n, dbOnly) {
  const u = user(n, '錯題' + n);
  pilotUser(c, u, K.TT);
  const t = nowMs() - 3 * DAY_MS;
  const p5 = { 'p5-zz01': { c: 0, ok: false, t }, 'p5-zz02': { c: 1, ok: false, t: t + 1 }, 'p5-zz03': { c: 3, ok: false, t: t + 2 } };
  const real = ['p5-b1-01', 'p5-b1-02'];
  if (!dbOnly) real.forEach((id, i) => { p5[id] = { c: 0, ok: false, t: t + 1000 + i }; });
  if (!dbOnly) for (let i = 3; i <= 10; i++) p5['p5-b1-' + String(i).padStart(2, '0')] = { c: 0, ok: true, t: t + 2000 + i };   // 能力分析要 10 題以上
  const hist = [
    { m: 'p5', id: 'p5-b1-01', c: 0, ok: false, t: t + 1000 },
    { m: 'l2', id: 'l2-zz01', c: 1, ok: false, t: t + 2000 },
    { m: 'p5', id: 'p5-zz02', c: 1, ok: false, t: t + 3000 },
  ];
  seedUser(c, u, { drill_p5: p5, listen_p2: { 'l2-zz01': { c: 1, ok: false, t }, 'l2-zz02': { c: 0, ok: false, t } }, drill_p6: { 'p6-zz01:2': { c: 0, ok: false, t } }, hist });
  return u;
}
const calls = (c, u) => c.bank.callsOf(u.id);
/* 每一頁載入前照 sessionStorage 決定要不要斷線(換頁之後還是斷線) */
const OFF = "window.__cloudOff = sessionStorage.getItem('__off') === '1';";
const texts = (p, sel) => p.eval('[...document.querySelectorAll(' + J(sel) + ')].map((e) => e.textContent.trim())');

const T = {};
T['錯題本清單:課程題照題庫題一樣列在各組,這台沒有快取時寫「課程題」、不寫答案,不向雲端取;題數含課程題'] = async () => {
  const c = cloud();
  const u = learner(c, 71);
  const p = await tab(u, { url: 'practice.html?mode=wrong&part=5', mobile: true });
  await p.wait("document.querySelector('.wb-groups')", '錯題本清單');
  await p.eval("document.querySelectorAll('.wb-toggle').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') b.click(); }); true");
  await sleep(400);
  const stems = await texts(p, '.wb-stem');
  assert.strictEqual(stems.filter((s) => s === '課程題').length, 3, J(stems));
  const sum = await p.text('.wb-sum');
  assert.ok(/5/.test(sum), '題數含課程題:' + sum);
  assert.strictEqual(calls(c, u).length, 0, '清單不取題');
  await shot(p, '課程題_錯題本清單');
  noErrors(p, '清單');
  return sum;
};
T['錯題本複習:這一回的課程題先取再開始,作答照題庫題一樣記;斷線、每天上限時說原因、按鈕回錯題本;取過的題清單上有題目'] = async () => {
  const c = cloud();
  const u = learner(c, 72);
  const p = await tab(u, { url: 'practice.html?mode=review&part=5', mobile: true });
  await p.wait("document.querySelector('.opt')", '複習開始');
  assert.strictEqual(calls(c, u).length, 1, '取一次');
  assert.deepStrictEqual(calls(c, u)[0].ids.slice().sort(), ['p5-zz01', 'p5-zz02', 'p5-zz03']);
  const q = await p.text('.q-text');
  assert.ok(/測試題一/.test(q || ''), '先出最早錯的課程題:' + q);
  await p.go('practice.html?mode=wrong&part=5');
  await p.wait("document.querySelector('.wb-groups')", '錯題本清單');
  await sleep(800);
  await p.eval("document.querySelectorAll('.wb-toggle').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') b.click(); }); true");
  const stems = await texts(p, '.wb-stem');
  assert.ok(stems.filter((s) => /^測試題一/.test(s)).length === 3 && stems.indexOf('課程題') < 0, '取過的題有題目:' + J(stems));
  noErrors(p, '複習');
  /* 另一台(沒有快取)、錯題只有課程題的學生:斷線、每天上限 */
  const u2 = learner(c, 76, true);
  const fails = {};
  for (const [mode, want] of [['offline', '這一組要連線才能複習'], ['day_limit', '今天的課程題已到上限']]) {
    c.bank.mode = mode === 'offline' ? 'ok' : mode;
    const d = await tab(u2, { url: 'practice.html?mode=wrong&part=5', mobile: true, init: OFF });
    if (mode === 'offline') await d.eval('sessionStorage.setItem("__off", "1"); true');
    await d.go('practice.html?mode=review&part=5');
    await d.wait("document.querySelector('.ui-empty') || document.querySelector('.opt')", mode + ' 畫面');
    fails[mode] = await d.text('.ui-empty');
    await shot(d, '課程題_錯題本複習_' + mode);
    await d.close();
    assert.ok(fails[mode] && fails[mode].indexOf(want) > -1, mode + ':' + fails[mode]);
  }
  c.bank.mode = 'ok';
  return J(fails);
};
T['每日複習:待複習數含課程題;按開始先取這一輪的課程題,取不到時題數那一行寫幾題要連線才能練'] = async () => {
  const c = cloud({ mode: 'day_limit' });
  const u = learner(c, 73, true);
  const p = await tab(u, { url: 'review.html', mobile: true });
  await p.wait("document.querySelector('.review-todo-t')", '每日複習');
  const t0 = await p.text('.review-todo-t');
  assert.ok(/待複習 5 題/.test(t0), t0);
  await p.click('.review-todo .btn.primary');
  await p.wait("/要連線才能練/.test((document.querySelector('.review-todo-t') || {}).textContent || '') || !!document.querySelector('.opt')", '開始之後');
  await sleep(300);
  const t1 = await p.text('.review-todo-t');
  assert.ok(/其中 5 題要連線才能練/.test(t1 || ''), t1);
  await shot(p, '課程題_每日複習_取不到');
  c.bank.mode = 'ok';
  await p.reload();
  await p.wait("document.querySelector('.review-todo .btn.primary')", '每日複習');
  await p.click('.review-todo .btn.primary');
  await p.wait("document.querySelector('.opt, .letter-big')", '開始');
  assert.ok(calls(c, u).some((x) => x.ok), '取到');
  noErrors(p, '每日複習');
  return t1;
};
T['學習記錄:課程題沒有快取時寫「課程題」,最新一筆不自動取;點開才取;斷線寫要連線、有再試一次;每天上限寫明天再看;不放題目更正紀錄'] = async () => {
  const c = cloud();
  const u = learner(c, 74);
  const p = await tab(u, { url: 'history.html', mobile: true });
  await p.wait("document.querySelector('.hist-row')", '學習記錄');
  await sleep(600);
  const stems = await texts(p, '.hist-stem');
  assert.deepStrictEqual(stems.slice(0, 2), ['課程題', '課程題'], J(stems));
  assert.strictEqual(calls(c, u).length, 0, '自動展開不取題');
  await p.eval('window.__cloudOff = true; true');
  await p.click('.hist-row .hist-row-head');
  await p.wait("/要連線/.test((document.querySelector('.hist-row-body') || {}).textContent || '')", '斷線');
  assert.ok(await p.eval("!!document.querySelector('.hist-row .hist-retry')"), '再試一次');
  await shot(p, '課程題_學習記錄_斷線');
  await p.eval('window.__cloudOff = false; true');
  await p.click('.hist-row .hist-retry');
  await p.wait("!!document.querySelector('.hist-row .opts')", '再試一次取到');
  assert.ok(/^測試題一/.test((await texts(p, '.hist-stem'))[0]), '列上換成題目');
  assert.ok(!(await p.eval("!!document.querySelector('.hist-row .hist-corr a')")), '不放更正紀錄');
  c.bank.mode = 'day_limit';
  const rows = await p.eval("document.querySelectorAll('.hist-row').length");
  await p.eval("document.querySelectorAll('.hist-row .hist-row-head')[1].click(); true");
  await p.wait("/明天再看/.test((document.querySelectorAll('.hist-row-body')[1] || {}).textContent || '')", '每天上限');
  await shot(p, '課程題_學習記錄_上限');
  c.bank.mode = 'ok';
  noErrors(p, '學習記錄');
  return rows + ' 筆';
};
T['能力分析、首頁待複習數:課程題照索引算進正確率與錯題;學習量的刷題那一條不算;首頁待複習數跟錯題本一樣;練習頁、模擬考、程度檢測不取題'] = async () => {
  const c = cloud();
  const u = learner(c, 75);
  const p = await tab(u, { url: 'analysis.html', mobile: true });
  await p.wait("document.querySelector('.wb-part-n')", '能力分析');
  const parts = await texts(p, '.wb-part-n');
  assert.ok(parts.indexOf('5 題') > -1, J(parts));
  const bar = await p.eval("(() => { const b = [...document.querySelectorAll('.bar-line')].find((e) => e.querySelector('.lb').textContent.trim() === '刷題'); return b ? b.querySelector('.val').textContent.trim() : ''; })()");
  assert.ok(/^10 \//.test(bar), '刷題只算題庫題:' + bar);
  noErrors(p, '能力分析');
  await p.go('drill.html');
  await p.wait("document.querySelector('a.tile[href=\"review.html\"] .tile-badge')", '待複習徽章');
  assert.strictEqual(await p.text('a.tile[href="review.html"] .tile-badge'), '7');
  for (const url of ['practice.html', 'mock.html', 'placement.html']) { await p.go(url); noErrors(p, url); }
  assert.strictEqual(calls(c, u).length, 0, '這些頁不取題');
  assert.strictEqual(await p.eval('(window.TOEIC && TOEIC.part5 || []).some((q) => /-zz/.test(q.id))'), false);
  return J(parts) + ' ' + bar;
};

async function main() {
  let pass = 0, fail = 0;
  const names = Object.keys(T).filter((n) => !ONLY || ONLY.split('|').some((o) => n.indexOf(o) > -1));
  try {
    await X.start();
    for (const n of names) {
      try { const note = await T[n](); pass++; console.info('PASS ' + n + (note ? '  →  ' + note : '')); }
      catch (e) {
        fail++;
        const at = e && e.stack ? e.stack.split('\n').filter((l) => /test_bank_pages_e2e|lesson_e2e_kit/.test(l)).slice(0, 3).join(' ').trim() : '';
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
