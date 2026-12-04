/* 回報題目(js/report.js、各頁詳解方塊的按鈕)。
   假 DOM + 假 store + 假 Supabase,不連網、不開瀏覽器、不改 repo 檔案。用法:node tools/test_report.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const K = require('./owner_test_kit.js');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const COMMON = read('js/common.js');
const H_SRC = (COMMON.match(/function h\(tag[\s\S]*?\n}\r?\n/) || [''])[0];
const J = (x) => JSON.stringify(x);
const T = {};

/* 一個新環境。opts:joined(true/false/'error')、online、canKeep、storeFails、membershipHold(回傳 release 函式) */
function env(opts) {
  const o = Object.assign({ joined: true, online: true, canKeep: true, storeFails: false }, opts || {});
  const dom = K.fakeDom();
  /* 假 DOM 的 querySelectorAll 回空陣列;焦點圈需要,補一個依標籤找的 */
  dom.Node.prototype.querySelectorAll = function () { return this.find((n) => ['BUTTON', 'INPUT', 'TEXTAREA'].includes(n.tagName) || (n.tagName === 'A' && n.attrs.href)); };
  const mem = new Map();
  const log = { sets: 0, gets: 0, memberQueries: 0, asked: 0 };
  let release = null;
  const holdP = o.hold ? new Promise((r) => { release = r; }) : null;
  const ctx = { console: { warn() {}, log() {}, error() {} }, document: dom.document, window: {}, setTimeout, clearTimeout, Promise,
    navigator: { onLine: o.online, clipboard: { writeText: async (t) => { ctx.copied = t; } } }, location: { pathname: '/practice.html' } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(H_SRC, ctx);
  ctx.store = {
    get: (k, fb) => { log.gets++; return mem.has(k) ? JSON.parse(mem.get(k)) : fb; },
    set: (k, v) => { log.sets++; if (!o.storeFails) mem.set(k, J(v)); },
  };
  ctx.canKeepProgress = () => o.canKeep;
  ctx.PROFILE = { askToAct: () => { log.asked++; } };
  const query = () => {
    log.memberQueries++;
    const b = { select() { return b; }, eq() { return b; }, then(ok, bad) {
      const res = o.joined === 'error' ? { data: null, error: { message: 'x' } } : { data: o.joined ? [{ class_id: 'c1' }] : [], error: null };
      return (holdP ? holdP.then(() => res) : Promise.resolve(res)).then(ok, bad);
    } };
    return b;
  };
  ctx.CLOUD = { enabled: true, ready: Promise.resolve({}), user: { id: 'u1' }, client: { from: (t) => (t === 'memberships' ? query() : null) } };
  vm.runInContext(read('js/report.js'), ctx);
  const R = ctx.REPORT;
  const explain = () => { const e = new dom.Node('div'); e.className = 'explain'; dom.body.append(e); return e; };
  return { ctx, dom, R, mem, log, explain, release: () => release && release(), body: dom.body, stored: () => (mem.has('q_reports') ? JSON.parse(mem.get('q_reports')) : {}) };
}
const modal = (E) => E.body.byClass('modal-mask')[0] || null;
const radios = (m) => m.find((n) => n.tagName === 'INPUT' && n.attrs.type === 'radio');
const submitBtn = (m) => m.find((n) => n.tagName === 'BUTTON' && n.attrs.type === 'submit')[0];
const noteBox = (m) => m.find((n) => n.tagName === 'TEXTAREA')[0];
async function openAndSend(E, ctx, type, note) {
  const ex = E.explain();
  E.R.attach(ex, ctx);
  const btn = ex.byClass('report-btn')[0];
  await btn.fire('click');
  const m = modal(E);
  const r = radios(m).find((x) => x.attrs.value === type);
  r.checked = true; await r.fire('change');
  if (note !== undefined) noteBox(m).value = note;
  await m.find((n) => n.tagName === 'FORM')[0].fire('submit');
  await K.settle();
  return { btn, m };
}
const CTX = { m: 'p5', id: 'p5-b3-04' };
const title = (m) => m.byClass('auth-h')[0].textContent;
const ALL_TEXT = [];

T['搬家規則:q_reports 是 pool,合併兩邊留 t 新的'] = () => {
  const E = env();
  vm.runInContext(read('js/move-rules.js'), E.ctx); vm.runInContext(read('js/move-merge.js'), E.ctx);
  const rule = E.ctx.MOVE_RULES.ruleOf('q_reports');
  const a = { 'p5:a': { c: 'typo', n: '', t: 5, f: 5 }, 'p5:b': { c: 'other', n: '', t: 1, f: 1 } };
  const b = { 'p5:a': { c: 'wrong_key', n: '新', t: 9, f: 3 }, 'p5:c': { c: 'audio', n: '', t: 2, f: 2 } };
  const v = E.ctx.MOVE_MERGE.pool(a, b);
  return { ok: rule === 'pool' && v['p5:a'].c === 'wrong_key' && v['p5:a'].t === 9 && !!v['p5:b'] && !!v['p5:c'], detail: rule + ' ' + J(Object.keys(v)) };
};
T['選項:六個(有音檔才有「音檔有問題」),預設都沒選、送出鈕 disabled'] = async () => {
  const E1 = env();
  const ex = E1.explain(); E1.R.attach(ex, CTX);
  await ex.byClass('report-btn')[0].fire('click');
  const m = modal(E1);
  const labels = m.byClass('buy-opt-name').map((n) => n.textContent);
  const E2 = env();
  const ex2 = E2.explain(); E2.R.attach(ex2, { m: 'l1', id: 'l1-02', audio: true });
  await ex2.byClass('report-btn')[0].fire('click');
  const l2 = modal(E2).byClass('buy-opt-name').map((n) => n.textContent);
  const none = radios(m).every((r) => !r.checked) && submitBtn(m).disabled === true;
  return { ok: labels.join() === '答案有誤,不只一個答案,題目或選項有錯字,詳解看不懂,其他' && l2.length === 6 && l2.includes('音檔有問題') && none, detail: labels.length + ' / ' + l2.length };
};
T['寫入:store 有 q_reports[key] = { c, n, t, f };補充說明去頭尾空白、換行變空格、超過 200 字截斷'] = async () => {
  const E = env();
  const long = '長'.repeat(260);
  await openAndSend(E, CTX, 'wrong_key', '  第一行\n第二行\t  ' + long + '  ');
  const e = E.stored()['p5:p5-b3-04'];
  const note = e && e.n;
  return { ok: !!e && e.c === 'wrong_key' && e.t > 0 && e.f === e.t && note.startsWith('第一行 第二行 長') && note.length === 200 && !/[\n\t]/.test(note) && Object.keys(e).sort().join() === 'c,f,n,t', detail: J(e).slice(0, 80) };
};
T['重複回報:同題只有一筆、f 不變、c 與 n 更新;視窗預選上次類型並寫日期'] = async () => {
  const E = env();
  await openAndSend(E, CTX, 'typo', '第一次');
  const f1 = E.stored()['p5:p5-b3-04'].f;
  E.body.byClass('modal-mask').forEach((n) => n.remove());
  await new Promise((r) => setTimeout(r, 5));
  const ex = E.explain(); E.R.attach(ex, CTX);
  await ex.byClass('report-btn')[0].fire('click');
  const m = modal(E);
  const pre = radios(m).find((r) => r.checked);
  const dateLine = m.textContent.includes('回報過這題\n再送出會更新內容');
  const noteBack = noteBox(m).value;
  const r2 = radios(m).find((x) => x.attrs.value === 'unclear'); r2.checked = true; await r2.fire('change');
  noteBox(m).value = '第二次';
  await m.find((n) => n.tagName === 'FORM')[0].fire('submit'); await K.settle();
  const all = E.stored(); const e = all['p5:p5-b3-04'];
  return { ok: Object.keys(all).length === 1 && e.f === f1 && e.c === 'unclear' && e.n === '第二次' && e.t >= f1 && pre && pre.attrs.value === 'typo' && dateLine && noteBack === '第一次', detail: J(e) };
};
T['存量上限:先放 100 筆再送第 101 題,總數仍是 100,最舊的被丟掉'] = async () => {
  const E = env();
  const seed = {};
  for (let i = 0; i < 100; i++) seed['p5:old' + i] = { c: 'other', n: '', t: 1000 + i, f: 1000 + i };
  E.mem.set('q_reports', J(seed));
  await openAndSend(E, { m: 'p5', id: 'newest' }, 'typo');
  const all = E.stored();
  return { ok: Object.keys(all).length === 100 && !all['p5:old0'] && !!all['p5:old1'] && !!all['p5:newest'], detail: Object.keys(all).length + ' 筆' };
};
T['沒登入:按鈕有 data-gate;canKeepProgress 為假時不開視窗、不寫入,改叫登入卡'] = async () => {
  const E = env({ canKeep: false });
  const ex = E.explain(); E.R.attach(ex, CTX);
  const btn = ex.byClass('report-btn')[0];
  await btn.fire('click');
  return { ok: btn.hasAttribute('data-gate') && !modal(E) && E.log.sets === 0 && E.log.asked === 1 && !('q_reports' in E.stored()) && Object.keys(E.stored()).length === 0, detail: 'asked ' + E.log.asked + ',sets ' + E.log.sets };
};
T['結果畫面:在班、不在班、查詢失敗都一樣,標題「請寄信給客服」,寄信是主要動作,不寫「已收到」「已記下」'] = async () => {
  const outs = [];
  for (const joined of [true, false, 'error']) {
    const E = env({ joined });
    const { m } = await openAndSend(E, CTX, 'wrong_key', 'x');
    ALL_TEXT.push(m.textContent);
    const a = m.find((n) => n.tagName === 'A');
    const primary = a.length === 1 && /primary/.test(a[0].className || '') && !/primary/.test(m.find((n) => n.tagName === 'BUTTON' && n.textContent === '關閉')[0].className || '');
    outs.push({ t: title(m), primary, no: !/已收到|已記下|已送出/.test(m.textContent), q: E.log.memberQueries });
  }
  return { ok: outs.every((x) => x.t === '請寄信給客服' && x.primary && x.no && x.q === 0), detail: J(outs) };
};
T['不在班與查詢失敗:「請寄信給客服」,有寄信鈕與地址,mailto 內容與編碼正確、長度小於 1500'] = async () => {
  const outs = [];
  for (const joined of [false, 'error']) {
    const E = env({ joined });
    const note = '他說 A&B #1\n第二行，' + '字'.repeat(190);
    const { m } = await openAndSend(E, CTX, 'multi_key', note);
    ALL_TEXT.push(m.textContent);
    const a = m.find((n) => n.tagName === 'A')[0];
    const href = a && a.attrs.href;
    const q = href ? href.split('?')[1] : '';
    const params = {}; q.split('&').forEach((p) => { const i = p.indexOf('='); params[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); });
    outs.push({ t: title(m), href, params, hasAddr: m.textContent.includes('rushuplanguage@gmail.com'), line: m.textContent.includes('寄出信件後客服才收得到') });
  }
  const ok = outs.every((x) => x.t === '請寄信給客服' && x.href.startsWith('mailto:rushuplanguage@gmail.com?') && x.href.length < 1500 && x.hasAddr && x.line
    && x.params.subject === '題目回報 p5-b3-04（Part 5）不只一個答案' && x.params.body.includes('題號：p5-b3-04') && x.params.body.includes('Part：5')
    && x.params.body.includes('回報類型：不只一個答案') && x.params.body.includes('補充說明：他說 A&B #1 第二行，') && x.params.body.includes('頁面：practice.html'));
  return { ok, detail: outs.map((x) => x.t + ' ' + (x.href || '').length).join(' / ') };
};
T['mailto:補充說明很長時整段網址仍小於 1500'] = () => {
  const E = env();
  const url = E.R.mailto({ c: 'other', n: '字'.repeat(200) }, { m: 'p6', id: 'p6-b10-4:2' });
  return { ok: url.length < 1500 && url.length > 300 && decodeURIComponent(url).includes('Part：6'), detail: url.length + ' 字元' };
};
T['離線:寫「回報已存在這台裝置。」,不寫自動送出或已收到,store 照樣寫入'] = async () => {
  const E = env({ joined: true, online: false });
  const { m } = await openAndSend(E, CTX, 'typo', '');
  ALL_TEXT.push(m.textContent);
  return { ok: title(m) === '請寄信給客服' && m.textContent.includes('回報已存在這台裝置') && !/已收到|自動送出/.test(m.textContent) && !!E.stored()['p5:p5-b3-04'], detail: title(m) };
};
T['寫入失敗:顯示錯誤句,視窗不關,輸入留著'] = async () => {
  const E = env({ storeFails: true });
  const ex = E.explain(); E.R.attach(ex, CTX);
  await ex.byClass('report-btn')[0].fire('click');
  const m = modal(E);
  const r = radios(m)[0]; r.checked = true; await r.fire('change');
  noteBox(m).value = '我寫的字';
  await m.find((n) => n.tagName === 'FORM')[0].fire('submit'); await K.settle();
  const msg = m.byClass('auth-msg')[0].textContent;
  ALL_TEXT.push(msg);
  return { ok: msg === '存不進去\n請重新整理後再試' && !!modal(E) && noteBox(m).value === '我寫的字' && !submitBtn(m).disabled, detail: msg };
};
T['文案:全部結果文案不含「停止出題」「暫停」「審」「專家」,無破折號、emoji、半形標點'] = () => {
  const src = read('js/report.js');
  const strings = (src.match(/'[^'\n]*[一-鿿][^'\n]*'/g) || []).join('\n') + ALL_TEXT.join('\n');
  const bad = [/停止出題|暫停|已審|專家|審訂|人工/, /[—–―]/, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, /[一-鿿][,;:?!]/].filter((re) => re.test(strings));
  return { ok: bad.length === 0 && ALL_TEXT.length >= 4, detail: bad.length + ' 項違規,檢查了 ' + ALL_TEXT.length + ' 段結果文案' };
};
T['視窗:Esc 關、焦點回原按鈕、已有視窗時不開第二個、Tab 圈在視窗內'] = async () => {
  const E = env();
  const ex = E.explain(); E.R.attach(ex, CTX);
  const btn = ex.byClass('report-btn')[0];
  btn.focus();
  await btn.fire('click');
  const m = modal(E);
  await btn.fire('click');
  const one = E.body.byClass('modal-mask').length === 1;
  const items = radios(m).concat(noteBox(m));
  const last = m.find((n) => n.tagName === 'BUTTON');   // 關閉鈕、送出鈕
  const sub = submitBtn(m);
  radios(m)[0].checked = true; await radios(m)[0].fire('change');
  sub.focus();
  const prevented = E.dom.document.key({ key: 'Tab' });
  const wrapped = E.dom.document.activeElement !== sub;
  E.dom.document.key({ key: 'Escape' });
  const closed = !modal(E);
  const back = E.dom.document.activeElement === btn;
  return { ok: one && prevented && wrapped && closed && back && items.length > 0 && last.length > 0, detail: J({ one, prevented, wrapped, closed, back }) };
};
T['視窗:點背景關閉後焦點回到「回報題目」按鈕(mousedown 不關,click 才關;從視窗內拖到背景不關)'] = async () => {
  const E = env();
  const ex = E.explain(); E.R.attach(ex, CTX);
  const btn = ex.byClass('report-btn')[0];
  btn.focus();
  await btn.fire('click');
  const m = modal(E);
  await m.fire('mousedown');
  const openAfterDown = !!modal(E);
  E.dom.document.body.focus();   // 瀏覽器的預設行為:mousedown 之後把焦點移到 body
  await m.fire('click');
  const closed = !modal(E);
  const back = E.dom.document.activeElement === btn;
  await btn.fire('click');
  const m2 = modal(E);
  await m2.byClass('modal')[0].fire('mousedown', { target: m2.byClass('modal')[0] });
  await m2.fire('click');
  const dragKept = !!modal(E);
  return { ok: openAfterDown && closed && back && dragKept, detail: J({ openAfterDown, closed, back, dragKept }) };
};
T['視窗:補充說明旁寫明帳號資料裡班上老師看得到'] = async () => {
  const E = env();
  const ex = E.explain(); E.R.attach(ex, CTX);
  await ex.byClass('report-btn')[0].fire('click');
  const t = modal(E).textContent;
  return { ok: t.includes('補充說明會存在你的帳號資料裡\n班上的老師看得到'), detail: '' };
};
T['資料安全:normalize 只收「模組:id」形狀的鍵,constructor、toString、hasOwnProperty、__proto__ 丟掉;record 不受影響'] = () => {
  const E = env();
  const src = JSON.parse('{"constructor":{"c":"typo","t":1},"toString":{"c":"typo","t":1},"hasOwnProperty":{"c":"typo","t":1},"__proto__":{"c":"typo","t":1},"p5:p5-b1-01":{"c":"typo","t":1},"p6:p6-b7-1:2":{"c":"typo","t":2},"ear:n-01":{"c":"other","t":3}}');
  const out = E.R.normalize(src);
  const next = E.R.record(src, 'p5:new', 'typo', '', 9);
  return { ok: J(Object.keys(out).sort()) === '["ear:n-01","p5:p5-b1-01","p6:p6-b7-1:2"]' && Object.getPrototypeOf(next) !== null && !!next['p5:new'], detail: J(Object.keys(out)) };
};
T['按鈕:同一個詳解方塊只加一次;aria-label 帶 Part 與題號;缺題號不加'] = () => {
  const E = env();
  const ex = E.explain();
  E.R.attach(ex, CTX); E.R.attach(ex, CTX);
  const n = ex.byClass('report-btn').length;
  const label = ex.byClass('report-btn')[0].attrs['aria-label'];
  const ex2 = E.explain();
  const none = E.R.attach(ex2, { m: 'p5', id: '' }) === null && ex2.byClass('report-btn').length === 0 && E.R.attach(null, CTX) === null;
  return { ok: n === 1 && label === '回報題目 Part 5 p5-b3-04' && none, detail: n + ' 顆;' + label };
};
T['normalize:不是物件當空的,壞掉的單筆丟掉,不改傳進來的'] = () => {
  const E = env();
  const src = { 'p5:a': { c: 'typo', n: ' x ', t: 5 }, 'p5:b': { c: 'nope', t: 1 }, 'p5:c': 'junk', 'p5:d': { c: 'other', t: 'x' } };
  const before = J(src);
  const out = E.R.normalize(src);
  return { ok: J(Object.keys(out)) === '["p5:a"]' && out['p5:a'].f === 5 && J(E.R.normalize('x')) === '{}' && J(E.R.normalize([1])) === '{}' && J(E.R.normalize(null)) === '{}' && J(src) === before, detail: J(out) };
};
T['不改既有鍵:report.js 只讀寫 q_reports'] = () => {
  const src = read('js/report.js');
  const keys = Array.from(src.matchAll(/store\.(?:get|set|remove)\('([^']+)'/g)).map((m) => m[1]);
  return { ok: keys.length > 0 && keys.every((k) => k === 'q_reports') && !/localStorage|sessionStorage/.test(src), detail: J(Array.from(new Set(keys))) };
};


/* ---------- 各頁掛上 ---------- */
const { historyEnv } = require('./history_kit.js');
const PAGES = [
  ['js/practice.js', ['REPORT.attach(box, ctx)', "{ m: 'p5', id: q.id }", "{ m: 'p' + u.p, id }", "{ m: 'p' + p, id: q.id }", "{ m: 'p' + p, id }"]],
  ['js/listening.js', ['REPORT.attach(box, { m, id, audio: true })', "'l1'", "'l2'", "'l' + p, qid(set, qi)", "'l' + u.p, qid(set, qi)"]],
  ['js/mock.js', ["{ m: 'p5', id: u.item.id }", "{ m: 'l' + u.p, id: q.id, audio: true }", "{ m: 'l' + u.p, id: set.id + ':' + qi, audio: true }", "{ m: 'p' + u.p, id: set.id + ':' + key }"]],
  ['js/review.js', ["'p5', q.id", "'ph', q.id", 'item.kind, q.id, true']],
  ['js/grammar.js', ["{ m: 'g', id: u.id + ':' + qi }"]],
  ['js/reading.js', ["{ m: 'r', id: a.id + ':' + qi }"]],
  ['js/vocab.js', ["'ph', p.id"]],
  ['js/ear.js', ["{ m: 'ear', id, audio: true }", 'q.id)']],
];
T['各頁掛上:八支程式都在詳解方塊加按鈕,題號組法跟各頁的學習記錄一致(P6 組id:空格號、P7 組id:索引、聽力 l1 到 l4)'] = () => {
  const bad = [];
  PAGES.forEach(([f, needles]) => { const s = read(f); needles.forEach((n) => { if (!s.includes(n)) bad.push(f + ' 缺 ' + n); }); });
  return { ok: bad.length === 0, detail: bad.length ? bad.slice(0, 3).join(';') : PAGES.length + ' 支程式、' + PAGES.reduce((a, p) => a + p[1].length, 0) + ' 處' };
};
T['各頁掛上:每一頁 html 在 common.js、cloud.js、profile.js 之後載入 report.js;程式都包 window.REPORT,沒載到不會壞'] = () => {
  const pages = ['practice', 'listening', 'mock', 'review', 'grammar', 'reading', 'vocab', 'history'];
  const bad = pages.filter((p) => {
    const s = read(p + '.html'), i = s.indexOf('js/report.js');
    return !(i > s.indexOf('js/common.js') && i > s.indexOf('js/cloud.js') && i > s.indexOf('js/profile.js') && s.split('js/report.js').length === 2);
  });
  const unguarded = PAGES.map((p) => p[0]).filter((f) => { const s = read(f); return s.includes('REPORT.attach') && !s.includes('window.REPORT'); });
  return { ok: !bad.length && !unguarded.length, detail: '漏載 ' + bad + ';沒包 window.REPORT ' + unguarded };
};
T['practice 的 explainBox:有 ctx 就加按鈕,沒給 ctx 或沒載 REPORT 都不壞'] = () => {
  const src = read('js/practice.js').replace(/\r\n/g, '\n');
  const fn = /  function explainBox\(q, rec, extraTr, ctx\) \{[\s\S]*?\n  \}\n/.exec(src)[0];
  const outs = [];
  [true, false].forEach((withReport) => {
    const E = env();
    if (!withReport) vm.runInContext('window.REPORT = undefined;', E.ctx);
    E.ctx.LETTERS = ['A', 'B', 'C', 'D']; E.ctx.GRAMMAR_LINK = {};
    vm.runInContext(fn + '; this.__eb = explainBox;', E.ctx);
    const q = { answer: 1, explanation: '詳解', translation: '翻譯' };
    const a = E.ctx.__eb(q, { ok: true, c: 1 }, null, { m: 'p6', id: 'p6-b1-1:2' });
    const b = E.ctx.__eb(q, { ok: true, c: 1 }, null);
    const n = E.ctx.__eb(q, null, null, { m: 'p5', id: 'x' });
    const btn = a.byClass('report-btn')[0];
    outs.push([a.byClass('report-btn').length, b.byClass('report-btn').length, n, btn ? btn.attrs['aria-label'] : null]);
  });
  return { ok: outs[0][0] === 1 && outs[0][1] === 0 && outs[0][2] === null && outs[0][3] === '回報題目 Part 6 p6-b1-1:2' && outs[1][0] === 0, detail: J(outs) };
};
T['學習記錄:展開的詳解有按鈕,題號是各模組自己的 id(P5、P6 組id:空格號、P7、聽力 P1 與 P3、文法、文章題、片語);自然發音沒有'] = async () => {
  const list = [['p5', 'p5-b1-01'], ['p6', 'p6-b1-1:2'], ['p7', 'p7-b1-1:0'], ['l1', 'l1-01'], ['l3', 'l3-11:1'], ['g', 'ga-01:3'], ['r', 'art-1a:1'], ['ph', 'ph-101'], ['pn', 'ph-a:0']];
  const now = Date.now();
  const recs = list.map(([m, id], i) => ({ m, id, c: 0, ok: false, t: now - (list.length - i) * 1000 }));
  const H = await historyEnv(recs, { report: true });
  const labels = [], nSess = H.sessions().length;
  // 清單新的在前:第 0 次是最後一筆(pn);每一筆種類不同,各自一次,點進去展開那一題
  for (let i = 0; i < recs.length; i++) {
    const body = await H.openAt(i, 0);
    const b = body.byClass('report-btn')[0];
    labels.push(b ? b.attrs['aria-label'] : null);
  }
  const want = list.slice(0, 8).reverse().map((x) => x[1]);
  const got = labels.slice(1).map((l) => (l ? l.split(' ').pop() : null));
  return { ok: nSess === 9 && H.rows().length === 1 && labels[0] === null && J(got) === J(want), detail: J(labels) };
};

K.run(T);
