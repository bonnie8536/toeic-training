/* 付款前後要讓使用者看到的條文與日期寫法(購買視窗、付款完成畫面、「我的」頁、站長後台共用)。
   這裡的字是條文:公告後改一個字就要換 version;退款政策(固定網址頁)、價格頁新版用同一份文字(tools/test_legal.js 會比對)。
   日期一律用臺北時間:
   - periodEnd(起算, 月數):期滿時刻。起算不是 0 時:起算日期加月數(沒有相當日取月底)的次日 0 時;
     剛好 0 時:起算日期加月數,被月底截短的再加一日。跟資料庫的 _period_end 用同一組向量測(tools/fixtures/period_end.json)。
   - startDay、endDay:時刻減 1 毫秒的臺北日期(0 時的算前一日 24 時),寫成「2026/12/26」。
   - startText:法定文字的起算日期時間(「2026年11月26日15時23分」;0 時寫「2026年12月25日24時」)。
   - endDate:法定文字的屆滿日期(「2026年12月26日」,後面接「24時」)。
   全部是純函式:輸入不合法回空字串,不改傳進來的東西。 */
(function () {
  const TZ_MS = 8 * 3600e3;
  const DAY_MS = 864e5;
  const PAGES = Object.freeze({
    reading: '閱讀訓練', practice: '題庫刷題', listening: '聽力訓練', grammar: '文法基礎', vocab: '單字訓練',
    mock: '模擬考', review: '錯題本', dialogue: '對話練習', phonics: '自然發音', writing: '寫作練習',
  });

  function msOf(iso) {
    if (typeof iso !== 'string' || !iso) return NaN;
    const t = Date.parse(iso);
    return isFinite(t) ? t : NaN;
  }
  /* 臺北時間的各欄位 */
  function parts(ms) {
    const d = new Date(ms + TZ_MS);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh: d.getUTCHours(), mi: d.getUTCMinutes(),
      ss: d.getUTCSeconds(), ms: d.getUTCMilliseconds() };
  }
  /* 臺北某一天 0 時的時刻(m 從 1 起算,d 可以超出月底,照日數往後算) */
  function midnight(y, m, d) { return Date.UTC(y, m - 1, d) - TZ_MS; }
  function daysIn(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

  function periodEnd(startIso, months) {
    const t = msOf(startIso);
    if (!isFinite(t) || !Number.isInteger(months) || months < 1 || months > 36) return '';
    const p = parts(t);
    const idx = p.m - 1 + months;
    const ty = p.y + Math.floor(idx / 12), tm = idx % 12 + 1;
    const ed = Math.min(p.d, daysIn(ty, tm));
    const atZero = p.hh === 0 && p.mi === 0 && p.ss === 0 && p.ms === 0;
    const plus = !atZero || ed < p.d ? 1 : 0;
    return new Date(midnight(ty, tm, ed) + plus * DAY_MS).toISOString();
  }

  const two = n => (n < 10 ? '0' : '') + n;
  /* 時刻減 1 毫秒的臺北日期 */
  function dayBefore(iso) { const t = msOf(iso); return isFinite(t) ? parts(t - 1) : null; }
  function endDay(iso) { const p = dayBefore(iso); return p ? p.y + '/' + two(p.m) + '/' + two(p.d) : ''; }
  function startDay(iso) { return endDay(iso); }
  function endDate(iso) { const p = dayBefore(iso); return p ? p.y + '年' + p.m + '月' + p.d + '日' : ''; }
  function startText(iso) {
    const t = msOf(iso);
    if (!isFinite(t)) return '';
    const p = parts(t);
    if (p.hh === 0 && p.mi === 0 && p.ss === 0 && p.ms === 0) return endDate(iso) + '24時';
    return p.y + '年' + p.m + '月' + p.d + '日' + p.hh + '時' + p.mi + '分';
  }
  /* 刪除帳號第一個確認框接在原句後面的字(js/profile.js)。p 是資料庫 my_delete_preview 的回傳:
     { refund_count 尚未開始使用、刪除後要全額退款的期數, refund_total 金額和, used_current 有沒有已開始使用的當期 }。
     格式不對回 null(呼叫的地方當成查不到,不刪);沒有要說的回空字串 */
  function deleteNote(p) {
    if (!p || typeof p !== 'object') return null;
    const n = p.refund_count, amt = p.refund_total, used = p.used_current;
    if (!Number.isInteger(n) || n < 0 || !Number.isInteger(amt) || amt < 0 || typeof used !== 'boolean') return null;
    return (n > 0 ? '尚未開始使用之付費期共' + n + '期，刪除後全額退回原信用卡，共新臺幣' + amt.toLocaleString('en-US')
      + '元，於收到刪除之次日起15日內退款。' : '') + (used ? '已開始使用之當期不予退還，刪除後即無法繼續使用。' : '');
  }
  function pageName(what) { return Object.prototype.hasOwnProperty.call(PAGES, what) ? PAGES[what] : ''; }

  window.LEGAL = Object.freeze({
    /* 條款版本代號(跟 supabase/functions/_shared/products.ts 的 CONSENT_VERSION 一樣) */
    version: 'terms-2026-12-10',
    /* 已經有固定網址頁(<版本代號>.html)的版本;只對這些版本放「下載本次同意之服務條款及退款政策」 */
    snapshots: Object.freeze(['terms-2026-12-10']),
    startUse: Object.freeze({
      student: '開始使用，指使用期間起算後，首次於登入狀態下，自行開啟須購買方案始得使用之練習頁面。開啟付款完成後自動導向之頁面，不屬開始使用。',
      teacher: '開始使用，指使用期間起算後，首次有下列情形之一：班級學生經由本人之老師方案，開啟須購買方案始得使用之頁面；本人於登入狀態下，自行開啟須購買方案始得使用之練習頁面。建立班級或邀請碼、學生加入班級，或開啟付款完成後自動導向之頁面，均不屬開始使用。',
    }),
    withdraw: Object.freeze([
      '使用期間起算前，或使用期間起算日之次日起7日內尚未開始使用者，使用者得以電子郵件寄至rushuplanguage@gmail.com或以書面通知本站解除方案契約，本站應返還全部授權使用費。該期開始使用後，不適用消費者保護法第十九條第一項七日內解除契約之規定。',
      '使用期間起算後尚未開始使用者，得於該期使用期間屆滿前，以『我的』頁面、電子郵件或書面通知本站終止方案契約，本站應返還該期全部授權使用費。',
      '該期開始使用後終止者，除退款政策第六條、第七條所定情形外，該期授權使用費不予退還，使用者得繼續使用至該期使用期間屆滿。',
    ]),
    withdrawAuto: '自動續訂之各期，分別適用前三段。',
    cancelEffect: '終止後，本站不再為使用者購買次期方案；終止後仍有扣款者，本站不開通該期方案，並於知悉之次日起15日內全額返還，使用者無須申請。當期得使用至屆滿。',
    contact: '退款及申訴：rushuplanguage@gmail.com',
    /* 自動續訂(只在 window.PAID_AUTO_UI === true,或已有自動續訂時才會用到)。
       autoNext:付款完成畫面第 6 點(js/buy-text.js 的 done.auto 引用這一支)與「我的」頁的次期扣款資訊 */
    autoNext: (date, amt) => '自動續訂（每月自動扣款）：次期扣款日' + date + '，扣款金額新臺幣' + String(Math.round(Number(amt) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      + '元。扣款日7日前以電子郵件通知。得隨時於『我的』頁面或以電子郵件寄至rushuplanguage@gmail.com終止自動續訂。',
    /* 終止自動續訂畫面:按下終止後的確認文字、按鈕,與終止完成後顯示並以電子郵件寄送的文字(end 是屆滿日期,at 是終止日期時間) */
    cancel: Object.freeze({
      confirm: end => '使用者點選『確認終止』時，自動續訂即告終止。終止後，本站不再為使用者購買次期方案。當期使用期間至' + end + '24時止，使用者得使用至屆滿。終止後仍有扣款者，本站全額返還。',
      ok: '確認終止',
      no: '取消',
      done: (at, end) => '自動續訂已於' + at + '終止。當期使用期間至' + end + '24時止。終止後仍有扣款者，本站不開通該期方案，並於知悉之次日起15日內全額返還，使用者無須申請。',
    }),
    /* 「我的」頁的扣款前通知(次期扣款日 9 日前 0 時起至扣款日 24 時止顯示)。
       date 是扣款日期、start 是次期起算(startText)、end 是次期屆滿日期、at 是當期開始使用的日期時間 */
    preNotice: Object.freeze({
      title: '扣款前通知',
      charge: (date, amt) => '扣款日及扣款金額：' + date + '，新臺幣' + String(Math.round(Number(amt) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '元。',
      span: (start, end) => '次期使用期間：' + start + '起至' + end + '24時止。',
      how: '終止自動續訂之方式：得隨時於本頁點選『終止自動續訂』，或以電子郵件寄至rushuplanguage@gmail.com，通知本站終止自動續訂。',
      used: at => '當期使用情形：已於' + at + '開始使用。',
      unused: '當期使用情形：尚未開始使用。',
    }),
    /* 不能選自動續訂時,購買視窗在選項正下方、價格頁在學生方案購買區顯示的字(「『我的』頁面」連到 me.html) */
    autoBlocked: Object.freeze({
      plan: '請於目前之方案或本站贈送之使用期限屆滿後，再選擇自動續訂。',
      active: '本方案已有自動續訂，請至『我的』頁面查看。',
      pending: '自動續訂付款處理中，請於30分鐘後再試。',
      email: '帳號之電子郵件地址超過50字，請選擇單次購買。',
      paused: '自動續訂暫停受理，請選擇單次購買。',
      other: '本帳號無法選擇自動續訂，請選擇單次購買。',
      pricing: '學生方案自動續訂中，請至『我的』頁面管理。',
      link: '『我的』頁面',
    }),
    /* 價格頁的自動續訂文字(各點中標示自動續訂的那一句) */
    pricingAuto: Object.freeze({
      mode: '自動續訂（每月自動扣款）：購買時另行勾選同意者適用；每期金額與首期相同，但依服務條款第十八條調整者，依該條之約定；首期於付款時扣款，第二期起於每月與首期扣款日相當之日扣款，該月無該日者，於該月末日扣款；本站於扣款日7日前以電子郵件通知；使用者得隨時於『我的』頁面或以電子郵件終止自動續訂。',
      period: '自動續訂之首期，自首期扣款成功時起算，所選方案之試用期間於首期起算時提前屆滿，剩餘試用期間不予保留；其後各期自前一期屆滿時起算。尚有未屆滿之同一種方案（含本站贈送之使用期限）者，應於該方案屆滿後始得開始自動續訂；自動續訂尚未終止者，不得就同一種方案另行單次購買。但老師購買學生名額較多之老師方案者，不在此限。',
      upgrade: '原方案為自動續訂者，其自動續訂同時終止。',
      pay: '自動續訂者，首期於付款時以信用卡定期定額方式扣款，第二期以後各期於每期扣款日以同一信用卡扣款。',
    }),
    /* 使用本服務應具備之設備的瀏覽器種類及最低版本(購買視窗、價格頁;跟服務條款第六條同一組瀏覽器) */
    device: 'Google Chrome、Microsoft Edge、Mozilla Firefox或Apple Safari於最近2年內發布之版本',
    periodEnd, startDay, endDay, startText, endDate, pageName, deleteNote,
  });
})();
