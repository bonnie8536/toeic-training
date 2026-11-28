/* 條款頁的工具(只讀寫這個程式庫裡的檔)。
   新版條款與價格頁在開賣前不換掉現行的頁面:
   - 新版服務條款與退款政策放在當次條款的固定網址頁 <版本代號>.html(例如 terms-2026-12-10.html;noindex,購買視窗、
     付款完成畫面、「我的」頁連過去)。條文以這一頁為準。
   - 新版價格頁放在 pricing-<適用日>.html(noindex,沒有連結;站長測試付款也在這一頁)。
   - terms.html、refund.html、privacy.html、pricing.html 與全站頁尾,維持現行的版本,到開賣那天才用 --publish 一次換掉。
   用法:
     node tools/build_legal.js --counts
       印出服務條款第五條第一項第四款要寫的課程數量(讀 data/,只讀不寫)。
     node tools/build_legal.js --snapshot [--today YYYY-MM-DD]
       重做固定網址頁的頁面骨架(開機腳本、頂欄、頁尾、載入的 css 與 js 照 terms.html,頁尾換成新的非隸屬聲明),
       條文照固定網址頁現有的兩份不動;並登記到 js/legal-text.js 的 snapshots、js/app-shell.js 的頁名、
       tools/check_layout.js 的頁面清單(價格頁新版一起登記)。條文不同而版本日期已到就停下來。
     node tools/build_legal.js --date YYYY-MM-DD [--today YYYY-MM-DD]
       換適用日期:固定網址頁的兩個頁首與第四十八條、supabase/functions/_shared/products.ts 的 CONSENT_VERSION、
       js/legal-text.js 的 version,寫成新的固定網址頁與價格頁新版(還沒到期的舊價格頁新版刪掉;舊的固定網址頁留著)。
       要在原日期以前跑。
     node tools/build_legal.js --check-sales-start <開賣時間,ISO 格式>
       核對開賣時間的臺北日期跟條款版本的適用日期是同一天(不同就 exit 1)。
     node tools/build_legal.js --publish [--today YYYY-MM-DD]
       開賣那天(適用日或前一天)把新版換上:現行的服務條款與退款政策先存成它自己的固定網址頁,
       terms.html、refund.html 換成固定網址頁的條文,pricing.html 換成價格頁新版,全站頁尾換成新的非隸屬聲明。
       privacy.html 要先換成新版(待查證處填完、轉成網頁),否則停下來、什麼都不改。
   做完記得 node tools/check_release.js --fix,並用 tools/check_layout.js --pages <改到的頁> --save 存版面基準。 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const K = require('./legal_kit');

const REPO = path.join(__dirname, '..');
const DATA = ['grammar', 'phonics', 'articles', 'dialogues', 'phrases', 'listening', 'part5', 'part6', 'part7', 'writing'];
/* 全站頁尾與價格頁的非隸屬聲明 */
const DECL = '本服務為準備多益測驗之線上練習服務，與ETS及其在臺代理機構無隸屬、合作、贊助或授權關係。TOEIC及多益為其權利人之商標。';
const OLD_DECL = /，與 ETS 及忠欣公司無關；TOEIC(?:、多益| )為 ETS 之註冊商標。/g;
const PAID_CSS = '<link rel="stylesheet" href="css/paid.css">';

/* 題庫各類的數量 */
function counts(repo) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  DATA.forEach(f => vm.runInContext(fs.readFileSync(path.join(repo, 'data', f + '.js'), 'utf8'), ctx));
  const T = ctx.TOEIC, L = T.listening, W = T.writing;
  const len = a => (Array.isArray(a) ? a.length : 0);
  return {
    grammar: len(T.grammar), phonics: len(T.phonics), articles: len(T.articles), dialogues: len(ctx.TOEIC_DIALOGUES), phrases: len(T.phrases),
    p1: len(L.p1), p2: len(L.p2), p3: len(L.p3), p4: len(L.p4), p5: len(T.part5), p6: len(T.part6), p7: len(T.part7),
    wLessons: len(W.l1.lessons) + len(W.l2.lessons) + len(W.l3.lessons),
    wItems: len(W.l1.scramble) + len(W.l1.build) + len(W.l2.emails) + len(W.l3.essays),
  };
}
function countsText(c) {
  return '文法基礎' + c.grammar + '單元、自然發音' + c.phonics + '單元、閱讀訓練文章' + c.articles + '篇、對話練習' + c.dialogues + '段、單字訓練片語'
    + c.phrases + '則、聽力訓練Part 1題目' + c.p1 + '題、Part 2題目' + c.p2 + '題、Part 3題組' + c.p3 + '組、Part 4題組' + c.p4
    + '組、題庫刷題及模擬考Part 5題目' + c.p5 + '題、Part 6題組' + c.p6 + '組、Part 7題組' + c.p7 + '組、寫作練習單元' + c.wLessons
    + '單元及練習題目' + c.wItems + '題';
}

/* 'YYYY-MM-DD' → 'YYYY年M月D日';格式不對回空字串 */
function dayText(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? m[1] + '年' + Number(m[2]) + '月' + Number(m[3]) + '日' : '';
}
/* 頁首「2026年12月10日起適用」「2026 年 10 月 17 日起適用」→ '2026-12-10';看不懂回空字串 */
function noteDay(html) {
  const m = /<p class="result-note">(\d{4}) ?年 ?(\d{1,2}) ?月 ?(\d{1,2}) ?日起適用<\/p>/.exec(String(html || ''));
  return m ? m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') : '';
}
function taipeiToday() { return new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); }
function addDays(iso, n) { return new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
const pricingFile = version => 'pricing-' + String(version).slice(6) + '.html';

/* 退款政策放進固定網址頁時,跟服務條款撞名的 id 換掉(目錄標題);unrenameIds 換回來 */
function renameIds(inner) {
  return String(inner).replace('aria-labelledby="toc-h"', 'aria-labelledby="toc-r"').replace('<h2 id="toc-h">', '<h2 id="toc-r">');
}
function unrenameIds(inner) {
  return String(inner).replace('aria-labelledby="toc-r"', 'aria-labelledby="toc-h"').replace('<h2 id="toc-r">', '<h2 id="toc-h">');
}
/* 一頁裡每個 <article class="lesson-view legal"> 的內容 */
function articlesOf(html) {
  return (String(html || '').match(/<article class="lesson-view legal">[\s\S]*?<\/article>/g) || []).map(a => K.articleOf(a));
}

/* 頁尾的非隸屬聲明換成新的寫法(「衝衝英文由個人經營。本服務為…之商標。」) */
/* 留在後面的「本站內容未經 ETS 審核或認可。」改成跟新聲明一樣,ETS 前後不留空格 */
const TAIL_OLD = DECL + '本站內容未經 ETS 審核或認可。';
const TAIL_NEW = DECL + '本站內容未經ETS審核或認可。';
function newFooter(html) { return String(html).replace(OLD_DECL, '。' + DECL).split(TAIL_OLD).join(TAIL_NEW); }
/* 新版條款頁的骨架:載入 css/paid.css(目錄與列印樣式)、新的頁尾 */
function nextSkeleton(html) {
  const s = newFooter(html);
  if (s.includes(PAID_CSS)) return s;
  return s.replace(/(<link rel="stylesheet" href="css\/style\.css">)(\r?\n)/, (m, a, nl) => a + nl + PAID_CSS + nl);
}
/* 不公開的副本:加 noindex、拿掉 canonical 與 og:url,開機腳本的「不放分頁列」清單加上自己的檔名 */
function hideCopy(html, file) {
  return String(html)
    .replace(/(\[[^\]]*)\](\.indexOf\(p\) < 0\) d\.classList\.add\('has-tabbar'\))/, (m, a, b) => (a.includes("'" + file + "'") ? m : a + ", '" + file + "'" + ']' + b))
    .replace(/<meta name="viewport" content="width=device-width, initial-scale=1.0">(?!\r?\n<meta name="robots")/, m => m + '\n<meta name="robots" content="noindex">')
    .replace(/<link rel="canonical"[^\n]*\n/, '').replace(/<meta property="og:url"[^\n]*\n/, '');
}

/* 固定網址頁裡兩份條文互相引用(「服務條款」「退款政策」的連結):連到同一頁兩份的目錄(#toc-h 服務條款、#toc-r 退款政策),
   不連到之後會改版的 terms.html、refund.html。toc 是 false(舊版條文沒有目錄)就照舊。pageLinks 反過來,換上 terms.html、refund.html 時用 */
function localLinks(inner, toc = true) {
  if (!toc) return String(inner);
  return String(inner).replace(/href="terms\.html"/g, 'href="#toc-h"').replace(/href="refund\.html"/g, 'href="#toc-r"');
}
function pageLinks(inner) {
  return String(inner).replace(/href="#toc-h"/g, 'href="terms.html"').replace(/href="#toc-r"/g, 'href="refund.html"');
}

/* 固定網址頁:頁面骨架照 terms.html(nextSkeleton、hideCopy),換標題、說明,內文換成兩份條文(termsArt、refundArt 是 article 內容) */
function snapshotHtml(termsHtml, termsArt, refundArt, version) {
  const file = version + '.html';
  const title = '服務條款及退款政策（' + dayText(version.slice(6)) + '版）';
  if (!termsArt || !refundArt || !dayText(version.slice(6))) throw new Error('找不到條款內文,或版本代號不是 terms-YYYY-MM-DD');
  const lf = x => String(x).replace(/\r\n/g, '\n');
  const t = nextSkeleton(lf(termsHtml));
  const toc = lf(termsArt).includes('id="toc-h"') && lf(refundArt).includes('id="toc-h"');
  const main = '<main class="container-narrow">\n  <article class="lesson-view legal">' + localLinks(lf(termsArt), toc) + '</article>\n'
    + '  <article class="lesson-view legal">' + renameIds(localLinks(lf(refundArt), toc)) + '</article>\n</main>';
  const desc = '衝衝英文' + dayText(version.slice(6)) + '起適用之服務條款及退款政策全文。';
  const out = hideCopy(t, file)
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + desc + '">')
    .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + desc + '">')
    .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + title + ' - 衝衝英文">')
    .replace(/<title>[^<]*<\/title>/, '<title>' + title + ' - 衝衝英文</title>')
    .replace(/<main[\s\S]*<\/main>/, () => main);
  return String(termsHtml).includes('\r\n') ? out.replace(/\n/g, '\r\n') : out;
}

/* 固定網址頁要不要寫:沒有→write;條文與骨架都一樣→same;只有骨架不同→write(骨架不是條文);
   條文不同而版本日期還沒到→write;條文不同而已到(或日期看不懂)→stop */
function snapshotDecision(existing, fresh, version, today) {
  if (existing === null || existing === undefined) return 'write';
  if (existing === fresh) return 'same';
  const norm = s => articlesOf(String(s).replace(/\r\n/g, '\n')).join('\n----\n');
  if (norm(existing) === norm(fresh) && articlesOf(existing).length === 2) return 'write';
  const day = String(version || '').slice(6);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{4}-\d{2}-\d{2}$/.test(String(today || ''))) return 'stop';
  return today < day ? 'write' : 'stop';
}

/* 字串裡剛好一處換掉;找不到或不只一處就停下來 */
function swapOnce(s, re, to, label) {
  const n = (String(s).match(new RegExp(re.source, 'g')) || []).length;
  if (n !== 1) throw new Error(label + ':找到 ' + n + ' 處(要剛好一處)');
  return String(s).replace(re, to);
}
/* 一頁的 <article class="lesson-view legal"> 內容換掉(頁上要剛好一個) */
function swapArticle(html, inner) {
  const s = String(html);
  if (articlesOf(s).length !== 1) throw new Error('頁上的條款內文不是剛好一份');
  return s.replace(/(<article class="lesson-view legal">)[\s\S]*?(<\/article>)/, (m, a, b) => a + inner + b);
}

/* ---------- 讀寫(files 是 { 路徑: 內容 } 的物件;都是新物件,不改傳進來的) ---------- */
const rd = (repo, f) => fs.readFileSync(path.join(repo, f), 'utf8');
const exists = (repo, f) => fs.existsSync(path.join(repo, f));
function versionOf(lt) {
  const v = (/version: '(terms-\d{4}-\d{2}-\d{2})'/.exec(lt) || [])[1];
  if (!v) throw new Error('js/legal-text.js 的 version 不是 terms-YYYY-MM-DD');
  return v;
}

/* 登記:legal-text.js 的 snapshots(固定網址頁)、app-shell.js 的頁名、check_layout.js 的頁面清單。回傳改過的 { 路徑: 內容 } */
function registerFiles(files, page, name, snapVersion) {
  const out = {};
  let lt = files['js/legal-text.js'];
  if (snapVersion) {
    const list = (/snapshots: Object\.freeze\(\[([^\]]*)\]\)/.exec(lt) || [])[1];
    if (list === undefined) throw new Error('js/legal-text.js 找不到 snapshots');
    if (!list.includes("'" + snapVersion + "'")) {
      const items = list.split(',').map(x => x.trim()).filter(Boolean).concat(["'" + snapVersion + "'"]);
      out['js/legal-text.js'] = lt.replace(/snapshots: Object\.freeze\(\[[^\]]*\]\)/, 'snapshots: Object.freeze([' + items.join(', ') + '])');
    }
  }
  const shell = files['js/app-shell.js'];
  if (!shell.includes("'" + page + "'")) {
    out['js/app-shell.js'] = swapOnce(shell, /('refund\.html': '[^']*',)/, "$1 '" + page + "': '" + name + "',", 'js/app-shell.js 頁名表');
  }
  const lay = files['tools/check_layout.js'];
  if (!lay.includes(',' + page + ',')) out['tools/check_layout.js'] = swapOnce(lay, /(,corrections\.html,)/, '$1' + page + ',', 'tools/check_layout.js 頁面清單');
  return out;
}
/* 依序登記好幾頁(後一頁看得到前一頁改過的內容) */
function registerAll(files, list) {
  let cur = Object.assign({}, files);
  let out = {};
  list.forEach(([page, name, snap]) => {
    const o = registerFiles(cur, page, name, snap);
    cur = Object.assign({}, cur, o);
    out = Object.assign({}, out, o);
  });
  return out;
}
const REG_FILES = ['js/legal-text.js', 'js/app-shell.js', 'tools/check_layout.js'];
function readFiles(repo, list) {
  const out = {};
  list.forEach(f => { out[f] = rd(repo, f); });
  return out;
}
function writeFiles(repo, files) { Object.entries(files).forEach(([f, s]) => fs.writeFileSync(path.join(repo, f), s)); }

/* --snapshot:重做固定網址頁的骨架(條文不動),登記固定網址頁與價格頁新版 */
function snapshot(today, repo) {
  const R = repo || REPO;
  const files = readFiles(R, REG_FILES);
  const v = versionOf(files['js/legal-text.js']);
  const file = v + '.html';
  const existing = exists(R, file) ? rd(R, file) : null;
  const arts = articlesOf(existing);
  if (arts.length !== 2) throw new Error(file + ' 要有服務條款與退款政策兩份條文');
  const fresh = snapshotHtml(rd(R, 'terms.html'), arts[0], unrenameIds(arts[1]), v);
  const what = snapshotDecision(existing, fresh, v, today || taipeiToday());
  if (what === 'stop') throw new Error(file + ' 的條文不同,而且版本日期已到:請用 --date 換新的版本代號');
  if (what === 'write') fs.writeFileSync(path.join(R, file), fresh);
  const reg = [[file, '服務條款及退款政策', v]].concat(exists(R, pricingFile(v)) ? [[pricingFile(v), '方案與價格', null]] : []);
  writeFiles(R, registerAll(files, reg));
  return file + ':' + (what === 'write' ? '已寫入' : '沒有變');
}

/* 換適用日期(固定網址頁的條文裡的日期、CONSENT_VERSION、LEGAL.version;價格頁新版改檔名) */
function setDate(iso, today, repo) {
  const R = repo || REPO;
  const txt = dayText(iso);
  if (!txt) throw new Error('--date 要寫成 YYYY-MM-DD');
  const lt = rd(R, 'js/legal-text.js');
  const old = versionOf(lt), next = 'terms-' + iso;
  const t = today || taipeiToday();
  if (t >= old.slice(6)) throw new Error('原本的適用日 ' + old.slice(6) + ' 已到,條文不能就地改;請另外寫新版');
  const note = /<p class="result-note">\d{4}年\d{1,2}月\d{1,2}日起適用<\/p>/g;
  const arts = articlesOf(rd(R, old + '.html')).map(a => a.replace(note, '<p class="result-note">' + txt + '起適用</p>'));
  if (arts.length !== 2) throw new Error(old + '.html 要有兩份條文');
  arts[0] = swapOnce(arts[0], /本契約自\d{4}年\d{1,2}月\d{1,2}日起適用。/, '本契約自' + txt + '起適用。', '第四十八條');
  const ts = 'supabase/functions/_shared/products.ts';
  fs.writeFileSync(path.join(R, ts), swapOnce(rd(R, ts), /CONSENT_VERSION = 'terms-[\d-]+'/, "CONSENT_VERSION = '" + next + "'", ts));
  fs.writeFileSync(path.join(R, 'js/legal-text.js'), swapOnce(lt, /version: 'terms-[\d-]+'/, "version: '" + next + "'", 'js/legal-text.js version'));
  fs.writeFileSync(path.join(R, next + '.html'), snapshotHtml(rd(R, 'terms.html'), arts[0], unrenameIds(arts[1]), next));
  if (exists(R, pricingFile(old))) {
    const p = rd(R, pricingFile(old)).split("'" + pricingFile(old) + "'").join("'" + pricingFile(next) + "'");
    fs.writeFileSync(path.join(R, pricingFile(next)), p);
    fs.unlinkSync(path.join(R, pricingFile(old)));
    const files = readFiles(R, REG_FILES);
    const shell = files['js/app-shell.js'].replace(" '" + pricingFile(old) + "': '方案與價格',", '');
    const lay = files['tools/check_layout.js'].replace(',' + pricingFile(old) + ',', ',');
    writeFiles(R, { 'js/app-shell.js': shell, 'tools/check_layout.js': lay });
  }
  return snapshot(t, R);
}

/* 開賣時間(ISO)的臺北日期是不是條款版本的適用日 */
function salesStartOk(iso, version) {
  const t = Date.parse(String(iso || ''));
  if (!isFinite(t) || !/^terms-\d{4}-\d{2}-\d{2}$/.test(String(version || ''))) return false;
  return new Date(t + 8 * 3600e3).toISOString().slice(0, 10) === version.slice(6);
}

/* ---------- --publish ---------- */

/* 開賣那天能不能換:回停下來的原因(空陣列 = 可以) */
function publishBlockers(files, version, today) {
  const day = version.slice(6), out = [];
  if (!(today >= addDays(day, -1) && today <= day)) out.push('今天 ' + today + ' 不是適用日 ' + day + ' 或前一天');
  const pv = files['privacy.html'] || '';
  if (noteDay(pv) !== day || !/<nav class="legal-toc"/.test(pv) || /【|】/.test(pv)) {
    out.push('privacy.html 還不是新版(待查證處要先填完、轉成網頁,頁首寫' + dayText(day) + '起適用)');
  }
  if (articlesOf(files[version + '.html']).length !== 2) out.push(version + '.html 要有服務條款與退款政策兩份條文');
  if (!files[pricingFile(version)]) out.push('沒有價格頁新版 ' + pricingFile(version));
  const old = noteDay(files['terms.html']);
  if (!old) out.push('terms.html 的頁首日期看不懂');
  else if (old >= day) out.push('terms.html 已經是新版');
  return out;
}
/* 價格頁新版換成 pricing.html:拿掉 noindex 與自己的檔名,canonical 與 og:url 照現在的 pricing.html */
function unhidePricing(nextHtml, liveHtml, file) {
  const canon = (/<link rel="canonical"[^\n]*\n/.exec(liveHtml) || [''])[0];
  const ogUrl = (/<meta property="og:url"[^\n]*\n/.exec(liveHtml) || [''])[0];
  if (!canon || !ogUrl) throw new Error('pricing.html 找不到 canonical 或 og:url');
  return String(nextHtml)
    .replace(/<meta name="robots" content="noindex">\r?\n/, '')
    .replace(", '" + file + "'", '')
    .replace(/(<meta name="description"[^\n]*\n)/, (m) => m + canon)
    .replace(/(<meta property="og:description"[^\n]*\n)/, (m) => m + ogUrl);
}
/* files:{ 路徑: 內容 },要有 terms.html、refund.html、privacy.html、pricing.html、固定網址頁、價格頁新版、REG_FILES 與其他要換頁尾的 .html。
   回傳 { write: { 路徑: 新內容 }, remove: [路徑] };有停下來的原因就丟錯,什麼都不回 */
function publishPlan(files, today) {
  const version = versionOf(files['js/legal-text.js']);
  const stop = publishBlockers(files, version, today);
  if (stop.length) throw new Error(stop.join(';'));
  const snapFile = version + '.html', pFile = pricingFile(version), arts = articlesOf(files[snapFile]);
  const oldVersion = 'terms-' + noteDay(files['terms.html']);
  const write = {};
  write[oldVersion + '.html'] = snapshotHtml(files['terms.html'], K.articleOf(files['terms.html']), K.articleOf(files['refund.html']), oldVersion);
  write['terms.html'] = swapArticle(nextSkeleton(files['terms.html']), pageLinks(arts[0]));
  write['refund.html'] = swapArticle(nextSkeleton(files['refund.html']), unrenameIds(pageLinks(arts[1])));
  write['privacy.html'] = nextSkeleton(files['privacy.html']);
  write['pricing.html'] = unhidePricing(files[pFile], files['pricing.html'], pFile);
  Object.keys(files).filter(f => /^[^/]+\.html$/.test(f) && !write[f] && f !== pFile).forEach(f => {
    const s = newFooter(files[f]);
    if (s !== files[f]) write[f] = s;
  });
  const reg = registerAll(files, [[oldVersion + '.html', '服務條款及退款政策', oldVersion]]);
  reg['js/app-shell.js'] = (reg['js/app-shell.js'] || files['js/app-shell.js']).replace(" '" + pFile + "': '方案與價格',", '');
  reg['tools/check_layout.js'] = (reg['tools/check_layout.js'] || files['tools/check_layout.js']).replace(',' + pFile + ',', ',');
  if (files['tools/layout_baseline.json']) write['tools/layout_baseline.json'] = moveBaseline(files['tools/layout_baseline.json'], pFile);
  return { write: Object.assign(write, reg), remove: [pFile] };
}
/* 版面基準:價格頁新版的量測搬到 pricing.html(內容一樣),價格頁新版的兩項拿掉 */
function moveBaseline(raw, pFile) {
  const b = JSON.parse(raw);
  const out = {};
  Object.keys(b).forEach(k => {
    const m = /^(\d+) (.+)$/.exec(k);
    if (m && m[2] === 'pricing.html' && b[m[1] + ' ' + pFile]) out[k] = b[m[1] + ' ' + pFile];
    else if (!(m && m[2] === pFile)) out[k] = b[k];
  });
  return JSON.stringify(out, null, 1) + (raw.endsWith('\n') ? '\n' : '');
}
function publish(today, repo) {
  const R = repo || REPO;
  const html = fs.readdirSync(R).filter(f => /\.html$/.test(f));
  const files = readFiles(R, html.concat(REG_FILES, exists(R, 'tools/layout_baseline.json') ? ['tools/layout_baseline.json'] : []));
  const plan = publishPlan(files, today || taipeiToday());
  writeFiles(R, plan.write);
  plan.remove.forEach(f => fs.unlinkSync(path.join(R, f)));
  return '已換上新版:' + Object.keys(plan.write).length + ' 個檔;刪掉 ' + plan.remove.join('、')
    + '。接著 node tools/check_release.js --fix、node tools/build_sitemap.js,並用 check_layout.js --pages 存改到的頁的基準';
}

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; }

if (require.main === module) {
  try {
    if (process.argv.includes('--counts')) console.log(countsText(counts(REPO)));
    else if (process.argv.includes('--snapshot')) console.log(snapshot(arg('--today')));
    else if (process.argv.includes('--publish')) console.log(publish(arg('--today')));
    else if (arg('--check-sales-start')) {
      const v = versionOf(rd(REPO, 'js/legal-text.js'));
      const okDay = salesStartOk(arg('--check-sales-start'), v);
      console.log(okDay ? '開賣時間跟條款適用日 ' + v.slice(6) + ' 同一天' : '開賣時間的臺北日期不是條款適用日 ' + v.slice(6) + ':先用 --date 換日期(要在原日期以前)');
      process.exit(okDay ? 0 : 1);
    } else if (arg('--date')) console.log(setDate(arg('--date'), arg('--today')));
    else {
      console.error('用法:node tools/build_legal.js --counts | --snapshot | --date YYYY-MM-DD | --check-sales-start <時間> | --publish [--today YYYY-MM-DD]');
      process.exit(2);
    }
  } catch (e) {
    console.error('停下來:' + e.message);
    process.exit(1);
  }
}

module.exports = { counts, countsText, dayText, noteDay, renameIds, unrenameIds, articlesOf, newFooter, nextSkeleton, hideCopy, snapshotHtml, localLinks, pageLinks,
  snapshotDecision, salesStartOk, publishBlockers, publishPlan, unhidePricing, moveBaseline, pricingFile, DECL, snapshot, setDate, publish };
