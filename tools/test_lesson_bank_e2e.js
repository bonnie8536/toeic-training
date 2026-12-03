/* 課程頁接課程題的無頭 Chrome 測試:真的頁面、真的練習引擎、假雲端(tools/fixtures/lesson_cloud_stub.js 加 bank_cloud_stub.js 的 bank_get、bank_rev)。
   假的課程題索引與設定由測試伺服器換掉 /data/bank-meta-db.js、/js/bank-config.js(repo 的檔不動);題文一看就是假的(「測試題一」)。
   門檻的試行生(第 5 堂開放),第 1–4 堂已上完。不撥時鐘。
   用法:node tools/test_lesson_bank_e2e.js [--port <埠>] [--debug-port <Chrome 的埠>] [--tmp <Chrome 使用者資料的資料夾>] [--shots <截圖資料夾>] [--only <名稱的一段>] */
'use strict';
const fs = require('fs');
const os = require('os');
const vm = require('vm');
const path = require('path');
const assert = require('assert');
const K = require('./lesson_kit.js');
const X = require('./lesson_e2e_kit.js');
const F = require('./fixtures/bank_db/fake_env.js');
const STUB = require('./fixtures/lesson_cloud_stub.js');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
const PORT = Number(opt('--port')) || 8981, DEBUG = Number(opt('--debug-port')) || PORT + 1;
const TMP = path.resolve(opt('--tmp') || os.tmpdir());
const SHOTS = opt('--shots') ? path.resolve(opt('--shots')) : null;
const ONLY = opt('--only') || '';
X.configure({ port: PORT, debug: DEBUG, tmp: TMP, shots: SHOTS });
const { REPO, J, sleep, DAY_MS, SV, user, nowMs, tab, shot, drive, les, noErrors, freshCloud, seedUser, seedDone, pilotUser, pidOf } = X;
const { TT } = K;

/* ---------- 假的課程題 ---------- */
const realMeta = (() => { const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(REPO, 'data/bank-meta.js'), 'utf8'), box); return box.window.BANK_META.items; })();
const PREFIX = { '1': 'l1', '2': 'l2', '5': 'p5' };
/* 每個 Part n 題:索引的分類、難度照抄題庫裡分散的幾題(選題條件才選得到),題號 l2-zz01 這種 */
function makeBank(counts) {
  const meta = [], items = [];
  Object.keys(counts).forEach((p) => {
    const rows = realMeta.filter((r) => r.part === p);
    for (let i = 0; i < counts[p]; i++) {
      const id = PREFIX[p] + '-zz' + String(i + 1).padStart(2, '0');
      const row = Object.assign({}, rows[(i * 7) % rows.length], { id });
      const it = Object.assign(F.fakeItem(id), row.difficulty ? { difficulty: row.difficulty } : {}, row.category ? { category: row.category } : {});
      delete it.part;
      if (p === '1') it.media = { audio: 'zz/a' + (i + 1) + '.mp3', photo: 'zz/p' + (i + 1) + '.jpg' };
      if (p === '2') it.media = { audio: 'zz/a2' + (i + 1) + '.mp3' };
      meta.push(row);
      items.push(it);
    }
  });
  return { meta: 'window.BANK_META_DB = ' + J({ v: 1, items: meta }) + ';', items };
}
const FAKE = makeBank({ '1': 6, '2': 30, '5': 30 });
const MEDIA_BASE = 'http://127.0.0.1:' + PORT + '/media/';
const CONFIG = "window.BANK_CONFIG = Object.freeze({ mediaBase: '" + MEDIA_BASE + "', pickDb: true });";
/* 沒設媒體位置的情境自己帶空白設定,不靠 js/bank-config.js 當下的內容 */
const BLANK_CONFIG = "window.BANK_CONFIG = Object.freeze({ mediaBase: '', pickDb: true });";
const ids = (p, from, n) => Array.from({ length: n }, (_, i) => PREFIX[p] + '-zz' + String(from + i).padStart(2, '0'));
function bankCloud(o) {
  SV.bankMeta = FAKE.meta;
  SV.bankConfig = o && o.blankMedia ? BLANK_CONFIG : CONFIG;
  SV.bankDelay = 0;
  return freshCloud({ bank: Object.assign({ items: FAKE.items }, o && o.bank) });
}
/* 題庫題都做過了(40 天前、都答對):選題時沒做過的課程題排在前面 */
function seedAllDone(c, u) {
  const t = nowMs() - 40 * DAY_MS, rec = {};
  ['1', '2', '5'].forEach((p) => { rec[p] = {}; realMeta.filter((r) => r.part === p).forEach((r) => { rec[p][r.id] = { c: 0, ok: true, t }; }); });
  seedUser(c, u, { listen_p1: rec['1'], listen_p2: rec['2'], drill_p5: rec['5'] });
}
/* 第 no 堂已經按過開始(一分鐘前):真的選題,再把 swap 的區塊換成課程題 */
async function seedStarted(c, u, lv, no, swap) {
  const t = Math.floor(nowMs() / 1000) - 60;
  const e = K.env({ bank: true, now: t });
  await e.D.packs();
  const lesson = e.lesson(lv, no);
  const s = (await e.P.pickFixed(lesson, e.P.newState(lesson, t), e.D.ctx(lesson, t))).state;
  const pk = Object.assign({}, s.pk);
  Object.keys(swap).forEach((i) => { pk[i] = Object.assign({}, pk[i], { ids: swap[i].slice() }); });
  c.put(u.id, e.P.lessonKey(1, no), JSON.parse(J(Object.assign({}, s, { pk }))), new Date(t * 1000).toISOString());
}
async function learner(n, o) {
  const c = o && o.cloud ? o.cloud : bankCloud(o);
  const u = user(n, '課程題' + n);
  pilotUser(c, u, TT);
  await seedDone(c, u, TT, 4);
  if (o && o.allDone) seedAllDone(c, u);
  return { c, u };
}

/* 頁面裡記下畫過的照片網址(沒有照片時記 missing) */
const OBSERVE = `(() => { window.__imgs = [];
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    [n].concat(Array.from(n.querySelectorAll('img, .photo-missing'))).forEach((e) => {
      if (e.tagName === 'IMG') window.__imgs.push(e.getAttribute('src')); else if (e.classList.contains('photo-missing')) window.__imgs.push('missing');
    });
  }))).observe(document, { childList: true, subtree: true }); })();`;
const open5 = (u, o) => tab(u, Object.assign({ url: 'lesson.html?no=5', smart: 0.7, init: OBSERVE }, o));
const overview = (p) => p.wait("document.querySelector('.lsn-steps')", '段落總覽');
const noteLines = (p) => p.eval("[...document.querySelectorAll('.lsn-note .lsn-note-line')].map((e) => e.firstChild.textContent.trim())");
const solid = (p) => p.eval("[...document.querySelectorAll('main .btn.primary')].filter((b) => b.offsetParent !== null).length");
const waitCalls = async (c, u, n, what) => {
  for (let i = 0; i < 200; i++) { if (c.bank.callsOf(u.id).length >= n) return; await sleep(100); }
  throw new Error('等不到第 ' + n + ' 次取題:' + (what || ''));
};
/* 按主按鈕走一段,回到總覽或本堂結果為止 */
async function runSeg(p) {
  await p.eval("document.querySelector('.lsn-steps').__old = true");
  await p.click('.lsn-go');
  await p.wait("!document.querySelector('.lsn-steps') || (!document.querySelector('.lsn-steps').__old && !!document.querySelector('.lsn-note'))", '離開總覽');
  return drive(p, { pace: 60, until: (s) => s === 'overview' || s === 'result' });
}
/* 一段一段走:回總覽時有通知列就停(回通知列的字);走到本堂結果回 'result' */
async function runAll(p, stopAt) {
  for (let k = 0; k < 12; k++) {
    const s = await runSeg(p);
    if (s === 'result') return 'result';
    const lines = await noteLines(p);
    if (lines.length) return lines;
    if (stopAt && (await stopAt())) return 'stop';
  }
  throw new Error('走太多段');
}
const segSt = async (p, slot) => { const s = await les(p, 5); return s && s.seg[slot] ? s.seg[slot].st : null; };
const dbIdsIn = (s) => [].concat(...Object.keys((s && s.pk) || {}).map((k) => s.pk[k].ids || [])).filter((id) => /-zz\d\d$/.test(id));
/* 換一個假帳號登入同一個瀏覽器設定檔(同一台) */
async function signInAs(ctx, u, url) {
  const p = await tab(u, { ctx, init: OBSERVE, smart: 0.7 });
  await p.go('robots.txt', 0);
  await p.eval('localStorage.setItem("tr_current_profile", ' + J(J(pidOf(u))) + '); true');
  await p.go(url);
  return p;
}
const dbNames = (p) => p.eval('indexedDB.databases ? indexedDB.databases().then((l) => l.map((d) => d.name)) : []');
async function logoutHere(p) {
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: STUB.sdkScript(null) });
  await p.mark();
  await p.eval('(CLOUD.logout().catch(() => null), true)');
  for (let i = 0; i < 30; i++) { if (await p.eval("!!document.querySelector('.ui-dialog .ui-dialog-ok')").catch(() => false)) { await p.click('.ui-dialog .ui-dialog-ok'); break; } if (await p.eval('!window.__oldPage').catch(() => true)) break; await sleep(100); }
  await p.loaded();
  await p.settle(1500);
}

const T = {};
T['繼續上課:先備好還沒交卷的段的課程題(一次最多 20 小題),重新整理與關分頁再開不再取,換裝置只取還沒做的段;下架的題不出;音檔、照片用設定的位置;作答鍵跟題庫題同格式'] = async () => {
  const { c, u } = await learner(51, { bank: { retired: ['p5-zz05'] } });
  const listen = { 4: ids('2', 1, 3), 6: ids('2', 4, 7), 9: ids('2', 11, 3), 10: ids('1', 1, 2) }, read = { 13: ids('5', 1, 5), 14: ids('5', 6, 3) };
  await seedStarted(c, u, TT, 5, Object.assign({}, listen, read));
  const p = await open5(u);
  await overview(p);
  assert.strictEqual(await p.text('.lsn-go'), '繼續');
  assert.strictEqual(c.bank.callsOf(u.id).length, 0, '開頁只讀停用清單,不取題');
  assert.ok(c.bank.revs >= 1, '開頁問一次版本碼');
  await p.click('.lsn-go');
  await waitCalls(c, u, 2, '繼續');
  await p.wait("!document.querySelector('.lsn-steps')", '進第一段');
  const calls = c.bank.callsOf(u.id);
  const want = [].concat(...Object.values(listen), ...Object.values(read)).filter((id) => id !== 'p5-zz05');
  assert.deepStrictEqual([calls.length, calls.every((x) => x.ok && x.q <= 20 && x.sets <= 8), [].concat(...calls.map((x) => x.ids)).sort()], [2, true, want.slice().sort()], J(calls));
  assert.strictEqual(await p.eval('BANK.audioUrl("l1-zz01")'), MEDIA_BASE + 'zz/a1.mp3');
  /* 走完單字、聽力兩段 */
  await drive(p, { pace: 60, until: (s) => s === 'overview' });
  while ((await segSt(p, 'listening')) !== 'done') await runSeg(p);
  const imgs = await p.eval('window.__imgs');
  assert.ok(imgs.some((s) => s === MEDIA_BASE + 'zz/p1.jpg') && !imgs.some((s) => /img\/listening\/l1-zz|null/.test(s || '')), J(imgs));
  const rec = await p.eval('store.get("listen_p2", {})');
  assert.ok(rec['l2-zz01'] && Number.isInteger(rec['l2-zz01'].c) && typeof rec['l2-zz01'].ok === 'boolean' && rec['l2-zz01'].t > 0, J(rec['l2-zz01']));
  assert.ok((await p.eval('store.get("hist", [])')).some((h) => h.m === 'l2' && h.id === 'l2-zz01'), '學習記錄有課程題');
  /* 重新整理:讀這台的快取 */
  await p.reload();
  await overview(p);
  await p.click('.lsn-go');
  await p.wait("!document.querySelector('.lsn-steps')", '重新整理後進閱讀');
  await sleep(800);
  assert.strictEqual(c.bank.callsOf(u.id).length, 2, '重新整理後不再取題');
  /* 關分頁再開(同一個設定檔) */
  const p2 = await open5(u, { ctx: p.ctx });
  await p.close();
  await overview(p2);
  await p2.click('.lsn-go');
  await p2.wait("!document.querySelector('.lsn-steps')", '再開後進閱讀');
  await sleep(800);
  assert.strictEqual(c.bank.callsOf(u.id).length, 2, '關分頁再開不再取題');
  await p2.go('lesson.html?no=5');
  await overview(p2);
  /* 換裝置:另一個設定檔,只取閱讀段的題 */
  const d = await open5(u);
  await overview(d);
  await d.click('.lsn-go');
  await waitCalls(c, u, 3, '換裝置');
  const third = c.bank.callsOf(u.id)[2];
  assert.deepStrictEqual(third.ids.slice().sort(), read[13].concat(read[14]).filter((id) => id !== 'p5-zz05').sort(), '換裝置只取還沒交卷的段');
  await drive(d, { pace: 60, until: (s) => s === 'overview' || s === 'result' });
  assert.strictEqual(await runAll(d), 'result');
  const st = await les(d, 5);
  assert.ok(st.doneAt && st.seg.reading.st === 'done', '整堂上完');
  assert.ok(!st.a.some((x) => x[1] === 'p5-zz05'), '下架的題不出');
  assert.ok(st.a.some((x) => x[1] === 'p5-zz01'), '課程題有作答');
  const r5 = await d.eval('store.get("drill_p5", {})');
  assert.ok(r5['p5-zz01'] && Number.isInteger(r5['p5-zz01'].c), J(r5['p5-zz01']));
  noErrors(d, '換裝置');
  noErrors(p2, '關分頁再開');
  return '取題 ' + c.bank.callsOf(u.id).map((x) => x.q + ' 小題').join('、');
};

T['課堂進行中斷線:備好的段照樣做完,回顧、弱點補練只用題庫題,整堂斷線也上得完;沒設媒體位置時照片準備中'] = async () => {
  const { c, u } = await learner(52, { allDone: true, blankMedia: true });
  const p = await open5(u);
  await overview(p);
  assert.strictEqual(await p.text('.lsn-go'), '開始');
  await p.click('.lsn-go');
  await waitCalls(c, u, 1, '開始');
  await p.wait("!document.querySelector('.lsn-steps')", '進第一段');
  const fixed = dbIdsIn(await les(p, 5));
  assert.ok(fixed.length > 0, '同一狀態題庫題都做過時選到課程題');
  const calls = c.bank.callsOf(u.id).length;
  await p.eval('window.__cloudOff = true');
  await drive(p, { pace: 60, until: (s) => s === 'overview' || s === 'result' });
  assert.strictEqual(await p.screen() === 'result' ? 'result' : await runAll(p), 'result');
  const st = await les(p, 5);
  assert.ok(st.doneAt, '整堂上完');
  const personal = [].concat(...Object.keys(st.pk).filter((k) => Number(k) >= 80).map((k) => st.pk[k].ids || []));
  assert.ok(!personal.some((id) => /-zz\d\d$/.test(id)), '個人段只有題庫題:' + J(personal));
  assert.ok(fixed.every((id) => st.a.some((x) => x[1] === id)), '備好的課程題斷線照樣作答');
  assert.strictEqual(c.bank.callsOf(u.id).length, calls, '斷線後沒有再取題');
  const imgs = await p.eval('window.__imgs');
  assert.ok(!imgs.some((s) => /zz|null/.test(s || '')), '沒設媒體位置:' + J(imgs));
  if (fixed.some((id) => /^l1-/.test(id))) assert.ok(imgs.indexOf('missing') > -1, '課程題照片準備中');
  assert.strictEqual(await p.eval('BANK.audioUrl("l1-zz01")'), null);
  noErrors(p, '斷線');
  return '課程題 ' + fixed.length + ' 題,個人段 ' + personal.length + ' 題';
};

/* 開頁前把 navigator.onLine 換成 window.__fakeOffline 控制(true 時頁面以為沒網路) */
const FAKE_ONLINE = "Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => !window.__fakeOffline });";
const RETRY_LINES = {
  offline: ['連不上網路', '連線後再按一次'], reload: ['連不上網路', '重新整理後再按一次'], timeout: ['題目載入太久', '稍後再按一次'], login: ['登入已失效', '重新整理後再登入'],
};
/* 失敗畫面:通知列逐字、主按鈕沒變、只有一顆實色主按鈕、第一屏看不到頁尾 */
async function failScreen(p, mode, label) {
  await p.wait("document.querySelector('.lsn-note') && document.querySelector('.lsn-go') && !document.querySelector('.lsn-go').disabled", mode + ' 的通知列', 25000);
  assert.deepStrictEqual(await noteLines(p), RETRY_LINES[mode], mode);
  assert.strictEqual(await p.text('.lsn-go'), label, mode + ' 主按鈕');
  assert.strictEqual(await solid(p), 1, mode + ' 一顆實色主按鈕');
  await p.wait("(() => { const f = document.querySelector('footer'); return f ? f.getBoundingClientRect().top + scrollY >= innerHeight : true; })()", mode + ' 第一屏看不到頁尾', 3000);
}
T['按開始時取不到題:斷線、逾時、登入失效不寫進度、回總覽寫兩行(字句逐字),再按沿用同一份選題;上限、次數、暫停、函式不在、回應不對時改用題庫題照常開'] = async () => {
  const { c, u } = await learner(53, { allDone: true });
  const p = await open5(u, { mobile: true });
  await overview(p);
  const tries = [];
  for (const mode of ['login', 'offline', 'timeout']) {
    c.bank.mode = mode === 'login' ? 'login' : 'ok';
    if (mode === 'offline') await p.eval('window.__cloudOff = true');
    if (mode === 'timeout') SV.bankDelay = 16000;
    const n = c.bank.callsOf(u.id).length;
    await p.click('.lsn-go');
    if (mode === 'timeout') {
      await sleep(1000);
      const busy = await p.eval("(() => { const b = document.querySelector('.lsn-go'); return b ? [b.textContent.trim(), b.getAttribute('aria-busy'), b.disabled] : null; })()");
      assert.deepStrictEqual(busy, ['載入中…', 'true', true], '向雲端取題時按鈕寫載入中');
    }
    await failScreen(p, mode, '開始');
    assert.strictEqual(await p.eval("document.querySelector('.lsn-go').getAttribute('aria-busy')"), null, mode + ' 失敗後不再是載入中');
    assert.strictEqual(await les(p, 5), null, mode + ' 本機沒有這一堂的進度');
    assert.strictEqual(c.get(u.id, 'les_t1_05'), undefined, mode + ' 雲端沒有這一堂的進度');
    await shot(p, '課程題_開始_' + mode);
    if (c.bank.callsOf(u.id).length > n) tries.push(c.bank.callsOf(u.id)[n].ids.slice().sort().join(','));
    if (mode === 'offline') await p.eval('window.__cloudOff = false');
    if (mode === 'timeout') { SV.bankDelay = 0; await sleep(1500); }
  }
  assert.ok(tries.length === 2 && tries[0] === tries[1], '再按一次沿用同一份選題:' + J(tries));
  c.bank.mode = 'ok';
  await p.click('.lsn-go');
  await p.wait("!document.querySelector('.lsn-steps')", '恢復後開始');
  const st = await les(p, 5);
  const got = dbIdsIn(st).slice().sort();
  assert.ok(st && st.startedAt && got.length > 0, '恢復後照常開');
  assert.ok(got.every((id) => tries[0].split(',').indexOf(id) > -1), '恢復後沿用同一份選題:' + J(got));
  noErrors(p, '開始');
  /* 上限、次數、暫停、函式不在、回應不對:改用題庫題照常開 */
  const fell = [];
  let k = 60;
  for (const mode of ['day_limit', 'hour_limit', 'closed', 'absent', 'failed']) {
    const v = await learner(k++, { cloud: c, allDone: true });
    c.bank.mode = mode;
    const q = await open5(v.u);
    await overview(q);
    await q.click('.lsn-go');
    await q.wait("!document.querySelector('.lsn-steps')", mode + ' 照常開');
    const s2 = await les(q, 5);
    assert.ok(s2 && s2.startedAt && dbIdsIn(s2).length === 0, mode + ' 這一堂只有題庫題:' + J(dbIdsIn(s2)));
    assert.ok(c.bank.callsOf(v.u.id).length >= 1, mode + ' 有試著取題');
    if (mode === 'failed') q.errors = q.errors.filter((e) => e !== '取題失敗:bank:bad_ids(PT400)');   // 回應不對時照規定記下原始錯誤
    noErrors(q, mode);
    fell.push(mode);
    await q.close();
  }
  c.bank.mode = 'ok';
  return '回總覽:login、offline、timeout;照常開:' + fell.join('、');
};

T['按開始時碰到雲端沒有的題:只重選有那幾題的區塊,其他區塊已經取到的題原樣留著(不重新洗牌、不白取)'] = async () => {
  const lost = ids('5', 1, 30);
  const c = bankCloud({ bank: { items: FAKE.items.filter((it) => lost.indexOf(it.id) < 0) } });   // 索引有、雲端沒有(例如匯入順序錯了)
  const { u } = await learner(54, { cloud: c, allDone: true });
  const p = await open5(u);
  await overview(p);
  await p.click('.lsn-go');
  await p.wait("!document.querySelector('.lsn-steps')", '開始');
  const first = c.bank.callsOf(u.id)[0].ids;
  const st = await les(p, 5);
  const kept = first.filter((id) => /^l[12]-/.test(id));
  const now = dbIdsIn(st);
  assert.ok(first.some((id) => lost.indexOf(id) > -1), '第一次有選到雲端沒有的題:' + J(first));
  assert.ok(kept.length > 0 && kept.every((id) => now.indexOf(id) > -1), '聽力區塊取到的題原樣留著:' + J({ kept, now }));
  assert.ok(!now.some((id) => lost.indexOf(id) > -1), '雲端沒有的題不在進度裡');
  assert.strictEqual(new Set(now).size, now.length, '重選的區塊不跟留著的區塊重複:' + J(now));
  noErrors(p, '重選');
  return '第一次 ' + first.length + ' 題,留下聽力 ' + kept.length + ' 題,共取 ' + c.bank.callsOf(u.id).length + ' 次';
};

/* 已經開始的堂(選好的課程題這一台沒有) */
const LIMIT_LINES = {
  day_limit: ['今天的課程題已到上限', '明天再接著上'], hour_limit: ['這一小時的課程題已到上限', '一小時後再按一次'],
  closed: ['課程題暫時取不到', '稍後再按一次'], failed: ['題目載入失敗', '稍後再按一次'],
};
T['按繼續時取不到題:斷線、要重新整理、逾時、登入失效回總覽寫兩行、進度不變,恢復後接著上;上限、暫停、回應不對也不略過,到要用課程題的段回總覽寫兩行'] = async () => {
  const { c, u } = await learner(57, {});
  const swap = { 4: ids('2', 1, 3), 13: ids('5', 1, 5) };
  await seedStarted(c, u, TT, 5, swap);
  const p = await open5(u, { mobile: true });
  await overview(p);
  const before = J(await les(p, 5));
  for (const mode of ['offline', 'timeout', 'login']) {
    c.bank.mode = mode === 'login' ? 'login' : 'ok';
    if (mode === 'offline') await p.eval('window.__cloudOff = true');
    if (mode === 'timeout') SV.bankDelay = 16000;
    await p.click('.lsn-go');
    await failScreen(p, mode, '繼續');
    assert.strictEqual(J(await les(p, 5)), before, mode + ' 進度不變');
    await shot(p, '課程題_繼續_' + mode);
    if (mode === 'offline') await p.eval('window.__cloudOff = false');
    if (mode === 'timeout') { SV.bankDelay = 0; await sleep(1500); }
  }
  c.bank.mode = 'ok';
  await p.click('.lsn-go');
  await p.wait("!document.querySelector('.lsn-steps')", '恢復後接著上');
  noErrors(p, '繼續');
  /* 開頁時沒網路(沒載雲端元件)、之後有網路:要重新整理 */
  const w = await learner(59, { cloud: c });
  await seedStarted(c, w.u, TT, 5, swap);
  const r = await tab(w.u, { mobile: true, url: 'lesson.html?no=5', init: OBSERVE + FAKE_ONLINE + 'window.__fakeOffline = sessionStorage.getItem("__off") === "1";' });
  await overview(r);
  await r.eval('localStorage.setItem("sb-fakeproj-auth-token", ' + J(J({ user: { id: w.u.id, email: w.u.email } })) + '); sessionStorage.setItem("__off", "1"); true');
  await r.reload();
  await overview(r);
  assert.strictEqual(await r.eval('!!(window.CLOUD && CLOUD.user && !CLOUD.client)'), true, '開頁時沒網路:有帳號、沒有雲端元件');
  await r.eval('window.__fakeOffline = false; sessionStorage.removeItem("__off"); true');
  const n0 = c.bank.callsOf(w.u.id).length;
  await r.click('.lsn-go');
  await failScreen(r, 'reload', '繼續');
  assert.strictEqual(c.bank.callsOf(w.u.id).length, n0, '沒有雲端元件時不送');
  await shot(r, '課程題_繼續_reload');
  await r.reload();
  await overview(r);
  await r.click('.lsn-go');
  await r.wait("!document.querySelector('.lsn-steps')", '重新整理後接著上');
  assert.ok(c.bank.callsOf(w.u.id).length > n0, '重新整理後取到');
  /* 每天上限、每小時上限、暫停、回應不對:沒備好的課程題不略過、不記成交卷。前面沒有課程題的段照常上,
     到要用課程題的段回總覽寫兩行(每天上限旁邊一顆 ⓘ),段維持作答中;恢復後接著上完,課程題都有作答 */
  const v = await learner(58, { cloud: c });
  await seedStarted(c, v.u, TT, 5, swap);
  c.bank.mode = 'day_limit';
  const q = await open5(v.u, { mobile: true });
  await overview(q);
  assert.deepStrictEqual(await runAll(q), LIMIT_LINES.day_limit, '每天上限:回總覽寫兩行');
  const s1 = await les(q, 5);
  assert.ok(!s1.doneAt && s1.seg.listening.st !== 'done' && s1.seg.listening.st !== 'skip' && !s1.a.some((x) => /-zz\d\d$/.test(x[1])), '要用課程題的段沒有記成交卷:' + J(s1.seg));
  assert.strictEqual(await solid(q), 1, '一顆實色主按鈕');
  await q.eval("document.querySelector('.lsn-note .lsn-info').click(); true");
  await q.wait("document.querySelector('.ui-sheet .ui-sheet-h') && document.querySelector('.ui-sheet .ui-sheet-h').textContent === '課程題上限' && document.querySelectorAll('.ui-sheet .lsn-info-line').length === 3", 'ⓘ 的說明');
  await shot(q, '課程題_繼續_day_limit');
  await q.eval("document.querySelector('.ui-sheet .ui-sheet-close').click(); true");
  const seen = [];
  for (const mode of ['hour_limit', 'closed', 'failed']) {
    c.bank.mode = mode;
    const was = J((await les(q, 5)).seg);
    await q.click('.lsn-go');
    await q.wait("document.querySelector('.lsn-note') && document.querySelector('.lsn-go') && !document.querySelector('.lsn-go').disabled", mode + ' 的通知列', 25000);
    assert.deepStrictEqual(await noteLines(q), LIMIT_LINES[mode], mode);
    assert.strictEqual(J((await les(q, 5)).seg), was, mode + ' 段的狀態不變');
    assert.ok(!(await les(q, 5)).doneAt, mode + ' 沒有上完');
    await shot(q, '課程題_繼續_' + mode);
    seen.push(mode);
  }
  q.errors = q.errors.filter((e) => e !== '取題失敗:bank:bad_ids(PT400)');
  c.bank.mode = 'ok';
  assert.strictEqual(await runAll(q), 'result', '恢復後接著上完');
  const st = await les(q, 5);
  const want = [].concat(...Object.values(swap));
  assert.ok(st.doneAt && want.every((id) => st.a.some((x) => x[1] === id)), '課程題都有作答');
  noErrors(q, '上限');
  return '回總覽四種;上限、暫停、回應不對回總覽:day_limit、' + seen.join('、');
};

T['登出再登入、換帳號:登出後這台沒有課程題快取;同一台換另一個帳號要重新取、讀不到上一位的;原帳號再登入重新取'] = async () => {
  const c = bankCloud();
  const a = await learner(55, { cloud: c }), b = await learner(56, { cloud: c });
  const swap = { 4: ids('2', 1, 3), 13: ids('5', 1, 5) };
  await seedStarted(c, a.u, TT, 5, swap);
  await seedStarted(c, b.u, TT, 5, swap);
  const p = await open5(a.u);
  await overview(p);
  await p.click('.lsn-go');
  await waitCalls(c, a.u, 1, '甲');
  await p.wait("!document.querySelector('.lsn-steps')", '甲進第一段');
  await sleep(500);
  assert.ok((await dbNames(p)).indexOf('rushup-bank') > -1, '取到的題存在這台');
  /* 同一台改登入乙(沒有登出):讀不到甲的快取 */
  const q = await signInAs(p.ctx, b.u, 'lesson.html?no=5');
  await p.close();
  await overview(q);
  await q.click('.lsn-go');
  await waitCalls(c, b.u, 1, '乙');
  assert.strictEqual(c.bank.callsOf(b.u.id)[0].ids.length, 8, '乙重新取');
  await q.wait("!document.querySelector('.lsn-steps')", '乙進第一段');
  /* 乙登出:這台的課程題快取刪掉 */
  await logoutHere(q);
  assert.strictEqual(await q.eval('window.CLOUD && CLOUD.user ? CLOUD.user.id : null'), null, '已登出');
  assert.ok((await dbNames(q)).indexOf('rushup-bank') < 0, '登出後沒有課程題快取:' + J(await dbNames(q)));
  /* 甲再登入:重新取 */
  const n = c.bank.callsOf(a.u.id).length;
  const r = await signInAs(q.ctx, a.u, 'lesson.html?no=5');
  await q.close();
  await overview(r);
  await r.click('.lsn-go');
  await waitCalls(c, a.u, n + 1, '甲再登入');
  await r.wait("!document.querySelector('.lsn-steps')", '甲再登入進段');
  noErrors(r, '甲再登入');
  return '甲取 ' + c.bank.callsOf(a.u.id).length + ' 次、乙取 ' + c.bank.callsOf(b.u.id).length + ' 次';
};

/* ---------- 執行 ---------- */
async function main() {
  let pass = 0, fail = 0;
  const names = Object.keys(T).filter((n) => !ONLY || ONLY.split('|').some((o) => n.indexOf(o) > -1));
  try {
    await X.start();
    for (const n of names) {
      try { const note = await T[n](); pass++; console.info('PASS ' + n + (note ? '  →  ' + note : '')); }
      catch (e) {
        fail++;
        const at = e && e.stack ? (e.stack.split('\n').filter((l) => /test_lesson_bank_e2e|lesson_e2e_kit/.test(l)).slice(0, 3).join(' ') || '').trim() : '';
        console.info('FAIL ' + n + '  →  ' + String(e && e.message ? e.message : e).replace(/\s+/g, ' ').slice(0, 1500) + (at ? '  ' + at : ''));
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
