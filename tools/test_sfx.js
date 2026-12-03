/* 作答音效(js/sfx.js)與接上的地方:假的 AudioContext,不出聲、不連網路。
   用法:node tools/test_sfx.js
   - sfx.js:沒有 AudioContext 不丟錯;三種名字各建出對應的節點、不認得的名字不做事;寵物鵜鶘七種(peliA、peliB、peliC、peliSad、peliHappy、peliNope、gulp)
     與 'peli'(= PELI_CALL)各建出節點、從 0 開始收回 0、長度在範圍內;opt.after 排在前一聲後面;關掉後不建任何節點;開關寫讀 tr_sfx_off;
     間隔限制;還沒被使用者點過不建 AudioContext;resume 被擋不出聲;包絡從 0 開始收回 0;原始碼沒有網路、音檔,300 行以內。
   - js/ui.js:即時回饋答對、答錯各呼叫一次 SFX.play,結算卡呼叫一次 done(sfx:false 不呼叫);SFX 沒載到時先載 js/sfx.js 再播。
   - 模擬考、程度檢測、前測作答時不呼叫(那幾支不呼叫即時回饋與音效);搬家把 tr_sfx_off 當成不搬的裝置鍵。 */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const SFX_SRC = read('js/sfx.js');
const UI_SRC = read('js/ui.js');

/* ---------- 假的 AudioContext:記下建了哪些節點、頻率、包絡 ---------- */
function fakeAudio(o) {
  const opt = o || {};
  const made = [];
  class Param {
    constructor() { this.ev = []; this.value = 1; }
    setValueAtTime(v, t) { this.ev.push(['set', v, t]); }
    linearRampToValueAtTime(v, t) { this.ev.push(['lin', v, t]); }
    exponentialRampToValueAtTime(v, t) { if (!(v > 0)) throw new RangeError('指數包絡不能到 0'); this.ev.push(['exp', v, t]); }
  }
  class AC {
    constructor() {
      if (opt.throwOnNew) throw new Error('不准');
      this.state = opt.state || 'running'; this.currentTime = 5; this.destination = { dest: true }; this.resumes = 0; made.push({ ctx: this });
      AC.list.push(this);
    }
    createOscillator() { const n = { kind: 'osc', type: '', frequency: new Param(), connect: (x) => { n.to = x; }, start: (t) => { n.t0 = t; }, stop: (t) => { n.t1 = t; } }; this.nodes.push(n); return n; }
    createGain() { const n = { kind: 'gain', gain: new Param(), connect: (x) => { n.to = x; } }; this.nodes.push(n); return n; }
    createBiquadFilter() { const n = { kind: 'filter', type: '', frequency: new Param(), Q: new Param(), gain: new Param(), connect: (x) => { n.to = x; } }; this.nodes.push(n); return n; }
    resume() { this.resumes++; if (opt.resume === 'reject') return Promise.reject(new Error('擋下')); this.state = 'running'; return Promise.resolve(); }
  }
  AC.prototype.nodes = null;
  AC.list = [];
  const Wrapped = function () { const a = new AC(); a.nodes = []; return a; };
  return { AC: Wrapped, list: AC.list };
}
function storage(o) {
  const data = Object.assign({}, (o && o.data) || {});
  const ls = { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } };
  if (o && o.broken) ['getItem', 'setItem', 'removeItem'].forEach((m) => { ls[m] = () => { throw new Error('壞掉'); }; });
  return ls;
}
/* 載入 sfx.js 一次。o:audio(fakeAudio 的回傳)、ls、now(假的 Date.now)、active(navigator.userActivation.hasBeenActive) */
function loadSfx(o) {
  const clock = { t: 1000000 };
  const ctx = { Math, Object, Array, String, Number, JSON, Promise, Infinity,
    Date: { now: () => clock.t } };
  if (o.audio) ctx.AudioContext = o.audio.AC;
  if (o.ls !== undefined) ctx.localStorage = o.ls;
  if (o.active !== undefined) ctx.navigator = { userActivation: { hasBeenActive: o.active } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(SFX_SRC, ctx, { filename: 'js/sfx.js' });
  return { S: ctx.SFX, clock, ctx };
}
const tick = () => new Promise((r) => setImmediate(r));
const plain = (x) => JSON.parse(JSON.stringify(x));   // vm 裡建的物件換成這邊的,才能 deepStrictEqual
const oscs = (a) => a.list.reduce((n, c) => n.concat(c.nodes.filter((x) => x.kind === 'osc')), []);
const PELI = ['peliA', 'peliB', 'peliC', 'peliSad', 'peliHappy', 'peliNope', 'gulp'];
const ALL = ['ok', 'no', 'done'].concat(PELI);
const zero = (over) => Object.assign(Object.fromEntries(ALL.map((n) => [n, 0])), over || {});

const T = {};

T['沒有 AudioContext、建不出來、參數亂給:不丟錯、回 false'] = async () => {
  const a = loadSfx({ ls: storage() });
  for (const x of ['ok', 'no', 'done', undefined, null, 3, {}, 'toString', '__proto__']) assert.strictEqual(a.S.play(x), false, String(x));
  const b = loadSfx({ ls: storage(), audio: fakeAudio({ throwOnNew: true }) });
  assert.strictEqual(b.S.play('ok'), false);
  assert.ok(Object.isFrozen(a.S), 'window.SFX 凍結');
  assert.deepStrictEqual(Object.keys(a.S).sort(), ['enabled', 'log', 'play', 'setEnabled']);
};

T['三種聲音各建出對應的節點(每個音 3 個泛音),音名與時間照註解;不認得的名字不建任何節點'] = async () => {
  const want = { ok: [659.25, 880], no: [329.63, 246.94], done: [523.25, 659.25, 783.99, 1046.5] };
  for (const name of Object.keys(want)) {
    const au = fakeAudio();
    const { S } = loadSfx({ audio: au, ls: storage() });
    assert.strictEqual(S.play(name), true, name);
    const os = oscs(au);
    assert.strictEqual(os.length, want[name].length * 3, name + ' 振盪器數');
    const base = os.filter((n, i) => i % 3 === 0).map((n) => n.frequency.ev[0][1]);
    assert.deepStrictEqual(base, want[name], name + ' 基音');
    assert.ok(os.every((n) => n.type === 'sine'), '一律正弦波');
    const span = Math.max(...os.map((n) => n.t1)) - Math.min(...os.map((n) => n.t0));
    const lim = name === 'done' ? [0.8, 1.1] : [0.25, 0.35];
    assert.ok(span >= lim[0] && span <= lim[1] + 0.01, name + ' 長度 ' + span.toFixed(3));
    if (name === 'ok') assert.ok(base[1] > base[0], '答對往上');
    if (name === 'no') assert.ok(base[1] < base[0], '答錯往下');
    assert.deepStrictEqual(plain(S.log().counts), zero({ [name]: 1 }));
  }
  const au = fakeAudio();
  const { S } = loadSfx({ audio: au, ls: storage() });
  ['yes', 'OK', '', 'constructor', 'hasOwnProperty'].forEach((x) => assert.strictEqual(S.play(x), false));
  assert.strictEqual(au.list.length, 0, '不認得的名字不建 AudioContext');
};

T['包絡:每個泛音從 0 開始、起音 5 到 10 毫秒、收回 0;一個音各泛音峰值加起來在 0.2 到 0.32 之間(實際波形峰值見試聽檔的量測)'] = async () => {
  for (const name of ['ok', 'no', 'done']) {
    const au = fakeAudio();
    const { S } = loadSfx({ audio: au, ls: storage() });
    S.play(name);
    const gains = au.list[0].nodes.filter((n) => n.kind === 'gain');
    gains.forEach((g) => {
      const ev = g.gain.ev;
      assert.deepStrictEqual(ev[0].slice(0, 2), ['set', 0], '從 0 開始');
      const atk = ev[1][2] - ev[0][2];
      assert.ok(ev[1][0] === 'lin' && atk >= 0.005 && atk <= 0.01, '起音 ' + atk);
      assert.deepStrictEqual(ev[ev.length - 1].slice(0, 2), ['lin', 0], '收回 0');
    });
    const peaks = [];
    for (let i = 0; i < gains.length; i += 3) peaks.push(gains.slice(i, i + 3).reduce((s, g) => s + g.gain.ev[1][1], 0));
    peaks.forEach((p) => assert.ok(p >= 0.2 && p <= 0.32, name + ' 峰值 ' + p));
  }
};

T['開關:預設開;關掉寫 tr_sfx_off="1"、不建任何節點;打開拿掉這個鍵;localStorage 壞掉時記在這一頁、不丟錯'] = async () => {
  const ls = storage();
  const au = fakeAudio();
  const { S } = loadSfx({ audio: au, ls });
  assert.strictEqual(S.enabled(), true);
  assert.strictEqual(S.setEnabled(false), false);
  assert.deepStrictEqual(ls.data, { tr_sfx_off: '1' });
  assert.strictEqual(S.play('ok'), false);
  assert.strictEqual(au.list.length, 0, '關著不建 AudioContext');
  assert.strictEqual(S.setEnabled(true), true);
  assert.deepStrictEqual(ls.data, {});
  const b = loadSfx({ audio: fakeAudio(), ls: storage({ data: { tr_sfx_off: '1' } }) });
  assert.strictEqual(b.S.enabled(), false, '讀得到上次關掉');
  const c = loadSfx({ audio: fakeAudio(), ls: storage({ data: { tr_sfx_off: 'x' } }) });
  assert.strictEqual(c.S.enabled(), true, '只有 "1" 算關');
  const d = loadSfx({ audio: fakeAudio(), ls: storage({ broken: true }) });
  assert.strictEqual(d.S.enabled(), true);
  assert.strictEqual(d.S.setEnabled(false), false);
  assert.strictEqual(d.S.play('ok'), false);
  assert.strictEqual(d.S.setEnabled(true), true);
};

T['間隔限制:60 毫秒內第二次不疊上去;過了照播;答對後緊接著的 done 不丟、排在答對響完之後'] = async () => {
  const au = fakeAudio();
  const { S, clock } = loadSfx({ audio: au, ls: storage() });
  assert.strictEqual(S.play('ok'), true);
  clock.t += 30;
  assert.strictEqual(S.play('no'), false);
  assert.strictEqual(S.play('ok'), false);
  clock.t += 31;
  assert.strictEqual(S.play('no'), true);
  assert.strictEqual(oscs(au).length, 12);
  clock.t += 10;
  assert.strictEqual(S.play('done'), true, 'done 緊接在答錯後面');
  const os = oscs(au);
  const doneStart = Math.min(...os.slice(12).map((n) => n.t0));
  const noStart = Math.min(...os.slice(6, 12).map((n) => n.t0));
  assert.ok(doneStart - noStart >= 0.3, '排在答錯響完之後 ' + (doneStart - noStart).toFixed(3));
  clock.t += 10;
  assert.strictEqual(S.play('done'), false, '連續兩個 done 照樣擋');
  assert.deepStrictEqual(plain(S.log()), { counts: zero({ ok: 1, no: 1, done: 1 }), recent: ['ok', 'no', 'done'] });
};

T['鵜鶘七種:各建出振盪器、每一聲的包絡從 0 開始收回 0、長度在範圍內、音高照方向;peli 播的是 PELI_CALL(peliA),記成 peliA'] = async () => {
  // 2026-12-01 改成可愛版(高、短、尾音往上):啾一聲、嘎嘎兩聲、咕啾兩聲;吞下去是往下再彈上來的兩聲
  const lim = { peliA: [0.1, 0.25], peliB: [0.15, 0.4], peliC: [0.15, 0.4], peliSad: [0.35, 0.7], peliHappy: [0.2, 0.45], peliNope: [0.2, 0.4], gulp: [0.08, 0.25] };
  const calls = { peliA: 1, peliB: 2, peliC: 2, peliSad: 1, peliHappy: 3, peliNope: 2, gulp: 2 };
  for (const name of PELI) {
    const au = fakeAudio();
    const { S } = loadSfx({ audio: au, ls: storage() });
    assert.strictEqual(S.play(name), true, name);
    const nodes = au.list[0].nodes;
    const voice = nodes.filter((n) => n.kind === 'osc' && n.frequency.ev[0][1] > 60);   // 振幅抖動用的低頻振盪器不算
    assert.strictEqual(voice.length, calls[name], name + ' 幾聲');
    const span = Math.max(...voice.map((n) => n.t1)) - Math.min(...voice.map((n) => n.t0));
    assert.ok(span >= lim[name][0] && span <= lim[name][1] + 0.03, name + ' 長度 ' + span.toFixed(3));
    const fs2 = voice.map((n) => n.frequency.ev.map((e) => e[1]));
    const first = fs2[0][0], last = fs2[fs2.length - 1][fs2[fs2.length - 1].length - 1];
    if (['peliA', 'peliC', 'peliHappy', 'gulp'].indexOf(name) >= 0) assert.ok(last > first, name + ' 往上');
    else assert.ok(last < first, name + ' 往下收');
    if (name === 'peliHappy') assert.ok(fs2.every((f, i) => i === 0 || f[0] > fs2[i - 1][0]), '開心一聲比一聲高');
    if (name === 'gulp') {   // 2026-12-03 站長:吃飯沒有音效。原本是 190~430 Hz 的正弦波,手機喇叭放不出來(收掉 500 Hz 以下之後比叫聲小 18 dB):音高至少 380 Hz、要有泛音
      assert.ok(fs2.every((f) => f.every((hz) => hz >= 380)), 'gulp 音高太低,手機喇叭放不出來 ' + JSON.stringify(fs2));
      assert.ok(voice.every((n) => typeof n.type === 'string' && n.type !== 'sine'), 'gulp 是正弦波,沒有泛音 ' + voice.map((n) => n.type));
    }
    const envs = nodes.filter((n) => n.kind === 'gain' && n.gain.ev[0][1] === 0);   // 每一聲最後那個 gain(包絡)
    assert.strictEqual(envs.length, calls[name], name + ' 每一聲一個從 0 開始的包絡');
    envs.forEach((g) => {
      const ev = g.gain.ev;
      assert.deepStrictEqual(ev[ev.length - 1].slice(0, 2), ['lin', 0], name + ' 收回 0');
      assert.ok(ev.every((e) => e[1] <= 0.2), name + ' 包絡峰值 ' + Math.max(...ev.map((e) => e[1])));
    });
    assert.deepStrictEqual(plain(S.log().counts), zero({ [name]: 1 }));
  }
  const au = fakeAudio();
  const { S } = loadSfx({ audio: au, ls: storage() });
  assert.strictEqual(S.play('peli'), true);
  assert.deepStrictEqual(plain(S.log()), { counts: zero({ peliA: 1 }), recent: ['peliA'] });
  assert.ok(/const PELI_CALL = 'peliA';/.test(SFX_SRC), '預設接 peliA,換候選只改這一行');
  ['Peli', 'peliD', 'peli ', 'gulp2'].forEach((x) => assert.strictEqual(S.play(x), false, x));
};

T['opt.after:不受 60 毫秒限制、排在目前這一聲響完之後;沒給 after 照舊擋;前一聲早就響完時不延後;done 照舊自己排在答對後面;關掉時也不出聲'] = async () => {
  const au = fakeAudio();
  const { S, clock } = loadSfx({ audio: au, ls: storage() });
  assert.strictEqual(S.play('ok'), true);
  clock.t += 10;
  assert.strictEqual(S.play('peliHappy'), false, '沒給 after:擋');
  assert.strictEqual(S.play('peliHappy', { after: 1 }), false, 'after 要是 true');
  assert.strictEqual(S.play('done'), true, 'done 照舊排在答對後面');
  clock.t += 10;
  assert.strictEqual(S.play('peliHappy', { after: true }), true);
  const os = oscs(au);
  const okStart = Math.min(...os.slice(0, 6).map((n) => n.t0));
  const doneStart = Math.min(...os.slice(6, 18).map((n) => n.t0));
  const happyStart = Math.min(...os.slice(18).map((n) => n.t0));
  assert.ok(doneStart - okStart >= 0.3 && doneStart - okStart <= 0.34, 'done 在答對之後 ' + (doneStart - okStart).toFixed(3));
  assert.ok(happyStart - doneStart >= 0.97 && happyStart - doneStart <= 1.01, 'peliHappy 在 done 響完之後 ' + (happyStart - doneStart).toFixed(3));
  assert.deepStrictEqual(plain(S.log().recent), ['ok', 'done', 'peliHappy']);
  const b = loadSfx({ audio: fakeAudio(), ls: storage() });
  assert.strictEqual(b.S.play('gulp', { after: true }), true, '前面沒有聲音:照播');
  const au3 = fakeAudio();
  const c = loadSfx({ audio: au3, ls: storage() });
  c.S.play('ok'); c.clock.t += 2000;
  assert.strictEqual(c.S.play('gulp', { after: true }), true);
  const all3 = oscs(au3);
  assert.ok(Math.abs(all3[6].t0 - all3[0].t0) < 0.02, '前一聲早就響完:不延後');
  const d = loadSfx({ audio: fakeAudio(), ls: storage() });
  d.S.setEnabled(false);
  assert.strictEqual(d.S.play('peliHappy', { after: true }), false, '關掉時 after 也不出聲');
};

T['AudioContext 第一次要出聲才建、只建一個;頁面還沒被點過不建;被暫停先 resume,擋下就這次不出聲'] = async () => {
  const au = fakeAudio();
  const a = loadSfx({ audio: au, ls: storage() });
  assert.strictEqual(au.list.length, 0, '載入時不建');
  a.S.play('ok'); a.clock.t += 100; a.S.play('no');
  assert.strictEqual(au.list.length, 1, '只建一個');
  const au2 = fakeAudio();
  const b = loadSfx({ audio: au2, ls: storage(), active: false });
  assert.strictEqual(b.S.play('done'), false);
  assert.strictEqual(au2.list.length, 0, '還沒被點過:不建');
  const au3 = fakeAudio({ state: 'suspended' });
  const c = loadSfx({ audio: au3, ls: storage(), active: true });
  assert.strictEqual(c.S.play('ok'), true);
  assert.strictEqual(oscs(au3).length, 0, 'resume 之前還沒排');
  await tick(); await tick();
  assert.strictEqual(oscs(au3).length, 6, 'resume 之後排上');
  assert.strictEqual(c.S.log().counts.ok, 1);
  const au4 = fakeAudio({ state: 'suspended', resume: 'reject' });
  const d = loadSfx({ audio: au4, ls: storage() });
  d.S.play('ok');
  await tick(); await tick();
  assert.strictEqual(oscs(au4).length, 0, '擋下:不出聲');
  assert.strictEqual(d.S.log().counts.ok, 0, '沒出聲不記');
};

T['原始碼:沒有 fetch、XMLHttpRequest、new Audio、音檔路徑、createBuffer、decodeAudioData(不用錄好的聲音)、console.log、innerHTML;300 行以內;不用 store(不是學生資料)'] = async () => {
  assert.ok(!/fetch\s*\(|XMLHttpRequest|new Audio\b|\.(mp3|wav|ogg|m4a|aac)\b|createBuffer|decodeAudioData|console\.log|innerHTML|import\s*\(/.test(SFX_SRC));
  assert.ok(!/\bstore\./.test(SFX_SRC) && !/const KEY = /.test(SFX_SRC), '不經 store(搬家測試會把它當學生鍵)');
  const n = SFX_SRC.split('\n').length;
  assert.ok(n <= 300, 'js/sfx.js ' + n + ' 行');
  assert.ok(/SYNTH-BEGIN[\s\S]+SYNTH-END/.test(SFX_SRC), '合成段有標記(試聽頁從這裡抄)');
};

/* ---------- js/ui.js:最小的假 DOM ---------- */
function loadUI(o) {
  const calls = [];
  const scripts = [];
  function node(tag) {
    const n = { tagName: String(tag).toUpperCase(), nodeType: 1, kids: [], attrs: {}, on: {}, style: { setProperty() {}, removeProperty() {} }, className: '', parentNode: null, dataset: {} };
    n.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
    n.setAttribute = (k, v) => { n.attrs[k] = String(v); };
    n.getAttribute = (k) => (k in n.attrs ? n.attrs[k] : null);
    n.hasAttribute = (k) => k in n.attrs;
    n.append = (...ks) => ks.forEach((k) => { if (k && k.nodeType) { k.parentNode = n; n.kids.push(k); if (k.tagName === 'SCRIPT') scripts.push(k); } });
    n.prepend = n.append; n.after = () => {}; n.remove = () => {}; n.replaceChildren = (...ks) => { n.kids = []; n.append(...ks); };
    n.addEventListener = (t, f) => { (n.on[t] = n.on[t] || []).push(f); };
    n.removeEventListener = () => {};
    n.focus = () => {}; n.querySelector = () => null; n.querySelectorAll = () => []; n.contains = () => false;
    Object.defineProperty(n, 'textContent', { get: () => '', set: () => {} });
    Object.defineProperty(n, 'firstChild', { get: () => n.kids[0] || null });
    return n;
  }
  const doc = { readyState: 'complete', visibilityState: 'visible', currentScript: null, activeElement: null };
  doc.documentElement = node('html'); doc.head = node('head'); doc.body = node('body');
  doc.createElement = node; doc.createElementNS = (ns, t) => node(t); doc.createTextNode = (t) => ({ nodeType: 3, textContent: String(t) });
  doc.querySelector = () => null; doc.querySelectorAll = () => []; doc.getElementsByTagName = () => [];
  doc.addEventListener = () => {}; doc.removeEventListener = () => {};
  const ctx = { document: doc, Math, Object, Array, String, Number, JSON, Promise, Date, console,
    setTimeout: () => 0, clearTimeout: () => {}, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }), history: { length: 1 }, location: {} };
  if (o.withSfx) ctx.SFX = { play: (n, op) => { calls.push(op && op.after ? n + '+after' : n); return true; } };
  if (o.pelican) ctx.PelicanArt = { poses: ['idle', 'happy'], metrics: { width: 300, height: 280 }, calm: {}, animate: () => ({ pose: 'happy', setPose() {}, stop() {}, show() {} }) };
  if (o.reduce) ctx.matchMedia = (q) => ({ matches: /reduced-motion/.test(q) });
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(UI_SRC, ctx, { filename: 'js/ui.js' });
  return { UI: ctx.UI, ctx, calls, scripts };
}

T['共用回饋點:即時回饋答對、答錯各呼叫一次 SFX.play;結算卡呼叫一次 done,sfx:false 不呼叫'] = async () => {
  const p = loadUI({ withSfx: true });
  const f = p.UI.focus.enter({ total: 3 });
  f.feedback({ ok: true });
  f.feedback({ ok: false, answer: 'B' });
  assert.deepStrictEqual(p.calls, ['ok', 'no']);
  f.leave();
  p.UI.result({ score: 2, total: 3 });
  assert.deepStrictEqual(p.calls, ['ok', 'no', 'done']);
  p.UI.result({ score: 2, total: 3, sfx: false });
  p.UI.result({ inline: true, score: 1, total: 1, sfx: false });
  assert.deepStrictEqual(p.calls, ['ok', 'no', 'done'], 'sfx:false 不播');
  p.UI.sfx('no');
  assert.deepStrictEqual(p.calls, ['ok', 'no', 'done', 'no']);
};

T['結算卡上開心的鵜鶘:done 之後接 peliHappy(after);不是開心、減少動態、sfx:false、鵜鶘還沒載到時都不接'] = async () => {
  const p = loadUI({ withSfx: true, pelican: true });
  p.UI.result({ score: 9, total: 10 });
  assert.deepStrictEqual(p.calls, ['done', 'peliHappy+after']);
  p.UI.result({ score: 6, total: 10 });
  p.UI.result({ score: 9, total: 10, sfx: false });
  assert.deepStrictEqual(p.calls, ['done', 'peliHappy+after', 'done'], '不是開心、sfx:false 不接');
  const r = loadUI({ withSfx: true, pelican: true, reduce: true });
  r.UI.result({ score: 9, total: 10 });
  assert.deepStrictEqual(r.calls, ['done'], '減少動態:鵜鶘不動,不接');
  const q = loadUI({ withSfx: true });
  q.UI.result({ score: 9, total: 10 });
  assert.deepStrictEqual(q.calls, ['done'], '鵜鶘還沒載到:先不接(載到才接,載不到退回小雞就不接)');
};

T['SFX 還沒載:專心模式一開就載 js/sfx.js(不排計時器),載到後播最後要的那一個;載不到不丟錯、下次再試'] = async () => {
  const p = loadUI({ withSfx: false });
  const f = p.UI.focus.enter({ total: 2 });
  assert.strictEqual(p.scripts.length, 1);
  assert.ok(/(^|\/)sfx\.js$/.test(p.scripts[0].src), p.scripts[0].src);
  f.feedback({ ok: false });
  assert.strictEqual(p.scripts.length, 1, '載入中不重複加');
  const calls = [];
  p.ctx.SFX = { play: (n) => calls.push(n) };
  (p.scripts[0].on.load || []).forEach((fn) => fn({}));
  assert.deepStrictEqual(calls, ['no']);
  const q = loadUI({ withSfx: false });
  q.UI.sfx('ok');
  (q.scripts[0].on.error || []).forEach((fn) => fn({}));
  q.UI.sfx('done');
  assert.strictEqual(q.scripts.length, 2, '載不到:下次要出聲再試');
  const w = loadUI({ withSfx: false });
  w.UI.sfx('ok'); w.UI.sfx('done'); w.UI.sfx('peliHappy', { after: true });
  const got = [];
  w.ctx.SFX = { play: (n, op) => got.push(op && op.after ? n + '+after' : n) };
  (w.scripts[0].on.load || []).forEach((fn) => fn({}));
  assert.deepStrictEqual(got, ['done', 'peliHappy+after'], '載入中:留最後一個,after 的接在後面');
};

T['作答當下不顯示對錯的(模擬考、程度檢測、適性檢測、前測):不呼叫即時回饋與音效'] = async () => {
  ['js/mock.js', 'js/diagnostic.js', 'js/placement.js', 'js/placement-views.js', 'js/lesson-test.js'].forEach((f) => {
    const s = read(f);
    assert.ok(!/\.feedback\(|UI\.sfx|SFX\./.test(s), f + ' 作答時會出聲');
  });
};

T['即時判定對錯的練習都接上:共用回饋(feedback)或自己呼叫 UI.sfx'] = async () => {
  const shared = { 'js/daily-ui.js': 1, 'js/ear.js': 1, 'js/lesson.js': 1, 'js/listening.js': 1, 'js/practice.js': 2, 'js/review.js': 1, 'js/verbs.js': 1, 'js/vocab.js': 2 };
  Object.keys(shared).forEach((f) => assert.ok((read(f).match(/\.feedback\(\{/g) || []).length >= shared[f], f + ' 沒有走共用回饋'));
  const own = { 'js/grammar.js': 1, 'js/phonics.js': 1, 'js/writing.js': 2, 'js/reading.js': 1, 'js/vocab.js': 1 };
  Object.keys(own).forEach((f) => assert.ok((read(f).match(/UI\.sfx\(/g) || []).length >= own[f], f + ' 沒有呼叫 UI.sfx'));
  ["sfx('ok')", "sfx('no')", "sfx(ok ? 'ok' : 'no')"].forEach((s) => assert.ok(read('js/vocab.js').indexOf(s) > -1, 'vocab.js 遊戲少了 ' + s));
};

T['搬家:tr_sfx_off 是不搬的裝置鍵(不算認不得的資料、不算有資料要搬)'] = async () => {
  const ctx = {};
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('js/move-rules.js'), ctx, { filename: 'js/move-rules.js' });
  const R = ctx.MOVE_RULES;
  assert.strictEqual(R.classify('tr_sfx_off', new Set()).kind, 'skip');
  const ls = { tr_sfx_off: '1' };
  const fake = { length: 1, key: () => 'tr_sfx_off', getItem: (k) => (k in ls ? ls[k] : null) };
  assert.strictEqual(R.hasData(fake), false);
};

(async () => {
  let pass = 0, fail = 0;
  for (const name of Object.keys(T)) {
    try { await T[name](); pass++; process.stdout.write('PASS ' + name + '\n'); }
    catch (e) { fail++; process.stdout.write('FAIL ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n    ') + '\n'); }
  }
  process.stdout.write('\n' + pass + ' / ' + (pass + fail) + ' 通過\n');
  process.exit(fail ? 1 : 0);
})();
