/* 換課表(開新一期)的無頭 Chrome 測試:測試伺服器把 js/packs-config.js 的 PACKS_ADVANCED 換成 true、進階包換成開放到第 8 堂的複本、
   課程題索引與設定換成假的(repo 的檔不動;題文一律是假的)。
   情境:聽讀進階、借門檻上完第 1–4 堂的學生 → 課程總覽有入口 → 確認框(先取消、再確定)→ 新一期第 1 堂;首頁卡、舊書籤第 5 堂、教師後台;
   上一期的進度在假雲端原樣留著;主控台沒有錯誤。開關關著時同一個學生沒有入口。
   用法:node tools/test_lesson_term_e2e.js --port <埠,用兩個:伺服器、Chrome 除錯> --tmp <Chrome 使用者資料的資料夾> [--shots <截圖資料夾>]
   沒給 --port 或 --tmp 就略過(不用預設的埠)。 */
'use strict';
const path = require('path');
const assert = require('assert');
const K = require('./lesson_kit.js');
const X = require('./lesson_e2e_kit.js');
const F = require('./fixtures/bank_db/fake_env.js');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
if (!opt('--port') || !opt('--tmp')) { console.log('SKIP 要給 --port 與 --tmp'); process.exit(0); }
const PORT = Number(opt('--port')), DEBUG = PORT + 1;
X.configure({ port: PORT, debug: DEBUG, tmp: path.resolve(opt('--tmp')), shots: opt('--shots') ? path.resolve(opt('--shots')) : null });
const { J, DAY_MS, SV, PILOT, user, nowMs, tab, shot, noErrors, freshCloud, pilotUser } = X;
const AA = K.AA, TT = K.TT;

/* 假的課程題:照公開題庫的分類造(題號 l1-zz、l2-zz、p5-zz 開頭) */
const META = (() => {
  const box = { window: {} };
  require('vm').runInNewContext(require('fs').readFileSync(path.join(X.REPO, 'data/bank-meta.js'), 'utf8'), box);
  const pre = { '1': 'l1', '2': 'l2', '5': 'p5' }, rows = [];
  ['1', '2', '5'].forEach((p) => box.window.BANK_META.items.filter((r) => r.part === p).forEach((r, i) => rows.push(Object.assign({}, r, { id: pre[p] + '-zz' + String(i + 1).padStart(3, '0') }))));
  return rows;
})();
function cloudOn(o) {
  SV.bankMeta = 'window.BANK_META_DB = ' + J({ v: 1, items: META }) + ';';
  SV.bankConfig = "window.BANK_CONFIG = Object.freeze({ mediaBase: 'http://127.0.0.1:" + PORT + "/media/', pickDb: true });";
  SV.packsAdvanced = !(o && o.off);
  SV.packAdvanced = K.PACKS_LIVE.advanced;
  return freshCloud(Object.assign({ bank: { items: META.map((r) => F.fakeItem(r.id, r.size)) } }, o && o.teachers ? { teachers: o.teachers } : {}));
}
/* 借門檻上完第 1–4 堂(兩天前;進度只放級別與交卷,不選題)、plan 是門檻 */
function seed(c, u) {
  const t = Math.floor(nowMs() / 1000) - 2 * 86400, at = new Date((t + 700) * 1000).toISOString();
  for (let no = 1; no <= 4; no++) c.put(u.id, 'les_t1_0' + no, { v: 1, startedAt: t, doneAt: t + 600, levels: TT, seg: {}, pk: {}, a: [] }, at);
  c.put(u.id, 'plan', { v: 1, source: 'self', classId: PILOT, packs: { listening: 'pack-threshold-v1', reading: 'pack-threshold-v1' }, packVersions: {}, startDate: '2026-11-01',
    lessonsPerWeek: null, mainDay: 1, extDay: null, term: 1, postponedWeeks: 0, previous: null, weeklyAskedAt: new Date(nowMs() - 2 * DAY_MS).toISOString(), updatedAt: nowMs() - 2 * DAY_MS }, at);
}
const learner = (c, n, name) => { const u = user(n, name); pilotUser(c, u, AA); seed(c, u); return u; };
const oldKeys = (c, u) => J([1, 2, 3, 4].map((no) => c.get(u.id, 'les_t1_0' + no)));
const listState = (p) => p.eval("[(document.querySelector('.lsn-tags') || {}).textContent, (document.querySelector('.lsn-home-go') || {}).textContent, [...document.querySelectorAll('.lsn-row-st')].slice(0, 2).map((x) => x.textContent), !!document.querySelector('.lsn-switch')]");

const T = {};
T['開著:課程總覽有入口 → 確認框取消不動 → 確定後新一期第 1 堂;首頁卡、舊書籤第 5 堂、教師後台;上一期的進度在雲端原樣'] = async () => {
  const t = user(301, '老師');
  const c = cloudOn({ teachers: [t.id] });
  const u = learner(c, 302, '借門檻甲');
  const before = oldKeys(c, u);
  const p = await tab(u, { url: 'lessons.html', mobile: true });
  await p.wait("document.querySelector('.lsn-switch')", '換課表的入口', 20000);
  assert.strictEqual(await p.text('.lsn-switch'), '可以改上進階課表　換課表');
  await shot(p, '01_課程列表_入口');
  await p.click('.lsn-switch button');
  await p.wait("document.querySelector('.ui-dialog')", '確認框');
  assert.deepStrictEqual(await p.eval("[document.querySelector('.ui-dialog-h').textContent, document.querySelector('.ui-dialog-body').textContent, document.querySelector('.ui-dialog-ok').textContent, document.querySelector('.ui-dialog-cancel').textContent, document.activeElement === document.querySelector('.ui-dialog-cancel')]"),
    ['換成進階課表？', '新課表從第 1 堂開始，原本的課表不能再接著上', '換課表', '取消', true]);
  /* 手機寬度:內文兩個小句各佔一行,沒有只掉一個字的行 */
  assert.deepStrictEqual(await p.eval("[...document.querySelectorAll('.ui-dialog-body .lsn-cl')].map((x) => [x.textContent, Math.round(x.offsetHeight / parseFloat(getComputedStyle(x).lineHeight))])"),
    [['新課表從第 1 堂開始，', 1], ['原本的課表不能再接著上', 1]]);
  await shot(p, '02_確認框');
  await p.click('.ui-dialog-cancel');
  await p.wait("!document.querySelector('.ui-dialog')", '確認框關了');
  assert.strictEqual(await p.eval("store.get('plan', null).term"), 1, '取消不動');
  await p.click('.lsn-switch button');
  await p.wait("document.querySelector('.ui-dialog-ok')", '確認框');
  await p.click('.ui-dialog-ok');
  await p.wait("store.get('plan', null).term === 2 && !document.querySelector('.lsn-switch') && /第 1 堂/.test((document.querySelector('.lsn-home-go') || {}).textContent || '')", '換完重畫', 20000);
  assert.deepStrictEqual(await listState(p), ['0 / 24 堂', '開始第 1 堂', ['未開始', '未開放'], false]);
  await shot(p, '03_換完_課程列表');
  await p.go('index.html', 1500);
  await p.wait("/開始第 1 堂/.test((document.querySelector('.lsn-home') || {}).innerText || '')", '首頁卡第 1 堂', 20000);
  await shot(p, '04_換完_首頁課程卡');
  await p.go('lesson.html?no=5', 1500);
  await p.wait("document.querySelector('.ui-empty-text')", '舊書籤第 5 堂', 20000);
  assert.strictEqual(await p.text('.ui-empty-text'), '先完成第 1 堂');
  for (let i = 0; i < 40 && !(c.get(u.id, 'plan') && c.get(u.id, 'plan').term === 2); i++) await X.sleep(250);
  assert.strictEqual((c.get(u.id, 'plan') || {}).term, 2, '雲端的 plan 是第 2 期');
  assert.strictEqual(oldKeys(c, u), before, '上一期的進度在雲端原樣');
  noErrors(p, '借門檻甲');
  await p.close();
  const q = await tab(t, { url: 'admin.html' });
  await q.wait("document.querySelector('.cat-table')", '學生表', 20000);
  const vals = await q.eval("[...document.querySelectorAll('.cat-table tr')].slice(1).filter((tr) => !tr.querySelector('td[colspan]')).map((tr) => tr.children[4].textContent)");
  assert.deepStrictEqual(vals, ['第 1 堂　進階']);
  noErrors(q, '老師');
  await q.close();
};

T['開著、上一期今天已經開了 2 堂:換完卡片是第 1 堂明天開放;上課頁第 1 堂寫換課表滿 7 天後每天可以上 2 堂'] = async () => {
  const c = cloudOn();
  const u = learner(c, 304, '借門檻丙');
  const t = Math.floor(nowMs() / 1000), at = new Date(nowMs()).toISOString();
  [3, 4].forEach((no, i) => c.put(u.id, 'les_t1_0' + no, { v: 1, startedAt: t - 120 + i * 60, doneAt: t - 90 + i * 60, levels: TT, seg: {}, pk: {}, a: [] }, at));
  const p = await tab(u, { url: 'lessons.html', mobile: true });
  await p.wait("document.querySelector('.lsn-switch')", '換課表的入口', 20000);
  await p.click('.lsn-switch button');
  await p.wait("document.querySelector('.ui-dialog-ok')", '確認框');
  await p.click('.ui-dialog-ok');
  await p.wait("store.get('plan', null).term === 2 && !document.querySelector('.lsn-switch') && document.querySelectorAll('.lsn-row').length === 24", '換完重畫', 20000);
  const card = await p.eval("(document.querySelector('.lsn-home') || {}).innerText || ''");
  assert.ok(/第 1 堂/.test(card) && /明天開放/.test(card), card);
  assert.strictEqual(await p.eval("JSON.stringify(store.get('plan', null).previous.startedAt)"), JSON.stringify([[1, 3, t - 120], [1, 4, t - 60]]));
  await shot(p, '03b_換完當天已滿_課程列表');
  await p.go('lesson.html?no=1', 1500);
  await p.wait("document.querySelector('.ui-empty-text')", '第 1 堂', 20000);
  assert.ok(/換課表滿 7 天後，每天可以上 2 堂/.test(await p.eval('document.body.innerText')), '上課頁的說明');
  noErrors(p, '借門檻丙');
  await p.close();
};

T['關著:同一個學生的課程總覽沒有入口'] = async () => {
  const c = cloudOn({ off: true });
  const u = learner(c, 303, '借門檻乙');
  const p = await tab(u, { url: 'lessons.html' });
  await p.wait("document.querySelectorAll('.lsn-row').length === 24", '課程總覽', 20000);
  await X.sleep(1500);
  assert.deepStrictEqual(await listState(p), ['4 / 24 堂', '開始第 5 堂', ['完成', '完成'], false]);
  noErrors(p, '借門檻乙');
  await p.close();
};

async function main() {
  let pass = 0, n = 0;
  try {
    await X.start();
    for (const name of Object.keys(T)) {
      n++;
      try { await T[name](); pass++; console.info('PASS ' + name); } catch (e) {
        console.info('FAIL ' + name + '  →  ' + String(e && e.stack ? e.stack : e).replace(/\s+/g, ' ').slice(0, 1200));
        await X.closeAll();
      }
    }
  } finally {
    SV.packsAdvanced = null; SV.packAdvanced = null; SV.bankMeta = null; SV.bankConfig = null;
    await X.stop();
  }
  console.info(pass + ' / ' + n + ' 通過');
  process.exit(pass === n ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
