/* 寵物換鵜鶘第 4 步:走動那隻接鵜鶘(js/pet-roam2.js、js/pet-roam2-util.js、js/pet-roam.js;含飛行組)。
   用法:node tools/test_pet_roam_pelican.js
   1. 開關關(沒載 js/pet-mascot.js,或載了但 PET_PELICAN 不是 true、頁面上也有 PelicanArt):跟改之前那版(tools/fixtures/pet_roam2_step3.js,a36cd06)
      用同一個種子跑 App、手機網站、窄網站、電腦版到處走九種頁面,每 100 毫秒的位置、姿勢、class、state、css 變數、計時器數、引擎拍數、
      量版面的次數、IntersectionObserver 與 MutationObserver 的數量逐字相同。
   2. 開關開:鵜鶘的圖、寬(App 與網站 1023 以下 120、App 橫放 80、電腦版到處走照 CFG.pelWide)、畫布 class pet-pelican(不是 is-pelican);
      選小雞照舊 96。
   3. 翻轉看 facing:鵜鶘原圖朝左,往右走才翻;小雞往左走才翻。走跑每一拍畫面位移 = onTick 回的 travel(腳不滑)。
   4. 不會飛的鵜鶘(canFly 假):不播起飛、飛、落地、試飛失敗,電腦版不到處走;會飛的鵜鶘(第九版)飛行成功率、停在空地的平均高度跟小雞接近(印數字)。
   5. 換主角中途不卡:走到一半、飛到一半、站在空地上、試飛失敗跳到一半、淡出中、連換 40 次,都落回地面、只留一個引擎、之後照常走。
   6. 畫面上只有一隻:寵物是鵜鶘時,品牌鵜鶘(canvas.is-pelican:首頁大圖、之後放進 main 的結算卡)在畫面上就淡出(電腦版到處走也是);
      小雞不算;開關關著不多看任何元素;從頁面拿掉的不再看(unobserve,審查 11/24)。
      電腦版到處走時這樣淡出,卡片裡那隻不藏(html 拿掉 pet-roam2-wide):首頁大圖一直在畫面上也看得到寵物(審查第 2 輪 11/24)。
   7. js/pet-roam.js(PET_ROAM_V2 關著時的舊走法):開關關照舊 48、往左翻;鵜鶘 60、往右翻、換主角重開。
   8. 快取混版(舊的 app-shell.js 沒載 pet-roam2-util.js):補載 util 與自己各一次,不會一直補。
   假瀏覽器在 tools/pet_roam_sim.js。 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { REPO, ROAM, ROAM_ONLY, ZONES, ART, PEL, sim, site, WHITE, nodeLoad } = require('./pet_roam_sim.js');

let pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; return; }
  fail++;
  console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 600) : ''));
}
function run(name, f) { try { f(); } catch (e) { fail++; console.log('FAIL ' + name + ' 丟錯: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); } }
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const OLD = read('tools/fixtures/pet_roam2_step3.js');
const CFG = nodeLoad(ROAM).CFG;
const PELICAN = { flag: true, kind: 'pelican' }, CHICK = { flag: true, kind: 'chick' };
const APP = { app: true, htmlClass: ['app-shell', 'has-tabbar', 'is-tab-root'] };
const barOf = (name, W) => (name === 'index' || (name === 'learn' && W < 1920) ? 15 : 0);
/* 一頁:o.name 頁名、W×H、app、zones、bar、mascot、seed;build 照 site() 的版型(extra(add, pg) 可以多放東西) */
function page(o) {
  const W = o.W, H = o.H || 800, bar = o.app ? 0 : (o.bar !== undefined ? o.bar : barOf(o.name, W));
  const build = (add, body) => { const pg = site(o.siteName || o.name, W - bar, H)(add, body); if (o.extra) o.extra(add, pg); return pg; };
  return sim(Object.assign({ src: o.src || ROAM, zones: o.app || o.zones === false ? null : ZONES, size: 'real', W, H, bar, page: o.name + '.html', build, seed: o.seed || 1 },
    o.app ? APP : {}, o.app && o.root === false ? { htmlClass: ['app-shell', 'has-tabbar'] } : {}, o.mascot ? { mascot: o.mascot } : {}, o.log ? { log: true } : {}));
}

/* ---------- 1. 開關關:跟改之前那版逐字相同 ---------- */
const snap = (P) => [P.trace(), P.cv.className, P.html.className, JSON.stringify(P.R()), JSON.stringify(P.html.vars), P.pending(), P.anim.ticks, P.anim.sizes.join(','),
  P.st.rects, P.st.qsaStar, P.ioSeen.length, P.muts.length, P.ios.length].join('|');
function script(P, wide) {
  const out = [], rec = (n) => { for (let i = 0; i < n; i++) { P.step(100); out.push(snap(P)); } };
  const hover = (on) => (P.btn.on[on ? 'pointerenter' : 'pointerleave'] || []).forEach((f) => f({ pointerType: 'mouse' }));
  rec(300);
  for (let y = 0; y <= 240; y += 30) { P.scroll(y); rec(1); }
  rec(100);
  P.ui.mood = 'hungry'; P.ui.hungry = true; P.change({}); rec(100);
  P.ui.mood = 'idle'; P.ui.hungry = false; P.change({}); rec(150);
  P.change({ sheet: true }); rec(20); P.change({ sheet: false }); rec(60);
  P.change({ fed: true }); rec(60);
  P.fireWin('pet:earn', { detail: { result: 'got' } }); rec(60);
  hover(true); rec(20); hover(false); rec(80);
  P.fireDoc('pointermove', { clientX: 300, clientY: 400, pointerType: 'mouse' }); P.fireDoc('keydown', { key: 'a' }); rec(60);
  P.scroll(900); rec(5); P.ios.forEach((f) => f([])); rec(40); P.scroll(0); rec(5); P.ios.forEach((f) => f([])); rec(150);
  P.ui.roam = false; P.change({}); rec(40); P.ui.roam = true; P.change({}); rec(100);
  if (wide) { const W0 = P.st.W + P.st.bar; P.resize(1000); rec(60); P.resize(W0); rec(200); }
  return out;
}
const CASES = [
  { name: 'learn', W: 375, H: 812, app: true, tag: 'App 375 學習' },
  { name: 'grammar', siteName: 'learn', W: 375, H: 812, app: true, root: false, tag: 'App 375 練習頁' },
  { name: 'index', W: 375, H: 812, tag: '網站 375 首頁' },
  { name: 'review', W: 800, H: 900, tag: '網站 800 複習' },
  { name: 'learn', W: 1000, H: 800, tag: '網站 1000 學習' },
  { name: 'learn', W: 1280, H: 800, tag: '電腦版 1280 學習', wide: true },
  { name: 'drill', W: 1366, H: 768, tag: '電腦版 1366 刷題', wide: true },
  { name: 'index', W: 1440, H: 900, tag: '電腦版 1440 首頁', wide: true },
  { name: 'me', W: 1920, H: 1080, tag: '電腦版 1920 我的', wide: true },
];
run('開關關:跟改之前那版(a36cd06)用同一個種子跑,每 100 毫秒的畫面、state、計時器、量版面的次數都一樣', () => {
  ok(OLD.indexOf('flyFrames(groundLine() - g.feet)') > 0 && OLD.indexOf('PET_MASCOT') < 0, '基準是改之前那版(還沒有鵜鶘)');
  for (const c of CASES) for (const seed of [3, 4]) {
    const a = script(page(Object.assign({}, c, { src: OLD, seed })), c.wide);
    for (const [how, m] of [['沒載 pet-mascot.js', null], ['PET_PELICAN 關著、頁面上有 PelicanArt', { flag: false, kind: 'pelican' }]]) {
      const b = script(page(Object.assign({}, c, { seed, mascot: m })), c.wide);
      const i = a.findIndex((v, k) => v !== b[k]), moved = new Set(a.map((v) => v.split('|')[0])).size;
      ok(i < 0 && a.length === b.length && (c.root === false || moved > 20), c.tag + ' #' + seed + '(' + how + '):' + a.length + ' 格完全一樣', i < 0 ? { moved } : { at: i, old: a[i], now: b[i] });
    }
  }
});

/* ---------- 2. 開關開:畫哪一隻、多寬、畫布 class ---------- */
run('開關開:鵜鶘 120(App、網站 1023 以下)、App 橫放 80、框高 103;畫布 pet-pelican;選小雞照舊 96', () => {
  const art = (P) => [P.anim.art, P.R().size, P.R().boxH, P.cv.className.replace(' is-left', '')];   // is-left 是往左走(走的方向),不看
  const app = page({ name: 'learn', W: 375, H: 812, app: true, mascot: PELICAN }); app.step(2000);
  ok(JSON.stringify(art(app)) === JSON.stringify(['PelicanArt', 120, 103, 'pet-roam2-cv pet-pelican']) && app.html.vars['--pet2-w'] === '120px', 'App 375:鵜鶘 120×103', art(app));
  const land = page({ name: 'grammar', siteName: 'learn', W: 932, H: 430, app: true, root: false, mascot: PELICAN }); land.step(2000);
  ok(land.R().size === 80 && land.R().boxH === 69, 'App 橫放 932×430:鵜鶘 80(小雞 64 的 1.25 倍)', land.R());
  const web = page({ name: 'review', W: 1000, H: 800, mascot: PELICAN }); web.step(2000);
  ok(web.R().size === 120 && web.R().wide === false, '網站 1000:120', web.R());
  const ch = page({ name: 'learn', W: 375, H: 812, app: true, mascot: CHICK }); ch.step(2000);
  ok(JSON.stringify(art(ch)) === JSON.stringify(['ChickArt', 96, 102, 'pet-roam2-cv']), '選小雞:小雞 96×102、沒有 pet-pelican', art(ch));
  const gone = page({ name: 'learn', W: 375, H: 812, app: true, mascot: { flag: true, kind: 'pelican', art: false } }); gone.step(2000);
  ok(gone.anim.art === 'ChickArt' && gone.R().size === 96, '選鵜鶘但頁面還沒有 PelicanArt:先畫小雞(載到了再換,見第 5 節)', art(gone));
  ok(!/is-pelican/.test(app.cv.className) && app.doc.querySelectorAll('canvas.is-pelican').length === 0, '走動那隻不用 is-pelican(品牌鵜鶘的選擇器抓不到自己)');
  for (const [W, S] of [[1920, 138], [1440, 138], [1439, 118], [1389, 118], [1388, 108], [1369, 108], [1368, 98], [1349, 98], [1348, 88], [1329, 88], [1328, 78], [1280, 78]]) {
    const P = page({ name: 'review', W, H: 800, mascot: PELICAN }); P.step(1500);
    ok(P.R().wide === true && P.R().size === S && P.R().boxH === Math.round(S * PEL.metrics.ground / PEL.metrics.width) && P.anim.sizes.join() === String(S), '電腦版 ' + W + ':鵜鶘 ' + S + '、引擎只開一次', { s: P.R(), sizes: P.anim.sizes });
  }
});

/* ---------- 3. 翻轉、走跑的位移 ---------- */
function walkLog(mascot, o) {
  const P = page(Object.assign({ name: 'learn', W: 375, H: 812, app: true, mascot, log: true }, o || {}));
  P.step(60000);
  return { P, log: P.anim.log.filter((l) => (l[0] === 'walk' || l[0] === 'run') && !l[5]) };
}
run('翻轉看 facing:鵜鶘(原圖朝左)往右走才翻、往左走不翻;小雞照舊往左走才翻', () => {
  for (const [tag, m, flipRight] of [['鵜鶘', PELICAN, true], ['小雞(開關開、選小雞)', CHICK, false], ['小雞(開關關)', null, false]]) {
    for (const o of [{}, { name: 'drill', app: false, W: 1000, H: 800 }]) {   // 刷題頁 1000:頁尾在上面,地面整條空著
      const { log } = walkLog(m, o), moving = log.filter((l) => Math.abs(l[3] - l[2]) > 0.01);
      const right = moving.filter((l) => l[3] > l[2]), left = moving.filter((l) => l[3] < l[2]);
      const flip = (l) => /scaleX\(-1\)/.test(l[6]);
      ok(right.length > 20 && left.length > 20, tag + (o.W ? ' 網站 1000' : ' App 375') + ':往右、往左都走過', { right: right.length, left: left.length });
      ok(right.every((l) => flip(l) === flipRight) && left.every((l) => flip(l) === !flipRight), tag + (o.W ? ' 網站 1000' : ' App 375') + ':' + (flipRight ? '往右翻、往左不翻' : '往左翻、往右不翻'),
        { badR: right.filter((l) => flip(l) !== flipRight).slice(0, 2), badL: left.filter((l) => flip(l) === flipRight).slice(0, 2) });
    }
  }
});
run('走跑每一拍畫面位移 = onTick 回的 travel(螢幕 px;鵜鶘 120 寬:走 4、跑 8,跟 96 寬的小雞一樣快)', () => {
  for (const [tag, m, S, A] of [['鵜鶘', PELICAN, 120, PEL], ['小雞', CHICK, 96, ART]]) {
    const { log, P } = walkLog(m);   // 走到邊夾住的那一拍會換姿勢(onTick 裡又跑一拍),walkLog 已經拿掉
    const want = { walk: A.travel.walk * S / A.metrics.width, run: A.travel.run * S / A.metrics.width };
    const bad = log.filter((l) => Math.abs(l[1] - want[l[0]]) > 1e-9 || Math.abs(Math.abs(l[3] - l[2]) - l[1]) > 1e-6);
    ok(log.length > 100 && !bad.length, tag + ':' + log.length + ' 拍走跑,位移都等於 travel(走 ' + want.walk + '、跑 ' + want.run + ')', bad.slice(0, 3));
    ok(P.anim.log.every((l) => l[4] === (m === PELICAN ? 'PelicanArt' : 'ChickArt')), tag + ':每一拍都是那一隻的引擎');
  }
});

/* ---------- 4. 會不會飛 ---------- */
const NOFLY = { flag: true, kind: 'pelican', art: { flyPlan: null } };
function poses(P, ms) { const seen = new Set(); for (let t = 0; t < ms; t += 50) { P.step(50); seen.add(P.anim.shown); seen.add(P.anim.pose); } return seen; }
run('不會飛的鵜鶘(canFly 假,例如沒有 flyPlan):不起飛、不飛、不試飛,電腦版不到處走,照 1023 以下在地面走', () => {
  const pm = page({ name: 'learn', W: 375, H: 812, app: true, mascot: NOFLY });
  ok(pm.anim.art === 'PelicanArt' && pm.win.PET_MASCOT.canFly(pm.win.PelicanArt) === false && pm.win.PET_MASCOT.canRoam(pm.win.PelicanArt) === true, '畫的是鵜鶘、能走、canFly 假');
  for (const [tag, o] of [['App 375', { name: 'learn', W: 375, H: 812, app: true }], ['網站 1000', { name: 'learn', W: 1000, H: 800 }], ['電腦版 1440', { name: 'learn', W: 1440, H: 900 }], ['電腦版 1920 我的', { name: 'me', W: 1920, H: 1080 }]]) {
    let flew = 0;
    for (const seed of [1, 2, 3, 4]) {
      const P = page(Object.assign({ mascot: NOFLY, seed }, o)), seen = poses(P, 120000);
      if (['takeoff', 'fly', 'land', 'flop'].some((p) => seen.has(p))) flew++;
      if (o.W >= 1024) ok(P.R().wide === false && !P.html.classList.contains('pet-roam2-wide') && P.R().size === 120 && P.R().ground === true, tag + ' #' + seed + ':不到處走、120、在地面', P.R());
    }
    ok(flew === 0, tag + ':4 個種子 2 分鐘都沒有起飛、飛、落地、試飛失敗', flew);
    let chick = 0;
    for (const seed of [1, 2, 3, 4]) { const seen = poses(page(Object.assign({ seed }, o)), 120000); if (['takeoff', 'fly', 'flop'].some((p) => seen.has(p))) chick++; }
    ok(chick > 0, tag + ':同樣的條件小雞有飛或試飛(這條檢查真的看得到飛)', chick);
  }
});
/* 電腦版到處走:每次往上飛(move 'fly')有沒有停到空地上、停在空地上時離地面多高;1023 以下只有試飛失敗(框高 102、103 放不進頂欄和標題之間) */
function flights(mascot, list, ms) {
  const r = { fly: 0, ok: 0, h: 0, n: 0, flop: 0, ticks: 0 };
  for (const o of list) {
    const P = page(Object.assign({ mascot }, o)), gl = (o.app ? o.H - 52 : o.H - 4);
    let inFly = false, prev = null;
    for (let t = 0; t < ms; t += 50) {
      P.step(50); r.ticks++;
      const s = P.R();
      if (P.anim.shown === 'flop' && prev !== 'flop') r.flop++;
      prev = P.anim.shown;
      if (s.move === 'fly' && !inFly) { inFly = true; r.fly++; }
      if (inFly && s.move !== 'fly') { inFly = false; if (!s.ground && s.zone && s.zone !== 'ground') r.ok++; }
      if (!s.ground && !s.move && !s.flying) { r.h += gl - P.box().b; r.n++; }
    }
  }
  return { flights: r.fly, landed: r.ok, rate: r.fly ? r.ok / r.fly : 0, avgH: r.n ? r.h / r.n : 0, air: r.n / r.ticks, flops: r.flop };
}
run('會飛的鵜鶘(第九版):電腦版到處走的飛行成功率、停在空地上的平均高度、離地的時間比例跟小雞接近;1023 以下兩隻都只有試飛失敗', () => {
  const WIDE = [];
  for (const name of ['index', 'learn', 'drill', 'review', 'me']) for (const [W, H] of [[1366, 768], [1440, 900], [1920, 1080]]) for (const seed of [1, 2]) WIDE.push({ name, W, H, seed });
  const c = flights(null, WIDE, 120000), p = flights(PELICAN, WIDE, 120000);
  const f = (q) => q.flights + ' 次、成功 ' + (q.rate * 100).toFixed(1) + '%、停在空地平均離地 ' + Math.round(q.avgH) + ' px、離地時間 ' + Math.round(q.air * 100) + '%';
  console.log('  電腦版 1366/1440/1920 五頁 × 2 種子 × 2 分鐘:小雞 ' + f(c) + ';鵜鶘 ' + f(p));
  ok(p.flights >= 0.8 * c.flights && p.flights <= 1.25 * c.flights, '飛的次數跟小雞接近(±20%)', { c: c.flights, p: p.flights });
  ok(p.rate >= 0.95 && Math.abs(p.rate - c.rate) <= 0.03, '飛行成功率 95% 以上、跟小雞差 3 個百分點以內', { c: c.rate, p: p.rate });
  ok(Math.abs(p.avgH - c.avgH) <= 0.1 * c.avgH && Math.abs(p.air - c.air) <= 0.08, '平均高度差 10% 以內、離地時間差 8 個百分點以內', { c, p });
  const NARROW = [];
  for (const name of ['learn', 'review', 'me', 'index']) for (const W of [800, 1000]) for (let seed = 1; seed <= 4; seed++) NARROW.push({ name, W, H: 900, seed });
  for (let seed = 1; seed <= 8; seed++) NARROW.push({ name: 'learn', W: 375, H: 812, app: true, seed });
  const cn = flights(null, NARROW, 20000), pn = flights(PELICAN, NARROW, 20000);
  console.log('  1023 以下(網站 800、1000 與 App 375,40 頁 × 20 秒):試飛失敗 小雞 ' + cn.flops + ' 次、鵜鶘 ' + pn.flops + ' 次;飛上站點 小雞 ' + Math.round(cn.air * 100) + '%、鵜鶘 ' + Math.round(pn.air * 100) + '% 的時間');
  ok(pn.flops > 0 && cn.flops > 0 && pn.air === 0 && cn.air === 0, '1023 以下:兩隻都會試飛失敗、都飛不上站點(放大以後的框放不進頂欄和標題之間)', { cn, pn });
});

/* ---------- 5. 換主角中途不卡 ---------- */
const settled = (P) => { const s = P.R(); return !s.flying && !s.move && (s.ground || (s.zone && s.zone !== 'ground')) && Math.abs(P.ty()[1]) < 0.01 === s.ground; };
function until(P, f, ms) { for (let t = 0; t < (ms || 60000); t += 50) { P.step(50); if (f(P.R())) return true; } return false; }
run('換主角:走到一半、飛到一半、站在空地上、試飛失敗跳到一半,都馬上落回地面、換圖換大小、只留一個引擎,之後照常走、照常飛', () => {
  // App:走到一半
  const A1 = page({ name: 'learn', W: 375, H: 812, app: true, mascot: CHICK, seed: 5 });
  const walking = until(A1, (s) => s.pose === 'walk');
  A1.setMascot('pelican');
  ok(walking && A1.anim.art === 'PelicanArt' && A1.R().size === 120 && A1.html.vars['--pet2-w'] === '120px' && A1.anim.live <= 1 && /pet-pelican/.test(A1.cv.className), 'App 走到一半換鵜鶘:120、只留一個引擎', { s: A1.R(), live: A1.anim.live });
  const x0 = A1.R().x; A1.step(15000);
  ok(A1.R().x !== x0 && A1.anim.live <= 1 && A1.R().ground, 'App 換完 15 秒內照常走', A1.R());
  A1.setMascot('chick');
  ok(A1.anim.art === 'ChickArt' && A1.R().size === 96 && !/pet-pelican/.test(A1.cv.className) && A1.anim.live <= 1, '換回小雞:96、拿掉 pet-pelican', A1.R());
  // App:試飛失敗跳到一半(5% 的機率,找一個跳得到的種子)
  let A2 = null, jumping = false;
  for (let seed = 1; seed <= 12 && !jumping; seed++) { A2 = page({ name: 'learn', W: 375, H: 812, app: true, mascot: CHICK, seed }); jumping = until(A2, () => A2.ty()[1] < -10, 90000); }
  A2.setMascot('pelican');
  ok(jumping && A2.ty()[1] === 0 && A2.R().ground && !A2.R().move, '試飛失敗跳到一半換主角:回到地面(y 0)', { jumping, y: A2.ty(), s: A2.R() });
  // 電腦版:飛到一半、站在空地上
  for (const seed of [1, 2, 3]) {
    const W = page({ name: 'learn', W: 1440, H: 900, mascot: CHICK, seed });
    const mid = until(W, (s) => s.move === 'fly' && s.flying);
    W.setMascot('pelican');
    const s = W.R();
    ok(mid && s.ground && !s.flying && !s.move && W.ty()[1] === 0 && s.size === 138 && W.anim.live <= 1, '電腦版 1440 #' + seed + ' 飛到一半換鵜鶘:馬上在地面、138、一個引擎', { mid, s, y: W.ty() });
    ok(until(W, (q) => !q.ground && q.zone && q.zone !== 'ground' && !q.move, 30000), '電腦版 1440 #' + seed + ':換完以後照常飛上空地', W.R());
    W.setMascot('chick');
    ok(W.R().ground && W.R().size === 110 && W.anim.art === 'ChickArt', '電腦版 1440 #' + seed + ' 站在空地上換回小雞:回地面、110', W.R());
    ok(until(W, (q) => !q.ground && !q.move, 30000), '電腦版 1440 #' + seed + ':換回小雞以後照常飛上空地', W.R());
  }
  // 換成不會飛的鵜鶘:電腦版到處走關掉
  const N = page({ name: 'learn', W: 1440, H: 900, mascot: { flag: true, kind: 'chick', art: { flyPlan: null } }, seed: 2 });
  until(N, (s) => !s.ground && !s.move);
  N.setMascot('pelican');
  ok(N.R().wide === false && N.R().ground && N.R().size === 120 && !N.html.classList.contains('pet-roam2-wide'), '電腦版站在空地上換成不會飛的鵜鶘:回地面、不到處走、120', N.R());
  N.setMascot('chick'); N.step(3000);
  ok(N.R().wide === true && N.R().size === 110 && N.html.classList.contains('pet-roam2-wide'), '換回小雞:又到處走、110', N.R());
});
run('換主角:淡出中換(卡片在畫面上)照樣淡出、引擎停著;連換 40 次(走、飛、站著時隨機)同時最多一個引擎、不卡在半空', () => {
  const F = page({ name: 'me', W: 375, H: 812, app: true, mascot: CHICK, seed: 2 });
  F.step(2000);
  const card = F.html.all().find((e) => e.classList.contains('pet-card'));
  card.box = [16, 300, 359, 400]; F.ios.forEach((f) => f([])); F.step(500);
  const t0 = F.anim.ticks;
  F.setMascot('pelican'); F.step(3000);
  ok(F.R().faded && F.anim.art === 'PelicanArt' && F.anim.ticks - t0 <= 1, '淡出中換鵜鶘:還是淡出、新引擎畫完第一格就停(之後沒有跑)', { s: F.R(), ticks: F.anim.ticks - t0 });
  card.box = [16, 3000, 359, 3100]; F.ios.forEach((f) => f([])); F.step(3000);
  ok(!F.R().faded && F.anim.ticks > t0, '卡片離開畫面:鵜鶘出來走', F.R());
  for (const [tag, o] of [['App 375', { name: 'learn', W: 375, H: 812, app: true }], ['電腦版 1440', { name: 'learn', W: 1440, H: 900 }], ['網站 1000', { name: 'learn', W: 1000, H: 800 }]]) {
    for (const seed of [1, 2]) {
      const P = page(Object.assign({ mascot: CHICK, seed }, o));
      let maxLive = 0, k = 'chick';
      for (let i = 0; i < 40; i++) { P.step(300 + ((i * 677) % 2300)); k = k === 'chick' ? 'pelican' : 'chick'; P.setMascot(k); maxLive = Math.max(maxLive, P.anim.live); ok(P.R().ground && !P.R().flying, tag + ' #' + seed + ' 第 ' + i + ' 次換完在地面', P.R()); }
      const s0 = P.anim.ticks; P.step(10000);
      ok(maxLive <= 1 && P.anim.live <= 1 && P.anim.ticks > s0 && P.anim.art === (k === 'pelican' ? 'PelicanArt' : 'ChickArt'), tag + ' #' + seed + ':連換 40 次同時最多一個引擎,之後照常動', { maxLive, live: P.anim.live, ticks: P.anim.ticks - s0 });
      ok(until(P, () => settled(P), 20000), tag + ' #' + seed + ':之後停得下來(在地面或空地上,不在半空)', P.R());
    }
  }
});

/* ---------- 6. 畫面上只有一隻:品牌鵜鶘 ---------- */
/* 首頁大圖(main 外面,載入時就在);寵物卡移到下面,這裡只看大圖 */
const hero = (W) => (add, pg) => { if (pg.card) pg.card.box = [pg.L, 2400, pg.R, 2504]; add(null, 'canvas', { cls: 'hero-chick is-pelican', box: [Math.round(W / 2), 70, Math.round(W / 2) + 220, 276] }); };
run('品牌鵜鶘:首頁大圖在畫面上時走動的鵜鶘淡出(電腦版到處走也是),捲走以後出來;小雞不淡出;開關關著不看大圖', () => {
  for (const [tag, o] of [['電腦版 1440 首頁', { name: 'index', W: 1440, H: 900 }], ['網站 375 首頁', { name: 'index', W: 375, H: 812 }], ['App 375 首頁', { name: 'index', W: 375, H: 812, app: true }]]) {
    const P = page(Object.assign({ mascot: PELICAN, extra: hero(o.W) }, o));
    P.step(1500);
    const h = P.html.all().find((e) => e.classList.contains('hero-chick'));
    ok(P.ioSeen.includes(h), tag + ':大圖交給 IntersectionObserver 看');
    const nest = () => P.html.classList.contains('pet-roam2-wide'), big = o.W >= 1024;   // 電腦版到處走:有這個 class 時卡片裡那隻藏起來(空窩)
    ok(P.R().faded === true && P.layer.classList.contains('is-faded'), tag + ':大圖在畫面上,走動的鵜鶘淡出', P.R());
    ok(!nest(), tag + ':走動那隻因為大圖淡出:卡片裡那隻不藏(html 沒有 pet-roam2-wide)', P.html.className);
    P.scroll(700); P.step(1000);
    ok(P.R().faded === false && nest() === big, tag + ':捲到大圖看不到,鵜鶘出來' + (big ? '、卡片裡那隻又藏起來' : ''), [P.R(), P.html.className]);
    P.scroll(0); P.step(1000);
    ok(P.R().faded === true && !nest(), tag + ':捲回來又淡出、卡片裡那隻不藏', P.R());
    P.setMascot('chick'); P.step(1000);
    ok(P.R().faded === false && nest() === big, tag + ':換成小雞(不同的兩隻可以同框):不淡出' + (big ? '、照舊只留走動那隻' : ''), [P.R(), P.html.className]);
    P.setMascot('pelican'); P.step(1000);
    ok(P.R().faded === true && !nest(), tag + ':換回鵜鶘:淡出、卡片裡那隻不藏', P.R());
    const off = page(Object.assign({ mascot: { flag: false, kind: 'pelican' }, extra: hero(o.W) }, o));
    off.step(1500);
    ok(off.R().faded === false && !off.ioSeen.includes(off.html.all().find((e) => e.classList.contains('hero-chick'))), tag + ':開關關(小雞):不淡出、不看大圖', off.R());
  }
});
/* 審查(11/24,high):電腦版首頁大圖一直在畫面上、頁面不能捲,走動的鵜鶘一直淡出、卡片裡那隻又藏成空窩,整隻寵物看不到 */
run('品牌鵜鶘:電腦版首頁(1280×900、1440×900)大圖和寵物卡都在畫面上、不捲:45 秒內每 100 毫秒都看得到一隻寵物(走動那隻淡出時卡片裡那隻不藏);小雞照舊只留走動那隻', () => {
  const heroOnly = (W) => (add) => { add(null, 'canvas', { cls: 'hero-chick is-pelican', box: [Math.round(W / 2), 70, Math.round(W / 2) + 220, 276] }); };
  for (const W of [1280, 1440]) for (const seed of [1, 2]) {
    const tag = '電腦版 ' + W + ' 首頁 #' + seed;
    const P = page({ name: 'index', W, H: 900, seed, mascot: PELICAN, extra: heroOnly(W) });
    const nest = () => P.html.classList.contains('pet-roam2-wide');
    let lost = 0, cardShown = 0;
    for (let i = 0; i < 450; i++) { P.step(100); if (P.R().faded && nest()) lost++; if (!nest()) cardShown++; }
    ok(P.page.card && P.R().wide === true && lost === 0, tag + ':沒有一刻兩隻都看不到(走動那隻淡出、卡片又是空窩)', { lost, R: P.R() });
    ok(P.R().faded === true && cardShown >= 440, tag + ':走動那隻淡出,卡片裡的鵜鶘一直畫著', { cardShown, R: P.R() });
    P.setMascot('chick'); P.step(1500);
    ok(P.R().faded === false && nest(), tag + ':換成小雞:走動那隻出來、卡片裡那隻照舊藏起來', [P.R(), P.html.className]);
    P.setMascot('pelican'); P.step(1500);
    ok(P.R().faded === true && !nest(), tag + ':換回鵜鶘:走動那隻淡出、卡片裡那隻出來', [P.R(), P.html.className]);
  }
});
run('品牌鵜鶘:之後放進 main 的結算卡(MutationObserver 看 main)交給同一個 IntersectionObserver,在畫面上就淡出;練習頁靜止的鵜鶘也是', () => {
  for (const [tag, o] of [['App 375 練習頁', { name: 'grammar', siteName: 'learn', W: 375, H: 812, app: true, root: false }], ['App 375 學習', { name: 'learn', W: 375, H: 812, app: true }], ['網站 1000 複習', { name: 'review', W: 1000, H: 800 }], ['電腦版 1440 學習', { name: 'learn', W: 1440, H: 900 }]]) {
    const P = page(Object.assign({ mascot: PELICAN }, o));
    P.step(1500);
    const main = P.page.main, mo = P.muts.filter((m) => m.t === main);
    ok(mo.length === 1, tag + ':有一個 MutationObserver 看 main', mo.length);
    ok(P.R().faded === false, tag + ':還沒有結算卡,不淡出', P.R());
    const card = P.add(main, 'section', { cls: 'result-card', box: [20, 120, o.W - 20, 500], style: WHITE });
    const cv = P.add(card, 'canvas', { cls: 'result-chick is-pelican', box: [100, 140, 280, 308] });
    mo.forEach((m) => m.cb([{ type: 'childList', target: main, addedNodes: [card] }]));
    ok(P.ioSeen.includes(cv), tag + ':結算卡裡的鵜鶘交給 IntersectionObserver');
    P.ios.forEach((f) => f([])); P.step(300);
    ok(P.R().faded === true, tag + ':結算卡在畫面上:淡出', P.R());
    cv.box = [100, 3000, 280, 3168]; P.ios.forEach((f) => f([])); P.step(300);
    ok(P.R().faded === false, tag + ':結算卡捲出去:出來', P.R());
    const late = P.add(main, 'canvas', { cls: 'ui-empty-art', box: [100, 200, 220, 312] });
    mo.forEach((m) => m.cb([{ type: 'childList', target: main, addedNodes: [late] }]));
    ok(!P.ioSeen.includes(late), tag + ':還不是鵜鶘的畫布不看');
    late.classList.add('is-pelican');
    mo.forEach((m) => m.cb([{ type: 'attributes', target: late }]));
    P.ios.forEach((f) => f([])); P.step(300);
    ok(P.ioSeen.includes(late) && P.R().faded === true, tag + ':之後才加上 is-pelican(圖載到了):也看、淡出', P.R());
  }
  const off = page({ name: 'learn', W: 375, H: 812, app: true, mascot: { flag: false, kind: 'pelican' } });
  const old = page({ name: 'learn', W: 375, H: 812, app: true, src: OLD });
  ok(off.muts.length === old.muts.length && off.ioSeen.length === old.ioSeen.length && !off.muts.some((m) => m.t === off.page.main), '開關關:MutationObserver、IntersectionObserver 看的東西跟改之前一樣多,不看 main', { off: [off.muts.length, off.ioSeen.length], old: [old.muts.length, old.ioSeen.length] });
});
/* 審查(11/24,low):結算卡的畫布從頁面拿掉時沒有 unobserve,App 練習頁同一頁做很多輪時舊的畫布一直留在記憶體(2 倍像素 200 px 一張約 0.6 MB) */
run('品牌鵜鶘:從頁面拿掉的(結算卡、直接拿掉的畫布)不再看(unobserve);移到別處、還在頁面上的照樣看;之後再放進來又看;拿掉以後不影響淡出', () => {
  const P = page({ name: 'grammar', siteName: 'learn', W: 375, H: 812, app: true, root: false, mascot: PELICAN });
  P.step(1500);
  const main = P.page.main, mo = P.muts.filter((m) => m.t === main), rec = (o) => mo.forEach((m) => m.cb([Object.assign({ type: 'childList', target: main, addedNodes: [], removedNodes: [] }, o)]));
  const pull = (n) => { main.kids.splice(main.kids.indexOf(n), 1); n.parentElement = null; n.isConnected = false; };
  const card = P.add(main, 'section', { cls: 'result-card', box: [20, 120, 355, 500], style: WHITE });
  const cv = P.add(card, 'canvas', { cls: 'result-chick is-pelican', box: [100, 140, 280, 308] });
  rec({ addedNodes: [card] });
  P.ios.forEach((f) => f([])); P.step(300);
  ok(P.ioSeen.includes(cv) && P.R().faded === true, '結算卡放進來:看、淡出', P.R());
  rec({ removedNodes: [card], addedNodes: [card] });
  ok(!P.ioOff.includes(cv), '同一筆裡拿掉又放回(移動):還在頁面上,照樣看');
  pull(card); rec({ removedNodes: [card] });
  ok(P.ioOff.includes(cv), '結算卡拿掉:裡面的鵜鶘不再看', P.ioOff.length);
  P.ios.forEach((f) => f([])); P.step(300);
  ok(P.R().faded === false, '結算卡拿掉:走動的鵜鶘出來', P.R());
  const bare = P.add(main, 'canvas', { cls: 'ui-empty-art is-pelican', box: [100, 3000, 220, 3112] });
  rec({ addedNodes: [bare] });
  pull(bare); rec({ removedNodes: [bare] });
  ok(P.ioOff.includes(bare), '直接拿掉的鵜鶘畫布也不再看');
  const seen0 = P.ioSeen.filter((x) => x === cv).length;
  card.isConnected = true; main.append(card); rec({ addedNodes: [card] });
  P.ios.forEach((f) => f([])); P.step(300);
  ok(P.ioSeen.filter((x) => x === cv).length === seen0 + 1 && P.R().faded === true, '再放進來:又看、淡出', P.R());
  const off = page({ name: 'grammar', siteName: 'learn', W: 375, H: 812, app: true, root: false, mascot: { flag: false, kind: 'pelican' } });
  off.step(500);
  ok(off.ioOff.length === 0 && !off.muts.some((m) => m.t === off.page.main), '開關關:不看 main,也不會 unobserve 任何東西');
});

/* ---------- 7. js/pet-roam.js(舊的分頁列走法) ---------- */
function oldRoam(o) {
  const els = [], calls = [], subs = [];
  class E {
    constructor(tag, a) { this.tag = tag; this.attrs = Object.assign({}, a || {}); this.cls = new Set(String(this.attrs.class || '').split(/\s+/).filter(Boolean)); this.style = {}; this.on = {}; this.kids = []; this.clientWidth = 375; els.push(this);
      const self = this; this.classList = { add: (c) => self.cls.add(c), remove: (c) => self.cls.delete(c), contains: (c) => self.cls.has(c), toggle: (c, on) => (on ? self.cls.add(c) : self.cls.delete(c)) }; }
    append(...n) { this.kids.push(...n); }
    before() {}
    addEventListener(t, f) { (this.on[t] = this.on[t] || []).push(f); }
    matches() { return false; }
    setAttribute(k, v) { this.attrs[k] = v; }
  }
  const html = new E('html', { class: 'app-shell' }), bar = new E('nav', { class: 'app-tabbar' });
  const doc = { readyState: 'complete', documentElement: html, querySelector: (s) => (s === '.app-tabbar' ? bar : null), addEventListener() {} };
  const view = () => Object.assign({ on: true, status: { hungry: false } }, o.flag ? { mascot: o.kind } : {});
  let seq = 0.1;
  const win = { document: doc, console, Math: Object.assign(Object.create(Math), { random: () => (seq = (seq + 0.37) % 1) }), JSON, Object, Array, Number, String,
    requestAnimationFrame: () => 0, addEventListener() {}, h: (tag, a) => new E(tag, a) };
  win.PET_UI = { reduced: false, mood: () => 'idle', label: () => '小黃', view, openSheet() {}, onChange: (f) => { subs.push(f); f(view(), {}); },
    chick: (cv, size, onTick, opt, art) => { const c = { args: [size, opt, art && art.name], onTick, destroyed: false, setBase() {}, play() {}, hold() {}, destroy() { c.destroyed = true; } }; calls.push(c); return c; } };
  win.ChickArt = Object.assign({}, ART, { name: 'ChickArt' });
  win.window = win; vm.createContext(win);
  if (o.mascot) { win.PET_PELICAN = o.flag === true; win.PelicanArt = Object.assign({}, PEL, { name: 'PelicanArt', animate() {} }); vm.runInContext(read('js/pet-mascot.js'), win); }
  vm.runInContext(read('js/pet-roam.js'), win);
  const cv = els.find((e) => e.cls.has('pet-roam-cv')), btn = els.find((e) => e.cls.has('pet-roamer'));
  const walkTo = (d) => { const c = calls[calls.length - 1]; for (let i = 0; i < 400; i++) { const x0 = btn.style.transform; c.onTick({ pose: 'walk', travel: 2 }); const x1 = btn.style.transform; if (x0 !== x1 && (parseFloat(x1.slice(11)) - parseFloat(x0.slice(11))) * d > 0) return cv.cls.has('is-left'); } return null; };
  return { calls, cv, btn, walkTo, change: (k) => { o.kind = k; subs.forEach((f) => f(view(), {})); } };
}
run('js/pet-roam.js:開關關照舊(48、小雞、往左翻);鵜鶘 60、往右走才翻;換主角收掉舊的重開', () => {
  for (const [tag, o] of [['沒載 pet-mascot.js', {}], ['開關關', { mascot: true, flag: false, kind: 'pelican' }]]) {
    const R = oldRoam(o);
    ok(R.calls.length === 1 && JSON.stringify(R.calls[0].args) === JSON.stringify([48, undefined, undefined]) && R.cv.style.bottom === (-(48 * 280 / 240) * 26 / 280).toFixed(1) + 'px', tag + ':chick(cv, 48, onTick)、腳底下那一段照小雞', { args: R.calls[0].args, bottom: R.cv.style.bottom });
    ok(R.walkTo(-1) === true && R.walkTo(1) === false, tag + ':往左走翻、往右走不翻');
  }
  const P = oldRoam({ mascot: true, flag: true, kind: 'pelican' });
  ok(JSON.stringify(P.calls[0].args) === JSON.stringify([60, undefined, 'PelicanArt']) && P.cv.style.bottom === (-(60 * 280 / 300) * 22 / 280).toFixed(1) + 'px', '鵜鶘:chick(cv, 60, onTick, undefined, PelicanArt)、腳底下那一段照鵜鶘', { args: P.calls[0].args, bottom: P.cv.style.bottom });
  ok(P.walkTo(1) === true && P.walkTo(-1) === false, '鵜鶘:往右走翻、往左走不翻');
  P.change('chick');
  ok(P.calls.length === 2 && P.calls[0].destroyed && JSON.stringify(P.calls[1].args) === JSON.stringify([48, undefined, undefined]) && P.walkTo(-1) === true, '換成小雞:舊的收掉、48 重開、往左翻');
});

/* ---------- 8. 快取混版:舊的 app-shell.js 只載 pet-roam2.js、沒載 pet-roam2-util.js(審查 11/24,low:以前整隻走動的都不出現) ---------- */
run('快取混版:沒有 pet-roam2-util.js 時補載同資料夾的 util 與自己各一次(async=false 照順序,第二次帶 data-again);第二次還是沒有、讀不到自己的網址時不再補、不動作', () => {
  const mk = (cur) => {
    const added = [];
    const el = (tag) => ({ tagName: tag.toUpperCase(), attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, hasAttribute(k) { return k in this.attrs; } });
    const doc = { currentScript: cur, createElement: el, head: { appendChild: (s) => { added.push(s); return s; } }, readyState: 'complete', querySelector: () => null, querySelectorAll: () => [] };
    const win = { document: doc, console };
    win.window = win;
    vm.createContext(win);
    vm.runInContext(ROAM_ONLY, win, { filename: 'pet-roam2.js' });
    return { win, added: added.map((s) => [s.src, s.async, 'data-again' in s.attrs]) };
  };
  const cur = (src, again) => ({ src, hasAttribute: (k) => k === 'data-again' && !!again });
  const a = mk(cur('https://x/ja/js/pet-roam2.js'));
  ok(JSON.stringify(a.added) === JSON.stringify([['https://x/ja/js/pet-roam2-util.js', false, false], ['https://x/ja/js/pet-roam2.js', false, true]]) && !a.win.PET_ROAM2, '補載 util 和自己(第二次帶 data-again)', a.added);
  const b = mk(cur('https://x/js/pet-roam2.js', true));
  ok(b.added.length === 0 && !b.win.PET_ROAM2, '第二次(data-again)還是沒有 util:不再補、不動作', b.added);
  const c = mk(undefined);
  ok(c.added.length === 0 && !c.win.PET_ROAM2, '讀不到自己的網址:不補、不動作', c.added);
  /* 補載的第二次照樣開始走:util 先跑完再跑自己 */
  const P = page({ name: 'learn', W: 375, H: 812, app: true });
  ok(!!P.R() && P.R().size > 0, 'util 在的時候照常開始(對照)');
});

/* ---------- 原始碼 ---------- */
run('原始碼:pet-roam2.js 800 行以內;flyFrames 一律傳那一隻的 flyPlan;品牌鵜鶘的選擇器抓不到自己', () => {
  const n = ROAM_ONLY.split('\n').length;
  ok(n <= 800, 'js/pet-roam2.js 800 行以內', n);
  console.log('  js/pet-roam2.js:' + n + ' 行');
  const code = ROAM_ONLY.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
  const calls = code.split('\n').filter((l) => /flyFrames\(/.test(l));
  ok(calls.length >= 4 && calls.every((l) => (l.match(/flyFrames\(/g) || []).length === (l.match(/flyFrames\([^;]*?A\.flyPlan/g) || []).length), 'flyFrames 每一次呼叫都傳 A.flyPlan', calls.map((l) => l.trim().slice(0, 90)));
  ok(/const BRAND = 'canvas\.is-pelican'/.test(code) && /'pet-pelican'/.test(code) && !/classList\.(add|toggle)\('is-pelican'/.test(code), '品牌是 canvas.is-pelican,自己用 pet-pelican');
  ok(!/ChickArt\.flyPlan/.test(read('js/pet-roam2-util.js')), 'pet-roam2-util.js 不再自己去拿 ChickArt.flyPlan');
});

console.log((fail ? 'FAILED' : 'OK') + ' pet-roam pelican:' + pass + ' 通過,' + fail + ' 失敗');
process.exit(fail ? 1 : 0);
