/* 文法基礎:從零開始的文法課。
   四階單元路徑(句子的零件→把句子變化→加長句子→接軌多益),
   一單元=白話講解+例句對照+小試身手;完成打勾,紀錄存 grammar_done(雲端同步):{ 單元id: { ok: 答對數, t: 題數 } },
   課程頁(GRAMMAR.unit)完成的多記 at(完成時間),文法頁寫的格式不變;沒有 at(或是 true、1 這類更舊的寫法)照讀,GRAMMAR.done(id) 整理成同一個樣子。
   課程頁的入口 window.GRAMMAR.unit(el, id, opts)(沒有 #grammar-root 的頁面只開這個入口),見 lessonUnit。 */
(function () {
  const root = $('#grammar-root');
  const UNITS = (window.TOEIC && TOEIC.grammar) || [];

  if (!UNITS.length) {
    if (root) root.append(UI.empty({ pose: 'gaze', text: '文法教材準備中' }));
    return;
  }

  /* 課名「主題：副題」:清單與課內標題只放主題,副題放在課內標題下面一行;沒有冒號就原樣。
     document.title 與 setPageMeta 仍用完整課名(搜尋結果要用) */
  const splitTitle = t => {
    const i = String(t).indexOf('：');
    return i > 0 ? { topic: t.slice(0, i), sub: t.slice(i + 1) } : { topic: String(t), sub: '' };
  };
  const topicOf = t => splitTitle(t).topic;

  const STAGES = {
    a: { name: '第一章 名詞、冠詞與代名詞' },
    b: { name: '第二章 be 動詞與現在時態' },
    c: { name: '第三章 過去與完成時態' },
    d: { name: '第四章 未來與助動詞' },
    e: { name: '第五章 疑問、否定與祈使' },
    f: { name: '第六章 形容詞、副詞與比較' },
    g: { name: '第七章 介系詞、連接詞與子句' },
    h: { name: '第八章 進階句型' },
  };
  const stageOf = u => u.id.charAt(1);

  /* 文法區裡的查表頁:三態表掛在第三章(過去式與過去分詞都在這章教),
     時態總整理是全部章節後面的「總整理」(z)。資料與程式要用到才載入。 */
  const REFS = {
    verbs: {
      stage: 'c', title: '不規則動詞表', tag: '118 個字', meta: '118 個字的三態，可查可測驗',
      files: ['data/verbs.js', 'js/verbs.js'], view: () => window.VERBS_VIEW,
    },
    tenses: {
      stage: 'z', title: '12 時態總整理', tag: '', meta: '一張表看完全部時態，附時間連接詞的搭配',
      files: ['data/tenses.js', 'js/tenses.js'], view: () => window.TENSES_VIEW,
    },
  };
  const refsOf = sk => Object.entries(REFS).filter(([, r]) => r.stage === sk);

  window.GRAMMAR = Object.freeze({ unit: lessonUnit, done: doneOf });
  if (!root) return;   // 課程頁:不畫文法頁,只開上面的入口
  const uid = getParam('u');
  const unit = UNITS.find(x => x.id === uid);
  const ref = getParam('ref') || (getParam('ch') === 'z' ? 'tenses' : null);
  if (unit) renderUnit(unit);
  else if (REFS[ref]) renderRef(ref);
  else renderHome();
  /* 頂欄:不規則動詞表的入口在「練練手感」選單,目前頁的標記從「文法基礎」換到那一項(分組高亮照舊是日常學習) */
  if (!unit && ref === 'verbs') {
    const mark = (a, on) => { if (!a) return; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); };
    mark(document.querySelector('.topnav .nav-menu a[href="grammar.html"]'), false);
    mark(document.querySelector('.topnav .nav-menu a[href="grammar.html?ref=verbs"]'), true);
  }

  /* ================= 左側路徑導引 =================
     八章各一個站點(圓環=完成度);目前這章展開成一串蜿蜒的小圈,一課一顆。
     首頁點站點=切換右側章節(不重載);單元頁點站點=回首頁並定位到該章。 */
  function widen() {
    const m = root.closest('main');
    if (m) { m.classList.remove('container-narrow'); m.classList.add('container'); }
  }

  function buildRail(activeStage, currentId, onPickStage, currentRef) {
    const done = store.get('grammar_done', {});
    /* 列表頁(能切章、會傳 onPickStage)的導覽列建立時就帶 data-nosnippet:裡面只有章號、課號和「名詞、冠詞與代名詞 0 / 12」,
       不給 Google 搜尋結果當摘要;nav 不能掛這個屬性,所以掛在裡面兩塊 div 上。單元頁、查表頁不帶 */
    const stations = h('div', { class: 'gx-stations', 'data-nosnippet': onPickStage ? '' : null });
    const pathWrap = h('div', { class: 'gx-pathwrap', 'data-nosnippet': onPickStage ? '' : null });
    const rail = h('nav', { class: 'gx-rail', 'aria-label': '章與課' }, stations, pathWrap);
    const OFFS = [0, 16, 28, 16, 0, -16, -28, -16];
    Object.entries(STAGES).forEach(([sk, sd], si) => {
      const list = UNITS.filter(u => stageOf(u) === sk);
      if (!list.length) return;
      const doneN = list.filter(u => done[u.id]).length;
      const pct = Math.round(doneN / list.length * 100);
      const active = sk === activeStage;
      stations.append(h(onPickStage ? 'button' : 'a', {
        class: 'gx-station' + (active ? ' on' : '') + (doneN === list.length ? ' full' : ''),
        type: onPickStage ? 'button' : null,
        href: onPickStage ? null : 'grammar.html?ch=' + sk,
        title: sd.name + '（' + doneN + ' / ' + list.length + '）',
        onclick: onPickStage ? () => onPickStage(sk) : null,
      },
        h('span', { class: 'gx-ring', style: 'background:conic-gradient(var(--ok) ' + pct + '%, var(--line) 0)' },
          h('span', null, String(si + 1)))));
      if (!active) return;
      const path = h('div', { class: 'gx-path' });
      const nextId = (list.find(u => !done[u.id]) || {}).id;
      list.forEach((u, i) => {
        path.append(h('a', {
          class: 'gx-node' + (done[u.id] ? ' done' : '') + (u.id === currentId ? ' cur' : '') +
            (!currentId && !currentRef && u.id === nextId ? ' next' : ''),
          href: 'grammar.html?u=' + u.id,
          title: (i + 1) + '. ' + topicOf(u.title),
          style: 'transform:translateX(' + OFFS[i % OFFS.length] + 'px)',
        }, String(i + 1)));
      });
      refsOf(sk).forEach(([k, r]) => path.append(h('a', {
        class: 'gx-node gx-node-ref' + (currentRef === k ? ' cur' : ''),
        href: 'grammar.html?ref=' + k, title: r.title,
      }, '表')));
      pathWrap.append(
        h('div', { class: 'gx-path-title' }, h('b', null, sd.name.replace(/^第.章\s*/, '')), h('i', null, doneN + ' / ' + list.length)),
        path);
    });
    /* 全部章節之後的「總整理」 */
    const sumOn = activeStage === 'z';
    stations.append(h('a', {
      class: 'gx-station gx-station-sum' + (sumOn ? ' on' : ''),
      href: 'grammar.html?ref=tenses', title: '總整理',
    }, h('span', { class: 'gx-ring' }, h('span', null, '總'))));
    if (sumOn) {
      const path = h('div', { class: 'gx-path' });
      refsOf('z').forEach(([k, r]) => path.append(h('a', {
        class: 'gx-node gx-node-ref' + (currentRef === k ? ' cur' : ''),
        href: 'grammar.html?ref=' + k, title: r.title,
      }, '表')));
      pathWrap.append(h('div', { class: 'gx-path-title' }, h('b', null, '總整理'), h('i', null, '學完全部章節再看')), path);
    }

    /* 讓目前這一課(或下一課)落在路徑欄中間 */
    setTimeout(() => {
      /* 手機版章節是一橫排:把目前這一章(或總整理)捲到看得到 */
      const st = stations.querySelector('.gx-station.on');
      if (st && stations.scrollWidth > stations.clientWidth) stations.scrollLeft = st.offsetLeft - stations.clientWidth / 2;
      const n = pathWrap.querySelector('.gx-node.cur') || pathWrap.querySelector('.gx-node.next');
      if (!n) return;
      if (pathWrap.scrollHeight > pathWrap.clientHeight) pathWrap.scrollTop = n.offsetTop - pathWrap.clientHeight / 2;
      if (pathWrap.scrollWidth > pathWrap.clientWidth) pathWrap.scrollLeft = n.offsetLeft - pathWrap.clientWidth / 2;
    }, 0);
    return rail;
  }

  /* ================= 首頁 ================= */
  function renderHome() {
    document.title = '文法基礎 - 衝衝英文';
    setPageMeta('');
    widen();
    const done = store.get('grammar_done', {});
    const todo = UNITS.find(u => !done[u.id]) || null;
    let stage = getParam('ch');
    if (!STAGES[stage]) stage = todo ? stageOf(todo) : 'a';
    const layout = h('div', { class: 'gx-layout has-head' });   // 標題在路徑前面(css .gx-layout.has-head)
    root.append(layout);
    draw();

    function draw() {
      layout.innerHTML = '';
      const list = UNITS.filter(u => stageOf(u) === stage);
      const doneN = list.filter(u => done[u.id]).length;
      /* 課程清單包在 data-nosnippet 裡(建立時就帶,不事後加):Google 搜尋結果的摘要不拿課名清單,改用頁面說明 */
      const units = h('div', { 'data-nosnippet': '' },
        todo ? h('div', { class: 'gx-continue' },
          h('a', { class: 'btn primary', href: 'grammar.html?u=' + todo.id }, UNITS.some(u => done[u.id]) ? '繼續上課' : '開始'),   // 一課都還沒上過:「開始」(跟分組頁的磚同一個說法)
          h('span', null, STAGES[stageOf(todo)].name.replace(/\s.*$/, '') + ' 第 ' +
            (UNITS.filter(u => stageOf(u) === stageOf(todo)).indexOf(todo) + 1) + ' 課')) : null,
        h('div', { class: 'exercise-head' },
          h('h2', null, STAGES[stage].name),
          h('span', { style: 'margin-left:auto;font-size:13.5px;color:var(--ink-light)' }, doneN + ' / ' + list.length)));
      /* 標題放在章節導覽前面:手機上先看到標題,章、課的圓圈排在下面;電腦版標題仍在右欄上方 */
      const ph = h('div', { class: 'page-head' },
        h('canvas', { class: 'hub-art', 'data-doodle': 'grammar', 'data-size': '40', 'aria-hidden': 'true' }),
        h('h1', null, '文法基礎'));
      const col = h('div', { class: 'gx-col' },
        units);
      /* 同一章裡主題一樣的幾課:清單多放一行副題,不然兩列看起來一模一樣 */
      const seen = {};
      list.forEach(u => { const t = topicOf(u.title); seen[t] = (seen[t] || 0) + 1; });
      list.forEach((u, i) => {
        const p = splitTitle(u.title);
        units.append(h('a', { class: 'gx-unit-row' + (done[u.id] ? ' done' : '') + (todo && u.id === todo.id ? ' next' : ''), href: 'grammar.html?u=' + u.id },
          h('span', { class: 'n' }, String(i + 1)),
          h('span', { class: 't' }, p.topic, seen[p.topic] > 1 && p.sub ? h('span', { class: 'gx-dup' }, p.sub) : null)));
      });
      /* 這一章的查表頁;最後一章後面接總整理 */
      refsOf(stage).concat(stage === 'h' ? refsOf('z') : []).forEach(([k, r]) => {
        units.append(h('a', { class: 'gx-unit-row gx-appendix', href: 'grammar.html?ref=' + k },
          h('span', { class: 'n' }, '表'),
          h('span', { class: 't' }, r.title, r.tag ? h('i', null, r.tag) : null)));
      });
      col.append(h('div', { style: 'height:40px' }));
      layout.append(h('div', { class: 'gx-head' }, ph), buildRail(stage, null, sk => { stage = sk; draw(); window.scrollTo(0, 0); }), col);
      if (window.UI) UI.doodle(layout);
    }
  }

  /* ================= 查表頁:跟課程一樣在文法區裡,左邊路徑還在 ================= */
  function renderRef(k) {
    const r = REFS[k];
    setPageMeta('ref=' + k, r.title + '：' + r.meta + '。');
    widen();
    const host = h('div', null, h('p', { class: 'result-note', style: 'margin-top:30px' }, '載入中…'));
    root.append(h('div', { class: 'gx-layout' }, buildRail(r.stage, null, null, k), h('div', { class: 'gx-col' }, host)));
    loadScripts(r.files).then(() => {
      const view = r.view();
      if (!view) throw new Error('view missing');
      host.replaceChildren();
      view.mount(host);
    }).catch(() => {
      host.innerHTML = '';
      host.append(h('div', { class: 'q-block', style: 'margin-top:30px' },
        h('p', null, '這張表載入失敗'),
        h('button', { class: 'btn', type: 'button', style: 'margin-top:12px', onclick: () => location.reload() }, '重新整理')));
    });
  }

  function loadScripts(srcs) {
    return srcs.reduce((p, src) => p.then(() => new Promise((res, rej) => {
      if (document.querySelector('script[data-src="' + src + '"]')) return res();
      const s = document.createElement('script');
      s.src = src;
      s.dataset.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error(src));
      document.head.append(s);
    })), Promise.resolve());
  }

  /* ================= 課程頁的入口 =================
     GRAMMAR.unit(el, id, opts):在 el 裡畫一課的講解與小試身手(課名是 h2;不畫章節路徑、不改頁面標題),
     小試身手全部答完、grammar_done 與學習記錄存好之後呼叫 opts.onDone(result)(js/lesson-entry.js,課程頁要先載入它)。
     result.items 一題一筆:m 'g'、id 單元 id、sub 第幾題(1 起算)、key 學習記錄的題號(單元id:題索引)。沒有這一課丟 TypeError */
  function lessonUnit(el, id, opts) {
    const o = LESSON_ENTRY.check('GRAMMAR.unit', el, opts, false);
    const u = UNITS.find(x => x.id === id);
    if (!u) throw new TypeError('GRAMMAR.unit：沒有這一課 ' + id);
    renderUnit(u, { el, onDone: o.onDone });
  }

  /* 一課的完成紀錄;沒做過是 null。舊紀錄缺的欄位是 null */
  function doneOf(id) {
    const r = store.get('grammar_done', {})[id];
    if (!r) return null;
    const num = v => (typeof v === 'number' ? v : null);
    return typeof r === 'object' ? { ok: num(r.ok), t: num(r.t), at: num(r.at) } : { ok: null, t: null, at: null };
  }

  /* ================= 單元 ================= */
  /* host 是課程頁給的 { el, onDone }(文法頁是 undefined):畫在 el 裡、做完交給 onDone */
  function renderUnit(u, host) {
    const idx = UNITS.indexOf(u);
    const col = h('div', { class: 'gx-col' });
    const parts = splitTitle(u.title);
    if (host) host.el.replaceChildren(h('div', null, h('h2', null, parts.topic), parts.sub ? h('p', { class: 'gx-sub' }, parts.sub) : null, col));
    else unitPage(u, col, parts);

    /* 講解 */
    const lesson = h('div', { class: 'lesson-view' });
    u.lesson.forEach(b => {
      if (b.t === 'p') lesson.append(h('p', { class: 'gx-p' }, b.text));
      else if (b.t === 'ex') {
        const en = h('div', { class: 'gx-ex-en' });
        if (b.focus && b.en.includes(b.focus)) {
          b.en.split(b.focus).forEach((seg, i) => {
            if (i) en.append(h('span', { class: 'gx-focus' }, b.focus));
            if (seg) en.append(seg);
          });
        } else en.textContent = b.en;
        lesson.append(h('div', { class: 'gx-ex' }, en, h('div', { class: 'gx-ex-zh' }, b.zh)));
      } else if (b.t === 'table') {
        const tbl = h('table', { class: 'gx-table' },
          h('tr', null, ...b.header.map(c => h('th', null, c))));
        b.rows.forEach(r => tbl.append(h('tr', null, ...r.map(c => h('td', null, c)))));
        lesson.append(tbl);
      } else if (b.t === 'tip') {
        lesson.append(h('div', { class: 'gx-tip' }, b.text));
      }
    });
    col.append(lesson);

    /* 小試身手(即答:學習情境要立刻知道對錯) */
    col.append(h('div', { class: 'exercise-head', style: 'margin-top:26px' }, h('h2', null, '小試身手')));
    const results = [];
    const picks = [];   // 各題選的選項(課程頁的結果用)
    const quizWrap = h('div', null);
    u.quiz.forEach((q, qi) => {
      let answered = false;
      const result = h('div', null);
      const opts = h('div', { class: 'opts' });
      q.options.forEach((opt, oi) => {
        opts.append(h('button', {
          class: 'opt', 'data-gate': '',   // 作答:沒登入時 js/profile.js 先攔下
          onclick: () => {
            if (answered) return;
            answered = true;
            picks[qi] = oi;
            results[qi] = oi === q.answer;
            logAttempt('g', u.id + ':' + qi, oi, results[qi]);
            if (window.UI && UI.sfx) UI.sfx(results[qi] ? 'ok' : 'no');
            [...opts.children].forEach((btn, bi) => {
              btn.disabled = true;
              if (bi === q.answer) btn.classList.add('correct');
              else if (bi === oi) btn.classList.add('wrong');
              else btn.classList.add('plain');
            });
            const box = h('div', { class: 'explain' },
              h('div', { class: 'verdict ' + (results[qi] ? 'ok' : 'bad') },
                results[qi] ? '答對' : '答錯 · 正解 ' + LETTERS[q.answer]),
              h('div', null, q.explanation));
            /* 回報題目(js/report.js):題號跟上面 logAttempt('g') 同一套 */
            if (window.REPORT) REPORT.attach(box, { m: 'g', id: u.id + ':' + qi });
            result.append(box);
            if (results.filter(x => x !== undefined).length === u.quiz.length) finish();
          },
        }, h('span', { class: 'letter' }, LETTERS[oi]), h('span', null, opt)));
      });
      quizWrap.append(h('div', { class: 'q-block' },
        h('div', { class: 'q-text' }, h('span', { class: 'q-no' }, 'Q' + (qi + 1)), q.q),
        opts, result));
    });
    col.append(quizWrap);
    const tail = h('div', null);
    col.append(tail);

    function finish() {
      const ok = results.filter(Boolean).length;
      const done = store.get('grammar_done', {});
      done[u.id] = host ? { ok, t: u.quiz.length, at: Date.now() } : { ok, t: u.quiz.length };
      store.set('grammar_done', done);
      if (host) {
        host.onDone(LESSON_ENTRY.result(u.quiz.map((q, qi) => ({ m: 'g', id: u.id, sub: qi + 1, key: u.id + ':' + qi, c: picks[qi], ok: !!results[qi] }))));
        return;
      }
      const next = UNITS[idx + 1];
      /* 對應題庫 P5 考點的單元,學完直接去刷題 */
      const DRILL_LINK = {
        'gc-12': '動詞時態與語態', 'gg-01': '介系詞', 'gg-08': '連接詞vs介系詞',
        'ga-09': '代名詞', 'gh-03': '關係詞', 'gf-02': '分詞', 'gf-05': '比較級',
        'gg-11': '不定詞與動名詞', 'gg-12': '不定詞與動名詞', 'gb-05': '主謂一致', 'gf-04': '詞性變化',
      };
      const cat = DRILL_LINK[u.id];
      /* 過去式與完成式的課,學完直接去查三態 */
      const VERB_UNITS = ['gc-02', 'gc-03', 'gc-04', 'gc-06', 'gc-08', 'gc-12'];
      const back = { label: '回文法基礎', href: 'grammar.html' };
      const card = UI.result({
        inline: true, score: ok, total: u.quiz.length, kicker: '小試身手', earnId: 'g:' + u.id,
        primary: next ? { label: '下一課', href: 'grammar.html?u=' + next.id } : back,
        links: [
          cat ? { label: '去刷題', href: 'practice.html?part=5&cat=' + encodeURIComponent(cat) } : null,
          VERB_UNITS.includes(u.id) ? { label: '看動詞表', href: 'grammar.html?ref=verbs' } : null,
          next ? back : null,
        ],
      });
      tail.append(card.el);
      card.el.scrollIntoView({ block: 'nearest' });
      card.heading.focus({ preventScroll: true });
      if (window.PET_HOOK) PET_HOOK.done('g:' + u.id, { n: u.quiz.length, into: card.reward });
    }
  }

  /* 文法頁的單元:頁面標題、搜尋用的網址與說明、頁首與左邊的章節路徑,講解與小試身手放進 col */
  function unitPage(u, col, parts) {
    document.title = u.title + ' - 衝衝英文';
    setPageMeta('u=' + encodeURIComponent(u.id), u.goal);
    widen();
    /* 標題在路徑前面:手機上先看到課名,章與課的圓圈排在下面;電腦版標題仍在右欄上方(css .gx-layout.has-head) */
    const head = h('div', { class: 'gx-head' },
      h('div', { class: 'drill-top' },
        h('h1', null, parts.topic),
        h('a', { href: 'grammar.html', style: 'font-size:13.5px;margin-left:auto' }, '← 回文法基礎')),
      parts.sub ? h('p', { class: 'gx-sub' }, parts.sub) : null);
    root.append(h('div', { class: 'gx-layout has-head' }, head, buildRail(stageOf(u), u.id, null), col));
  }
})();
