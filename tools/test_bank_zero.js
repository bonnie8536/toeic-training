/* 沒有課程題時(測試伺服器把 data/bank-meta-db.js 換成空索引,跟 node tools/bank_meta_db.js --empty 產生的一樣;js/bank-config.js 用 repo 的檔)全站跟以前一樣:無頭 Chrome,假雲端登入一個試行生,
   逐頁打開版面比對的那 36 頁(加錯題本清單、錯題本複習、第 5 堂),每一頁都沒有 bank_get、bank_rev 請求、
   indexedDB.databases() 沒有 rushup-bank、主控台沒有錯誤。
   用法:node tools/test_bank_zero.js [--port <埠>] [--debug-port <Chrome 的埠>] [--tmp <Chrome 使用者資料的資料夾>] */
'use strict';
const os = require('os');
const path = require('path');
const assert = require('assert');
const K = require('./lesson_kit.js');
const X = require('./lesson_e2e_kit.js');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
const PORT = Number(opt('--port')) || 8995, DEBUG = Number(opt('--debug-port')) || PORT + 1;
X.configure({ port: PORT, debug: DEBUG, tmp: path.resolve(opt('--tmp') || os.tmpdir()) });
const { J, SV, user, nowMs, DAY_MS, tab, freshCloud, seedUser, seedDone, pilotUser } = X;

const PAGES = ['index.html', 'daily.html', 'learn.html', 'warmup.html', 'drill.html', 'me.html', 'grammar.html', 'phonics.html', 'practice.html',
  'reading.html', 'dialogue.html', 'grammar.html?ref=tenses', 'listening.html', 'vocab.html', 'grammar.html?ref=verbs', 'writing.html', 'review.html',
  'history.html', 'analysis.html', 'diagnostic.html', 'placement.html', 'mock.html', 'signup.html', 'terms.html', 'privacy.html', 'refund.html',
  'corrections.html', 'pricing.html', 'pay-result.html', 'reset.html', 'offline.html', 'move-out.html', 'move-in.html', 'lessons.html', 'lesson.html',
  'start.html', 'practice.html?mode=wrong&part=5', 'practice.html?mode=review&part=5', 'lesson.html?no=5'];

async function main() {
  let ok = true;
  try {
    await X.start();
    SV.bankMeta = 'window.BANK_META_DB = {"v": 1, "items": [\n]};\n';   // 空索引(repo 的索引已經有課程題)
    SV.bankConfig = null;   // 用 repo 的檔
    const c = freshCloud({ bank: { items: [] } });
    const u = user(91, '零題');
    pilotUser(c, u, K.TT);
    await seedDone(c, u, K.TT, 4);
    const t = nowMs() - DAY_MS;
    seedUser(c, u, { drill_p5: { 'p5-b1-01': { c: 0, ok: false, t } }, hist: [{ m: 'p5', id: 'p5-b1-01', c: 0, ok: false, t }] });
    const p = await tab(u, { url: 'index.html' });
    const bad = [];
    for (const url of PAGES) {
      const before = c.log.filter((x) => x.op === 'rpc' && /^bank_/.test(x.keys[0])).length;
      p.errors.length = 0;
      await p.go(url, 1200);
      const dbs = await p.eval('indexedDB.databases ? indexedDB.databases().then((l) => l.map((d) => d.name)) : []');
      const calls = c.log.filter((x) => x.op === 'rpc' && /^bank_/.test(x.keys[0])).length - before;
      const empty = await p.eval('!!(window.BANK_META_DB === undefined || (BANK_META_DB.items && BANK_META_DB.items.length === 0))');
      if (calls || dbs.indexOf('rushup-bank') > -1 || p.errors.length || !empty) bad.push(url + ' ' + J({ calls, dbs, errors: p.errors.slice(0, 3), empty }));
    }
    assert.deepStrictEqual(bad, []);
    console.info('PASS 沒有課程題時 ' + PAGES.length + ' 頁都沒有取題請求、沒有建課程題快取、主控台沒有錯誤');
  } catch (e) {
    ok = false;
    console.info('FAIL 沒有課程題時全站跟以前一樣  →  ' + String(e && e.message ? e.message : e).replace(/\s+/g, ' ').slice(0, 1500));
  } finally {
    await X.stop();
  }
  console.info((ok ? 1 : 0) + ' / 1 通過');
  process.exit(ok ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
