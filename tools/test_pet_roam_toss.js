/* 走動的吉祥物可以抓起來丟(2026-12-03 站長:「小吉祥物如果可以讓他被抓起來亂丟(反正他們可以自己飛落地)應該更好」)。
   - 純計算(js/pet-roam2-util.js 的 toss):放手的速度、丟出去的路線
   - 指標事件(toss.attach):滑鼠拖超過 6 px 才抓、沒拖是點一下;手指按住不動 350 毫秒才抓、先動了是捲頁面
   - 接進 js/pet-roam2.js 之後(tools/pet_roam_sim.js 的假瀏覽器):抓著跟著指標、不換姿勢;丟出去不出視窗、自己落到地面;
     放手那一下不開餵食面板;面板打開、淡出、減少動態時抓不到或放掉
   執行:node tools/test_pet_roam_toss.js */
'use strict';
const path = require('path');
const { ROAM, ZONES, sim, learnPage, WHITE } = require('./pet_roam_sim.js');
const UT = require(path.join(__dirname, '..', 'js', 'pet-roam2-util.js'));
const TS = UT.toss, C = TS.CFG;
let pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; return; }
  fail++;
  console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 400) : ''));
}
function run(name, f) { try { f(); } catch (e) { fail++; console.log('FAIL ' + name + ' 丟錯: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); } }
const near = (a, b, d) => Math.abs(a - b) <= (d === undefined ? 1e-6 : d);

/* ---------- 放手的速度 ---------- */
run('velocity', () => {
  const v = TS.velocity([{ t: 900, x: 0, y: 0 }, { t: 950, x: 0, y: 0 }, { t: 1000, x: 50, y: -100 }], 1000);
  ok(near(v.vx, 1000) && near(v.vy, -2000), '最後 90 毫秒裡最早到最晚:50 毫秒移 50、-100 → 1000、-2000 px/秒(更早的點不算)', v);
  const still = TS.velocity([{ t: 700, x: 0, y: 0 }, { t: 760, x: 300, y: 0 }, { t: 1000, x: 300, y: 0 }], 1000);
  ok(still.vx === 0 && still.vy === 0, '停住 240 毫秒才放手:速度 0(不算丟)', still);
  const fast = TS.velocity([{ t: 980, x: 0, y: 0 }, { t: 1000, x: 300, y: 400 }], 1000);
  ok(near(Math.hypot(fast.vx, fast.vy), C.maxV, 1e-6) && near(fast.vx / fast.vy, 0.75, 1e-9), '太快:縮回 maxV,方向不變', fast);
  ok(TS.velocity([], 0).vx === 0 && TS.velocity(null, 0).vy === 0 && TS.velocity([{ t: 0, x: 1, y: 1 }], 0).vx === 0, '沒有點、只有一個點:0');
  const tiny = TS.velocity([{ t: 995, x: 0, y: 0 }, { t: 1000, x: 50, y: 0 }], 1000);
  ok(tiny.vx === 0, '兩個點隔不到 12 毫秒:不算(除出來的速度不可靠)', tiny);
});

/* ---------- 丟出去的路線 ---------- */
const BOX = { lo: 0, hi: 1300, top: 160, ground: 740 };
const walk = (P, f) => { for (let t = 0; t <= P.dur + 1e-9; t += 1 / 120) f(P.at(t), t); };
run('plan:往右上丟', () => {
  const P = TS.plan(Object.assign({ x: 300, y: 600, vx: 600, vy: -1200 }, BOX));
  let minY = Infinity, maxX = -Infinity, bad = 0, jump = 0, prev = null;
  walk(P, (s) => {
    minY = Math.min(minY, s.y); maxX = Math.max(maxX, s.x);
    if (s.x < BOX.lo - 1e-6 || s.x > BOX.hi + 1e-6 || s.y < BOX.top - 1e-6 || s.y > BOX.ground + 1e-6) bad++;
    if (prev && (Math.abs(s.x - prev.x) > C.maxV / 120 + 1 || Math.abs(s.y - prev.y) > C.maxV / 120 + 1)) jump++;
    prev = s;
  });
  ok(minY < 600 - 200 && maxX > 500, '先往右上飛(至少高 200、往右過 500)', { minY, maxX });
  ok(!bad && !jump, '整條路線都在範圍裡、每 1/120 秒移動不跳', { bad, jump });
  ok(!P.hit && P.tRec > C.recoverMin && P.tRec < P.dur, '開始往下掉之後自己撲翅膀(tRec 在中間),不是摔到地面', { tRec: P.tRec, dur: P.dur, hit: P.hit });
  const end = P.at(P.dur), late = P.at(P.dur - 0.05), rec = P.at(P.tRec + 0.3);
  ok(near(end.y, BOX.ground) && end.flap, '落在地面上', end);
  ok(near((end.y - late.y) / 0.05, C.flapVy, 60), '撲翅膀落地的速度約 flapVy(' + C.flapVy + ' px/秒),不是越掉越快', (end.y - late.y) / 0.05);
  ok(Math.abs(P.at(P.dur).x - P.at(P.dur - 0.2).x) < 12, '落地前左右已經停下來', P.at(P.dur).x - P.at(P.dur - 0.2).x);
  ok(rec.flap && Math.abs(rec.rot) <= C.leanMax + 1e-9, '撲翅膀時只斜一點(最多 leanMax 度)', rec);
  ok(P.dur <= C.maxDur && P.dur > 0.5, '長度合理', P.dur);
  const again = TS.plan(Object.assign({ x: 300, y: 600, vx: 600, vy: -1200 }, BOX));
  ok(JSON.stringify(P.at(0.7)) === JSON.stringify(again.at(0.7)) && P.dur === again.dur, '同樣的丟法算出同一條路線(不用亂數)');
});
run('plan:邊飛邊轉,開始撲的時候轉回正', () => {
  for (const [vx, vy] of [[1500, -1400], [-2000, -900], [600, -1200], [2400, -300]]) {
    const P = TS.plan(Object.assign({ x: 600, y: 600, vx, vy }, BOX));
    let big = 0, prev = null, turned = 0;
    walk(P, (s) => { if (prev) { const d = Math.abs(s.rot - prev.rot); if (d > 12 && Math.abs(d - 360) > 12 && Math.abs(d - 720) > 12) big++; } turned = Math.max(turned, Math.abs(s.rot)); prev = s; });
    const just = P.at(Math.max(0, P.tRec - 1 / 120)), mod = ((just.rot % 360) + 360) % 360;
    ok(!big, 'vx ' + vx + ':角度每格不跳(差整圈不算)', big);
    ok(Math.min(mod, 360 - mod) < 12, 'vx ' + vx + ':開始撲翅膀(或落地)前剛好轉回正', just.rot);
    if (Math.abs(vx) >= 1500 && vy <= -900) ok(turned > 60, 'vx ' + vx + ':丟得又快又高會轉(超過 60 度)', turned);   // 平平甩出去的很快就開始撲翅膀,只斜一下
  }
});
run('plan:邊界', () => {
  const R = TS.plan(Object.assign({ x: 1200, y: 500, vx: 2400, vy: -600 }, BOX));
  let hitWall = false, back = false, bad = 0;
  walk(R, (s) => { if (s.x >= BOX.hi - 0.5) hitWall = true; else if (hitWall && s.x < BOX.hi - 20) back = true; if (s.x > BOX.hi + 1e-6 || s.x < BOX.lo - 1e-6) bad++; });
  ok(hitWall && back && !bad, '丟到右邊:碰到邊彈回來,不出去', { hitWall, back, bad });
  const U = TS.plan(Object.assign({ x: 600, y: 300, vx: 0, vy: -2600 }, BOX));
  let minY = Infinity; walk(U, (s) => { minY = Math.min(minY, s.y); });
  ok(near(minY, BOX.top, 1e-6) && near(U.at(U.dur).y, BOX.ground), '往上丟到頂:腳底最高只到 top,還是會落回地面', minY);
  const D = TS.plan(Object.assign({ x: 300, y: 500, vx: 200, vy: 1800 }, BOX));
  ok(D.hit && D.impact > C.hard && D.dur < 0.3 && D.tRec === D.dur && !D.at(D.dur).flap, '往下摔:沒來得及撲就碰到地面,速度超過 hard(摔一跤)', { hit: D.hit, impact: D.impact, dur: D.dur });
  const soft = TS.plan(Object.assign({ x: 300, y: 730, vx: 300, vy: 100 }, BOX));
  ok(soft.hit && soft.impact < C.hard, '離地很近輕輕放:碰到地面但不算摔', { impact: soft.impact });
  const G = TS.plan(Object.assign({ x: 300, y: 740, vx: 900, vy: 0 }, BOX));
  ok(G.dur < 0.05 && near(G.at(G.dur).y, BOX.ground), '已經在地面上往旁邊甩:馬上結束(不在地上滑)', G.dur);
  const out = TS.plan({ x: -50, y: 9999, vx: 0, vy: -500, lo: 0, hi: 100, top: 160, ground: 740 });
  ok(out.at(0).x === 0 && out.at(0).y === 740, '起點在範圍外:夾回來', out.at(0));
  const narrow = TS.plan({ x: 10, y: 400, vx: 900, vy: -900, lo: 0, hi: -20, top: 160, ground: 740 });
  ok(narrow.at(narrow.dur / 2).x === 0 && Number.isFinite(narrow.dur), '視窗比牠還窄(hi < lo):留在 lo,不出錯', narrow.dur);
});

/* ---------- 指標事件 ---------- */
function fakeBtn() {
  const on = {}, t = { now: 0 }, timers = [];
  let id = 0, cap = null;
  const win = { performance: { now: () => t.now }, setTimeout: (fn, ms) => { timers.push({ id: ++id, at: t.now + ms, fn }); return id; }, clearTimeout: (i) => { const k = timers.findIndex((x) => x.id === i); if (k >= 0) timers.splice(k, 1); } };
  const btn = { addEventListener: (n, f, o) => { (on[n] = on[n] || []).push([f, o]); }, setPointerCapture: (i) => { cap = i; }, releasePointerCapture: () => { cap = null; } };
  const log = [];
  const h = { ok: true, can: () => h.ok, start: (x, y) => log.push(['start', x, y]), move: (x, y, vx) => log.push(['move', x, y, Math.round(vx)]), end: (v) => log.push(['end', v && [Math.round(v.vx), Math.round(v.vy)]]) };
  const fire = (n, e) => { const ev = Object.assign({ type: n, pointerId: 1, pointerType: 'mouse', button: 0, isPrimary: true, clientX: 0, clientY: 0, cancelable: true, prevented: false, preventDefault() { this.prevented = true; } }, e); (on[n] || []).forEach(([f]) => f(ev)); return ev; };
  const wait = (ms) => { t.now += ms; timers.slice().sort((a, b) => a.at - b.at).forEach((x) => { if (x.at <= t.now && timers.includes(x)) { timers.splice(timers.indexOf(x), 1); x.fn(); } }); };
  const api = TS.attach(btn, h, win);
  return { on, t, h, log, fire, wait, api, cap: () => cap, pending: () => timers.length };
}
run('attach:滑鼠', () => {
  const B = fakeBtn();
  B.fire('pointerdown', { clientX: 100, clientY: 100 }); B.wait(600); B.fire('pointerup', { clientX: 100, clientY: 100 });
  ok(B.log.length === 0 && !B.api.active(), '按下放開沒有拖(就算按很久):不抓,是原本的點一下', B.log);
  B.fire('pointerdown', { clientX: 100, clientY: 100 }); B.wait(16); B.fire('pointermove', { clientX: 104, clientY: 102 });
  ok(B.log.length === 0, '拖不到 6 px:還不抓', B.log);
  B.wait(16); B.fire('pointermove', { clientX: 110, clientY: 96 });
  ok(B.log.length === 2 && B.log[0][0] === 'start' && B.log[0][1] === 110 && B.log[0][2] === 96 && B.log[1][0] === 'move' && B.api.active() && B.cap() === 1, '拖超過 6 px:抓起來(從現在指標的位置),之後收得到按鈕外的移動', B.log);
  B.wait(16); B.fire('pointermove', { clientX: 150, clientY: 60 }); B.wait(16); B.fire('pointermove', { clientX: 190, clientY: 20 }); B.wait(16);
  B.fire('pointerup', { clientX: 230, clientY: -20 });
  const e = B.log[B.log.length - 1];
  ok(e[0] === 'end' && e[1] && e[1][0] > 1400 && e[1][1] <= -1400 && !B.api.active() && B.cap() === null, '放手:帶著最後的速度(往右上)', e);
  B.log.length = 0;
  B.fire('pointerdown', { clientX: 0, clientY: 0, button: 2 }); B.fire('pointermove', { clientX: 50, clientY: 0 });
  ok(B.log.length === 0, '右鍵不抓');
  B.fire('pointerup', {});
  B.h.ok = false; B.fire('pointerdown', { clientX: 0, clientY: 0 }); B.fire('pointermove', { clientX: 50, clientY: 0 }); B.fire('pointerup', { clientX: 50 });
  ok(B.log.length === 0, 'can() 說不行(在飛、藏起來…):不抓'); B.h.ok = true;
  B.fire('pointerdown', { clientX: 0, clientY: 0 }); B.wait(16); B.fire('pointermove', { clientX: 20, clientY: 0 }); B.fire('pointermove', { pointerId: 7, clientX: 500, clientY: 500 });
  ok(B.log.filter((l) => l[0] === 'move').every((l) => l[1] !== 500), '別的指標(第二根手指)的移動不理');
  B.fire('pointercancel', {});
  ok(B.log[B.log.length - 1][0] === 'end' && B.log[B.log.length - 1][1] === null, '被瀏覽器取消:end(null),不丟出去', B.log[B.log.length - 1]);
  B.log.length = 0; B.fire('pointerdown', { clientX: 0, clientY: 0 }); B.wait(16); B.fire('pointermove', { clientX: 20, clientY: 0 }); B.api.cancel();
  ok(B.log[B.log.length - 1][0] === 'end' && B.log[B.log.length - 1][1] === null && !B.api.active(), 'cancel():放掉');
});
run('attach:手指', () => {
  const B = fakeBtn(), T = { pointerType: 'touch' };
  B.fire('pointerdown', Object.assign({ clientX: 100, clientY: 500 }, T)); B.wait(C.holdMs - 1);
  ok(B.log.length === 0, '按住還不到 ' + C.holdMs + ' 毫秒:還不抓');
  ok(!B.fire('touchmove', {}).prevented, '還沒抓起來:不擋頁面捲動');
  B.wait(1);
  ok(B.log.length === 1 && B.log[0][0] === 'start' && B.log[0][1] === 100 && B.log[0][2] === 500 && B.api.active(), '按住不動 ' + C.holdMs + ' 毫秒:抓起來', B.log);
  ok(B.fire('touchmove', {}).prevented, '抓著的時候:擋掉頁面捲動');
  ok(!B.fire('touchmove', { cancelable: false }).prevented, '瀏覽器說擋不了的那種(已經在捲)不硬擋');
  B.wait(16); B.fire('pointermove', Object.assign({ clientX: 100, clientY: 420 }, T)); B.wait(16); B.fire('pointerup', Object.assign({ clientX: 100, clientY: 340 }, T));
  ok(B.log[B.log.length - 1][0] === 'end' && B.log[B.log.length - 1][1][1] < -1500, '往上甩再放手:帶著速度', B.log[B.log.length - 1]);
  B.log.length = 0;
  B.fire('pointerdown', Object.assign({ clientX: 100, clientY: 500 }, T)); B.wait(80); B.fire('pointermove', Object.assign({ clientX: 100, clientY: 480 }, T)); B.wait(600);
  ok(B.log.length === 0 && !B.api.active() && B.pending() === 0, '手指先動了(超過 10 px):是在捲頁面,之後按再久也不抓、計時器收掉', B.log);
  B.fire('pointerup', T);
  B.fire('pointerdown', Object.assign({ clientX: 100, clientY: 500 }, T)); B.wait(120); B.fire('pointerup', Object.assign({ clientX: 100, clientY: 500 }, T)); B.wait(600);
  ok(B.log.length === 0 && B.pending() === 0, '點一下(120 毫秒就放開):不抓,計時器收掉', B.log);
  B.fire('pointerdown', Object.assign({ clientX: 100, clientY: 500 }, T)); B.wait(100); B.h.ok = false; B.wait(400);
  ok(B.log.length === 0 && !B.api.active(), '按住的途中變成不能抓(面板打開…):時間到也不抓');
  B.fire('pointerup', T); B.h.ok = true;
  ok(!B.fire('contextmenu', {}).prevented, '沒按著的時候不擋右鍵選單');
  B.fire('pointerdown', Object.assign({ clientX: 100, clientY: 500 }, T));
  ok(B.fire('contextmenu', {}).prevented, '按著的時候長按不跳系統選單');
  B.fire('pointerup', T);
});

/* ---------- 接進 js/pet-roam2.js ---------- */
const TOP = 59;
/* 在走動那隻的按鈕上發指標事件(假瀏覽器沒有指標捕捉:直接發在按鈕上) */
function hand(P, type) {
  const base = { pointerId: 1, pointerType: type || 'mouse', button: 0, isPrimary: true, cancelable: true };
  const fire = (n, x, y) => { const e = Object.assign({ type: n, clientX: x, clientY: y, prevented: false, preventDefault() { this.prevented = true; } }, base); (P.btn.on[n] || []).forEach((f) => f(e)); return e; };
  return { fire, down: (x, y) => fire('pointerdown', x, y), move: (x, y) => fire('pointermove', x, y), up: (x, y) => fire('pointerup', x, y), click: () => fire('click', 0, 0) };
}
const mid = (P) => { const b = P.box(); return [(b.l + b.r) / 2, b.b - 24]; };
function waitTap(P, ms) { for (let t = 0; t < ms && !(P.tappable() && !P.R().flying); t += 100) P.step(100); return P.tappable() && !P.R().flying; }
/* 抓起來、照 pts 拖(每點隔 16 毫秒)、放手。回 { 放手前的框 } */
function drag(P, H, pts) {
  const [x0, y0] = mid(P);
  H.down(x0, y0);
  let x = x0, y = y0;
  for (const [dx, dy] of pts) { P.step(16); x += dx; y += dy; H.move(x, y); }
  return { x, y };
}
function desk(opt) {
  const seen = { minL: Infinity, maxR: -Infinity, minT: Infinity, maxB: -Infinity, poses: new Set(), n: 0 };
  let watch = false;
  const P = sim(Object.assign({ src: ROAM, zones: ZONES, W: 1440, H: 900, page: 'learn.html', build: learnPage, seed: 5,
    each: (Q) => { if (!watch || !Q.btn) return; const b = Q.box(); seen.n++; seen.minL = Math.min(seen.minL, b.l); seen.maxR = Math.max(seen.maxR, b.r); seen.minT = Math.min(seen.minT, b.t); seen.maxB = Math.max(seen.maxB, b.b); seen.poses.add(Q.anim.shown); } }, opt || {}));
  let sheets = 0; P.win.PET_UI.openSheet = () => { sheets++; };
  P.step(600);
  return { P, H: hand(P), seen, watch: (on) => { watch = on; }, sheets: () => sheets };
}
run('電腦版:抓起來、跟著走、丟出去、自己落地', () => {
  const { P, H, seen, watch, sheets } = desk();
  ok(waitTap(P, 20000), '等到牠停著、點得到', P.R());
  const b0 = P.box();
  const p = drag(P, H, [[4, -3], [10, -10], [0, -60], [0, -60]]);
  const b1 = P.box();
  ok(P.layer.classList.contains('is-grab') && P.layer.classList.contains('is-air') && !P.R().ground, '拖超過 6 px:抓起來,換到空中那一層', P.layer.className);
  ok(near(b1.l - b0.l, 0, 1) && near(b1.b - b0.b, -120, 1.5), '抓起來那一刻不跳(從指標現在的位置接手),之後跟著指標移動一樣多(上 120)', { dx: b1.l - b0.l, dy: b1.b - b0.b });
  ok(P.anim.shown === 'fly', '抓著的時候撲翅膀(fly 的格)', P.anim.shown);
  /* 抓著不動 3 秒、中間捲一下頁面:不換姿勢、不自己走掉 */
  P.step(1500); P.scroll(40); P.step(400); P.scroll(0); P.step(1100);
  const b2 = P.box();
  ok(P.layer.classList.contains('is-grab') && P.anim.shown === 'fly' && near(b2.l, b1.l, 0.6) && near(b2.b, b1.b, 0.6), '抓著 3 秒、中間捲動:還在手上、還在撲、位置沒跑', { cls: P.layer.className, pose: P.anim.shown, dl: b2.l - b1.l, db: b2.b - b1.b });
  /* 往右上甩出去 */
  watch(true);
  let x = p.x, y = p.y;
  for (let i = 0; i < 4; i++) { P.step(16); x += 30; y -= 30; H.move(x, y); }
  P.step(16); H.up(x + 30, y - 30);
  ok(!P.layer.classList.contains('is-grab') && P.R().flying && P.R().move === 'toss', '放手:丟出去(飛行中,點擊穿過)', P.R());
  H.click();
  ok(sheets() === 0, '放手那一下的 click 不開餵食面板', sheets());
  let t = 0; while (t < 8000 && !P.R().ground) { P.step(50); t += 50; }
  ok(P.R().ground && t < 7000, '自己落到地面(' + t + ' 毫秒)', P.R());
  P.step(700); watch(false);
  ok(seen.minL >= -0.5 && seen.maxR <= 1440.5 && seen.minT >= TOP - 0.5 && seen.maxB <= 900.5, '整段都在視窗裡、沒有鑽到頂欄下面', seen);
  ok(seen.poses.has('fly') && seen.poses.has('land') && !seen.poses.has('flop') && P.R().move !== 'toss', '飛的時候是 fly 的格、落地播 land(不摔),播完這一段就結束', { poses: [...seen.poses], s: P.R() });
  ok(waitTap(P, 15000), '之後又點得到');
  H.down(...mid(P)); H.up(...mid(P)); H.click();   // 一停下來就點(電腦版牠過一下又會飛去別的空地,飛行中本來就點不到)
  ok(sheets() === 1, '沒拖的點一下:照舊打開餵食面板', sheets());
});
run('電腦版:停住才放手、往下摔、被打斷', () => {
  { const { P, H, seen, watch } = desk({ seed: 7 });
    waitTap(P, 20000);
    drag(P, H, [[0, -10], [0, -100], [0, -100]]);
    P.step(400); watch(true); const [x, y] = mid(P); H.up(x, y);
    ok(P.R().flying && P.R().move !== 'toss', '停住 0.4 秒才放手:不是丟,照原本的落法自己落下來', P.R());
    let t = 0; while (t < 6000 && !P.R().ground) { P.step(50); t += 50; }
    P.step(800);
    ok(P.R().ground && seen.poses.has('land') && !seen.poses.has('flop'), '撲著翅膀落地(land),不摔', [...seen.poses]); }
  { const { P, H, seen, watch } = desk({ seed: 9 });
    waitTap(P, 20000);
    const p = drag(P, H, [[0, -10], [0, -150], [0, -150]]);
    P.step(200); watch(true);   // 舉高停一下再往下摔(馬上反方向的話,最後 90 毫秒一上一下抵掉,不算丟)
    let y = p.y; for (let i = 0; i < 3; i++) { P.step(16); y += 40; H.move(p.x, y); }
    P.step(16); H.up(p.x, y + 40);
    let t = 0; while (t < 6000 && !P.R().ground) { P.step(20); t += 20; }
    P.step(1200);
    ok(P.R().ground && seen.poses.has('flop') && t < 800, '用力往下摔:很快碰到地面,播摔一跤(flop)', { t, poses: [...seen.poses] }); }
  { const { P, H } = desk({ seed: 11 });
    waitTap(P, 20000);
    const p = drag(P, H, [[0, -10], [0, -100]]);
    P.change({ sheet: true });
    ok(!P.layer.classList.contains('is-grab') && P.R().ground && P.R().off, '抓著的時候面板打開:放掉、回地面、藏起來', P.R());
    let threw = '';
    try { H.move(p.x + 50, p.y); H.up(p.x + 100, p.y - 100); } catch (e) { threw = String(e); }
    ok(!threw && P.R().ground && !P.R().flying, '之後手指的移動、放開都不理(不會飛出去、不出錯)', threw || P.R());
    P.change({ sheet: false }); P.step(2000);
    ok(!P.R().off && P.R().ground, '面板關掉:牠回到地面照常', P.R()); }
  { const { P, H } = desk({ seed: 13 });
    waitTap(P, 20000);
    const p = drag(P, H, [[0, -10], [0, -100]]);
    for (let i = 0; i < 4; i++) { P.step(16); H.move(p.x + 40 * (i + 1), p.y - 40 * (i + 1)); }
    P.step(16); H.up(p.x + 200, p.y - 200);
    P.step(100);
    P.doc.visibilityState = 'hidden'; P.fireDoc('visibilitychange');
    ok(P.R().ground && !P.R().flying, '飛到一半切到背景:直接回地面,不卡在半空', P.R());
    P.doc.visibilityState = 'visible'; P.fireDoc('visibilitychange'); P.step(1500);
    ok(!P.R().off && !P.layer.classList.contains('is-grab'), '回到前景照常', P.R()); }
});
function phonePage(add) {
  add(null, 'header', { cls: 'topbar', box: [0, 0, 375, 59], fixed: true, style: WHITE });
  const main = add(null, 'main', { box: [16, 59, 359, 420] });
  add(main, 'h1', { box: [16, 80, 359, 120], texts: [[16, 84, 150, 116]] });
}
function phone(opt) {
  const P = sim(Object.assign({ src: ROAM, zones: ZONES, W: 375, H: 700, page: 'learn.html', build: phonePage, seed: 4 }, opt || {}));
  let sheets = 0; P.win.PET_UI.openSheet = () => { sheets++; };
  P.step(600);
  return { P, H: hand(P, 'touch'), sheets: () => sheets };
}
run('手機:長按才抓、滑過去是捲頁面、點一下照舊', () => {
  const { P, H, sheets } = phone();
  ok(P.tappable() && P.R().ground && !P.R().wide, '手機上牠在地面、點得到', P.R());
  let [x, y] = mid(P);
  H.down(x, y); P.step(80); H.move(x, y - 30); P.step(600);
  ok(!P.layer.classList.contains('is-grab') && P.R().ground, '手指按下就往上滑(捲頁面):不抓', P.layer.className);
  H.up(x, y - 200);
  [x, y] = mid(P); H.down(x, y); P.step(120); H.up(x, y); H.click();
  ok(sheets() === 1 && !P.layer.classList.contains('is-grab'), '點一下:照舊打開餵食面板', sheets());
  P.step(500); [x, y] = mid(P);
  H.down(x, y); P.step(C.holdMs + 20);
  ok(P.layer.classList.contains('is-grab') && P.anim.shown === 'fly', '按住不動 ' + C.holdMs + ' 毫秒:抓起來', P.layer.className);
  ok(H.fire('touchmove', x, y).prevented, '抓著的時候頁面不跟著捲');
  const b0 = P.box();
  P.step(16); H.move(x + 20, y - 200);
  ok(near(P.box().l - b0.l, 20, 1) && near(P.box().b - b0.b, -200, 1.5), '跟著手指走', { dl: P.box().l - b0.l, db: P.box().b - b0.b });
  for (let i = 1; i <= 3; i++) { P.step(16); H.move(x + 20 + 30 * i, y - 200 - 20 * i); }
  P.step(16); H.up(x + 140, y - 280); H.click();
  ok(P.R().flying && P.R().move === 'toss' && sheets() === 1, '甩出去:飛起來,放手不開面板', P.R());
  /* 左右各留 S 的 0.24 倍:轉起來時畫布的外框比平常寬,貼著右緣會讓頁面冒出橫向捲軸(真瀏覽器量過) */
  const pad = Math.round(P.R().size * 0.24);
  let t = 0, bad = 0, edge = 0; while (t < 8000 && !P.R().ground) { P.step(50); t += 50; const b = P.box(); if (b.l < -0.5 || b.r > 375.5 || b.t < TOP - 0.5) bad++; if (P.R().move === 'toss' && (b.l < pad - 0.5 || b.r > 375 - pad + 0.5)) edge++; }
  ok(P.R().ground && !bad, '在 375 寬的視窗裡彈來彈去不出去,最後落到地面', { t, bad });
  ok(pad >= 10 && !edge, '飛的時候離視窗左右邊至少 ' + pad + ' px(轉起來也不會超出去)', { pad, edge });
  /* 長按之後沒動就放開:放回地面,不開面板 */
  P.step(2500); [x, y] = mid(P);
  if (P.tappable()) { H.down(x, y); P.step(C.holdMs + 20); P.step(300); H.up(x, y); H.click(); P.step(1500);
    ok(P.R().ground && sheets() === 1 && !P.layer.classList.contains('is-grab'), '長按沒動就放開:放回地面、不開面板', { s: P.R(), sheets: sheets() }); }
  else ok(false, '落地後應該點得到', P.layer.className);
});
run('抓不到的時候:減少動態、關掉走動、練習頁', () => {
  for (const [tag, o] of [['減少動態', { ui: { reduced: true } }], ['關掉走動', { ui: { roam: false } }]]) {
    const { P, H } = desk(Object.assign({ seed: 3 }, o));
    P.step(1000);
    drag(P, H, [[0, -10], [0, -100]]); P.step(100);
    ok(!P.layer.classList.contains('is-grab') && P.R().ground, tag + ':抓不起來(靜止的那隻留在原地)', P.layer.className);
    H.up(0, 0);
  }
  { const P = sim({ src: ROAM, W: 375, H: 700, page: 'grammar.html', app: true, htmlClass: ['app-shell', 'has-tabbar'], build: phonePage, seed: 4 });   // App 模式的練習頁:坐在分頁列上的靜止格
    P.step(800); const H = hand(P, 'touch'), [x, y] = mid(P);
    H.down(x, y); P.step(C.holdMs + 50); H.move(x, y - 100);
    ok(P.R().still && !P.layer.classList.contains('is-grab') && P.R().ground, '練習頁(靜止):抓不起來', P.R());
    H.up(x, y - 100); }
});
run('App 模式(手機、有分頁列)', () => {
  const P = sim({ src: ROAM, W: 375, H: 700, page: 'learn.html', app: true, htmlClass: ['app-shell', 'has-tabbar', 'is-tab-root'], build: phonePage, seed: 4 });
  P.step(800);
  const H = hand(P, 'touch'), BAR = 700 - 52;
  ok(P.tappable() && P.R().mode === 'app' && near(P.box().b, BAR, 0.6), 'App 模式:腳踩在分頁列上緣', P.box());
  const [x, y] = mid(P);
  H.down(x, y); P.step(C.holdMs + 20);
  ok(P.layer.classList.contains('is-grab'), '長按抓起來', P.layer.className);
  P.step(16); H.move(x, y + 300);
  ok(P.box().b <= BAR + 0.6, '往下拖:腳底最低只到分頁列上緣,不會拖到分頁列上', P.box().b);
  P.step(16); H.move(x, y - 150);
  for (let i = 1; i <= 3; i++) { P.step(16); H.move(x - 30 * i, y - 150 - 30 * i); }
  P.step(16); H.up(x - 120, y - 270);
  let t = 0, low = 0; while (t < 8000 && !P.R().ground) { P.step(50); t += 50; if (P.box().b > BAR + 0.6) low++; }
  P.step(700);
  ok(P.R().ground && !low && near(P.box().b, BAR, 0.6), '丟出去:落回分頁列上緣,途中不會掉到分頁列下面', { t, low, b: P.box().b });
});
run('鵜鶘也一樣', () => {
  const { P, H, seen, watch } = desk({ seed: 6, mascot: { flag: true, kind: 'pelican' } });
  ok(P.anim.art === 'PelicanArt' && waitTap(P, 20000), '走動的是鵜鶘,等到點得到', { art: P.anim.art, s: P.R() });
  const p = drag(P, H, [[0, -10], [0, -120]]);
  ok(P.layer.classList.contains('is-grab') && P.anim.shown === 'fly', '抓起來、撲翅膀', P.layer.className);
  watch(true);
  for (let i = 1; i <= 4; i++) { P.step(16); H.move(p.x - 35 * i, p.y - 25 * i); }
  P.step(16); H.up(p.x - 175, p.y - 125);
  ok(P.R().move === 'toss', '丟出去', P.R());
  let t = 0; while (t < 8000 && !P.R().ground) { P.step(50); t += 50; }
  const landed = P.R().ground; P.step(700);
  ok(landed && seen.poses.has('land') && seen.minL >= -0.5 && seen.maxR <= 1440.5 && seen.minT >= TOP - 0.5, '落到地面,沒出視窗', { s: P.R(), seen: { minL: seen.minL, maxR: seen.maxR, minT: seen.minT, poses: [...seen.poses] } });
});

console.log((fail ? 'FAILED' : 'OK') + ' pet-roam toss:' + pass + ' 通過,' + fail + ' 失敗');
process.exit(fail ? 1 : 0);
