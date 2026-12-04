/* 學習記錄頁(js/history-core.js + js/history.js)的假環境:真題庫 + 假 DOM + 假 store + 假的瀏覽歷史,tools/test_report.js 與 tools/test_corrections.js 共用。
   record 是 hist 的紀錄 [{ m, id, c, ok, t }];opts.fetch 是假的 fetch(沒給就不給 fetch);opts.store 是其他要放的鍵;opts.search 是網址的 ?…;
   opts.state 是開頁時這一頁的 history.state(重新整理時瀏覽器會留著);opts.bankDb 是假的 BANK_DB(課程題)。
   回傳 { root, sessions(), enter(i), back(), rows(), open(i), openAt(s, i), ctx }:
     sessions() 清單上的每一次(新的在前);enter(i) 點進第 i 次;back() 按瀏覽器的上一頁;
     rows() 現在這一次裡的每一題;open(i) 展開第 i 題,回那題的 body(不能展開的題回那一列);openAt(s, i) 回清單、點進第 s 次、展開第 i 題。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const K = require('./owner_test_kit.js');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const H_SRC = (read('js/common.js').match(/function h\(tag[\s\S]*?\n}\r?\n/) || [''])[0];

/* 假的瀏覽歷史:pushState 疊一層、back 退一層並發 popstate */
function fakeHistory(ctx, state) {
  const pops = [];
  const stack = [{ state: state === undefined ? null : state, search: ctx.location.search }];
  let at = 0;
  const setUrl = (url) => { const s = String(url || ''); const i = s.indexOf('?'); ctx.location.search = i > -1 ? s.slice(i) : ''; };
  ctx.addEventListener = (t, fn) => { if (t === 'popstate') pops.push(fn); };
  ctx.removeEventListener = () => {};
  ctx.history = {
    get state() { return stack[at].state; },
    get length() { return stack.length; },
    pushState(state, _t, url) { setUrl(url); stack.splice(at + 1); stack.push({ state, search: ctx.location.search }); at = stack.length - 1; },
    replaceState(state, _t, url) { if (url !== undefined) setUrl(url); stack[at] = { state, search: ctx.location.search }; },
    back() { if (at === 0) return; at -= 1; ctx.location.search = stack[at].search; const st = stack[at].state; pops.forEach((f) => f({ state: st })); },
  };
}

async function historyEnv(records, opts) {
  const o = opts || {};
  const dom = K.fakeDom();
  Object.defineProperty(dom.Node.prototype, 'childNodes', { get() { return this.children; }, configurable: true });
  dom.Node.prototype.querySelectorAll = function () { return this.find((n) => ['BUTTON', 'INPUT', 'TEXTAREA'].includes(n.tagName) || (n.tagName === 'A' && n.attrs.href)); };
  const mem = new Map([['hist', JSON.stringify(records)]]);
  Object.keys(o.store || {}).forEach((k) => mem.set(k, JSON.stringify(o.store[k])));
  const root = new dom.Node('div');
  dom.body.append(root);
  const ctx = { console: { warn() {}, log() {}, error() {} }, document: dom.document, window: {}, setTimeout, clearTimeout, Promise, URLSearchParams,
    navigator: { onLine: true }, location: { pathname: '/history.html', search: o.search || '' }, Audio: function () { this.play = () => Promise.resolve(); this.pause = () => {}; } };
  ctx.window = ctx;
  fakeHistory(ctx, o.state);
  vm.createContext(ctx);
  ['data/part5.js', 'data/part6.js', 'data/part7.js', 'data/listening.js', 'data/grammar.js', 'data/articles.js', 'data/phrases.js', 'data/phonics.js', 'data/verbs.js']
    .forEach((f) => { try { vm.runInContext(read(f), ctx, { filename: f }); } catch (e) { /* 缺一個檔就缺那個模組 */ } });
  vm.runInContext(H_SRC, ctx);
  ctx.LETTERS = ['A', 'B', 'C', 'D'];
  ctx.$ = (sel) => (sel === '#history-root' ? root : null);
  ctx.store = { get: (k, fb) => (mem.has(k) ? JSON.parse(mem.get(k)) : fb), set: (k, v) => mem.set(k, JSON.stringify(v)) };
  if (o.fetch) ctx.fetch = o.fetch;
  if (o.bankDb) ctx.BANK_DB = o.bankDb;
  if (o.report) vm.runInContext(read('js/report.js'), ctx);
  if (o.report) {
    ctx.canKeepProgress = () => true;
    ctx.CLOUD = { enabled: false };
  }
  vm.runInContext(read('js/history-core.js'), ctx, { filename: 'js/history-core.js' });
  vm.runInContext(read('js/history.js'), ctx, { filename: 'js/history.js' });
  await K.settle();
  const sessions = () => root.byClass('hist-sess');
  const rows = () => root.byClass('hist-row');
  const enter = async (i) => { await sessions()[i].fire('click'); await K.settle(); return rows(); };
  const back = async () => { ctx.history.back(); await K.settle(); };
  const open = async (i) => {
    const r = rows()[i];
    const body = r.byClass('hist-row-body')[0];
    if (!body) return r;   // 題目已移除:不能展開,回那一列
    if (body.style.display === 'none') { await r.byClass('hist-row-head')[0].fire('click'); await K.settle(); }
    return body;
  };
  const openAt = async (s, i) => {
    if (!sessions().length) await back();
    await enter(s);
    return open(i || 0);
  };
  return { root, sessions, enter, back, rows, open, openAt, ctx, dom, mem };
}

module.exports = { historyEnv };
