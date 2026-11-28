/* 方案價格(只負責顯示;實際收多少由金流與資料庫記帳決定,伺服器另有自己的價格表)。
   數字要跟 pricing.html 一致,node tools/test_access.js 會比對。
   老師方案是每月價格,年繳收 teacherYearMonths 個月。
   PAID_UI:付費牆上線那天才改成 true。沒開時 js/cloud.js 不呼叫 my_access,畫面維持現在的樣子。
   上線時這支檔案要放在 cloud.js 前面載入,有付費牆、方案狀態或教師後台的頁面才需要。
   stopped:停賣的商品代號(價格照留,舊的付款紀錄照樣顯示)。價格頁不寫、購買視窗不列、不能送出。
   要復賣就從這裡拿掉,同時改伺服器的 STOPPED_SKUS(supabase/functions/_shared/products.ts)並把價格補回 pricing.html;
   node tools/test_newebpay.js、tools/test_access.js 會比對三邊。 */
window.PLANS = {
  student: { month: 199, year: 1990 },
  teacher: { 10: 390, 30: 890, 60: 1490 },
  teacherYearMonths: 10,
  correction: { one: 150, five: 650 },
  stopped: ['student_year', 'teacher10_year', 'teacher30_year', 'teacher60_year', 'correction_one', 'correction_five'],
};
window.PAID_UI = false;
/* PAID_AUTO_UI:購買視窗要不要出現「自動續訂」的選項與文字。自動續訂開放那天才改 true,
   同時改伺服器的 AUTO_RENEW_OPEN(supabase/functions/_shared/products.ts)與資料庫 paid_settings 的 auto_renew_open。 */
window.PAID_AUTO_UI = false;
