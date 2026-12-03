/* 小雞第二階段:整頁跑。
   - 只由 js/app-shell.js 依 PET_ROAM_V2 載入,跟 js/pet-roam.js 二選一。不讀寫學生資料;唯一的儲存是 sessionStorage pet_roam_x。
   - App 模式(html.app-shell 有分頁列):腳一直踩在分頁列上緣,地面上不閃、不縮。網站模式(五個主分頁):地面是視窗下緣往上 4 px,兩側各留 16 px。
   - 主分頁偶爾飛上站點(停 4 秒以上、今天吃過飼料、不在睡覺、不餓:30%,每次進頁最多一次),停 8 到 20 秒再撲著翅膀落回地面。
     站點只選不能點、旁邊有空位的地方(可以點的東西間隔 8 px,文字、圖片、卡片 4 px);寬螢幕的網站模式,主要內容兩側的空白也是站點。
     飛行照 ChickArt.flyPlan 播,格號和位移在同一個 requestAnimationFrame 迴圈算,飛行中點擊穿過小雞。
   - 練習頁(App 模式非主分頁)坐在分頁列上畫靜止格;遊戲回合中、鍵盤打開、任何面板打開時整層隱藏;分頁在背景時停止。
   - 有小雞的卡片(.pet-card)在畫面上時,走動那隻原地淡出,畫面上只有一隻;電腦版到處走時改成卡片裡的小雞藏起來(html.pet-roam2-wide,css 畫空的窩),走動那隻不淡出。
   - 減少動態、或學生關掉「小雞在頁面上走動」(view().roam === false):停在地面畫靜止格,不抖,一樣可以點。大小每種模式一個數字(CFG.sizes)。
   - 電腦版到處走:網站模式、寬 1024 以上、有 js/pet-roam-zones.js 時不飛站點,在空地之間一直換地方;走、跳、飛時點擊穿過(is-move),
     停著才點得到;空地只在捲動停下、視窗大小改變、內容變動時量(最多每秒一次)。App 模式和 1023 以下照上面不變。
   - 吉祥物(js/pet-mascot.js,PET_PELICAN 開時):走動那隻照學生的選擇畫鵜鶘或小雞(PET_MASCOT.look,鵜鶘缺姿勢時是小雞)。能不能走看 canRoam、能不能飛看 canFly
     (不會飛:不飛站點、不試飛,電腦版也照 1023 以下在地面走);鵜鶘寬 1.25 倍、一樣高(電腦版到處走另一張表 CFG.pelWide);原圖朝左,往右走才翻;
     換主角時停掉動作、落回地面、換圖重開引擎。淡出與藏卡片的規則兩隻一樣:品牌鵜鶘(UI.mascot 畫的首頁大圖、結算卡、空狀態)在畫面上時走動的鵜鶘照樣走
     (2026-12-02 站長:鵜鶘是要代替走動的小雞,一直在頁面上自己生活,不是當圖片;原本「大圖在畫面上就淡出」那條拿掉)。
     沒載 pet-mascot.js 或開關關著:一律小雞,行為跟以前逐位元組一樣(tools/test_pet_roam_pelican.js 對 tools/fixtures/pet_roam2_step3.js 比)。 */
(function (root) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports, UT = root.PET_ROAM2_UTIL || (NODE ? require('./pet-roam2-util.js') : null);   // 數字和純計算在 js/pet-roam2-util.js
  if (!UT) { if (!NODE) again(root.document); return; }
  /* 快取混版(舊的 app-shell.js 沒載 pet-roam2-util.js):同資料夾的 util 和這支檔各補載一次(async=false 照順序跑,第二次帶 data-again 不再補);
     util 載不到就不動作,跟以前一樣 */
  function again(doc) {
    const me = doc && doc.currentScript;
    if (!me || !me.src || (me.hasAttribute && me.hasAttribute('data-again'))) return;
    try {
      [me.src.replace(/[^/]*$/, '') + 'pet-roam2-util.js', me.src].forEach((src, i) => { const s = doc.createElement('script'); s.src = src; s.async = false; if (i) s.setAttribute('data-again', ''); (doc.head || doc.body).appendChild(s); });
    } catch (e) { /* 不動作 */ }
  }
  const { util, CFG, KEY, CLICK_UP, GAME, WEB_PAGES, STATIONS } = UT, { shown, isClickable, isSurface, obstaclesOf, freeSpans, clearAt, sizeFor, sideColumns, leanFor, flyFrames, samplePoints } = util;
  if (NODE) { module.exports = { util, CFG }; return; }

  const doc = root.document;
  if (!doc || root.PET_ROAM2) return;
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  const spanAt = (list, v) => list.find(([a, b]) => v >= a - 1 && v <= b + 1) || null;
  function nearest(list, v) {
    let best = null, d = Infinity;
    for (const [a, b] of list) { const c = Math.max(a, Math.min(b, v)); if (Math.abs(c - v) < d) { d = Math.abs(c - v); best = c; } }
    return best;
  }
  function pageName() {
    let p = String((root.location && root.location.pathname) || '').split('/').pop() || 'index.html';
    if (p.indexOf('.') < 0) p += '.html';
    return p;
  }

  /* 走動那隻畫哪一隻:有 pet-mascot.js 而且 PET_PELICAN 開著時照學生的選擇(look:鵜鶘缺姿勢時是小雞);不然一律小雞 */
  function artFor(PM, view) { try { return PM && PM.on ? PM.look(view()).art : root.ChickArt; } catch (e) { return root.ChickArt; } }
  /* 能不能走、能不能飛:看姿勢與欄位(PET_MASCOT.canRoam、canFly);沒載 pet-mascot.js 時照舊看引擎第五版以上(會飛) */
  const roams = (PM, A) => !!A && (PM && typeof PM.canRoam === 'function' ? PM.canRoam(A) : A.version >= 5) && typeof A.animate === 'function';
  const flies = (PM, A) => !(PM && typeof PM.canFly === 'function') || PM.canFly(A);

  function boot() {
    const U = root.PET_UI, PM = root.PET_MASCOT;
    if (root.PET_ROAM2 || !U || typeof U.onChange !== 'function') return;
    const A = artFor(PM, () => U.view());
    if (!roams(PM, A)) return;
    if (doc.querySelector('.pet-roam') || doc.querySelector('div.pet-roam2')) return;   // <html> 也有 pet-roam2,一律寫 div.pet-roam2
    const html = doc.documentElement, tabbar = doc.querySelector('.app-tabbar'), page = pageName();
    const shell = html.classList.contains('app-shell'), APP = shell && !!tabbar;
    if (!APP && (shell || WEB_PAGES.indexOf(page) < 0)) return;
    start(U, A, html, tabbar, APP, page, APP ? html.classList.contains('is-tab-root') : true, PM);
  }

  function start(U, A, html, tabbar, APP, PAGE, MAIN, PM) {
    let M = A.metrics, FLY = false, PEL = false, K = 1, FL = false;   // 換主角時跟著換(look()):會不會飛、是不是鵜鶘、寬度倍數、原圖朝左
    function look() { FLY = flies(PM, A); FL = A.facing === 'left'; try { PEL = !!PM && PM.on === true && PM.isPelican(A); K = PEL ? PM.scale(A) : 1; } catch (e) { PEL = false; K = 1; } }
    look();
    let S = 0, BOXH = 0, TW = 0, TH = 0, anim = null;   // 小雞的寬、框高、可以點的寬高、引擎:照模式(sized())
    const layer = doc.createElement('div');
    layer.className = 'pet-roam2 is-ground is-init';   // 第一次排好位置之前看不到(css),免得在左緣或卡片旁邊閃一下
    const btn = doc.createElement('button'), cv = doc.createElement('canvas');   // 按鈕只有畫出來的小雞那麼大(腳底對齊框底),畫布照舊整個框、超出按鈕
    btn.className = 'pet-roam2-btn'; btn.setAttribute('type', 'button'); btn.setAttribute('aria-haspopup', 'dialog');
    cv.className = 'pet-roam2-cv'; cv.setAttribute('aria-hidden', 'true');
    const mark = () => { if (PEL || cv.classList.contains('pet-pelican')) cv.classList.toggle('pet-pelican', PEL); };   // 鵜鶘的畫布(不用 is-pelican,那是 js/ui.js 品牌鵜鶘的 class);小雞不碰 class
    mark();
    btn.append(cv); layer.append(btn);
    const mainEl = doc.querySelector('main');
    if (APP) tabbar.before(layer);
    else if (mainEl) mainEl.after(layer);
    else doc.body.append(layer);
    html.classList.add('pet-roam2', 'has-pet');
    root.PET_ROAM = true;

    const reduced = !!U.reduced;
    let roamOff = false, wide = false, wz = null, curPose = 'idle';
    const still = () => reduced || roamOff || !MAIN;
    let mode = 'ground', x = 0, gy = 0, feetDoc = 0, origin = 0, dir = Math.random() < 0.5 ? 1 : -1, lean = 0;
    let lane = [0, 0], groundOff = CFG.webLift, perch = null, faded = false, off = false, sheetOpen = false, scrolling = false, gSpans = null, covered = false;
    let act = null, turning = 0, held = false, flown = false, script = null, raf = 0, perchTimer = 0, lastFrame = '', lastMood = null, mine = false, failAt = 0, grab = null, skipClick = 0; const enteredAt = performance.now();   // grab:被抓著(見「抓起來丟」)
    /* 照模式定大小(CFG.sizes):換了就重開引擎(畫布照裝置像素比重配,最多 2 倍),css 的 --pet2-w、--pet2-h 跟著改;靜止的小雞新的引擎馬上停在靜止格;寬不寬先算好再開第一次 */
    function sized() {
      const so = root.screen && root.screen.orientation, s = sizeFor(APP, wide, APP && innerHeight <= CFG.landH && html.clientWidth > innerHeight && !/^portrait/.test((so && so.type) || ''), root.innerWidth, K), st = html.style;   // 橫放看方向不只看高:直放的視窗變矮(鍵盤、分割畫面)不換;K:鵜鶘寬 1.25 倍
      if (s === S || (S && html.classList.contains('app-kb'))) return false;   // 鍵盤開著不換,收起來再換
      S = s; BOXH = Math.round(S * M.ground / M.width); TW = Math.max(CFG.tap.min, Math.round(S * CFG.tap.w)); TH = Math.max(CFG.tap.min, Math.round(BOXH * CFG.tap.h)); lastFrame = ''; const old = anim; anim = null; if (old) old.stop();
      const ao = { size: S, fps: 8, maxDpr: 2, pose: curPose, onTick: (t) => { if (anim) onTick(t); } }; if (PEL) { ao.pad = 3; ao.bridge = true; }   // 鵜鶘畫布上、左、右多留 3 px(75~98 px 時呆毛、尾巴碰到最外一排像素;style 用負邊距抵掉,位置不變);bridge:走路跟餓扁(正面)互換時補過場(js/pelican-art.js);小雞都不傳
      anim = A.animate(cv, ao); if (off || faded) anim.stop(); else if (still()) showStill();   // 新引擎的第一拍在 animate() 裡同步跑、anim 還沒換好:這一拍不走 onTick,不然換姿勢會叫醒剛停掉的舊引擎、之後沒人停得掉
      if (st && typeof st.setProperty === 'function') { st.setProperty('--pet2-w', S + 'px'); st.setProperty('--pet2-h', BOXH + 'px'); st.setProperty('--pet2-tw', TW + 'px'); st.setProperty('--pet2-th', TH + 'px'); } return true;
    }
    const Z = !APP && MAIN && root.PET_ROAM_ZONES && root.PET_ROAM_ZONES.version === 1 ? root.PET_ROAM_ZONES : null, ZST = Object.freeze({ sel: 'zone', edge: 'zone' });
    const wideNow = () => !!Z && FLY && html.clientWidth >= Z.CFG.minW;   // 不會飛的那隻(canFly 假)電腦版不到處走,照 1023 以下在地面走
    wide = wideNow(); sized();

    /* ---------- 儲存:只有上一頁的 x(和上次試飛失敗的時間,最多每 3 分鐘一次) ---------- */
    function readKey() {
      try { const v = String(sessionStorage.getItem(KEY) || '').split(','); return { x: v[0] === '' ? NaN : Number(v[0]), fail: Number(v[1]) || 0 }; } catch (e) { return { x: NaN, fail: 0 }; }
    }
    function writeKey() {
      try { sessionStorage.setItem(KEY, Math.round(x) + (failAt ? ',' + failAt : '')); } catch (e) { /* 私密視窗、存不了:下一頁從隨機的位置開始 */ }
    }

    /* ---------- 版面(只在換動作、捲動停下、內容變動、轉向時量;每格只改 transform) ---------- */
    function measure() {
      const cs = getComputedStyle(layer), W = html.clientWidth;
      lane = [Math.ceil(parseFloat(cs.paddingLeft) || 0), Math.floor(W - (parseFloat(cs.paddingRight) || 0) - S)];
      if (lane[1] < lane[0]) lane[1] = lane[0];
      if (!APP) liftCheck(); if (!APP && mode === 'ground' && !off) { const b = layer.getBoundingClientRect().bottom; if (b > 0) groundOff = innerHeight - b; }
    }
    const clampLane = (v) => Math.max(lane[0], Math.min(lane[1], v)); let lift = 0; function liftCheck() { const b = doc.body && doc.body.getBoundingClientRect ? doc.body.getBoundingClientRect().bottom : NaN, v = Number.isFinite(b) && b > 0 ? Math.max(0, Math.floor(innerHeight - b)) : 0; if (v !== lift && layer.style && typeof layer.style.setProperty === 'function') { lift = v; layer.style.setProperty('--pet2-lift', v + 'px'); } }   // 網站模式、頁面比視窗矮:地面抬到頁尾下面替小雞留的那一條(body 的下緣,css 的 --pet2-lift),不站在頁尾以下的空白裡;頁面夠長時是 0
    const groundLine = () => (APP ? tabbar.getBoundingClientRect().top : innerHeight - groundOff);
    function topLimit() { const t = doc.querySelector('.topbar'); return t ? Math.max(0, t.getBoundingClientRect().bottom) : 0; }
    let range = null;
    const env = {
      skip: (e) => e === html || e === doc.body || layer.contains(e) || (!!tabbar && tabbar.contains(e)) ||
        !!e.closest('.pet-mask,.modal-mask,.topbar') || (e instanceof SVGElement && e.tagName.toLowerCase() !== 'svg'),
      style: (e) => getComputedStyle(e),
      rect: (e) => e.getBoundingClientRect(),
      textRects(e) {
        const out = [];
        range = range || doc.createRange();
        for (const n of e.childNodes) {
          if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
          range.selectNodeContents(n);
          for (const r of range.getClientRects()) out.push(r);
        }
        return out;
      },
      deco: Z ? (e) => Z.decoRects(e, getComputedStyle) : null,   // 網站模式:標題的螢光筆也是障礙;App 模式不變
    };
    function collect(x0, x1, y0, y1, o) {
      const seen = new Set(), els = [];
      for (const [px, py] of samplePoints(x0, x1, y0, y1, CFG.step, html.clientWidth, innerHeight)) {
        for (const e of doc.elementsFromPoint(px, py)) if (!seen.has(e)) { seen.add(e); els.push(e); }
      }
      return obstaclesOf(els, o, env);
    }
    function mainBox() {
      if (!mainEl) return null;
      const r = mainEl.getBoundingClientRect(), s = getComputedStyle(mainEl);
      return { l: r.left + (parseFloat(s.paddingLeft) || 0), r: r.right - (parseFloat(s.paddingRight) || 0) };
    }

    /* ---------- 站點 ---------- */
    /* 站點現在的位置:腳的高度、小雞左緣可以在的範圍、框下面要看多少 */
    function geom(st, a) {
      const W = html.clientWidth, r = a.getBoundingClientRect();
      if (st.edge === 'side') {
        const m = mainBox(), col = m && sideColumns(m.l, m.r, W, S).find((c) => c.side === st.side);
        return col ? { feet: r.top, lo: col.lo, hi: col.hi, below: CFG.padO } : null;
      }
      if (st.edge === 'top') return { feet: r.top, lo: Math.max(0, r.left + 8), hi: Math.min(W - S, r.right - S - 8), below: CFG.padO };
      const right = (a.parentElement || a).getBoundingClientRect().right;
      return { feet: r.bottom, lo: Math.max(0, r.left), hi: Math.min(W - S, right - S), below: CFG.padI };
    }
    function spansOf(st, a, g) {
      const obs = collect(g.lo - CFG.padI, g.hi + S + CFG.padI, g.feet - BOXH - CFG.padI, g.feet + g.below,
        { text: true, media: true, cards: true, anchor: st.edge === 'side' ? null : a });
      return freeSpans(obs, g.lo, g.hi, g.feet - BOXH, g.feet, S);
    }
    const inView = (feet) => feet - BOXH >= topLimit() + 4 && feet <= groundLine() - BOXH - 8;
    function addCand(out, st, a) {
      const g = geom(st, a);
      if (!g || g.hi < g.lo || !inView(g.feet) || !flyFrames(groundLine() - g.feet, A.flyPlan)) return;
      const sp = spansOf(st, a, g);
      if (sp.length) out.push({ st, a, g, sp });
    }
    /* 網站模式兩側空白的高度:對齊主要內容裡一張看得到、不能點的卡片上緣(沿著內容邊緣往下取樣) */
    function sideCards(sx) {
      const out = [], top = topLimit() + BOXH + 4, bot = groundLine() - BOXH - 8;
      for (let y = top + 2; y < bot && out.length < 4; y += 24) {
        for (const e of doc.elementsFromPoint(sx, y)) {
          if (e === mainEl || !mainEl.contains(e) || out.includes(e)) continue;
          const s = getComputedStyle(e);
          if (!shown(s) || isClickable(e, s) || e.closest(CLICK_UP) || !isSurface(s, e.parentElement ? getComputedStyle(e.parentElement) : null)) continue;
          const t = e.getBoundingClientRect().top;
          if (t >= top && t <= bot) { out.push(e); break; }
        }
      }
      return out;
    }
    function stations() {
      const out = [];
      for (const st of STATIONS[PAGE] || []) {
        const a = Array.from(doc.querySelectorAll(st.sel)).find((e) => shown(getComputedStyle(e)) && e.getBoundingClientRect().width > 0);
        if (!a || isClickable(a, getComputedStyle(a)) || a.closest(CLICK_UP)) continue;
        addCand(out, st, a);
      }
      const m = !APP && mainEl ? mainBox() : null;
      if (m) {
        for (const col of sideColumns(m.l, m.r, html.clientWidth, S)) {
          const cards = sideCards(col.side === 'left' ? m.l + 12 : m.r - 12);
          if (cards.length) addCand(out, { sel: 'side-' + col.side, edge: 'side', side: col.side }, cards[Math.floor(Math.random() * cards.length)]);
        }
      }
      return out;
    }

    /* ---------- 擺位置 ---------- */
    function place() {
      const y = (mode === 'air' ? feetDoc - BOXH - origin : 0) + gy;
      btn.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      cv.classList.toggle('is-left', dir < 0);   // 往左走(不是翻不翻)
      cv.style.transform = (lean ? 'rotate(' + lean.toFixed(1) + 'deg)' : '') + ((FL ? dir > 0 : dir < 0) ? ' scaleX(-1)' : '');   // 原圖朝右(小雞)往左走時翻;朝左(鵜鶘)往右走時翻
    }
    function toAir() {
      if (mode === 'air') return;
      mode = 'air';
      layer.classList.remove('is-ground');
      layer.classList.add('is-air');
      origin = layer.getBoundingClientRect().top + scrollY;
      gy = 0;
    }
    function toGround() {
      mode = 'ground';
      perch = null;
      clearTimeout(perchTimer);
      btn.classList.remove('is-perch');
      layer.classList.remove('is-air');
      layer.classList.add('is-ground');
      gy = 0;
      x = clampLane(x);
      if (wz) Z.grounded(wz, performance.now());
    }
    function frame(pose, k, v) {
      const key = pose + k + v;
      if (key === lastFrame) return;
      lastFrame = key;
      anim.show(k, v, pose);
    }
    function setPose(p) { lastFrame = ''; curPose = p; anim.setPose(p); syncMove(); }
    function showStill() { const m = U.mood(); lastFrame = ''; curPose = m; anim.show(A.calm[m] || 0, 0, m); syncMove(); }
    function syncMove() { if (Z) layer.classList.toggle('is-move', wide && !held && (!!script || ((curPose === 'walk' || curPose === 'run') && !still()))); }   // 電腦版:走、跳、飛時點擊穿過,停著才點得到
    /* 鍵盤焦點(看得到焦點框)在小雞上:不淡出、不飛、站點上不飛走。點小雞(觸控、滑鼠)、關掉面板後 pet-ui 把焦點放回來,沒有焦點框,不算(不然卡片捲回畫面時兩隻同時在) */
    let hovered = false, keyFocus = false;
    const focusShown = () => { try { return btn.matches(':focus-visible'); } catch (e) { return false; } };
    const focused = () => doc.activeElement === btn && (keyFocus || focusShown());

    /* ---------- 畫面上只有一隻:有小雞的卡片在畫面上時原地淡出 ---------- */
    function twin() {
      if (wide) return false;   // 電腦版到處走:卡片裡那隻藏起來(css),走動那隻不淡出
      const top = topLimit(), bot = groundLine();
      const seen = (c) => { if (c.hidden) return false; const r = c.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > top && r.top < bot; };
      for (const c of doc.querySelectorAll('.pet-card')) if (seen(c)) return true;
      return false;
    }
    function setFaded(want) {
      if (want === faded || (want && focused())) { nest(); return; }
      faded = want;
      layer.classList.toggle('is-faded', faded);
      btn.inert = faded || covered;
      nest();
      if (faded) {
        if (ungrab()) { toGround(); place(); }
        stopScript();
        anim.stop();
      } else { lastFrame = ''; if (!off) next(); }
    }

    function cover() { let c = false; gSpans = null; if (!wide && mode === 'ground' && !off) { const gl = groundLine(), o = collect(lane[0] - CFG.padI, lane[1] + S + CFG.padI, gl - BOXH, gl, { text: true, media: true, cards: true }); gSpans = freeSpans(o, lane[0], lane[1], gl - BOXH, gl, S); c = !gSpans.length; if (!c && !spanAt(gSpans, x)) { x = nearest(gSpans, x); place(); } } if (c !== covered) { covered = c; layer.classList.toggle('is-covered', c); btn.inert = c || faded; } }   /* 地面上不壓在內容上(手機、App):腳下那一條有字、圖、可以點的東西、卡片、頁尾連結時藏起來(引擎照跑、照樣會飛上站點),有空段就只在空段裡走;捲到空的地方(頁面最下面替小雞留的空白)再出來。電腦版到處走有自己的空地規則,不套這條 */
    /* ---------- 要不要整層藏起來 ---------- */
    function typing() {
      const a = doc.activeElement;
      if (!a || a === btn || a === doc.body) return false;
      if (a.isContentEditable || a.tagName === 'TEXTAREA') return true;
      return a.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/i.test(a.type || 'text');
    }
    function gameOn() {
      const g = Array.from(doc.querySelectorAll(GAME)).some((e) => e.getClientRects().length && shown(getComputedStyle(e)));
      return g && !doc.querySelector('.report-head,.game-over');
    }
    /* 這一層畫不出來:小雞關掉(hidden),或 App 模式分頁列藏起來的寬視窗(css 跟分頁列用同一組條件,看分頁列就知道)。不能看這一層自己:停住時加的 is-off 也是 display: none */
    const unshown = () => layer.hidden || (APP && tabbar.getClientRects().length === 0);
    function offCheck() {
      const now = unshown() || sheetOpen || !!doc.querySelector('.modal-mask') || html.classList.contains('app-kb') || typing() || gameOn() || doc.visibilityState === 'hidden';
      if (now === off) return off;
      off = now;
      layer.classList.toggle('is-off', off);
      if (off) { ungrab(); stopScript(); anim.stop(); if (mode === 'air' && !perch) { toGround(); place(); } }
      else { lastFrame = ''; measure(); place(); if (wz && wz.dirty) remeasure(); next(); }   // 藏著的時候內容變了:馬上看腳下那塊還在不在
      return off;
    }

    /* ---------- 量完決定要怎麼站 ---------- */
    function settle() {
      if (offCheck() || script || scrolling) { if (wz) wz.dirty = true; return; }   // 飛完、回到畫面上的時候再量
      measure();
      setFaded(twin()); cover();
      if (mode === 'air') checkPerch(true);
      else { x = clampLane(x); place(); if (wide) remeasure(); }
    }
    /* 站點上:還在可見範圍(碰到頂欄、分頁列或視窗下緣就落回地面,fallHome)、錨點沒移動、腳下那一格沒被新東西佔走(80 px 以內小跳) */
    function checkPerch(full) {
      if (!perch || script) return;
      const feet = perch.feetDoc - scrollY;
      if (feet - BOXH < topLimit() || feet > groundLine()) { if (perch.zone && feet <= groundLine()) lostZone(); else fallHome(); return; }
      if (!full) return;
      if (perch.zone) { remeasure(); return; }   // 空地:量完看腳下那塊還在不在(zoneRecheck)
      const a = perch.a, g = a.isConnected && shown(getComputedStyle(a)) ? geom(perch.st, a) : null;
      if (!g || !(Math.abs(g.feet - feet) < 2) || g.hi < g.lo) { descend(); return; }
      const sp = spansOf(perch.st, a, g), here = spanAt(sp, x);
      if (here) { perch.span = here; return; }
      const nx = nearest(sp, x);
      if (nx !== null && Math.abs(nx - x) <= CFG.hopMax) { perch.span = spanAt(sp, nx); hop(nx); } else descend();
    }
    /* 不播動畫直接回地面,從比較近的一側走進來 */
    function snapGround() {
      ungrab(); abortScript();
      const left = x + S / 2 < html.clientWidth / 2;
      toGround();
      x = left ? lane[0] : lane[1];
      dir = left ? 1 : -1;
      place();
      if (!still() && !off && !faded && !held) { act = { pose: 'walk', left: rand(12, 24) }; turning = 0; setPose('walk'); }
      else next();
    }
    /* 站的、要去的地方被捲出畫面:不直接換到地面(2026-12-02 站長:往下滾時不要閃現回底部,讓牠自己飛下來)。捲到上面去的從頂欄底下撲著翅膀落到地面
       (空中那層疊在頂欄下面,一開始被頂欄擋住),地面已經追上牠的(往回捲)原地落地;高度照視窗算,落的途中繼續捲也看得到。
       左右留在原地;手機與 App 腳下那一條有內容時落到最近的空段(跟 cover() 同一條規則,不落在字上)。不能播動畫時(看不到、淡出、靜止、面板開著)才照舊直接回去 */
    function fallHome() {
      if (mode !== 'air' || off || sheetOpen || faded || still()) { snapGround(); return; }
      abortScript(); clearTimeout(perchTimer); perch = null; btn.classList.remove('is-perch');
      const g0 = groundLine(), v0 = Math.max(topLimit(), Math.min(g0, feetDoc - scrollY)), x0 = x, t0 = performance.now(); let tx = clampLane(x);
      if (!wide) { const sp = freeSpans(collect(lane[0] - CFG.padI, lane[1] + S + CFG.padI, g0 - BOXH, g0, { text: true, media: true, cards: true }), lane[0], lane[1], g0 - BOXH, g0, S); if (sp.length && !spanAt(sp, tx)) tx = nearest(sp, tx); }
      const D = Math.min(CFG.fallMax, Math.max(0.5, (g0 - v0) / 520));
      if (tx !== x0) dir = tx > x0 ? 1 : -1;
      const fall = { dur: D, apply(t) {
        const p = Math.min(1, t / D);
        feetDoc = v0 + (groundLine() - v0) * p * p + scrollY;
        x = x0 + (tx - x0) * ease(p); lean = leanFor(tx - x0, p);
        frame('fly', Math.floor(t * 6) % 2, 0); place();
      }, end() { x = tx; lean = 0; toGround(); place(); } };
      const land = seq('land'), done = () => { if (wide) wz.until = Math.min(wz.until, t0 + Z.CFG.groundMax); settle(); if (!script && !off && !faded) next(); };   // 落的途中捲動停下時 settle() 沒量(在播動作):落地後補量一次(畫面上只有一隻、腳下有沒有內容);電腦版在地面待多久從開始落的時候算(跟以前直接回地面一樣久,不多待落下來那一段)
      if (g0 - v0 < 8) { x = tx; toGround(); place(); play([land], done); } else play([fall, land], done, true);
    }

    /* ---------- 一般走動(引擎計時器每拍呼叫) ---------- */
    const span = () => (mode === 'air' ? perch && perch.span : (gSpans && spanAt(gSpans, x)) || (wz && wz.lane) || lane);   // gSpans:地面上空著的那一段;wz.lane:忙的時候落到一側的地面,只在那一側走
    function onTick(t) {
      if (script || off || faded || still() || scrolling || held) return;
      if (turning > 0) {
        if (--turning === 0) { dir = -dir; place(); setPose(act ? act.pose : 'idle'); }
        return;
      }
      if (t.pose === 'walk' || t.pose === 'run') {
        const sp = span();
        if (!sp) { next(); return; }
        x += dir * t.travel;
        if (x <= sp[0] || x >= sp[1]) {
          x = Math.max(sp[0], Math.min(sp[1], x));
          turning = wide ? 0 : CFG.turnTicks;   // 電腦版的空地和地面:走到邊就站著,不來回踱步
          setPose(U.mood() === 'hungry' && !PEL ? 'hungry' : 'idle');   // 鵜鶘餓著走到邊:站著轉身,不為了轉身趴下去又爬起來(趴下、起來各有一段過場)
        }
        place();
      }
      if (act && --act.left <= 0) next();
    }
    function next() {
      cover(); if (script || off || faded || grab) return;
      layer.classList.toggle('is-still', still());
      if (still()) { showStill(); return; }
      if (held) { setPose(U.mood()); return; }
      if (wide && wideNext()) return;
      if (mode === 'ground' && (maybeFly() || maybeFail())) return;
      const m = U.mood(), r = Math.random(), sp = span();
      const roomy = !!sp && sp[1] - sp[0] >= 8;
      if (m === 'sleep') act = { pose: 'sleep', left: Infinity };
      else if (m === 'hungry') act = r < 0.65 || !roomy ? { pose: 'hungry', left: rand(30, 60) } : { pose: 'walk', left: rand(10, 20) };
      else if (wide && sp) act = Z.stroll(sp, x, Math.random, mode === 'ground');   // 電腦版的空地和地面都多半站著,不跑
      else if (r < 0.35 || !roomy) act = { pose: 'idle', left: rand(16, 32) };
      else if (r < 0.85) act = { pose: 'walk', left: rand(20, 48) };
      else act = { pose: 'run', left: rand(12, 24) };
      if (act.dir) dir = act.dir; else if ((act.pose === 'walk' || act.pose === 'run') && Math.random() < 0.3) dir = -dir;
      turning = 0; setPose(act.pose); place();
    }

    /* ---------- 一個 requestAnimationFrame 迴圈播一串動作 ---------- */
    function play(segs, done, air, how) {
      abortScript();
      script = { segs, i: 0, t0: performance.now(), done, air: !!air, how };
      if (air) { layer.classList.add('is-fly'); btn.tabIndex = -1; }   // 飛行中點擊穿過小雞,落到底下的東西
      syncMove();
      raf = requestAnimationFrame(step);
    }
    function step(now) {
      if (!script) return;
      let t = Math.max(0, (now - script.t0) / 1000);
      let sg = script.segs[script.i];
      const sc = script;   // 播到一半換成另一串(lostZone)時,這個迴圈就停,不排兩個
      while (t >= sg.dur) {
        sg.apply(sg.dur);
        if (script !== sc) return;
        if (sg.end) sg.end();
        if (script !== sc) return;
        script.i++; script.t0 += sg.dur * 1000; t -= sg.dur;
        if (script.i >= script.segs.length) { const d = script.done; endScript(); if (d) d(); return; }
        sg = script.segs[script.i];
      }
      sg.apply(t);
      if (script === sc) raf = requestAnimationFrame(step);
    }
    function endScript() {
      const air = script && script.air;
      script = null;
      cancelAnimationFrame(raf);
      if (air) { btn.removeAttribute('tabindex'); layer.classList.remove('is-fly'); }
      /* 地面上跳到一半(試飛失敗、小跳)被中止時 gy 還沒歸零:一起放回去,不然之後一直浮在地面上面 */
      if (lean || gy) { lean = 0; gy = 0; place(); }
      syncMove();
    }
    function abortScript() { if (script) endScript(); }
    /* 中止正在播的動作;飛上去或落下來到一半(在空中、不在站點上)直接回地面 */
    function stopScript() {
      const flying = !!script && script.air && !perch;
      abortScript();
      if (flying) { toGround(); place(); }
    }
    /* 照引擎的 hold 播一個姿勢;pos(p) 收 0 到 1 的進度 */
    function seq(pose, pos) {
      const fps = A.fps[pose] || 8, ticks = [];
      A.holds(pose).forEach((h, k) => { for (let j = 0; j < h; j++) ticks.push([k, j]); });
      const n = ticks.length;
      return { dur: n / fps, apply(t) {
        const i = Math.min(n - 1, Math.floor(t * fps));
        frame(pose, ticks[i][0], ticks[i][1] % 2);
        if (pos) { pos(Math.min(1, t * fps / n)); place(); }
      } };
    }

    /* ---------- 飛上站點 ---------- */
    function maybeFly() {
      if (!FLY || wide || flown || !MAIN || still() || mode !== 'ground' || script || off || faded || scrolling || held || sheetOpen || focused()) return false;
      if (performance.now() - enteredAt < CFG.flyAfter) return false;
      const v = U.view(), st = v && v.status;
      if (!st || st.hungry || U.mood() !== 'idle') return false;
      flown = true;
      if (Math.random() >= CFG.flyChance) return false;
      return flyUp();
    }
    function flyUp() {
      const c = stations();
      if (!c.length) return false;
      const pick = c[Math.floor(Math.random() * c.length)];
      const sp = pick.sp.slice().sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
      const tx = sp[0] + Math.random() * (sp[1] - sp[0]);
      const gl = groundLine(), F = flyFrames(gl - pick.g.feet, A.flyPlan);
      if (!F) return false;
      const sy = scrollY, x0 = x;
      toAir();
      const start = gl + sy, end = pick.g.feet + sy;
      feetDoc = start;
      dir = tx >= x0 ? 1 : -1;
      place();
      const lost = () => { const f = end - scrollY; return f - BOXH < topLimit() || f > groundLine(); };
      const fly = { dur: F.dur, apply(t) {
        if (lost()) { fallHome(); return; }
        const f = Math.min(F.n - 0.001, t * 12), n = Math.floor(f), fr = f - n, d = F.cum[n + 1] - F.cum[n];
        feetDoc = start + F.cum[n] + d * (d < 0 ? 1 - (1 - fr) * (1 - fr) : fr);   // 下拍一開始衝最快
        const p = Math.min(1, t / F.dur);
        x = x0 + (tx - x0) * ease(p);
        lean = leanFor(tx - x0, p);
        frame('fly', F.frames[n][0], F.frames[n][1]);
        place();
      }, end() { feetDoc = end; x = tx; lean = 0; place(); } };
      play([seq('takeoff'), fly, seq('land')], () => {
        perch = { st: pick.st, a: pick.a, feetDoc: end, span: spanAt(pick.sp, tx) || [tx, tx] };
        if (pick.st.edge !== 'right') btn.classList.add('is-perch');   // 站在上緣:可點範圍往上移 8 px
        perchTimer = setTimeout(perchEnd, rand(CFG.perchMin, CFG.perchMax));
        next();
      }, true);
      return true;
    }
    /* 站的時間到了:滑鼠停在牠身上、鍵盤焦點在牠身上時不飛走,過一下再看 */
    function perchEnd() { if (held || focused()) perchTimer = setTimeout(perchEnd, CFG.perchRetry); else descend(); }
    /* 撲著翅膀落回地面(fly 第 1、2 格慢速循環,邊撲邊掉,最多 1.2 秒) */
    function descend() {
      clearTimeout(perchTimer);
      if (mode !== 'air') return;
      /* 站點上正在播一小段(拿到點心開心跳一下、站點上的小跳):過一下再看。以前直接回去,之後沒人再排,小雞一直站著 */
      if (script) { if (perch) perchTimer = setTimeout(perchEnd, CFG.perchRetry); return; }
      if (off || sheetOpen || faded || still()) { snapGround(); return; }
      perch = null;   // 一開始落就離開站點:途中被中止(切到背景、淡出)時照「飛到一半」回地面,不會卡在半空
      const gl = groundLine(), start = feetDoc, x0 = x, tx = clampLane(x), sy0 = scrollY;
      const D = Math.min(CFG.fallMax, Math.max(0.6, (gl + sy0 - start) / 520));
      dir = tx >= x0 ? 1 : -1;
      btn.classList.remove('is-perch');
      const fall = { dur: D, apply(t) {
        const p = Math.min(1, t / D), end = gl + scrollY;   // 落的途中捲動:地面跟著視窗走
        feetDoc = start + (end - start) * p * p;
        x = x0 + (tx - x0) * ease(p);
        lean = leanFor(tx - x0, p);
        frame('fly', Math.floor(t * 6) % 2, 0);
        place();
      }, end() { x = tx; lean = 0; toGround(); place(); } };
      play([fall, seq('land')], () => next(), true);
    }

    /* ---------- 小跳、試飛失敗、開心一下 ---------- */
    function hop(nx) {
      const x0 = x;
      dir = nx >= x0 ? 1 : -1;
      const jump = { dur: CFG.hopDur, apply(t) {
        const p = Math.min(1, t / CFG.hopDur);
        x = x0 + (nx - x0) * p; gy = -64 * p * (1 - p);
        frame('takeoff', p < 0.5 ? 1 : 2, 0); place();
      }, end() { x = nx; gy = 0; place(); } };
      play([jump, { dur: 0.25, apply(t) { frame('land', t < 0.125 ? 0 : 1, 0); } }], () => next());
    }
    function maybeFail() {
      if (!FLY || !MAIN || still() || mode !== 'ground' || held || faded || Math.random() >= CFG.failChance) return false;   // 不會飛的那隻不試飛
      if (Date.now() - failAt < CFG.failEvery) return false;
      failAt = Date.now();
      writeKey();
      const rise = { dur: 4 / 12, apply(t) { gy = -30 * Math.min(1, t * 3); frame('fly', Math.min(3, Math.floor(t * 12)), 0); place(); } };
      const drop = { dur: 2 / 12, apply(t) { gy = -30 * (1 - Math.min(1, t * 6)); frame('fly', 6, 0); place(); }, end() { gy = 0; place(); } };
      play([seq('takeoff'), rise, drop, seq('flop')], () => next());
      return true;
    }
    /* 餵完吃東西、拿到點心:播一次(練習頁的靜止小雞也跳一下);減少動態、關掉走動、淡出、看不到時不播 */
    function playOnce(list) {
      if (reduced || roamOff || script || off || faded || grab) return;
      play(list.map((p) => seq(p)), () => next());
    }

    /* ---------- 電腦版到處走(空地、路線、權重、途中位置在 js/pet-roam-zones.js) ---------- */
    function wzReset() { wide = wideNow(); wz = wide ? Z.memory(performance.now(), Math.random) : null; nest(); }   // 大小在載入時、拖完視窗時換(resizeEnd)
    /* 電腦版到處走時卡片裡那隻藏起來(html.pet-roam2-wide,css 畫空的窩)。12/02 起走動的鵜鶘不再因為品牌鵜鶘淡出,鵜鶘與小雞都只看 wide */
    function nest() { if (Z) html.classList.toggle('pet-roam2-wide', wide); }
    /* 量空地:捲動停下、視窗大小改變、內容變動時,最多每秒一次。腳下那塊還在就留著,不在就小跳到 80 px 內的空地,再不行落回地面 */
    function remeasure() {
      if (!wide || off || faded || script || scrolling || still() || U.mood() !== 'idle') { if (wz) wz.dirty = true; return; }   // 不能走的時候不量,能走了 wanderTick 再量
      const now = performance.now(), wait = wz.measuredAt + Z.CFG.remeasure - now, w = wz;
      if (wait > 0) { if (!w.pend) w.pend = setTimeout(() => { w.pend = 0; if (wz === w) remeasure(); }, wait); return; }
      const m = mainBox(), W = html.clientWidth;
      Object.assign(wz, { measuredAt: now, dirty: false, main: m });
      const res = Z.measure({ doc, mainEl, W, H: innerHeight, docH: html.scrollHeight, top: topLimit(), bottom: groundLine() - BOXH - 8, scrollY, S, BOXH,
        mainL: m ? m.l : 0, mainR: m ? m.r : W, keep: perch && perch.zone ? perch.feetDoc - scrollY : undefined, util, env, now: () => performance.now() });
      wz.zones = res.zones; wz.ms = res.ms;
      if (!perch || !perch.zone || script) return;
      const k = Z.keepOrHop(wz.zones, perch.feetDoc, x, CFG.hopMax, landOk);
      if (k.z) { perch.zone = k.z; perch.span = [k.z.lo, k.z.hi]; } else if (k.hop) goZone({ z: k.hop.z, tx: k.hop.tx, how: 'hop', dur: Z.CFG.hopDur }); else descend();
    }
    const groundZone = () => ({ key: 'ground', ground: true, feet: groundLine(), lo: lane[0], hi: lane[1], x });
    /* 落地前照 1.4 用 elementsFromPoint 再確認一次 */
    function landOk(z, tx) {
      const f = z.feetDoc - scrollY, o = collect(tx - CFG.padI, tx + S + CFG.padI, f - BOXH - CFG.padI, f + CFG.padI, { text: true, media: true, cards: true });
      return clearAt(Z.landObs(o, f, html.clientWidth), tx, f - BOXH, f, S);
    }
    /* 換到另一塊:小跳、努力飛、撲著翅膀落下(途中照 Z.glideAt);回地面照 descend()。途中點擊穿過(is-fly、is-move) */
    function goZone(d) {
      const z = d.z, now = performance.now(), how = d.how, tl = topLimit();
      Z.arrived(wz, z.key, now, Math.random, d.dur);
      if (z.ground) { wz.lane = d.span || null; wz.arrive = true; descend(); return; }   // 回到地面也先站 1 到 2 秒
      const f0 = mode === 'air' ? feetDoc : groundLine() + scrollY, x0 = x, dx = d.tx - x0;
      const F = how === 'fly' && f0 - z.feetDoc > 2 ? flyFrames(f0 - z.feetDoc, A.flyPlan, Math.abs(dx) / Z.CFG.flySpeed) : null;
      const g = { how, F, f0, f1: z.feetDoc, D: F ? F.dur : d.dur, plan: A.flyPlan };
      if (how === 'fly') wz.lastFly = now;
      toAir(); perch = null; feetDoc = f0; dir = dx >= 0 ? 1 : -1; place();
      const mv = { dur: g.D, apply(t) {
        const fz = g.f1 - scrollY;
        if (fz - BOXH < tl || fz > groundLine()) { if (fz > groundLine()) fallHome(); else lostZone(); return; }   // 目的地捲出視窗:往上捲走的往下找空地,不然落回地面(fallHome)
        const s = Z.glideAt(g, t);
        feetDoc = s.feet; x = x0 + dx * s.q; lean = how === 'hop' ? 0 : leanFor(dx, s.p);
        frame(s.pose, s.k, s.v); place();
      }, end() { feetDoc = g.f1; x = d.tx; lean = 0; place(); } };
      const land = how === 'hop' ? { dur: 0.25, apply(t) { frame('land', t < 0.125 ? 0 : 1, 0); } } : seq('land');
      play(how === 'fly' ? [seq('takeoff'), mv, land] : [mv, land], () => { perch = { st: ZST, zone: z, feetDoc: g.f1, span: d.span || [z.lo, z.hi] }; wz.arrive = true; next(); }, true, how);
    }
    /* 站的、要去的空地被捲到頂欄底下:撲著翅膀往下落到看得到的空地(Z.rescue),沒有才回地面 */
    function lostZone() {
      const f = Math.max(feetDoc - scrollY, topLimit() + BOXH), ok = wide && mode === 'air' && !off && !faded && !still() && U.mood() === 'idle';
      const d = ok ? Z.rescue(wz.zones, x, f, { top: topLimit(), bottom: groundLine() - BOXH - 8, scrollY, BOXH }, landOk) : null;
      if (d) { abortScript(); feetDoc = f + scrollY; goZone(d); } else fallHome();
    }
    /* next() 的電腦版部分:空地上餓了、要睡了就落回地面;剛到先站 1 到 2 秒;長休息時站著 */
    function wideNext() {
      if (mode === 'air' && perch && perch.zone && U.mood() !== 'idle') { descend(); return true; }
      const ms = wz.arrive ? rand(Z.CFG.arriveMin, Z.CFG.arriveMax) : wz.rest - performance.now();
      if (ms < 250) return false;
      wz.arrive = false; act = { pose: 'idle', left: Math.ceil(ms / (1000 / (A.fps.idle || 8))) }; turning = 0; setPose('idle'); place();
      return true;
    }
    /* 每秒看一次:待夠了(Z.arrived 排的:空地 6 到 15 秒、地面 2 到 5 秒、長休息 20 到 30 秒)就挑下一塊。餓、睡、忙(只在同一側空白裡換)、淡出、看不到、滑鼠或焦點在牠身上時不換 */
    function wanderTick() {
      if (!wide || script || off || faded || still() || scrolling || held || grab || sheetOpen || focused()) return;
      const now = performance.now(), v = U.view(), st = v && v.status;
      if (wz.dirty || wz.measuredAt < 0) { remeasure(); if (script) return; }
      if (!st || st.hungry || U.mood() !== 'idle' || now < wz.until) return;
      const here = mode === 'air' && perch && perch.zone ? Object.assign({}, perch.zone, { x, feet: perch.feetDoc - scrollY }) : groundZone();
      const d = Z.choose({ zones: wz.zones, here, ground: groundZone(), now, busy: tr.busy(now), calm: tr.calm(now), near: tr.near(now), mouse: tr.pointer(now), mouseY: tr.pointerY(now), lastFly: wz.lastFly,
        recent: wz.recent, order: wz.order, main: wz.main, scrolled: tr.scrolled(now), sc: tr.scrollInfo(), H: innerHeight, top: topLimit(), bottom: groundLine() - BOXH - 8, scrollY, S, BOXH, flyFrames: (a, m) => flyFrames(a, A.flyPlan, m), rnd: Math.random });
      if (!d) { wz.until = now + Z.CFG.retry; return; }
      if (d.how === 'walk') { const p = d.pose || 'walk'; wz.until = now + d.dur * 1000; dir = d.tx >= x ? 1 : -1; act = { pose: p, left: Math.ceil(d.dur * (A.fps[p] || 8)) }; turning = 0; setPose(p); place(); return; }   // 忙著、飛不上去:沿著地面走(在地面用跑的)到一側空白
      if (!d.z.ground && !landOk(d.z, d.tx)) { wz.zones = wz.zones.filter((q) => q !== d.z); wz.until = now + Z.CFG.retryLand; return; }
      goZone(d);
    }
    /* 滑鼠移到小雞上:走動中點擊穿過、收不到 pointerenter,改用小雞現在的位置算(不量版面):當場停下、點得到,移開 1 秒後再走 */
    const hover = (on) => { if (hovered !== on) { hovered = on; pause(); } };
    const tr = Z ? Z.tracker(root, doc, { now: () => performance.now(), mainLR: () => wz && wz.main, top: topLimit, hover,
      box: () => (wide && !off && !faded ? { l: x + (S - TW) / 2, t: (mode === 'air' ? feetDoc - scrollY : innerHeight - groundOff) - TH + gy, w: TW, h: TH } : null) }) : null;   // 跟按鈕一樣大
    wzReset();

    /* ---------- 抓起來丟(2026-12-03 站長;算法與指標事件在 js/pet-roam2-util.js 的 toss,快取裡舊版的 util 沒有就沒這個功能) ----------
       會飛的那隻、看得到、沒在飛、沒在捲動時才抓得到。抓著:換到空中那一層跟著指標走、撲翅膀,晃得快就往那邊斜;
       放手:沒速度照 fallHome 自己落下來;有速度照 toss.plan 飛(拋物線邊飛邊轉 → 自己撲翅膀落地),沒來得及撲就摔到地面又夠快播 flop。
       用的都是現有的格(fly、land、flop)。被藏起來、淡出、換主角、直接回地面時放掉(ungrab)。放手後 0.4 秒內的 click 不算點(不開面板) */
    const TS = UT.toss || null, tossPad = () => Math.round(S * 0.24);   // 左右留邊:轉起來時畫布的外框比平常寬(斜 45 度約多 S 的 0.2 倍),不能超出視窗右緣(頁面會冒出橫向捲軸)
    function ungrab() { if (!grab) return false; clearInterval(grab.t); grab = null; layer.classList.remove('is-grab'); skipClick = performance.now() + 400; hovered = false; held = keyFocus; return true; }
    function grabStart(px, py) {
      abortScript(); clearTimeout(perchTimer); perch = null; btn.classList.remove('is-perch');
      const f = mode === 'air' ? feetDoc - scrollY : groundLine();
      toAir(); feetDoc = f + scrollY;
      grab = { ox: px - x, oy: py - f, k: 0, t: setInterval(() => { if (grab) frame('fly', grab.k = (grab.k + 1) % 4, 0); }, 85) };
      layer.classList.add('is-grab'); frame('fly', 0, 0); place();
    }
    function grabMove(px, py, vx) {
      if (!grab) return;
      x = Math.max(tossPad(), Math.min(html.clientWidth - S - tossPad(), px - grab.ox)); feetDoc = Math.max(topLimit() + BOXH, Math.min(groundLine(), py - grab.oy)) + scrollY;
      lean = Math.max(-25, Math.min(25, vx * 0.025)); place();
    }
    function grabEnd(v) {
      if (!ungrab()) return;
      lean = 0;
      if (off || faded || still() || mode !== 'air') { snapGround(); return; }
      if (!v || Math.hypot(v.vx, v.vy) < TS.CFG.minV) { fallHome(); return; }
      const P = TS.plan({ x, y: feetDoc - scrollY, vx: v.vx, vy: v.vy, lo: tossPad(), hi: html.clientWidth - S - tossPad(), top: topLimit() + BOXH, ground: groundLine() });
      if (Math.abs(v.vx) > 40) dir = v.vx > 0 ? 1 : -1;
      const fly = { dur: P.dur, apply(t) { const s = P.at(t); x = s.x; feetDoc = s.y + scrollY; lean = s.rot; frame('fly', s.flap ? Math.floor(t * 6) % 2 : Math.floor(t * 14) % 4, 0); place(); }, end() { lean = 0; toGround(); place(); } };
      play([fly, seq(P.hit && P.impact > TS.CFG.hard ? 'flop' : 'land')], () => { settle(); if (!script && !off && !faded) next(); }, true, 'toss');
    }
    if (TS) TS.attach(btn, { can: () => FLY && !still() && !off && !faded && !covered && !sheetOpen && !scrolling && !(script && script.air), start: grabStart, move: grabMove, end: grabEnd }, root);

    /* ---------- 事件 ---------- */
    let scrollTimer = 0, mutTimer = 0, sizeT = 0;   // sizeT:拖完視窗才換大小(resizeEnd)
    root.addEventListener('scroll', () => {
      scrolling = true;
      layer.classList.add('is-scroll');                 // 捲動中和停下來 150 毫秒內點擊穿過小雞,落到捲過來的內容
      if (perch) checkPerch(false);
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        scrolling = false;
        layer.classList.remove('is-scroll');
        settle();
        if (!script && !off && !faded) next();
      }, CFG.scrollIdle);
    }, { passive: true });
    new MutationObserver((recs) => {
      if (mutTimer || recs.every((r) => layer.contains(r.target) || (r.target.closest && r.target.closest('.pet-mask')))) return;
      mutTimer = setTimeout(() => { mutTimer = 0; settle(); }, CFG.mutThrottle);
    }).observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
    function resizeEnd() { sizeT = 0; if (!sized()) return; if (wide) { if (mode === 'air') snapGround(); Object.assign(wz, { zones: [], measuredAt: -1e9, dirty: true }); } measure(); if (mode === 'ground') { x = clampLane(x); place(); } }   // 拖完視窗才換大小(網站模式;拖的途中跨過幾段都不換,一次拖動最多重開一次引擎):到處走的時候回地面、用新的大小重量空地
    /* 換主角(「我的」選了另一隻、鵜鶘的圖晚一點才載到):停掉正在播的動作,飛到一半、站在站點或空地上的直接落回地面(不卡在空中),
       換圖、照新的寬重開引擎(S = 0 再 sized())、重量;電腦版到處走用新的大小重量空地,會不會飛不一樣時換規則;畫面上只有一隻那條重看一次 */
    function swap(nA) {
      ungrab(); abortScript(); if (mode === 'air') toGround();
      A = nA; M = A.metrics; look(); mark(); S = 0; act = null; turning = 0; lastFrame = '';
      if (Z && wideNow() !== wide) wzReset(); else if (wz) Object.assign(wz, { zones: [], measuredAt: -1e9, dirty: true });
      sized(); syncMove(); measure(); x = clampLane(x); place();
      if (!off && !scrolling) setFaded(twin());
      next();
    }
    const relayout = () => { offCheck(); if (APP) sized(); else { clearTimeout(sizeT); sizeT = setTimeout(resizeEnd, CFG.resizeEnd); } measure(); if (Z && wideNow() !== wide) { if (mode === 'air') snapGround(); wzReset(); syncMove(); } else if (wide && mode === 'air' && x > lane[1]) snapGround(); if (perch) checkPerch(true); else settle(); };   // 分頁列藏起來時停住;寬度跨過 1024 時回地面換規則;變窄後小雞在視窗外(右側空白不見了)直接回地面,不從視窗外飛回來、頁面不變寬
    root.addEventListener('resize', relayout);
    root.addEventListener('orientationchange', relayout);
    new MutationObserver(() => { offCheck(); if (APP) sized(); }).observe(html, { attributes: true, attributeFilter: ['class'] });   // app-kb:鍵盤收起來時補換大小(網站模式只在拖完視窗時換)
    doc.addEventListener('visibilitychange', () => {
      if (doc.visibilityState === 'hidden') { if (mode === 'ground') writeKey(); stopScript(); }
      offCheck();
    });
    doc.addEventListener('focusin', () => offCheck());
    doc.addEventListener('focusout', () => setTimeout(offCheck, 0));
    root.addEventListener('pagehide', () => { if (mode === 'ground') writeKey(); });
    /* 在別處按下手指時小雞先不接點擊,放開再恢復(拖字卡時放在小雞底下的空格收得到) */
    doc.addEventListener('pointerdown', (e) => { if (!btn.contains(e.target)) layer.classList.add('is-pass'); }, true);
    const unpass = () => setTimeout(() => layer.classList.remove('is-pass'), 0);
    doc.addEventListener('pointerup', unpass, true);
    doc.addEventListener('pointercancel', unpass, true);
    function pause() {
      const was = held;
      held = hovered || keyFocus;
      if (grab) return;   // 抓著的時候不換姿勢(撲翅膀那幾格照播)
      if (held && !script) { if (still()) showStill(); else setPose(U.mood()); } else if (was && !held) next();   // 靜止的小雞停住時也不抖
    }
    btn.addEventListener('focus', () => { keyFocus = focusShown(); pause(); });
    /* 焦點離開:有焦點時沒淡出的,現在補 */
    btn.addEventListener('blur', () => { keyFocus = false; pause(); if (!off && !scrolling) setFaded(twin()); });
    btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { if (tr) tr.stay(); hovered = true; pause(); } });
    btn.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { if (wide) tr.leave(); else { hovered = false; pause(); } } });
    btn.addEventListener('click', () => { if ((script && script.air) || performance.now() < skipClick) return; mine = true; U.openSheet(btn); });   // skipClick:剛抓過、丟過,放手那一下不算點
    root.addEventListener('pet:earn', (e) => { const d = e && e.detail; if (d && d.result === 'got') playOnce(['happy']); });
    measure();
    U.onChange((v, ev) => {
      if (!v.on || !v.status) { layer.hidden = true; html.classList.remove('has-pet'); abortScript(); offCheck(); return; }
      layer.hidden = false;
      offCheck();
      html.classList.add('has-pet');
      const nA = artFor(PM, () => v);   // 開關關著一律小雞,不會換
      if (nA !== A && roams(PM, nA)) swap(nA);
      btn.setAttribute('aria-label', U.label(v) + ' · 打開餵食');
      const ro = v.roam === false, roamChanged = ro !== roamOff;
      if (roamChanged) { roamOff = ro; if (roamOff && mode === 'air') snapGround(); }
      if (ev.sheet === true) {
        /* 小雞面板打開:中止飛行回地面、整層隱藏 */
        sheetOpen = true;
        if (mode === 'air') { abortScript(); toGround(); place(); }
        offCheck();
        return;
      }
      if (ev.sheet === false) {
        /* 同一個回呼裡馬上顯示,pet-ui 接著把焦點放回小雞;牠淡出(inert)放不回去時改放到頁面標題 */
        sheetOpen = false;
        offCheck();
        setFaded(twin());
        if (mine && btn.inert) {
          const t = doc.querySelector('main h1') || doc.querySelector('h1');
          if (t) { if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus(); }
        }
        mine = false;
      }
      const m = U.mood(v);
      if (m !== lastMood || ev.sheet === false || roamChanged) { lastMood = m; if (!script) next(); }
      if (ev.fed) playOnce(['eat', 'happy']);
    });
    if ('IntersectionObserver' in root) {
      const io = new IntersectionObserver(() => { if (!scrolling) setFaded(twin()); });
      doc.querySelectorAll('.pet-card').forEach((c) => io.observe(c));
    }
    /* 每秒看一次要不要飛(在地面上、沒在播動作時) */
    setInterval(() => { if (wide) wanderTick(); else if (mode === 'ground' && !script && !off && !faded) maybeFly(); }, 1000);

    /* 第一次排好版以後才放位置:上一頁記下的 x,沒有就隨機(減少動態放中間) */
    requestAnimationFrame(() => {
      measure();
      const k = readKey();
      failAt = k.fail;
      x = isFinite(k.x) ? clampLane(k.x) : reduced ? (lane[0] + lane[1]) / 2 : lane[0] + Math.random() * (lane[1] - lane[0]);
      place();
      offCheck();
      setFaded(twin());
      next();
      layer.classList.remove('is-init');
    });

    root.PET_ROAM2 = Object.freeze({
      version: 1,
      /* 唯讀的快照,給量測腳本讀 */
      get state() {
        return Object.freeze({ mode: APP ? 'app' : 'web', main: MAIN, x: Math.round(x), ground: mode === 'ground',
          perch: perch ? perch.st.sel : null, faded, flying: !!(script && script.air), pose: anim.pose, still: still(), off, scrolling,
          wide, size: S, boxH: BOXH, zone: wz ? wz.at : null, rest: !!wz && wz.rest > performance.now(), zones: wz ? wz.zones.length : 0, move: script ? script.how || 'act' : null, measureMs: wz ? Math.round(wz.ms * 10) / 10 : 0 });
      },
      util,
    });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
