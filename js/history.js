/* 學習記錄:兩層。
   第一層是清單:按日期分組,每一列是「一次練習」(分法在 js/history-core.js),點進去是第二層。
   第二層是那一次的每一題:題目、你的答案、答錯時的正解直接列出;點一題再展開四個選項(標出正解與你選的)、解析、重聽那些。
   網址 history.html?g=<那一次的 key>(pushState);瀏覽器上一頁回清單、回到原本的捲動位置,焦點放回剛剛點的那一列。
   清單另外接上程度檢測(placement_v1)、課程前測(tests_v1)、模擬考(mock_history、mock_wrong),都只讀。
   紀錄本身只存 {m,id,c,ok,t},題目內容在這裡依 id 從題庫查回來。
   課程題(題目在雲端,js/bank-db.js):這台的快取有就照題庫題一樣顯示(開頁只讀快取、讀到再重畫);沒有的那一題寫「課程題」,
   學生自己點開那一題才取(點進某一次不取);取不到寫原因,已下架寫「題目已移除」,兩種都不放題目更正紀錄。 */
(function () {
  const root = $('#history-root');
  const T = window.TOEIC || {};
  const LD = T.listening || {};
  const HC = window.HISTORY_CORE;
  const PAGE = 60;
  const isPlain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  /* 題目更正紀錄(data/corrections.json):背景讀一次,讀不到(離線、檔案壞掉)就當沒有,不影響學習記錄。
     已淘汰的題與被更正過的題旁邊加連結到 corrections.html?q=題號(整組淘汰的題組編號也對得到) */
  let CORR = null;
  const corrWaiting = [];
  function corrHit(id) {
    if (!CORR) return null;
    const s = String(id);
    return CORR.find(r => s === r.id || s.indexOf(r.id + ':') === 0) || null;
  }
  function corrSlot(rec, text) {
    const slot = h('div', { class: 'hist-corr' });
    const fill = () => {
      if (!corrHit(rec.id)) return;
      slot.append(h('a', { href: 'corrections.html?q=' + encodeURIComponent(String(rec.id)) }, text));
    };
    if (CORR) fill(); else corrWaiting.push(fill);
    return slot;
  }
  try {
    if (typeof fetch === 'function') {
      Promise.resolve(fetch('data/corrections.json')).then(r => (r && r.ok ? r.json() : null)).then(d => {
        if (!d || !Array.isArray(d.rows)) return;
        CORR = d.rows;
        corrWaiting.splice(0).forEach(f => f());
      }).catch(() => {});
    }
  } catch (e) { /* 沒有 fetch 就沒有更正連結 */ }
  /* 有詳解方塊、可以回報的模組(題號跟 js/report.js 的 key 同一套) */
  const REPORTABLE = { p5: 1, p6: 1, p7: 1, l1: 1, l2: 1, l3: 1, l4: 1, g: 1, r: 1, ph: 1 };

  const BD = window.BANK_DB && typeof window.BANK_DB.prepare === 'function' ? window.BANK_DB : null;
  const DBQ = new Map();   // 讀到的課程題:題號 → 題目
  const byId = (list, id) => (list || []).find(x => x.id === id) || (DBQ.size ? DBQ.get(id) : undefined);
  /* 這一筆是課程題的話回組(或單題)的題號 */
  const DB_M = { p5: 1, p6: 1, p7: 1, l1: 1, l2: 1, l3: 1, l4: 1 };
  function dbSid(rec) {
    if (!BD || !isPlain(rec) || !own(DB_M, rec.m)) return null;
    const sid = String(rec.id).split(':')[0];
    return BD.isDb(sid) ? sid : null;
  }
  function keepDb(ids) { BD.cached(ids).forEach((it, i) => { if (it) DBQ.set(ids[i], it); }); }
  const mediaOf = (id, kind) => (BD ? BD[kind](id) : kind === 'audioUrl' ? 'audio/' + id + '.mp3' : 'img/listening/' + id + '.jpg');
  function setQ(list, id) {
    const [sid, num] = String(id).split(':');
    const set = byId(list, sid);
    if (!set) return null;
    const q = set.questions.find((x, i) => String(x.num !== undefined ? x.num : i) === num);
    return q ? { set, q } : null;
  }

  /* 把一筆紀錄解析成 {stem, options, answer, explanation, extra} */
  function resolve(rec) {
    if (!isPlain(rec)) return null;
    const m = rec.m;
    if (m === 'p5') {
      const q = byId(T.part5, rec.id);
      return q && { stem: q.question, options: q.options, answer: q.answer, explanation: q.explanation, tag: q.category };
    }
    if (m === 'p6') {
      const r = setQ(T.part6, rec.id);
      return r && { stem: '空格 (' + r.q.num + ')' + (r.set.title ? ' · ' + r.set.title : ''), options: r.q.options, answer: r.q.answer, explanation: r.q.explanation };
    }
    if (m === 'p7') {
      const r = setQ(T.part7, rec.id);
      return r && { stem: r.q.q, options: r.q.options, answer: r.q.answer, explanation: r.q.explanation, tag: r.set.title };
    }
    if (m === 'l1' || m === 'l2') {
      const q = byId(LD[m === 'l1' ? 'p1' : 'p2'], rec.id);
      return q && {
        stem: m === 'l1' ? '照片描述題' : (q.question || '應答題'),
        options: q.options, answer: q.answer, explanation: q.explanation, zh: q.transcriptZh,
        photo: m === 'l1' ? mediaOf(q.id, 'photoUrl') : null, audio: q.id,
      };
    }
    if (m === 'l3' || m === 'l4') {
      const [sid, qi] = String(rec.id).split(':');
      const set = byId(LD[m === 'l3' ? 'p3' : 'p4'], sid);
      const q = set && set.questions[Number(qi)];
      return q && { stem: q.q, options: q.options, answer: q.answer, explanation: q.explanation, audio: set.id };
    }
    if (m === 'g') {
      const [uid, qi] = String(rec.id).split(':');
      const u = byId(T.grammar, uid);
      const q = u && u.quiz[Number(qi)];
      return q && { stem: q.q, options: q.options, answer: q.answer, explanation: q.explanation, tag: u.title, link: 'grammar.html?u=' + u.id };
    }
    if (m === 'pn') {
      const [uid, qi] = String(rec.id).split(':');
      const u = byId(T.phonics, uid);
      const q = u && u.quiz[Number(qi)];
      if (!q) return null;
      const slug = w => String(w).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      return {
        stem: q.type === 'listen' ? '聽音選字' : q.q, options: q.options, answer: q.answer, explanation: q.explanation,
        tag: u.title, link: 'phonics.html?u=' + u.id, audio: q.type === 'listen' ? 'ph-' + slug(q.word) : null,
      };
    }
    if (m === 'iv') {
      const v = byId(T.verbs, rec.id);
      return v && {
        stem: v.base + ' ' + v.zh, picked: rec.x, answer: v.past + ' / ' + v.pp,
        explanation: v.note || (v.example ? v.example : null), tag: '三態填空', link: 'grammar.html?ref=verbs',
      };
    }
    if (m === 'r') {
      const [aid, qi] = String(rec.id).split(':');
      const a = byId(T.articles, aid);
      const q = a && a.questions[Number(qi)];
      return q && { stem: q.q, options: q.options, answer: q.answer, explanation: q.explanation, tag: a.title, link: 'reading.html?id=' + a.id };
    }
    if (m === 'tq') {
      const a = byId(T.articles, rec.id);
      return { stem: '單字考題：' + (a ? a.titleZh : rec.id), score: rec.c, n: rec.n, link: a ? 'reading.html?id=' + a.id : null, pickedLabel: '成績：' };
    }
    if (m === 'ph') {
      const p = byId(T.phrases, rec.id);
      return p && { stem: p.quiz.q, options: p.quiz.options, answer: p.quiz.answer, explanation: p.quiz.explanation, tag: p.phrase + ' ' + p.zh };
    }
    if (m === 'vq') {
      return { stem: rec.q || rec.id, options: rec.o || null, answer: rec.a, explanation: null, picked: rec.x,
        pickedLabel: rec.g === 'fall' || rec.g === 'pairs' ? '結果：' : null, flat: rec.g === 'fall' || rec.g === 'pairs' };
    }
    if (m === 'ed') {
      /* 每日練習的句子聽寫:紀錄帶原句 q、打的字 x、對了幾個字 c、總字數 w。
         摘要不放題目那一行(原句就是正解);展開只補重聽 */
      return { stem: rec.q || rec.id, typed: rec.x || '', audio: rec.id,
        short: rec.w ? rec.c + ' / ' + rec.w + ' 字' : undefined };
    }
    return null;
  }

  function fmtTime(t) {
    const d = new Date(t);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function dayLabel(key) {
    const today = HC.dayKey(Date.now()), yest = HC.dayKey(Date.now() - 864e5);
    if (key === today) return '今天 ' + key;
    if (key === yest) return '昨天 ' + key;
    return key;
  }

  /* 空狀態用共用元件(UI.empty);沒載到時退回一行字 */
  function emptyState(opt) {
    if (window.UI && typeof UI.empty === 'function') return UI.empty(opt);
    return h('div', { class: 'q-block' }, opt.text);
  }
  /* 標題前面的圖示(canvas[data-doodle]):頁面上的 canvas 交給 DoodleArt 畫 */
  function paintIcons() {
    if (window.UI && typeof UI.doodle === 'function') UI.doodle(root);
  }

  /* ---------- 狀態、網址 ---------- */
  const S = { filter: 'all', wrongOnly: false, shown: PAGE, g: null, rowEls: new Map() };
  const HS = window.history && typeof window.history.pushState === 'function' ? window.history : null;
  /* 讀鍵:get 是讀 store 的函式,裡面的鍵寫字面值(tools/test_move_core.js 才掃得到、才會檢查有沒有合併規則) */
  const read = (get, fb) => { try { const v = get(); return v === null || v === undefined ? fb : v; } catch (e) { return fb; } };
  function sessions() {
    try {
      return HC.all({ hist: read(() => store.get('hist', []), []), placement: read(() => store.get('placement_v1', null), null),
        tests: read(() => store.get('tests_v1', null), null), mock: read(() => store.get('mock_history', []), []), mockWrong: read(() => store.get('mock_wrong', null), null) });
    } catch (e) { return []; }
  }
  const findSession = (key) => sessions().find(s => s.key === key) || null;
  /* 網址的 g:沒有回 null;格式不對回空字串 */
  function gParam() {
    let v = null;
    try { v = new URLSearchParams(location.search || '').get('g'); } catch (e) { v = null; }
    if (v === null) return null;
    return HC.keyOk(v) ? v : '';
  }
  function replaceUrl(state, url) { if (HS) { try { HS.replaceState(state, '', url); } catch (e) { /* 換不了網址不影響畫面 */ } } }
  const scrollNow = () => (typeof window.scrollY === 'number' ? window.scrollY : 0);
  function scrollToY(y) { if (typeof window.scrollTo === 'function') { try { window.scrollTo(0, y); } catch (e) { /* 不能捲就算了 */ } } }
  /* 捲動由這一頁自己管只限第二層那一筆(清單頁換到別頁再回來,照瀏覽器自己的捲動復原) */
  function manualScroll() { if (HS) { try { HS.scrollRestoration = 'manual'; } catch (e) { /* 舊瀏覽器 */ } } }
  function focusEl(el) { if (el && typeof el.focus === 'function') { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } }

  function enter(s) {
    const y = scrollNow();
    replaceUrl({ hl: 1, y, k: s.key }, 'history.html');
    if (HS) { try { HS.pushState({ hg: s.key, fromList: 1 }, '', 'history.html?g=' + encodeURIComponent(s.key)); manualScroll(); } catch (e) { /* 照樣進去 */ } }
    S.g = s.key;
    render();
    scrollToY(0);
  }
  /* 回清單:從清單點進來的就退一頁(跟瀏覽器的上一頁一樣);直接帶網址進來的就換掉網址、從頭顯示清單 */
  function toList() {
    if (HS && isPlain(HS.state) && HS.state.fromList) { HS.back(); return; }
    replaceUrl(null, 'history.html');
    S.g = null;
    render();
    scrollToY(0);
  }
  function onPop(e) {
    const g = gParam();
    const st = e && isPlain(e.state) ? e.state : null;
    S.g = g && findSession(g) ? g : null;
    if (g !== null && !S.g) replaceUrl(null, 'history.html');
    render();
    if (S.g) { scrollToY(0); return; }
    if (st && typeof st.y === 'number') scrollToY(st.y);
    if (st && typeof st.k === 'string') focusEl(S.rowEls.get(st.k));
  }

  function boot() {
    const g = gParam();
    if (g) S.g = findSession(g) ? g : null;
    if (g !== null && !S.g) replaceUrl(null, 'history.html');
    /* 重新整理時瀏覽器留著原本的 state:fromList 要留(回學習記錄才會退一頁,不會多一個清單) */
    const prev = HS && isPlain(HS.state) && HS.state.hg === S.g ? HS.state : {};
    if (S.g) { replaceUrl(Object.assign({}, prev, { hg: S.g }), 'history.html?g=' + encodeURIComponent(S.g)); manualScroll(); }
    render();
    if (typeof window.addEventListener === 'function') window.addEventListener('popstate', onPop);
    preloadCache();
  }
  /* 課程題:這台的快取有的接上再重畫一次(不向雲端取) */
  function preloadCache() {
    if (!BD) return;
    const ids = [];
    sessions().forEach(s => s.recs.forEach(r => { const sid = dbSid(r); if (sid && ids.indexOf(sid) < 0) ids.push(sid); }));
    if (ids.length) BD.prepare(ids, { cacheOnly: true }).then(() => { const n = DBQ.size; keepDb(ids); if (DBQ.size > n) render(); }, () => {});
  }

  function render() {
    root.replaceChildren();
    const s = S.g ? findSession(S.g) : null;
    document.title = (s ? s.title + ' - ' : '') + '學習記錄 - 衝衝英文';
    if (s) renderSession(s); else { S.g = null; renderList(); }
  }

  /* ---------- 第一層:清單 ---------- */
  function statsBox() {
    const hist = read(() => store.get('hist', []), []);
    const all = (Array.isArray(hist) ? hist : []).filter(r => isPlain(r) && typeof r.t === 'number');
    const now = Date.now();
    const sum = (list) => ({ n: list.length, ok: list.filter(r => r.ok).length });
    const today = sum(all.filter(r => HC.dayKey(r.t) === HC.dayKey(now)));
    const week = sum(all.filter(r => now - r.t < 7 * 864e5));
    const pct = s => s.n ? Math.round(s.ok / s.n * 100) + '%' : '—';
    return h('div', { class: 'hist-stats' },
      h('div', { class: 'stat' }, h('b', null, String(today.n)), h('span', null, '今天作答')),
      h('div', { class: 'stat' }, h('b', null, pct(today)), h('span', null, '今天正確率')),
      h('div', { class: 'stat' }, h('b', null, String(week.n)), h('span', null, '近 7 天作答')),
      h('div', { class: 'stat' }, h('b', null, pct(week)), h('span', null, '近 7 天正確率')));
  }
  function tabsBox() {
    const tabs = h('div', { class: 'hist-tabs' });
    HC.GROUPS.forEach(([k, label]) => {
      tabs.append(h('button', {
        class: 'hist-tab' + (S.filter === k ? ' on' : ''), type: 'button',
        onclick: () => { S.filter = k; S.shown = PAGE; render(); },
      }, label));
    });
    tabs.append(h('button', {
      class: 'hist-tab wrong-only' + (S.wrongOnly ? ' on' : ''), type: 'button',
      'aria-pressed': S.wrongOnly ? 'true' : 'false',
      onclick: () => { S.wrongOnly = !S.wrongOnly; S.shown = PAGE; render(); },
    }, '只看錯的'));
    return tabs;
  }
  function renderList() {
    S.rowEls = new Map();
    root.append(h('div', { class: 'page-head' },
      h('canvas', { class: 'hub-art', 'data-doodle': 'history', 'data-size': '40', 'aria-hidden': 'true' }),
      h('h1', null, '學習記錄')));
    paintIcons();
    const all = sessions();
    if (!all.length) {
      root.append(emptyState({ pose: 'gaze', text: '還沒有作答紀錄', action: { label: '去刷題', href: 'practice.html' } }));
      return;
    }
    root.append(statsBox(), tabsBox());
    const list = all.filter(s => (S.filter === 'all' || s.group === S.filter) && (!S.wrongOnly || s.wrong));
    if (!list.length) {
      root.append(emptyState(S.wrongOnly
        ? { pose: 'sleep', text: '沒有答錯的紀錄' }
        : { pose: 'gaze', text: '還沒有紀錄', action: { label: '去刷題', href: 'practice.html' } }));
      return;
    }
    /* 按日分組 */
    let curDay = null, ul = null;
    list.slice(0, S.shown).forEach(s => {
      const dk = HC.dayKey(s.t);
      if (dk !== curDay) {
        curDay = dk;
        ul = h('ul', { class: 'me-list hist-list' });
        root.append(h('div', { class: 'hist-day' }, h('div', { class: 'hist-day-head' }, dayLabel(dk)), ul));
      }
      ul.append(sessionRow(s));
    });
    if (list.length > S.shown) {
      root.append(h('div', { class: 'drill-nav-btns' },
        h('button', { class: 'btn', type: 'button', onclick: () => { S.shown += PAGE; render(); } }, '載入更早的紀錄 · 還有 ' + (list.length - S.shown) + ' 次')));
    }
    root.append(h('div', { style: 'height:30px' }));
  }
  function sessionRow(s) {
    const a = h('a', {
      class: 'me-row hist-sess', href: 'history.html?g=' + encodeURIComponent(s.key), 'data-g': s.key,
      onclick: (e) => {
        if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.button !== undefined && e.button !== 0))) return;
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        enter(s);
      },
    }, h('span', { class: 'hist-time' }, fmtTime(s.t)), ' ', h('span', { class: 'hist-sess-name' }, s.title), ' ', h('span', { class: 'me-row-val' }, s.val));   // 空白:讀出來不黏在一起
    S.rowEls.set(s.key, a);
    return h('li', s.wrong ? { class: 'wrong' } : null, a);
  }

  /* ---------- 第二層:那一次的每一題 ---------- */
  function renderSession(s) {
    const head = h('h1', { tabindex: '-1' }, s.title);
    const back = h('a', { class: 'unit-back', href: 'history.html', onclick: (e) => { if (e && typeof e.preventDefault === 'function') e.preventDefault(); toList(); } }, '← 回學習記錄');
    root.append(h('div', { class: 'hist-back' }, back), h('div', { class: 'page-head hist-sess-head' }, head),
      h('p', { class: 'hist-sess-meta' }, HC.dayKey(s.t) + ' ' + fmtTime(s.t) + '　' + (s.mock ? '對 ' + s.ok + ' 題' : s.val)));
    if (s.mock) {
      const m = s.mock;
      root.append(h('div', { class: 'hist-stats hist-mock' },
        h('div', { class: 'stat' }, h('b', null, String(m.lScore)), h('span', null, '聽力 ', h('span', { class: 'hist-frac' }, m.lRaw + ' / ' + m.lTotal))),
        h('div', { class: 'stat' }, h('b', null, String(m.rScore)), h('span', null, '閱讀 ', h('span', { class: 'hist-frac' }, m.rRaw + ' / ' + m.rTotal))),
        h('div', { class: 'stat' }, h('b', null, String(m.lScore + m.rScore)), h('span', null, '參考總分'))));
      if (s.recs.length) root.append(h('div', { class: 'hist-day-head' }, '答錯的題'));
    }
    const box = h('div', { class: 'hist-qs' });
    s.recs.forEach(rec => box.append(qRow(rec)));
    root.append(box, h('div', { style: 'height:30px' }));
    focusEl(head);
  }

  const none = (c) => c === -1 || c === undefined || c === null;
  const optText = (opts, i) => '(' + (LETTERS[i] || String(i + 1)) + ') ' + opts[i];
  /* 選擇題類:題目查不到時 c 還是選項,寫字母;其他的 c 不是選項(不規則動詞是對錯) */
  const CHOICE = { p5: 1, p6: 1, p7: 1, l1: 1, l2: 1, l3: 1, l4: 1, g: 1, pn: 1, r: 1, ph: 1 };
  /* 「你的答案」那一行的字;沒有可寫的回 null */
  function ansOf(rec, info) {
    const c = rec.c;
    if (!info && !own(CHOICE, rec.m)) return typeof rec.x === 'string' && rec.x ? rec.x : null;
    if (!info) return none(c) ? '未作答' : Number.isInteger(c) && LETTERS[c] ? LETTERS[c] : String(c);
    if (info.score !== undefined) return info.score + (info.n !== undefined ? ' / ' + info.n : '');
    if (info.typed !== undefined) return info.typed || '未作答';
    if (info.options) {
      if (none(c)) return '未作答';
      return Number.isInteger(c) && info.options[c] !== undefined ? optText(info.options, c) : String(info.picked !== undefined ? info.picked : c);
    }
    if (info.picked !== undefined && info.picked !== null && info.picked !== '') return String(info.picked);
    return none(c) ? '未作答' : String(c);
  }
  /* 答錯時「正解」那一行的字;沒有正解可寫(單字考題、遊戲的結果、找不到題目)回 null */
  function keyOf(rec, info) {
    if (!info || rec.ok || info.score !== undefined || info.pickedLabel) return null;
    if (info.typed !== undefined) return String(info.stem);
    if (info.options) return Number.isInteger(info.answer) && info.options[info.answer] !== undefined ? optText(info.options, info.answer) : null;
    return info.answer !== undefined && info.answer !== null ? String(info.answer) : null;
  }
  /* 一題的摘要:題目(聽寫不放,原句就是正解)、你的答案、答錯時的正解。stemText 給了就用它(題目已移除、課程題) */
  function summary(rec, info, stemText) {
    const main = h('div', { class: 'hist-q-main' });
    const stem = stemText !== undefined ? stemText : info && info.typed === undefined ? String(info.stem) : null;
    if (stem !== null) main.append(h('p', { class: 'hist-stem' }, stem));
    const label = info && info.pickedLabel ? info.pickedLabel : '你的答案：';
    const ans = ansOf(rec, info);
    const verdict = h('span', { class: 'hist-verdict ' + (rec.ok ? 'ok' : 'bad') }, rec.ok ? '✓' : '✗');
    main.append(h('p', { class: 'hist-ans' }, ans === null ? verdict : [h('span', { class: 'hist-ans-k' }, label), verdict, ' ' + ans],
      info && info.short ? h('span', { class: 'hist-ans-n' }, '　' + info.short) : null));
    const key = keyOf(rec, info);
    if (key !== null) main.append(h('p', { class: 'hist-ans is-key' }, h('span', { class: 'hist-ans-k' }, '正解：'), key));
    return main;
  }
  /* 可展開的一題:整個摘要是按鈕;onOpen 回要放進 body 的東西(或自己放),onClose 收合時呼叫 */
  function expandable(wrap, main, onOpen, onClose) {
    const head = h('div', { class: 'hist-row-head', role: 'button', tabindex: '0', 'aria-expanded': 'false' },
      main, h('span', { class: 'hist-caret', 'aria-hidden': 'true' }, '▾'));
    const body = h('div', { class: 'hist-row-body', style: 'display:none' });
    wrap.append(head, body);
    const toggle = () => {
      const open = body.style.display === 'none';
      if (!open && onClose) onClose(body);
      if (open && !body.childNodes.length) { const x = onOpen(body); if (x) body.append(x); }
      body.style.display = open ? '' : 'none';
      wrap.classList.toggle('open', open);
      head.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    return head;
  }
  function qRow(rec) {
    const r = isPlain(rec) ? rec : { c: undefined, ok: false };
    const info = resolve(r);
    const sid = info ? null : dbSid(r);
    if (sid && !BD.gone(sid)) return dbRow(r, sid);
    const wrap = h('div', { class: 'hist-row hist-q' + (r.ok ? '' : ' wrong') });
    if (!info) {
      wrap.append(h('div', { class: 'hist-row-head is-static' }, summary(r, null, '題目已移除')));
      if (isPlain(rec) && !sid) wrap.append(corrSlot(r, '題目更正紀錄'));   // 已下架的課程題不放
      return wrap;
    }
    /* 翻牌配對、掉落消除:摘要就是全部,不能點開 */
    if (info.flat) { wrap.append(h('div', { class: 'hist-row-head is-static' }, summary(r, info))); return wrap; }
    expandable(wrap, summary(r, info), () => detail(r, info));
    return wrap;
  }

  /* 課程題、這台沒有快取:摘要寫「課程題」;點開才取這一題(題組整組),取到了換成一般的內容 */
  /* 取不到的那一句;retry 是會自己好的(斷線、暫停、逾時、回應不對),後面放「再試一次」。收合再展開會重取 */
  const DB_FAIL = { day_limit: '今天的課程題已到上限，明天再看', hour_limit: '這一小時的課程題已到上限，一小時後再看',
    login: '登入已失效，重新整理後再登入', reload: '連不上網路，重新整理後再看', account: '這個帳號已經在別的分頁登出，重新整理這一頁' };
  const DB_RETRY = { offline: '這一題要連線才看得到', other: '課程題暫時取不到，稍後再看' };
  function dbRow(rec, sid) {
    const wrap = h('div', { class: 'hist-row hist-q' + (rec.ok ? '' : ' wrong') });
    let main = summary(rec, null, '課程題');
    let busy = false, failed = false, body = null;
    const load = () => {
      if (busy) return;
      busy = true;
      failed = false;
      body.replaceChildren(h('p', { class: 'result-note', role: 'status' }, '載入中…'));
      BD.prepare([sid]).then(r => {
        busy = false;
        keepDb([sid]);
        const info = resolve(rec);
        if (info) { const next = summary(rec, info); main.replaceWith(next); main = next; body.replaceChildren(detail(rec, info)); return; }
        if (BD.gone(sid)) { body.replaceChildren(h('p', { class: 'result-note' }, '題目已移除')); return; }
        const code = r && r.error;
        const fixed = DB_FAIL[code];
        failed = true;
        body.replaceChildren(h('p', { class: 'result-note', role: 'status' }, fixed || DB_RETRY[code === 'offline' ? 'offline' : 'other'],
          fixed ? null : h('button', { class: 'btn-text hist-retry', type: 'button', onclick: load }, '再試一次')));
      }, () => { busy = false; });
    };
    expandable(wrap, main, (b) => { body = b; load(); }, (b) => { if (failed && !busy) { failed = false; b.replaceChildren(); } });   // 上次沒取到:收合時清掉,下次展開再取
    return wrap;
  }

  /* 展開的內容:只補摘要沒有的(選項、解析、重聽、照片、逐字稿、出處、更正紀錄);題目、你的答案、正解、成績都在摘要 */
  function detail(rec, info) {
    const box = h('div', null);
    if (info.tag) box.append(h('div', { class: 'hist-tag' }, info.tag));
    if (info.photo) box.append(h('div', { class: 'listen-photo', style: 'max-width:420px' }, h('img', { src: info.photo, alt: '聽力照片', onerror: e => e.target.remove() })));
    if (info.audio) {
      let audio = null;
      box.append(h('div', { class: 'player' },
        h('button', {
          class: 'btn player-btn', type: 'button',
          onclick: () => {
            if (audio) audio.pause();
            const src = mediaOf(info.audio, 'audioUrl');
            if (!src) { box.querySelector('.player-btn').textContent = '找不到音檔'; return; }
            audio = new Audio(src);
            audio.play().catch(() => {});
          },
        }, '▶ 重聽')));
    }
    if (info.score !== undefined) {
      if (info.link) box.append(h('div', { class: 'drill-nav-btns' }, h('a', { class: 'btn', href: info.link }, '再做一次')));
      return box;
    }
    if (info.options) {
      const opts = h('div', { class: 'opts' });
      info.options.forEach((opt, oi) => {
        let cls = 'opt plain';
        if (oi === info.answer) cls = 'opt correct';
        else if (oi === rec.c) cls = 'opt wrong';
        opts.append(h('button', { class: cls, disabled: '' }, h('span', { class: 'letter' }, LETTERS[oi]), h('span', null, opt)));
      });
      box.append(opts);
    }
    if (info.explanation) {
      const ex = h('div', { class: 'explain' }, h('div', null, info.explanation));
      if (window.REPORT && own(REPORTABLE, rec.m)) REPORT.attach(ex, { m: rec.m, id: rec.id, audio: /^l\d$/.test(rec.m) });
      box.append(ex);
    }
    if (info.zh) box.append(h('div', { class: 'transcript-box' }, h('b', null, '逐字稿'), h('div', { class: 'tr-zh' }, info.zh)));
    if (info.link) box.append(h('div', { class: 'drill-nav-btns' }, h('a', { class: 'btn', href: info.link }, '回到出處')));
    if (own(REPORTABLE, rec.m) && !dbSid(rec)) box.append(corrSlot(rec, '這題有更正紀錄'));
    return box;
  }

  boot();   // 放最後:上面的常數(DB_FAIL 那些)都準備好了才畫
})();
