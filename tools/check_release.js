/* 上線前檢查:這次改到網頁會用到的檔案(html、js、css、json、data),sw.js 的 V 就要換新。
   service worker 的快取以檔名為準,共用的 JS、CSS 只留最後抓到的那一版;V 不換,離線或慢網路時
   可能拿新版共用檔配舊版頁面。V 一換,舊快取整批作廢。
   另外檢查網域開關(tools/domain.json)跟 CNAME、canonical、sitemap 等一致(tools/apply_domain.js --check),
   以及 sitemap.xml 跟頁面、單元資料、各頁改動日期一致(tools/build_sitemap.js --check)。
   用法(跟 origin/main 比,先 git pull 或 git fetch):
     node tools/check_release.js        只檢查,需要換 V 就 exit 1
     node tools/check_release.js --fix  需要的話自動把 V 換成新的版本號 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const SW = path.join(REPO, 'sw.js');
const FIX = process.argv.includes('--fix');
const git = (cmd) => execSync('git ' + cmd, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const vOf = (src) => { const m = /const V = '([^']+)';/.exec(src || ''); return m ? m[1] : null; };

/* 金鑰外洩檢查(repo 公開):追蹤的檔案裡不得出現像金鑰的字串(32 個以上連續十六進位、Azure 金鑰格式),例外列在 tools/secret_scan_allow.json */
const secretHits = require('./secret_scan.js').scanRepo(REPO, require('./secret_scan.js').loadAllow());
if (secretHits.length) {
  secretHits.slice(0, 10).forEach((h) => console.log('像金鑰的字串:' + h.file + ':' + h.line + '(' + h.rule + ')'));
  console.log('追蹤的檔案裡有 ' + secretHits.length + ' 處像金鑰。真的是金鑰就拿掉並重新產生;是公開的假值就寫進 tools/secret_scan_allow.json(要寫理由)。');
  process.exit(1);
}

/* 字樣清單(tools/private_patterns.js)在 repo 外:沒設環境變數時,付款相關的測試只會略過字樣比對。發佈前提醒一次,不擋 */
const privateList = require('./private_patterns.js').loadPrivatePatterns();
if (privateList.skipped) console.log('注意:' + privateList.skipped + ',這次的測試沒有比對字樣清單。發佈前請設好再跑一次全套測試。');

/* 課程題(題目只放在雲端):公開索引 data/bank-meta-db.js 只能有題號與分類(tools/bank_meta_db.js);
   新題的題文不得出現在 repo(tools/new_item_guard.js,指紋檔在 repo 外,RUSHUP_NEW_ITEMS_FILE 指定)。索引裡有題號而沒設指紋檔就不能上線 */
const dbIndex = require('./bank_meta_db.js').readFile(path.join(REPO, 'data', 'bank-meta-db.js'));
if (dbIndex.errors.length) {
  dbIndex.errors.slice(0, 10).forEach((e) => console.log('課程題索引有問題:' + e));
  console.log('課程題索引只能有題號與分類。執行 node tools/bank_meta_db.js --check 看詳情。');
  process.exit(1);
}
let guard;
try { guard = require('./new_item_guard.js').releaseCheck(REPO); } catch (e) { console.log('沒辦法比對新題的題文:' + String(e.message).split('\n')[0]); process.exit(1); }
guard.lines.forEach((l) => console.log(l));
if (guard.fail) process.exit(1);

/* 網域開關(tools/domain.json):檔案跟它不一致就不能上線 */
const dom = require('./apply_domain.js').run(REPO, true);
if (dom.changed.length) {
  console.log('網域設定是 ' + dom.cfg.live + ',這些檔案還沒跟上:' + dom.changed.join('、') + '。執行 node tools/apply_domain.js');
  process.exit(1);
}

/* sitemap(SEO 稽核 2026-10-31):要收錄的頁、每個單元、各頁實際改動日期,都要跟 tools/build_sitemap.js 產生的一樣 */
if (fs.readFileSync(path.join(REPO, 'sitemap.xml'), 'utf8').replace(/\r\n/g, '\n') !== require('./build_sitemap.js').build(REPO)) {
  console.log('sitemap.xml 跟頁面、單元資料或改動日期對不上。執行 node tools/build_sitemap.js');
  process.exit(1);
}

/* 題目更正紀錄(data/corrections.json)要跟 tools/corrections/source.json 與 data/retired.json 產生的一樣 */
const corrBuild = require('./build_corrections.js');
const corr = corrBuild.build(REPO);
if (corr.errors.length || fs.readFileSync(path.join(REPO, 'data/corrections.json'), 'utf8').replace(/\r\n/g, '\n') !== corrBuild.render(corr.data)) {
  console.log('data/corrections.json 跟來源對不上。執行 node tools/build_corrections.js' + (corr.errors.length ? '(' + corr.errors[0] + ')' : ''));
  process.exit(1);
}

let baseSw = null;
try { baseSw = git('show origin/main:sw.js'); } catch (e) { /* 線上還沒有 service worker */ }
const changed = new Set([
  ...git('diff --name-only origin/main').split('\n'),
  ...git('ls-files --others --exclude-standard').split('\n'),
].map((s) => s.trim()).filter(Boolean));
const web = [...changed].filter((f) => /\.(html|js|css|json|webmanifest)$/i.test(f) && !/^tools\//.test(f) && f !== 'sw.js');

const oldV = vOf(baseSw);
const newV = vOf(fs.readFileSync(SW, 'utf8'));
if (!newV) { console.error('sw.js 裡找不到 const V'); process.exit(2); }

if (!oldV) { console.log('線上還沒有 sw.js,不用換 V(目前 ' + newV + ')'); process.exit(0); }
if (!web.length) { console.log('這次沒有改到網頁檔案,V 不用換(' + newV + ')'); process.exit(0); }
if (newV !== oldV) { console.log('改到 ' + web.length + ' 個網頁檔案,V 已換新:' + oldV + ' → ' + newV); process.exit(0); }

if (!FIX) {
  console.log('改到 ' + web.length + ' 個網頁檔案(' + web.slice(0, 5).join('、') + (web.length > 5 ? '…' : '') + '),但 sw.js 的 V 還是 ' + oldV + '。');
  console.log('執行 node tools/check_release.js --fix 換新。');
  process.exit(1);
}
const d = new Date();
const pad = (n) => String(n).padStart(2, '0');
const next = 'v' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
const src = fs.readFileSync(SW, 'utf8');
fs.writeFileSync(SW, src.replace("const V = '" + oldV + "';", "const V = '" + next + "';"));
console.log('V 已換新:' + oldV + ' → ' + next);
