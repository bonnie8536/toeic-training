/* 小雞第二階段的餵食面板(js/pet-ui.js)。
   用法:node tools/test_pet_ui_food.js
   - 開關都關:新的 pet-ui.js 跟第 1 步那版(tools/fixtures/pet_ui_step1.js)對同一組假 view() 畫出的卡片和面板,
     DOM 序列化後完全相同,焦點順序、掛的事件、呼叫 PET_STORE 與 ChickArt 的參數也相同。
     之後刻意改的地方列在 STEP1_LATER,第 1 步那版照同樣改過再比(基準檔不動)。
   - 開關打開:托盤、格子狀態與標籤、鍵盤、提示、吃東西的流程、走動開關、卡片的「餵牠」。
   載入真的 js/pet-ui.js 與 js/common.js 的 h(),配很小的假 DOM、假的 PET_STORE、ChickArt、FoodArt、PET、計時器。 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const REPO = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const H_SRC = (read('js/common.js').match(/function h\(tag[\s\S]*?\r?\n\}\r?\n/) || [''])[0];
if (!H_SRC) throw new Error('js/common.js 裡找不到 function h(tag, ...)');
const NEW_SRC = read('js/pet-ui.js'), SET_SRC = read('js/pet-ui-set.js');   // 設定列拆到 pet-ui-set.js(2026-11-24),要先載
const MASCOT_SRC = read('js/pet-mascot.js');   // 吉祥物(PET_PELICAN);opt.pelican 有給時才載,開關開的測試用假的 PelicanArt
/* 第 1 步之後刻意改的地方:[原本那一行, 改成]。2026-11-13 搜尋結果摘要:網站模式的小雞卡建立時就帶 data-nosnippet(test_seo 檢查) */
const STEP1_LATER = [
  /* 2026-11-26 預設名改「暴衝雞」、名字相關的標籤與輸入框提示(只改顯示的字) */
  ["(v || cur).status.name) || '小雞'; }", "(v || cur).status.name) || '暴衝雞'; }"],
  ["'aria-label': '幫小雞取名'", "'aria-label': '改名字'"],
  ["'aria-label': '小雞的名字', autocomplete", "'aria-label': '名字', placeholder: '暴衝雞', autocomplete"],
  ["    if (v.guest && v.cloud) out.push(h('p', { class: 'pet-note' }, '登入後換成帳號裡的小雞。'));", ''],
  ["const box = h('section', { class: 'pet-card pet-' + kind, 'aria-labelledby': idp + '-h' });",
    "const box = h('section', { class: 'pet-card pet-' + kind, 'aria-labelledby': idp + '-h', 'data-nosnippet': '' });"],
  /* 2026-11-21 文字精簡:保護卡的說明 */
  ["'漏掉一天會自動用掉一張保護卡。'", "'漏掉一天會用掉 1 張保護卡'"],
  /* 2026-11-21 標點:12 字內不用逗號、單行不加句號、訊息分兩行(發生什麼、原因或怎麼辦) */
  ["(t ? '，' + t : '')", "(t ? ' · ' + t : '')"],
  ["msg = '餵了 ' + n + ' 顆。';", "msg = '餵了 ' + n + ' 顆';"],
  ["'noFood') ? '' : '沒有存到，再試一次。';", "'noFood') ? '' : '沒有存到\\n再試一次';"],
  ["return what + '沒有改，這台裝置的日期不對，調好以後再改。';", "return what + '沒有改\\n請先調好這台裝置的日期';"],
  ["return what + '沒有改，這台先不能改小雞的資料。';", "return what + '沒有改\\n這台先不能改小雞的資料';"],
  ["    return '沒有存到，再試一次。';", "    return '沒有存到\\n再試一次';"],
  ["'小雞的資料是新版網頁存的，這台先不能餵。'", "'這台先不能餵\\n寵物的資料是新版網頁存的'"],
  ["'這台裝置的日期不對，調好以後再餵。'", "'這台先不能餵\\n請先調好這台裝置的日期'"],
  ["'小雞的資料讀不到，這台先不能餵。'", "'這台先不能餵\\n寵物的資料讀不到'"],
  ["'，保護卡 '", "' · 保護卡 '"],
  ["' 題。' : '改了從明天開始。'", "' 題' : '明天起生效'"],
  ["'餵牠（' + s.food + ' 顆）'", "'餵牠 · ' + s.food + ' 顆'"],
];
const OLD_SRC = STEP1_LATER.reduce((src, [from, to]) => {
  if (src.split(from).length !== 2) throw new Error('tools/fixtures/pet_ui_step1.js 裡找不到剛好一行:' + from);
  return src.replace(from, () => to);
}, read('tools/fixtures/pet_ui_step1.js'));

const NAMES = { grain: '飼料', corn: '玉米', greens: '青江菜', pea: '豌豆', berry: '藍莓', tomato: '小番茄', melon: '西瓜', yam: '地瓜', worm: '麵包蟲' };
const IDS = Object.keys(NAMES);
const RO_TEXT = { readOnly: '這台先不能餵\n寵物的資料讀不到', clock: '這台先不能餵\n請先調好這台裝置的日期' };

/* ---------- 假 DOM ---------- */
function makeDom(timers) {
  const doc = { visibilityState: 'visible', activeElement: null, listeners: {}, focusLog: [] };   // focusLog:每次 focus() 的元素與有沒有 preventScroll
  class Node {
    constructor(tag) {
      this.nodeType = 1; this.tagName = String(tag).toUpperCase(); this.kids = []; this.parentNode = null;
      this.attrs = {}; this.className = ''; this.style = {}; this.on = {}; this.hidden = false; this.inert = false; this.value = '';
      const self = this;
      this.classList = {
        add: c => { const s = self.className.split(/\s+/).filter(Boolean); if (!s.includes(c)) s.push(c); self.className = s.join(' '); },
        remove: c => { self.className = self.className.split(/\s+/).filter(x => x && x !== c).join(' '); },
        contains: c => self.className.split(/\s+/).includes(c),
        toggle: (c, on) => { const has = self.classList.contains(c); const want = on === undefined ? !has : !!on; if (want && !has) self.classList.add(c); if (!want && has) self.classList.remove(c); return want; },
      };
    }
    get children() { return this.kids.filter(k => k.nodeType === 1); }
    get firstChild() { return this.kids[0] || null; }
    get nextSibling() { const p = this.parentNode; return p ? p.kids[p.kids.indexOf(this) + 1] || null : null; }
    get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === doc.body; }
    get offsetParent() { if (!this.isConnected) return null; let n = this; while (n) { if (n.hidden) return null; n = n.parentNode; } return this.parentNode; }
    get offsetWidth() { return 100; }
    get disabled() { return 'disabled' in this.attrs; }
    get textContent() { return this.kids.map(k => k.textContent).join(this.kids.length > 1 && this.kids.every(k => k.nodeType === 1 && k.tagName === 'P') ? '\n' : ''); }
    set textContent(t) { this.replaceChildren(); if (t) this.append(doc.createTextNode(t)); }
    set innerHTML(v) { this.kids = []; this.html = v; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    hasAttribute(k) { return k in this.attrs; }
    removeAttribute(k) { delete this.attrs[k]; }
    adopt(n) { if (n.parentNode) n.remove(); n.parentNode = this; return n; }
    append(...ns) { ns.forEach(n => { n = n.nodeType ? n : doc.createTextNode(n); this.kids.push(this.adopt(n)); }); }
    prepend(...ns) { ns.reverse().forEach(n => { this.kids.unshift(this.adopt(n)); }); }
    after(n) { const p = this.parentNode; p.adopt(n); p.kids.splice(p.kids.indexOf(this) + 1, 0, n); }
    before(n) { const p = this.parentNode; p.adopt(n); p.kids.splice(p.kids.indexOf(this), 0, n); }
    remove() { const p = this.parentNode; if (!p) return; p.kids.splice(p.kids.indexOf(this), 1); this.parentNode = null; }
    replaceChildren(...ns) { this.kids.slice().forEach(k => { k.parentNode = null; }); this.kids = []; this.append(...ns); }
    contains(n) { while (n) { if (n === this) return true; n = n.parentNode; } return false; }
    addEventListener(t, f) { (this.on[t] = this.on[t] || []).push(f); }
    removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter(x => x !== f); }
    fire(t, extra) {
      const ev = Object.assign({ type: t, target: this, currentTarget: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} }, extra);
      (this.on[t] || []).slice().forEach(f => f(ev));
      return ev;
    }
    focus(o) { doc.focusLog.push({ el: this, preventScroll: !!(o && o.preventScroll) }); const was = doc.activeElement; if (was === this) return; doc.activeElement = this; if (was && was.fire) was.fire('blur'); this.fire('focus'); }
    select() {}
    setPointerCapture() {}
    getContext() {
      if (this.tagName !== 'CANVAS') return null;
      if (this._g) return this._g;
      const log = this.ctxLog = [], props = { fillStyle: '' };
      const fmt = a => (typeof a === 'number' ? a.toFixed(2) : String(a));
      this._g = new Proxy({}, { get: (t, k) => (k in props ? props[k] : (...a) => { log.push(String(k) + '(' + a.map(fmt).join(',') + ')'); }),
        set: (t, k, v) => { props[k] = v; log.push(String(k) + '=' + fmt(v)); return true; } });
      return this._g;
    }
    matches(sel) { return sel.split(',').some(s => simple(this, s.trim())); }
    closest(sel) { let n = this; while (n && n.nodeType === 1) { if (n.matches(sel)) return n; n = n.parentNode; } return null; }
    all() { const out = []; this.kids.forEach(k => { if (k.nodeType === 1) { out.push(k); out.push(...k.all()); } }); return out; }
    querySelectorAll(sel) { return this.all().filter(n => n.matches(sel)); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }
  function simple(n, s) {
    const m = s.match(/^([a-z0-9]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/i);
    if (!m) return false;
    if (m[1] && n.tagName !== m[1].toUpperCase()) return false;
    if (m[2] && !m[2].split('.').filter(Boolean).every(c => n.classList.contains(c))) return false;
    for (const a of (m[3].match(/\[[^\]]+\]/g) || [])) {
      const [, k, v] = a.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/) || [];
      if (!k || !(k in n.attrs) || (v !== undefined && n.attrs[k] !== v)) return false;
    }
    return true;
  }
  doc.createElement = tag => new Node(tag);
  doc.createTextNode = t => ({ nodeType: 3, textContent: String(t), parentNode: null, remove() { const p = this.parentNode; if (p) { p.kids.splice(p.kids.indexOf(this), 1); this.parentNode = null; } } });
  doc.body = new Node('body');
  doc.ids = {};
  doc.getElementById = id => doc.ids[id] || doc.body.all().find(n => n.attrs.id === id) || null;
  doc.querySelector = sel => doc.body.querySelector(sel);
  doc.addEventListener = (t, f) => { (doc.listeners[t] = doc.listeners[t] || []).push(f); };
  doc.removeEventListener = (t, f) => { doc.listeners[t] = (doc.listeners[t] || []).filter(x => x !== f); };
  doc.key = (key, extra) => { const ev = Object.assign({ key, shiftKey: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} }, extra); (doc.listeners.keydown || []).slice().forEach(f => f(ev)); return ev; };
  return doc;
}

/* 計時器:advance(ms) 依時間順序執行 */
function makeTimers() {
  let now = 0, seq = 1;
  const list = [];
  return {
    set(f, ms) { const id = seq++; list.push({ id, at: now + (ms || 0), f }); return id; },
    clear(id) { const i = list.findIndex(t => t.id === id); if (i >= 0) list.splice(i, 1); },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        list.sort((a, b) => a.at - b.at || a.id - b.id);
        const t = list[0];
        if (!t || t.at > end) break;
        list.shift(); now = t.at; t.f();
      }
      now = end;
    },
    get count() { return list.length; },
  };
}

/* ---------- 假資料 ---------- */
function status(over) {
  return Object.assign({ today: '2026-11-02', name: '小黃', streak: 5, shields: 1, practicedDays: 12, todayCount: 12, goal: 20, nextGoal: 20,
    metToday: false, food: 4, sleeping: false, hungry: false, totalMet: 23 }, over || {});
}
function pantry(over) {
  return Object.assign({ stock: { corn: 2, pea: 0, yam: 9 }, order: ['corn', 'pea', 'yam'], practiced: true, ateToday: false, ateFood: null,
    gotToday: { id: 'g:ga-01', food: 'pea' }, canSnack: true, fav: 'greens', favKnown: false, ateCount: 0, ateMax: 3, gotAll: [{ id: 'g:ga-01', food: 'pea' }] }, over || {});
}
/* 開關都關時 pet-store 給的 view(第 1 步那版的鍵) */
function oldView(kind) {
  const base = { on: true, cloud: false, guest: true, readOnly: false, reason: '', newer: false, pet: { v: 1, days: { '2026-11-01': 3, '2026-11-02': 12 } } };
  const k = {
    normal: { status: status() },
    hungry: { status: status({ hungry: true, food: 5, metToday: false }) },
    sleep: { status: status({ sleeping: true }) },
    met: { status: status({ food: 0, metToday: true, todayCount: 25 }) },
    bad: { readOnly: true, reason: 'readOnly', status: status() },
    newer: { readOnly: true, reason: 'readOnly', newer: true, status: status() },
    clock: { readOnly: true, reason: 'clock', status: status() },
    guest: { cloud: true, guest: true, status: status() },
    nofood: { status: status({ food: 0, streak: 0, shields: 0, practicedDays: 0, todayCount: 0, totalMet: 0, hungry: true }) },
  }[kind];
  if (!k) throw new Error(kind);
  return Object.assign({}, base, k);
}
function foodView(over) {
  over = over || {};
  const v = Object.assign(oldView(over.kind || 'normal'), { food: true, pantry: pantry(over.pantry) });
  if (over.status) v.status = status(Object.assign({}, v.status, over.status));
  if (over.readOnly) Object.assign(v, { readOnly: true, reason: over.reason || 'readOnly' });
  if (over.roamV2) { v.roamV2 = true; v.roam = over.roam !== false; }
  return v;
}

/* ---------- 載入一個頁面 ---------- */
/* 測試用的鵜鶘:寵物要的姿勢與欄位齊全('full');'noEat' 少了 eat(還沒畫完),'noCues' 少了 cues。animate 記在同一個 log,多一個 art: 'pelican' */
function pelicanStub(log, state, kind) {
  const n = { idle: 8, happy: 14, sleep: 7, hungry: 8, eat: 8, nope: 6, walk: 8, run: 6 };
  const poses = Object.keys(n).filter(p => !(kind === 'noEat' && p === 'eat'));
  const A = {
    poses, metrics: { width: 300, height: 280, ground: 258 },
    frameCount: p => (poses.includes(p) ? n[p] : 0), holds: p => (poses.includes(p) ? Array(n[p]).fill(1) : []),
    calm: { idle: 0, happy: 13, sleep: 3, hungry: 0, eat: 3, nope: 5, walk: 0, run: 1 }, fps: { idle: 5, happy: 8, sleep: 3, hungry: 4, eat: 8, nope: 8, walk: 8, run: 12 },
    facing: 'left', travel: { walk: 10, run: 20, fly: 0 },
    cues: { eat: { ready: 0, bite: [3, 5], tip: [42, 250] }, happy: { land: 9, spin: 4 } },
    drawFrame() { log.drawFrame++; },
    animate: (c, o) => { log.animate.push(Object.assign({ art: 'pelican' }, o, { onTick: typeof o.onTick })); state.tick = o.onTick; log.poses.push('pel:' + o.pose);
      return { pose: o.pose, setPose(p) { this.pose = p; log.poses.push('pel:' + p); }, stop() {}, setFps() {}, show(k, v, p) { if (p) this.pose = p; log.poses.push('pel:show:' + this.pose + ':' + k); } }; },
  };
  if (kind === 'noCues') delete A.cues;
  return A;
}
function load(opt) {
  const timers = makeTimers();
  const doc = makeDom(timers);
  const log = { animate: [], poses: [], mounts: [], render: [], calls: [], win: [], storage: {}, drawFrame: 0, sfx: [] };
  const state = { view: opt.view, mascot: opt.mascot };   // mascot:開頁時學生選的那隻(withMascot 時;沒給是鵜鶘)
  const mm = q => ({ matches: /reduced-motion/.test(q) ? !!opt.reduce : /orientation/.test(q) ? !!opt.land : false, addEventListener() {}, removeEventListener() {} });
  const ctx = {
    document: doc, console,
    setTimeout: (f, ms) => timers.set(f, ms), clearTimeout: id => timers.clear(id), setInterval: () => 0, clearInterval() {},
    matchMedia: mm,
    addEventListener(t, f) { log.win.push(t); (state.wl = state.wl || {})[t] = (state.wl[t] || []).concat(f); },
    MutationObserver: class { observe() {} },
    PET: { foodName: id => (id === 'grain' ? '飼料' : NAMES[id] || '') },
    ChickArt: {
      metrics: { width: 240, height: 280, ground: 254 }, holds: () => [1], calm: { idle: 1, eat: 3, nope: 5, happy: 0, hungry: 0, sleep: 0 },
      drawFrame() { log.drawFrame++; },
      animate: (c, o) => { log.animate.push(Object.assign({}, o, { onTick: typeof o.onTick })); state.tick = o.onTick; log.poses.push(o.pose);
        return { pose: o.pose, setPose(p) { this.pose = p; log.poses.push(p); }, stop() {}, setFps() {}, show(k, v, p) { if (p) this.pose = p; log.poses.push('show:' + this.pose + ':' + k); } }; },
    },
    FoodArt: {
      ids: IDS, metrics: { width: 100, height: 100, ground: 84 }, chickImpactFrames: [3, 5],
      info: Object.fromEntries(IDS.map(id => [id, { name: NAMES[id], steps: 3 }])),
      render: (id, o) => { log.render.push([id, o]); return { width: 40, height: 40 }; },
      mount: (cv, id, o) => { const m = { id, opt: o, bites: 0, stopped: false, bite() { this.bites++; }, finish() { this.done = true; if (o && o.onDone) o.onDone(id); }, stop() { this.stopped = true; }, reset() {}, setFood() {} }; log.mounts.push(m); return m; },
    },
    holdForAccount: () => state.hold === true,   // common.js:帳號那一邊存不進去時擋下這一下(吉祥物那一列用)
    localStorage: opt.noStorage ? undefined : {
      getItem: k => (k in log.storage ? log.storage[k] : null),
      setItem: (k, v) => { log.storage[k] = String(v); },
    },
    PET_STORE: Object.assign({
      on: true,
      view: () => { const v = typeof state.view === 'function' ? state.view() : state.view; return opt.withMascot ? Object.assign({}, v, { mascot: state.mascot || 'pelican' }) : v; },
      feed: async () => { log.calls.push('feed'); return state.feedRes || { ok: true }; },
      setGoal: async n => { log.calls.push('goal' + n); return { ok: true }; },
      rename: async () => { log.calls.push('rename'); return { ok: true }; },
    }, opt.food === undefined ? {} : { food: opt.food }, opt.roam2 === undefined ? {} : { roamV2: opt.roam2 },
    opt.food ? {
      eat: f => { log.calls.push('eat:' + f); const r = (state.eat || (() => ({ ok: true, reason: null, left: 1 })))(f); if (r.saved === undefined) r.saved = state.saved || Promise.resolve({ ok: true }); return r; },
      earn: async () => ({ result: 'off' }),
    } : {}, opt.roam2 ? { setRoam: v => { log.calls.push('roam:' + v); return state.roamRes || Promise.resolve({ ok: true }); } } : {},
    opt.withMascot ? { setMascot: k => {   // 跟 pet-store 一樣:同步寫、成功就送 pet:change
      log.calls.push('mascot:' + k); const r = state.mascotRes || { ok: true, mascot: k };
      if (r.ok) { state.mascot = k; ((state.wl && state.wl['pet:change']) || []).forEach(f => f({ detail: null })); }
      return r;
    } } : {}),
  };
  if (opt.noStorage) Object.defineProperty(ctx, 'localStorage', { get() { throw new Error('blocked'); } });
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(H_SRC + '\nthis.h = h;', ctx);
  if (opt.home) { doc.ids['daily-home'] = doc.createElement('section'); doc.body.append(doc.ids['daily-home']); }
  if (opt.me) { doc.ids['me-root'] = doc.createElement('div'); doc.body.append(doc.ids['me-root']); }
  if (opt.ensure) ctx.UI = { art: { ensure: (names) => opt.ensure(ctx, names) } };   // js/ui.js 的 UI.art.ensure(鵜鶘的圖晚到)
  if (opt.sfx) ctx.UI = Object.assign(ctx.UI || {}, { sfx: (n) => { log.sfx.push(n); } });   // js/ui.js 的 UI.sfx(假的:只記名字;開關、間隔由 sfx.js 自己擋)
  if (opt.currentScript) doc.currentScript = { src: opt.currentScript };   // 這支 pet-ui.js 的網址(補載 pet-ui-set.js 用)
  if (opt.pelican !== undefined) {
    ctx.PET_PELICAN = opt.pelican;
    if (opt.pelArt) ctx.PelicanArt = pelicanStub(log, state, opt.pelArt);
    vm.runInContext(MASCOT_SRC, ctx);
  }
  if (!opt.noSet && opt.src !== OLD_SRC) vm.runInContext(SET_SRC, ctx);   // 第 1 步那版自己有設定列,不用載
  vm.runInContext(opt.src || NEW_SRC, ctx);
  const pg = { doc, ctx, log, state, timers };
  pg.emit = (t) => (state.wl && state.wl[t] || []).forEach(f => f({ detail: null }));
  pg.open = (o) => { const b = doc.createElement('button'); doc.body.append(b); b.focus(); ctx.PET_UI.openSheet(b, o); pg.opener = b; pg.sheet = doc.body.querySelector('.pet-sheet'); return pg.sheet; };
  pg.tile = id => pg.sheet.querySelector('[data-focus="food-' + id + '"]');
  pg.tiles = () => pg.sheet.querySelectorAll('.pet-tile');
  pg.live = () => pg.sheet.querySelector('.pet-msg').textContent;
  pg.count = id => pg.tile(id).querySelector('.pet-tile-c').textContent;
  return pg;
}
const flush = () => new Promise(r => setImmediate(r));
function ser(n) {
  if (n.nodeType === 3) return JSON.stringify(n.textContent);
  const a = Object.keys(n.attrs).sort().map(k => k + '=' + JSON.stringify(n.attrs[k])).join(' ');
  const ev = Object.keys(n.on).sort().map(t => t + ':' + n.on[t].length).join(',');
  return '<' + n.tagName + ' class="' + n.className + '" ' + a + (n.hidden ? ' hidden' : '') + (n.inert ? ' inert' : '') + (n.html ? ' html' : '') +
    ' style=' + JSON.stringify(n.style) + ' ev=' + ev + '>' + n.kids.map(ser).join('') + '</' + n.tagName + '>';
}
function focusOrder(root) {
  return root.querySelectorAll('button, a[href], input').filter(n => !n.disabled && n.offsetParent !== null && n.getAttribute('tabindex') !== '-1')
    .map(n => n.tagName + '.' + n.className + '#' + (n.getAttribute('data-focus') || n.getAttribute('aria-label') || n.textContent));
}

const T = {};

/* ================= A. 開關都關:跟第 1 步那版完全相同 ================= */
const KINDS = ['normal', 'hungry', 'sleep', 'met', 'bad', 'newer', 'clock', 'guest', 'nofood'];
const FLAG_SETS = [
  ['旗子沒給', {}],
  ['旗子是 false', { food: false, roam2: false }],
];
async function snapshot(src, flags, kind, where, steps) {
  const pg = load(Object.assign({ src, view: oldView(kind) }, flags, where === 'home' ? { home: true } : where === 'me' ? { me: true } : {}));
  const out = [];
  const shot = (tag) => out.push(tag + ' ' + ser(pg.doc.body) + ' focus=' + (pg.doc.activeElement ? ser(pg.doc.activeElement).slice(0, 200) : 'none') + ' order=' + focusOrder(pg.doc.body).join('|'));
  shot('load');
  if (where === 'sheet' || where === 'sheetMe') { pg.open(where === 'sheetMe' ? { noGoal: true } : undefined); shot('open'); }
  else if (where === 'home' || where === 'me') {
    const pic = pg.doc.body.querySelector('.pet-pic');
    pic.fire('click'); pg.sheet = pg.doc.body.querySelector('.pet-sheet'); shot('cardOpen');
  }
  for (const s of steps) {
    if (s === 'feed') { const b = pg.doc.body.querySelector('[data-focus="feed"]'); if (b) { b.focus(); b.fire('click'); } }
    if (s === 'goal') { const b = pg.doc.body.querySelector('[data-focus="goal40"]'); if (b) { b.focus(); b.fire('click'); } }
    if (s === 'tab') { pg.doc.key('Tab'); pg.doc.key('Tab', { shiftKey: true }); }
    if (s === 'esc') pg.doc.key('Escape');
    await flush(); await flush();
    shot(s);
  }
  out.push('animate ' + JSON.stringify(pg.log.animate) + ' poses ' + pg.log.poses.join(',') + ' calls ' + pg.log.calls.join(',') + ' win ' + pg.log.win.join(',') + ' storage ' + JSON.stringify(pg.log.storage) + ' timers ' + pg.timers.count);
  return out;
}
for (const [fname, flags] of FLAG_SETS) {
  for (const where of ['sheet', 'sheetMe', 'home', 'me']) {
    T['開關都關(' + fname + '):' + where + ' 的 DOM、焦點、事件、呼叫跟第 1 步那版相同(9 種 view)'] = async () => {
      const bad = [];
      for (const kind of KINDS) {
        const steps = ['feed', 'goal', 'tab', 'esc'];
        const a = await snapshot(OLD_SRC, flags, kind, where, steps);
        const b = await snapshot(NEW_SRC, flags, kind, where, steps);
        for (let i = 0; i < Math.max(a.length, b.length); i++) {
          if (a[i] !== b[i]) { bad.push(kind + ' 第 ' + i + ' 張:\n舊 ' + String(a[i]).slice(0, 600) + '\n新 ' + String(b[i]).slice(0, 600)); break; }
        }
      }
      return { ok: bad.length === 0, detail: bad.join('\n') };
    };
  }
}
T['開關都關:view 就算多了 pantry、roam 也不畫托盤和開關(只認 PET_STORE.food / roamV2 === true)'] = async () => {
  const v = foodView({ roamV2: true });
  const a = await snapshot(OLD_SRC, { food: false, roam2: false }, 'normal', 'sheet', []);
  const pg = load({ view: v, food: false, roam2: false });
  pg.open();
  return { ok: !pg.sheet.querySelector('.pet-tray') && !pg.sheet.querySelector('.pet-switch-row') && !!pg.sheet.querySelector('.pet-feed') && a.length > 0,
    detail: JSON.stringify({ tray: !!pg.sheet.querySelector('.pet-tray'), sw: !!pg.sheet.querySelector('.pet-switch-row') }) };
};
T['開關都關:旗子是字串 "true" 也不算開'] = async () => {
  const pg = load({ view: foodView({ roamV2: true }), food: 'true', roam2: 1 });
  pg.open();
  return { ok: !pg.sheet.querySelector('.pet-tray') && !pg.sheet.querySelector('.pet-switch-row'), detail: '' };
};

/* ================= B. 四種開關組合 ================= */
for (const [food, roam2] of [[false, false], [true, false], [false, true], [true, true]]) {
  T['開關組合 PET_FOOD=' + food + ' PET_ROAM_V2=' + roam2 + ':面板畫得出來,托盤與走動開關照開關出現'] = async () => {
    const pg = load({ view: foodView({ roamV2: roam2 }), food, roam2 });
    pg.open();
    const tray = pg.sheet.querySelector('.pet-tray'), row = pg.sheet.querySelector('.pet-switch-row');
    const feedBtn = pg.sheet.querySelector('.pet-feed');
    return { ok: !!tray === food && !!row === roam2 && !!feedBtn === !food && !!pg.sheet.querySelector('.pet-big'),
      detail: JSON.stringify({ tray: !!tray, row: !!row, feedBtn: !!feedBtn }) };
  };
}

/* ================= C. 版面與托盤 ================= */
T['食物面板的順序:把手、×、名字、舞台、點心那一行、托盤、提示、今天、live、其他'] = async () => {
  const pg = load({ view: foodView({ roamV2: true }), food: true, roam2: true });
  pg.open();
  const seq = pg.sheet.children.map(n => n.className.split(' ')[0]);
  const want = ['pet-sheet-top', 'modal-close', 'pet-sheet-head', 'pet-stage', 'pet-snack-line', 'pet-tray', 'pet-hint', 'pet-sheet-body', 'pet-msg', 'pet-sheet-body'];
  const stage = pg.sheet.querySelector('.pet-stage');
  const big = stage && stage.querySelector('canvas.pet-big'), sf = stage && stage.querySelector('canvas.pet-stage-food');
  const body = pg.sheet.querySelectorAll('.pet-sheet-body');
  const rest = body[1].children.map(n => n.className.split(' ')[0]);
  return { ok: JSON.stringify(seq) === JSON.stringify(want) && !!big && !!sf && sf.hidden && sf.getAttribute('aria-hidden') === 'true' &&
    !body[0].querySelector('.pet-act') && !pg.sheet.querySelector('.pet-feed') &&
    JSON.stringify(rest) === JSON.stringify(['pet-grow', 'pet-goal', 'pet-switch-row', 'pet-note']),
    detail: JSON.stringify({ seq, rest }) };
};
T['托盤:role=toolbar、aria-label=食物;第一格飼料,後面照 pantry.order'] = async () => {
  const pg = load({ view: foodView({ pantry: { order: ['corn', 'pea', 'yam', 'worm'], stock: { corn: 2, pea: 0, yam: 9, worm: 1 } } }), food: true });
  pg.open();
  const tray = pg.sheet.querySelector('.pet-tray');
  const ids = pg.tiles().map(b => b.getAttribute('data-focus'));
  return { ok: tray.getAttribute('role') === 'toolbar' && tray.getAttribute('aria-label') === '食物' && JSON.stringify(ids) === JSON.stringify(['food-grain', 'food-corn', 'food-pea', 'food-yam', 'food-worm']),
    detail: JSON.stringify(ids) };
};
T['格子:button[type=button]、圖只畫一張(render size 40 variant 0,不 mount)、名字、份數、提示接 aria-describedby'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  pg.timers.advance(1000);   // 小圖在面板第一格之後才畫
  const b = pg.tile('corn'), g = pg.tile('grain');
  const sr = pg.doc.getElementById('pet-tip-corn');
  const renders = pg.log.render.filter(r => r[1] && r[1].size === 40);
  const trayMounts = pg.log.mounts.filter(m => m.opt && m.opt.size === 40);
  return { ok: b.tagName === 'BUTTON' && b.getAttribute('type') === 'button' && !!b.querySelector('canvas.pet-tile-cv') && b.querySelector('.pet-tile-n').textContent === '玉米' &&
    pg.count('corn') === '2 份' && pg.count('grain') === '4 顆' && b.getAttribute('aria-describedby') === 'pet-tip-corn' && g.getAttribute('aria-describedby') === null &&
    !!sr && sr.classList.contains('pet-sr') && sr.textContent === '玉米要壓碎' &&
    pg.doc.getElementById('pet-tip-yam') === null && pg.tile('yam').getAttribute('aria-describedby') === null &&
    renders.length === 4 && renders.every(r => r[1].variant === 0) && trayMounts.length === 0,
    detail: JSON.stringify({ renders: renders.map(r => r[0] + JSON.stringify(r[1])), mounts: trayMounts.length, c: pg.count('corn'), g: pg.count('grain') }) };
};

/* 托盤小圖是完整的塗鴉畫法,9 種在點下去那一下同步畫要 300 毫秒以上(手機慢 4 倍時);
   點下去時只放空白的畫布,面板出來以後一格一格畫(每格一個畫面),同一頁再打開就直接用畫好的 */
T['托盤小圖不在點下去那一下畫:openSheet 回來時 render 0 次、畫布大小已經定好;之後一格一格補上,每格各畫一次;同一頁再打開直接用畫好的'] = async () => {
  const pg = load({ view: foodView({ pantry: { order: ['corn', 'pea', 'yam', 'worm'], stock: { corn: 2, pea: 0, yam: 9, worm: 1 } } }), food: true });
  pg.open();
  const r40 = () => pg.log.render.filter(r => r[1] && r[1].size === 40).length;
  const drawn = () => pg.tiles().map(b => b.querySelector('canvas.pet-tile-cv')).filter(c => (c.ctxLog || []).some(x => /^drawImage/.test(x))).length;
  const sync = r40(), sized = pg.tiles().every(b => { const c = b.querySelector('canvas.pet-tile-cv'); return c.width > 0 && c.height > 0; });
  const d0 = drawn();
  pg.timers.advance(20);
  const step1 = r40();
  pg.timers.advance(1000);
  const all = r40(), d1 = drawn();
  pg.doc.key('Escape'); pg.timers.advance(1000);
  pg.open();
  const again = r40() - all, d2 = drawn();
  return { ok: sync === 0 && d0 === 0 && sized && step1 <= 1 && all === 5 && d1 === 5 && again === 0 && d2 === 5,
    detail: JSON.stringify({ sync, d0, sized, step1, all, d1, again, d2 }) };
};
T['面板在小圖畫完之前就關掉:不再畫、不丟錯'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  pg.doc.key('Escape');
  const before = pg.log.render.length;
  pg.timers.advance(2000);
  return { ok: pg.log.render.filter(r => r[1] && r[1].size === 40).length === 0 && pg.log.render.length === before, detail: String(pg.log.render.length) };
};

/* ================= D. 格子狀態與標籤(契約第 6 節的表) ================= */
const LABEL_CASES = [
  ['飼料有', {}, 'grain', '飼料 · 4 顆 · 全部餵牠', [], false],
  ['飼料 0', { status: { food: 0 } }, 'grain', '飼料 · 0 顆', ['is-empty'], true],
  ['點心可以餵', {}, 'corn', '玉米 · 2 份 · 餵一份', [], false],
  ['點心 0 份', {}, 'pea', '豌豆 · 0 份', ['is-empty'], true],
  ['今天還沒練習', { pantry: { practiced: false, canSnack: false, gotToday: null }, status: { todayCount: 0 } }, 'corn', '玉米 · 2 份 · 今天練習後才能餵', ['is-locked'], true],
  ['今天的 3 份點心餵過了', { pantry: { ateToday: true, ateCount: 3, ateFood: 'pea', canSnack: false } }, 'corn', '玉米 · 2 份 · 今天的 3 份點心餵過了', ['is-done'], true],
  ['今天餵了 1 份,還能再餵', { pantry: { ateToday: true, ateCount: 1, ateFood: 'pea', canSnack: true } }, 'corn', '玉米 · 2 份 · 餵一份', [], false],
  ['今天餵了 2 份,還能再餵', { pantry: { ateToday: true, ateCount: 2, ateFood: 'pea', canSnack: true } }, 'corn', '玉米 · 2 份 · 餵一份', [], false],
  ['滿了', {}, 'yam', '地瓜 · 9 份 · 滿了 · 餵一份', ['is-full'], false],
  ['最愛(favKnown)', { pantry: { fav: 'corn', favKnown: true } }, 'corn', '玉米 · 最喜歡 · 2 份 · 餵一份', ['is-fav'], false],
  ['最愛還不知道時不寫', { pantry: { fav: 'corn', favKnown: false } }, 'corn', '玉米 · 2 份 · 餵一份', [], false],
];
for (const [name, over, id, label, cls, dis] of LABEL_CASES) {
  T['格子標籤:' + name + ' → 「' + label + '」'] = async () => {
    const pg = load({ view: foodView(over), food: true });
    pg.open();
    const b = pg.tile(id);
    const hasCls = cls.every(c => b.classList.contains(c));
    const others = ['is-empty', 'is-locked', 'is-done', 'is-full', 'is-fav', 'is-busy'].filter(c => !cls.includes(c)).every(c => !b.classList.contains(c));
    const d = b.getAttribute('aria-disabled') === 'true';
    return { ok: b.getAttribute('aria-label') === label && hasCls && others && d === dis && !b.disabled,
      detail: JSON.stringify({ label: b.getAttribute('aria-label'), cls: b.className, dis: b.getAttribute('aria-disabled') }) };
  };
}
T['滿了:份數寫「9 份」,「滿了」自己一行(.pet-tile-f,跟預覽一樣);沒滿的格子那一行空著;最愛有愛心(.pet-heart),還不知道時沒有'] = async () => {
  const pg = load({ view: foodView({ pantry: { fav: 'corn', favKnown: true } }), food: true });
  pg.open();
  const pg2 = load({ view: foodView(), food: true });
  pg2.open();
  const full = id => { const e = pg.tile(id).querySelector('.pet-tile-f'); return e ? e.textContent : null; };
  const kids = pg.tile('yam').children.map(n => n.className);
  return { ok: pg.count('yam') === '9 份' && full('yam') === '滿了' && full('corn') === '' && full('grain') === '' && kids.indexOf('pet-tile-f') === kids.indexOf('pet-tile-c') + 1 &&
    pg.tile('yam').getAttribute('aria-label') === '地瓜 · 9 份 · 滿了 · 餵一份' &&
    !!pg.tile('corn').querySelector('.pet-heart') && !pg2.tile('corn').querySelector('.pet-heart') && !pg.tile('yam').querySelector('.pet-heart'),
    detail: JSON.stringify({ c: pg.count('yam'), f: full('yam'), kids, label: pg.tile('yam').getAttribute('aria-label') }) };
};
T['唯讀:托盤整排變淡(is-ro)、每格 aria-disabled,下面放現有的唯讀說明;點了不吃不餵'] = async () => {
  const bad = [];
  for (const reason of ['readOnly', 'clock']) {
    const pg = load({ view: foodView({ readOnly: true, reason }), food: true });
    pg.open();
    const all = pg.tiles().every(b => b.getAttribute('aria-disabled') === 'true');
    const hint = pg.sheet.querySelector('.pet-hint').textContent;
    pg.tile('corn').fire('click'); pg.tile('grain').fire('click');
    await flush();
    if (!(pg.sheet.querySelector('.pet-tray').classList.contains('is-ro') && all && hint === RO_TEXT[reason] && pg.log.calls.length === 0 && !pg.sheet.querySelector('.pet-pen')))
      bad.push(reason + ' ' + JSON.stringify({ all, hint, calls: pg.log.calls }));
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};

/* ================= E. 點心那一行、提示、沒有食物 ================= */
T['點心那一行:今天的券有舊的地瓜(y)或麵包蟲(w:)而且還沒吃:「今天拿到 1 份地瓜」「今天拿到 1 份麵包蟲」(看不出是不是從結束畫面拿的);不是第一張也講;吃滿 3 份照樣寫吃過'] = async () => {
  const t = over => { const pg = load({ view: foodView(over), food: true }); pg.open(); return pg.sheet.querySelector('.pet-snack-line').textContent; };
  const one = (id, food) => ({ gotToday: { id, food }, gotAll: [{ id, food }] });
  const y = t({ pantry: one('y', 'yam') }), ws = t({ pantry: one('w:s1', 'worm') }), wa = t({ pantry: one('w:a2', 'worm') });
  const ya = t({ pantry: Object.assign(one('y', 'yam'), { ateToday: true, ateCount: 3 }) }), g = t({ pantry: one('g:ga-01', 'pea') });
  const second = t({ pantry: { gotToday: { id: 'd', food: 'corn' }, gotAll: [{ id: 'd', food: 'corn' }, { id: 'y', food: 'yam' }] } });
  return { ok: y === '今天拿到 1 份地瓜' && ws === '今天拿到 1 份麵包蟲' && wa === ws && ya === '今天的 3 份點心都吃了 · 明天再餵' && g === '' && second === y, detail: JSON.stringify([y, ws, wa, ya, g, second]) };
};
T['點心那一行:吃滿 3 份「今天的 3 份點心都吃了 · 明天再餵」;吃了 1、2 份「今天吃了 N 份點心，還能再餵 M 份。」;今天的券是 m 還沒吃「今天拿到 1 份青江菜」;其他空的'] = async () => {
  const t = over => { const pg = load({ view: foodView(over), food: true }); pg.open(); return pg.sheet.querySelector('.pet-snack-line').textContent; };
  const m = { gotToday: { id: 'm', food: 'greens' }, gotAll: [{ id: 'm', food: 'greens' }] };
  const a = t({ pantry: { ateToday: true, ateCount: 3, canSnack: false } }), b = t({ pantry: m }), c = t({}), d = t({ pantry: Object.assign({}, m, { ateToday: true, ateCount: 3, canSnack: false }) });
  const a1 = t({ pantry: { ateToday: true, ateCount: 1 } }), a2 = t({ pantry: { ateToday: true, ateCount: 2 } });
  return { ok: a === '今天的 3 份點心都吃了 · 明天再餵' && b === '今天拿到 1 份青江菜' && c === '' && d === a && a1 === '今天吃了 1 份點心 · 還能再餵 2 份' && a2 === '今天吃了 2 份點心 · 還能再餵 1 份', detail: JSON.stringify([a, b, c, d, a1, a2]) };
};
T['點心那一行:10/23 起地瓜、麵包蟲的券記在自己的 id(y_<來源>、w:s1_<來源>),結束畫面講過了,打開面板不再講'] = async () => {
  const t = over => { const pg = load({ view: foodView(over), food: true }); pg.open(); return pg.sheet.querySelector('.pet-snack-line').textContent; };
  const one = (id, food) => ({ gotToday: { id, food }, gotAll: [{ id, food }] });
  const a = t({ pantry: one('y_p5', 'yam') }), b = t({ pantry: one('w:s1_g:ga-01', 'worm') }), c = t({ pantry: one('w:a12_iv', 'worm') });
  return { ok: a === '' && b === '' && c === '', detail: JSON.stringify([a, b, c]) };
};
T['點心那一行:達標(m)沒有結束畫面,補寫給的地瓜、麵包蟲記在 y_m、w:s1_m、w:a3_m,打開面板要講;y_mx 這類別的來源不講'] = async () => {
  const t = over => { const pg = load({ view: foodView(over), food: true }); pg.open(); return pg.sheet.querySelector('.pet-snack-line').textContent; };
  const one = (id, food) => ({ gotToday: { id, food }, gotAll: [{ id, food }] });
  const y = t({ pantry: one('y_m', 'yam') }), ws = t({ pantry: one('w:s1_m', 'worm') }), wa = t({ pantry: one('w:a3_m', 'worm') });
  const second = t({ pantry: { gotToday: { id: 'd', food: 'corn' }, gotAll: [{ id: 'd', food: 'corn' }, { id: 'y_m', food: 'yam' }] } });
  const other = t({ pantry: one('y_mx', 'yam') });
  return { ok: y === '今天拿到 1 份地瓜' && ws === '今天拿到 1 份麵包蟲' && wa === ws && second === y && other === '', detail: JSON.stringify([y, ws, wa, second, other]) };
};
T['「點一下餵食」只在現在餵得下去時出現:今天的 3 份點心都餵過、飼料 0 顆時不出現;飼料還有、或點心還能餵時照樣出現'] = async () => {
  const hintOf = over => { const pg = load({ view: foodView(over), food: true }); pg.open(); return pg.sheet.querySelector('.pet-hint').textContent; };
  const all = { ateToday: true, ateCount: 3, canSnack: false };
  const done0 = hintOf({ pantry: all, status: { food: 0 } }), doneGrain = hintOf({ pantry: all, status: { food: 4 } });
  const one = hintOf({ pantry: { ateToday: true, ateCount: 1 }, status: { food: 0 } }), fresh = hintOf({ status: { food: 0 } });
  return { ok: done0 === '' && doneGrain === '點一下餵食' && one === '點一下餵食' && fresh === '點一下餵食', detail: JSON.stringify([done0, doneGrain, one, fresh]) };
};
T['「點一下餵食」前 3 次打開才出現,次數存在 tr_pet_hint'] = async () => {
  const pg = load({ view: foodView(), food: true });
  const seen = [];
  for (let i = 0; i < 5; i++) { pg.open(); seen.push(pg.sheet.querySelector('.pet-hint').textContent); pg.doc.key('Escape'); pg.timers.advance(1000); }
  return { ok: JSON.stringify(seen) === JSON.stringify(['點一下餵食', '點一下餵食', '點一下餵食', '', '']) && pg.log.storage.tr_pet_hint === '3', detail: JSON.stringify([seen, pg.log.storage]) };
};
T['localStorage 讀不到時照樣顯示「點一下餵食」,不丟錯'] = async () => {
  const pg = load({ view: foodView(), food: true, noStorage: true });
  pg.open();
  return { ok: pg.sheet.querySelector('.pet-hint').textContent === '點一下餵食', detail: pg.sheet.querySelector('.pet-hint').textContent };
};
T['今天還沒練習而且有存點心:提示那一行是「今天練習後才能餵」'] = async () => {
  const pg = load({ view: foodView({ pantry: { practiced: false, canSnack: false, gotToday: null } }), food: true });
  pg.open();
  return { ok: pg.sheet.querySelector('.pet-hint').textContent === '今天練習後才能餵', detail: pg.sheet.querySelector('.pet-hint').textContent };
};
T['沒有食物:只剩一格變淡的飼料,下面一行說明加一般按鈕(不是 primary)'] = async () => {
  const pg = load({ view: foodView({ status: { food: 0 }, pantry: { order: [], stock: {}, gotToday: null } }), food: true });
  pg.open();
  const e = pg.sheet.querySelector('.pet-empty');
  const a = e && e.querySelector('a');
  const seq = pg.sheet.children.map(n => n.className.split(' ')[0]);
  return { ok: pg.tiles().length === 1 && pg.tile('grain').classList.contains('is-empty') && !!e && e.querySelector('p').textContent === '還沒有點心' && !!e.querySelector('.pet-empty-tag') && e.querySelector('.pet-empty-tag').textContent === '每天最多 3 份' &&
    !!a && a.classList.contains('btn') && a.classList.contains('pet-go') && !a.classList.contains('primary') && a.textContent === '去做每日練習' && seq.indexOf('pet-empty') === seq.indexOf('pet-hint') + 1,
    detail: JSON.stringify({ n: pg.tiles().length, a: a && a.className, seq }) };
};
T['有點心存著或有飼料時沒有 .pet-empty'] = async () => {
  const pg = load({ view: foodView({ status: { food: 0 } }), food: true });
  pg.open();
  return { ok: !pg.sheet.querySelector('.pet-empty'), detail: '' };
};

/* ================= F. 鍵盤 ================= */
T['roving tabindex:整排只有一個 tabindex=0;左右鍵一格一格換、Home、End;上下鍵不處理;Enter、空白鍵不攔(交給按鈕)'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  const tray = pg.sheet.querySelector('.pet-tray');
  const zero = () => pg.tiles().filter(b => b.getAttribute('tabindex') === '0').map(b => b.getAttribute('data-focus'));
  const steps = [];
  const press = key => { const ev = tray.fire('keydown', { key, target: pg.doc.activeElement }); steps.push(key + '>' + (pg.doc.activeElement && pg.doc.activeElement.getAttribute('data-focus')) + '/' + zero().join() + (ev.defaultPrevented ? '!' : '')); return ev; };
  const start = zero().join();
  pg.tile('grain').focus();
  press('ArrowRight'); press('ArrowRight'); press('ArrowLeft'); press('End'); press('ArrowRight'); press('Home'); press('ArrowLeft');
  const up = press('ArrowDown'), en = press('Enter'), sp = press(' ');
  const want = ['ArrowRight>food-corn/food-corn!', 'ArrowRight>food-pea/food-pea!', 'ArrowLeft>food-corn/food-corn!', 'End>food-yam/food-yam!', 'ArrowRight>food-yam/food-yam!', 'Home>food-grain/food-grain!', 'ArrowLeft>food-grain/food-grain!',
    'ArrowDown>food-grain/food-grain', 'Enter>food-grain/food-grain', ' >food-grain/food-grain'];
  return { ok: start === 'food-grain' && JSON.stringify(steps) === JSON.stringify(want) && !up.defaultPrevented && !en.defaultPrevented && !sp.defaultPrevented,
    detail: JSON.stringify({ start, steps }) };
};
T['焦點鎖排除 tabindex=-1:從最後一個 Tab 回到 ×,Shift+Tab 從 × 到最後一個'] = async () => {
  const pg = load({ view: foodView({ roamV2: true }), food: true, roam2: true });
  pg.open();
  const order = focusOrder(pg.sheet);
  const x = pg.sheet.querySelector('.modal-close');
  const last = pg.sheet.querySelectorAll('button, a[href], input').filter(n => !n.disabled && n.offsetParent !== null && n.getAttribute('tabindex') !== '-1').pop();
  x.focus();
  const ev1 = pg.doc.key('Tab', { shiftKey: true });
  const a1 = pg.doc.activeElement;
  last.focus();
  const ev2 = pg.doc.key('Tab');
  const a2 = pg.doc.activeElement;
  const lastTile = pg.tile('yam');
  lastTile.focus();
  const ev3 = pg.doc.key('Tab');
  return { ok: a1 === last && ev1.defaultPrevented && a2 === x && ev2.defaultPrevented && !ev3.defaultPrevented && order.filter(s => /pet-tile/.test(s)).length === 1,
    detail: JSON.stringify({ order, a1: a1 && a1.className, a2: a2 && a2.className }) };
};
T['常識提示:鍵盤把焦點移到格子時出現(role=tooltip),Esc 先收提示、再按一次才關面板'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  pg.doc.key('Tab');
  pg.tile('corn').focus();
  const tip = pg.doc.body.querySelector('.pet-tip');
  const ok1 = !!tip && tip.getAttribute('role') === 'tooltip' && tip.textContent === '玉米要壓碎';
  pg.doc.key('Escape');
  const ok2 = !pg.doc.body.querySelector('.pet-tip') && !!pg.doc.body.querySelector('.pet-sheet') && pg.doc.body.querySelector('.pet-mask').className.indexOf('is-off') < 0;
  pg.doc.key('Escape');
  const ok3 = pg.doc.body.querySelector('.pet-mask') === null || pg.doc.body.querySelector('.pet-mask').classList.contains('is-off');
  return { ok: ok1 && ok2 && ok3, detail: JSON.stringify({ ok1, ok2, ok3 }) };
};
T['常識提示:滑鼠停住出現、離開收起;飼料沒有提示;點滑鼠後的焦點不出提示'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  pg.tile('yam').fire('pointerenter', { pointerType: 'mouse' });
  const noTip = pg.doc.body.querySelector('.pet-tip');
  pg.tile('yam').fire('pointerleave', { pointerType: 'mouse' });
  pg.tile('corn').fire('pointerenter', { pointerType: 'mouse' });
  const a = pg.doc.body.querySelector('.pet-tip');
  const ta = a && a.textContent;
  pg.tile('corn').fire('pointerleave', { pointerType: 'mouse' });
  const b = pg.doc.body.querySelector('.pet-tip');
  pg.tile('grain').fire('pointerenter', { pointerType: 'mouse' });
  const c = pg.doc.body.querySelector('.pet-tip');
  pg.doc.body.querySelector('.pet-mask').fire('pointerdown', { pointerType: 'mouse' });
  pg.tile('corn').focus();
  const d = pg.doc.body.querySelector('.pet-tip');
  return { ok: !noTip && ta === '玉米要壓碎' && !b && !c && !d, detail: JSON.stringify({ ta, b: !!b, c: !!c, d: !!d }) };
};
T['常識提示:長按 500 毫秒出現,這次放開不算點(不吃)'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  const b = pg.tile('corn');
  b.fire('pointerdown', { pointerType: 'touch' });
  pg.timers.advance(499);
  const early = !!pg.doc.body.querySelector('.pet-tip');
  pg.timers.advance(2);
  const shown = !!pg.doc.body.querySelector('.pet-tip');
  b.fire('pointerup', { pointerType: 'touch' });
  b.fire('click');
  pg.timers.advance(1300);
  const gone = !pg.doc.body.querySelector('.pet-tip');
  b.fire('pointerdown', { pointerType: 'touch' }); pg.timers.advance(100); b.fire('pointerup', { pointerType: 'touch' }); b.fire('click');
  return { ok: !early && shown && gone && pg.log.calls.join() === 'eat:corn', detail: JSON.stringify({ early, shown, gone, calls: pg.log.calls }) };
};

/* ================= G. 吃點心 ================= */
function deferred() { let res; const p = new Promise(r => { res = r; }); return { p, res }; }
T['點心可以餵:S.eat 呼叫一次;份數和點心那一行在點下去當下就變(今天吃了 1 份);live 照念;動畫中整排 is-busy、連點不排隊'] = async () => {
  const d = deferred();
  const pg = load({ view: foodView(), food: true });
  pg.state.eat = () => ({ ok: true, reason: null, left: 1, saved: d.p });
  pg.open();
  pg.tile('corn').fire('click');
  pg.timers.advance(50);
  const c1 = pg.count('corn'), line = pg.sheet.querySelector('.pet-snack-line').textContent, live = pg.live();
  const busy = pg.tiles().every(b => b.classList.contains('is-busy') && b.getAttribute('aria-disabled') === 'true');
  const labelDone = pg.tile('yam').getAttribute('aria-label');
  pg.tile('corn').fire('click'); pg.tile('yam').fire('click'); pg.tile('grain').fire('click');
  const calls = pg.log.calls.slice();
  pg.timers.advance(1300);
  const after = pg.tiles().every(b => !b.classList.contains('is-busy'));
  const doneNow = pg.tile('yam').classList.contains('is-done');
  return { ok: c1 === '1 份' && line === '今天吃了 1 份點心 · 還能再餵 2 份' && live === '小黃吃了玉米 · 還有 1 份' && busy && calls.join() === 'eat:corn' && after && !doneNow &&
    labelDone === '地瓜 · 9 份 · 滿了 · 餵一份',
    detail: JSON.stringify({ c1, line, live, busy, calls, after, doneNow, labelDone }) };
};
T['吃完最後一份:live「小黃吃了玉米」'] = async () => {
  const pg = load({ view: foodView({ pantry: { stock: { corn: 1, pea: 0, yam: 9 } } }), food: true });
  pg.state.eat = () => ({ ok: true, reason: null, left: 0 });
  pg.open();
  pg.tile('corn').fire('click'); pg.timers.advance(50);
  return { ok: pg.live() === '小黃吃了玉米' && pg.count('corn') === '0 份', detail: pg.live() + ' ' + pg.count('corn') };
};
T['第一次吃到最愛:live 加「牠最喜歡玉米。」,格子馬上有愛心;小雞名字空的時候用「暴衝雞」'] = async () => {
  const pg = load({ view: foodView({ status: { name: '' }, pantry: { fav: 'corn' } }), food: true });
  pg.open();
  pg.tile('corn').fire('click'); pg.timers.advance(50);
  return { ok: pg.live() === '暴衝雞吃了玉米 · 還有 1 份 · 牠最喜歡玉米' && !!pg.tile('corn').querySelector('.pet-heart'), detail: pg.live() };
};
/* eat 不再交給引擎播一次(只啄 2 下),改成照食物的口數一格一格畫(每一口都咬到) */
T['動畫:小雞播 eat 再 happy;啄地那格各咬一口舞台上的食物(56 px、不錯開),口數照食物;面板小雞 maxDpr 1.5、variants 1'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  const opt = pg.log.animate[pg.log.animate.length - 1];
  pg.tile('corn').fire('click'); pg.timers.advance(20);
  const stage = pg.log.mounts.find(m => m.opt && m.opt.size === 56);
  const sf = pg.sheet.querySelector('.pet-stage-food');
  const shown = sf && !sf.hidden;
  const poses = pg.log.poses.slice();
  pg.timers.advance(1600);
  const bites = stage && stage.bites;
  pg.state.tick({ pose: 'happy', frame: 0 });
  return { ok: opt.maxDpr === 1.5 && opt.variants === 1 && opt.size === 160 && !!stage && stage.id === 'corn' && stage.opt.stagger === false && shown && poses.includes('show:eat:1') && bites === 3 && stage.done && sf.hidden,
    detail: JSON.stringify({ opt, stage: stage && stage.opt, shown, poses, bites, done: stage && stage.done, hidden: sf && sf.hidden }) };
};
T['餵點心:食物飛過來時小雞先張嘴(happy 第 1 格停住),食物到了才播 eat、happy;之後不會被拉回待機'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  const n0 = pg.log.poses.length;
  pg.tile('corn').fire('click'); pg.timers.advance(20);
  const seq = pg.log.poses.slice(n0);
  const i = seq.indexOf('show:happy:0'), j = seq.indexOf('show:eat:1');
  pg.timers.advance(600);
  const last = pg.log.poses.slice(n0);
  return { ok: i >= 0 && j > i && last.slice(j).every(p => /^show:eat:/.test(p)), detail: JSON.stringify(last) };
};
T['餵點心的飛行(0.3 秒)途中:小雞一直張著嘴、還沒吃;食物到了才播 eat'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  const proto = Object.getPrototypeOf(pg.sheet);
  proto.animate = () => ({});                                   // 這個假頁面的飛行動畫不會自己結束,靠 0.45 秒的收尾計時器
  proto.getBoundingClientRect = () => ({ left: 0, top: 0, width: 40, height: 40 });
  const n0 = pg.log.poses.length;
  pg.tile('corn').fire('click');
  pg.timers.advance(100);
  const mid = pg.log.poses.slice(n0);
  const flying = !!pg.doc.body.querySelector('.pet-tile-fly');
  pg.timers.advance(400);
  const after = pg.log.poses.slice(n0);
  return { ok: flying && mid.length === 1 && mid[0] === 'show:happy:0' && after.indexOf('show:eat:1') > 0 && after.indexOf('idle') < 0,
    detail: JSON.stringify({ flying, mid, after }) };
};
/* 引擎的 eat 只啄 2 下,要咬 3、4 口的食物剩一截直接消失。照預覽 eatSeq:第 1 到 5 格,不夠就重複第 4、5 格,最後第 6、7 格 */
const J = x => JSON.stringify(x);
const eatShows = (poses) => poses.filter(p => /^show:eat:/.test(p)).map(p => +p.split(':')[2]);
const wantSeq = n => { const ks = [1, 2, 3, 4, 5]; for (let k = 2; k < n; k++) ks.push(4, 5); return ks.concat([6, 7, 7]); };
T['餵點心:啄地的次數等於食物要咬的口數(3 口、4 口、2 口),每一口都咬到,吃完才接 happy;離開 eat 時食物已經吃完'] = async () => {
  const bad = [];
  for (const [id, steps] of [['corn', 3], ['yam', 4], ['corn', 2]]) {
    const pg = load({ view: foodView(), food: true });
    pg.ctx.FoodArt.info[id].steps = steps;
    pg.open();
    const n0 = pg.log.poses.length;
    pg.tile(id).fire('click'); pg.timers.advance(20);
    const stage = pg.log.mounts.find(m => m.opt && m.opt.size === 56);
    pg.timers.advance(1700);
    const seq = eatShows(pg.log.poses.slice(n0)), bites = stage && stage.bites, doneEarly = stage && stage.done;
    const last = pg.log.poses.slice(-1)[0];
    pg.state.tick({ pose: 'happy', frame: 0 });
    const sf = pg.sheet.querySelector('.pet-stage-food');
    if (!(stage && bites === steps && !doneEarly && J(seq) === J(wantSeq(steps)) && last === 'happy' && stage.done && sf.hidden))
      bad.push(id + ' ' + steps + ' 口:' + JSON.stringify({ seq, bites, doneEarly, last, done: stage && stage.done, hidden: sf.hidden }));
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};
T['餵飼料:飼料到了舞台、存好了才吃,啄 3 下咬 3 口(飼料 3 口),吃完接 happy'] = async () => {
  let v = foodView();
  const pg = load({ view: () => v, food: true });
  pg.open();
  const n0 = pg.log.poses.length;
  pg.tile('grain').fire('click');
  v = foodView({ status: { food: 0 } });
  await flush(); await flush();
  const stage = pg.log.mounts.find(m => m.opt && m.opt.size === 56 && m.id === 'grain');
  pg.timers.advance(2000);
  const seq = eatShows(pg.log.poses.slice(n0)), bites = stage && stage.bites;
  return { ok: !!stage && bites === 3 && J(seq) === J(wantSeq(3)) && pg.log.poses.slice(-1)[0] === 'happy' && !pg.log.poses.slice(n0).includes('eat'),
    detail: JSON.stringify({ seq, bites, poses: pg.log.poses.slice(n0) }) };
};
/* 點心飛過去的 0.3 秒內切到背景,食物停在小雞嘴邊、一直重畫 */
T['餵點心時切到背景:飛行途中或吃到一半,回來時舞台上的食物收掉、不再重畫;吃到一半的回到待機,不會一直卡在 eat'] = async () => {
  const bad = [];
  for (const when of ['fly', 'eat']) {
    const pg = load({ view: foodView(), food: true });
    pg.open();
    const proto = Object.getPrototypeOf(pg.sheet);
    if (when === 'fly') { proto.animate = () => ({}); proto.getBoundingClientRect = () => ({ left: 0, top: 0, width: 40, height: 40 }); }
    const vis = (s) => { pg.doc.visibilityState = s; (pg.doc.listeners.visibilitychange || []).slice().forEach(f => f()); };
    pg.tile('corn').fire('click');
    pg.timers.advance(when === 'fly' ? 80 : 400);
    vis('hidden');
    pg.timers.advance(3000);
    vis('visible');
    const stage = pg.log.mounts.find(m => m.opt && m.opt.size === 56);
    const sf = pg.sheet.querySelector('.pet-stage-food');
    const lastPose = pg.log.poses.slice(-1)[0];
    pg.timers.advance(2000);
    const after = pg.log.poses.slice(-1)[0];
    if (!(stage && sf.hidden && stage.stopped && after !== 'eat' && lastPose !== 'eat')) bad.push(when + ':' + JSON.stringify({ stage: !!stage, hidden: sf.hidden, stopped: stage && stage.stopped, lastPose, after }));
    delete proto.animate; delete proto.getBoundingClientRect;
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};
/* 改成一格一格吃以後,收食物的備用計時器(點心點下去 2.7 秒、飼料存好 2.4 秒)還是照時間收,
   不看小雞吃完了沒。慢的手機每一格都比 125 毫秒晚,計時器先到,還沒咬完的食物就不見了。這裡把每一格拉長成 0.5 秒 */
T['慢的手機(每一格 0.5 秒):小雞還在吃時舞台上的食物不收,每一口都咬到;吃完才收掉。點心與飼料都一樣'] = async () => {
  const bad = [];
  for (const [id, steps] of [['yam', 4], ['grain', 3]]) {
    let v = foodView();
    const pg = load({ view: () => v, food: true });
    pg.ctx.FoodArt.info[id].steps = steps;
    pg.open();
    const st = pg.ctx.setTimeout;
    pg.ctx.setTimeout = (f, ms) => st(f, ms === 125 ? 500 : ms);
    pg.tile(id).fire('click');
    if (id === 'grain') { v = foodView({ status: { food: 0 } }); await flush(); await flush(); }
    const sf = pg.sheet.querySelector('.pet-stage-food');
    let cut = false, stage = null;
    for (let t = 0; t < 7000; t += 100) {
      pg.timers.advance(100);
      stage = stage || pg.log.mounts.find(m => m.opt && m.opt.size === 56 && m.id === id);
      if (stage && sf.hidden && !stage.done) { cut = true; break; }
    }
    const bites = stage && stage.bites, eating = pg.log.poses.slice(-1)[0];
    pg.state.tick({ pose: 'happy', frame: 0 });   // 離開 eat:每一口都咬了,等碎屑落地(onDone)收掉
    if (!(stage && !cut && bites === steps && eating === 'happy' && stage.done && sf.hidden))
      bad.push(id + ':' + J({ cut, bites, steps, eating, done: stage && stage.done, hidden: sf.hidden }));
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};
T['慢的手機:小雞一直沒吃完(卡在開心那一段沒有往下畫)時,食物最後還是收掉,不會一直留在舞台上'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  pg.tile('corn').fire('click');
  pg.timers.advance(20000);
  const sf = pg.sheet.querySelector('.pet-stage-food');
  const stage = pg.log.mounts.find(m => m.opt && m.opt.size === 56);
  return { ok: !!stage && sf.hidden && stage.stopped, detail: J({ hidden: sf.hidden, stopped: stage && stage.stopped }) };
};
T['最愛第一次吃到:頭上 3 顆塗鴉愛心畫在畫布上(預覽的 heartPath),每格重畫、線條會抖,約 1.7 秒後收掉;托盤格子的愛心還是那張圖'] = async () => {
  const pg = load({ view: foodView({ pantry: { fav: 'corn' } }), food: true });
  pg.open();
  pg.tile('corn').fire('click'); pg.timers.advance(20);
  pg.state.tick({ pose: 'eat', frame: 1 });
  pg.state.tick({ pose: 'happy', frame: 3 });
  const stage = pg.sheet.querySelector('.pet-stage');
  const pops = stage.querySelectorAll('.pet-pop');
  const c = pops[0];
  const isCanvas = pops.length === 1 && c.tagName === 'CANVAS' && c.getAttribute('aria-hidden') === 'true' && !c.html && !c.querySelector('svg');
  const frames = [];
  for (let i = 0; i < 8; i++) { const n = (c && c.ctxLog || []).length; pg.timers.advance(143); frames.push((c && c.ctxLog || []).slice(n).join(';')); }
  const drawn = frames.filter(f => /lineTo/.test(f));
  const all = frames.join(';');
  const style = /lineWidth=2.20/.test(all) && /strokeStyle=#151515/.test(all) && /fillStyle=#ff7a93/.test(all) && /globalAlpha/.test(all);
  pg.timers.advance(2000);
  const gone = !stage.querySelector('.pet-pop');
  return { ok: isCanvas && drawn.length >= 6 && new Set(drawn).size === drawn.length && style && gone && !!pg.tile('corn').querySelector('.pet-heart'),
    detail: JSON.stringify({ isCanvas, pops: pops.map(p => p.tagName), drawn: drawn.length, distinct: new Set(drawn).size, style, gone }) };
};
T['減少動態的最愛:愛心畫一次(不動),1 秒後收掉'] = async () => {
  const pg = load({ view: foodView({ pantry: { fav: 'corn' } }), food: true, reduce: true });
  pg.open();
  pg.tile('corn').fire('click');
  const stage = pg.sheet.querySelector('.pet-stage');
  const c = stage.querySelector('.pet-pop');
  const n1 = c && c.ctxLog ? c.ctxLog.filter(l => l.startsWith('stroke(')).length : -1;
  pg.timers.advance(900);
  const n2 = c && c.ctxLog ? c.ctxLog.filter(l => l.startsWith('stroke(')).length : -1;
  const still = !!stage.querySelector('.pet-pop');
  pg.timers.advance(200);
  return { ok: !!c && c.tagName === 'CANVAS' && n1 === 3 && n2 === 3 && still && !stage.querySelector('.pet-pop'), detail: JSON.stringify({ tag: c && c.tagName, n1, n2, still }) };
};
T['橫放(高度 500 以下):面板小雞 96 px、舞台食物 40 px'] = async () => {
  const pg = load({ view: foodView(), food: true, land: true });
  pg.open();
  const opt = pg.log.animate[pg.log.animate.length - 1];
  pg.tile('corn').fire('click'); pg.timers.advance(20);
  const stage = pg.log.mounts.find(m => m.opt && m.opt.size === 40);
  return { ok: opt.size === 96 && !!stage, detail: JSON.stringify({ size: opt.size, mounts: pg.log.mounts.map(m => m.opt.size) }) };
};
T['減少動態:食物不上舞台,小雞換 eat 靜止格停 1 秒再回待機;份數立刻更新;live 照念'] = async () => {
  const pg = load({ view: foodView(), food: true, reduce: true });
  pg.open();
  pg.tile('corn').fire('click'); pg.timers.advance(50);
  const p1 = pg.log.poses.slice(-1)[0], c1 = pg.count('corn'), live = pg.live();
  const stage = pg.log.mounts.find(m => m.opt && m.opt.size === 56);
  pg.timers.advance(1000);
  const p2 = pg.log.poses.slice(-1)[0];
  const free = pg.tiles().every(b => !b.classList.contains('is-busy'));
  return { ok: p1 === 'eat' && p2 === 'idle' && c1 === '1 份' && live === '小黃吃了玉米 · 還有 1 份' && !stage && free && pg.log.drawFrame > 0,
    detail: JSON.stringify({ p1, p2, c1, live, stage: !!stage, free, drawFrame: pg.log.drawFrame }) };
};
T['saved 失敗:live 說原因(唯讀、時鐘)或「沒有存到\n再試一次」,重畫後份數回來'] = async () => {
  const bad = [];
  for (const [reason, want] of [['readOnly', '玉米沒有餵\n這台先不能改寵物的資料'], ['clock', '玉米沒有餵\n請先調好這台裝置的日期'], ['error', '沒有存到\n再試一次'], ['failed', '沒有存到\n再試一次']]) {
    const pg = load({ view: foodView(), food: true });
    pg.state.saved = Promise.resolve({ ok: false, reason });
    pg.open();
    pg.tile('corn').fire('click');
    await flush(); await flush();
    pg.timers.advance(1300);
    if (!(pg.live() === want && pg.count('corn') === '2 份' && !pg.tile('corn').classList.contains('is-done'))) bad.push(reason + ' ' + pg.live() + ' ' + pg.count('corn'));
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};
T['saved 成功:份數照 view() 新的資料畫'] = async () => {
  let v = foodView();
  const pg = load({ view: () => v, food: true });
  pg.open();
  pg.tile('corn').fire('click');
  v = foodView({ pantry: { stock: { corn: 1, pea: 0, yam: 9 }, ateToday: true, ateCount: 1, ateFood: 'corn', canSnack: true } });
  pg.emit('pet:change');
  await flush(); await flush();
  pg.timers.advance(1300);
  return { ok: pg.count('corn') === '1 份' && !pg.tile('yam').classList.contains('is-done') && pg.sheet.querySelector('.pet-snack-line').textContent === '今天吃了 1 份點心 · 還能再餵 2 份', detail: pg.count('corn') };
};
T['今天還沒練習:不吃,提示那一行和 live 念「今天練習後才能餵」'] = async () => {
  const pg = load({ view: foodView({ pantry: { practiced: false, canSnack: false, gotToday: null } }), food: true });
  pg.open();
  pg.tile('corn').fire('click'); pg.timers.advance(100);
  return { ok: pg.log.calls.length === 0 && pg.live() === '今天練習後才能餵' && pg.sheet.querySelector('.pet-hint').textContent === '今天練習後才能餵',
    detail: JSON.stringify({ calls: pg.log.calls, live: pg.live() }) };
};
T['今天的 3 份餵過了:不呼叫 eat、播 nope(搖頭)、不扣;live「小黃今天吃了 3 份點心 · 明天再餵」'] = async () => {
  const pg = load({ view: foodView({ pantry: { ateToday: true, ateCount: 3, ateFood: 'pea', canSnack: false } }), food: true });
  pg.open();
  pg.tile('corn').fire('click'); pg.timers.advance(100);
  const poses = pg.log.poses.slice(), live = pg.live(), c = pg.count('corn');
  pg.timers.advance(2000);
  const sf = pg.sheet.querySelector('.pet-stage-food');
  return { ok: pg.log.calls.length === 0 && poses.includes('nope') && live === '小黃今天吃了 3 份點心 · 明天再餵' && c === '2 份' && sf.hidden && pg.tiles().every(b => !b.classList.contains('is-busy')),
    detail: JSON.stringify({ calls: pg.log.calls, poses, live, c }) };
};
T['eat 當場回 ateToday(另一個分頁剛吃到第 3 份):照「今天的 3 份餵過了」播 nope,不扣'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.state.eat = () => ({ ok: false, reason: 'ateToday' });
  pg.open();
  pg.tile('corn').fire('click'); pg.timers.advance(100);
  return { ok: pg.live() === '小黃今天吃了 3 份點心 · 明天再餵' && pg.count('corn') === '2 份' && pg.log.poses.includes('nope'), detail: pg.live() };
};
T['一天 3 份:前一口還在存的時候再餵一口,兩口都算進今天(今天吃了 2 份);已經吃了 2 份再餵 1 份,那一行變成吃滿,格子變 is-done'] = async () => {
  const d1 = deferred(), d2 = deferred();
  let n = 0;
  const pg = load({ view: foodView({ pantry: { stock: { corn: 3, pea: 0, yam: 9 } } }), food: true });
  pg.state.eat = () => ({ ok: true, reason: null, left: 2 - n, saved: (n++ ? d2 : d1).p });
  pg.open();
  pg.tile('corn').fire('click'); pg.timers.advance(1300);
  pg.tile('corn').fire('click'); pg.timers.advance(50);
  const line2 = pg.sheet.querySelector('.pet-snack-line').textContent, c2 = pg.count('corn'), calls = pg.log.calls.join();
  const pg3 = load({ view: foodView({ pantry: { ateToday: true, ateCount: 2, canSnack: true } }), food: true });
  pg3.state.eat = () => ({ ok: true, reason: null, left: 1, saved: deferred().p });
  pg3.open();
  pg3.tile('corn').fire('click'); pg3.timers.advance(1300);
  const line3 = pg3.sheet.querySelector('.pet-snack-line').textContent;
  pg3.tile('corn').fire('click'); pg3.timers.advance(100);
  return { ok: calls === 'eat:corn,eat:corn' && line2 === '今天吃了 2 份點心 · 還能再餵 1 份' && c2 === '1 份' && line3 === '今天的 3 份點心都吃了 · 明天再餵' && pg3.tile('yam').classList.contains('is-done')
             && pg3.log.calls.join() === 'eat:corn' && pg3.live() === '小黃今天吃了 3 份點心 · 明天再餵',
    detail: JSON.stringify({ calls, line2, c2, line3, calls3: pg3.log.calls, live3: pg3.live() }) };
};
T['0 份:什麼都不做'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.open();
  pg.tile('pea').fire('click'); pg.timers.advance(100);
  return { ok: pg.log.calls.length === 0 && pg.live() === '' && !pg.tiles().some(b => b.classList.contains('is-busy')), detail: JSON.stringify(pg.log.calls) };
};

/* ================= H. 飼料 ================= */
T['飼料:呼叫 feed,份數當下變 0,成功 live「餵了 4 顆」'] = async () => {
  let v = foodView();
  const pg = load({ view: () => v, food: true });
  pg.open();
  pg.tile('grain').fire('click');
  const c0 = pg.count('grain');
  v = foodView({ status: { food: 0 } });
  await flush(); await flush();
  pg.timers.advance(1300);
  return { ok: pg.log.calls.join() === 'feed' && c0 === '0 顆' && pg.live() === '餵了 4 顆' && pg.count('grain') === '0 顆', detail: JSON.stringify({ c0, live: pg.live(), calls: pg.log.calls }) };
};
T['飼料:失敗時份數畫回來,live「沒有存到\n再試一次」'] = async () => {
  const pg = load({ view: foodView(), food: true });
  pg.state.feedRes = { ok: false, reason: 'error' };
  pg.open();
  pg.tile('grain').fire('click');
  await flush(); await flush();
  pg.timers.advance(3000);
  const sf = pg.sheet.querySelector('.pet-stage-food');
  return { ok: pg.count('grain') === '4 顆' && pg.live() === '沒有存到\n再試一次' && sf.hidden, detail: pg.count('grain') + ' ' + pg.live() };
};

/* ================= I. pet:earn、走動開關、卡片 ================= */
T['面板打開時收到 pet:earn 就重畫'] = async () => {
  let v = foodView();
  const pg = load({ view: () => v, food: true });
  pg.open();
  v = foodView({ pantry: { stock: { corn: 3, pea: 0, yam: 9 } } });
  pg.emit('pet:earn');
  return { ok: pg.count('corn') === '3 份' && pg.log.win.includes('pet:earn'), detail: pg.count('corn') };
};
T['走動開關:role=switch、aria-checked 跟 view().roam 一致、aria-labelledby;按了呼叫 setRoam(!on),存的時候 aria-disabled'] = async () => {
  const d = deferred();
  const pg = load({ view: foodView({ roamV2: true, roam: true }), roam2: true });
  pg.state.roamRes = d.p;
  pg.open();
  const sw = pg.sheet.querySelector('.pet-switch');
  const lab = pg.doc.getElementById('pet-roam-l');
  const a = sw.getAttribute('role') === 'switch' && sw.getAttribute('aria-checked') === 'true' && sw.getAttribute('aria-labelledby') === 'pet-roam-l' && lab && lab.textContent === '在頁面上走動' && sw.getAttribute('type') === 'button' && sw.getAttribute('data-focus') === 'roam';
  sw.focus(); sw.fire('click');
  const s2 = pg.sheet.querySelector('.pet-switch');
  const busy = s2.getAttribute('aria-disabled') === 'true';
  s2.fire('click');
  d.res({ ok: true });
  await flush(); await flush();
  const s3 = pg.sheet.querySelector('.pet-switch');
  const pg2 = load({ view: foodView({ roamV2: true, roam: false }), roam2: true });
  pg2.open();
  const off = pg2.sheet.querySelector('.pet-switch').getAttribute('aria-checked') === 'false';
  pg2.sheet.querySelector('.pet-switch').fire('click');
  return { ok: a && busy && pg.log.calls.join() === 'roam:false' && s3.getAttribute('aria-disabled') === null && pg.doc.activeElement === s3 && off && pg2.log.calls.join() === 'roam:true',
    detail: JSON.stringify({ a, busy, calls: pg.log.calls, c2: pg2.log.calls }) };
};
T['走動開關:存不了時用 saveMsg 說「設定沒有改…」;「我的」那一區打開的面板也有'] = async () => {
  const pg = load({ view: foodView({ roamV2: true }), roam2: true });
  pg.state.roamRes = Promise.resolve({ ok: false, reason: 'readOnly' });
  pg.open({ noGoal: true });
  const has = !!pg.sheet.querySelector('.pet-switch') && !pg.sheet.querySelector('.pet-goal');
  pg.sheet.querySelector('.pet-switch').fire('click');
  await flush(); await flush();
  return { ok: has && pg.live() === '設定沒有改\n這台先不能改寵物的資料', detail: pg.live() };
};
/* 首頁的實色按鈕只留每日練習那一顆:首頁卡片的「餵牠」是描邊(沒有 primary),「我的」頁照舊實色 */
T['卡片(食物模式):.pet-act 一律放 button.btn.pet-open「餵牠」(首頁描邊、「我的」實色),按了打開面板、關掉焦點回到它;唯讀說明照放'] = async () => {
  const bad = [];
  for (const where of ['home', 'me']) {
    for (const ro of [false, true]) {
      const pg = load({ view: foodView(ro ? { readOnly: true } : { status: { food: 0 } }), food: true, [where]: true });
      const card = pg.doc.body.querySelector('.pet-card');
      const act = card.querySelector('.pet-act');
      const b = act.querySelector('button.pet-open');
      const ok1 = !!b && b.classList.contains('btn') && b.classList.contains('primary') === (where === 'me') && b.textContent === '餵牠' && b.getAttribute('aria-haspopup') === 'dialog' && b.getAttribute('type') === 'button' &&
        !act.querySelector('.pet-feed') && !act.querySelector('.pet-go') && (!ro || (act.querySelector('.pet-note') && act.querySelector('.pet-note').textContent === RO_TEXT.readOnly));
      b.focus(); b.fire('click');
      const sheet = pg.doc.body.querySelector('.pet-sheet');
      const goal = !!(sheet && sheet.querySelector('.pet-goal'));
      pg.emit('pet:change');
      pg.doc.key('Escape');
      const back = pg.doc.activeElement === b && b.isConnected;
      if (!(ok1 && sheet && back && goal === (where === 'home' && !ro))) bad.push(where + (ro ? ' 唯讀' : '') + ' ' + JSON.stringify({ ok1, sheet: !!sheet, back, goal }));
    }
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};

/* ================= J. 文字規則 ================= */
T['新文字:沒有 emoji、沒有破折號、沒有「不是…而是」'] = async () => {
  const strs = ((NEW_SRC + '\n' + SET_SRC + '\n' + MASCOT_SRC).match(/'[^'\n]*[一-鿿][^'\n]*'/g) || []);
  const bad = strs.filter(s => /[—–⸺]|--|不是.*而是|[\u{1F300}-\u{1FAFF}☀-➿]/u.test(s));
  return { ok: bad.length === 0, detail: JSON.stringify(bad) };
};
T['pet-ui.js 不讀網址參數、不用 sessionStorage,localStorage 只用 tr_pet_hint;檔案 800 行以內'] = async () => {
  const lines = NEW_SRC.split('\n').length, ALL = NEW_SRC + '\n' + SET_SRC + '\n' + MASCOT_SRC;
  const ls = (ALL.match(/localStorage\.[a-zA-Z]+\(([^)]*)\)/g) || []);
  return { ok: !/location\.search|URLSearchParams|sessionStorage/.test(ALL) && ls.every(s => /HINT_KEY/.test(s)) && /HINT_KEY = 'tr_pet_hint'/.test(NEW_SRC) && lines <= 800 && SET_SRC.split('\n').length <= 120,
    detail: JSON.stringify({ lines, ls }) };
};

/* ================= K. 設定列拆到 js/pet-ui-set.js(2026-11-24):沒載到時照跑 ================= */
const SET_ROWS = '.pet-goal, .pet-switch-row, .pet-note', NL = String.fromCharCode(10);
T['設定列拆檔:沒載到 pet-ui-set.js 時面板、「我的」卡片照畫、不丟錯,只少每日目標、走動開關、保護卡提醒;其他 DOM 逐字跟載了的一樣'] = async () => {
  const bad = [];
  for (const where of ['sheet', 'me']) {
    const mk = (noSet) => {
      const pg = load(Object.assign({ view: foodView({ roamV2: true, status: { streak: 3, shields: 1 } }), food: true, roam2: true, noSet }, where === 'me' ? { me: true } : {}));
      const root = where === 'sheet' ? pg.open() : pg.doc.body.querySelector('.pet-card');
      return { pg, root };
    };
    const a = mk(false), b = mk(true);
    const hasA = a.root.querySelectorAll(SET_ROWS).length, hasB = b.root.querySelectorAll(SET_ROWS).length;
    a.root.querySelectorAll(SET_ROWS).forEach(n => n.remove());
    if (!hasA) bad.push(where + ' 載了設定列卻沒畫出任何一列');
    if (hasB) bad.push(where + ' 沒載設定列卻畫了 ' + hasB + ' 列');
    if (where === 'sheet' && !b.root.querySelector('.pet-tray')) bad.push('沒載設定列時餵食區不見了');
    if (ser(a.root) !== ser(b.root)) bad.push(where + ' 其他地方不一樣:' + NL + '載 ' + ser(a.root).slice(0, 400) + NL + '沒載 ' + ser(b.root).slice(0, 400));
  }
  return { ok: bad.length === 0, detail: bad.join(NL) };
};
T['設定列拆檔:載了 pet-ui-set.js 的「我的」卡片跟第 1 步那版比,每日目標那一列的 DOM 一樣(開關都關)'] = async () => {
  const mkRoot = (src) => { const pg = load({ src, view: oldView('normal'), me: true }); return pg.doc.body.querySelector('.pet-card'); };
  const o = mkRoot(OLD_SRC), n = mkRoot(NEW_SRC);
  return { ok: !!o.querySelector('.pet-goal') && ser(o) === ser(n), detail: ser(o).slice(0, 300) + ' / ' + ser(n).slice(0, 300) };
};

/* 審查(11/24,low):快取混版(舊的 me.html 或 app-shell.js 配新的 pet-ui.js)沒載 pet-ui-set.js 時,面板與「我的」少每日目標、走動開關(WCAG 2.2.2)、
   保護卡提醒,不報錯。現在 pet-ui.js 自己補載同資料夾的 pet-ui-set.js 一次,載到了重畫;載不到照舊少那幾列、不丟錯 */
T['設定列補載:沒載 pet-ui-set.js 時 pet-ui.js 自己補載一次(跟 pet-ui.js 同資料夾;讀不到自己的網址時 js/),載到了面板與「我的」卡片補上那幾列、DOM 跟一開始就載的一樣;載不到照舊、不丟錯;一開始就載了的不補載'] = async () => {
  const bad = [];
  for (const where of ['sheet', 'me']) {
    for (const [how, cs, want] of [['load', 'https://x/course/js/pet-ui.js?v=2', 'https://x/course/js/pet-ui-set.js'], ['load', null, 'js/pet-ui-set.js'], ['error', null, 'js/pet-ui-set.js'], ['loadNoGlobal', null, 'js/pet-ui-set.js']]) {
      const tag = where + ' ' + how + ' ' + cs;
      const mk = (noSet) => {
        const pg = load(Object.assign({ view: foodView({ roamV2: true, status: { streak: 3, shields: 1 } }), food: true, roam2: true, noSet }, where === 'me' ? { me: true } : {}, noSet && cs ? { currentScript: cs } : {}));
        const root = where === 'sheet' ? pg.open() : pg.doc.body.querySelector('.pet-card');
        return { pg, root };
      };
      const a = mk(false), b = mk(true);
      const sa = a.pg.doc.body.querySelectorAll('script'), sb = b.pg.doc.body.querySelectorAll('script');
      if (sa.length) bad.push(tag + ':一開始就載了還補載');
      if (sb.length !== 1 || sb[0].src !== want) { bad.push(tag + ':補載的不對 ' + JSON.stringify(sb.map(s => s.src))); continue; }
      if (b.root.querySelectorAll(SET_ROWS).length) bad.push(tag + ':還沒載到就畫了');
      try {
        if (how === 'load') vm.runInContext(SET_SRC, b.pg.ctx);
        sb[0].fire(how === 'error' ? 'error' : 'load');
      } catch (e) { bad.push(tag + ':丟錯 ' + e.message); continue; }
      const n = b.root.querySelectorAll(SET_ROWS).length;
      if (how === 'load' && ser(a.root) !== ser(b.root)) bad.push(tag + ':載到了跟一開始就載的不一樣' + NL + ser(a.root).slice(0, 300) + NL + ser(b.root).slice(0, 300));
      if (how !== 'load' && n) bad.push(tag + ':載不到卻畫了 ' + n + ' 列');
      if (how === 'load' && !n) bad.push(tag + ':載到了沒畫');
    }
  }
  return { ok: bad.length === 0, detail: bad.join(NL) };
};

/* ================= L. 吉祥物(PET_PELICAN,js/pet-mascot.js) ================= */
/* 開關關(false、沒設、字串 'true'):就算載了 pet-mascot.js、頁面上有齊全的鵜鶘、view 多了 mascot,畫出來的跟第 1 步那版逐位元組相同 */
for (const [fname, flag] of [['false', false], ['字串 "true"', 'true'], ['沒設', null]]) {
  T['吉祥物開關關(' + fname + ',有 pet-mascot.js 與齊全的鵜鶘):四個地方的 DOM、焦點、事件、呼叫跟第 1 步那版相同(9 種 view)'] = async () => {
    const bad = [];
    for (const where of ['sheet', 'sheetMe', 'home', 'me']) {
      for (const kind of KINDS) {
        const steps = ['feed', 'goal', 'tab', 'esc'];
        const a = await snapshot(OLD_SRC, {}, kind, where, steps);
        const b = await snapshot(NEW_SRC, { pelican: flag, pelArt: 'full', withMascot: true }, kind, where, steps);
        for (let i = 0; i < Math.max(a.length, b.length); i++) {
          if (a[i] !== b[i]) { bad.push(where + ' ' + kind + ' 第 ' + i + ' 張:\n舊 ' + String(a[i]).slice(0, 400) + '\n新 ' + String(b[i]).slice(0, 400)); break; }
        }
        if (bad.length) break;
      }
    }
    return { ok: bad.length === 0, detail: bad.join('\n') };
  };
}
/* 「我的」卡片(開關開,只在測試裡打開)。view 沒取名;kind 'me' */
function meCard(over) {
  over = over || {};
  const pg = load(Object.assign({ view: oldView('normal'), me: true, pelican: true, pelArt: 'full', withMascot: true }, over));
  pg.card = pg.doc.body.querySelector('.pet-card');
  pg.cv = () => pg.card.querySelector('canvas');
  pg.row = () => pg.card.querySelector('.pet-mascot');
  pg.btn = (k) => pg.card.querySelector('[data-focus="mascot-' + k + '"]');
  pg.cardLive = () => pg.card.querySelector('.pet-msg').textContent;
  return pg;
}
const unnamed = () => Object.assign(oldView('normal'), { status: status({ name: '' }) });
T['吉祥物開:「我的」卡片在每日目標下面多一列「吉祥物」,兩顆分段按鈕(鵜鶘在前),選中的 aria-pressed="true",role=group、aria-labelledby 指到標籤,沒有說明字'] = async () => {
  const pg = meCard();
  const row = pg.row(), more = pg.card.querySelector('.pet-more');
  const kids = more.children.map(n => n.className);
  const lab = row && row.querySelector('.pet-goal-l'), seg = row && row.querySelector('.pet-seg');
  const bs = seg ? seg.querySelectorAll('button') : [];
  const ok = !!row && kids.join('|') === 'pet-goal|pet-goal pet-mascot' && lab.textContent === '吉祥物' && lab.getAttribute('id') === 'pet-me-mascot' &&
    seg.getAttribute('role') === 'group' && seg.getAttribute('aria-labelledby') === 'pet-me-mascot' &&
    bs.map(b => b.textContent).join() === '鵜鶘,小雞' && bs.map(b => b.getAttribute('aria-pressed')).join() === 'true,false' &&
    bs.every(b => b.getAttribute('type') === 'button' && b.classList.contains('pet-seg-b') && !b.disabled) &&
    row.children.length === 2 && !row.querySelector('p');
  return { ok, detail: JSON.stringify({ kids, btns: bs.map(b => [b.textContent, b.getAttribute('aria-pressed')]) }) };
};
T['吉祥物開:首頁卡片、面板(含從「我的」打開的)沒有吉祥物那一列'] = async () => {
  const home = load({ view: oldView('normal'), home: true, pelican: true, pelArt: 'full', withMascot: true });
  const me = meCard();
  me.card.querySelector('.pet-pic').fire('click');
  const sheet = me.doc.body.querySelector('.pet-sheet');
  return { ok: !home.doc.body.querySelector('.pet-mascot') && !!me.row() && !!sheet && !sheet.querySelector('.pet-mascot'), detail: '' };
};
T['吉祥物開:選鵜鶘時卡片畫鵜鶘(畫布 pet-cv pet-pelican、寬 120 高 112),沒取名的名字是預設名「衝衝鵜鶘」'] = async () => {
  const pg = meCard({ view: unnamed() });
  const cv = pg.cv(), a = pg.log.animate[0] || {};
  return { ok: cv.className === 'pet-cv pet-pelican' && cv.style.width === '120px' && cv.style.height === '112px' && a.art === 'pelican' && a.size === 120 &&
    pg.card.querySelector('h2').textContent === '衝衝鵜鶘' && pg.card.querySelector('.pet-pic').getAttribute('aria-label').indexOf('衝衝鵜鶘') === 0,
    detail: JSON.stringify({ cls: cv.className, w: cv.style.width, h: cv.style.height, a, h2: pg.card.querySelector('h2').textContent }) };
};
T['吉祥物開:按「小雞」寫一次 setMascot(\'chick\'),畫布 150 ms 淡出(is-swap)再換小雞淡入(is-in、寬 96 高 112),按鈕換邊、焦點留在按的那顆、名字換成「暴衝雞」、狀態列空白'] = async () => {
  const pg = meCard({ view: unnamed() });
  const b = pg.btn('chick'); b.focus(); b.fire('click');
  const mid = { cls: pg.cv().className, n: pg.log.animate.length };
  pg.timers.advance(160);
  const cv = pg.cv(), last = pg.log.animate[pg.log.animate.length - 1] || {};
  const pressed = ['pelican', 'chick'].map(k => pg.btn(k).getAttribute('aria-pressed')).join();
  const ok = pg.log.calls.join() === 'mascot:chick' && mid.cls === 'pet-cv pet-pelican is-swap' && mid.n === 1 &&
    cv.className === 'pet-cv is-in' && cv.style.width === '96px' && cv.style.height === '112px' && last.art === undefined && last.size === 96 &&
    pressed === 'false,true' && pg.doc.activeElement === pg.btn('chick') && pg.card.querySelector('h2').textContent === '暴衝雞' && pg.cardLive() === '';
  return { ok, detail: JSON.stringify({ calls: pg.log.calls, mid, cls: cv.className, w: cv.style.width, last, pressed, focus: pg.doc.activeElement && pg.doc.activeElement.getAttribute('data-focus') }) };
};
T['吉祥物開:取過名的換主角名字不變;按目前選中的那顆不做事'] = async () => {
  const pg = meCard();
  pg.btn('pelican').fire('click');
  const none = pg.log.calls.length === 0;
  pg.btn('chick').fire('click'); pg.timers.advance(160);
  return { ok: none && pg.card.querySelector('h2').textContent === '小黃' && pg.log.calls.join() === 'mascot:chick', detail: JSON.stringify(pg.log.calls) };
};
T['吉祥物開:減少動態時直接換(不淡出、不等 150 ms)'] = async () => {
  const pg = meCard({ reduce: true });
  pg.btn('chick').fire('click');
  const cv = pg.cv();
  return { ok: cv.className === 'pet-cv' && cv.style.width === '96px' && !/is-swap|is-in/.test(cv.className), detail: cv.className + ' ' + cv.style.width };
};
T['吉祥物開:擋寫(blocked、loggedOut、出錯)時按鈕回原狀、圖不換,卡片下面「沒有存到」「再試一次」'] = async () => {
  const bad = [];
  for (const res of [{ ok: false, reason: 'blocked' }, { ok: false, reason: 'loggedOut' }, 'throw']) {
    const pg = meCard();
    if (res === 'throw') pg.ctx.PET_STORE.setMascot = () => { pg.log.calls.push('mascot:x'); throw new Error('x'); };
    else pg.state.mascotRes = res;
    pg.btn('chick').fire('click'); pg.timers.advance(200);
    const pressed = ['pelican', 'chick'].map(k => pg.btn(k).getAttribute('aria-pressed')).join();
    if (!(pg.log.calls.length === 1 && pressed === 'true,false' && pg.cv().className === 'pet-cv pet-pelican' && pg.cardLive() === '沒有存到\n再試一次')) bad.push(JSON.stringify({ res, pressed, cls: pg.cv().className, live: pg.cardLive() }));
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};
T['吉祥物開:帳號那一邊存不進去(holdForAccount 擋下)時這一下不生效,不呼叫 setMascot'] = async () => {
  const pg = meCard();
  pg.state.hold = true;
  pg.btn('chick').fire('click'); pg.timers.advance(200);
  return { ok: pg.log.calls.length === 0 && pg.btn('pelican').getAttribute('aria-pressed') === 'true', detail: JSON.stringify(pg.log.calls) };
};
T['吉祥物開:唯讀(pet 讀不到、時鐘不對)不影響這一列,按鈕可以按'] = async () => {
  const bad = [];
  for (const k of ['bad', 'clock', 'newer']) {
    const pg = meCard({ view: oldView(k) });
    const bs = pg.row() ? pg.row().querySelectorAll('button') : [];
    if (!(bs.length === 2 && bs.every(b => !b.disabled))) bad.push(k);
    else { bs[1].fire('click'); if (pg.log.calls.join() !== 'mascot:chick') bad.push(k + ' 沒寫'); }
  }
  return { ok: !bad.length, detail: bad.join() };
};
T['吉祥物開:別的分頁換了(pet:change 帶新的 mascot),這一頁的卡片跟著換'] = async () => {
  const pg = meCard();
  pg.state.mascot = 'chick'; pg.emit('pet:change'); pg.timers.advance(160);
  return { ok: pg.cv().className === 'pet-cv is-in' && pg.btn('chick').getAttribute('aria-pressed') === 'true' && pg.log.calls.length === 0, detail: pg.cv().className };
};
/* 審查(11/24,low):焦點留在按過的吉祥物按鈕上,學生往下捲以後別的分頁換了(pet:change),重畫把焦點放回按鈕時整頁跳回卡片 */
T['吉祥物開:重畫時把焦點放回按過的那顆(吉祥物、每日目標)一律 preventScroll,不會把捲走的頁面拉回卡片;焦點還在那顆'] = async () => {
  const bad = [];
  for (const [what, key] of [['吉祥物', 'mascot-chick'], ['每日目標', 'goal40']]) {
    const pg = meCard();
    const b = pg.card.querySelector('[data-focus="' + key + '"]');
    if (!b) { bad.push(what + ':找不到按鈕'); continue; }
    b.focus(); b.fire('click'); await flush(); pg.timers.advance(200);
    pg.doc.focusLog.length = 0;
    pg.state.mascot = pg.state.mascot === 'chick' ? 'pelican' : 'chick'; pg.emit('pet:change'); pg.timers.advance(200);
    const log = pg.doc.focusLog.map((f) => [f.el.getAttribute('data-focus'), f.preventScroll]), now = pg.doc.activeElement;
    if (!log.length || log.some((f) => f[1] !== true)) bad.push(what + ':' + JSON.stringify(log));
    if (!now || now.getAttribute('data-focus') !== key || !pg.card.contains(now)) bad.push(what + ':焦點不在 ' + key + '(' + (now && now.getAttribute('data-focus')) + ')');
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};
/* 審查(11/24,low):快取混版時新的 pet-ui.js、pet-mascot.js 配舊的 pet-store.js(view 沒有 mascot、沒有 setMascot):
   以前選小雞的人看到鵜鶘、名字變「鵜鶘」;現在照舊版頁面畫小雞、叫小雞,沒有吉祥物那一列,不寫任何東西 */
T['吉祥物開、舊的 pet-store.js(view 沒有 mascot):卡片畫小雞(pet-cv、96)、沒取名叫「暴衝雞」、沒有吉祥物那一列、沒寫東西'] = async () => {
  const pg = load({ view: unnamed(), me: true, pelican: true, pelArt: 'full' });
  const card = pg.doc.body.querySelector('.pet-card'), cv = card.querySelector('canvas'), a = pg.log.animate[0] || {};
  const ok = cv.className === 'pet-cv' && a.art === undefined && a.size === 96 && card.querySelector('h2').textContent === '暴衝雞' &&
    !card.querySelector('.pet-mascot') && pg.log.calls.length === 0 && Object.keys(pg.log.storage).length === 0;
  return { ok, detail: JSON.stringify({ cls: cv.className, a, h2: card.querySelector('h2').textContent, row: !!card.querySelector('.pet-mascot'), calls: pg.log.calls, st: pg.log.storage }) };
};
/* 2026-11-26 起:指資料項目寫「寵物」、走動開關不寫哪一隻、筆「改名字」、輸入框「名字」;只有輸入框的提示字跟著這次畫的那隻的預設名(衝衝鵜鶘) */
T['吉祥物開:取名的筆、名字輸入框、走動開關、唯讀說明、存不了的說明用中性的字;輸入框提示字是鵜鶘的預設名「衝衝鵜鶘」'] = async () => {
  const pg = load({ view: foodView({ roamV2: true, kind: 'bad' }), roam2: true, pelican: true, pelArt: 'full', withMascot: true });
  pg.open();
  const ro = pg.sheet.querySelector('.pet-act').textContent, sw = pg.doc.getElementById('pet-roam-l').textContent;
  const pg2 = load({ view: foodView({ roamV2: true }), roam2: true, pelican: true, pelArt: 'full', withMascot: true });
  pg2.open();
  const pen = pg2.sheet.querySelector('.pet-pen').getAttribute('aria-label');
  pg2.sheet.querySelector('.pet-pen').fire('click');
  const inp = pg2.sheet.querySelector('input').getAttribute('aria-label'), ph = pg2.sheet.querySelector('input').getAttribute('placeholder'), val = pg2.sheet.querySelector('input').value;
  pg2.sheet.querySelector('form').querySelectorAll('button').find(b => b.getAttribute('type') === 'button').fire('click');
  pg2.state.roamRes = Promise.resolve({ ok: false, reason: 'readOnly' });
  pg2.sheet.querySelector('.pet-switch').fire('click'); await flush(); await flush();
  const ok = ro === '這台先不能餵\n寵物的資料讀不到' && sw === '在頁面上走動' && pen === '改名字' && inp === '名字' && ph === '衝衝鵜鶘' && !val && pg2.live() === '設定沒有改\n這台先不能改寵物的資料';
  return { ok, detail: JSON.stringify({ ro, sw, pen, inp, ph, val, live: pg2.live() }) };
};
T['吉祥物開:鵜鶘缺寵物要的姿勢或欄位(沒有 eat、沒有 cues)或沒載到時退回小雞:畫小雞、寬 96、名字「暴衝雞」,選擇列照樣在、鵜鶘那顆按著'] = async () => {
  const bad = [];
  for (const art of ['noEat', 'noCues', null]) {
    const pg = meCard({ view: unnamed(), pelArt: art });
    const cv = pg.cv(), a = pg.log.animate[0] || {};
    if (!(cv.className === 'pet-cv' && cv.style.width === '96px' && a.art === undefined && pg.card.querySelector('h2').textContent === '暴衝雞' && pg.btn('pelican').getAttribute('aria-pressed') === 'true'))
      bad.push(JSON.stringify({ art, cls: cv.className, w: cv.style.width, a: a.art, h2: pg.card.querySelector('h2').textContent }));
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};
T['吉祥物開:面板舞台的鵜鶘 200 px(class pet-pelican);食物飛過來時停在 eat 的 ready 格;cues.eat.bite 那兩格各咬一口;食物放在嘴尖前面(中線左邊)'] = async () => {
  const pg = load({ view: foodView(), food: true, pelican: true, pelArt: 'full', withMascot: true });
  pg.open();
  const big = pg.sheet.querySelector('.pet-big'), opt = pg.log.animate[pg.log.animate.length - 1];
  const n0 = pg.log.poses.length;
  pg.tile('corn').fire('click'); pg.timers.advance(20);
  const seq = pg.log.poses.slice(n0), sf = pg.sheet.querySelector('.pet-stage-food');
  const stage = pg.log.mounts.find(m => m.opt && m.opt.size === 56), left = sf.style.left, top = sf.style.top;
  pg.timers.advance(1600);
  const m = /^calc\(50% \+ (-?\d+)px\)$/.exec(left || '');
  const ok = big.classList.contains('pet-pelican') && opt.art === 'pelican' && opt.size === 200 && big.style.width === '200px' &&
    seq.indexOf('pel:show:eat:0') >= 0 && seq.indexOf('pel:show:eat:0') < seq.indexOf('pel:show:eat:1') && !!stage && stage.bites === 3 &&
    !!m && Number(m[1]) + 56 / 2 < 0 && /^\d+px$/.test(top);
  return { ok, detail: JSON.stringify({ cls: big.className, opt, seq: seq.slice(0, 6), bites: stage && stage.bites, left, top }) };
};

/* 審查(11/24,medium):首頁、「我的」靜態沒載 pelican-art.js,圖到之前卡片先畫小雞、名字寫「小雞」(375 寬 130 ms 是小雞、395 ms 才換成鵜鶘)。
   現在圖還在載時卡片先留鵜鶘大小的空位(class is-wait,css 藏起來)、不畫小雞,名字直接是「衝衝鵜鶘」(不先閃暴衝雞或鵜鶘);載到了直接淡入鵜鶘,載不到才畫小雞 */
function lateCard(over) {
  let res = null;
  const pg = (over && over.home ? (o) => { const p = load(o); p.card = p.doc.body.querySelector('.pet-card'); p.cv = () => p.card.querySelector('canvas'); return p; } : meCard)(
    Object.assign({ view: unnamed(), pelican: true, pelArt: null, withMascot: true, ensure: () => new Promise((r) => { res = r; }) }, over && over.home ? {} : { me: true }, over || {}));
  pg.arrive = async (ok) => { if (ok) pg.ctx.PelicanArt = pelicanStub(pg.log, pg.state, 'full'); if (res) res({ PelicanArt: ok }); await flush(); await flush(); };
  pg.shot = () => ({ cls: pg.cv().className, w: pg.cv().style.width, h: pg.cv().style.height, arts: pg.log.animate.map(a => (a.art || 'chick') + ':' + a.size), h2: pg.card.querySelector('h2').textContent,
    al: (pg.card.querySelector('.pet-pic').getAttribute('aria-label') || '').split(' ')[0] });
  return pg;
}
T['吉祥物開,鵜鶘的圖還在載:「我的」與首頁卡片先留鵜鶘大小的空位(pet-cv pet-pelican is-wait,「我的」寬 120 高 112)、不畫小雞,名字直接是「衝衝鵜鶘」(不先閃暴衝雞或鵜鶘);載到了直接淡入鵜鶘(is-in),從頭到尾沒畫過小雞'] = async () => {
  const bad = [];
  for (const where of ['me', 'home']) {
    const pg = lateCard(where === 'home' ? { home: true } : {});
    const s0 = pg.shot();
    await pg.arrive(true);
    const s1 = pg.shot();
    const ok = s0.cls === 'pet-cv pet-pelican is-wait' && (where === 'home' || (s0.w === '120px' && s0.h === '112px')) && s0.arts.length === 0 && s0.h2 === '衝衝鵜鶘' && s0.al === '衝衝鵜鶘' &&
      s1.cls === 'pet-cv pet-pelican is-in' && JSON.stringify(s1.arts) === JSON.stringify(['pelican:120']) && s1.h2 === '衝衝鵜鶘';
    if (!ok) bad.push(where + ' ' + JSON.stringify({ s0, s1 }));
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};
T['吉祥物開,鵜鶘的圖載不到:空位換成小雞(淡入、寬 96)、名字換成「暴衝雞」,選擇列照樣是鵜鶘那顆按著;減少動態時載到了直接換、不淡入'] = async () => {
  const pg = lateCard();
  await pg.arrive(false);
  const s = pg.shot();
  const rd = lateCard({ reduce: true });
  await rd.arrive(true);
  const r = rd.shot();
  const ok = s.cls === 'pet-cv is-in' && s.w === '96px' && JSON.stringify(s.arts) === JSON.stringify(['chick:96']) && s.h2 === '暴衝雞' && pg.btn('pelican').getAttribute('aria-pressed') === 'true' &&
    r.cls === 'pet-cv pet-pelican' && JSON.stringify(r.arts) === JSON.stringify(['pelican:120']);
  return { ok, detail: JSON.stringify({ s, r }) };
};
T['吉祥物開,從小雞換成鵜鶘而圖還沒載:小雞淡出後留空位(不再畫一次小雞)、名字寫「衝衝鵜鶘」,圖到了淡入鵜鶘'] = async () => {
  const pg = lateCard({ mascot: 'chick' });
  const s0 = pg.shot();
  pg.btn('pelican').fire('click');
  const mid = pg.cv().className;
  pg.timers.advance(160);
  const s1 = pg.shot();
  await pg.arrive(true);
  const s2 = pg.shot();
  const ok = s0.cls === 'pet-cv' && JSON.stringify(s0.arts) === JSON.stringify(['chick:96']) && pg.log.calls.join() === 'mascot:pelican' && mid === 'pet-cv is-swap' &&
    s1.cls === 'pet-cv pet-pelican is-wait is-in' && s1.arts.length === 1 && s1.h2 === '衝衝鵜鶘' &&
    s2.cls === 'pet-cv pet-pelican is-in' && JSON.stringify(s2.arts) === JSON.stringify(['chick:96', 'pelican:120']);
  return { ok, detail: JSON.stringify({ s0, mid, s1, s2 }) };
};

/* ================= 鵜鶘的聲音(2026-12):畫鵜鶘時開面板、餵食、搖頭各呼叫 UI.sfx 一次對應的名字;畫小雞時一次都不呼叫 ================= */
const PEL_ON = { food: true, pelican: true, pelArt: 'full', withMascot: true, sfx: true };
const feedSfx = (over) => {
  const pg = load(Object.assign({ view: foodView() }, PEL_ON, over));
  pg.open();
  const open = pg.log.sfx.slice();
  pg.tile('corn').fire('click'); pg.timers.advance(1600);
  pg.state.tick({ pose: 'happy', frame: 0 });
  return { pg, open, feed: pg.log.sfx.slice(open.length) };
};
T['鵜鶘的聲音:打開面板叫一聲(peli,實際是 sfx.js 的 PELI_CALL);肚子餓時改播 peliSad;睡覺時點開先醒來、叫一聲'] = async () => {
  const a = load(Object.assign({ view: foodView() }, PEL_ON)); a.open();
  const b = load(Object.assign({ view: foodView({ kind: 'hungry' }) }, PEL_ON)); b.open(); b.open();
  const c = load(Object.assign({ view: foodView({ kind: 'sleep' }) }, PEL_ON)); c.open();
  const d = load(Object.assign({ view: foodView(), reduce: true }, PEL_ON)); d.open();
  const ok = J(a.log.sfx) === J(['peli']) && J(b.log.sfx) === J(['peliSad']) && J(c.log.sfx) === J(['peli']) && J(d.log.sfx) === J(['peli']);
  return { ok, detail: J({ a: a.log.sfx, b: b.log.sfx, c: c.log.sfx, reduce: d.log.sfx }) };
};
T['鵜鶘的聲音:餵點心時每咬一口(cues.eat.bite 那幾格)播 gulp,吃完開心開始時播 peliHappy 一次;餵飼料一樣'] = async () => {
  const { pg, feed } = feedSfx();
  const bites = pg.log.mounts.find(m => m.opt && m.opt.size === 56).bites;
  let v = foodView();
  const g = load(Object.assign({ view: () => v }, PEL_ON));
  g.open();
  const n0 = g.log.sfx.length;
  g.tile('grain').fire('click'); g.timers.advance(400);
  await flush(); g.timers.advance(1600);
  g.state.tick({ pose: 'happy', frame: 0 }); g.state.tick({ pose: 'happy', frame: 1 });
  const grain = g.log.sfx.slice(n0);
  const ok = bites === 3 && J(feed) === J(['gulp', 'gulp', 'gulp', 'peliHappy']) && J(grain) === J(['gulp', 'gulp', 'gulp', 'peliHappy']);
  return { ok, detail: J({ bites, feed, grain }) };
};
T['鵜鶘的聲音:今天的點心餵滿了點下去,搖頭時播 peliNope;減少動態時(只停靜止格)餵食、搖頭都不出聲'] = async () => {
  const full = { pantry: { ateToday: true, ateCount: 3, ateFood: 'pea', canSnack: false } };
  const a = load(Object.assign({ view: foodView(full) }, PEL_ON)); a.open();
  a.tile('corn').fire('click'); a.timers.advance(2000);
  const r1 = load(Object.assign({ view: foodView(full), reduce: true }, PEL_ON)); r1.open();
  r1.tile('corn').fire('click'); r1.timers.advance(2000);
  const r2 = feedSfx({ reduce: true });
  const ok = J(a.log.sfx) === J(['peli', 'peliNope']) && a.log.poses.includes('pel:nope') && J(r1.log.sfx) === J(['peli']) && J(r2.feed) === J([]);
  return { ok, detail: J({ nope: a.log.sfx, reduceNope: r1.log.sfx, reduceFeed: r2.feed }) };
};
T['鵜鶘的聲音:畫小雞時(選小雞、吉祥物開關關、鵜鶘圖缺姿勢退回小雞)開面板、餵食、搖頭一次都不呼叫'] = async () => {
  const bad = [];
  const full = { pantry: { ateToday: true, ateCount: 3, ateFood: 'pea', canSnack: false } };
  for (const [nm, over] of [['選小雞', { mascot: 'chick' }], ['開關關', { pelican: false }], ['缺 eat 退回小雞', { pelArt: 'noEat' }], ['沒載 pet-mascot', { pelican: undefined }]]) {
    const { pg, feed } = feedSfx(over);
    const n = load(Object.assign({ view: foodView(full) }, PEL_ON, over)); n.open();
    n.tile('corn').fire('click'); n.timers.advance(2000);
    if (pg.log.sfx.length || feed.length || n.log.sfx.length || !pg.log.mounts.some(m => m.bites > 0) || !n.log.poses.includes('nope')) bad.push(nm + ' ' + J({ feed: pg.log.sfx, nope: n.log.sfx }));
  }
  return { ok: !bad.length, detail: bad.join(' / ') };
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let r;
    try { r = await T[name](); } catch (e) { r = { ok: false, detail: '例外 ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e) }; }
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + (r.ok ? '' : '\n     ' + r.detail));
  }
  console.log('\n' + pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
