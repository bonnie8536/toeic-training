/* 衝衝英文:作答音效與寵物鵜鶘的叫聲 window.SFX(2026-12)
   全部用 Web Audio 當場合成:不放任何音檔、不連網路。每個聲音從 0 開始、收回 0,開頭結尾沒有爆音;峰值在滿刻度的 30% 以下。
   - 作答三種(木琴、馬林巴一類:正弦波基音加少量第二、三泛音,起音 7 毫秒、指數衰減):
     'ok'(答對)、'no'(答錯)、'done'(做完一回合,結算卡出現)
   - 寵物鵜鶘(鋸齒波經低通與一個母音共鳴峰,有的加 20 到 40 Hz 的振幅抖動做出「嘎」的粗糙感):
     叫聲候選 'peliA'(啾一聲)、'peliB'(嘎嘎兩聲)、'peliC'(咕啾);'peliSad'(肚子餓)、'peliHappy'(開心)、
     'peliNope'(搖頭)、'gulp'(吞下去)。'peli' 是「現在用的叫聲」,換候選只改 PELI_CALL 那一行
   - SFX.play(name, opt)  回 true 表示這次有排進去。opt.after === true:不受間隔限制,排在目前這一聲響完之後
   - SFX.enabled()  開著嗎;SFX.setEnabled(on) 開或關,回開關現在的狀態
   - SFX.log()  只在記憶體裡的紀錄(測試用):{ counts: { 每種聲音的名字: 次數 }, recent: [最近播的名字] }('peli' 記成實際的候選名)
   規則:
   - 永遠不丟錯:沒有 AudioContext、瀏覽器擋下、參數亂給,都安靜地不做事;不認得的名字不做事。
   - AudioContext 第一次要出聲時才建;這一頁還沒被使用者點過(navigator.userActivation)時不建、不出聲(開頁就畫的結算卡不響)。
     被暫停(suspended)就試著 resume,還是不行這次不出聲。
   - 兩次出聲間隔不到 GAP_MS 時後面那次不疊上去;例外:opt.after,以及答對或答錯後緊接著出現結算卡(最後一題一答完就出卡)的 done,
     不丟掉,排在前一個聲音響完之後。
   - 開關只存這台裝置:localStorage 的 tr_sfx_off,"1" 是關,沒有這個鍵是開。不是學生資料:不進學生檔案、不同步、不搬家
     (js/move-rules.js 列在不搬的鍵)。讀寫不到 localStorage 時開關只記在這一頁。
   SYNTH-BEGIN 到 SYNTH-END 之間是合成的部分;試聽頁(repo 外的音效資料夾)由那邊的產生程式從這一段原樣抄過去。 */
(function (root) {
  'use strict';
  const OFF_KEY = 'tr_sfx_off';
  const GAP_MS = 60;
  const RECENT_MAX = 40;
  const PELI_CALL = 'peliA';   // 寵物鵜鶘現在用的叫聲(peliA、peliB、peliC 三選一)

  /* SYNTH-BEGIN */
  /* 音名 → 頻率(Hz,A4 = 440 的平均律) */
  const HZ = { B3: 246.94, E4: 329.63, C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5 };
  /* 泛音:[倍數, 相對音量];倍數越高衰減越快(長度除以倍數)。答錯用更少的泛音,聽起來悶 */
  const BRIGHT = [[1, 1], [2, 0.12], [3, 0.05]];
  const MUTED = [[1, 1], [2, 0.05], [3, 0.015]];
  const ATTACK = 0.007;   // 起音(秒)
  const TAIL = 0.012;     // 最後這一小段從很小線性收到 0
  /* 每種聲音:gain 是每個音基音的峰值(滿刻度 1),notes 是 [音名, 第幾秒開始, 長度秒]。
     答錯的音低,同樣峰值聽起來比較小聲,gain 給高一點;三種算出來的峰值都在滿刻度的 23% 到 28% */
  const SOUNDS = {
    ok: { gain: 0.24, parts: BRIGHT, notes: [['E5', 0, 0.2], ['A5', 0.085, 0.235]] },                // 答對:E5 → A5 往上,約 0.32 秒
    no: { gain: 0.29, parts: MUTED, notes: [['E4', 0, 0.2], ['B3', 0.1, 0.23]] },                    // 答錯:E4 → B3 往下,約 0.33 秒
    done: { gain: 0.2, parts: BRIGHT,                                                                  // 做完一回合:C5 E5 G5 C6 上行,最後一個音拉長,約 1 秒
      notes: [['C5', 0, 0.3], ['E5', 0.11, 0.3], ['G5', 0.22, 0.32], ['C6', 0.33, 0.66]] },
  };
  /* 鵜鶘:wave 波形、lp 低通(Hz)、form 母音共鳴峰 [Hz, 加幾 dB]、am 振幅抖動 [Hz, 深度 0 到 1](0 是不抖)、gain 包絡峰值、
     calls 是每一聲 [第幾秒開始, 長度秒, [音高 Hz…]](音高平均分在這一聲裡、指數滑過去) */
  const VOICES = {
    /* 2026-12-01 站長聽了第一版(低沉的鋸齒波「嘎」)說「不太像,可以可愛一點嗎」:整組改成高、短、尾音往上的小聲音,不抖 */
    peliA: { wave: 'triangle', lp: 4200, form: [1500, 5], am: [0, 0], gain: 0.13, calls: [[0, 0.14, [620, 980, 900]]] },                          // 「啾!」一聲,往上彈一下
    peliB: { wave: 'sawtooth', lp: 2600, form: [1500, 8], am: [0, 0], gain: 0.12, calls: [[0, 0.085, [520, 450]], [0.125, 0.105, [545, 430]]] },   // 「嘎嘎」兩聲短的,音高比第一版高一倍多
    peliC: { wave: 'triangle', lp: 4200, form: [1400, 4], am: [0, 0], gain: 0.13, calls: [[0, 0.075, [390, 330]], [0.09, 0.14, [700, 1060]]] },   // 「咕啾」先低後高
    peliSad: { wave: 'triangle', lp: 2600, form: [900, 4], am: [7, 0.25], gain: 0.12, calls: [[0, 0.44, [720, 650, 520, 430]]] },                  // 肚子餓:「嗚~」慢慢往下滑,帶一點抖
    peliHappy: { wave: 'triangle', lp: 4600, form: [1700, 5], am: [0, 0], gain: 0.13,                                                              // 開心:「啾啾啾」三聲,一聲比一聲高
      calls: [[0, 0.07, [700, 900]], [0.095, 0.07, [820, 1060]], [0.19, 0.11, [960, 1320]]] },
    peliNope: { wave: 'triangle', lp: 1600, form: [600, 4], am: [0, 0], gain: 0.12, calls: [[0, 0.09, [520, 480]], [0.13, 0.115, [470, 400]]] },   // 搖頭:「嗯嗯」兩聲,第二聲往下
    /* 吞下去:「咕啵」往下再彈上來。2026-12-03 站長:吃飯沒有音效——原本是 190~430 Hz 的正弦波,手機喇叭放不出這麼低的聲音(500 Hz 以下收掉之後比叫聲小 18 dB)。
       改成三角波(有泛音)、音高提到 400~880 Hz,收掉低頻之後跟叫聲一樣響 */
    gulp: { wave: 'triangle', lp: 3200, form: [1100, 5], am: [0, 0], gain: 0.13, calls: [[0, 0.07, [620, 400]], [0.075, 0.065, [430, 880]]] },
  };
  const V_ATTACK = 0.014;   // 鵜鶘每一聲的起音(秒)
  /* 一個音:每個泛音一個正弦波,包絡從 0 線性升到峰值、指數降到千分之一、最後線性收到 0 */
  function tone(ctx, dest, hz, t0, dur, gain, parts) {
    parts.forEach(function (p) {
      const len = Math.max(0.06, dur / p[0]);
      const peak = gain * p[1];
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz * p[0], t0);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + ATTACK);
      g.gain.exponentialRampToValueAtTime(peak * 0.001, t0 + len - TAIL);
      g.gain.linearRampToValueAtTime(0, t0 + len);
      o.connect(g);
      g.connect(dest);
      o.start(t0);
      o.stop(t0 + len + 0.005);
    });
  }
  /* 鵜鶘的一聲:振盪器 → 低通 → 共鳴峰 → (振幅抖動) → 包絡 → 輸出。包絡在最後,開頭結尾一定是 0 */
  function call(ctx, dest, v, c, t0) {
    const st = t0 + c[0], dur = c[1], fs = c[2];
    const o = ctx.createOscillator();
    o.type = v.wave;
    o.frequency.setValueAtTime(fs[0], st);
    for (let i = 1; i < fs.length; i++) o.frequency.exponentialRampToValueAtTime(fs[i], st + dur * i / (fs.length - 1));
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(v.lp, st);
    lp.Q.setValueAtTime(0.7, st);
    const pk = ctx.createBiquadFilter();
    pk.type = 'peaking';
    pk.frequency.setValueAtTime(v.form[0], st);
    pk.Q.setValueAtTime(1.4, st);
    pk.gain.setValueAtTime(v.form[1], st);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, st);
    env.gain.linearRampToValueAtTime(v.gain, st + V_ATTACK);
    env.gain.linearRampToValueAtTime(v.gain * 0.8, st + dur * 0.7);
    env.gain.linearRampToValueAtTime(0, st + dur);
    o.connect(lp);
    lp.connect(pk);
    let last = pk, lfo = null;
    if (v.am[0] > 0) {
      const am = ctx.createGain(), depth = ctx.createGain();
      am.gain.setValueAtTime(1 - v.am[1] / 2, st);   // 在 1 - 深度 到 1 之間抖
      depth.gain.setValueAtTime(v.am[1] / 2, st);
      lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(v.am[0], st);
      lfo.connect(depth);
      depth.connect(am.gain);
      pk.connect(am);
      last = am;
    }
    last.connect(env);
    env.connect(dest);
    o.start(st);
    o.stop(st + dur + 0.02);
    if (lfo) { lfo.start(st); lfo.stop(st + dur + 0.02); }
  }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  /* 整段長度(秒);不認得的名字回 0 */
  function lengthOf(name) {
    if (has(SOUNDS, name)) return SOUNDS[name].notes.reduce(function (m, n) { return Math.max(m, n[1] + n[2]); }, 0);
    if (has(VOICES, name)) return VOICES[name].calls.reduce(function (m, c) { return Math.max(m, c[0] + c[1]); }, 0);
    return 0;
  }
  /* 把 name 這種聲音排在 t0 開始;回整段長度(秒),不認得的名字回 0 */
  function build(ctx, dest, name, t0) {
    if (has(SOUNDS, name)) {
      const s = SOUNDS[name];
      s.notes.forEach(function (n) { tone(ctx, dest, HZ[n[0]], t0 + n[1], n[2], s.gain, s.parts); });
    } else if (has(VOICES, name)) {
      const v = VOICES[name];
      v.calls.forEach(function (c) { call(ctx, dest, v, c, t0); });
    }
    return lengthOf(name);
  }
  const NAMES = Object.keys(SOUNDS).concat(Object.keys(VOICES));
  /* SYNTH-END */

  /* ---------- 開關 ---------- */
  let memOff = null;   // localStorage 讀寫不到時用這個
  function enabled() {
    try {
      const v = root.localStorage.getItem(OFF_KEY);
      return v !== '1';
    } catch (e) { return memOff !== true; }
  }
  function setEnabled(on) {
    const want = !!on;
    memOff = !want;
    try {
      if (want) root.localStorage.removeItem(OFF_KEY);
      else root.localStorage.setItem(OFF_KEY, '1');
    } catch (e) { /* 只記在這一頁 */ }
    return enabled();
  }

  /* ---------- 紀錄(只在記憶體) ---------- */
  const counts = {};
  NAMES.forEach(function (n) { counts[n] = 0; });
  const recent = [];
  function note(name) {
    counts[name] += 1;
    recent.push(name);
    if (recent.length > RECENT_MAX) recent.shift();
  }
  function log() { return { counts: Object.assign({}, counts), recent: recent.slice() }; }

  /* ---------- 出聲 ---------- */
  let ctx = null, lastAt = -Infinity, lastName = '', lastEnd = 0;
  function activated() {
    const ua = root.navigator && root.navigator.userActivation;
    return !ua || ua.hasBeenActive !== false;
  }
  function audio() {
    if (ctx && ctx.state !== 'closed') return ctx;
    ctx = null;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (typeof AC !== 'function') return null;
    try { ctx = new AC(); } catch (e) { ctx = null; }
    return ctx;
  }
  function start(c, name, delay) {
    try {
      if (c.state !== 'running') return;
      build(c, c.destination, name, c.currentTime + 0.01 + delay);
      note(name);
    } catch (e) { /* 這次不出聲 */ }
  }
  function play(asked, opt) {
    try {
      const name = asked === 'peli' ? PELI_CALL : asked;
      if (typeof name !== 'string' || NAMES.indexOf(name) < 0) return false;
      if (!enabled() || !activated()) return false;
      const now = Date.now();
      const queued = !!opt && opt.after === true;
      const after = lastName !== '' && (queued || (name === 'done' && lastName !== 'done'));
      if (now - lastAt < GAP_MS && !after) return false;
      const delay = after && lastEnd > now ? (lastEnd - now) / 1000 : 0;
      const c = audio();
      if (!c) return false;
      lastAt = now;
      lastName = name;
      lastEnd = now + (delay + lengthOf(name)) * 1000;
      if (c.state === 'running') { start(c, name, delay); return true; }
      const t = Date.now();
      const p = typeof c.resume === 'function' ? c.resume() : null;
      if (p && typeof p.then === 'function') {
        p.then(function () { start(c, name, Math.max(0, delay - (Date.now() - t) / 1000)); }, function () { /* 被擋:這次不出聲 */ });
      }
      return true;
    } catch (e) { return false; }
  }

  root.SFX = Object.freeze({
    play: play,
    enabled: enabled,
    setEnabled: setEnabled,
    log: log,
  });
})(typeof window !== 'undefined' ? window : this);
