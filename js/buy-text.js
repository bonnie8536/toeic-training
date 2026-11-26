/* 購買視窗(js/buy-dialog.js)、確認畫面、付款完成畫面(js/checkout.js 的 stateView)要讓使用者看到的條文。
   這裡的字是條文,照本站公告的購買前確認事項逐字寫:公告後改一個字就要換條款版本(js/legal-text.js 的 version 與
   supabase/functions/_shared/products.ts 的 CONSENT_VERSION),tools/test_buy_dialog.js 會逐字比對。
   要代入的值(方案名稱、金額、日期)做成函式參數;日期的寫法用 js/legal-text.js(startText、endDate)。
   標示自動續訂的字只在 window.PAID_AUTO_UI === true 時才會被用到(js/buy-dialog.js 決定)。
   共用的三段(開始使用之說明、解除及退款之說明、終止自動續訂之效果)在 js/legal-text.js,這裡不重寫。
   全部是純函式與字串,不碰畫面。 */
(function () {
  const MAIL = 'rushuplanguage@gmail.com';
  const yen = n => '新臺幣' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '元';
  const f = Object.freeze;

  /* 方案名稱:學生方案;老師方案(學生名額 N 位);站長的 NT$10 測試項目 */
  function planName(it) {
    if (!it || typeof it !== 'object') return '';
    if (it.sku === 'test10') return '站長測試項目';
    if (it.group === 'teacher' || it.item === 'teacher') return '老師方案（學生名額' + (Number(it.seats) || 0) + '位）';
    return '學生方案';
  }

  const info = f({
    plan: name => '方案：' + name,
    fee: f({
      single: amt => '授權使用費：' + yen(amt) + '，一次付清，本站不另收取其他費用。',
      auto: (amt, day) => '授權使用費：每期' + yen(amt) + '。首期於付款時扣款；第二期起，於每月' + day + '日扣款，該月無該日者，於該月末日扣款。本站調整授權使用費者，依服務條款第十八條辦理。本站不另收取其他費用。',
    }),
    /* 使用期間:now 無試用及有效方案;after 接續原方案或試用;trialUp 老師試用中買名額較多的老師方案;upgrade 老師買名額較多的方案;auto 自動續訂 */
    period: f({
      now: () => '使用期間：1個月，自本站完成開通時起算，至次月相當日之24時止。',
      trialUp: () => '使用期間：1個月，自本站完成開通時起算，至次月相當日之24時止。老師方案試用期間同時屆滿，剩餘試用期間不予保留。',
      after: (start, end) => '使用期間：1個月，自' + start + '起算，至' + end + '24時止。原方案之方案契約解除或終止者，依退款政策第十二條第三項提前起算。',
      upgrade: withAuto => '使用期間：1個月，自本站完成開通時起算。原方案之方案契約同時終止，本站應依退款政策第七條計算，返還原方案尚未使用之授權使用費。'
        + (withAuto ? '原方案為自動續訂者，其自動續訂同時終止。' : ''),
      auto: end => '使用期間：每期1個月。首期自首期扣款成功時起算，至' + end + '24時止；其後各期自前一期屆滿時起算。',
    }),
    trialAuto: (until, rest) => '所選方案之試用期間原至' + until + '，尚餘' + rest + '，將於首期起算時提前屆滿，剩餘試用期間不予保留。選擇單次購買者，自試用期間屆滿時起算。',
    rest: (d, hr) => d + '日' + hr + '小時',
    activation: '開通方式：付款完成後於線上開通，不寄送實體商品。',
    renew: f({
      single: '使用期間屆滿，方案契約即告終止，本站不再扣款。',
      auto: '本站於每期扣款日7日前，以電子郵件及『我的』頁面通知扣款日及金額。使用者得隨時於『我的』頁面或以電子郵件寄至' + MAIL + '終止自動續訂。',
    }),
    device: dev => '使用本服務應具備之設備：' + dev + '、能播放音訊及連接網際網路之裝置。',
    payment: f({
      single: '本站僅接受信用卡一次付清。使用者點選『確認並前往付款』後，應於藍新金流之付款頁輸入信用卡資料，本站不取得完整卡號。',
      auto: '本站以信用卡定期定額方式扣款，由藍新金流處理：首期於付款時扣款，第二期以後各期於每期扣款日以同一信用卡扣款。使用者點選『確認並前往付款』後，應於藍新金流之付款頁輸入信用卡資料，本站不取得完整卡號。',
    }),
    links: f([['服務條款', 'terms.html'], ['退款政策', 'refund.html'], ['隱私權政策', 'privacy.html']]),
    /* 排除解除權那一項下方 */
    span: (start, end) => '本期使用期間：' + start + '起至' + end + '24時止',
  });

  /* 應勾選之項目(代號跟 supabase/functions/_shared/products.ts 的 CONSENT_ITEMS 同一組) */
  const consent = f({
    terms: '本人已閱讀並同意服務條款及退款政策，並同意以電子文件作為意思表示之方式。',
    exclusion_single: '本人同意本站於本期使用期間起算時即提供本服務。本人已知悉：使用期間起算後，本人開始使用時起，本期不適用消費者保護法第十九條第一項七日內解除契約之規定；除退款政策第六條、第七條所定情形外，本期授權使用費不予退還，本人得使用至本期屆滿。本期尚未開始使用者，得於本期使用期間屆滿前終止並請求返還本期全部授權使用費。',
    exclusion_auto: '本人同意本站於本期及自動續訂各期之使用期間起算時即提供本服務。本人已知悉：各期使用期間起算後，本人開始使用時起，該期不適用消費者保護法第十九條第一項七日內解除契約之規定；除退款政策第六條、第七條所定情形外，該期授權使用費不予退還，本人得使用至該期屆滿。尚未開始使用之期，得於該期使用期間屆滿前終止並請求返還該期全部授權使用費。',
    auto_renew: (day, amt, start, end) => '本人同意自動續訂：本站於每期使用期間屆滿時，以同一方案為本人購買次期方案，並於每月' + day + '日（該月無該日者，於該月末日）以本人本次付款之信用卡扣繳' + yen(amt) + '，至自動續訂依服務條款終止時止。首期使用期間自' + start + '起至' + end + '24時止。本站於每期扣款日7日前以電子郵件通知。本人得隨時於『我的』頁面或以電子郵件終止自動續訂；終止後，本站不再為本人購買次期方案，終止後仍有扣款者，本站不開通該期方案並全額返還，當期得使用至屆滿。自動續訂各期之解除及退款，適用本人於本畫面勾選之排除七日內解除契約之同意及退款政策第二條、第五條之規定。',
    age_single: '本人已滿18歲；或本人未滿18歲，已取得法定代理人對本次購買之同意。',
    age_auto: '本人已滿18歲；或本人未滿18歲，已取得法定代理人對本次購買及自動續訂各期扣款之同意。',
  });

  const ageNote = f({
    single: '未滿18歲者購買方案，應經法定代理人同意；未經同意者，除有民法第八十三條之情形外，本次購買之方案契約不生效力，本站應依退款政策第六條返還已支付之授權使用費。',
    auto: '未滿18歲者購買方案，應經法定代理人同意；未經同意者，除有民法第八十三條之情形外，本次購買及自動續訂各期之方案契約不生效力，本站應依退款政策第六條返還已支付之授權使用費。',
  });

  const confirm = f({
    title: '訂購內容確認',
    seller: '經營者：衝衝英文　客服信箱：' + MAIL,
    amount: f({
      single: amt => '金額：' + yen(amt),
      auto: (amt, day) => '金額：每期' + yen(amt) + '；首期於付款時扣款，第二期起於每月' + day + '日扣款，該月無該日者，於該月末日扣款。',
    }),
    end: f({
      single: '到期即終止，本站不再扣款。',
      auto: '自動續訂（每月自動扣款）。扣款日7日前以電子郵件通知；得隨時於『我的』頁面或以電子郵件終止。',
    }),
    complaint: '申訴及退款：' + MAIL + '。本站應自接獲申訴之日起15日內妥適處理。',
    version: v => '條款版本：' + v,
    ok: '確認並前往付款',
    back: '返回修改',
    note: '使用者點選『確認並前往付款』後，方案契約成立；方案契約於付款完成時生效。',
  });

  const done = f({
    title: '付款成功',
    amount: f({ single: amt => '金額：' + yen(amt), auto: amt => '本期金額：' + yen(amt) }),
    span: (start, end) => '使用期間：' + start + '起至' + end + '24時止',
    order: no => '訂單編號：' + no,
    withdraw: (until, end) => '本期解除期限：' + until + '24時；本期使用期間屆滿：' + end + '24時。',
    withdrawQueued: (until, start, end) => '本期解除期限：使用期間起算前，或至' + until + '24時；本期使用期間：' + start + '起至' + end + '24時止。',
    auto: (date, amt) => '自動續訂（每月自動扣款）：次期扣款日' + date + '，扣款金額' + yen(amt) + '。扣款日7日前以電子郵件通知。得隨時於『我的』頁面或以電子郵件寄至' + MAIL + '終止自動續訂。',
    link: '下載本次同意之服務條款及退款政策',
  });

  const unapplied = f({
    title: '已收到付款，尚未開通',
    line: '本站未於付款完成後開通所購方案者，使用者得依退款政策第六條請求返還已支付之全部授權使用費，或請求本站開通所購方案或延長使用期間。聯絡信箱：' + MAIL,
  });

  window.BUY_TEXT = f({
    modes: f({ auto: '自動續訂（每月自動扣款）', single: '單次購買（1個月，到期不扣款）' }),
    modeLegend: '購買方式',
    /* 每種購買方式要勾的項目代號(畫面上由上到下的順序);跟 products.ts 的 CONSENT_ITEMS 同一組 */
    items: f({ single: f(['exclusion_single', 'terms', 'age_single']), auto: f(['exclusion_auto', 'terms', 'auto_renew', 'age_auto']) }),
    next: '下一步',
    planName, yen, info, consent, ageNote, confirm, done, unapplied,
  });
})();
