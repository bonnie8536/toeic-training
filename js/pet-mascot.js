/* 寵物的吉祥物:鵜鶘(預設)或小雞。這裡只選圖、做純計算,不讀寫任何儲存
   (學生的選擇在 mascot 這個鍵,值 { k: 'pelican' | 'chick', at },讀寫在 js/pet-store.js)。
   - 開關 PET_PELICAN(js/pet-config.js)只認 === true;關著時一律小雞,畫面、文字、尺寸跟沒載這支檔一樣。
   - 換的是長相,不是換一隻寵物:名字、天數、食物、目標都是同一份 pet,這裡碰不到。
   - artOf(kind):鵜鶘缺寵物要的姿勢或欄位(還沒畫完、新舊檔混著跑)時退回小雞,只換顯示、不寫資料。
     看姿勢與欄位在不在,不看 version 數字。
   - look(v, again):js/pet-ui.js 一次拿齊這次要畫的那隻。kind 是學生選的、who 是真的畫出來的(退回時是小雞)、
     word 是稱呼(鵜鶘、小雞)、name 是沒取名時顯示的預設名(衝衝鵜鶘、暴衝雞)、scale 是寬度倍數(兩隻一樣高,鵜鶘寬 1.25 倍)、bite、ready、spin、stage 是餵食舞台要的格號與位置。
     選鵜鶘而頁面還沒載 pelican-art.js(首頁、「我的」靜態沒載):請 UI.art.ensure 載一次,載完(載到或載不到)呼叫 again() 重畫。
     還在載的時候 wait 是 true、word 已經是「鵜鶘」、name 已經是「衝衝鵜鶘」:卡片先留鵜鶘大小的空位、不畫小雞(審查 11/24:先看到小雞、名字寫「小雞」才換成鵜鶘);
     載不到才畫小雞。
   載入順序:pet-config.js 之後、pet-ui.js 前面;chick-art.js、pelican-art.js 用到時才看。node 可以 require(測試用 make(root))。 */
(function (top) {
  'use strict';
  const WORD = Object.freeze({ pelican: '鵜鶘', chick: '小雞' });   // 稱呼:只用在「我的」吉祥物那一列的兩個選項名稱(tools/test_no_chick_text.js 只放行這裡)
  const NAME = Object.freeze({ pelican: '衝衝鵜鶘', chick: '暴衝雞' });   // 沒取名時顯示的預設名(2026-11-26 站長定);只顯示,不寫進資料。小雞的跟 js/pet-ui.js 的 DEFAULT_NAME 一樣
  const SCALE = 1.25;   // 鵜鶘畫布 300×280、小雞 240×280:一樣高時鵜鶘寬 1.25 倍
  /* 寵物會用到的姿勢:卡片、面板(待機、開心、睡覺、肚子餓、吃、搖頭)與走動(走、跑);飛行組另外看 canFly */
  const PET_POSES = Object.freeze(['idle', 'happy', 'sleep', 'hungry', 'eat', 'nope', 'walk', 'run']);
  const FLY_POSES = Object.freeze(['takeoff', 'fly', 'land', 'flop']);
  /* 餵食舞台上鵜鶘畫布的寬、對舞台中線的 left、top(跟 css/style.css 的 .pet-stage .pet-big.pet-pelican 對齊)、食物大小、愛心升多高。
     鵜鶘嘴朝左,畫布放在中線右邊,食物在嘴尖前面(中線左邊) */
  const PEL_STAGE = Object.freeze({ port: { w: 200, left: -72, top: 4, food: 56, rise: 46 }, land: { w: 120, left: -45, top: -17, food: 40, rise: 16 } });
  const HEAD = [168, 60];   // 鵜鶘頭頂(邏輯座標),愛心從這裡冒;圖有 cues.head 就用圖的

  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const isK = (k, n) => Number.isInteger(k) && k >= 0 && k < n;
  const isPt = (p, m) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]) && p[0] >= 0 && p[0] <= m.width && p[1] >= 0 && p[1] <= m.height;
  /* mascot 鍵的值 → 'pelican' | 'chick'。沒有、不是物件、k 不認得(例如以後的新版寫了第三種)都當鵜鶘,不寫回 */
  const pick = (raw) => (isObj(raw) && raw.k === 'chick' ? 'chick' : 'pelican');

  function make(root) {
    const on = root.PET_PELICAN === true;
    const frames = (A, p) => { try { return Array.isArray(A.poses) && A.poses.indexOf(p) > -1 ? A.frameCount(p) | 0 : 0; } catch (e) { return 0; } };
    const hasPoses = (A, list) => list.every((p) => frames(A, p) > 0 && isNum(A.calm && A.calm[p]) && isNum(A.fps && A.fps[p]) && (A.holds(p) || []).length === frames(A, p));
    /* 圖的基本介面(兩隻一樣):animate、drawFrame、holds、frameCount、metrics */
    function basic(A) {
      const m = A && A.metrics;
      return isObj(A) && typeof A.animate === 'function' && typeof A.drawFrame === 'function' && typeof A.holds === 'function' && typeof A.frameCount === 'function' &&
        isObj(m) && isNum(m.width) && m.width > 0 && isNum(m.height) && m.height > 0 && isNum(m.ground);
    }
    /* 鵜鶘當寵物要的全部:寵物姿勢、facing、travel、cues.eat(ready、bite 在格數內,tip 在畫布內)、cues.happy.spin */
    function petReady(A) {
      try {
        if (!basic(A) || !hasPoses(A, PET_POSES)) return false;
        const e = isObj(A.cues) && A.cues.eat, hp = isObj(A.cues) && A.cues.happy, n = frames(A, 'eat');
        return (A.facing === 'left' || A.facing === 'right') && isObj(A.travel) && isNum(A.travel.walk) && A.travel.walk > 0 && isNum(A.travel.run) && A.travel.run > 0 &&
          isObj(e) && isK(e.ready, n) && Array.isArray(e.bite) && e.bite.length > 0 && e.bite.every((k) => isK(k, n)) && isPt(e.tip, A.metrics) &&
          isObj(hp) && isK(hp.spin, frames(A, 'happy'));
      } catch (err) { return false; }
    }
    const kindOf = (raw) => (on ? pick(raw) : 'chick');
    /* 要畫哪一隻:鵜鶘缺東西就是小雞(只換顯示) */
    function artOf(kind) {
      const P = root.PelicanArt;
      return on && kind === 'pelican' && petReady(P) ? P : root.ChickArt;
    }
    const isPelican = (A) => !!A && A === root.PelicanArt && A !== root.ChickArt;
    const word = (who) => (who === 'pelican' ? WORD.pelican : WORD.chick);
    const name = (who) => (who === 'pelican' ? NAME.pelican : NAME.chick);
    const scale = (A) => (isPelican(A) ? SCALE : 1);
    const facing = (A) => (A && A.facing === 'left' ? 'left' : 'right');
    function canRoam(A) {
      try { return basic(A) && hasPoses(A, ['idle', 'walk', 'run']) && isObj(A.travel) && isNum(A.travel.walk) && isNum(A.travel.run); } catch (e) { return false; }
    }
    function canFly(A) {
      try {
        return canRoam(A) && hasPoses(A, FLY_POSES) && Array.isArray(A.flyPlan) && A.flyPlan.length > 0 &&
          A.flyPlan.every((s) => Array.isArray(s) && isK(s[0], frames(A, 'fly')) && (s[1] === 0 || s[1] === 1) && isNum(s[2])) &&
          Array.isArray(A.flyRise) && A.flyRise.length === frames(A, 'fly') && typeof A.seedIndex === 'function';
      } catch (e) { return false; }
    }
    /* 吃東西時咬一口的格、食物飛過來時停的 [姿勢, 格]、第一次吃到最愛轉一圈的 happy 格。小雞照原本的(FoodArt.chickImpactFrames、happy 第 0 格、第 3 格) */
    const bite = (A) => (isPelican(A) ? A.cues.eat.bite.slice() : null);
    const ready = (A) => (isPelican(A) ? ['eat', A.cues.eat.ready] : ['happy', 0]);
    const spin = (A) => (isPelican(A) ? A.cues.happy.spin : 3);
    /* 餵食舞台的位置表(格式跟 js/pet-ui.js 的 STAGE 一樣,chick 是畫布寬)。小雞回 null,用 pet-ui.js 自己那張(不動) */
    function stage(A) {
      if (!isPelican(A)) return null;
      const m = A.metrics, tip = A.cues.eat.tip, head = isPt(A.cues.head, m) ? A.cues.head : HEAD;
      const F = root.FoodArt, fg = F && isObj(F.metrics) && F.metrics.height > 0 ? F.metrics.ground / F.metrics.height : 0.84;
      const one = (g) => {
        const k = g.w / m.width, ground = g.top + m.ground * k;
        return { chick: g.w, food: g.food, dx: Math.round(g.left + tip[0] * k - g.food / 2), top: Math.round(ground - g.food * fg),
          cx: Math.round(g.left + head[0] * k), head: Math.round(g.top + head[1] * k), rise: g.rise };
      };
      return { port: one(PEL_STAGE.port), land: one(PEL_STAGE.land) };
    }
    let asked = false, waiting = false;
    /* 頁面還沒有 PelicanArt:請 UI.art.ensure(js/ui.js,頁面上已經有那個 script 就等它)載一次;載完(載到或載不到)again()。
       只試一次,不會一直重畫;載的時候 waiting(look 的 wait) */
    function need(again) {
      if (asked || root.PelicanArt || typeof again !== 'function') return;
      const U = root.UI;
      if (!U || !U.art || typeof U.art.ensure !== 'function') return;
      asked = true; waiting = true;
      const done = () => { if (!waiting) return; waiting = false; again(); };
      try { Promise.resolve(U.art.ensure(['PelicanArt'])).then(done, done); } catch (e) { waiting = false; /* 載不到就一直畫小雞 */ }
    }
    /* v 是 PET_STORE.view():開關開時有 mascot('pelican' | 'chick')。wait:選鵜鶘、圖還在載(畫的人先留空位,稱呼用鵜鶘)。
       view 沒有 mascot 這一欄 = 舊的 pet-store.js(快取混版):畫小雞,跟舊版頁面一樣(審查 11/24:選小雞的人看到鵜鶘);只換顯示,不讀不寫 */
    function look(v, again) {
      const kind = on && isObj(v) && Object.prototype.hasOwnProperty.call(v, 'mascot') && v.mascot !== 'chick' ? 'pelican' : 'chick';
      if (on && kind === 'pelican') need(again);
      const A = artOf(kind), who = isPelican(A) ? 'pelican' : 'chick', wait = on && kind === 'pelican' && who === 'chick' && waiting && !root.PelicanArt;
      return { kind, who, art: A, word: word(wait ? 'pelican' : who), name: name(wait ? 'pelican' : who), scale: scale(A), wait, bite: bite(A), ready: ready(A), spin: spin(A), stage: stage(A) };
    }
    return Object.freeze({ on, KINDS: Object.freeze(['pelican', 'chick']), PET_POSES, SCALE, kindOf, artOf, petReady, isPelican, word, name, scale, facing, canRoam, canFly, bite, ready, spin, stage, look });
  }

  if (typeof module === 'object' && module.exports) module.exports = { make, pick, WORD, NAME, SCALE, PEL_STAGE };
  if (top) top.PET_MASCOT = make(top);
})(typeof window !== 'undefined' ? window : null);
