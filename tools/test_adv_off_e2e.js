/* 進階課程的開關關著時,頁面跟起點(--base 的匯出副本)一樣:無頭 Chrome,兩邊各用一份同樣種子的假雲端。
   學生:進階(借門檻)、高分(借門檻)、門檻、入門各一個(第 1–4 堂上完),加上沒登入與老師。
   每頁兩邊各開一次:首頁、課程總覽、第 1–8 堂上課頁、我的;老師看教師後台;上門檻課表的學生在第 5 堂按「開始」(入門只開到第 4 堂)。
   比:畫面文字(body.innerText)、按鈕(字、class、disabled)、網路請求(方法＋路徑,去掉重複後排序)、這一期的進度與 plan(去掉時間)、主控台錯誤數。
   頁面的 Math.random 用固定種子,按「開始」前重設,兩邊選到的題一樣。
   用法:node tools/test_adv_off_e2e.js --base <起點的匯出副本> [--port <起始埠,用三個:這一版、起點、Chrome 除錯>] [--tmp <Chrome 使用者資料的資料夾>] */
'use strict';
const os = require('os');
const path = require('path');
const assert = require('assert');
const K = require('./lesson_kit.js');
const X = require('./lesson_e2e_kit.js');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
const BASE = opt('--base') ? path.resolve(opt('--base')) : null;
if (!BASE) { console.log('SKIP 沒給 --base(起點的匯出副本),沒有比對。用法:node tools/test_adv_off_e2e.js --base <資料夾> [--port <埠>] [--tmp <資料夾>]'); process.exit(0); }
const PORT = Number(opt('--port')) || 9500, BASE_PORT = PORT + 1, DEBUG = PORT + 2;
X.configure({ port: PORT, debug: DEBUG, tmp: path.resolve(opt('--tmp') || os.tmpdir()) });
const { J, sleep, SV, user, ONBOARD, LV, tab, freshCloud, seedUser, seedDone, pilotUser, settled } = X;
const { EE, TT } = K;

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const RNG = `(() => { let s = 4242; const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = r; window.__reseed = (x) => { s = x >>> 0; return true; }; })();`;
const HIGH = { listening: 'high', reading: 'high' }, ADV = { listening: 'advanced', reading: 'advanced' };
const STUDENTS = [['進階', 71, ADV, TT], ['高分', 72, HIGH, TT], ['門檻', 73, TT, TT], ['入門', 74, EE, EE]];
const PAGES = ['index.html', 'lessons.html', 'me.html'].concat([1, 2, 3, 4, 5, 6, 7, 8].map((n) => 'lesson.html?no=' + n));
const TIMES = /^(startedAt|doneAt|t0|t1|at|updatedAt|weeklyAskedAt|startDate|mainDay)$/;
const noTime = (v) => JSON.parse(J(v, (k, x) => (TIMES.test(k) ? undefined : k === 'a' && Array.isArray(x) ? x.map((r) => r.slice(0, 5)) : x)));

/* 一頁的觀察值 */
const LOOK = `(() => ({
  text: document.body.innerText.replace(/\\s+/g, ' ').trim(),
  buttons: [...document.querySelectorAll('button, a.btn')].map((b) => [b.textContent.trim(), b.className, !!b.disabled]),
  store: Object.fromEntries(['plan'].concat(Array.from({ length: 8 }, (_, i) => 'les_t1_0' + (i + 1))).map((k) => [k, window.store ? store.get(k, null) : null])),
}))()`;
async function look(p, url) {
  p.errors.length = 0; p.requests.length = 0;
  await p.go(url, 1500);
  await settled(p);
  const v = await p.eval(LOOK);
  const req = [...new Set(p.requests.map((r) => r.replace(/^(\w+) https?:\/\/[^/]+/, '$1 ').replace(/\?.*$/, '')))].sort();
  /* 「最後同步 12/1 04:26」這種時刻跟著真的時間走,兩邊跑的時間不同:換成記號再比 */
  return { url, text: v.text.replace(/\d{1,2}\/\d{1,2} \d{2}:\d{2}/g, 'M/D hh:mm'), buttons: v.buttons, store: noTime(v.store), requests: req, errors: p.errors.length };
}
/* 一邊(origin)跑一輪:同樣種子的假雲端、同樣的學生與老師 */
async function side(port) {
  const keep = Math.random;
  Math.random = rng(99);
  const teacher = user(70, '老師');
  const c = freshCloud({ teachers: [teacher.id] });
  const us = [];
  for (const [name, n, lv, course] of STUDENTS) {
    const u = user(n, name);
    pilotUser(c, u, lv);
    await seedDone(c, u, course, 4);
    us.push(u);
  }
  Math.random = keep;
  const origin = 'http://127.0.0.1:' + port, out = {};
  for (let i = 0; i < us.length; i++) {
    const p = await tab(us[i], { origin, net: true, init: RNG });
    for (const url of PAGES) out[STUDENTS[i][0] + ' ' + url] = await look(p, url);
    if (STUDENTS[i][3] === EE) { await p.close(); continue; }   // 入門只開到第 4 堂
    await p.go('lesson.html?no=5', 1500);
    try { await p.wait("document.querySelector('.lsn-go')", '第 5 堂總覽'); } catch (e) { throw new Error(e.message + ' 畫面:' + (await p.eval('document.body.innerText')).replace(/\s+/g, ' ').slice(0, 300)); }
    await p.eval('__reseed(777)');
    await p.click('.lsn-go');
    await p.wait("!!store.get('les_t1_05', null)", '第 5 堂開始');
    await sleep(800);
    out[STUDENTS[i][0] + ' 第 5 堂開始'] = noTime(await p.eval("store.get('les_t1_05', null)"));
    await p.close();
  }
  const g = await tab(null, { origin, net: true, init: RNG });
  for (const url of ['index.html', 'lessons.html', 'lesson.html?no=1']) out['沒登入 ' + url] = await look(g, url);
  await g.close();
  const t = await tab(teacher, { origin, net: true, init: RNG, url: 'admin.html' });
  await t.wait("document.querySelector('.cat-table')", '學生表', 20000);
  out['老師 admin.html'] = await look(t, 'admin.html');
  await t.close();
  return out;
}
function firstDiff(a, b, at) {
  if (J(a) === J(b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) { const d = firstDiff(a[k], b[k], at + '.' + k); if (d) return d; }
  const x = J(a), y = J(b);
  let k = 0;
  while (k < x.length && x[k] === y[k]) k++;
  return at + ' 起點「' + x.slice(Math.max(0, k - 60), k + 100) + '」這一版「' + y.slice(Math.max(0, k - 60), k + 100) + '」';
}

async function main() {
  let ok = true, n = 0;
  let base = null;
  try {
    await X.start();
    base = await X.serve(BASE, BASE_PORT);
    SV.packsAdvanced = null; SV.packAdvanced = null;
    const theirs = await side(BASE_PORT), mine = await side(PORT);
    const bad = Object.keys(theirs).map((k) => firstDiff(theirs[k], mine[k], k)).filter(Boolean);
    n = Object.keys(theirs).length;
    const errs = Object.keys(mine).filter((k) => mine[k].errors);
    assert.deepStrictEqual(bad, []);
    assert.deepStrictEqual(errs, [], '主控台有錯誤');
    console.info('PASS 開關關著:' + n + ' 個頁面與狀態跟起點相同(文字、按鈕、請求、進度與選到的題、主控台錯誤)');
  } catch (e) {
    ok = false;
    console.info('FAIL 開關關著跟起點相同  →  ' + String(e && e.message ? e.message : e).replace(/\s+/g, ' ').slice(0, 2000));
  } finally {
    if (base) base.close();
    await X.stop();
  }
  console.info((ok ? 1 : 0) + ' / 1 通過');
  process.exit(ok ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
