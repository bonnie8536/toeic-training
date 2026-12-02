/* 作答音效的無頭 Chrome 測試:真的頁面、真的練習、假雲端(tools/lesson_e2e_kit.js,不連外網、不用真的帳號)。
   用法:node tools/test_sfx_e2e.js [--port <起始埠,用兩個>] [--debug-port <Chrome 的埠>] [--tmp <放 Chrome 使用者資料的資料夾>]
        [--base <舊版的資料夾,給了才比資料>] [--shots <截圖資料夾>]
   1. 每種練習做一回合(每日練習、刷題、文法、聽力、單字、閱讀、錯題複習):每作答一題看畫面當下顯示答對或答錯(底部回饋條、.verdict、選項標色),
      結束後用 SFX.log() 數 ok、no、done,跟畫面上的對錯題數、結算卡張數一樣;console 錯誤 0。
   2. 關掉開關(tr_sfx_off)後做同樣的一回合:三種都是 0。
   3. 模擬考作答時:三種都是 0。
   4. --base 給了:同一份種子帳號,舊版與新版各做同樣的每日練習與文法單元,結束後 localStorage 除了 tr_sfx_off 以外逐字比對(時間戳另外列)。
   5. --shots 給了:「我的」頁的音效開關截 375 與 1280 兩張(deviceScaleFactor 2)。
   作答時用 Runtime.evaluate 的 userGesture(跟真的點一下一樣算使用者動過頁面;sfx.js 在頁面還沒被點過時不出聲)。 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const X = require('./lesson_e2e_kit.js');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
const PORT = Number(opt('--port')) || 8982, BASE_PORT = PORT + 1, DEBUG = Number(opt('--debug-port')) || PORT + 2;
const TMP = path.resolve(opt('--tmp') || os.tmpdir());
const BASE = opt('--base') ? path.resolve(opt('--base')) : null;
const SHOTS = opt('--shots') ? path.resolve(opt('--shots')) : null;
X.configure({ port: PORT, debug: DEBUG, tmp: TMP, shots: null });
const { J, sleep, ONBOARD, LV, user, tab, freshCloud, seedUser, noErrors } = X;
const LV0 = { listening: 'B', reading: 'B' };

/* ---------- 頁面裡的小幫手 ---------- */
const HELP = `(() => {
  if (window.__sfxHelp) return true;
  window.__sfxHelp = true;
  const vis = (e) => !!e && !e.disabled && e.offsetParent !== null;
  window.__log = () => { const c = window.SFX && SFX.log ? SFX.log().counts : { ok: 0, no: 0, done: 0 }; return { ok: c.ok, no: c.no, done: c.done }; };   // 只數作答三種(結算卡上開心的鵜鶘會多一聲 peliHappy,不在這裡比)
  /* 畫面上的對錯:底部回饋條(專心模式)、.verdict(文法、自然發音、閱讀)、點的那一顆標了 correct 或 wrong(遊戲) */
  window.__state = () => {
    const foot = document.querySelector('.quiz-foot.is-fb');
    return { fb: foot ? (foot.classList.contains('is-ok') ? 'ok' : 'no') : null,
      vOk: document.querySelectorAll('.verdict.ok').length, vBad: document.querySelectorAll('.verdict.bad').length,
      res: document.querySelectorAll('.result-card').length };
  };
  /* 找一組還沒作答的選項,點第 k 個(k 照題數輪換,答對答錯都有) */
  window.__pick = (k) => {
    const groups = new Map();
    document.querySelectorAll('main .opt, main .pair-btn, main .letter-big').forEach((b) => {
      if (!vis(b) || b.closest('.result-detail')) return;
      const g = b.closest('.opts, .pair-row, .letter-row') || b.parentElement;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(b);
    });
    for (const [g, bs] of groups) {
      if (bs.some((b) => /(^| )(picked|correct|wrong|on)( |$)/.test(b.className) || b.getAttribute('aria-pressed') === 'true')) continue;
      const b = bs[k % bs.length];
      b.click();
      window.__clicked = b;
      return 'pick';
    }
    return null;
  };
  window.__next = () => {
    const dlg = document.querySelector('.ui-dialog .ui-dialog-ok');
    if (dlg) { dlg.click(); return 'dialog'; }
    const foot = document.querySelector('.quiz-foot .btn.primary');
    if (vis(foot)) { foot.click(); return 'next'; }
    const act = Array.from(document.querySelectorAll('.quiz-act')).filter((b) => /交卷/.test(b.textContent) && vis(b))[0];
    if (act) { act.click(); return 'submit'; }
    const inner = Array.from(document.querySelectorAll('main .vg-next-row .btn.primary, main .drill-nav-btns .btn.primary')).filter(vis)[0];
    if (inner) { inner.click(); return 'inner'; }
    return null;
  };
  return true;
})()`;
/* 帶 userGesture 的執行(等於使用者點一下) */
async function act(p, expr) {
  const r = await p.send('Runtime.evaluate', { expression: HELP + ';' + expr, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.result && r.result.exceptionDetails) throw new Error('頁面錯誤:' + J(r.result.exceptionDetails).slice(0, 300));
  return r.result && r.result.result ? r.result.result.value : undefined;
}

/* 做一回合:一直作答、按下一題,直到出現結算卡(或 until 成立)。回畫面上的 { ok, no, done } */
async function round(p, o) {
  const seen = { ok: 0, no: 0, done: 0 };
  let k = o.k0 || 0, idle = 0;
  for (let i = 0; i < (o.max || 400); i++) {
    const before = await act(p, '__state()');
    if (before.res > 0 && o.stopAtResult !== false) { seen.done = 1; break; }
    if (o.until && (await o.until(p))) break;
    const picked = await act(p, '__pick(' + k + ')');
    if (picked) {
      k += o.step || 1;
      await sleep(o.pace || 260);
      const after = await act(p, '__state()');
      if (after.fb && after.fb !== before.fb) seen[after.fb]++;
      else if (after.fb) seen[after.fb]++;   // 上一題的回饋條在換題時已清掉,這裡一定是新的
      else if (after.vOk > before.vOk) seen.ok++;
      else if (after.vBad > before.vBad) seen.no++;
      else {
        const c = await act(p, "(() => { const b = window.__clicked; return b ? (b.classList.contains('correct') ? 'ok' : b.classList.contains('wrong') ? 'no' : '') : ''; })()");
        if (c) seen[c]++;
      }
      if (after.res > 0) { seen.done = 1; break; }
      idle = 0;
      continue;
    }
    const n = await act(p, '__next()');
    if (n) { idle = 0; await sleep(o.pace || 260); continue; }
    if (++idle > 30) throw new Error((o.name || '') + ' 卡住了');
    await sleep(200);
  }
  await sleep(1300);   // 等結算卡的 done 排完(答對後緊接著的 done 晚一點才出聲)
  return seen;
}
async function counts(p) { return act(p, '__log()'); }
function same(name, got, want) {
  assert.deepStrictEqual(got, want, name + ':SFX.log ' + J(got) + ' 畫面 ' + J(want));
}

/* ---------- 帳號 ---------- */
const U = user(901, '音效測試');
function cloud() { const c = freshCloud(); seedUser(c, U, { onboard: ONBOARD, levels: LV(LV0) }); return c; }
async function page(url, o) {
  const p = await tab(U, Object.assign({ url, mobile: false }, o || {}));
  await act(p, 'true');
  return p;
}

const T = {};
const RESULTS = [];

T['1 七種練習各做一回合:SFX.log 的 ok、no、done 跟畫面上的對錯與結算卡一樣;console 錯誤 0'] = async () => {
  cloud();
  /* 同一個分頁一路做下去(錯題複習要用到前面刷題答錯的題);每換一頁 SFX.log 從 0 開始 */
  const p2 = await page('grammar.html');
  const g = await p2.eval('TOEIC.grammar[0].id');
  await p2.go('phonics.html', 800);
  const ph = await p2.eval('TOEIC.phonics[0].id');
  await p2.go('reading.html', 800);
  const ar = await p2.eval('TOEIC.articles[0].id');
  const list = [
    ['每日練習(單字)', 'daily.html?part=v', {}],
    ['每日練習(文法)', 'daily.html?part=g', { k0: 1 }],
    ['刷題(P5 一般練習,交卷才對答案)', 'practice.html?part=5', {}],
    ['錯題複習(P5,即時回饋)', 'practice.html?mode=review&part=5', { k0: 1 }],
    ['文法單元的小試身手', 'grammar.html?u=' + encodeURIComponent(g), {}],
    ['聽力訓練(數字與價格)', 'listening.html?sec=n', {}],
    ['聽力訓練(相似音)', 'listening.html?sec=mp', { k0: 1 }],
    ['自然發音', 'phonics.html?u=' + encodeURIComponent(ph), {}],
    ['閱讀文章的抓重點', 'reading.html?id=' + encodeURIComponent(ar), {}],
    ['單字選擇題', 'vocab.html', { start: true }],
  ];
  for (const [name, url, o] of list) {
    await p2.go(url, 1200);
    if (o.start) {
      await act(p2, "(() => { const t = Array.from(document.querySelectorAll('.vg-tile')).find((x) => /單字選擇題/.test(x.textContent)); t.click(); return true; })()");
      await sleep(300);
      await act(p2, "(() => { document.querySelector('.vg-go').click(); return true; })()");
      await sleep(600);
    }
    const seen = await round(p2, Object.assign({ name }, o));
    const got = await counts(p2);
    RESULTS.push([name, seen, got]);
    noErrors(p2, name);
    same(name, got, seen);
  }
  await p2.close();
  const fb = RESULTS.filter((r) => r[1].ok + r[1].no > 0).length;
  assert.ok(fb >= 6, '至少 6 種練習有即時對錯:' + fb);
};

T['2 關掉開關(tr_sfx_off)後做同樣的一回合:三種都是 0'] = async () => {
  cloud();
  const p = await page('daily.html?part=v', { seed: { tr_sfx_off: '1' } });
  await p.settle(1000);
  const seen = await round(p, { name: '關掉開關' });
  const got = await counts(p);
  RESULTS.push(['關掉開關後的每日練習(單字)', seen, got]);
  assert.ok(seen.ok + seen.no > 0 && seen.done === 1, '畫面上有對錯與結算卡');
  same('關掉開關', got, { ok: 0, no: 0, done: 0 });
  noErrors(p, '關掉開關');
  await p.close();
};

T['3 模擬考作答時:三種都是 0'] = async () => {
  cloud();
  const p = await page('mock.html');
  await p.settle(1200);
  await act(p, "(() => { const b = document.querySelector('main .btn.primary'); b.click(); return true; })()");
  await sleep(1200);
  await act(p, "(() => { const d = document.querySelector('.ui-dialog .ui-dialog-ok'); if (d) d.click(); return true; })()");
  await sleep(800);
  let picked = 0;
  for (let i = 0; i < 12; i++) {
    if (await act(p, '__pick(' + i + ')')) picked++;
    await sleep(200);
    await act(p, "(() => { const b = Array.from(document.querySelectorAll('.quiz-foot .btn.primary')).find((x) => /下一題/.test(x.textContent)); if (b) b.click(); return true; })()");
    await sleep(250);
  }
  const got = await counts(p);
  RESULTS.push(['模擬考作答 ' + picked + ' 題', { ok: 0, no: 0, done: 0 }, got]);
  assert.ok(picked >= 3, '模擬考有作答:' + picked);
  same('模擬考', got, { ok: 0, no: 0, done: 0 });
  noErrors(p, '模擬考');
  await p.close();
};

/* ---------- 資料比對:舊版與新版各做同樣的一回合 ---------- */
const TS = /\b1[6-9]\d{11}\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;
async function dataRun(origin) {
  cloud();
  const p = await tab(U, { url: 'grammar.html', origin });
  const g = await p.eval('TOEIC.grammar[0].id');
  for (const url of ['daily.html?part=v', 'grammar.html?u=' + encodeURIComponent(g)]) {
    await p.go(url, 1200);
    await round(p, { name: url });
  }
  await p.settle(1500);
  const ls = await p.eval('(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; })()');
  noErrors(p, origin);
  await p.close();
  return ls;
}
T['4 資料:同一份種子,舊版與新版做同樣的每日練習與文法單元,localStorage 除了 tr_sfx_off 以外逐字相同(時間戳另列)'] = async () => {
  if (!BASE) { RESULTS.push(['資料比對', '沒給 --base,跳過', null]); return; }
  const srv = await X.serve(BASE, BASE_PORT);
  try {
    const oldLs = await dataRun('http://127.0.0.1:' + BASE_PORT);
    const newLs = await dataRun('http://127.0.0.1:' + PORT);
    const keys = Array.from(new Set(Object.keys(oldLs).concat(Object.keys(newLs)))).filter((k) => k !== 'tr_sfx_off').sort();
    const exact = [], stamp = [], diff = [];
    keys.forEach((k) => {
      if (oldLs[k] === newLs[k]) exact.push(k);
      else if (typeof oldLs[k] === 'string' && typeof newLs[k] === 'string' && oldLs[k].replace(TS, 'T') === newLs[k].replace(TS, 'T')) stamp.push(k);
      else diff.push(k);
    });
    RESULTS.push(['資料比對', { 鍵數: keys.length, 逐字相同: exact.length, 只差時間戳: stamp, 不同: diff, 新版有tr_sfx_off: 'tr_sfx_off' in newLs }, null]);
    assert.deepStrictEqual(diff, [], '不同的鍵:' + J(diff.map((k) => [k, String(oldLs[k]).slice(0, 160), String(newLs[k]).slice(0, 160)])));
    assert.ok(!('tr_sfx_off' in newLs), '沒按開關不該有 tr_sfx_off');
  } finally { srv.close(); }
};

T['5 「我的」頁的音效開關:預設開;按了關掉寫 tr_sfx_off、再按打開拿掉並播一次 ok;截圖'] = async () => {
  cloud();
  const p = await page('me.html');
  await p.settle(1500);
  const sw = await p.eval("(() => { const b = document.querySelector('[aria-labelledby=\"me-sfx-l\"]'); const l = document.getElementById('me-sfx-l'); return b ? { role: b.getAttribute('role'), on: b.getAttribute('aria-checked'), label: l && l.textContent, cls: b.className, list: b.closest('.me-list').textContent } : null; })()");
  assert.ok(sw && sw.role === 'switch' && sw.on === 'true' && sw.label === '音效' && sw.cls === 'pet-switch', J(sw));
  if (SHOTS) await shots(p);
  await act(p, "(() => { document.querySelector('[aria-labelledby=\"me-sfx-l\"]').click(); return true; })()");
  const off = await p.eval("[document.querySelector('[aria-labelledby=\"me-sfx-l\"]').getAttribute('aria-checked'), localStorage.getItem('tr_sfx_off'), SFX.log().counts.ok]");
  await sleep(200);
  await act(p, "(() => { document.querySelector('[aria-labelledby=\"me-sfx-l\"]').click(); return true; })()");
  await sleep(300);
  const on = await p.eval("[document.querySelector('[aria-labelledby=\"me-sfx-l\"]').getAttribute('aria-checked'), localStorage.getItem('tr_sfx_off'), SFX.log().counts.ok]");
  RESULTS.push(['「我的」開關', { 列: sw.list, 關: off, 開: on }, null]);
  assert.deepStrictEqual(off, ['false', '1', 0]);
  assert.deepStrictEqual(on, ['true', null, 1]);
  noErrors(p, '我的');
  await p.close();
};
async function shots(p) {
  fs.mkdirSync(SHOTS, { recursive: true });
  for (const [w, h, mobile] of [[375, 812, true], [1280, 900, false]]) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile });
    await sleep(700);
    const box = await p.eval("(() => { const r = document.querySelector('[aria-labelledby=\"me-sfx-l\"]').closest('.me-list').getBoundingClientRect(); return [r.top + scrollY, r.height]; })()");
    const y = Math.max(0, Math.round(box[0] - 260));
    const full = Number(await p.eval('document.documentElement.scrollHeight'));
    const hh = Math.min(full - y, Math.round(box[1] + 420));
    const r = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width: w, height: hh, scale: 1 } });
    fs.writeFileSync(path.join(SHOTS, '我的_音效開關_' + w + '.png'), Buffer.from(r.result.data, 'base64'));
  }
  await p.metrics(...p.size);
}

(async () => {
  let pass = 0, fail = 0;
  await X.start();
  try {
    for (const name of Object.keys(T)) {
      try { await T[name](); pass++; console.log('PASS ' + name); }
      catch (e) { fail++; console.log('FAIL ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n    ')); }
      await X.closeAll();
    }
  } finally { await X.stop(); }
  RESULTS.forEach((r) => console.log('  ' + r[0] + ':畫面 ' + J(r[1]) + (r[2] ? ' / SFX.log ' + J(r[2]) : '')));
  console.log('\n' + pass + ' / ' + (pass + fail) + ' 通過');
  process.exit(fail ? 1 : 0);
})();
