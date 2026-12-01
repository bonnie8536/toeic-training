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
  const util = Object.freeze({ freeSpans, clearAt, sideColumns, sizeFor, leanFor, flyFrames, obstaclesOf, samplePoints, isClickable, isSurface, shown });
  const out = Object.freeze({ util, CFG, KEY, CLICK_UP, GAME, WEB_PAGES, STATIONS });
  if (typeof module === 'object' && module && module.exports) module.exports = out;
  else root.PET_ROAM2_UTIL = out;
})(typeof window !== 'undefined' ? window : globalThis);
