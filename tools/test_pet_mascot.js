/* 寵物換鵜鶘的吉祥物(js/pet-mascot.js)與它周邊的約定。
   用法:node tools/test_pet_mascot.js
   - 純計算:kindOf(mascot 鍵的值)、word、scale、artOf(鵜鶘缺寵物要的姿勢或欄位時退回小雞,不看 version)、canRoam、canFly、
     bite、ready、spin、stage(餵食舞台的位置,跟 css 對齊)、look、還沒載 pelican-art.js 時只請載一次。
   - 開關 PET_PELICAN 只認 === true;關著時一律小雞。
   - 讀寫:pet-store.js 用字面 store.set('mascot'(搬家測試會掃);pet-mascot.js、pet-ui-set.js 不碰任何儲存。
   載入真的 js/chick-art.js、js/pelican-art.js(這一版的鵜鶘還沒有寵物要的姿勢,用來驗退回小雞),另配一隻姿勢與欄位齊全的假鵜鶘。 */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const SRC = { mascot: read('js/pet-mascot.js'), chick: read('js/chick-art.js'), pelican: read('js/pelican-art.js'), set: read('js/pet-ui-set.js'),
  store: read('js/pet-store.js'), ui: read('js/pet-ui.js'), config: read('js/pet-config.js'), css: read('css/style.css').replace(/\r\n/g, '\n') };
const J = (x) => JSON.stringify(x);

/* 一個頁面:真的小雞與(這一版的)真鵜鶘;pel 'stub' 換成齊全的假鵜鶘(over 可以拿掉或改欄位),pel null 是沒載鵜鶘 */
function page(flag, pel, over, extra) {
  const ctx = { console, document: { createElement: () => ({ getContext: () => null }) }, matchMedia: () => ({ matches: false }), Promise };
  ctx.window = ctx;
  if (flag !== undefined) ctx.PET_PELICAN = flag;
  vm.createContext(ctx);
  vm.runInContext(SRC.chick, ctx);
  if (pel === 'real') vm.runInContext(SRC.pelican, ctx);
  if (pel === 'stub') ctx.PelicanArt = stub(over);
  Object.assign(ctx, extra || {});
  vm.runInContext(SRC.mascot, ctx);
  return ctx;
}
function stub(over) {
  const n = { idle: 8, happy: 14, sleep: 7, hungry: 8, eat: 8, nope: 6, walk: 8, run: 6 };
  const A = {
    poses: Object.keys(n), metrics: { width: 300, height: 280, ground: 258 }, version: 1,
    frameCount: (p) => n[p] || 0, holds: (p) => (n[p] ? Array(n[p]).fill(1) : []),
    calm: { idle: 0, happy: 13, sleep: 3, hungry: 0, eat: 3, nope: 5, walk: 0, run: 1 }, fps: { idle: 5, happy: 8, sleep: 3, hungry: 4, eat: 8, nope: 8, walk: 8, run: 12 },
    facing: 'left', travel: { walk: 10, run: 20, fly: 0 },
    cues: { eat: { ready: 0, bite: [3, 5], tip: [42, 250] }, happy: { land: 9, spin: 4 } },
    animate() { return {}; }, drawFrame() {},
  };
  (over || ((a) => a))(A, n);
  return A;
}

const T = {};
T['kindOf:開關開時只有 { k: chick } 是小雞;沒有、null、不是物件、陣列、k 不認得(以後的新版寫了第三種)都當鵜鶘'] = () => {
  const M = page(true).PET_MASCOT;
  const cases = [[undefined, 'pelican'], [null, 'pelican'], ['chick', 'pelican'], [['chick'], 'pelican'], [{}, 'pelican'], [{ k: 'dragon' }, 'pelican'],
    [{ k: 'CHICK' }, 'pelican'], [{ k: 'pelican', at: 1 }, 'pelican'], [{ k: 'chick', at: 1 }, 'chick'], [{ k: 'chick' }, 'chick'], [5, 'pelican']];
  const bad = cases.filter(([raw, want]) => M.kindOf(raw) !== want);
  return { ok: !bad.length, detail: J(bad) };
};
T['開關只認 === true:false、沒設、字串 "true"、1 都算關,kindOf 一律小雞、look 畫小雞'] = () => {
  const bad = [];
  for (const flag of [false, undefined, 'true', 1, null]) {
    const ctx = page(flag, 'stub'), M = ctx.PET_MASCOT;
    const l = M.look({ mascot: 'pelican' });
    if (M.on !== false || M.kindOf({ k: 'pelican' }) !== 'chick' || M.kindOf(undefined) !== 'chick' || l.art !== ctx.ChickArt || l.who !== 'chick' || l.word !== '小雞' || l.scale !== 1 || l.stage !== null) bad.push(String(flag));
  }
  return { ok: !bad.length, detail: bad.join() };
};
T['word、scale:鵜鶘寬 1.25 倍、一樣高(跟兩張圖的 metrics 比例一致)'] = () => {
  const ctx = page(true, 'real'), M = ctx.PET_MASCOT, C = ctx.ChickArt.metrics, P = ctx.PelicanArt.metrics;
  const ratio = (P.width / P.height) / (C.width / C.height);
  const s = page(true, 'stub');
  return { ok: M.word('pelican') === '鵜鶘' && M.word('chick') === '小雞' && Math.abs(ratio - 1.25) < 1e-9 && s.PET_MASCOT.scale(s.PelicanArt) === 1.25 && M.scale(ctx.ChickArt) === 1 &&
    Math.round(120 * P.height / P.width) === Math.round(96 * C.height / C.width), detail: J({ ratio }) };
};
T['artOf:真的鵜鶘(第九版起)有寵物要的全部姿勢與欄位,開關開、選鵜鶘就用鵜鶘;選小雞、沒載鵜鶘都是小雞'] = () => {
  const ctx = page(true, 'real'), none = page(true, null);
  const missing = ['hungry', 'eat', 'nope', 'walk', 'run'].filter((p) => ctx.PelicanArt.poses.indexOf(p) < 0);
  return { ok: ctx.PET_MASCOT.artOf('pelican') === ctx.PelicanArt && none.PET_MASCOT.artOf('pelican') === none.ChickArt && ctx.PET_MASCOT.artOf('chick') === ctx.ChickArt && missing.length === 0,
    detail: '缺 ' + missing.join('、') };
};
T['artOf:姿勢與欄位齊全的鵜鶘才用鵜鶘;缺任何一個寵物姿勢或欄位、格號超出、嘴尖在畫布外都退回小雞(只換顯示)'] = () => {
  const ok0 = (() => { const c = page(true, 'stub'); return c.PET_MASCOT.artOf('pelican') === c.PelicanArt; })();
  const breaks = {};
  ['idle', 'happy', 'sleep', 'hungry', 'eat', 'nope', 'walk', 'run'].forEach((p) => { breaks['沒有 ' + p] = (A) => { A.poses = A.poses.filter((x) => x !== p); }; });
  Object.assign(breaks, {
    'eat 沒有 calm': (A) => { delete A.calm.eat; }, 'run 沒有 fps': (A) => { delete A.fps.run; }, 'holds 格數不對': (A, n) => { A.holds = (p) => Array((n[p] || 0) + (p === 'nope' ? 1 : 0)).fill(1); },
    '沒有 facing': (A) => { delete A.facing; }, 'facing 不認得': (A) => { A.facing = 'up'; }, '沒有 travel': (A) => { delete A.travel; }, 'travel.walk 是 0': (A) => { A.travel.walk = 0; },
    '沒有 cues': (A) => { delete A.cues; }, '沒有 cues.eat': (A) => { delete A.cues.eat; }, 'ready 超出': (A) => { A.cues.eat.ready = 8; }, 'bite 空的': (A) => { A.cues.eat.bite = []; },
    'bite 超出': (A) => { A.cues.eat.bite = [3, 9]; }, 'bite 不是整數': (A) => { A.cues.eat.bite = [3, 4.5]; }, 'tip 在畫布外': (A) => { A.cues.eat.tip = [-5, 250]; }, 'tip 壞形狀': (A) => { A.cues.eat.tip = [42]; },
    '沒有 cues.happy.spin': (A) => { delete A.cues.happy.spin; }, 'spin 超出': (A) => { A.cues.happy.spin = 14; }, '沒有 animate': (A) => { delete A.animate; }, '沒有 drawFrame': (A) => { delete A.drawFrame; },
    '沒有 metrics': (A) => { delete A.metrics; }, 'frameCount 丟錯': (A) => { A.frameCount = () => { throw new Error('x'); }; },
  });
  const bad = Object.entries(breaks).filter(([, f]) => { const c = page(true, 'stub', f); return c.PET_MASCOT.artOf('pelican') !== c.ChickArt; }).map(([k]) => k);
  return { ok: ok0 && !bad.length, detail: (ok0 ? '' : '齊全的也退回了 / ') + (bad.length ? '沒退回:' + bad.join('、') : Object.keys(breaks).length + ' 種都退回小雞') };
};
T['artOf 不看 version:齊全的鵜鶘 version 1 照用;真的鵜鶘就算 version 改成 99 也照用'] = () => {
  const a = page(true, 'stub', (A) => { A.version = 1; });
  const b = page(true, 'real'); b.PelicanArt.version = 99;
  return { ok: a.PET_MASCOT.artOf('pelican') === a.PelicanArt && b.PET_MASCOT.artOf('pelican') === b.PelicanArt, detail: '' };
};
T['canRoam、canFly、facing:小雞(這一版的 chick-art.js)會走會飛、朝右;真的鵜鶘(第九版起)能走能飛、朝左;只有走跑姿勢的假鵜鶘能走、不會飛(沒有飛行組)、朝左'] = () => {
  const c = page(true, 'real'), M = c.PET_MASCOT, s = page(true, 'stub'), S = s.PET_MASCOT;
  const r = { chickRoam: M.canRoam(c.ChickArt), chickFly: M.canFly(c.ChickArt), chickFace: M.facing(c.ChickArt), pelRoam: M.canRoam(c.PelicanArt), pelFly: M.canFly(c.PelicanArt), pelFace: M.facing(c.PelicanArt), stubRoam: S.canRoam(s.PelicanArt), stubFly: S.canFly(s.PelicanArt), stubFace: S.facing(s.PelicanArt) };
  return { ok: r.chickRoam && r.chickFly && r.chickFace === 'right' && r.pelRoam && r.pelFly && r.pelFace === 'left' && r.stubRoam && !r.stubFly && r.stubFace === 'left', detail: J(r) };
};
T['bite、ready、spin:小雞照原本的(null 交給 FoodArt.chickImpactFrames、happy 第 0 格、第 3 格);鵜鶘從 cues 拿'] = () => {
  const c = page(true, 'real'), s = page(true, 'stub'), M = c.PET_MASCOT, S = s.PET_MASCOT;
  const r = [M.bite(c.ChickArt), M.ready(c.ChickArt), M.spin(c.ChickArt), S.bite(s.PelicanArt), S.ready(s.PelicanArt), S.spin(s.PelicanArt)];
  return { ok: J(r) === J([null, ['happy', 0], 3, [3, 5], ['eat', 0], 4]), detail: J(r) };
};
T['stage:小雞回 null(pet-ui.js 那張不動);鵜鶘的畫布 200、120(小雞 160、96 的 1.25 倍),食物在嘴尖前面(中線左邊)、食物腳底跟鵜鶘腳底同高,愛心從頭頂冒'] = () => {
  const c = page(true, 'real'), s = page(true, 'stub', null, { FoodArt: { metrics: { width: 100, height: 100, ground: 84 } } });
  const g = s.PET_MASCOT.stage(s.PelicanArt), P = s.PelicanArt;
  const bad = [];
  if (c.PET_MASCOT.stage(c.ChickArt) !== null) bad.push('小雞不是 null');
  const K = require(path.join(REPO, 'js/pet-mascot.js')).PEL_STAGE;
  for (const [k, w] of [['port', 200], ['land', 120]]) {
    const t = g[k], cv = K[k], px = cv.w / P.metrics.width;
    if (t.chick !== w) bad.push(k + ' 寬 ' + t.chick);
    if (!(t.dx + t.food / 2 < 0)) bad.push(k + ' 食物不在中線左邊 ' + t.dx);
    const tipX = cv.left + P.cues.eat.tip[0] * px;
    if (Math.abs(t.dx + t.food / 2 - tipX) > 1) bad.push(k + ' 食物中心沒對到嘴尖 ' + (t.dx + t.food / 2) + ' / ' + tipX);
    if (Math.abs(t.top + t.food * 0.84 - (cv.top + P.metrics.ground * px)) > 1) bad.push(k + ' 食物腳底 ' + (t.top + t.food * 0.84));
    if (!(t.head > cv.top && t.head < cv.top + 120 * px && t.cx > cv.left && t.cx < cv.left + cv.w)) bad.push(k + ' 愛心不在頭頂附近');
  }
  return { ok: !bad.length, detail: bad.length ? bad.join(' / ') : J(g) };
};
T['stage 跟 css 對齊:.pet-stage .pet-big.pet-pelican 直放 left calc(50% - 72px)、橫放 calc(50% - 45px),跟 PEL_STAGE 一樣;首頁卡鵜鶘寬 100(80 的 1.25 倍)'] = () => {
  const K = require(path.join(REPO, 'js/pet-mascot.js')).PEL_STAGE;
  const port = new RegExp('\\.pet-stage \\.pet-big\\.pet-pelican \\{ left: calc\\(50% - ' + (-K.port.left) + 'px\\); \\}').test(SRC.css);
  const landBlock = (SRC.css.match(/@media \(orientation: landscape\) and \(max-height: 500px\) \{[\s\S]*?\n\}/) || [''])[0];
  const land = new RegExp('\\.pet-stage \\.pet-big\\.pet-pelican \\{ left: calc\\(50% - ' + (-K.land.left) + 'px\\); \\}').test(landBlock);
  const tops = /\.pet-stage \.pet-big \{[^}]*top: 4px/.test(SRC.css) && K.port.top === 4 && /\.pet-stage \.pet-big \{ top: -17px/.test(landBlock) && K.land.top === -17;
  const home = /\.home \.pet-home \.pet-cv\.pet-pelican \{ width: 100px !important; \}/.test(SRC.css);
  return { ok: port && land && tops && home, detail: J({ port, land, tops, home }) };
};
T['look:選小雞畫小雞;選鵜鶘而鵜鶘齊全時畫鵜鶘(scale 1.25、stage、word 鵜鶘,真的鵜鶘第九版起也是),不齊全時 kind 還是 pelican、who 是 chick'] = () => {
  const gap = page(true, 'stub', (A) => { delete A.cues; }), g = gap.PET_MASCOT.look({ mascot: 'pelican' });
  const s = page(true, 'stub'), c = page(true, 'real');
  const a = s.PET_MASCOT.look({ mascot: 'chick' }), b = s.PET_MASCOT.look({ mascot: 'pelican' }), d = s.PET_MASCOT.look({}), e = c.PET_MASCOT.look({ mascot: 'pelican' });
  const r = [a.kind, a.who, a.art === s.ChickArt, b.kind, b.who, b.art === s.PelicanArt, b.scale, b.word, !!b.stage, d.kind, e.kind, e.who, e.art === c.PelicanArt, e.word, g.kind, g.who, g.art === gap.ChickArt, g.word];
  return { ok: J(r) === J(['chick', 'chick', true, 'pelican', 'pelican', true, 1.25, '鵜鶘', true, 'chick', 'pelican', 'pelican', true, '鵜鶘', 'pelican', 'chick', true, '小雞']), detail: J(r) };
};
/* 審查(11/24,low):快取混版時新的 pet-ui.js、pet-mascot.js 配舊的 pet-store.js(view 沒有 mascot 這一欄),選小雞的人看到鵜鶘、名字變「鵜鶘」 */
T['look:view 沒有 mascot 這一欄(舊的 pet-store.js)畫小雞、叫小雞、不請載鵜鶘的圖;有這一欄才照它(pelican、chick);開關關一律小雞'] = () => {
  const calls = [], ctx = page(true, null, null, { UI: { art: { ensure: (n) => { calls.push(J(n)); return Promise.resolve({}); } } } }), s = page(true, 'stub');
  const old = { on: true, cloud: false, guest: true, readOnly: false, reason: '', newer: false, status: { name: '' } };
  const r = [ctx.PET_MASCOT.look(old, () => {}), ctx.PET_MASCOT.look(null, () => {}), s.PET_MASCOT.look(old), s.PET_MASCOT.look(Object.assign({ mascot: 'pelican' }, old)),
    s.PET_MASCOT.look(Object.assign({ mascot: 'chick' }, old)), page(false, 'stub').PET_MASCOT.look(Object.assign({ mascot: 'pelican' }, old))].map((l) => [l.kind, l.who, l.word, l.wait]);
  const want = [['chick', 'chick', '小雞', false], ['chick', 'chick', '小雞', false], ['chick', 'chick', '小雞', false], ['pelican', 'pelican', '鵜鶘', false],
    ['chick', 'chick', '小雞', false], ['chick', 'chick', '小雞', false]];
  return { ok: J(r) === J(want) && calls.length === 0, detail: J({ r, calls }) };
};
T['還沒載 pelican-art.js:選鵜鶘時請 UI.art.ensure 載一次(重畫很多次也只一次),載到了呼叫 again();選小雞、開關關、已經有鵜鶘時不載'] = async () => {
  const mk = (flag, pel) => { const calls = []; const ctx = page(flag, pel, null, { UI: { art: { ensure: (names) => { calls.push(J(names)); ctx.PelicanArt = stub(); return Promise.resolve({ PelicanArt: true }); } } } }); return { ctx, calls }; };
  const a = mk(true, null); let again = 0;
  for (let i = 0; i < 5; i++) a.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => { again++; });
  await new Promise((r) => setImmediate(r));
  const after = a.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => { again++; });
  const b = mk(true, null); b.ctx.PET_MASCOT.look({ mascot: 'chick' }, () => {});
  const c = mk(false, null); c.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => {});
  const d = mk(true, 'real'); d.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => {});
  return { ok: J(a.calls) === J(['["PelicanArt"]']) && again === 1 && after.who === 'pelican' && !b.calls.length && !c.calls.length && !d.calls.length,
    detail: J({ a: a.calls, again, after: after.who, b: b.calls.length, c: c.calls.length, d: d.calls.length }) };
};
/* 審查(11/24,medium):首頁、「我的」靜態沒載 pelican-art.js,圖到之前卡片先畫小雞、名字寫「小雞」才換成鵜鶘。
   現在圖還在載時 look 的 wait 是 true、稱呼已經是「鵜鶘」(卡片先留空位,js/pet-ui.js);載不到才回小雞 */
T['圖還在載:選鵜鶘、UI.art.ensure 還沒回來時 wait 是 true、稱呼「鵜鶘」(畫的那份還是小雞,給還沒換的地方);載到了 wait 變 false、畫鵜鶘;載不到也呼叫 again()、wait 變 false、畫小雞、稱呼「小雞」;選小雞、開關關、沒有 UI.art、已經有鵜鶘都不會 wait'] = async () => {
  const mk = (flag, ok, ui) => {
    let res = null;
    const ctx = page(flag, null, null, ui === false ? {} : { UI: { art: { ensure: () => new Promise((r) => { res = () => { if (ok) ctx.PelicanArt = stub(); r({ PelicanArt: ok }); }; }) } } });
    return { ctx, done: () => { if (res) res(); } };
  };
  const wait = (l) => [l.wait, l.kind, l.who, l.word];
  const a = mk(true, true); let againA = 0;
  const a0 = a.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => { againA++; }), a0b = a.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => { againA++; });
  a.done(); await new Promise((r) => setImmediate(r));
  const a1 = a.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => { againA++; });
  const b = mk(true, false); let againB = 0;
  const b0 = b.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => { againB++; });
  b.done(); await new Promise((r) => setImmediate(r));
  const b1 = b.ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => { againB++; });
  const others = [mk(true, true).ctx.PET_MASCOT.look({ mascot: 'chick' }, () => {}), mk(false, true).ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => {}),
    mk(true, true, false).ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => {}), page(true, 'stub').PET_MASCOT.look({ mascot: 'pelican' }, () => {}),
    mk(true, true).ctx.PET_MASCOT.look({ mascot: 'pelican' })];   // 最後一個:沒給 again(走動那隻)不請載,也不 wait
  const r = { a0: wait(a0), a0b: wait(a0b), a0art: a0.art === a.ctx.ChickArt, a1: wait(a1), againA, b0: wait(b0), b1: wait(b1), againB, others: others.map((l) => l.wait), SCALE: a.ctx.PET_MASCOT.SCALE };
  const want = { a0: [true, 'pelican', 'chick', '鵜鶘'], a0b: [true, 'pelican', 'chick', '鵜鶘'], a0art: true, a1: [false, 'pelican', 'pelican', '鵜鶘'], againA: 1,
    b0: [true, 'pelican', 'chick', '鵜鶘'], b1: [false, 'pelican', 'chick', '小雞'], againB: 1, others: [false, false, false, false, false], SCALE: 1.25 };
  return { ok: J(r) === J(want), detail: J(r) };
};
/* 審查(11/24,low):320 寬時鵜鶘比小雞寬 20～24 px,「連續 N 天 · 保護卡 1 張」擠成兩行、「張」一個字掉到第二行。
   無頭 Chrome 量過(320 寬,連續 3 天、12 天):縮到 0.88 倍後一位數天數一行放得下、跟小雞一樣高的卡片;兩位數斷成「連續 12 天 ·」「保護卡 2 張」 */
T['css:340 寬以下鵜鶘縮到 0.88 倍(「我的」106×99、首頁 88×82,比例跟鵜鶘畫布 300×280 一樣,排在首頁那條之後才蓋得過),那一行字只在空格斷、兩行一樣長,都只對鵜鶘;圖還在載的空位藏起來'] = () => {
  const css = SRC.css;
  const me = /@media \(max-width: 340px\) \{\n  \.pet-me \.pet-cv\.pet-pelican \{ width: (\d+)px !important; height: (\d+)px !important; \}\n  \.pet-card:has\(\.pet-cv\.pet-pelican\) \.pet-streak \{ word-break: keep-all; text-wrap: balance; \}\n\}/.exec(css);
  const home = /@media \(max-width: 340px\) \{ \.home \.pet-home \.pet-cv\.pet-pelican \{ width: (\d+)px !important; height: (\d+)px !important; \} \}/.exec(css);
  const ratio = (m) => !!m && Math.abs(+m[1] * 280 / 300 - +m[2]) <= 0.6;
  const base = css.indexOf('.home .pet-home .pet-cv.pet-pelican { width: 100px !important; }');
  const order = !!home && base > -1 && css.indexOf(home[0]) > base;
  const wait = /\n\.pet-cv\.is-wait \{ visibility: hidden; opacity: 0; \}/.test(css);
  return { ok: ratio(me) && ratio(home) && +me[1] === 106 && +home[1] === 88 && order && wait, detail: J({ me: me && me.slice(1), home: home && home.slice(1), order, wait }) };
};
T['node 可以 require:匯出 make、pick、WORD、SCALE、PEL_STAGE;make 回凍結的物件'] = () => {
  const m = require(path.join(REPO, 'js/pet-mascot.js'));
  const M = m.make({ PET_PELICAN: true });
  return { ok: typeof m.make === 'function' && m.pick({ k: 'chick' }) === 'chick' && m.SCALE === 1.25 && Object.isFrozen(M) && M.on === true && M.kindOf(null) === 'pelican', detail: Object.keys(m).join() };
};
T['pet-store.js:吉祥物的鍵寫字面 store.set(\'mascot\'、store.get(\'mascot\'(搬家測試會掃);store.set 只有 pet 與 mascot 兩種;讀的規則跟 kindOf 一樣'] = () => {
  const sets = (SRC.store.match(/store\.set\(\s*[^,]+/g) || []).map((s) => s.replace(/store\.set\(\s*/, ''));
  const lit = /store\.set\('mascot', val\)/.test(SRC.store) && /store\.get\('mascot', null\)/.test(SRC.store);
  const only = sets.every((a) => a === 'KEY' || a === "'mascot'");
  const rule = /m\.k === 'chick' \? 'chick' : 'pelican'/.test(SRC.store) && /const pelican = on && window\.PET_PELICAN === true;/.test(SRC.store);
  return { ok: lit && only && rule, detail: J({ sets, lit, rule }) };
};
T['pet-mascot.js、pet-ui-set.js 不碰任何儲存、不讀網址參數、不用 Math.random;PET_PELICAN 在每支程式都只認 === true'] = () => {
  const both = SRC.mascot + '\n' + SRC.set;
  const noStore = !/localStorage|sessionStorage|indexedDB|store\.(get|set|remove)|location\.search|URLSearchParams|Math\.random/.test(both);
  const files = fs.readdirSync(path.join(REPO, 'js')).filter((f) => /\.js$/.test(f));
  const uses = [];
  files.forEach((f) => { (read('js/' + f).match(/(window|root)\.PET_PELICAN\b[^\n]{0,12}|on\('PET_PELICAN'\)/g) || []).forEach((u) => uses.push(f + ': ' + u)); });
  const bad = uses.filter((u) => !/PET_PELICAN === true|window\.PET_PELICAN = (false|true);|on\('PET_PELICAN'\)/.test(u));
  const onStrict = /function on\(name\) \{ return window\[name\] === true; \}/.test(read('js/app-shell.js'));
  const config = /\nwindow\.PET_PELICAN = (false|true);/.test(SRC.config.replace(/\r\n/g, '\n'));
  return { ok: noStore && config && onStrict && uses.length >= 4 && !bad.length, detail: J({ noStore, config, onStrict, uses, bad }) };
};
T['pet-ui-set.js 的吉祥物那一列:沒有 PET_MASCOT、開關關、PET_STORE 沒有 setMascot(舊版)、沒有 view 都不畫;走動開關一律寫「在頁面上走動」(2026-11-26 起不寫哪一隻,舊版 pet-ui.js 沒給 look 時也一樣)'] = () => {
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(SRC.set, ctx);
  const h = (t, a, ...k) => ({ t, a, k });
  const v = { status: { nextGoal: 20, goal: 20 }, mascot: 'pelican' };
  const base = { h, GOALS: [10, 20, 40], S: { setMascot() { return { ok: true }; } }, setGoal() {}, saveMsg: () => '', notify() {}, cur: () => v, say() {} };
  const on = { on: true, KINDS: ['pelican', 'chick'], word: (k) => (k === 'chick' ? '小雞' : '鵜鶘') };
  const r = [
    ctx.PET_UI_SET.make(base).mascotRow(v, 'pet-me'),
    ctx.PET_UI_SET.make(Object.assign({}, base, { PM: { on: false, KINDS: on.KINDS, word: on.word } })).mascotRow(v, 'pet-me'),
    ctx.PET_UI_SET.make(Object.assign({}, base, { PM: on, S: {} })).mascotRow(v, 'pet-me'),
    ctx.PET_UI_SET.make(Object.assign({}, base, { PM: on })).mascotRow(null, 'pet-me'),
  ];
  const drawn = ctx.PET_UI_SET.make(Object.assign({}, base, { PM: on })).mascotRow(v, 'pet-me');
  const roam = ctx.PET_UI_SET.make(base).roamRow({ roam: true });
  return { ok: r.every((x) => x === null) && !!drawn && roam.k[0].k[0] === '在頁面上走動', detail: J({ r, roam: roam.k[0].k }) };
};
/* 2026-11-26 站長定的預設名:鵜鶘當寵物「衝衝鵜鶘」、小雞「暴衝雞」。look().name 照「這次畫的那一隻」給;
   圖還在載(wait)時已經是「衝衝鵜鶘」(不能先閃「暴衝雞」或「鵜鶘」);載不到退回小雞才是「暴衝雞」。稱呼 word 照舊(只給吉祥物那一列) */
T['預設名 look().name:選鵜鶘、鵜鶘齊全是「衝衝鵜鶘」;選小雞、開關關、舊的 pet-store.js、鵜鶘缺姿勢是「暴衝雞」;圖還在載時「衝衝鵜鶘」,載不到變「暴衝雞」'] = async () => {
  const s = page(true, 'stub'), gap = page(true, 'stub', (A) => { delete A.cues; });
  const old = { status: { name: '' } };
  const names = [s.PET_MASCOT.look({ mascot: 'pelican' }).name, s.PET_MASCOT.look({ mascot: 'chick' }).name, page(false, 'stub').PET_MASCOT.look({ mascot: 'pelican' }).name,
    s.PET_MASCOT.look(old).name, gap.PET_MASCOT.look({ mascot: 'pelican' }).name];
  let res = null;
  const ctx = page(true, null, null, { UI: { art: { ensure: () => new Promise((r) => { res = () => r({ PelicanArt: false }); }) } } });
  const w0 = ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => {});
  res(); await new Promise((r) => setImmediate(r));
  const w1 = ctx.PET_MASCOT.look({ mascot: 'pelican' }, () => {});
  const m = require(path.join(REPO, 'js/pet-mascot.js'));
  const r = { names, wait: [w0.wait, w0.name, w0.word], after: [w1.wait, w1.name], NAME: m.NAME, frozen: Object.isFrozen(m.NAME) };
  const want = { names: ['衝衝鵜鶘', '暴衝雞', '暴衝雞', '暴衝雞', '暴衝雞'], wait: [true, '衝衝鵜鶘', '鵜鶘'], after: [false, '暴衝雞'], NAME: { pelican: '衝衝鵜鶘', chick: '暴衝雞' }, frozen: true };
  return { ok: J(r) === J(want), detail: J(r) };
};
T['pet-ui.js 800 行以內;沒載 pet-mascot.js 時那一份是小雞(L0,沒取名時用 DEFAULT_NAME 暴衝雞),跟開關關的結果一樣'] = () => {
  const lines = SRC.ui.split('\n').length;
  const l0 = /const L0 = \{ art: A, who: 'chick', name: '', scale: 1, bite: null, ready: \['happy', 0\], spin: 3, stage: null \};/.test(SRC.ui);
  const off = page(false, 'stub').PET_MASCOT.look({ mascot: 'pelican' });
  return { ok: lines <= 800 && l0 && off.word === '小雞' && off.name === '暴衝雞' && off.scale === 1 && off.bite === null && J(off.ready) === J(['happy', 0]) && off.spin === 3 && off.stage === null, detail: 'pet-ui.js ' + lines + ' 行' };
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let r;
    try { r = await T[name](); } catch (e) { r = { ok: false, detail: '例外 ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e) }; }
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + (r.detail ? '  →  ' + r.detail : ''));
  }
  console.log('\n' + pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
