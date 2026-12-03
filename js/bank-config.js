/* 課程題(js/bank-db.js)的設定。
   mediaBase:課程題的音檔、照片放的位置,以 / 結尾:另一個網域的 https://…/,或同網域的 /media/ 底下(其他同網域的路徑會進服務工作程式的圖片快取,
             登出後還留在這台,一律當作沒設);本機測試可以用 http://127.0.0.1:埠/(跟網頁同一個網址時也要在 /media/ 底下)。
             檔名要用隨機的字,含題號的路徑一律不用。空白時課程題的音檔、照片一律當作沒有(畫面照現在「找不到音檔」「照片準備中」的樣子)。
   pickDb:   false 時選題一律不選課程題(已經排進課程進度的照常取),出事時不用重產索引就能停。 */
window.BANK_CONFIG = Object.freeze({ mediaBase: 'https://ydzcnnjnfxfmaqbszbgn.supabase.co/storage/v1/object/public/media/', pickDb: true });
