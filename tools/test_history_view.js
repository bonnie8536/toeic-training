/* 學習記錄頁(js/history.js)兩層的畫面測試,不開瀏覽器(tools/history_kit.js 的假 DOM、假 store、假瀏覽歷史):
   清單一列一次、點進去每題的回答、上一頁回清單、帶 ?g= 開頁(在就開、不在或格式不對就回清單並拿掉參數)、只看錯的、
   載入更早的紀錄照「次」算(先 60 次、每按一次加 60 次)、外來的三種歸在全部與刷題、四格摘要只算 hist、紀錄裡的字走文字節點。
   用法:node tools/test_history_view.js */
'use strict';
const fs = require('fs');
const path = require('path');
const K = require('./owner_test_kit.js');
const { historyEnv } = require('./history_kit.js');

const J = JSON.stringify;
const MIN = 60 * 1000;
const NOW = Date.now();
const cls = (c) => (n) => String(n.className || '').split(' ').includes(c);
const textsOf = (root, c) => root.find(cls(c)).map((n) => n.textContent);
/* 今天的三次:聽寫 3 題(錯 1)、Part 5 2 題、不規則動詞 1 題 */
const BASE = Math.max(new Date(new Date().setHours(0, 5, 0, 0)).getTime(), NOW - 3 * 60 * MIN);
const HIST = [
  { m: 'ed', id: 'd-1', c: 4, ok: true, t: BASE, q: 'Send me the file.', x: 'Send me the file.', w: 4 },
  { m: 'ed', id: 'd-2', c: 2, ok: false, t: BASE + MIN, q: 'The bus is late.', x: 'The bus <b>late</b>', w: 4 },
  { m: 'ed', id: 'd-3', c: 0, ok: false, t: BASE + 2 * MIN, q: 'Good morning.', x: '', w: 2 },
  { m: 'p5', id: 'p5-b1-01', c: 1, ok: true, t: BASE + 10 * MIN },
  { m: 'p5', id: 'p5-b1-02', c: 0, ok: false, t: BASE + 11 * MIN },
  { m: 'iv', id: 'iv-002', c: 0, ok: false, t: BASE + 20 * MIN, q: 'have', x: 'haved / had', a: 'had / had' },
];

const T = {};
T['清單:一列一次,新的在前;名稱加題數、右邊對幾題;有錯的列有標;沒有自動展開'] = async () => {
  const H = await historyEnv(HIST);
  const names = textsOf(H.root, 'hist-sess-name'), vals = textsOf(H.root, 'me-row-val');
  const wrong = H.root.find((n) => n.tagName === 'LI').map((li) => li.className);
  const ok = J(names) === J(['不規則動詞　1 題', 'Part 5　2 題', '聽寫　3 題']) && J(vals) === J(['對 0 題', '對 1 題', '對 1 題'])
    && J(wrong) === J(['wrong', 'wrong', 'wrong']) && !H.root.find(cls('hist-row-body')).length;
  return { ok, detail: J({ names, vals, wrong }) };
};
T['點進聽寫:每題直接列你的答案,答錯的多一行正解;沒作答寫未作答;打的字原樣當文字(不當 HTML)'] = async () => {
  const H = await historyEnv(HIST);
  await H.enter(2);
  const ans = textsOf(H.root, 'hist-ans');
  const want = ['你的答案：✓ Send me the file.　4 / 4 字', '你的答案：✗ The bus <b>late</b>　2 / 4 字', '正解：The bus is late.', '你的答案：✗ 未作答　0 / 2 字', '正解：Good morning.'];
  const h1 = H.root.find((n) => n.tagName === 'H1')[0].textContent;
  return { ok: J(ans) === J(want) && h1 === '聽寫　3 題' && H.ctx.location.search.indexOf('?g=') === 0 && !H.root.find((n) => n._html).length, detail: J({ ans, h1, s: H.ctx.location.search }) };
};
T['點進 Part 5:選擇題的答案寫選項字,答錯的寫正解;點一題展開四個選項;上一頁回清單、焦點放回那一列'] = async () => {
  const H = await historyEnv(HIST);
  await H.enter(1);
  const ans = textsOf(H.root, 'hist-ans');
  const body = await H.open(1);
  const opts = body.find(cls('opt')).length;
  const key = H.sessions().length ? null : H.ctx.location.search.slice(3);
  await H.back();
  const focused = H.dom.Node.focused && H.dom.Node.focused.getAttribute('data-g');
  const ok = /^你的答案：✓ \(B\) /.test(ans[0]) && /^你的答案：✗ \(A\) /.test(ans[1]) && /^正解：\(C\) /.test(ans[2]) && opts === 4 && H.sessions().length === 3 && focused === decodeURIComponent(key) && H.ctx.location.search === '';
  return { ok, detail: J({ ans, opts, focused, key }) };
};
T['帶 ?g= 開頁:那一次還在就直接開;不在、格式不對就回清單並把參數拿掉;返回連結回清單'] = async () => {
  const H0 = await historyEnv(HIST);
  await H0.enter(0);
  const key = decodeURIComponent(H0.ctx.location.search.slice(3));
  const H = await historyEnv(HIST, { search: '?g=' + encodeURIComponent(key) });
  const direct = H.root.find((n) => n.tagName === 'H1')[0].textContent;
  const backLink = H.root.find((n) => n.tagName === 'A' && n.textContent === '← 回學習記錄')[0];
  await backLink.fire('click'); await K.settle();
  const afterBack = [H.sessions().length, H.ctx.location.search];
  const bad = [];
  for (const s of ['?g=abc', '?g=1-p5', '?g=' + encodeURIComponent(key + '<x>'), '?g=']) {
    const B = await historyEnv(HIST, { search: s });
    bad.push(B.sessions().length + B.ctx.location.search);
  }
  return { ok: direct === '不規則動詞　1 題' && J(afterBack) === J([3, '']) && bad.every((b) => b === '3'), detail: J({ direct, afterBack, bad }) };
};
T['只看錯的:清單只留有答錯的那幾次;點進去整次的題都列;外來的三種在全部與刷題、不在聽力'] = async () => {
  const hist = HIST.concat([{ m: 'p5', id: 'p5-b1-03', c: 3, ok: true, t: BASE + 40 * MIN }]);
  const T0 = BASE + 50 * MIN;
  const store = { mock_history: [{ d: new Date(T0).toISOString(), size: 'quick', lRaw: 12, lTotal: 12, rRaw: 18, rTotal: 18, lScore: 495, rScore: 495 }],
    placement_v1: { v: 1, runs: [{ at: new Date(BASE - 30 * MIN).toISOString(), items: [['R', 'p5-b1-04', 0, 1, 3]] }] },
    tests_v1: { t1: { pre: { at: Math.floor((BASE - 60 * MIN) / 1000), items: [['p5-b1-05', 0, 1, false]] } } } };
  const H = await historyEnv(hist, { store });
  const tab = (t) => H.root.find((n) => n.tagName === 'BUTTON' && n.textContent === t)[0];
  const all = textsOf(H.root, 'hist-sess-name').length;
  await tab('只看錯的').fire('click'); await K.settle();
  const wrongOnly = textsOf(H.root, 'hist-sess-name');
  await H.enter(wrongOnly.indexOf('Part 5　2 題'));
  const inside = H.rows().length;
  await H.back();
  await tab('只看錯的').fire('click'); await K.settle();
  await tab('刷題').fire('click'); await K.settle();
  const drill = textsOf(H.root, 'hist-sess-name');
  await tab('聽力').fire('click'); await K.settle();
  const listen = textsOf(H.root, 'hist-sess-name');
  const stats = H.root.find(cls('stat')).map((n) => n.textContent);
  const ok = all === 7 && J(wrongOnly) === J(['不規則動詞　1 題', 'Part 5　2 題', '聽寫　3 題', '課程前測　1 題']) && inside === 2
    && J(drill) === J(['模擬考　30 題', 'Part 5　1 題', 'Part 5　2 題', '程度檢測　1 題', '課程前測　1 題'])
    && J(listen) === J(['聽寫　3 題']) && stats[0] === '7今天作答';
  return { ok, detail: J({ all, wrongOnly, inside, drill, listen, stats: stats[0] }) };
};
T['載入更早的紀錄照「次」算:先 60 次,每按一次多 60 次'] = async () => {
  const hist = [];
  for (let i = 0; i < 130; i++) hist.push({ m: i % 2 ? 'p5' : 'l1', id: i % 2 ? 'p5-b1-01' : 'l1-01', c: 0, ok: true, t: NOW - (130 - i) * 60 * MIN });
  const H = await historyEnv(hist);
  const counts = [H.sessions().length];
  const more = () => H.root.find((n) => n.tagName === 'BUTTON' && /^載入更早的紀錄/.test(n.textContent))[0];
  const label = more().textContent;
  await more().fire('click'); await K.settle(); counts.push(H.sessions().length);
  await more().fire('click'); await K.settle(); counts.push(H.sessions().length);
  return { ok: J(counts) === J([60, 120, 130]) && label === '載入更早的紀錄 · 還有 70 次' && !more(), detail: J({ counts, label }) };
};
T['壞資料不讓頁面壞掉:不是物件、缺 t、缺 m、不認得的 m 都照列(不認得的寫代號)'] = async () => {
  const H = await historyEnv([null, 5, { m: 'p5' }, { t: NOW - MIN }, { m: 'zz', id: 'x', c: 0, ok: true, t: NOW - 2 * MIN }].concat(HIST));
  const names = textsOf(H.root, 'hist-sess-name');
  const out = [];
  for (let i = 0; i < names.length; i++) { await H.openAt(i, 0); out.push(H.rows().length); }
  return { ok: names.indexOf('zz　1 題') > -1 && out.every((n) => n >= 1), detail: J({ names, out }) };
};
T['每題的你的答案帶對錯標示(✓ 綠、✗ 紅,不只靠左邊的紅線);單字考題寫成績;題目查不到時只有選擇題寫字母,其他寫打的字或不寫'] = async () => {
  const hist = [{ m: 'tq', id: 'art-1a', c: 8, n: 10, ok: false, t: BASE + 40 * MIN },
    { m: 'iv', id: 'iv-999', c: 1, ok: true, t: BASE + 80 * MIN, x: 'went / gone' }, { m: 'iv', id: 'iv-998', c: 0, ok: false, t: BASE + 81 * MIN },
    { m: 'p5', id: 'p5-zz-999', c: 1, ok: false, t: BASE + 120 * MIN }, { m: 'zz', id: 'z', c: 2, ok: false, t: BASE + 160 * MIN }];
  const H = await historyEnv(HIST.concat(hist));
  const names = textsOf(H.root, 'hist-sess-name');
  const at = async (name) => { if (!H.sessions().length) await H.back(); await H.enter(names.indexOf(name)); return { ans: textsOf(H.root, 'hist-ans'), v: H.root.find(cls('hist-verdict')).map((n) => n.className) }; };
  const ed = await at('聽寫　3 題');
  const tq = await at('單字考題');
  const iv = await at('不規則動詞　2 題');
  const p5 = await at('Part 5　1 題');
  const zz = await at('zz　1 題');
  const ok = J(ed.v) === J(['hist-verdict ok', 'hist-verdict bad', 'hist-verdict bad']) && J(tq.ans) === J(['成績：✗ 8 / 10'])
    && J(iv.ans) === J(['你的答案：✓ went / gone', '✗']) && J(p5.ans) === J(['你的答案：✗ B']) && J(zz.ans) === J(['✗']);
  return { ok, detail: J({ ed, tq, iv, p5, zz, names }) };
};
T['點開一題只補摘要沒有的東西:題目、打的字、成績不再出現第二次;翻牌配對、掉落消除沒有可補的,不能點開'] = async () => {
  const hist = [{ m: 'tq', id: 'art-1a', c: 8, n: 10, ok: false, t: BASE + 40 * MIN },
    { m: 'vq', id: 'pairs', g: 'pairs', c: 14, ok: true, t: BASE + 80 * MIN, q: '翻牌配對 自訂：6 對', x: '14 步 · 52 秒' },
    { m: 'vq', id: 'fall', g: 'fall', c: 300, ok: false, t: BASE + 120 * MIN, q: '掉落消除', x: '完成 12 / 40 · 300 分' },
    { m: 'vq', id: 'apple', g: 'toast', c: 1, ok: false, t: BASE + 160 * MIN, q: 'apple', o: ['蘋果', '香蕉', '橘子', '葡萄'], a: 0 }];
  const H = await historyEnv(HIST.concat(hist));
  const names = textsOf(H.root, 'hist-sess-name');
  const count = (hay, needle) => hay.split(needle).length - 1;
  const go = async (name) => { if (!H.sessions().length) await H.back(); await H.enter(names.indexOf(name)); };
  const out = {};
  await go('Part 5　2 題');
  const stem = H.rows()[1].find(cls('hist-stem'))[0].textContent;
  let body = await H.open(1);
  out.p5 = [count(H.rows()[1].textContent, stem.slice(0, 20)), body.find(cls('opt')).length, body.find(cls('q-text')).length];
  await go('聽寫　3 題');
  body = await H.open(1);
  out.ed = [count(H.rows()[1].textContent, 'The bus is late.'), count(H.rows()[1].textContent, 'The bus <b>late</b>'), /你打的是/.test(body.textContent)];
  await go('單字考題');
  body = await H.open(0);
  out.tq = [count(H.rows()[0].textContent, '8 / 10'), body.find((n) => n.tagName === 'A').length];
  await go('記憶吐司　1 題');
  body = await H.open(0);
  out.toast = [count(H.rows()[0].textContent, 'apple'), body.find(cls('opt')).length];
  out.solo = [];
  for (const n of ['翻牌配對', '掉落消除']) {
    await go(n);
    const r = H.rows()[0];
    out.solo.push([r.byClass('hist-row-body').length, r.byClass('hist-caret').length, r.byClass('is-static').length]);
  }
  const ok = J(out) === J({ p5: [1, 4, 0], ed: [1, 1, false], tq: [1, 1], toast: [1, 4], solo: [[0, 0, 1], [0, 0, 1]] });
  return { ok, detail: J(out) };
};
T['在第二層重新整理:保留從清單點進來的記號(回學習記錄還是退一頁,不會多一個清單);清單頁不關掉瀏覽器自己的捲動復原'] = async () => {
  const H0 = await historyEnv(HIST);
  const listScroll = H0.ctx.history.scrollRestoration;
  await H0.enter(0);
  const st = H0.ctx.history.state;
  const H = await historyEnv(HIST, { search: H0.ctx.location.search, state: st });
  const kept = H.ctx.history.state;
  const ok = listScroll !== 'manual' && H0.ctx.history.scrollRestoration === 'manual' && !!kept && kept.fromList === 1 && kept.hg === st.hg;
  return { ok, detail: J({ listScroll, st, kept }) };
};
T['已下架的課程題寫題目已移除、不放題目更正紀錄;一般題目已移除的照舊留更正紀錄的位置'] = async () => {
  const bankDb = { prepare: () => Promise.resolve({}), isDb: (sid) => /^p5-zz/.test(sid), cached: (ids) => ids.map(() => null), gone: () => true,
    audioUrl: () => '', photoUrl: () => '' };
  const hist = [{ m: 'p5', id: 'p5-zz01', c: 1, ok: false, t: BASE }, { m: 'p5', id: 'p5-yy-999', c: 1, ok: false, t: BASE + MIN }];
  const H = await historyEnv(hist, { bankDb });
  await H.enter(0);
  const rows = H.rows().map((r) => [r.find(cls('hist-stem'))[0].textContent, r.find(cls('hist-corr')).length]);
  return { ok: J(rows) === J([['題目已移除', 0], ['題目已移除', 1]]), detail: J(rows) };
};
T['清單列的時間、名稱、結果之間有空白(讀出來不黏在一起);第二層的分頁標題換成那一次的名稱,回清單換回來'] = async () => {
  const H = await historyEnv(HIST);
  const row = H.sessions()[1].textContent;
  const t0 = H.dom.document.title;
  await H.enter(1);
  const t1 = H.dom.document.title;
  await H.back();
  const t2 = H.dom.document.title;
  const ok = /^\d\d:\d\d Part 5　2 題 對 1 題$/.test(row) && t0 === '學習記錄 - 衝衝英文' && t1 === 'Part 5　2 題 - 學習記錄 - 衝衝英文' && t2 === t0;
  return { ok, detail: J({ row, t0, t1, t2 }) };
};
T['程式:不用 innerHTML 塞紀錄的字、沒有 console.log;每個檔 ≤800 行'] = () => {
  const bad = [];
  ['js/history.js', 'js/history-core.js'].forEach((f) => {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    if (/innerHTML|insertAdjacentHTML|console\.log/.test(src)) bad.push(f + ' 有 innerHTML 或 console.log');
    if (src.split('\n').length > 800) bad.push(f + ' 超過 800 行');
  });
  return { ok: !bad.length, detail: bad.join(';') || '沒有' };
};

K.run(T);
