/* 題庫取題介面:要題目的程式從這裡拿,不直接讀 window.TOEIC。
   背後接兩種題:現在的靜態題庫(data/part5.js、part6.js、part7.js、listening.js,索引 data/bank-meta.js,tools/merge_data.py 產生),
   與課程題(題目在雲端,索引 data/bank-meta-db.js,tools/bank_meta_db.js 產生;取題與快取在 js/bank-db.js)。
   課程題的索引沒有任何一筆時,每個函式的結果跟只有靜態題庫時一模一樣。
   window.BANK = {
     meta(part)  → 索引陣列(Part 1 到 7;同一個 Part 先是題庫原順序,再來課程題,課程題帶 db: true)。每筆 { id, part, difficulty, category,
                   type, types, size, format, words, canYou, qtypes, speakers, graphic, ptypes },只有該 Part 有的欄位(見 tools/bank_meta.py;
                   qtypes 是 P3、P4、P7 各小題的題型,判不出是 null;speakers 是 P3 人數;graphic 是 P3、P4 有沒有圖表;ptypes 是 P7 各篇文章類型);
                   part('1'–'7')有給就只回那個 Part。回傳的陣列與每筆都凍結。
                   有載 js/bank-db.js 或 js/bank-config.js、卻沒載到 data/bank-meta-db.js 時失敗(不當成沒有課程題)
     get(ids, opt) → 題目陣列,跟 ids 同順序、同長度:P1、P2、P5 是那一題,P3、P4、P6、P7 是整組;題庫裡沒有的 id(例如已淘汰)那一格是 null。
                   回傳複本,改了不影響題庫。id 是 Part 的格式、可是那個 Part 的題庫檔沒載入時整個失敗(不當成沒有這題)。
                   課程題要先 prepare:還沒備好的整個失敗(錯誤的 code 是 'bank_not_ready',ids 列出哪幾題);opt.soft 時那一格是 null。
                   已知下架的課程題是 null
     pick(spec)  → id 陣列:照條件從索引選一個 Part 的題(或組),見下面 pick 的說明
     prepare(ids, opt) → Promise<{ ok, ready, gone, missing, error, detail }>:把 ids 裡的課程題備好(見 js/bank-db.js),一律 resolve
     ready()     → Promise:索引裡有課程題時,先讀停用清單(選題前呼叫);沒有就馬上 resolve
     isDb(id)、gone(id) → 同步:是不是課程題、是不是已知下架
     audioUrl(id)、photoUrl(id) → 音檔、照片的網址;課程題拿不到時是 null(不要交給 Audio 或 img)
   }
   作答紀錄的鍵跟練習頁一樣:drill_p5–p7、listen_p1–p4;題組小題 P6 是「組id:空格號」,P3、P4、P7 是「組id:第幾題(0 起算)」。 */
(function () {
  'use strict';
  const PARTS = ['1', '2', '3', '4', '5', '6', '7'];
  const SINGLE = { '1': true, '2': true, '5': true };
  const RECORD_KEY = { '1': 'listen_p1', '2': 'listen_p2', '3': 'listen_p3', '4': 'listen_p4', '5': 'drill_p5', '6': 'drill_p6', '7': 'drill_p7' };
  const KEY = p => RECORD_KEY[p];
  const ID_PART = /^(?:l([1-4])|p([5-7]))-/;   // 聽力 l1-、閱讀 p5- 開頭
  /* where 的欄位:陣列是「任一符合」;P6 的 type 看各小題(有一題的題型符合就算);qtypes、ptypes 也看各小題(各篇),有一個在 want 裡就算,null 不算。
     level 是題目的級別(D1–D4):課程題有 level 欄位就用它,沒有(含題庫題)照難度換(基礎 D1、中級 D2、進階 D3) */
  const WHERE = {
    difficulty: 'list', category: 'list', type: 'list', format: 'list', size: 'list', maxWords: 'number', canYou: 'boolean', level: 'list',
    qtypes: 'list', speakers: 'list', graphic: 'boolean', ptypes: 'list',
  };
  const ROW_LISTS = { qtypes: true, ptypes: true };
  const LEVEL_OF = { 基礎: 'D1', 中級: 'D2', 進階: 'D3' };
  const ORDERS = ['fresh', 'random', 'listed'];

  function partOfId(id) {
    const m = ID_PART.exec(id);
    return m ? m[1] || m[2] : null;
  }

  /* 題庫檔:這個 Part 的陣列;沒載入回 null */
  function bankOf(part) {
    const T = window.TOEIC || {};
    const L = T.listening || {};
    const list = { '1': L.p1, '2': L.p2, '3': L.p3, '4': L.p4, '5': T.part5, '6': T.part6, '7': T.part7 }[part];
    return Array.isArray(list) ? list : null;
  }

  const FULL_ID = /^(l[1-4]|p[5-7])-[a-z0-9][a-z0-9_-]{0,46}$/;   // 雲端題庫的題號格式
  const freezeRow = (r, extra) => Object.freeze(Object.assign({}, r, r.types ? { types: Object.freeze(r.types.slice()) } : {},
    r.ptypes ? { ptypes: Object.freeze(r.ptypes.slice()) } : {}, r.qtypes ? { qtypes: Object.freeze(r.qtypes.slice()) } : {}, extra || {}));
  /* 這一頁要用課程題(載了取題程式或設定):索引一定要在 */
  const wantDb = () => !!(window.BANK_DB || window.BANK_CONFIG);

  /* 課程題的索引:格式不對、跟題庫題號重複、自己重複的丟掉(印錯誤,不丟錯,免得整堂課打不開) */
  function dbRows(base) {
    const D = window.BANK_META_DB;
    if (!D || !Array.isArray(D.items)) {
      if (wantDb()) throw new Error('課程題索引沒有載入(data/bank-meta-db.js)');
      return [];
    }
    if (!D.items.length) return [];
    const seen = new Set(base.map(r => r.id));
    const out = [];
    D.items.forEach(r => {
      const id = r && r.id;
      const ok = typeof id === 'string' && FULL_ID.test(id) && r.part === partOfId(id) && !seen.has(id)
        && (SINGLE[r.part] || (Number.isInteger(r.size) && r.size > 0));
      if (!ok) { console.error('課程題索引有一筆格式不對或跟題庫重複,略過:' + String(id)); return; }
      seen.add(id);
      out.push(freezeRow(r, { db: true }));
    });
    return out;
  }

  let metaCache = null;
  function metaRows() {
    if (metaCache) return metaCache;
    const M = window.BANK_META;
    if (!M || !Array.isArray(M.items)) throw new Error('題目索引沒有載入(data/bank-meta.js)');
    const base = M.items.map(r => freezeRow(r));
    const extra = dbRows(base);
    metaCache = Object.freeze(!extra.length ? base
      : PARTS.reduce((a, p) => a.concat(base.filter(r => r.part === p), extra.filter(r => r.part === p)), []));
    return metaCache;
  }

  /* 課程題的 id → 索引列;索引裡沒有課程題時是 null(而且不需要 data/bank-meta.js) */
  let dbMap = null;
  function dbIndex() {
    const D = window.BANK_META_DB;
    if (!(D && Array.isArray(D.items) && D.items.length) && !wantDb()) return null;
    if (!dbMap) dbMap = new Map(metaRows().filter(r => r.db).map(r => [r.id, r]));
    return dbMap.size ? dbMap : null;
  }
  function isDb(id) {
    try { const m = dbIndex(); return !!(m && m.has(id)); } catch (e) { return false; }
  }
  const DBX = () => window.BANK_DB || null;
  const dbGone = id => { const D = DBX(); return !!(D && D.gone(id)); };
  const dbAllowed = () => !(window.BANK_CONFIG && window.BANK_CONFIG.pickDb === false);

  function checkPart(part) {
    if (PARTS.indexOf(part) < 0) throw new TypeError('part 要是 1 到 7：' + JSON.stringify(part));
  }

  function meta(part) {
    return new Promise(resolve => {
      const rows = metaRows();
      if (part === undefined) { resolve(rows); return; }
      checkPart(String(part));
      resolve(Object.freeze(rows.filter(r => r.part === String(part))));
    });
  }

  const indexes = {};
  function byId(part) {
    if (indexes[part]) return indexes[part];
    const list = bankOf(part);
    if (!list) throw new Error('題庫沒有載入：Part ' + part);
    indexes[part] = new Map(list.map(x => [x.id, x]));
    return indexes[part];
  }

  function get(ids, opt) {
    return new Promise((resolve, reject) => {
      if (!Array.isArray(ids) || ids.some(x => typeof x !== 'string' || !x)) throw new TypeError('ids 要是題目 id 字串的陣列');
      const soft = !!(opt && opt.soft === true);
      const db = dbIndex();
      const notReady = [];
      const out = ids.map(id => {
        if (db && db.has(id)) {
          const D = DBX();
          if (D && D.gone(id)) return null;
          const x = D ? D.cached([id])[0] : null;
          if (!x && !soft) notReady.push(id);
          return x || null;
        }
        const part = partOfId(id);
        const item = part ? byId(part).get(id) : null;
        return item ? JSON.parse(JSON.stringify(item)) : null;
      });
      if (!notReady.length) { resolve(out); return; }
      const e = new Error('題目還沒備好:' + notReady.join('、'));
      e.code = 'bank_not_ready';
      e.ids = notReady;
      reject(e);
    });
  }

  /* 課程題先備好(題庫題直接算備好);一律 resolve */
  function prepare(ids, opt) {
    const fail = (list, why) => { console.error(why); return { ok: false, ready: [], gone: [], missing: list, error: 'failed', detail: null }; };
    return new Promise(resolve => {
      if (!Array.isArray(ids) || ids.some(x => typeof x !== 'string' || !x)) { resolve(fail([], 'prepare 要給題目 id 字串的陣列')); return; }
      const list = ids.filter((x, i) => ids.indexOf(x) === i);
      let db;
      try { db = dbIndex(); } catch (e) { resolve(fail(list, e.message)); return; }
      const mine = list.filter(id => db && db.has(id));
      if (!mine.length) { resolve({ ok: true, ready: list, gone: [], missing: [], error: null, detail: null }); return; }
      const D = DBX();
      if (!D) { resolve(fail(mine, '課程題的取題程式沒有載入(js/bank-db.js)')); return; }
      D.prepare(mine, opt).then(r => {
        const ok = new Set(r.ready);
        resolve(Object.assign({}, r, { ready: list.filter(id => !(db.has(id)) || ok.has(id)) }));
      }, e => resolve(fail(mine, '取題失敗:' + (e && e.message))));
    });
  }
  function ready() {
    const D = DBX();
    return isDbAny() && D ? D.ready() : Promise.resolve();
  }
  function isDbAny() {
    try { return !!dbIndex(); } catch (e) { return false; }
  }
  function mediaUrl(id, kind, plain) {
    if (!isDb(id)) return plain;
    const D = DBX();
    return D ? D[kind](id) : null;
  }

  /* ---------- pick ----------
     spec = {
       part:    '1'–'7'(必填)
       n:       要幾個(P1、P2、P5 是題,其他是組),0 以上的整數(必填)
       where:   { difficulty: [], category: [], type: [], format: [], size: [], maxWords: 225, canYou: false, level: [],
                qtypes: [], speakers: [], graphic: true, ptypes: [] }(選填,見 WHERE)
                沒有該欄位的題不符合那個條件(例如 P6、P7 沒有 difficulty;課程題的 P3、P4、P7 沒帶 qtypes 時,where.qtypes 選不到)
       within:  只從這些 id 裡選(選填)
       exclude: 不選這些 id(選填)
       order:   'fresh'(預設,跟練習頁一樣:沒做過的先,再來答錯過的,最後答對過的,各組內隨機)、'random'、'listed'(題庫順序)
       records: 作答紀錄(drill_p5 那種物件);沒給就讀這個帳號的 store
       random:  回 0–1 的函式,測試用;沒給用 Math.random
       db:      true 才選得到課程題(js/bank-config.js 的 pickDb 是 false、或已知下架的不選);預設不選
     }
     fresh 時同一個狀態裡題庫題排在課程題前面:沒做過的題庫題 → 沒做過的課程題 → 答錯過的題庫題 → 答錯過的課程題 → 答對過的題庫題 → 答對過的課程題,
     課程題只補題庫題不夠的地方(沒有課程題時洗牌用到的亂數跟只有題庫時一樣)
     題組的狀態看各小題的紀錄:有一題沒做過算沒做過;都做過、有一題錯算答錯過;其餘算答對過(跟 js/practice.js 的 pickPool 一樣) */
  function checkSpec(spec) {
    if (!spec || typeof spec !== 'object') throw new TypeError('pick 要給條件物件');
    const part = String(spec.part);
    checkPart(part);
    if (!Number.isInteger(spec.n) || spec.n < 0) throw new TypeError('n 要是 0 以上的整數');
    const where = spec.where || {};
    Object.keys(where).forEach(k => {
      const kind = WHERE[k];
      if (!kind) throw new TypeError('where 沒有這個欄位：' + k);
      const v = where[k];
      const ok = kind === 'list' ? Array.isArray(v) : kind === 'number' ? typeof v === 'number' && v >= 0 : typeof v === 'boolean';
      if (!ok) throw new TypeError('where.' + k + ' 的值不對：' + JSON.stringify(v));
    });
    ['within', 'exclude'].forEach(k => {
      if (spec[k] !== undefined && !Array.isArray(spec[k])) throw new TypeError(k + ' 要是 id 陣列');
    });
    if (spec.order !== undefined && ORDERS.indexOf(spec.order) < 0) throw new TypeError('order 要是 ' + ORDERS.join('、'));
    if (spec.db !== undefined && typeof spec.db !== 'boolean') throw new TypeError('db 要是 true 或 false');
    return part;
  }

  function matches(row, where) {
    return Object.keys(where).every(k => {
      const want = where[k];
      if (k === 'maxWords') return typeof row.words === 'number' && row.words <= want;
      if (k === 'canYou' || k === 'graphic') return typeof row[k] === 'boolean' && row[k] === want;
      if (ROW_LISTS[k]) return Array.isArray(row[k]) && row[k].some(t => t !== null && want.indexOf(t) > -1);
      if (k === 'type' && row.types) return row.types.some(t => want.indexOf(t) > -1);
      if (k === 'level') { const lv = row.level || LEVEL_OF[row.difficulty]; return lv !== undefined && want.indexOf(lv) > -1; }
      return row[k] !== undefined && want.indexOf(row[k]) > -1;
    });
  }

  /* 這一題(組)各小題的紀錄鍵 */
  function recordKeys(row) {
    if (SINGLE[row.part]) return [row.id];
    const keys = [];
    for (let i = 0; i < row.size; i++) keys.push(row.id + ':' + (row.part === '6' ? i + 1 : i));
    return keys;
  }

  function stateOf(row, records) {
    const recs = recordKeys(row).map(k => records[k]);
    if (recs.some(r => !r)) return 'fresh';
    return recs.some(r => !r.ok) ? 'wrong' : 'done';
  }

  function shuffle(arr, rand) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function recordsFor(p, spec) {
    if (spec.records !== undefined) {
      if (!spec.records || typeof spec.records !== 'object') throw new TypeError('records 要是物件');
      return spec.records;
    }
    /* store 是 js/common.js 的;鍵都是練習頁原本就在用的(搬家合併表已經有) */
    return typeof store !== 'undefined' ? store.get(KEY(p), {}) || {} : {};
  }

  function pick(spec) {
    return new Promise(resolve => {
      const part = checkSpec(spec);
      const where = spec.where || {};
      const within = spec.within ? new Set(spec.within) : null;
      const exclude = new Set(spec.exclude || []);
      const rand = typeof spec.random === 'function' ? spec.random : Math.random;
      const useDb = spec.db === true && dbAllowed();
      const rows = metaRows().filter(r => r.part === part && (!r.db || (useDb && !dbGone(r.id))) && (!within || within.has(r.id)) && !exclude.has(r.id) && matches(r, where));
      const order = spec.order || 'fresh';
      let out;
      if (order === 'listed') out = rows;
      else if (order === 'random') out = shuffle(rows, rand);
      else {
        const records = recordsFor(part, spec);
        const groups = { fresh: [[], []], wrong: [[], []], done: [[], []] };
        rows.forEach(r => groups[stateOf(r, records)][r.db ? 1 : 0].push(r));
        out = [].concat(...['fresh', 'wrong', 'done'].map(g => shuffle(groups[g][0], rand).concat(shuffle(groups[g][1], rand))));
      }
      resolve(out.slice(0, spec.n).map(r => r.id));
    });
  }

  window.BANK = Object.freeze({
    meta, get, pick, prepare, ready, isDb, gone: id => isDb(id) && dbGone(id),
    audioUrl: id => mediaUrl(id, 'audioUrl', 'audio/' + id + '.mp3'),
    photoUrl: id => mediaUrl(id, 'photoUrl', 'img/listening/' + id + '.jpg'),
    RECORD_KEY: Object.freeze(Object.assign({}, RECORD_KEY)),
  });
})();
