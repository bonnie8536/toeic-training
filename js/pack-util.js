/* 課程引擎(js/pack-core.js)用的純計算:洗牌、難度配比的題數分配、字串雜湊與固定種子的亂數、課表區塊條件換成 BANK.pick 的 where(bankWhereOf)。
   載入時不依賴其他檔、不讀寫儲存;js/pack-core.js 要在這支後面載入。對外是 window.PACK_UTIL。 */
(function (root) {
  'use strict';
  const LV = [1, 2, 3, 4].map((n) => 'D' + n);   // 難度代碼,由低到高

  function shuffle(arr, rand) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  /* 難度配比 → 各級題數(最大餘數法):先取整數部分,剩下的題照小數部分大的先給,一樣時比例大的先、再來級低的先。
     allow 有給時只在這幾級分配(比例照它們之間的相對大小);這幾級的比例都是 0 就全部是 0(呼叫的一方再照借題順序補) */
  function allocate(n, mix, allow) {
    const lv = allow || LV;
    const w = {}, exact = {}, out = {};
    LV.forEach((l) => { out[l] = 0; });
    lv.forEach((l) => { w[l] = Math.max(0, Number(mix && mix[l]) || 0); });
    const sum = lv.reduce((a, l) => a + w[l], 0);
    if (!(sum > 0) || !(n > 0)) return out;
    lv.forEach((l) => { exact[l] = n * w[l] / sum; out[l] = Math.floor(exact[l] + 1e-9); });
    let left = n - lv.reduce((a, l) => a + out[l], 0);
    lv.filter((l) => w[l] > 0).sort((x, y) => (exact[y] - out[y]) - (exact[x] - out[x]) || w[y] - w[x] || LV.indexOf(x) - LV.indexOf(y))
      .forEach((l) => { if (left > 0) { out[l]++; left--; } });
    return out;
  }
  /* 字串的 32 位元雜湊(FNV-1a)與 mulberry32 亂數:同一個種子在每個瀏覽器排出一樣的順序 */
  function hash32(str) {
    let h = 0x811c9dc5;
    const s = String(str);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const LEGACY_OK = ['difficulty', 'category', 'type', 'format', 'maxWordCount', 'canYou'];
  /* 題型篩選(tagFilter)認得的題型代碼(題目索引 qtypes 的值)、P7 文體對到文章類型(索引 ptypes 的寫法)、P7 篇數對到格式 */
  const LIS_TAGS = ['gist', 'speaker_place', 'detail', 'inference', 'problem', 'request', 'next', 'intent', 'graphic'];
  const TAG_CODES = { '3': LIS_TAGS, '4': LIS_TAGS, '7': ['gist', 'detail', 'indicated', 'not', 'inference', 'synonym', 'intent', 'insertion'] };
  const GENRE_PTYPES = { text_chain: ['text message chain', 'text message', 'text_message'], online_chat: ['online chat discussion', 'online chat'] };
  const PASSAGE_FORMAT = { 1: 'single', 2: 'double', 3: 'triple' };

  /* 學習包的 legacyWhere → BANK.pick 的 where;bank.js 篩不了的欄位列在 ignored(不篩,選題結果的 need 會記)。part 是 '1'–'7'。
     select.tagFilter 是 true 時再把 where 的題型條件換成題目索引的欄位(tagWhere);不是 true 時跟沒有題型欄位時逐欄相同 */
  function bankWhereOf(sel, part) {
    const lw = sel.legacyWhere || {}, w = {};
    ['difficulty', 'category', 'type', 'format'].forEach((k) => { if (lw[k]) w[k] = lw[k].slice(); });
    if (lw.maxWordCount) w.maxWords = lw.maxWordCount;
    if (typeof lw.canYou === 'boolean') w.canYou = lw.canYou;
    if (sel.where && sel.where.setSize) w.size = sel.where.setSize.slice();
    const ignored = Object.keys(lw).filter((k) => LEGACY_OK.indexOf(k) < 0);
    if (sel.tagFilter !== true) return { where: w, ignored };
    const t = tagWhere(sel.where || {}, lw, String(part));
    return { where: Object.assign(w, t.where), ignored: ignored.concat(t.ignored) };
  }
  /* where 的題型條件 → 索引欄位:qType → qtypes(該 Part 代碼表裡的值)、P3 speakerCount → speakers、P3 P4 graphic → graphic、
     P7 genre → ptypes(GENRE_PTYPES)、P7 passages → format(legacyWhere 已經寫了 format 就不動)。
     part、level(由 levelMix 管)、setSize(上面已換)、legacyWhere 也寫了的 maxWordCount、canYou 不算;其他(evidenceScope、quote、
     P7 qType cross_text 這類不在代碼表的值、不屬於這個 Part 的條件)篩不了,列在 ignored */
  function tagWhere(wh, lw, part) {
    const w = {}, ignored = [];
    const all = (v, ok) => Array.isArray(v) && v.length > 0 && v.every(ok);
    Object.keys(wh).forEach((k) => {
      const v = wh[k];
      if (k === 'part' || k === 'level' || k === 'setSize') return;
      if (k === 'maxWordCount' && lw.maxWordCount) return;
      if (k === 'canYou' && typeof lw.canYou === 'boolean') return;
      if (k === 'qType' && TAG_CODES[part] && all(v, (x) => TAG_CODES[part].indexOf(x) > -1)) w.qtypes = v.slice();
      else if (k === 'speakerCount' && part === '3' && Array.isArray(v)) w.speakers = v.slice();
      else if (k === 'graphic' && (part === '3' || part === '4') && typeof v === 'boolean') w.graphic = v;
      else if (k === 'genre' && part === '7' && all(v, (x) => !!GENRE_PTYPES[x])) w.ptypes = [].concat(...v.map((x) => GENRE_PTYPES[x]));
      else if (k === 'passages' && part === '7' && all(v, (x) => !!PASSAGE_FORMAT[x])) { if (!lw.format) w.format = v.map((x) => PASSAGE_FORMAT[x]); }
      else ignored.push(k);
    });
    return { where: w, ignored };
  }
  root.PACK_UTIL = Object.freeze({ LV, shuffle, allocate, hash32, mulberry32, LEGACY_OK, TAG_CODES, GENRE_PTYPES, bankWhereOf });
})(typeof globalThis !== 'undefined' ? globalThis : this);
