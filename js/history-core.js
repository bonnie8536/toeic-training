/* 學習記錄的分次:把作答紀錄(hist)分成「一次練習」,另外把程度檢測、課程前測、模擬考也轉成同樣的「次」。
   純函式:不碰畫面、不讀寫儲存、不用現在時間;日期用執行環境的當地時間。window.HISTORY_CORE。
   分次的規則:照時間排;相鄰兩筆同一種類、同一個當地日期、相差不超過 30 分鐘就是同一次,中間夾了別種類就斷開。
     種類是 m;m 是 vq 時再看 g(toast、mcq、pairs、fall,其他當「單字遊戲」)。
     單字考題(tq)、翻牌配對、掉落消除一筆就是一局,自成一次。
   一次 = { key, kind, src, label, title, val, t, recs, n, ok, wrong, solo, group, mock? }
     key:第一筆的 t 加種類(同一毫秒同種類的第二次起加 -2、-3);src:hist、pl(程度檢測)、pt(課程前測)、mk(模擬考)。
     recs 是學習記錄格式的紀錄 { m, id, c, ok, t };原本的紀錄物件原樣放進去(壞資料也放,一筆不少)。
   外來資料的格式(只讀):
     placement_v1 { v, runs: [{ at(ISO), end, items: [[科, 題目 key, 選項或 null, 對錯 1/0, 秒數]] }] }
     tests_v1     { t1: { pre: { at(秒), items: [[題 id, 小題, 選項(-1 沒作答), 對錯]] } } }
     mock_history [{ d(ISO), size, lRaw, lTotal, rRaw, rTotal, lScore, rScore }]
     mock_wrong   { 題目 key: { c, ok, t } }:ok 是 false、t 跟那一場的 d 同一毫秒的,才算那一場答錯的題;
                  對得回的題數不等於那一場答錯的題數就整份不列(只列成績) */
(function (root) {
  'use strict';

  const GAP_MS = 30 * 60 * 1000;
  const fz = Object.freeze;
  const MOD = fz({
    p5: fz({ label: 'Part 5', group: 'drill' }),
    p6: fz({ label: 'Part 6', group: 'drill' }),
    p7: fz({ label: 'Part 7', group: 'drill' }),
    l1: fz({ label: '聽力 P1', group: 'listen' }),
    l2: fz({ label: '聽力 P2', group: 'listen' }),
    l3: fz({ label: '聽力 P3', group: 'listen' }),
    l4: fz({ label: '聽力 P4', group: 'listen' }),
    g: fz({ label: '文法', group: 'grammar' }),
    iv: fz({ label: '不規則動詞', group: 'grammar' }),
    pn: fz({ label: '自然發音', group: 'listen' }),
    r: fz({ label: '文章題', group: 'read' }),
    tq: fz({ label: '單字考題', group: 'read' }),
    ph: fz({ label: '片語', group: 'vocab' }),
    vq: fz({ label: '單字遊戲', group: 'vocab' }),
    ed: fz({ label: '聽寫', group: 'listen' }),
  });
  const GROUPS = fz([['all', '全部'], ['drill', '刷題'], ['listen', '聽力'], ['grammar', '文法'], ['read', '閱讀'], ['vocab', '單字片語']]);
  const VQ_G = fz({ toast: '記憶吐司', mcq: '單字選擇題', pairs: '翻牌配對', fall: '掉落消除' });
  const OUTSIDE = fz({ pl: '程度檢測', pt: '課程前測', mk: '模擬考' });
  const SOLO = fz({ tq: true, 'vq.pairs': true, 'vq.fall': true });
  const SP = '　';

  const isPlain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const fin = (x) => typeof x === 'number' && isFinite(x);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const tOf = (r) => (isPlain(r) && fin(r.t) ? r.t : 0);
  const pad = (n) => String(n).padStart(2, '0');

  function dayKey(t) {
    const d = new Date(fin(t) ? t : 0);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  /* 種類:壞資料(不是物件、沒有 m)是 '_';MOD 表沒有的 m 前面加 ?(名稱寫代號,不會跟認得的種類、外來的三種撞) */
  function kindOf(r) {
    if (!isPlain(r) || r.m === undefined || r.m === null || r.m === '') return '_';
    const m = String(r.m);
    if (m === 'vq') return typeof r.g === 'string' && own(VQ_G, r.g) ? 'vq.' + r.g : 'vq';
    return own(MOD, m) ? m : '?' + m;
  }
  function labelOf(kind) {
    if (kind.charAt(0) === '?') return kind.slice(1);
    if (own(OUTSIDE, kind)) return OUTSIDE[kind];
    if (kind.indexOf('vq.') === 0) return VQ_G[kind.slice(3)];
    if (own(MOD, kind)) return MOD[kind].label;
    return kind === '_' ? '?' : kind;
  }
  function groupOf(kind) {
    if (own(OUTSIDE, kind)) return 'drill';
    const m = kind.split('.')[0];
    return own(MOD, m) ? MOD[m].group : null;
  }
  /* key 裡的種類:認得的照寫;認不得的 m 只留英數字、前面加 x(不跟認得的撞) */
  function keyKind(kind) {
    if (kind.charAt(0) === '?') return 'x' + (kind.slice(1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 7) || '_');
    return kind;
  }
  const KEY_RE = /^\d{1,15}-[a-z0-9_]{1,8}(\.[a-z]{1,8})?(-[1-9]\d{0,3})?$/;
  function keyOk(s) { return typeof s === 'string' && KEY_RE.test(s); }
  /* 同一毫秒同種類的第二次起加 -2、-3(照排好的順序,所以穩定) */
  function uniqueKeys(list) {
    const seen = new Map();
    return list.map((s) => {
      const n = (seen.get(s.key) || 0) + 1;
      seen.set(s.key, n);
      return n === 1 ? s : Object.assign({}, s, { key: s.key + '-' + n });
    });
  }

  function soloVal(kind, r) {
    if (kind === 'tq') return String(r.c) + (fin(r.n) ? ' / ' + r.n : '');
    return typeof r.x === 'string' && r.x ? r.x : String(r.c);
  }
  function session(kind, src, t, recs, extra) {
    const solo = own(SOLO, kind);
    const ok = recs.filter((r) => isPlain(r) && r.ok === true).length;
    const label = labelOf(kind);
    return Object.assign({
      key: Math.max(0, Math.floor(t)) + '-' + keyKind(kind), kind, src, label, t, recs, n: recs.length, ok,
      wrong: ok < recs.length, solo, group: groupOf(kind),
      title: solo ? label : label + SP + recs.length + ' 題',
      val: solo ? soloVal(kind, recs[0]) : '對 ' + ok + ' 題',
    }, extra || {});
  }

  /* ---------- 學習記錄(hist) ---------- */
  function fromHist(hist) {
    if (!Array.isArray(hist)) return [];
    const list = hist.map((r, i) => ({ r, i, t: tOf(r), k: kindOf(r) }))
      .sort((a, b) => a.t - b.t || a.i - b.i);
    const out = [];
    let cur = null;
    list.forEach((x) => {
      const join = cur && !own(SOLO, x.k) && cur.k === x.k && x.t - cur.last <= GAP_MS && dayKey(x.t) === dayKey(cur.last);
      if (join) { cur.recs.push(x.r); cur.last = x.t; return; }
      cur = { k: x.k, t: x.t, last: x.t, recs: [x.r] };
      out.push(cur);
    });
    return uniqueKeys(out.map((c) => session(c.k, 'hist', c.t, c.recs)));
  }

  /* ---------- 題目 key → 學習記錄的 m ---------- */
  function mOfKey(key) {
    const m = /^([lp])([1-7])[-:]/.exec(String(key || ''));
    if (!m) return null;
    const n = Number(m[2]);
    if (m[1] === 'l' ? n > 4 : n < 5) return null;
    return m[1] + n;
  }
  const PART_ORDER = ['l1', 'l2', 'l3', 'l4', 'p5', 'p6', 'p7'];
  const byPart = (a, b) => PART_ORDER.indexOf(a.m) - PART_ORDER.indexOf(b.m) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const cOf = (c) => (Number.isInteger(c) && c >= 0 ? c : -1);

  /* ---------- 程度檢測(placement_v1) ---------- */
  function fromPlacement(v) {
    const runs = isPlain(v) && Array.isArray(v.runs) ? v.runs : [];
    const out = [];
    runs.forEach((run) => {
      const t = isPlain(run) && typeof run.at === 'string' ? Date.parse(run.at) : NaN;
      if (!fin(t) || !Array.isArray(run.items)) return;
      const recs = [];
      run.items.forEach((it) => {
        const m = Array.isArray(it) && typeof it[1] === 'string' ? mOfKey(it[1]) : null;
        if (m) recs.push({ m, id: it[1], c: cOf(it[2]), ok: it[3] === 1 || it[3] === true, t });
      });
      if (recs.length) out.push(session('pl', 'pl', t, recs));
    });
    return uniqueKeys(out.sort((a, b) => a.t - b.t));
  }

  /* ---------- 課程前測(tests_v1 的各期 pre) ---------- */
  /* 小題號:單題(P1、P2、P5)不用;P6 是空格號;其他題組 1 起算 */
  function idOfSub(m, id, sub) {
    if (m === 'l1' || m === 'l2' || m === 'p5') return id;
    if (!Number.isInteger(sub)) return null;
    if (m === 'p6') return id + ':' + sub;
    return sub >= 1 ? id + ':' + (sub - 1) : null;
  }
  function fromTests(v) {
    if (!isPlain(v)) return [];
    const out = [];
    Object.keys(v).sort().forEach((term) => {
      const pre = /^t\d{1,3}$/.test(term) && isPlain(v[term]) && isPlain(v[term].pre) ? v[term].pre : null;
      if (!pre || !fin(pre.at) || !Array.isArray(pre.items)) return;
      const t = pre.at * 1000, recs = [];
      pre.items.forEach((it) => {
        const m = Array.isArray(it) && typeof it[0] === 'string' ? mOfKey(it[0]) : null;
        const id = m ? idOfSub(m, it[0], it[1]) : null;
        if (id) recs.push({ m, id, c: cOf(it[2]), ok: it[3] === true || it[3] === 1, t });
      });
      if (recs.length) out.push(session('pt', 'pt', t, recs));
    });
    return uniqueKeys(out.sort((a, b) => a.t - b.t));
  }

  /* ---------- 模擬考(mock_history + mock_wrong) ---------- */
  const MOCK_F = ['size', 'lRaw', 'lTotal', 'rRaw', 'rTotal', 'lScore', 'rScore'];
  const num = (x) => (fin(x) ? x : 0);
  function fromMock(hist, wrong) {
    const list = Array.isArray(hist) ? hist : [];
    const w = isPlain(wrong) ? wrong : {};
    const out = [];
    list.forEach((r) => {
      const t = isPlain(r) && typeof r.d === 'string' ? Date.parse(r.d) : NaN;
      if (!fin(t)) return;
      const mock = {};
      MOCK_F.forEach((f) => { mock[f] = f === 'size' ? r.size : num(r[f]); });
      const n = mock.lTotal + mock.rTotal, ok = mock.lRaw + mock.rRaw;
      const hit = Object.keys(w).filter((k) => isPlain(w[k]) && w[k].ok === false && w[k].t === t && mOfKey(k))
        .map((k) => ({ m: mOfKey(k), id: k, c: cOf(w[k].c), ok: false, t })).sort(byPart);
      /* 對得回的題數剛好等於答錯的題數才列;不齊(後來又錯、訂正過、沒作答、舊的場次)就只列成績 */
      const recs = hit.length === n - ok ? hit : [];
      const s = session('mk', 'mk', t, recs, { mock, n, ok, wrong: ok < n });
      out.push(Object.assign(s, { title: s.label + SP + n + ' 題', val: '參考總分 ' + (mock.lScore + mock.rScore) }));
    });
    return uniqueKeys(out.sort((a, b) => a.t - b.t));
  }

  /* ---------- 全部(新的在前) ---------- */
  function all(data) {
    const d = isPlain(data) ? data : {};
    const list = [].concat(fromHist(d.hist), fromPlacement(d.placement), fromTests(d.tests), fromMock(d.mock, d.mockWrong));
    /* 各來源的種類不重疊(認不得的 m 在 key 裡加了 x),合起來 key 不會撞 */
    return list.sort((a, b) => b.t - a.t || (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  }

  root.HISTORY_CORE = fz({
    GAP_MS, MOD, GROUPS, VQ_G,
    dayKey, kindOf, labelOf, keyOk, mOfKey,
    fromHist, fromPlacement, fromTests, fromMock, all,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
