/* 學習記錄:每一次作答的流水帳(hist,雲端同步),按日期分組,
   每筆可展開看題目、四個選項(標出正解與你選的)、解析。
   紀錄本身只存 {m,id,c,ok,t},題目內容在這裡依 id 從題庫查回來。
   課程題(題目在雲端,js/bank-db.js):這台的快取有就照題庫題一樣顯示(開頁只讀快取、讀到再重畫);沒有的那一列寫「課程題」,
   學生自己點開才取(自動展開的最新一筆不取);取不到寫原因,已下架寫「題目已移除」,兩種都不放題目更正紀錄。 */
(function () {
  const root = $('#history-root');
  const T = window.TOEIC || {};
  const LD = T.listening || {};

  const MOD = {
    p5: { label: 'Part 5', group: 'drill' },
    p6: { label: 'Part 6', group: 'drill' },
    p7: { label: 'Part 7', group: 'drill' },
    l1: { label: '聽力 P1', group: 'listen' },
    l2: { label: '聽力 P2', group: 'listen' },
    l3: { label: '聽力 P3', group: 'listen' },
    l4: { label: '聽力 P4', group: 'listen' },
    g: { label: '文法', group: 'grammar' },
    iv: { label: '不規則動詞', group: 'grammar' },
    pn: { label: '自然發音', group: 'listen' },
    r: { label: '文章題', group: 'read' },
    tq: { label: '單字考題', group: 'read' },
    ph: { label: '片語', group: 'vocab' },
    vq: { label: '單字遊戲', group: 'vocab' },
    ed: { label: '聽寫', group: 'listen' },
  };
  const GROUPS = [['all', '全部'], ['drill', '刷題'], ['listen', '聽力'], ['grammar', '文法'], ['read', '閱讀'], ['vocab', '單字片語']];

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
    if (!BD || !DB_M[rec.m]) return null;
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
      return { stem: '單字考題：' + (a ? a.titleZh : rec.id), score: rec.c, n: rec.n, link: a ? 'reading.html?id=' + a.id : null };
    }
    if (m === 'ph') {
      const p = byId(T.phrases, rec.id);
      return p && { stem: p.quiz.q, options: p.quiz.options, answer: p.quiz.answer, explanation: p.quiz.explanation, tag: p.phrase + ' ' + p.zh };
    }
    if (m === 'vq') {
      return { stem: rec.q || rec.id, options: rec.o || null, answer: rec.a, explanation: rec.x !== undefined ? null : null, picked: rec.x, tag: ({ toast: '記憶吐司', pairs: '翻牌配對', mcq: '單字選擇題', fall: '掉落消除' })[rec.g] || '單字遊戲',
        pickedLabel: rec.g === 'fall' || rec.g === 'pairs' ? '結果：' : null };
    }
    if (m === 'ed') {
      /* 每日練習的句子聽寫:紀錄帶原句 q、打的字 x、對了幾個字 c、總字數 w。
         展開後原句只出現一次,下面一行是打的字(不走共用的「你的答案 · 正解」那一行) */
      return { stem: rec.q || rec.id, typed: rec.x || '', audio: rec.id,
        short: rec.w ? rec.c + ' / ' + rec.w + ' 字' : undefined };
    }
    return null;
  }

  function fmtTime(t) {
    const d = new Date(t);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function dayKey(t) {
    const d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dayLabel(key) {
    const today = dayKey(Date.now()), yest = dayKey(Date.now() - 864e5);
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

  let filter = 'all';
  let wrongOnly = false;
  let shown = 150;
  render();
  /* 課程題:這台的快取有的接上再重畫一次(不向雲端取) */
  (() => {
    const ids = [];
    (store.get('hist', []) || []).forEach(r => { const s = r && dbSid(r); if (s && ids.indexOf(s) < 0) ids.push(s); });
    if (ids.length) BD.prepare(ids, { cacheOnly: true }).then(() => { const n = DBQ.size; keepDb(ids); if (DBQ.size > n) render(); }, () => {});
  })();

  function render() {
    document.title = '學習記錄 - 衝衝英文';
    root.innerHTML = '';
    const all = store.get('hist', []).slice().reverse();   // 新的在前
    root.append(h('div', { class: 'page-head' },
      h('canvas', { class: 'hub-art', 'data-doodle': 'history', 'data-size': '40', 'aria-hidden': 'true' }),
      h('h1', null, '學習記錄')));
    paintIcons();

    if (!all.length) {
      root.append(emptyState({ pose: 'gaze', text: '還沒有作答紀錄', action: { label: '去刷題', href: 'practice.html' } }));
      return;
    }

    /* 今日與近 7 天摘要 */
    const now = Date.now();
    const sum = (list) => ({ n: list.length, ok: list.filter(r => r.ok).length });
    const today = sum(all.filter(r => dayKey(r.t) === dayKey(now)));
    const week = sum(all.filter(r => now - r.t < 7 * 864e5));
    const pct = s => s.n ? Math.round(s.ok / s.n * 100) + '%' : '—';
    root.append(h('div', { class: 'hist-stats' },
      h('div', { class: 'stat' }, h('b', null, String(today.n)), h('span', null, '今天作答')),
      h('div', { class: 'stat' }, h('b', null, pct(today)), h('span', null, '今天正確率')),
      h('div', { class: 'stat' }, h('b', null, String(week.n)), h('span', null, '近 7 天作答')),
      h('div', { class: 'stat' }, h('b', null, pct(week)), h('span', null, '近 7 天正確率'))));

    /* 篩選 */
    const tabs = h('div', { class: 'hist-tabs' });
    GROUPS.forEach(([k, label]) => {
      tabs.append(h('button', {
        class: 'hist-tab' + (filter === k ? ' on' : ''), type: 'button',
        onclick: () => { filter = k; shown = 150; render(); },
      }, label));
    });
    tabs.append(h('button', {
      class: 'hist-tab wrong-only' + (wrongOnly ? ' on' : ''), type: 'button',
      'aria-pressed': wrongOnly ? 'true' : 'false',
      onclick: () => { wrongOnly = !wrongOnly; shown = 150; render(); },
    }, '只看錯的'));
    root.append(tabs);

    const list = all.filter(r => (filter === 'all' || (MOD[r.m] || {}).group === filter) && (!wrongOnly || !r.ok));
    if (!list.length) {
      root.append(emptyState(wrongOnly
        ? { pose: 'sleep', text: '沒有答錯的紀錄' }
        : { pose: 'gaze', text: '還沒有紀錄', action: { label: '去刷題', href: 'practice.html' } }));
      return;
    }

    /* 按日分組 */
    let curDay = null, dayBox = null, idx = 0;
    list.slice(0, shown).forEach(rec => {
      const dk = dayKey(rec.t);
      if (dk !== curDay) {
        curDay = dk;
        dayBox = h('div', { class: 'hist-day' }, h('div', { class: 'hist-day-head' }, dayLabel(dk)));
        root.append(dayBox);
      }
      dayBox.append(row(rec, idx === 0));
      idx++;
    });
    if (list.length > shown) {
      root.append(h('div', { class: 'drill-nav-btns' },
        h('button', { class: 'btn', onclick: () => { shown += 150; render(); } }, '載入更早的紀錄 · 還有 ' + (list.length - shown) + ' 筆')));
    }
    root.append(h('div', { style: 'height:30px' }));
  }

  function row(rec, openNow) {
    const mod = MOD[rec.m] || { label: rec.m };
    const info = resolve(rec);
    const sid = info ? null : dbSid(rec);
    if (sid && !BD.gone(sid)) return dbRow(rec, mod, sid);
    const stem = info ? info.stem : '題目已移除';
    const isScore = info && info.score !== undefined;
    const pickedText = !info ? '' : info.short !== undefined ? info.short : isScore ? info.score + ' / ' + info.n
      : info.options ? (rec.c === -1 || rec.c === undefined ? '未作答' : (rec.c >= 0 && info.options[rec.c] !== undefined ? LETTERS[rec.c] : String(info.picked || rec.c)))
      : String(info.picked !== undefined ? info.picked : rec.c);
    const head = h('div', { class: 'hist-row-head', style: info ? null : 'cursor:default' },
      h('span', { class: 'hist-time' }, fmtTime(rec.t)),
      h('span', { class: 'badge cat', style: 'flex:none' }, mod.label),
      h('span', { class: 'hist-stem' }, String(stem).length > 90 ? String(stem).slice(0, 90) + '…' : stem),
      h('span', { class: 'hist-verdict ' + (rec.ok ? 'ok' : 'bad') }, (rec.ok ? '✓ ' : '✗ ') + pickedText),
      info ? h('span', { class: 'hist-caret', 'aria-hidden': 'true' }, '▾') : null);
    const body = h('div', { class: 'hist-row-body', style: 'display:none' });
    const wrap = h('div', { class: 'hist-row' + (rec.ok ? '' : ' wrong') }, head, body);
    if (!info && !sid) wrap.append(corrSlot(rec, '題目更正紀錄'));
    if (info) {
      /* 用 role/tabindex 讓它跟一般的可展開列一樣能用鍵盤操作 */
      head.setAttribute('role', 'button');
      head.setAttribute('tabindex', '0');
      const toggle = () => {
        const open = body.style.display === 'none';
        if (open && !body.childNodes.length) body.append(detail(rec, info));
        body.style.display = open ? '' : 'none';
        wrap.classList.toggle('open', open);
        head.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      head.setAttribute('aria-expanded', 'false');
      head.addEventListener('click', toggle);
      head.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      });
      if (openNow) toggle();   // 最新一筆先打開,不然看不出每列還能展開
    }
    return wrap;
  }

  /* 課程題、這台沒有快取:列上寫「課程題」;點開才取這一題(題組整組),取到了換成一般的內容 */
  /* 取不到的那一句;retry 是會自己好的(斷線、暫停、逾時、回應不對),後面放「再試一次」。收合再展開會重取 */
  const DB_FAIL = { day_limit: '今天的課程題已到上限，明天再看', hour_limit: '這一小時的課程題已到上限，一小時後再看',
    login: '登入已失效，重新整理後再登入', reload: '連不上網路，重新整理後再看', account: '這個帳號已經在別的分頁登出，重新整理這一頁' };
  const DB_RETRY = { offline: '這一題要連線才看得到', other: '課程題暫時取不到，稍後再看' };
  function dbRow(rec, mod, sid) {
    const picked = rec.c === -1 || rec.c === undefined ? '未作答' : Number.isInteger(rec.c) && rec.c >= 0 ? LETTERS[rec.c] : String(rec.c);
    const stem = h('span', { class: 'hist-stem' }, '課程題');
    const head = h('div', { class: 'hist-row-head', role: 'button', tabindex: '0', 'aria-expanded': 'false' },
      h('span', { class: 'hist-time' }, fmtTime(rec.t)), h('span', { class: 'badge cat', style: 'flex:none' }, mod.label), stem,
      h('span', { class: 'hist-verdict ' + (rec.ok ? 'ok' : 'bad') }, (rec.ok ? '✓ ' : '✗ ') + picked),
      h('span', { class: 'hist-caret', 'aria-hidden': 'true' }, '▾'));
    const body = h('div', { class: 'hist-row-body', style: 'display:none' });
    const wrap = h('div', { class: 'hist-row' + (rec.ok ? '' : ' wrong') }, head, body);
    let busy = false, failed = false;
    const load = () => {
      if (busy) return;
      busy = true;
      failed = false;
      body.replaceChildren(h('p', { class: 'result-note', role: 'status' }, '載入中…'));
      BD.prepare([sid]).then(r => {
        busy = false;
        keepDb([sid]);
        const info = resolve(rec);
        if (info) { stem.textContent = String(info.stem).length > 90 ? String(info.stem).slice(0, 90) + '…' : info.stem; body.replaceChildren(detail(rec, info)); return; }
        if (BD.gone(sid)) { body.replaceChildren(h('p', { class: 'result-note' }, '題目已移除')); return; }
        const code = r && r.error;
        const fixed = DB_FAIL[code];
        failed = true;
        body.replaceChildren(h('p', { class: 'result-note', role: 'status' }, fixed || DB_RETRY[code === 'offline' ? 'offline' : 'other'],
          fixed ? null : h('button', { class: 'btn-text hist-retry', type: 'button', onclick: load }, '再試一次')));
      }, () => { busy = false; });
    };
    const toggle = () => {
      const open = body.style.display === 'none';
      if (!open && failed && !busy) { failed = false; body.replaceChildren(); }   // 上次沒取到:收合時清掉,下次展開再取
      if (open && !body.childNodes.length) load();
      body.style.display = open ? '' : 'none';
      wrap.classList.toggle('open', open);
      head.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    return wrap;
  }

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
      box.append(h('p', { class: 'result-note' }, '成績 ' + info.score + ' / ' + info.n),
        info.link ? h('a', { class: 'btn', href: info.link }, '再做一次') : null);
      return box;
    }
    box.append(h('div', { class: 'q-text', style: 'white-space:pre-line' }, info.stem));
    if (info.options) {
      const opts = h('div', { class: 'opts' });
      info.options.forEach((opt, oi) => {
        let cls = 'opt plain';
        if (oi === info.answer) cls = 'opt correct';
        else if (oi === rec.c) cls = 'opt wrong';
        opts.append(h('button', { class: cls, disabled: '' }, h('span', { class: 'letter' }, LETTERS[oi]), h('span', null, opt)));
      });
      box.append(opts);
    } else if (info.typed !== undefined) {
      box.append(h('p', { class: 'result-note' }, info.typed ? '你打的是 ' + info.typed : '這句沒有作答'));
    } else if (info.picked !== undefined) {
      box.append(h('p', { class: 'result-note' }, (info.pickedLabel || '你的答案：') + info.picked +
        (rec.ok || info.answer === undefined || info.answer === null ? '' : ' · 正解：' + info.answer)));
    }
    if (info.explanation) {
      const ex = h('div', { class: 'explain' }, h('div', null, info.explanation));
      if (window.REPORT && REPORTABLE[rec.m]) REPORT.attach(ex, { m: rec.m, id: rec.id, audio: /^l\d$/.test(rec.m) });
      box.append(ex);
    }
    if (info.zh) box.append(h('div', { class: 'transcript-box' }, h('b', null, '逐字稿'), h('div', { class: 'tr-zh' }, info.zh)));
    if (info.link) box.append(h('div', { class: 'drill-nav-btns' }, h('a', { class: 'btn', href: info.link }, '回到出處')));
    if (REPORTABLE[rec.m] && !dbSid(rec)) box.append(corrSlot(rec, '這題有更正紀錄'));
    return box;
  }
})();
