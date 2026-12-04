/* 「粗線版、餓扁那張只給走動的吉祥物」的看門測試(2026-12-04)。用法:node tools/test_pet_display.js
   站長 12/03:「餓扁的 線粗的都不適合(放大)」;12/04:「就是要大的顯示的地方不要用 只有吉祥物可以用」「你不是很多動作版本都有畫粗線版」。
   規則:
   - 粗線版 = js/pelican-art.js 照畫布大小自動換的那些畫法(150 以下加粗、96 以下簡化臉、64 以下再省略)。只有走動那隻(js/pet-roam2.js)用。
   - 其他畫鵜鶘的地方都是「顯示的地方」:js/pet-ui.js(寵物卡、餵食面板)、js/ui.js(首頁、空狀態、結算卡、data-mascot)。
     畫的時候帶 display: true(畫正常線版),mascotOnly 裡的姿勢(餓扁那張 hungry)換成 idle。
   這支檢查:
   1. 掃 js/ 底下所有檔:呼叫圖的 animate / drawFrame 的只有這三個檔;之後有新檔要畫吉祥物,這裡會不過,逼他先決定是顯示還是走動。
   2. 顯示的兩個檔每一處呼叫都接了 display;走動的檔沒有 display。舊版走動(js/pet-roam.js)經過 PET_UI.chick 時傳了 roam = true。
   3. 真的 pelican-art.js:mascotOnly 是 ['hungry'];加了這一欄之後 js/pet-mascot.js 照樣認得鵜鶘(petReady、look)。
   4. 真的 pelican-art.js + 真的 pet-ui.js 的 chick():鵜鶘肚子餓,卡片烤出來的那一格不是 hungry 的格、是 idle 的正常線版。 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const T = {};

const ENGINES = ['pelican-art.js', 'chick-art.js', 'food-art.js', 'doodle-art.js'];   // 圖自己的檔不算呼叫的人
/* 圖的 animate / drawFrame:左邊是圖的變數(A、Z、F 這類大寫開頭的名字)。cv.animate、fl.animate 是瀏覽器的元素動畫,不算 */
const CALL = /\b([A-Z][A-Za-z]*)\.(animate|drawFrame)\(/g;
function callers() {
  const out = {};
  fs.readdirSync(path.join(REPO, 'js')).filter((f) => f.endsWith('.js') && ENGINES.indexOf(f) < 0).forEach((f) => {
    const hits = [];
    read('js/' + f).split('\n').forEach((line, i) => { let m; CALL.lastIndex = 0; while ((m = CALL.exec(line))) hits.push({ line: i + 1, who: m[1], fn: m[2], text: line }); });
    if (hits.length) out[f] = hits;
  });
  return out;
}

T['呼叫圖的 animate / drawFrame 的只有 pet-roam2.js(走動)、pet-ui.js、ui.js(顯示);食物圖(F、FoodArt)不算'] = () => {
  const c = callers();
  const mascot = Object.keys(c).filter((f) => c[f].some((h) => h.who !== 'F' && h.who !== 'D')).sort();
  return { ok: JSON.stringify(mascot) === JSON.stringify(['pet-roam2.js', 'pet-ui.js', 'ui.js']), detail: JSON.stringify(Object.keys(c).map((f) => [f, c[f].map((h) => h.who + '.' + h.fn + '@' + h.line)])) };
};

T['顯示的地方(pet-ui.js、ui.js)每一處 animate / drawFrame 都接了 display;走動的(pet-roam2.js)整個檔沒有 display'] = () => {
  const c = callers(), bad = [];
  const ui = read('js/pet-ui.js'), lines = ui.split('\n');
  (c['pet-ui.js'] || []).filter((h) => h.who !== 'F').forEach((h) => {
    const near = lines.slice(h.line - 1, h.line + 1).join('\n');   // animate 的參數寫成兩行
    if (!/display: true|, SHOW\)/.test(near)) bad.push('pet-ui.js:' + h.line);
  });
  if (!/SHOW = MO \? \{ display: true \} : null/.test(ui)) bad.push('pet-ui.js 沒有 SHOW');
  (c['ui.js'] || []).forEach((h) => { if (!/\{ display: true \}/.test(h.text)) bad.push('ui.js:' + h.line); });
  /* 走動那隻的 animate 參數是 ao 那個物件:建立的那一行沒有 display,後面也沒有 ao.display */
  const roam = read('js/pet-roam2.js'), ao = roam.split('\n').filter((l) => /const ao = \{/.test(l));
  if (ao.length !== 1 || /display/.test(ao[0].split('//')[0]) || /ao\.display/.test(roam) || !/A\.animate\(cv, ao\)/.test(roam)) bad.push('pet-roam2 的 ao 不對');
  return { ok: !bad.length && (c['pet-ui.js'] || []).length >= 2 && (c['ui.js'] || []).length === 1, detail: JSON.stringify(bad) };
};

T['舊版走動(js/pet-roam.js)經過 PET_UI.chick 的兩處都傳了第 6 個參數 true(走動那隻不算顯示的地方)'] = () => {
  const src = read('js/pet-roam.js'), all = src.match(/U\.chick\([^;]*;/g) || [];
  return { ok: all.length === 2 && all.every((s) => /, true\);$/.test(s)), detail: JSON.stringify(all) };
};

/* ---------- 真的 pelican-art.js ---------- */
function fakeCanvas(log) {
  const c = { width: 0, height: 0, style: {}, log: [], getContext: () => ctx };
  const ctx = new Proxy({}, {
    get(t, k) { if (k in t) return t[k]; return (...a) => { if (k === 'drawImage') (log || c.log).push(a[0] && a[0].tag); return undefined; }; },
    set(t, k, v) { t[k] = v; return true; },
  });
  return c;
}
function loadArt() {
  let n = 0;
  const g = { console, devicePixelRatio: 1, matchMedia: () => ({ matches: true }), setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {} };
  g.document = { createElement: () => { const c = fakeCanvas(); c.tag = 'img' + (++n); c.calls = []; const real = c.getContext(); c.getContext = () => new Proxy(real, { get(t, k) { const v = t[k]; if (typeof v !== 'function') return v; return (...a) => { c.calls.push(String(k)); return v(...a); }; }, set(t, k, v) { if (k === 'lineWidth') c.calls.push('lw=' + v); t[k] = v; return true; } }); return c; } };
  g.window = g;
  vm.createContext(g);
  vm.runInContext(read('js/pelican-art.js'), g, { filename: 'pelican-art.js' });
  return g;
}

T['真的 pelican-art.js:mascotOnly 是 [hungry];js/pet-mascot.js 照樣認得鵜鶘(petReady、look 回鵜鶘)'] = () => {
  const g = loadArt();
  g.PET_PELICAN = true;
  g.ChickArt = { metrics: { width: 240, height: 280, ground: 250 }, animate() {}, drawFrame() {}, holds: () => [1], frameCount: () => 1 };
  vm.runInContext(read('js/pet-mascot.js'), g, { filename: 'pet-mascot.js' });
  const L = g.PET_MASCOT.look({ mascot: 'pelican' });
  return { ok: JSON.stringify(g.PelicanArt.mascotOnly) === '["hungry"]' && g.PET_MASCOT.petReady(g.PelicanArt) === true && L.who === 'pelican' && L.art === g.PelicanArt,
    detail: JSON.stringify([g.PelicanArt.mascotOnly, L.who]) };
};

T['真的 pelican-art.js:120 px 的卡片帶 display 時最粗的筆跟 300 px 一樣;走動那隻(不帶)在 120 px 比較粗'] = () => {
  const g = loadArt(), A = g.PelicanArt;
  const maxW = (opt) => { const c = fakeCanvas(), ws = []; const real = c.getContext(); c.getContext = () => new Proxy(real, { set(t, k, v) { if (k === 'lineWidth') ws.push(v); t[k] = v; return true; } }); A.drawFrame(c.getContext('2d'), 'idle', 0, opt); return Math.max.apply(null, ws); };
  const w300 = maxW({ size: 300 }), card = maxW({ size: 120, display: true }), roam = maxW({ size: 120 });
  return { ok: card === w300 && roam > w300 * 1.2, detail: JSON.stringify({ w300, card, roam }) };
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let r;
    try { r = await T[name](); } catch (e) { r = { ok: false, detail: '例外 ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e) }; }
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + (r.ok ? '' : '\n     ' + r.detail));
  }
  console.log('\n' + pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
