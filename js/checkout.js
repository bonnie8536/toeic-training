/* 購買(pricing.html)與付款結果(pay-result.html 用這裡的邏輯,畫面在 js/pay-result.js)。
   - 價格頁的購買按鈕只在 window.PAID_UI === true 時出現;網址帶 ?paytest=1、而且登入的是站長時,另外出現 NT$10 測試項目
     (PAID_UI 沒開也會出現,給收費開始前在正式環境刷一次)。兩個都不成立時這支檔案一個節點都不碰。
   - 已經可以一直使用的帳號(既有帳號、沒有期限的贈送、站長)不放學生方案的按鈕,改寫一句說明;老師方案同理,
     但無期限的贈送有名額上限時,照樣賣名額比它多的方案(視窗裡只列那幾個)。
     伺服器(newebpay_begin_checkout)也會擋,這裡只是不讓人按一個一定會被拒絕的按鈕。寫作批改一律可以買。
   - 購買視窗在 js/buy-dialog.js(兩個畫面:選擇方案與分項勾選同意、訂購內容確認);這裡只決定賣哪幾個項目。
     送出的同意是 { mode 購買方式, consents 勾選的項目代號, version 條款版本 },不齊就不呼叫伺服器;伺服器與資料庫各再檢查一次。
   - 金額只由伺服器決定(supabase/functions/_shared/products.ts)。這裡的價格只用來顯示,送出的只有商品代號。
   - 伺服器回來的表單只送到藍新的兩個付款網址,欄位只有四個;整頁 POST 過去,不經過其他網址。
   - 付款成功與否只看伺服器(藍新通知寫進資料庫之後的 my_checkout),瀏覽器回來的網址參數不算數。
   - 使用者看得到的字一律用文字節點放進畫面。 */
(function () {
  const NB = ' ';   // 數字與單位之間不換行
  const GATEWAYS = Object.freeze({ S: 'https://core.newebpay.com/MPG/mpg_gateway', T: 'https://ccore.newebpay.com/MPG/mpg_gateway' });
  /* 自動續訂(信用卡定期定額)的建立委託頁 */
  const PERIOD_GATEWAYS = Object.freeze({ S: 'https://core.newebpay.com/MPG/period', T: 'https://ccore.newebpay.com/MPG/period' });
  const FIELD_KEYS = ['MerchantID', 'TradeInfo', 'TradeSha', 'Version'];
  const PERIOD_KEYS = ['MerchantID_', 'PostData_'];
  const LAST_KEY = 'tr_pay_last';            // 這個分頁最後建立的訂單 { o, at }(sessionStorage;藍新的「返回商店」不帶訂單編號)
  const LAST_MS = 2 * 3600e3;
  const POLL_MS = 3000, POLL_LIMIT_MS = 60000;
  /* 查到這些狀態就不再查。slow 只有在 my_checkout 讀不到、改看 my_billing 而那一筆已付款時才會在這裡出現(看不出有沒有開通) */
  const FINAL = ['paid', 'unapplied', 'test', 'failed', 'refunded', 'missing', 'slow'];
  const MAIL = 'rushuplanguage@gmail.com';
  const TZ_MS = 8 * 3600e3;

  const SAY = Object.freeze({
    freeStudent: '你的帳號可以免費使用練習功能\n不需要購買學生方案',
    byClass: '你的練習功能目前由班級提供',
    /* 老師方案在期內:學生方案接在老師方案之後才開始(資料庫 _plan_start 同一個規則) */
    byTeacher: '你的老師方案已經包含練習功能\n學生方案會接在老師方案之後開始',
    freeTeacher: '你的帳號可以使用老師方案的功能\n不需要購買老師方案',
    /* 無期限但有名額上限(例如站長送的 10 位):只賣名額比它多的方案 */
    moreSeats: n => '你的老師方案沒有期限\n' + (typeof n === 'number' ? '名額 ' + n + NB + '位以內\n' : '') + '需要更多名額再購買',
    today: '這次買的方案從今天開始',
    askTeacher: '老師方案請寫信到 ' + MAIL + ' 聯絡客服',
    refresh: '請重新整理頁面後再購買',
  });

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  function cloud() { return window.CLOUD && typeof window.CLOUD === 'object' ? window.CLOUD : null; }
  function plans() { return isObj(window.PLANS) ? window.PLANS : null; }

  /* ---------- 純邏輯(tools/test_checkout.js 測) ---------- */

  /* 商品清單(只給畫面用)。sku 跟伺服器價格表同一組,金額取 js/plans-config.js。
     onSale:plans-config 的 stopped 裡沒有的才是 true(停賣的照樣列著,起算說明等邏輯照用;要不要賣看 onSale) */
  function catalog() {
    const P = plans();
    if (!P) return [];
    const ym = P.teacherYearMonths;
    const out = [
      { sku: 'student_month', group: 'student', label: '一個月', amount: P.student.month },
      { sku: 'student_year', group: 'student', label: '一年', amount: P.student.year },
    ];
    [10, 30, 60].forEach(s => {
      out.push({ sku: 'teacher' + s + '_month', group: 'teacher', seats: s, label: s + NB + '位以內 一個月', amount: P.teacher[s] });
      out.push({ sku: 'teacher' + s + '_year', group: 'teacher', seats: s, label: s + NB + '位以內 一年', amount: P.teacher[s] * ym });
    });
    out.push({ sku: 'correction_one', group: 'credits', label: '一篇', amount: P.correction.one });
    out.push({ sku: 'correction_five', group: 'credits', label: '5' + NB + '篇批改服務', amount: P.correction.five });
    out.push({ sku: 'test10', group: 'test', label: '站長測試項目', amount: 10 });
    const stopped = Array.isArray(P.stopped) ? P.stopped : [];
    return out.map(x => Object.assign({}, x, { onSale: stopped.indexOf(x.sku) < 0 }));
  }
  function findItem(sku) { return catalog().find(x => x.sku === sku) || null; }
  /* 這一組有沒有還在賣的商品(全部停賣的組不放購買區) */
  function groupOnSale(group) { return catalog().some(x => x.group === group && x.onSale); }

  const GROUPS = {
    student: { title: '購買學生方案', anchor: 'pricing-student' },
    teacher: { title: '購買老師方案', anchor: 'pricing-teacher' },
    credits: { title: '購買寫作批改', anchor: 'pricing-correction' },
    test: { title: '購買測試項目', anchor: null },
  };

  /* 練習功能已經沒有期限(既有帳號、沒有期限的贈送、站長):買學生方案不會多任何一天 */
  function unlimitedStudent(a) {
    if (!isObj(a)) return false;
    return a.is_owner === true || (a.active === true && a.until === null && ['owner', 'legacy', 'comp'].indexOf(a.source) > -1);
  }
  /* 老師方案沒有期限(既有老師、沒有期限的贈送)時,名額上限是多少:不限 = Infinity,不是無期限 = 0 */
  function noEndSeats(a) {
    if (!isObj(a) || ['legacy', 'comp'].indexOf(a.teacher_source) < 0 || a.teacher_until !== null) return 0;
    return typeof a.seats === 'number' ? a.seats : Infinity;
  }
  /* 這個帳號買得到的老師方案(商品代號)。伺服器的 my_access.plan_starts 有那一級而且是 null = 已經涵蓋,不賣
     (跟 newebpay_begin_checkout 同一個判斷);舊資料庫沒有 plan_starts 時,無期限的只賣名額比現在多的 */
  function teacherSkus(a) {
    const ps = isObj(a) && isObj(a.plan_starts) ? a.plan_starts : null;
    const cap = noEndSeats(a);
    return catalog().filter(x => x.group === 'teacher')
      .filter(x => (ps && ('teacher' + x.seats) in ps) ? ps['teacher' + x.seats] !== null : x.seats > cap)
      .map(x => x.sku);
  }
  function teacherCount() { return catalog().filter(x => x.group === 'teacher').length; }
  function unlimitedTeacher(a) { return teacherCount() > 0 && teacherSkus(a).length === 0; }
  /* 「名額 N 位以內」的 N:沒有期限的那一段的名額(my_access.teacher_no_end_seats)。seats 是目前所有期內方案裡最多的,
     另外買的有期限升級也算在內,不能拿來寫。舊資料庫沒有這個欄位時,只在 seats 以內的方案都不賣時才用 seats */
  function noEndCap(a) {
    if (!isObj(a)) return null;
    if ('teacher_no_end_seats' in a) return typeof a.teacher_no_end_seats === 'number' ? a.teacher_no_end_seats : null;
    if (typeof a.seats !== 'number') return null;
    const sold = teacherSkus(a);
    return catalog().some(x => x.group === 'teacher' && x.seats <= a.seats && sold.indexOf(x.sku) > -1) ? null : a.seats;
  }

  /* 價格頁某一組的購買區要放什麼。o = { signedIn, access };回 { button, note } 或 null(什麼都不放)。
     沒登入時照樣放按鈕(按下去開登入)。老師方案:讀不到使用權、網站擁有者不放;被改成學生的人寫聯絡客服。 */
  function slotFor(group, o) {
    const signedIn = !!(o && o.signedIn === true);
    const a = o && isObj(o.access) ? o.access : null;
    const btn = note => ({ button: true, note: note || null });
    if (group === 'student') {
      if (!signedIn) return btn();
      /* 學生方案自動續訂中:不能另行單次購買,不放按鈕,放 LEGAL.autoBlocked.pricing 那一句並連到「我的」頁(頁面沒有 LEGAL 就整組不放) */
      if (autoActive(a, 'student')) {
        const AB = isObj(window.LEGAL) && isObj(window.LEGAL.autoBlocked) ? window.LEGAL.autoBlocked : null;
        return AB ? { button: false, note: AB.pricing, link: 'me.html' } : null;
      }
      if (unlimitedStudent(a)) return { button: false, note: SAY.freeStudent };
      if (a && a.teacher_active === true && a.is_owner !== true) return btn(SAY.byTeacher);
      if (a && a.active === true && a.source === 'class') return btn(SAY.byClass);
      return btn();
    }
    if (group === 'teacher') {
      if (!signedIn) return btn();
      if (!a || a.is_owner === true) return null;
      if (a.teacher_purchase_allowed === false) return { button: false, note: SAY.askTeacher };
      if (unlimitedTeacher(a)) return { button: false, note: SAY.freeTeacher };
      if (a.teacher_purchase_allowed !== true) return null;
      return teacherSkus(a).length < teacherCount() ? btn(SAY.moreSeats(noEndCap(a))) : btn();
    }
    if (group === 'credits' || group === 'test') return btn();
    return null;
  }

  /* 這種方案(student / teacher)目前有自動續訂中的委託(my_access.auto) */
  function autoActive(a, kind) {
    return isObj(a) && isObj(a.auto) && isObj(a.auto[kind]);
  }

  /* 價格頁要放哪幾組購買區。o = { paidUi, signedIn, access, owner, paytest } */
  function groupsFor(o) {
    const out = [];
    if (!o) return out;
    if (o.paidUi === true) ['student', 'teacher', 'credits'].forEach(g => { if (groupOnSale(g) && slotFor(g, o)) out.push(g); });
    if (o.signedIn === true && o.owner === true && o.paytest === true) out.push('test');
    return out;
  }

  function paytestFlag(search) {
    try { return new URLSearchParams(String(search || '')).get('paytest') === '1'; } catch (e) { return false; }
  }
  /* 藍新付款頁的「返回商店」(ClientBackURL)帶 ?back=1:多半是沒有付款就回來 */
  function backFlag(search) {
    try { return new URLSearchParams(String(search || '')).get('back') === '1'; } catch (e) { return false; }
  }

  /* 「2026/11/30」(台北時間) */
  function fmtDate(v) {
    const t = typeof v === 'number' ? v : Date.parse(v);
    if (!isFinite(t)) return '';
    const d = new Date(t + TZ_MS);
    const two = n => (n < 10 ? '0' : '') + n;
    return d.getUTCFullYear() + '/' + two(d.getUTCMonth() + 1) + '/' + two(d.getUTCDate());
  }

  /* 購買視窗選項下面的起算說明。沒有要說的回 null。
     有 my_access.plan_starts(資料庫 _plan_start 算的,跟入帳同一個算法)就照它:比現在晚就寫接在那天之後;
     今天開始的老師方案是升級(名額比現在期內的多)時不寫:購買視窗的使用期間那一點已經寫了原方案怎麼處理。
     舊資料庫沒有 plan_starts 時照下面的近似算法:
     學生:接在已付或贈送的期間、新帳號試用之後。
     老師:方案還在期內時,買的人數比現在多就從今天開始(原本的不退差額);一樣或比較少就接在現在的方案之後。 */
  function startNote(sku, a) {
    const it = findItem(sku);
    if (!it || !isObj(a)) return null;
    const now = isFinite(Date.parse(a.server_now)) ? Date.parse(a.server_now) : Date.now();
    const after = t => '這次買的方案接在 ' + fmtDate(t) + ' 之後開始。';
    const key = it.group === 'teacher' ? 'teacher' + it.seats : it.group;
    const ps = isObj(a.plan_starts) && typeof a.plan_starts[key] === 'string' ? Date.parse(a.plan_starts[key]) : NaN;
    if (isFinite(ps) && (it.group === 'student' || it.group === 'teacher')) {
      if (ps > now + 1000) return after(ps);
      if (it.group === 'student') return null;
      const upgrade = a.teacher_active === true && typeof a.seats === 'number' && it.seats > a.seats;
      if (!upgrade) return null;
      return a.teacher_source === 'trial' || a.teacher_until === null ? SAY.today : null;
    }
    if (it.group === 'student') {
      const end = Math.max(...[a.paid_through, a.trial_until].map(x => Date.parse(x)).filter(isFinite), -Infinity);
      return end > now ? after(end) : null;
    }
    if (it.group === 'teacher') {
      const end = Date.parse(a.teacher_until);
      if (a.teacher_active === false || !isFinite(end) || end <= now) return null;
      if (typeof a.seats === 'number' && it.seats > a.seats) return a.teacher_source === 'trial' ? SAY.today : null;
      return after(end);
    }
    return null;
  }

  /* 訂單編號:S(正式)/ T(測試)+ 台灣時間 12 碼 + 7 碼大寫英數(newebpay-checkout 的 makeOrderNo) */
  function orderNoOk(s) { return typeof s === 'string' && /^[ST]\d{12}[A-Z0-9]{7}$/.test(s); }

  /* 伺服器回來的付款表單:付款網址只能是藍新的一次付清或定期定額那幾個,而且要跟訂單編號的環境一致。
     一次付清:欄位剛好四個(MerchantID、TradeInfo、TradeSha、Version);定期定額:剛好兩個(MerchantID_、PostData_)。
     網址與欄位組要對得上,混在一起一律不收 */
  function validResponse(r) {
    if (!isObj(r) || !orderNoOk(r.order_no) || !isObj(r.fields)) return null;
    const env = r.order_no.charAt(0);
    const f = r.fields;
    const keys = Object.keys(f);
    if (r.action === PERIOD_GATEWAYS[env]) {
      if (keys.length !== PERIOD_KEYS.length || !PERIOD_KEYS.every(k => typeof f[k] === 'string')) return null;
      if (!/^[A-Za-z0-9]{1,15}$/.test(f.MerchantID_) || !/^[0-9a-f]+$/i.test(f.PostData_) || f.PostData_.length % 2 !== 0) return null;
      return { action: r.action, order_no: r.order_no, fields: { MerchantID_: f.MerchantID_, PostData_: f.PostData_ } };
    }
    if (r.action !== GATEWAYS[env]) return null;
    if (keys.length !== FIELD_KEYS.length || !FIELD_KEYS.every(k => typeof f[k] === 'string')) return null;
    if (!/^[A-Za-z0-9]{1,15}$/.test(f.MerchantID) || !/^[0-9a-f]+$/i.test(f.TradeInfo) || f.TradeInfo.length % 2 !== 0
      || !/^[0-9A-F]{64}$/.test(f.TradeSha) || !/^\d+(\.\d+)?$/.test(f.Version)) return null;
    return { action: r.action, order_no: r.order_no, fields: { MerchantID: f.MerchantID, TradeInfo: f.TradeInfo, TradeSha: f.TradeSha, Version: f.Version } };
  }

  function rememberOrder(o, now) {
    if (!orderNoOk(o)) return;
    try { sessionStorage.setItem(LAST_KEY, JSON.stringify({ o, at: typeof now === 'number' ? now : Date.now() })); } catch (e) { /* 存不進去:結果頁改請使用者到「我的」頁看 */ }
  }
  function lastOrder(now) {
    try {
      const v = JSON.parse(sessionStorage.getItem(LAST_KEY));
      const t = typeof now === 'number' ? now : Date.now();
      if (isObj(v) && orderNoOk(v.o) && typeof v.at === 'number' && t - v.at >= 0 && t - v.at <= LAST_MS) return v.o;
    } catch (e) { /* 讀不到就當沒有 */ }
    return null;
  }
  /* 付款結果頁要查哪一筆:網址的 ?o=(驗過藍新簽章才會帶)優先,沒有或格式不對就用這個分頁剛建的那筆 */
  function orderFromPage(search, now) {
    let o = null;
    try { o = new URLSearchParams(String(search || '')).get('o'); } catch (e) { o = null; }
    return orderNoOk(o) ? o : lastOrder(now);
  }

  /* my_checkout 或 my_billing 的一筆 → 狀態。
     - 站長的 test10 不開通任何東西,一律是 test。
     - my_checkout 的 applied 是 false:錢收到了但沒有開通(要站長處理)。
     - my_billing 退回來的(via billing)看不出有沒有開通,已付款也只當 slow,不寫「付款成功」。 */
  function resultOf(row) {
    if (!isObj(row)) return { state: 'missing' };
    const s = row.status;
    if (s === 'paid') {
      if (row.via === 'billing') return { state: 'slow', row };
      if (row.sku === 'test10') return { state: 'test', row };
      return { state: row.applied === false ? 'unapplied' : 'paid', row };
    }
    if (s === 'failed' || s === 'refunded' || s === 'pending') return { state: s, row };
    return { state: 'pending', row };
  }

  function digits(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function money(n) { return 'NT$' + NB + digits(n); }   // 跟價格頁同一個寫法
  /* 期間的寫法跟價格頁一樣:一個月、一年 */
  function period(m) { return m === 1 ? '一個月' : m === 12 ? '一年' : m + NB + '個月'; }
  /* 「學生方案 一個月」「老師方案 30 位以內 一年」(名額的寫法跟價格頁一樣)「寫作批改 5 篇」;站長測試項目照名稱 */
  function itemText(row) {
    if (!isObj(row)) return '';
    if (row.sku === 'test10') return '站長測試項目';
    if (row.item === 'student' && typeof row.months === 'number') return '學生方案 ' + period(row.months);
    if (row.item === 'teacher' && typeof row.months === 'number') return '老師方案 ' + row.seats + NB + '位以內 ' + period(row.months);
    if (row.item === 'credits' && typeof row.credits === 'number') return '寫作批改 ' + row.credits + NB + '篇';
    return '';
  }
  function itemLine(row) {
    const t = itemText(row);
    if (!t) return null;
    return typeof row.amount === 'number' ? t + ' · ' + money(row.amount) : t;
  }
  /* 使用到哪天:期滿時刻是 0 時的寫前一天(屆滿日 24 時);沒載入 js/legal-text.js 的頁面照原本的日期 */
  function endOf(v) { return window.LEGAL && typeof window.LEGAL.endDay === 'function' ? window.LEGAL.endDay(v) : fmtDate(v); }
  /* 付款成功時寫的那一句(舊資料庫沒有解除期限時才用)。my_checkout 的 plan(這次買的那一段)優先:排在後面才開始的寫哪天開始、用到哪天;
     舊資料庫沒有 plan 時看 access(學生看 paid_through,沒有再看 until;老師看 teacher_until) */
  function paidLine(row) {
    if (isObj(row) && row.item === 'credits' && typeof row.credits === 'number') return '已經加入 ' + row.credits + NB + '篇批改。';
    const p = isObj(row) && isObj(row.plan) ? row.plan : null;
    const end = p ? endOf(p.ends_at) : '';
    if (end) {
      const s = Date.parse(p.starts_at), now = Date.parse(row.server_now);
      const later = isFinite(s) && isFinite(now) && s > now + 1000;
      return '已經開通 · ' + (later ? fmtDate(s) + ' 開始 · ' : '') + '使用到 ' + end;
    }
    const a = isObj(row) && isObj(row.access) ? row.access : null;
    let until = '';
    if (a && row.item === 'student') until = endOf(a.paid_through) || endOf(a.until);
    if (a && row.item === 'teacher') until = endOf(a.teacher_until);
    return until ? '已經開通 · 使用到 ' + until : '已經開通';
  }

  /* 付款完成畫面(學生、老師方案,資料庫回了解除期限時):依本站公告的購買前確認事項列出方案、金額、使用期間、訂單編號、
     解除及退款等,字在 js/buy-text.js。說明類的段落標 law(小字);下載條款的連結只對已有固定網址頁的條款版本放。
     舊資料庫回 null(照原本兩行) */
  const VERSION_RE = /^terms-\d{4}-\d{2}-\d{2}$/;
  function doneLines(row) {
    const B = window.BUY_TEXT, L = window.LEGAL;
    if (!B || !L || !isObj(row) || !isObj(row.plan) || typeof row.withdraw_until !== 'string' || (row.item !== 'student' && row.item !== 'teacher')) return null;
    const p = row.plan, auto = row.purchase_mode === 'auto';
    const start = L.startText(p.starts_at), end = L.endDate(p.ends_at), until = L.endDate(row.withdraw_until);
    if (!start || !end || !until) return null;
    /* 接在原方案或試用之後起算(起算比付款晚 1 分鐘以上):解除期限寫「使用期間起算前，或至…」 */
    const queued = Date.parse(p.starts_at) - Date.parse(row.paid_at) > 60e3;
    const law = t => ({ text: t, law: true });
    return [B.info.plan(B.planName(row)), auto ? B.done.amount.auto(row.amount) : B.done.amount.single(row.amount),
      B.done.span(start, end), B.done.order(row.merchant_trade_no || '')]
      .concat(L.withdraw.map(law), auto ? [law(L.withdrawAuto)] : [],
        [queued ? B.done.withdrawQueued(until, start, end) : B.done.withdraw(until, end), law(L.startUse[row.item])],
        auto ? [B.done.auto(nextChargeText(row) || end, row.amount), law(L.cancelEffect)] : [], [L.contact]);
  }
  /* 次期扣款日:資料庫 my_checkout.auto.next_charge_on('2027-01-31')寫成「2027年1月31日」;沒有(舊資料庫)回空字串 */
  function nextChargeText(row) {
    const v = isObj(row) && isObj(row.auto) ? row.auto.next_charge_on : null;
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
    return m ? Number(m[1]) + '年' + Number(m[2]) + '月' + Number(m[3]) + '日' : '';
  }
  function doneLinks(row) {
    const L = window.LEGAL, v = row.consent_version;
    const snaps = L && Array.isArray(L.snapshots) ? L.snapshots : [];
    return typeof v === 'string' && VERSION_RE.test(v) && snaps.indexOf(v) > -1 ? [{ text: window.BUY_TEXT.done.link, href: v + '.html', newTab: true }] : [];
  }
  function paidView(row, line, v) {
    const done = doneLines(row);
    if (!done) return v('付款成功', [line, paidLine(row)], [nextAction(row), ME], 'ok');
    return Object.assign(v(window.BUY_TEXT.done.title, done, [nextAction(row), ME], 'ok'), { links: doneLinks(row), order: false, legal: true });
  }
  /* 已收到付款但沒有開通:「已收到付款，尚未開通」的畫面(沒載入 js/buy-text.js 的舊頁面照原本的字) */
  function unappliedView(line, v) {
    const U = window.BUY_TEXT && window.BUY_TEXT.unapplied;
    if (!U) return v('已收到付款', [line, '開通需要客服處理', '客服會寫信給你', ASK_LINE], [Object.assign({ primary: true }, ME)], 'wait');
    return v(U.title, [line, U.line], [Object.assign({ primary: true }, ME)], 'wait');
  }

  /* 付款結果頁每一種狀態的標題、說明、按鈕(pay-result.js 照這個畫)。
     lines 的每一項是字串,或 { text, law }(說明類,小字);paid 另外可能有 links(新分頁的連結)、order: false(訂單編號已在內文)、legal(條文排法) */
  const HOME = { text: '開始練習', href: 'index.html' };
  const ME = { text: '查看方案與付款', href: 'me.html' };
  const PRICING = { text: '回方案與價格', href: 'pricing.html' };
  /* 付款成功後的主要按鈕照買的項目:老師方案要到教師後台開班拿邀請碼,寫作批改到寫作練習送作文 */
  const NEXT = { teacher: { text: '前往教師後台', href: 'admin.html' }, credits: { text: '前往寫作練習', href: 'writing.html' } };
  function nextAction(row) { return Object.assign({ primary: true }, (isObj(row) && NEXT[row.item]) || HOME); }
  const ASK_LINE = '有問題請寫信到 ' + MAIL + ' 並附上訂單編號';
  function stateView(st) {
    const s = isObj(st) ? st.state : '';
    const row = isObj(st) && isObj(st.row) ? st.row : null;
    const line = row ? itemLine(row) : null;
    const v = (title, lines, actions, tone) => ({ title, lines: lines.filter(Boolean), actions, tone: tone || '' });
    switch (s) {
      case 'checking': return v('查詢付款結果', ['查詢中'], []);
      case 'pending': return v('處理中', [line, '還沒收到藍新金流傳回的付款結果', '這一頁會自動更新'], [], 'wait');
      case 'slow': return v('處理中', [line, st.waited ? '等了 1 分鐘還沒收到付款結果' : '還沒查到開通的結果',
        '刷卡成功後會出現在「我的」頁的方案與付款', ASK_LINE],
        [{ text: '再查一次', retry: true, primary: true }, ME], 'wait');
      case 'paid': return paidView(row, line, v);
      case 'unapplied': return unappliedView(line, v);
      case 'test': return v('測試付款成功', [line, '沒有開通任何東西', '請到藍新後台退款', '再到站長後台記下退款'],
        [{ text: '前往站長後台', href: 'admin.html', primary: true }], 'ok');
      case 'failed': return v('付款沒有完成', [line, '這筆付款沒有成功', '不會開通'], [Object.assign({ primary: true }, PRICING), ME], 'bad');
      case 'cancelled': return v('付款沒有完成', [line, '如果已經刷卡成功', '幾分鐘後會出現在「我的」頁的方案與付款'],
        [Object.assign({ primary: true }, PRICING), ME], 'bad');
      case 'refunded': return v('已退款', [line, '這筆付款已經退款'], [ME]);
      case 'missing': return v('找不到這筆訂單', ['目前登入的帳號查不到這筆訂單', '請確認是付款時用的帳號'], [PRICING]);
      case 'noorder': return v('沒有付款資料', [], [Object.assign({ primary: true }, ME)]);
      case 'login': return v('請先登入', ['請用付款時的帳號登入'], [{ text: '登入', login: true, primary: true }]);
      default: return v('沒辦法查詢', ['這個網站沒有開雲端帳號'], [PRICING]);
    }
  }
  /* 這個狀態之後不會再變(pay-result.js 把焦點移到標題用) */
  function isFinal(state) { return state !== 'checking' && state !== 'pending'; }

  /* 查一筆單:my_checkout;資料庫還沒有這支函式(或呼叫失敗)就退回 my_billing 的付款紀錄找同一個訂單編號,
     找到的那一筆標上 via: 'billing'(看不出有沒有開通)。兩個都失敗才丟錯誤(poll 會再試) */
  async function lookup(o) {
    const C = cloud();
    if (!C) throw new Error('no cloud');
    try {
      const r = await C.myCheckout(o);
      return isObj(r) ? r : null;
    } catch (e) {
      const b = await C.myBilling();
      const pays = isObj(b) && Array.isArray(b.payments) ? b.payments : [];
      const p = pays.find(x => isObj(x) && x.merchant_trade_no === o);
      return p ? Object.assign({}, p, { via: 'billing' }) : null;
    }
  }

  async function refreshAfterPaid(st) {
    if (st.state !== 'paid') return;
    const C = cloud();
    try { if (C && typeof C.refreshAccess === 'function') await C.refreshAccess(); } catch (e) { /* 使用權晚一點更新而已 */ }
  }

  /* 每 3 秒查一次,最多 60 秒。有結果(成功、沒有開通、測試、失敗、已退款、查不到)就停;
     入帳成功時重新查一次使用權(PAID_UI 沒開時 refreshAccess 什麼都不做)。opts.now / opts.wait 給測試換掉時間 */
  async function poll(o, opts) {
    opts = opts || {};
    const now = opts.now || (() => Date.now());
    const wait = opts.wait || (ms => new Promise(r => setTimeout(r, ms)));
    const onState = typeof opts.onState === 'function' ? opts.onState : () => {};
    const start = now();
    for (;;) {
      let st;
      try { st = resultOf(await lookup(o)); } catch (e) { st = { state: 'pending' }; }
      if (FINAL.indexOf(st.state) > -1) {
        await refreshAfterPaid(st);
        onState(st);
        return st;
      }
      if (now() - start + POLL_MS > POLL_LIMIT_MS) {
        const slow = { state: 'slow', row: st.row, waited: true };
        onState(slow);
        return slow;
      }
      onState(st);
      await wait(POLL_MS);
    }
  }

  /* 從藍新付款頁按「返回商店」回來:只查一次,不輪詢。還在處理中(或查不到結果)就當付款沒有完成 */
  async function checkOnce(o) {
    let st;
    try { st = resultOf(await lookup(o)); } catch (e) { st = { state: 'pending' }; }
    if (st.state === 'pending') return { state: 'cancelled', row: st.row };
    await refreshAfterPaid(st);
    return st;
  }

  /* ---------- 送到藍新 ---------- */
  let paying = false;
  function busy() { return paying; }

  function submitForm(action, fields) {
    const form = document.createElement('form');
    form.setAttribute('method', 'post');
    form.setAttribute('action', action);
    form.setAttribute('accept-charset', 'UTF-8');
    /* 欄位照 validResponse 驗過的那一組放 */
    Object.keys(fields).forEach(k => {
      const input = document.createElement('input');
      input.setAttribute('type', 'hidden');
      input.setAttribute('name', k);
      input.setAttribute('value', fields[k]);
      form.append(input);
    });
    document.body.append(form);
    form.submit();
  }

  /* 購買視窗送來的同意:購買方式是 single(自動續訂開放後也可以 auto)、勾選的項目剛好是那一組、條款版本是現在這一版 */
  function agreementOk(ag) {
    const B = window.BUY_TEXT, L = window.LEGAL;
    if (!isObj(ag) || !B || !L || !Array.isArray(ag.consents) || ag.version !== L.version) return false;
    const modes = window.PAID_AUTO_UI === true ? ['single', 'auto'] : ['single'];
    if (modes.indexOf(ag.mode) < 0) return false;
    const want = B.items[ag.mode].slice().sort(), got = ag.consents.slice().sort();
    if (ag.mode === 'auto' && !(Number.isInteger(ag.charge_day) && ag.charge_day >= 1 && ag.charge_day <= 31)) return false;
    return want.length === got.length && want.every((x, i) => x === got[i]);
  }

  /* 建單並整頁送到藍新。agreement = { mode, consents, version }(購買視窗給的)。
     正在送就回 null(連按兩次只建一張單);成功後維持「送出中」直到離開這一頁 */
  async function pay(sku, agreement) {
    if (paying) return null;
    if (!agreementOk(agreement)) throw new Error(SAY.refresh);
    const it = findItem(sku);
    if (!it) throw new Error('找不到這個方案\n請重新整理頁面再試');
    if (!it.onSale) throw new Error('這個方案目前不開放購買');
    const C = cloud();
    if (!C || typeof C.startCheckout !== 'function') throw new Error('這個網站沒有開雲端帳號');
    paying = true;
    try {
      const ag = { mode: agreement.mode, consents: agreement.consents.slice(), version: agreement.version };
      if (agreement.mode === 'auto') ag.charge_day = agreement.charge_day;
      const r = validResponse(await C.startCheckout(sku, ag));
      if (!r) throw new Error('付款資料不完整\n請稍後再試');
      rememberOrder(r.order_no);
      submitForm(r.action, r.fields);
      return r.order_no;
    } catch (e) {
      paying = false;
      throw e;
    }
  }
  function reset() { paying = false; }

  /* ---------- 價格頁畫面 ---------- */
  /* 購買視窗(畫面在 js/buy-dialog.js)。寫作批改復賣時要另寫它的購買文字,現在不開視窗 */
  function buyDialog(group, returnTo) {
    if (document.querySelector('.modal-mask') || group === 'credits' || !GROUPS[group]) return;
    const D = window.BUY_DIALOG;
    if (!D || typeof D.open !== 'function') return;
    const C = cloud();
    const access = C && isObj(C.access) ? C.access : null;
    const allowed = group === 'teacher' ? teacherSkus(access) : null;
    const items = catalog().filter(x => x.group === group && x.onSale && (!allowed || allowed.indexOf(x.sku) > -1));
    if (!items.length) return;
    D.open({ group, title: GROUPS[group].title, items, access, email: (C && C.user && C.user.email) || '', returnTo, pay });
  }

  function openLogin() {
    if (window.PROFILE && typeof window.PROFILE.showLogin === 'function') window.PROFILE.showLogin('login');
    else location.href = 'signup.html?mode=login';
  }

  /* 一組的購買區:說明(有的話)與按鈕(slot.button 是 true 才放)。
     一頁只有一顆實色按鈕:solid 是 false 時用描邊(initPricing 照 solidGroup 選哪一組用實色,其他描邊) */
  function buySlot(group, signedIn, slot, solid) {
    const s = slot || { button: true, note: null };
    const box = h('div', { class: 'pricing-buy' });
    if (s.note && s.link) box.append(linkNote(h('p', { class: 'pricing-buy-note' }), s.note, s.link));
    else if (s.note) box.append(h('p', { class: 'pricing-buy-note' }, s.note));
    if (s.button) {
      const btn = h('button', { class: (solid === false ? 'btn' : 'btn primary') + ' pricing-buy-btn', type: 'button' }, signedIn ? GROUPS[group].title : '登入後購買');
      btn.addEventListener('click', () => { if (signedIn) buyDialog(group, btn); else openLogin(); });
      box.append(btn);
    }
    return box;
  }

  /* 說明句裡的「『我的』頁面」換成連結(LEGAL.autoBlocked.link);找不到那幾個字就整句照文字放 */
  function linkNote(p, text, href) {
    const L = window.LEGAL, key = L && isObj(L.autoBlocked) ? L.autoBlocked.link : '';
    const i = key ? text.indexOf(key) : -1;
    if (i < 0) { p.append(text); return p; }
    p.append(text.slice(0, i), h('a', { href }, key), text.slice(i + key.length));
    return p;
  }

  function place(main, group, signedIn, slot, solid) {
    if (group === 'test') {
      const sec = h('section', { class: 'pricing-plan pricing-test', 'aria-labelledby': 'pricing-test' },
        h('h2', { id: 'pricing-test' }, '站長測試'),
        h('p', null, '只有站長看得到。在正式環境刷 10' + NB + '元確認付款與開通通知正常。刷完到藍新後台退款。'),
        buySlot(group, signedIn, slot, solid));
      /* 放在最後一個方案的後面(寫作批改停賣時價格頁沒有那一段,就放在老師方案後面) */
      const after = document.getElementById('pricing-correction') || document.getElementById('pricing-teacher');
      const anchor = after && after.closest('section');
      if (anchor) anchor.after(sec); else main.append(sec);
      return;
    }
    const head = document.getElementById(GROUPS[group].anchor);
    const sec = head && head.closest('section');
    if (!sec) return;
    const price = sec.querySelector('.pricing-opts, .pricing-table-wrap');
    const el = buySlot(group, signedIn, slot, solid);
    if (price) price.after(el); else sec.append(el);
  }

  async function initPricing() {
    const main = document.querySelector('main.pricing');
    const C = cloud();
    if (!main || !C) return;
    try { await C.ready; } catch (e) { /* 照沒登入處理 */ }
    try { await C.accessReady; } catch (e) { /* 使用權不知道:老師方案不顯示 */ }
    if (window.BUY_DIALOG && typeof window.BUY_DIALOG.seen === 'function') window.BUY_DIALOG.seen(C.access);
    const signedIn = !!C.user;
    const paytest = paytestFlag(location.search);
    const owner = signedIn && paytest ? await C.isOwner() : false;
    const o = { paidUi: window.PAID_UI === true, signedIn, access: C.access, owner, paytest };
    const groups = groupsFor(o);
    const slots = {};
    groups.forEach(g => { slots[g] = slotFor(g, o); });
    const solid = solidGroup(groups, slots, C.access);
    groups.forEach(g => place(main, g, signedIn, slots[g], g === solid));
    if (window.PAID_AUTO_UI === true) placeAutoText(main);
  }

  /* 價格頁的自動續訂文字(只在 PAID_AUTO_UI 打開時):接在各點單次購買的那一句之後。
     字在 js/legal-text.js 的 pricingAuto;頁面沒有載入它(舊的價格頁)或找不到那一句就不放,不中斷價格頁 */
  function placeAutoText(main) {
    const L = window.LEGAL;
    const A = L && isObj(L.pricingAuto) ? L.pricingAuto : null;
    if (!A || typeof L.cancelEffect !== 'string' || typeof L.withdrawAuto !== 'string') return;
    const after = (el, tag, text) => { if (el) el.after(el.className ? h(tag, { class: el.className }, text) : h(tag, null, text)); };
    const find = (sel, text) => Array.from(main.querySelectorAll(sel)).find(x => (x.textContent || '').indexOf(text) > -1) || null;
    Array.from(main.querySelectorAll('p.pricing-mode')).forEach(p => {
      const box = h('p', { class: 'pricing-mode' }, A.mode);
      p.after(box);
      box.after(h('p', { class: 'pricing-mode' }, L.cancelEffect));
    });
    after(find('#pricing-rules ~ ul li, li', '每次購買之使用期間'), 'li', A.period);
    after(find('li', '原方案同時終止'), 'li', A.upgrade);
    after(find('p', '單次購買者，一次付清。'), 'p', A.pay);
    after(find('p', '該期開始使用後終止者'), 'p', L.withdrawAuto);
  }

  /* 一頁只有一顆實色按鈕:老師帳號而老師方案有按鈕時給老師方案;其他照順序給第一個有按鈕的組(學生方案是主打)。
     沒有任何按鈕回 null */
  function solidGroup(groups, slots, access) {
    const has = g => { const s = slots && slots[g]; return !!(s && s.button); };
    const list = Array.isArray(groups) ? groups : [];
    if (isObj(access) && access.is_teacher === true && list.indexOf('teacher') > -1 && has('teacher')) return 'teacher';
    return list.find(has) || null;
  }

  window.CHECKOUT = { catalog, slotFor, groupsFor, teacherSkus, startNote, paytestFlag, backFlag, orderNoOk, validResponse, rememberOrder, lastOrder, orderFromPage,
    resultOf, itemText, stateView, isFinal, lookup, poll, checkOnce, pay, busy, reset, buySlot, buyDialog, solidGroup, placeAutoText };

  /* 從藍新的付款頁按上一頁回來,頁面可能從瀏覽器快取還原:按鈕要能再按 */
  window.addEventListener('pageshow', e => { if (e && e.persisted) reset(); });

  const C = cloud();
  if (C && C.enabled && (window.PAID_UI === true || paytestFlag(location.search))) {
    document.addEventListener('DOMContentLoaded', initPricing);
  }
})();
