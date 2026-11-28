/* 條款與價格頁的檢查。開賣前現行的 terms.html、refund.html、privacy.html、pricing.html 與全站頁尾不換;新版放在:
   - 當次條款的固定網址頁 terms-<適用日>.html(服務條款、退款政策兩份條文;條文以這一頁為準)
   - 價格頁新版 pricing-<適用日>.html
   開賣那天用 node tools/build_legal.js --publish 一次換上(這裡用記憶體裡的檔案演練一次,不寫檔)。
   重點:
   - 新版條文:目錄齊全、條文裡指到的條項款目點都找得到、適用日期跟伺服器的 CONSENT_VERSION 同一天、課程數量不超過題庫。
   - 公開的條款與價格頁沒有【】與「待…」;隱私權政策新版要等待查證處填完才放進來(--publish 會停下來)。
   - 開賣前現行頁面維持現行版本:頁首日期早於適用日、沒有新版的非隸屬聲明。
   - 價格頁新版:法定標示逐字、金額跟 js/plans-config.js 一樣寫成「新臺幣N元」、不寫禁用字、沒有自動續訂的字。
   - 解除及退款之說明、開始使用之說明:退款政策、價格頁新版、購買視窗用 js/legal-text.js 同一份文字。
   用法:node tools/test_legal.js */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { pathToFileURL } = require('url');
const K = require('./legal_kit');
const B = require('./build_legal');

const REPO = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const tryRead = f => { try { return read(f); } catch (e) { return ''; } };
const plain = s => String(s || '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/ /g, ' ');
const text = f => plain(tryRead(f));
const PROD_MOD = import(pathToFileURL(path.join(REPO, 'supabase/functions/_shared/products.ts')).href);
const MAIL = 'rushuplanguage@gmail.com';

function loadLegal() {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read('js/legal-text.js'), ctx);
  return ctx.LEGAL;
}
function loadPlans() {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read('js/plans-config.js'), ctx);
  return ctx.PLANS;
}
const LEGAL = loadLegal();
const DAY = LEGAL.version.slice(6);
const SNAP = LEGAL.version + '.html';
const PNEXT = B.pricingFile(LEGAL.version);
const SNAP_ARTS = B.articlesOf(tryRead(SNAP));
/* 新版條文:已經換上(頁首是適用日)就讀現行頁面,還沒就讀固定網址頁;隱私權政策新版還沒放進來時是 null */
const isNew = f => B.noteDay(tryRead(f)) === DAY;
/* 固定網址頁裡兩份條文互相引用用頁內錨點;換上 terms.html、refund.html 時換回各自的頁面(B.pageLinks),這裡照換上後的樣子比 */
const SRC = {
  terms: isNew('terms.html') ? K.articleOf(read('terms.html')) : B.pageLinks(SNAP_ARTS[0] || ''),
  refund: isNew('refund.html') ? K.articleOf(read('refund.html')) : B.unrenameIds(B.pageLinks(SNAP_ARTS[1] || '')),
  privacy: isNew('privacy.html') ? K.articleOf(read('privacy.html')) : null,
};
const PRICE = tryRead(isNew('terms.html') ? 'pricing.html' : PNEXT);
/* 新頁的頁尾:現行頁尾(terms.html)照 build_legal 的換法換成新的非隸屬聲明,舊聲明後面另加的字照留 */
const footOf = html => (/<details class="foot-about">[\s\S]*?<p>([^<]*)<\/p>/.exec(html) || [])[1] || '';
const NEW_FOOT = B.newFooter('<p>' + footOf(read('terms.html')) + '</p>');
const LEGAL_PAGES = ['terms.html', 'refund.html', 'privacy.html', 'pricing.html', SNAP].concat(isNew('terms.html') ? [] : [PNEXT]);

/* 價格頁要逐字出現的法定標示(只放單次購買的字;自動續訂開放前不放) */
const PRICE_QUOTES = [
  '金額為全部價款，本站不另收取其他費用。',
  '單次購買：每次購買1個月，到期即終止，本站不再扣款。',
  '新註冊之帳號，得免費試用學生方案7日，自完成電子郵件地址之驗證時起算；註冊後72小時內未完成驗證者，自註冊時起滿72小時之時起算。試用期間之始日不算入，至起算日之次日起算第7日24時止。',
  '於2026年10月13日至本站開始收費日（服務條款第四十八條所定適用日）前一日註冊之帳號，自開始收費日起得免費使用學生方案7日。',
  '得免費試用老師方案7日，每一帳號以1次為限，自開始試用時起算，始日不算入，至開始試用之日之次日起算第7日24時止；開始試用時選擇學生名額。已購買老師方案、曾受本站贈送老師方案、依服務條款第十六條第二項得免費使用老師方案，或經本站變更為非老師之帳號，不得試用。',
  '試用期間屆滿，本站不收取費用。',
  '使用者購買方案後，於使用期間起算前，或使用期間起算日之次日起7日內尚未開始使用者，得依退款政策第二條解除方案契約。',
  '名額以該老師所有班級之不重複學生人數合計計算；學生依其現仍所在該老師班級中最早加入之時間先後排列，超過名額之學生，不得由老師方案使用練習。學生退出該老師全部班級後再加入者，以再加入之時間計算。',
  '老師方案使用期間屆滿時起72小時內，老師仍得查看其班級學生之練習紀錄，班級學生仍得繼續使用；該期間內，未在該老師班級之學生，不得加入該老師之班級。老師方案之次期使用期間於屆滿時接續起算者，不適用前述72小時之規定。',
  '每次購買之使用期間為1個月，至次月與起算日相當日之24時止；自某日0時起算者，至次月與該日相當日之前一日24時止；次月無相當日者，至次月末日24時止。學生於試用期間購買，自試用期間屆滿時起算；尚有方案或本站贈送之使用期限者，自原方案或該使用期限屆滿時起算。',
  '於原方案使用期間內購買學生名額較多之老師方案者，新方案自開通時起算，原方案同時終止，本站應按比例返還原方案尚未使用之授權使用費。新方案經解除，或因尚未開始使用而返還全部授權使用費者，原方案回復至原屆滿時，本站已返還原方案之金額，於新方案應返還之金額中扣除。老師另有已付費而尚未起算之方案者，該方案改自新方案屆滿時起依序起算。',
  '於2026年10月12日以前註冊之使用者，得免費使用學生方案所列之練習，不設使用期限。其中於開始收費日（服務條款第四十八條所定適用日）經本站登記為老師或已建立班級者，得免費使用老師方案，不設使用期限及學生名額限制。',
  '本站以信用卡付款，由藍新金流處理，本站不取得完整卡號。單次購買者，一次付清。',
  '付款完成後於線上開通，不寄送實體商品。',
  '經營者：衝衝英文　客服信箱：' + MAIL,
  '申訴及退款：' + MAIL + '。本站應自接獲申訴之日起15日內妥適處理。',
  B.DECL,
];
/* 價格頁的設備那一句:跟購買視窗同一句 */
const deviceLine = () => '使用本服務應具備之設備：' + LEGAL.device + '、能播放音訊及連接網際網路之裝置。';
const art = (src, id) => (new RegExp('<h3 id="' + id + '">[\\s\\S]*?(?=<h[23]\\b|<p class="legal-back">)').exec(src) || [''])[0];

const cases = {};

cases['新版條文:每一條(點)都在目錄裡,錨點都存在、不重複(隱私權政策新版放進來後一起查)'] = () => {
  const probs = [];
  Object.entries(SRC).filter(([, a]) => a !== null).forEach(([kind, a]) => {
    const ids = (a.match(/ id="([^"]+)"/g) || []).map(x => x.slice(5, -1));
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    const nav = (/<nav class="legal-toc" aria-labelledby="toc-h">([\s\S]*?)<\/nav>/.exec(a) || [])[1] || '';
    const hrefs = (nav.match(/href="#([^"]+)"/g) || []).map(x => x.slice(7, -1));
    const us = K.units(a, kind);
    if (!nav) probs.push(kind + ' 沒有目錄');
    if (dup.length) probs.push(kind + ' 重複的 id:' + dup.join());
    us.filter(u => !hrefs.includes(u.id)).forEach(u => probs.push(kind + ' 目錄沒有 ' + u.title));
    hrefs.filter(h => !ids.includes(h)).forEach(h => probs.push(kind + ' 目錄連到不存在的 #' + h));
    const want = { terms: 51, refund: 13, privacy: 11 }[kind];
    if (us.length !== want) probs.push(kind + ' 有 ' + us.length + ' 條(點),應為 ' + want);
  });
  if (SRC.privacy !== null && !/<li id="learning">（二）提供練習、程度檢測、模擬考及學習紀錄分析/.test(SRC.privacy)) probs.push('learning 錨點不在二(二)');
  return { ok: probs.length === 0 && SRC.terms && SRC.refund, detail: probs.join(' | ') || Object.keys(SRC).filter(k => SRC[k] !== null).join('、') + ' 目錄齊全' };
};

/* 條文裡的引用;回 { n 查了幾處, probs 找不到的, later 指到還沒放進來的文件的 } */
function refCheck(src) {
  const map = {};
  Object.entries(src).filter(([, a]) => a !== null).forEach(([kind, a]) => { map[kind] = {}; K.units(a, kind).forEach(u => { map[kind][u.id] = u; }); });
  const pre = { terms: 't', refund: 'r', privacy: 'p' };
  const out = { n: 0, probs: [], later: 0 };
  /* 「定型化契約應記載事項第十八點」是那份行政規則的點,不是隱私權政策的點,先拿掉再找 */
  const own = a => a.replace(/定型化契約應記載事項第[一二三四五六七八九十百]+點/g, '定型化契約應記載事項');
  Object.entries(src).filter(([, a]) => a !== null).forEach(([kind, a]) => K.refsIn(own(a), kind).forEach(r => {
    if (!map[r.doc]) { out.later++; return; }
    out.n++;
    const p = refProblem(map[r.doc], r, pre[r.doc]);
    if (p) out.probs.push(kind + ' ' + r.from + ' 「' + r.text + '」 ' + p);
  }));
  return out;
}
function refProblem(units, r, pre) {
  const id = r.point ? 'p' + r.point : r.art ? pre + r.art : r.from;
  const u = units[id];
  if (!u) return '找不到 ' + id;
  if (r.point) {
    if (!r.sub) return '';
    const s = u.subs[r.sub - 1];
    if (!s) return '找不到第 ' + r.sub + ' 款';
    return r.item && !s.lists.some(l => l.items.length >= r.item) ? '找不到 ' + r.item + '.' : '';
  }
  if (r.para && u.paras.length < r.para) return '只有 ' + u.paras.length + ' 項';
  if (!r.kuan) return '';
  const pool = r.para ? u.paras[r.para - 1].lists : u.paras.flatMap(p => p.lists);
  const list = pool.find(l => l.cls === 'k' && l.items.length >= r.kuan);
  if (!list) return '找不到第 ' + r.kuan + ' 款';
  return r.mu && list.items[r.kuan - 1] < r.mu ? '找不到第 ' + r.mu + ' 目' : '';
}
cases['交叉引用:新版條文裡指到的條、項、款、目、點都找得到;指到隱私權政策的等新版放進來再查(--publish 前一定要有)'] = () => {
  const r = refCheck(SRC);
  return { ok: r.probs.length === 0 && r.n > 100, detail: r.probs.slice(0, 8).join(' | ') || r.n + ' 處都找得到;指到隱私權政策 ' + r.later + ' 處待新版' };
};

cases['公開的條款與價格頁沒有【】、待定、待查證之類的字(只要有一處就失敗)'] = () => {
  const probs = [];
  LEGAL_PAGES.forEach(f => {
    const t = text(f);
    if (!t) { probs.push(f + ' 讀不到'); return; }
    const bad = t.match(/【[^】]*】|待(?:定|確認|查證|填|依)/g);
    if (bad) probs.push(f + ':' + bad.length + ' 處,' + bad.slice(0, 3).join('、'));
  });
  return { ok: probs.length === 0, detail: probs.join(' | ') || LEGAL_PAGES.length + ' 頁都沒有' };
};

cases['開賣前現行頁面維持現行版本:四頁頁首早於適用日或就是新版;只有新版兩頁用新的非隸屬聲明;隱私權政策新版沒放進來時 --publish 停下來'] = () => {
  const html = fs.readdirSync(REPO).filter(f => /\.html$/.test(f));
  const published = isNew('terms.html');
  const newDecl = html.filter(f => read(f).includes(B.DECL));
  const heads = ['terms.html', 'refund.html', 'privacy.html'].map(f => B.noteDay(read(f)));
  const files = {};
  html.concat(['js/legal-text.js', 'js/app-shell.js', 'tools/check_layout.js']).forEach(f => { files[f] = read(f); });
  const block = B.publishBlockers(files, LEGAL.version, DAY);
  const checks = published ? [heads.every(d => d === DAY), !html.some(f => /忠欣/.test(read(f).replace(/<main[\s\S]*<\/main>/, '')))]
    : [heads.every(d => d && d < DAY), newDecl.sort().join() === [PNEXT, SNAP].sort().join(),
      SRC.privacy === null ? block.some(x => /privacy\.html 還不是新版/.test(x)) : true];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + heads.join('/') + ' ' + newDecl.join('、') + ' ' + block.join(';') };
};

cases['適用日期:固定網址頁兩份條文的頁首、服務條款第四十八條、伺服器的 CONSENT_VERSION、js/legal-text.js 的 version、兩個新版頁的檔名同一天'] = async () => {
  const { CONSENT_VERSION } = await PROD_MOD;
  const art48 = (/<h3 id="t48">[^<]*<\/h3>\s*<p>([^<]*)<\/p>/.exec(SRC.terms) || [])[1] || '';
  const notes = SNAP_ARTS.map(a => B.noteDay('<p class="result-note">' + ((/<p class="result-note">([^<]*)<\/p>/.exec(a) || [])[1] || '') + '</p>'));
  const checks = [notes.length === 2 && notes.every(d => d === DAY), art48 === '本契約自' + B.dayText(DAY) + '起適用。',
    CONSENT_VERSION === LEGAL.version, fs.existsSync(path.join(REPO, SNAP)), fs.existsSync(path.join(REPO, PNEXT)) || isNew('terms.html'),
    LEGAL.snapshots.includes(LEGAL.version)];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + [notes.join(','), art48, CONSENT_VERSION, LEGAL.version].join(' / ') };
};

cases['開賣時間要跟條款適用日同一天(臺北日期;--check-sales-start)'] = () => {
  const v = 'terms-2026-12-10';
  const checks = [B.salesStartOk('2026-12-10T00:00:00+08:00', v), B.salesStartOk('2026-12-10T23:59:59+08:00', v),
    !B.salesStartOk('2026-12-09T23:59:59+08:00', v), !B.salesStartOk('2026-12-10T16:00:00Z', v), B.salesStartOk('2026-12-09T16:00:00Z', v),
    !B.salesStartOk('x', v), !B.salesStartOk('2026-12-10T00:00:00+08:00', 'terms-x')];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['購買視窗與退款政策:學生、老師的開始使用之說明與解除及退款之說明一字不差(同一份共用文字);不再列寫作批改'] = () => {
  const shared = [LEGAL.startUse.student, LEGAL.startUse.teacher].concat(LEGAL.withdraw);
  const refund = plain(SRC.refund), price = plain(PRICE);
  const dialog = read('js/buy-dialog.js'), btext = read('js/buy-text.js'), co = read('js/checkout.js');
  const checks = [
    shared.length === 5 && shared.every(s => refund.includes(s)), shared.every(s => price.includes(s)),
    /L\.startUse\[/.test(dialog) && /L\.withdraw\b/.test(dialog),
    shared.every(s => ![dialog, btext, co].some(src => src.includes(s.slice(0, 24)))),
    !/批改/.test(btext),
    /<h2 id="sum-h">解除及退款之說明<\/h2>/.test(SRC.refund) && refund.indexOf(LEGAL.withdraw[0]) < refund.indexOf('第一條（適用範圍及用語定義）'),
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['條款:開始使用後才排除七日解除權,而且以購買時另行勾選為限;解除連到退款政策;不提供寫作批改;只收信用卡'] = () => {
  const t = plain(SRC.terms), r = plain(SRC.refund);
  const checks = [
    art(SRC.terms, 't31').includes('使用者得依消費者保護法第十九條第一項規定解除方案契約，其期間、方式、效果及排除適用之情形，依') && /href="refund\.html"/.test(art(SRC.terms, 't31')),
    r.includes('本站於使用者付款前，已於購買畫面以獨立之勾選項目，告知使用者於該期開始使用後即排除消費者保護法第十九條第一項解除權之適用'),
    r.includes('使用者亦得於使用期間起算日之次日起7日內，以電子郵件或書面通知本站解除方案契約。但有第三項情形者，不在此限。'),
    art(SRC.terms, 't48').includes('本站於購買畫面提供自動續訂之選擇前，使用者僅得以單次購買方式購買方案，第十一條第一項第二款及第十三條之一至第十三條之三之約定不適用之。'),
    !/批改/.test(t) && !/批改/.test(r), /使用者應以信用卡付款/.test(t), /勾選同意/.test(t),
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['條款:老師的開始使用不含查看班級學生的練習紀錄(程式記不到的不寫進條文);升級後新方案全額返還時原方案回復(第十五條第六項)'] = () => {
  const r = plain(SRC.refund), t15 = plain(art(SRC.terms, 't15'));
  const checks = [!/教師後台[^。]*查看/.test(r) && !/教師後台查看/.test(LEGAL.startUse.teacher),
    r.includes('（一）班級學生依服務條款第十四條第二項，於該期使用期間起算後，開啟須購買方案始得使用之頁面。'),
    t15.includes('原方案之方案契約依第三項所為之終止失其效力，其使用期間回復至原屆滿時') && t15.includes('本站得於應返還新方案之授權使用費中抵銷之；抵銷後不足之部分，使用者無須另行償還。'),
    r.includes('但有服務條款第十五條第六項之情形，而本站已返還原方案之授權使用費者，依該項抵銷之。')];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['條款:老師購買學生方案,接在自己的老師方案後面(第十三條第三項第三款,跟資料庫 _plan_start 同一個規則)'] = () => {
  const li = (/<h3 id="t13">[\s\S]*?(?=<h3)/.exec(SRC.terms) || [''])[0];
  const ok = li.includes('<li>三、購買時尚有未屆滿之學生方案、本人之老師方案、老師方案試用期間，或本站贈送而尚未屆滿之使用期限者，自該方案、試用期間或使用期限屆滿時起算。</li>');
  return { ok, detail: li.slice(0, 80) };
};

cases['條款:試用期間按日計算(服務條款第九條第七項);改成非老師的限制(第十五條第七項、第八項);數位內容與購買畫面或確認畫面之載明(退款政策第二條第三項、第十三條第一項);設備寫最近2年內(第六條第一項第一款)'] = () => {
  const r2 = (/<h2 id="r2">[\s\S]*?(?=<h2)/.exec(SRC.refund) || [''])[0], r13 = (/<h2 id="r13">[\s\S]*?(?=<h2|<p class="legal-back">)/.exec(SRC.refund) || [''])[0];
  const checks = [
    plain(art(SRC.terms, 't9')).includes('第一項及第三項之試用期間，其始日不算入，自起算時起，至起算日之次日起算第7日之24時止。'),
    /* 第十五條第七項但書寫「於使用期間屆滿前終止」:屆滿本身就是終止(第十三條第六項),不寫的話但書會蓋掉本文的 72 小時 */
    plain(art(SRC.terms, 't15')).includes('本站不得將該使用者變更為非老師。但各該老師方案之方案契約均已解除或於使用期間屆滿前終止，且均無退款政策第五條第二項之情形者，不在此限。'),
    plain(art(SRC.terms, 't15')).includes('除經使用者請求或有第二十九條第一項、第二項所定情形外，本站不得將該使用者變更為非老師。')
      && plain(art(SRC.terms, 't15')).includes('不影響其依第九條第一項、第十六條第一項、第三項、本站贈送之學生方案使用期限或方案契約得使用學生方案之權利。'),
    /* 退款政策第七條第四項:升級時原方案尚未開始使用者全額返還 */
    plain((/<h2 id="r7">[\s\S]*?(?=<h2)/.exec(SRC.refund) || [''])[0]).includes('依服務條款第十五條第三項終止之原方案尚未開始使用者，本站返還已支付之全部授權使用費，不依第一項計算。'),
    plain(r2).includes('為非以有形媒介提供之數位內容'),
    plain(r13).includes('本站應於購買畫面或確認畫面及付款完成畫面，載明本政策第一條第三項開始使用之定義'),
    plain(art(SRC.terms, 't6')).includes('於最近2年內發布之版本。') && LEGAL.device.endsWith('於最近2年內發布之版本'),
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['價格頁新版:頁面描述寫「免費試用 7 天」,不寫以小時計的試用長度(服務條款第九條第七項)'] = () => {
  const metas = ['name="description"', 'property="og:description"'].map(k => (new RegExp('<meta ' + k + ' content="([^"]*)"').exec(PRICE) || [])[1] || '');
  const checks = [metas.every(m => m.includes('免費試用 7 天') && !/168|小時/.test(m)), !/168/.test(plain(PRICE))];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + metas.join(' / ') };
};

cases['違約金一律不收:退款政策第七條沒有「另定違約金者加計」;服務條款第二十六條、第四十二條寫不收取違約金;沒有推薦贈送;第十五條沒有註記'] = () => {
  const r7 = (/<h2 id="r7">[\s\S]*?(?=<h2)/.exec(SRC.refund) || [''])[0];
  const checks = [
    !/違約金者，並依其約定加計/.test(SRC.refund) && r7.includes('本站不收取違約金。'),
    art(SRC.terms, 't26').includes('不收取違約金。') && art(SRC.terms, 't42').includes('不收取違約金。') && !/百分之/.test(plain(SRC.terms)),
    !/推薦/.test(plain(SRC.terms)) && !/推薦/.test(plain(PRICE)), !/【/.test(art(SRC.terms, 't15')),
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['服務條款第五條第一項第四款的課程數量不超過題庫實際數量(build_legal.js --counts)'] = () => {
  const c = B.counts(REPO);
  const li = (/<li>四、本服務之教學課程數量：([^<]*)<\/li>/.exec(SRC.terms) || [])[1] || '';
  const nums = s => (s.match(/(?<![A-Za-z ])\d+/g) || []).map(Number);
  const got = nums(li.split('；')[0]);
  const max = nums(B.countsText(c));
  const ok = got.length === max.length && got.length === 14 && got.every((x, i) => x <= max[i]) && /；贈送之教學課程數量：無。$/.test(li);
  return { ok, detail: JSON.stringify({ got, max }) };
};

cases['固定網址頁:就是 build_legal --snapshot 用 terms.html 的骨架組出來的那一份;noindex;登記齊全;不進 sitemap'] = () => {
  const s = tryRead(SNAP);
  if (!s || SNAP_ARTS.length !== 2) return { ok: false, detail: '沒有 ' + SNAP + ' 或不是兩份條文' };
  const fresh = B.snapshotHtml(read('terms.html'), SNAP_ARTS[0], B.unrenameIds(SNAP_ARTS[1]), LEGAL.version);
  const boot = (/if \(\[([^\]]*)\]\.indexOf\(p\) < 0\) d\.classList\.add\('has-tabbar'\)/.exec(s) || [])[1] || '';
  const checks = [
    s.replace(/\r\n/g, '\n') === fresh.replace(/\r\n/g, '\n'), /<meta name="robots" content="noindex">/.test(s), !/rel="canonical"/.test(s),
    boot.includes("'" + SNAP + "'"), LEGAL.snapshots.includes(LEGAL.version),
    new RegExp('<title>服務條款及退款政策（' + B.dayText(DAY) + '版） - 衝衝英文</title>').test(s),
    new RegExp("'" + SNAP.replace('.', '\\.') + "': '服務條款及退款政策'").test(read('js/app-shell.js')),
    read('tools/check_layout.js').includes(SNAP), !read('sitemap.xml').includes(SNAP), s.includes(NEW_FOOT) && NEW_FOOT.indexOf('<p>衝衝英文由個人經營。' + B.DECL) === 0,
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['固定網址頁:兩份條文互相引用連到頁內(目錄),不連到之後會改版的 terms.html、refund.html(服務條款第四十一條:本次同意之條款);換上時換回'] = () => {
  const s = tryRead(SNAP);
  const main = (/<main[\s\S]*<\/main>/.exec(s) || [''])[0];
  const round = SNAP_ARTS.length === 2 && B.localLinks(B.pageLinks(SNAP_ARTS[0])) === SNAP_ARTS[0] && B.localLinks(B.pageLinks(SNAP_ARTS[1])) === SNAP_ARTS[1];
  const noToc = B.localLinks('<p><a href="terms.html">服務條款</a></p>', false);
  const checks = [!/href="(terms|refund)\.html/.test(main), /href="#toc-r"/.test(main) && /href="#toc-h"/.test(main),
    /id="toc-h"/.test(main) && /id="toc-r"/.test(main), round, noToc === '<p><a href="terms.html">服務條款</a></p>',
    /href="refund\.html"/.test(SRC.terms) && !/href="#toc-r"/.test(SRC.terms)];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

const wrap = (a, b) => '<main><article class="lesson-view legal">' + a + '</article><article class="lesson-view legal">' + b + '</article></main>';
cases['固定網址頁:只比條文(頁尾等骨架改了可以重做);條文不同而版本日期已到就停下來,還沒到可以覆蓋'] = () => {
  const d = B.snapshotDecision;
  const A = wrap('甲', '乙'), A2 = '<footer>新</footer>' + A, C = wrap('甲', '丙');
  const checks = [
    d(null, A, 'terms-2026-12-10', '2026-12-01') === 'write', d(A, A, 'terms-2026-12-10', '2027-01-01') === 'same',
    d(A, A2, 'terms-2026-12-10', '2027-01-01') === 'write', d(A, C, 'terms-2026-12-10', '2026-12-09') === 'write',
    d(A, C, 'terms-2026-12-10', '2026-12-10') === 'stop', d(A, C, 'terms-2026-12-10', '2026-12-11') === 'stop', d(A, C, 'terms-2026-12-10', 'x') === 'stop',
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['頁尾:舊的「與 ETS 及忠欣公司無關…註冊商標」各種寫法都換成新的非隸屬聲明,後面的字照留(「未經ETS審核」的空格跟新聲明一致)'] = () => {
  const f = s => B.newFooter('<p>' + s + '</p>');
  const checks = [
    f('衝衝英文由個人經營，與 ETS 及忠欣公司無關；TOEIC、多益為 ETS 之註冊商標。') === '<p>衝衝英文由個人經營。' + B.DECL + '</p>',
    f('衝衝英文由個人經營，與 ETS 及忠欣公司無關；TOEIC 為 ETS 之註冊商標。本站音檔由電腦語音合成。') === '<p>衝衝英文由個人經營。' + B.DECL + '本站音檔由電腦語音合成。</p>',
    f('衝衝英文由個人經營（英文名 Rushup），與 ETS 及忠欣公司無關；TOEIC、多益為 ETS 之註冊商標。') === '<p>衝衝英文由個人經營（英文名 Rushup）。' + B.DECL + '</p>',
    f('衝衝英文由個人經營，與 ETS 及忠欣公司無關；TOEIC、多益為 ETS 之註冊商標。本站內容未經 ETS 審核或認可。本站音檔由電腦語音合成。') === '<p>衝衝英文由個人經營。' + B.DECL + '本站內容未經ETS審核或認可。本站音檔由電腦語音合成。</p>',
    fs.readdirSync(REPO).filter(x => /\.html$/.test(x)).every(x => !/忠欣|註冊商標/.test(B.newFooter(read(x)).replace(/<main[\s\S]*<\/main>/, ''))),
    fs.readdirSync(REPO).filter(x => /\.html$/.test(x)).every(x => !/ ETS|ETS /.test(footOf(B.newFooter(read(x))))),
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

/* 開賣那天的演練:記憶體裡放一份「填好的」隱私權政策,其他照現在的檔 */
function rehearsal() {
  const html = fs.readdirSync(REPO).filter(f => /\.html$/.test(f));
  const files = {};
  html.concat(['js/legal-text.js', 'js/app-shell.js', 'tools/check_layout.js', 'tools/layout_baseline.json']).forEach(f => { files[f] = read(f); });
  files['privacy.html'] = files['privacy.html'].replace(/<p class="result-note">[^<]*<\/p>/, '<p class="result-note">' + B.dayText(DAY) + '起適用</p>\n    <nav class="legal-toc" aria-labelledby="toc-h"></nav>');
  return files;
}
cases['--publish 演練(不寫檔):條文、價格頁、頁尾一次換上;現行版本存成自己的固定網址頁;價格頁新版拿掉;日期與隱私權政策不對就停下來'] = () => {
  if (isNew('terms.html')) return { ok: !fs.existsSync(path.join(REPO, PNEXT)), detail: '已經換上新版' };
  const files = rehearsal();
  const oldV = 'terms-' + B.noteDay(files['terms.html']);
  const plan = B.publishPlan(files, DAY);
  const w = plan.write;
  const lt = w['js/legal-text.js'] || files['js/legal-text.js'];
  const checks = [
    K.articleOf(w['terms.html']) === B.pageLinks(SNAP_ARTS[0]) && K.articleOf(w['refund.html']) === B.unrenameIds(B.pageLinks(SNAP_ARTS[1])),
    B.articlesOf(w[oldV + '.html']).join() === [K.articleOf(files['terms.html']), B.renameIds(K.articleOf(files['refund.html']))].join(),
    /rel="canonical" href="https:\/\/www\.rushuplanguage\.com\/pricing\.html"/.test(w['pricing.html']) && !/noindex/.test(w['pricing.html'])
      && !w['pricing.html'].includes(PNEXT) && K.articleOf(w['pricing.html']) === K.articleOf(files[PNEXT]),
    plan.remove.join() === PNEXT, lt.includes("'" + oldV + "'") && !(w['js/app-shell.js'] || '').includes(PNEXT) && !(w['tools/check_layout.js'] || '').includes(PNEXT),
    Object.keys(files).filter(f => /\.html$/.test(f) && f !== PNEXT).every(f => !/忠欣/.test((w[f] || files[f]).replace(/<main[\s\S]*<\/main>/, ''))),
    ['terms.html', 'refund.html', 'privacy.html'].every(f => w[f].includes('href="css/paid.css"')),
    JSON.parse(w['tools/layout_baseline.json'])['375 pricing.html'] !== undefined && !/ pricing-\d/.test(w['tools/layout_baseline.json']),
  ];
  const stop = (fl, day) => { try { B.publishPlan(fl, day); return ''; } catch (e) { return e.message; } };
  const real = {};
  Object.keys(files).forEach(f => { real[f] = read(f); });
  checks.push(/privacy\.html 還不是新版/.test(stop(real, DAY)), /不是適用日/.test(stop(files, B.dayText(DAY) ? '2026-01-01' : '')),
    /不是適用日/.test(stop(files, '2099-12-31')));
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['價格頁新版:法定標示逐字、單次購買的字;載入購買程式;沒有自動續訂的字;noindex、沒有 canonical、登記齊全'] = () => {
  const pr = PRICE, t = plain(PRICE);
  const order = ['js/cloud-config.js', 'js/plans-config.js', 'js/common.js', 'js/cloud.js', 'js/profile.js', 'js/legal-text.js', 'js/buy-text.js',
    'js/buy-dialog.js', 'js/checkout.js'].map(s => pr.indexOf('src="' + s + '"'));
  const missing = PRICE_QUOTES.concat([deviceLine(), LEGAL.startUse.student, LEGAL.startUse.teacher]).filter(q => !t.includes(q));
  const published = isNew('terms.html');
  const checks = [
    missing.length === 0, LEGAL.device.length > 0,
    order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])), /href="css\/paid\.css"/.test(pr),
    !/自動續訂|自動扣款|每月自動|定期定額/.test(t), !/全站免費|線上付款準備中|開始收費的日期/.test(t),
    ['terms.html', 'refund.html', 'privacy.html'].every(f => new RegExp('<a href="' + f + '">').test(pr.slice(pr.indexOf('id="pricing-contact"')))),
    published || (/<meta name="robots" content="noindex">/.test(pr) && !/rel="canonical"|og:url/.test(pr) && pr.includes("'" + PNEXT + "'")
      && read('js/app-shell.js').includes("'" + PNEXT + "': '方案與價格'") && read('tools/check_layout.js').includes(',' + PNEXT + ',') && !read('sitemap.xml').includes(PNEXT)),
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + missing.map(q => q.slice(0, 16)).join('、') };
};

cases['價格頁新版:四個金額跟 plans-config 一樣寫成「新臺幣N元」;不寫 NT$ 與禁用字;頁尾與頁面都有非隸屬聲明'] = () => {
  const P = loadPlans();
  const pr = PRICE, t = plain(PRICE);
  const fmt = n => n.toLocaleString('en-US');
  const amt = n => new RegExp('<small>新臺幣</small>' + fmt(n) + '<small>元</small>').test(pr);
  const bad = ['原價', '限時', '優惠', '含營業稅', '免稅', '統一發票', '電子發票', '保證', '必過', '提升', '官方', '真題', '認證', '註冊商標', '忠欣', '會員', '方案延長', '自動續訂', '自動扣款']
    .filter(w => t.includes(w));
  const foot = footOf(pr);
  const checks = [
    amt(P.student.month) && [10, 30, 60].every(s => amt(P.teacher[s])), !/NT\$/.test(t), bad.length === 0,
    '<p>' + foot + '</p>' === NEW_FOOT && foot.indexOf('衝衝英文由個人經營。' + B.DECL) === 0, t.split(B.DECL).length === 3,
    [10, 30, 60].every(s => t.includes('新臺幣' + fmt(P.teacher[s]) + '元')) && t.includes('新臺幣' + P.student.month + '元'),
  ];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + bad.join('、') };
};

cases['價格頁新版:不列寫作真人批改的價格(停賣品項不標價);新版條文都不列批改服務'] = () => {
  const page = plain(PRICE);
  const checks = [!PRICE.includes('id="pricing-correction"'), !/批改/.test(page) && !/(?<![\d,])(150|650)(?![\d,])/.test(page),
    !/批改/.test(plain(SRC.terms)) && !/批改/.test(plain(SRC.refund))];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

cases['價格頁新版與新版條文都不提 ATM、WebATM、付款銀行代碼;退款寫退回原信用卡'] = () => {
  const bad = [['價格頁', PRICE], ['服務條款', SRC.terms], ['退款政策', SRC.refund], ['隱私權政策', SRC.privacy || '']]
    .filter(([, s]) => /ATM|WebATM|網路銀行|付款銀行代碼|轉帳付款/i.test(plain(s))).map(([n]) => n);
  const checks = [bad.length === 0, plain(SRC.refund).includes('本站應以使用者付款時使用之信用卡辦理退款。'), /信用卡/.test(plain(PRICE))];
  return { ok: checks.every(Boolean), detail: '還有 ATM:' + (bad.join('、') || '無') };
};

cases['固定網址頁與價格頁新版載入 css/paid.css(目錄的樣式),列印時不印頂欄與頁尾'] = () => {
  const css = read('css/paid.css');
  const checks = [[SNAP, isNew('terms.html') ? 'pricing.html' : PNEXT].every(f => /href="css\/paid\.css"/.test(tryRead(f))),
    /\.legal-toc\b/.test(css), /@media print\s*\{[^}]*\.topbar[^}]*\}/.test(css) || /@media print\s*\{[\s\S]*?\.topbar[\s\S]*?footer/.test(css)];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
};

(async () => {
  let pass = 0, fail = 0;
  for (const [name, fn] of Object.entries(cases)) {
    let r;
    try { r = await fn(); } catch (e) { r = { ok: false, detail: '例外 ' + (e && e.message) }; }
    if (r.ok) pass++; else fail++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + r.detail);
  }
  console.log(pass + ' 通過、' + fail + ' 失敗(共 ' + Object.keys(cases).length + ')');
  process.exit(fail ? 1 : 0);
})();
