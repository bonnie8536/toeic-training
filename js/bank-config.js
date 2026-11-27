/* 課程題(js/bank-db.js)的設定。
   mediaBase:課程題的音檔、照片放的位置,以 / 結尾(https:// 開頭,或同網域的 /路徑/;本機測試可以用 http://127.0.0.1:埠/)。
             空白時課程題的音檔、照片一律當作沒有(畫面照現在「找不到音檔」「照片準備中」的樣子)。
   pickDb:   false 時選題一律不選課程題(已經排進課程進度的照常取),出事時不用重產索引就能停。 */
window.BANK_CONFIG = Object.freeze({ mediaBase: '', pickDb: true });
