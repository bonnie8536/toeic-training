/* 小雞第二階段:走動的設定數字(CFG)和純計算,原樣從 js/pet-roam2.js 搬來。
   - 只放數字和不碰頁面的函式;node 測試用 module.exports 拿,瀏覽器掛在 window.PET_ROAM2_UTIL。js/pet-roam2.js 要在它後面載。 */
(function (root) {
  'use strict';
  /* 數字都在這裡(時間是毫秒,flyMax、fallMax、hopDur 是秒) */
  const CFG = Object.freeze({
    sizes: Object.freeze({ app: 96, appLand: 64, web: 96, wide: Object.freeze([[1440, 110], [1344, 94], [1328, 86], [1312, 78], [1296, 70], [0, 62]].map(Object.freeze)) }), landH: 500, resizeEnd: 300, tap: Object.freeze({ w: 0.72, h: 0.7, min: 44 }), padI: 8, padO: 4, step: 12, maxPts: 240, turnTicks: 8, gap: 16, webLift: 4,   // sizes:走動那隻的寬,App 分頁列上(手機橫放、視窗高 landH 以下用 appLand)、網站模式 1023 以下、電腦版到處走(以前都是 48;照視窗寬 innerWidth 分段 [下限, 寬]:1440 以上 110、1344 以上 94、1328 以上 86、1312 以上 78、1296 以上 70、其他 62,挑學習、刷題頁兩側還站得下的最大值,最小 62;理由和實測在 tools/test_pet_roam_size.js);resizeEnd:拖動視窗停下多久才換大小;框高照引擎的比例;tap:可以點的範圍佔寬、框高的比例(只有畫出來的小雞那麼大,最小 44)
    flyChance: 0.3, flyAfter: 4000, perchMin: 8000, perchMax: 20000, perchRetry: 3000, hopMax: 80, hopDur: 0.4,
    failChance: 0.05, failEvery: 180000, scrollIdle: 150, mutThrottle: 250, fade: 200,
    flyMax: 2.5, fallMax: 1.2, leanMax: 11, leanFull: 60,
    maxRise: 880,          // 2.5 秒內飛得到的最大高度:每次下拍最多抬升 flyPlan 的 4 倍
    pelWide: Object.freeze([[1440, 138], [1389, 118], [1369, 108], [1349, 98], [1329, 88], [0, 78]].map(Object.freeze)),   // 鵜鶘(寬 1.25 倍、一樣高)電腦版到處走的寬,照 tools/test_pet_roam_size.js 的量法重量(2026-11-24):每一級是小雞那一級的 1.25 倍(138、118、108、98、88、78),門檻照鵜鶘的寬算(學習頁捲軸 17 px 時兩側那一層走得動要 2 × 寬 + 1153);刷題頁頂欄下面那一層要框高 102 以下,1440 以下最大 118(框高 101);78 最小(跟小雞 62 一樣高),視窗 1309 以下學習、刷題頁量不到 3 塊空地
  });
  const KEY = 'pet_roam_x';
  const CLICK_TAGS = new Set(['a', 'button', 'input', 'select', 'textarea', 'label', 'summary', 'details', 'video', 'audio', 'iframe', 'canvas']);
  const ROLES = new Set(['button', 'link', 'tab', 'checkbox', 'radio', 'switch']);
  const MEDIA = new Set(['img', 'svg', 'picture', 'video', 'audio', 'iframe', 'canvas', 'progress', 'meter']);
  const CLICK_UP = 'a[href],button,[role=button],[role=link]';
  const GAME = '.game-field,.mem-grid,.toast-grid';
  const WEB_PAGES = ['index.html', 'learn.html', 'warmup.html', 'drill.html', 'review.html', 'me.html'];
  /* 站點設定表:找不到錨點就當這頁沒有站點 */
  const STATIONS = {
    'index.html': [{ sel: '#daily-home', edge: 'top' }],
    'learn.html': [{ sel: 'main h1', edge: 'right' }], 'warmup.html': [{ sel: 'main h1', edge: 'right' }],
    'drill.html': [{ sel: 'main h1', edge: 'right' }],
    'review.html': [{ sel: 'main h1', edge: 'right' }, { sel: '.part-card', edge: 'top' }],
    'me.html': [{ sel: 'main h1', edge: 'right' }],
  };

  /* ---------- 純計算(node 測試用 module.exports 拿) ---------- */
  function alpha(c) { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return 0; const p = m[1].split(',').map(Number); return p.length > 3 ? p[3] : 1; }
  function shown(s) { return !!s && s.display !== 'none' && s.visibility !== 'hidden' && !(Number(s.opacity) <= 0.05); }
  /* 可以點的東西,另外看計算後的 cursor: pointer(本站的點擊大多用 addEventListener 綁) */
  function isClickable(e, s) {
    if (CLICK_TAGS.has(e.tagName.toLowerCase())) return true;
    if (e.getAttribute('draggable') === 'true' || ROLES.has(e.getAttribute('role'))) return true;
    const ce = e.getAttribute('contenteditable'), ti = e.getAttribute('tabindex');
    if ((ce !== null && ce !== 'false') || (ti !== null && ti.trim() !== '-1')) return true;
    return !!(e.classList && e.classList.contains('game-field')) || (!!s && s.cursor === 'pointer');
  }
  /* 卡片:有自己的底色(跟外層不同)、框線、陰影或背景圖 */
  function isSurface(s, ps) {
    const bg = alpha(s.backgroundColor) > 0.05 && (!ps || s.backgroundColor !== ps.backgroundColor);
    const bd = ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(s['border' + k + 'Width']) > 0 && s['border' + k + 'Style'] !== 'none' && alpha(s['border' + k + 'Color']) > 0.05);
    return bg || bd || (!!s.boxShadow && s.boxShadow !== 'none') || (!!s.backgroundImage && s.backgroundImage !== 'none');
  }
  /* 取樣點的元素 → 障礙外框 { l, t, r, b, p 間隔, k 種類 i 可以點 / m 圖片 / t 文字 / c 卡片 }。o:{ text, media, cards, anchor 站的那個元素(只算它的文字,包著它的卡片不算) };env 由呼叫的人給(瀏覽器或測試的假 DOM) */
  function obstaclesOf(elems, o, env) {
    const out = [];
    const push = (r, p, k) => { if (r && r.width > 0.5 && r.height > 0.5) out.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, p, k }); };
    const texts = (e) => env.textRects(e).concat(env.deco ? env.deco(e) : []).forEach((r) => push(r, CFG.padO, 't'));   // deco:標題的 ::before、::after(螢光筆)
    for (const e of elems) {
      if (env.skip(e)) continue;
      const s = env.style(e);
      if (!shown(s)) continue;
      if (o.anchor && e === o.anchor) { if (o.text) texts(e); continue; }
      if (isClickable(e, s)) { push(env.rect(e), CFG.padI, 'i'); continue; }
      if (MEDIA.has(e.tagName.toLowerCase())) { if (o.media) push(env.rect(e), CFG.padO, 'm'); continue; }
      if (o.text) texts(e);
      if (o.cards && !(o.anchor && e.contains(o.anchor)) && isSurface(s, e.parentElement ? env.style(e.parentElement) : null)) push(env.rect(e), CFG.padO, 'c');
    }
    return out;
  }
  /* 小雞框 [v, v+size]×[top, bot] 不碰到任何障礙(含間隔)的 v 範圍。框的上緣本來就留了頭頂的空,所以框上方的文字、圖片、卡片不再另加間隔;可以點的東西四邊都加 */
  const hits = (o, top, bot) => o.t - o.p < bot && o.b + (o.k === 'i' ? o.p : 0) > top;
  function freeSpans(obs, lo, hi, top, bot, size) {
    const S = size || CFG.sizes.web, bl = [];
    for (const o of obs) if (hits(o, top, bot)) bl.push([o.l - o.p - S, o.r + o.p]);
    bl.sort((a, b) => a[0] - b[0]);
    const out = [];
    let cur = lo;
    for (const [a, b] of bl) {
      if (b <= cur) continue;
      if (a > cur) out.push([cur, Math.min(a, hi)]);
      cur = Math.max(cur, b);
      if (cur > hi) break;
    }
    if (cur <= hi) out.push([cur, hi]);
    return out.map(([a, b]) => [Math.ceil(a), Math.floor(b)]).filter(([a, b]) => b >= a);
  }
  function clearAt(obs, v, top, bot, size) {
    const S = size || CFG.sizes.web;
    return !obs.some((o) => hits(o, top, bot) && o.l - o.p - S < v && o.r + o.p > v);
  }
  /* 主要內容外左右的空白放得下小雞加兩邊各 16 px(48 px 時是 80,96 是 128,110 是 142):那一欄也是站點 */
  const sizeFor = (app, wide, land, iw, k) => (k > 1 && wide && !app ? CFG.pelWide.find(([w]) => !(iw < w))[1]
    : Math.round((app ? CFG.sizes[land ? 'appLand' : 'app'] : !wide ? CFG.sizes.web : CFG.sizes.wide.find(([w]) => !(iw < w))[1]) * (k > 1 ? k : 1)));   // land:App 手機橫放(102 高的框會吃掉兩條分頁列中間三分之一);iw:視窗寬,沒給時當最寬那段;k:寬度倍數(鵜鶘 1.25,一樣高),App 與網站 1023 以下照乘,電腦版到處走用 CFG.pelWide
  function sideColumns(mainL, mainR, vw, size) {
    const out = [], S = size || CFG.sizes.web, g = CFG.gap, min = S + 2 * g;
    if (mainL >= min) out.push({ side: 'left', lo: g, hi: Math.floor(mainL - g - S) });
    if (vw - mainR >= min) out.push({ side: 'right', lo: Math.ceil(mainR + g), hi: vw - g - S });
    return out;
  }
  /* 往旁邊飛時往前進的方向斜:最多 11 度,中段最斜、頭尾回正,橫移不到 60 px 照比例 */
  function leanFor(dx, p) {
    const q = Math.min(1, Math.max(0, p));
    return Math.sign(dx) * CFG.leanMax * Math.min(1, Math.abs(dx) / CFG.leanFull) * Math.sin(Math.PI * q);
  }
  /* 往上飛 dist px:照 flyPlan 的拍子(每秒 12 拍),下拍的抬升等比放大到剛好飛到;飛不到(超過 2.5 秒的高度)回 null。minDur:至少飛幾秒(電腦版到處走橫移遠時,每秒約 400 px)。cum[i] 是第 i 拍開始時的位移(負 = 往上),frames[i] 是 [格, 抖動組]。
     plan 一定要傳(走動那隻自己的 flyPlan:小雞、鵜鶘各一份);沒給回 null,不再自己去拿 ChickArt 的 */
  function flyFrames(dist, plan, minDur) {
    if (!(dist > 0) || dist > CFG.maxRise || !Array.isArray(plan) || !plan.length) return null;
    const n = Math.max(8, Math.round(Math.min(CFG.flyMax, Math.max(1, dist / 160, minDur || 0)) * 12));
    const at = (i) => plan[i % plan.length];
    let ups = 0, downs = 0;
    for (let i = 0; i < n; i++) { const v = at(i)[2]; if (v < 0) ups -= v; else downs += v; }
    const k = (dist + downs) / ups, cum = [0], frames = [];
    for (let i = 0; i < n; i++) {
      const p = at(i);
      cum.push(cum[i] + (p[2] < 0 ? p[2] * k : p[2]));
      frames.push([p[0], (p[1] + Math.floor(i / plan.length)) % 2]);
    }
    return { n, dur: n / 12, k, cum, frames };
  }
  /* 在 [x0,x1]×[y0,y1] 取樣(視窗座標,夾在視窗裡):格點加四角和中心;點太多就放大間距 */
  function samplePoints(x0, x1, y0, y1, step, W, H) {
    const cx = (v) => Math.min(W - 0.5, Math.max(0.5, v)), cy = (v) => Math.min(H - 0.5, Math.max(0.5, v));
    const a = cx(x0 + 0.5), b = cx(x1 - 0.5), c = cy(y0 + 0.5), d = cy(y1 - 0.5);
    let st = step;
    while (((b - a) / st + 2) * ((d - c) / st + 2) > CFG.maxPts) st *= 1.5;
    const xs = [], ys = [], out = [];
    for (let v = a; v < b; v += st) xs.push(v);
    xs.push(b);
    for (let v = c; v < d; v += st) ys.push(v);
    ys.push(d);
    for (const y of ys) for (const x of xs) out.push([x, y]);
    out.push([(a + b) / 2, (c + d) / 2]);
    return out;
  }
  /* ---------- 抓起來丟(2026-12-03 站長:小吉祥物可以被抓起來亂丟,反正牠們會自己飛落地) ----------
     TOSS 是數字(速度 px/秒、時間除了 holdMs、velWin 是毫秒其他是秒)。tossVelocity、tossPlan 是純計算;tossAttach 接指標事件,只碰傳進來的按鈕。
     - 滑鼠:按住拖超過 dragMouse px 就抓起來;沒拖就是原本的點一下(打開餵食)。
     - 手指、觸控筆:按住不動 holdMs 毫秒才抓起來;先動了就當作在捲頁面,不抓。抓著的時候擋掉頁面捲動。
     - 放手:照最後 velWin 毫秒的移動算速度。丟出去先照拋物線飛(邊飛邊轉,碰到左右邊和頂欄彈回來);開始往下掉之後自己撲翅膀、
       左右停下來、慢慢落到地面。還沒來得及撲就摔到地面、而且夠快(hard),是摔一跤。 */
  const TOSS = Object.freeze({ dragMouse: 6, holdMs: 350, holdSlop: 10, velWin: 90, minV: 140, maxV: 2600, g: 2400, drag: 0.8, wall: 0.55, ceil: 0.4,
    recoverVy: 380, recoverMin: 0.2, flapVy: 460, flapK: 6, flapDrag: 4, hard: 900, spin: 0.4, spinMax: 620, spinTau: 0.6, leanMax: 11, dt: 1 / 120, maxDur: 6 });
  /* 放手那一刻的速度:最後 velWin 毫秒裡最早和最晚兩個點;點不夠、隔太短回 0(停住才放手 = 沒有丟)。超過 maxV 等比縮回來。samples:[{ t 毫秒, x, y }] */
  function tossVelocity(samples, now) {
    const s = (samples || []).filter((p) => now - p.t <= TOSS.velWin);
    if (s.length < 2) return { vx: 0, vy: 0 };
    const a = s[0], b = s[s.length - 1], dt = (b.t - a.t) / 1000;
    if (!(dt >= 0.012)) return { vx: 0, vy: 0 };
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    const v = Math.hypot(vx, vy);
    if (v > TOSS.maxV) { vx *= TOSS.maxV / v; vy *= TOSS.maxV / v; }
    return { vx, vy };
  }
  /* 丟出去之後整條路線(視窗座標;x 是框的左緣、y 是腳底)。o:{ x, y, vx, vy, lo, hi(左緣可以在的範圍), top(腳底最高到哪), ground(地面) }
     回 { dur, tRec(第幾秒開始撲翅膀;沒來得及撲就等於 dur), hit(沒撲就碰到地面), impact(那時往下的速度), at(t) → { x, y, rot(度), flap } }。
     rot:邊飛邊轉,開始撲翅膀(或落地)那一刻剛好轉回正;撲翅膀時只往前進的方向斜一點 */
  function tossPlan(o) {
    const T = TOSS, dt = T.dt, lo = o.lo, hi = Math.max(o.lo, o.hi), gnd = o.ground, top = Math.min(o.top, gnd);
    let x = Math.max(lo, Math.min(hi, o.x)), y = Math.max(top, Math.min(gnd, o.y)), vx = o.vx || 0, vy = o.vy || 0, t = 0, rec = -1, rot = 0, hit = false, impact = 0;
    let w = Math.max(-T.spinMax, Math.min(T.spinMax, vx * T.spin));
    const xs = [x], ys = [y], rs = [0], vs = [vx];
    while (t < T.maxDur) {
      t += dt;
      if (rec < 0) {                                   // 拋物線
        vy += T.g * dt; vx *= Math.exp(-T.drag * dt);
        rot += w * dt; w *= Math.exp(-dt / T.spinTau);
        if (t >= T.recoverMin && vy >= T.recoverVy) rec = t;
      } else {                                         // 撲翅膀:左右很快停下來,往下的速度靠到 flapVy
        vx *= Math.exp(-T.flapDrag * dt); vy += (T.flapVy - vy) * Math.min(1, T.flapK * dt);
      }
      x += vx * dt; y += vy * dt;
      if (x < lo) { x = lo; vx = -vx * T.wall; w = -w * T.wall; } else if (x > hi) { x = hi; vx = -vx * T.wall; w = -w * T.wall; }
      if (y < top) { y = top; vy = -vy * T.ceil; }
      const down = y >= gnd;
      if (down) { y = gnd; if (rec < 0) { hit = true; impact = vy; } }
      xs.push(x); ys.push(y); rs.push(rot); vs.push(vx);
      if (down) break;
    }
    const n = xs.length - 1, dur = n * dt, tRec = rec < 0 ? dur : rec, iRec = Math.min(n, Math.round(tRec / dt)), R = rs[iRec], goal = 360 * Math.round(R / 360);
    const lerp = (a, f) => { const i = Math.min(n, Math.floor(f)), j = Math.min(n, i + 1); return a[i] + (a[j] - a[i]) * (f - i); };
    return Object.freeze({ dur, tRec, hit, impact, at(tt) {
      const f = Math.max(0, Math.min(n, tt / dt)), flap = !hit && f >= iRec, p = iRec > 0 ? Math.min(1, f / iRec) : 1;
      const rot2 = flap ? Math.max(-T.leanMax, Math.min(T.leanMax, lerp(vs, f) * 0.03)) * Math.min(1, (f - iRec) * dt / 0.15)   // 撲翅膀:0.15 秒內慢慢斜過去,不跳
        : lerp(rs, Math.min(f, iRec)) + (goal - R) * p * p - (f >= iRec ? goal : 0);
      return { x: lerp(xs, f), y: lerp(ys, f), rot: rot2, flap };
    } });
  }
  /* 接指標事件。h:{ can() 現在抓得到嗎, start(x, y), move(x, y, vx), end(v 或 null = 被取消) },座標是視窗座標。回 { active(), cancel() } */
  function tossAttach(btn, h, win) {
    let st = null;
    const now = () => win.performance.now();
    const note = (e) => { st.lx = e.clientX; st.ly = e.clientY; st.samples.push({ t: now(), x: e.clientX, y: e.clientY }); if (st.samples.length > 12) st.samples.shift(); };
    const begin = () => {
      if (!st || st.on) return;
      if (!h.can()) { st = null; return; }
      st.on = true;
      try { btn.setPointerCapture(st.id); } catch (e) { /* 沒有也能拖,只是指標離開按鈕就收不到 */ }
      h.start(st.lx, st.ly);
    };
    const finish = (e, cancel) => {
      if (!st || (e && e.pointerId !== st.id)) return;
      win.clearTimeout(st.timer);
      const s = st; st = null;
      if (!s.on) return;
      try { btn.releasePointerCapture(s.id); } catch (err) { /* 已經放掉了 */ }
      if (e && !cancel) s.samples.push({ t: now(), x: e.clientX, y: e.clientY });
      h.end(cancel ? null : tossVelocity(s.samples, now()));
    };
    btn.addEventListener('pointerdown', (e) => {
      if (st || e.button > 0 || e.isPrimary === false || !h.can()) return;
      st = { id: e.pointerId, mouse: e.pointerType === 'mouse', x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, on: false, timer: 0, samples: [] };
      note(e);
      if (st.mouse) { try { btn.setPointerCapture(st.id); } catch (err) { /* 見 begin */ } } else st.timer = win.setTimeout(begin, TOSS.holdMs);
    });
    btn.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      note(e);
      if (!st.on) {
        const d = Math.hypot(e.clientX - st.x0, e.clientY - st.y0);
        if (st.mouse) { if (d > TOSS.dragMouse) begin(); } else if (d > TOSS.holdSlop) { win.clearTimeout(st.timer); st = null; }   // 手指先動了:是在捲頁面
        if (!st || !st.on) return;
      }
      h.move(e.clientX, e.clientY, tossVelocity(st.samples, now()).vx);
    });
    btn.addEventListener('pointerup', (e) => finish(e, false));
    btn.addEventListener('pointercancel', (e) => finish(e, true));
    btn.addEventListener('lostpointercapture', (e) => { if (st && st.on) finish(e, true); });
    btn.addEventListener('touchmove', (e) => { if (st && st.on && e.cancelable) e.preventDefault(); }, { passive: false });   // 抓著的時候頁面不跟著捲
    btn.addEventListener('contextmenu', (e) => { if (st) e.preventDefault(); });   // 長按不跳選單
    return Object.freeze({ active: () => !!(st && st.on), cancel: () => finish(null, true) });
  }
  const toss = Object.freeze({ CFG: TOSS, velocity: tossVelocity, plan: tossPlan, attach: tossAttach });
  const util = Object.freeze({ freeSpans, clearAt, sideColumns, sizeFor, leanFor, flyFrames, obstaclesOf, samplePoints, isClickable, isSurface, shown });
  const out = Object.freeze({ util, CFG, KEY, CLICK_UP, GAME, WEB_PAGES, STATIONS, toss });
  if (typeof module === 'object' && module && module.exports) module.exports = out;
  else root.PET_ROAM2_UTIL = out;
})(typeof window !== 'undefined' ? window : globalThis);
