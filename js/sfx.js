/* 衝衝英文:作答音效 window.SFX(2026-12)
   三種聲音都用 Web Audio 當場合成:不放任何音檔、不連網路。音色是木琴、馬林巴一類(正弦波基音加少量第二、三泛音,
   起音 7 毫秒、指數衰減,每個音從 0 開始、收回 0,開頭結尾沒有爆音)。
   - SFX.play(name)  name 是 'ok'(答對)、'no'(答錯)、'done'(做完一回合,結算卡出現);回 true 表示這次有排進去
   - SFX.enabled()  開著嗎;SFX.setEnabled(on) 開或關,回開關現在的狀態
   - SFX.log()  只在記憶體裡的紀錄(測試用):{ counts: { ok, no, done }, recent: [最近播的名字] }
   規則:
   - 永遠不丟錯:沒有 AudioContext、瀏覽器擋下、參數亂給,都安靜地不做事。
   - AudioContext 第一次要出聲時才建;這一頁還沒被使用者點過(navigator.userActivation)時不建、不出聲(開頁就畫的結算卡不響)。
     被暫停(suspended)就試著 resume,還是不行這次不出聲。
   - 兩次出聲間隔不到 GAP_MS 時後面那次不疊上去;例外:答對或答錯後緊接著出現結算卡(最後一題一答完就出卡),
     done 不丟掉,排在前一個聲音響完之後。
   - 開關只存這台裝置:localStorage 的 tr_sfx_off,"1" 是關,沒有這個鍵是開。不是學生資料:不進學生檔案、不同步、不搬家
     (js/move-rules.js 列在不搬的鍵)。讀寫不到 localStorage 時開關只記在這一頁。
   SYNTH-BEGIN 到 SYNTH-END 之間是合成的部分;試聽頁(repo 外的音效資料夾)由那邊的產生程式從這一段原樣抄過去。 */
(function (root) {
  'use strict';
  const OFF_KEY = 'tr_sfx_off';
  const GAP_MS = 60;
  const RECENT_MAX = 40;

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
  /* 把 name 這種聲音排在 t0 開始;回整段長度(秒),不認得的名字回 0 */
  function build(ctx, dest, name, t0) {
    const s = Object.prototype.hasOwnProperty.call(SOUNDS, name) ? SOUNDS[name] : null;
    if (!s) return 0;
    let end = 0;
    s.notes.forEach(function (n) {
      tone(ctx, dest, HZ[n[0]], t0 + n[1], n[2], s.gain, s.parts);
      end = Math.max(end, n[1] + n[2]);
    });
    return end;
  }
  /* SYNTH-END */

  function lengthOf(name) {
    return SOUNDS[name].notes.reduce(function (m, n) { return Math.max(m, n[1] + n[2]); }, 0);
  }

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
  const counts = { ok: 0, no: 0, done: 0 };
  const recent = [];
  function note(name) {
    counts[name] += 1;
    recent.push(name);
    if (recent.length > RECENT_MAX) recent.shift();
  }
  function log() { return { counts: { ok: counts.ok, no: counts.no, done: counts.done }, recent: recent.slice() }; }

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
  function play(name) {
    try {
      if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(SOUNDS, name)) return false;
      if (!enabled() || !activated()) return false;
      const now = Date.now();
      const after = name === 'done' && lastName !== '' && lastName !== 'done';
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
