/* 鵜鶘走動用的畫布留邊(js/pelican-art.js animate 的 pad 選項、js/pet-roam2.js 傳 pad):2026-11-25 審查找到的小問題。
   用法:node tools/test_pelican_pad.js [--tmp <放 Chrome 使用者資料的資料夾,要先建>]
   問題:寵物用到 100 px 以下時(走動:電腦版 78~98、App 橫放 80),鵜鶘舊 happy 第 4、5 格跳最高時頭上的呆毛、run 第 3、5 格的尾巴、
   小尺寸時左緣的筆畫,碰到畫布最外一排像素(舊姿勢有指紋鎖,不能改圖)。
   做法:只改顯示框:animate(canvas, { pad: 3 }) 在上、左、右各多 3 CSS px 的空白(畫布加大、圖往右下偏同樣的量,畫法與縮放一個字不動),
   style 用負邊距抵掉,圖在版面上的位置跟沒留邊一樣;走動(js/pet-roam2.js)只有畫鵜鶘才傳。
   用真的 Chrome(--headless=new,--force-device-scale-factor 1 與 2,--dump-dom 取結果),檢查:
   1. 沒留邊(舊畫法)時真的有墨碰到邊:測試本身有感度。
   2. 留邊後:寵物會用到的八個姿勢(idle、happy、sleep、hungry、eat、nope、walk、run)的每一格、兩組抖動,在 75~120 px
      (75、77、78、80、88、96、98、100、106、108、118、120)、1 倍與 2 倍像素,畫布最外一排(上、下、左、右)都沒有墨。
   3. 留邊的畫布中間那塊,跟沒留邊的畫布是同一張圖(只是整個往右下偏 pad 個裝置像素;反鋸齒在邊緣上差一點點,容許每格 0.2% 的像素差超過 16)。
   4. 版面:style 的寬、高、負邊距加起來跟沒留邊一樣(左緣、上緣、右緣、下緣的位置不變);沒給 pad 時 style 與畫出來的像素
      跟 29767a4(加 pad 之前)的 js/pelican-art.js 逐位元組相同。
   5. 走動(js/pet-roam2.js 用假瀏覽器):開關開、畫鵜鶘時 animate 收到 pad: 3;畫小雞、開關關、沒載吉祥物檔時,收到的選項裡沒有 pad。 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const args = process.argv.slice(2);
const TMP = path.resolve(args.indexOf('--tmp') > -1 ? args[args.indexOf('--tmp') + 1] : os.tmpdir());
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));

let pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; return; }
  fail++;
  console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 500) : ''));
}
const POSES = ['idle', 'happy', 'sleep', 'hungry', 'eat', 'nope', 'walk', 'run'];   // js/pet-mascot.js PET_POSES
const SIZES = [75, 77, 78, 80, 88, 96, 98, 100, 106, 108, 118, 120];
const PAD = 3;
const fileUrl = (p) => 'file:///' + p.replace(/\\/g, '/');

/* 頁面:先載舊版(加 pad 之前)存起來,再載現在這版;每個大小、姿勢、格、抖動各畫一次,量最外一排與逐像素比對 */
function page(oldUrl) {
  return `<!doctype html><meta charset="utf-8"><body><pre id="out">wait</pre>
<script src="${oldUrl}"></script>
<script>window.OLD = window.PelicanArt; window.PelicanArt = null;</script>
<script src="${fileUrl(path.join(REPO, 'js/pelican-art.js'))}"></script>
<script>
(function () {
  const POSES = ${JSON.stringify(POSES)}, SIZES = ${JSON.stringify(SIZES)}, PAD = ${PAD};
  const dpr = window.devicePixelRatio, out = { dpr, edge: {}, bare: {}, inner: [], layout: [], plain: [] };
  const grab = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  function touches(d, w, h) {
    let n = 0;
    const a = (x, y) => d[(y * w + x) * 4 + 3] > 0;
    for (let x = 0; x < w; x++) { if (a(x, 0)) n++; if (a(x, h - 1)) n++; }
    for (let y = 0; y < h; y++) { if (a(0, y)) n++; if (a(w - 1, y)) n++; }
    return n;
  }
  const same = (x, y) => { if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
  for (const size of SIZES) {
    let touchPad = 0, touchBare = 0, innerBad = 0, plainBad = 0, frames = 0;
    for (const p of POSES) {
      const n = window.PelicanArt.frameCount(p);
      for (let k = 0; k < n; k++) for (let v = 0; v < 2; v++) {
        const mk = (A, opt) => { const c = document.createElement('canvas'); document.body.append(c); const a = A.animate(c, Object.assign({ size, fps: 8, maxDpr: 2, pose: 'idle' }, opt)); a.stop(); a.show(k, v, p); return c; };
        const cb = mk(window.PelicanArt, {}), cp = mk(window.PelicanArt, { pad: PAD }), co = mk(window.OLD, {});
        const db = grab(cb), dp = grab(cp), dold = grab(co);
        frames++;
        if (touches(dp.data, dp.width, dp.height)) touchPad++;
        if (touches(db.data, db.width, db.height)) touchBare++;
        if (p !== 'hungry' && (!same(db.data, dold.data) || cb.width !== co.width || cb.height !== co.height)) plainBad++;   // 肚子餓 2026-12-01 換成正面版,不跟舊圖比
        const padD = (dp.width - db.width) / 2;   // 左右各多幾個裝置像素
        // 留邊的畫布是另一塊面積,Chrome 的反鋸齒在個別邊緣像素上會差一點點(實測每格最多十幾個像素,差到 255 的也有):
        // 每格差超過 16 的像素不到 0.2%,算同一張圖;整張偏 1 個像素會差上百個
        let bad = !(padD >= PAD && dp.height - db.height === padD), nd = 0;
        for (let y = 0; !bad && y < db.height; y++) for (let x = 0; x < db.width; x++) {
          const i = (y * db.width + x) * 4, j = ((y + padD) * dp.width + x + padD) * 4;
          if (Math.abs(db.data[i] - dp.data[j]) > 16 || Math.abs(db.data[i + 1] - dp.data[j + 1]) > 16 || Math.abs(db.data[i + 2] - dp.data[j + 2]) > 16 || Math.abs(db.data[i + 3] - dp.data[j + 3]) > 16) nd++;
        }
        if (nd > db.width * db.height * 0.002) bad = true;
        if (bad) innerBad++;
        if (p === 'idle' && k === 0 && v === 0) {
          const s = (c) => ({ w: c.style.width, h: c.style.height, ml: c.style.marginLeft, mt: c.style.marginTop, css: c.style.cssText });
          out.layout.push({ size, bare: s(cb), pad: s(cp), old: s(co) });
        }
        cb.remove(); cp.remove(); co.remove();
      }
    }
    out.edge[size] = touchPad; out.bare[size] = touchBare; out.inner.push([size, innerBad]); out.plain.push([size, plainBad, frames]);
  }
  document.getElementById('out').textContent = JSON.stringify(out);
})();
</script>`;
}

function inChrome(dpr, html) {
  const dir = path.join(TMP, 'pelpad_' + process.pid + '_' + dpr);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'pad.html');
  fs.writeFileSync(file, html);
  const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + path.join(dir, 'profile'), '--force-device-scale-factor=' + dpr,
    '--allow-file-access-from-files', '--virtual-time-budget=60000', '--dump-dom', fileUrl(file)], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 240000 });
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* 留著也沒關係 */ }
  const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(r.stdout || '');
  const t = m ? m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '';
  try { return JSON.parse(t); } catch (e) { return null; }
}

if (!CHROME) { console.log('找不到 Chrome 或 Edge'); process.exit(2); }
let OLDFILE = null;
try {
  const old = execFileSync('git', ['-C', REPO, 'show', '29767a4:js/pelican-art.js'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  fs.mkdirSync(TMP, { recursive: true });
  OLDFILE = path.join(TMP, 'pelican-art-29767a4_' + process.pid + '.js');
  fs.writeFileSync(OLDFILE, old);
} catch (e) { OLDFILE = null; }
ok(!!OLDFILE, '拿得到 29767a4 的 js/pelican-art.js(git show)');

if (OLDFILE) for (const dpr of [1, 2]) {
  const R = inChrome(dpr, page(fileUrl(OLDFILE)));
  ok(!!R && R.dpr === dpr, dpr + ' 倍像素:Chrome 跑得起來、像素比是 ' + dpr, R && R.dpr);
  if (!R) continue;
  ok(R.bare[75] > 0 && R.bare[80] > 0, dpr + ' 倍:沒留邊時 75、80 px 真的有格碰到邊(測試有感度)', R.bare);
  for (const size of SIZES) {
    ok(R.edge[size] === 0, dpr + ' 倍、' + size + ' px、留邊:八個姿勢每一格(兩組抖動)最外一排四邊都沒有墨', { 碰到的格數: R.edge[size] });
  }
  ok(R.inner.every(([s, n]) => n === 0), dpr + ' 倍:留邊的畫布中間跟沒留邊的是同一張圖(只是往右下偏,每格差異像素不到 0.2%)', R.inner.filter(([s, n]) => n));
  ok(R.plain.every(([s, n]) => n === 0), dpr + ' 倍:沒給 pad 時畫出來的像素與 29767a4 逐位元組相同(' + R.plain.reduce((a, b) => a + b[2], 0) + ' 格)', R.plain.filter(([s, n]) => n));
  for (const L of R.layout) {
    const px = (v) => parseFloat(v);
    const pd = -px(L.pad.ml);   // 左邊多出來的 CSS px(= 負邊距)
    ok(L.bare.css === L.old.css && L.bare.ml === '' && L.bare.mt === '', dpr + ' 倍、' + L.size + ' px:沒給 pad 時 style 跟 29767a4 一個字不差', { bare: L.bare.css, old: L.old.css });
    ok(Math.abs(px(L.pad.w) - (px(L.old.w) + 2 * pd)) < 1e-6 && Math.abs(px(L.pad.h) - (px(L.old.h) + pd)) < 1e-6 && Math.abs(px(L.pad.mt) + pd) < 1e-6 && pd >= PAD - 1e-6 && pd <= PAD + 0.5,
      dpr + ' 倍、' + L.size + ' px:留邊的 style 寬 = 原本 + 兩邊、高 = 原本 + 上面,負邊距抵掉(圖的位置不變)', L);
  }
}
if (OLDFILE) { try { fs.unlinkSync(OLDFILE); } catch (e) { /* 留著也沒關係 */ } }

/* ---------- 走動:只有畫鵜鶘才傳 pad ---------- */
{
  const { sim, site, ROAM } = require('./pet_roam_sim.js');
  const one = (mascot) => {
    const P = sim({ src: ROAM, zones: null, size: 'real', W: 375, H: 812, bar: 0, page: 'learn.html', build: site('learn', 375, 812), seed: 1,
      app: true, htmlClass: ['app-shell', 'has-tabbar', 'is-tab-root'], mascot });
    P.step(2000);
    return P.anim.opts;
  };
  const pel = one({ flag: true, kind: 'pelican' }), chick = one({ flag: true, kind: 'chick' }), off = one({ flag: false, kind: 'pelican' }), none = one(null);
  ok(pel.length > 0 && pel.every((o) => o.pad === PAD), '走動、開關開、畫鵜鶘:animate 收到 pad ' + PAD, pel);
  ok(chick.length > 0 && chick.every((o) => !('pad' in o)), '走動、選小雞:animate 的選項裡沒有 pad', chick);
  ok(off.length > 0 && off.every((o) => !('pad' in o)), '走動、開關關:animate 的選項裡沒有 pad', off);
  ok(none.length > 0 && none.every((o) => !('pad' in o)), '走動、沒載吉祥物檔:animate 的選項裡沒有 pad', none);
}

console.log('\n' + pass + ' / ' + (pass + fail) + (fail ? '  (' + fail + ' 項失敗)' : ''));
process.exit(fail ? 1 : 0);
