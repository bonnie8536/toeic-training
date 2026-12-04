/* 塗鴉鵜鶘(js/pelican-art.js,version 6:本體、待機,加上開心、尷尬、看書、睡覺、白日夢、坐著看書六個姿勢,再加寵物用的 9 個姿勢)的測試。
   用法:node tools/test_pelican_art.js
   在 Node 裡跑,用假的 canvas 記下每一個繪圖呼叫(含每個數字的完整值)和每一次設定的顏色、筆粗,檢查:
   - 介面:姿勢清單、格數、holds、靜止格、速度、metrics、version。
   - 同樣的參數畫兩次,呼叫序列一模一樣;換抖動組、換格會不一樣。
   - 播放:照 holds 展開的順序循環、間隔跟著速度;減少動態時只畫靜止格、不開計時器;show 會停計時器;onTick 裡換姿勢不會多留計時器。
   - 不讀寫任何儲存、不用 Math.random。
   - 畫出來的點都在畫布裡;全身不出現藍色系;白色身體真的有塗白(一大片純白,蓋住身體、頭和上嘴)。
   - 第二版:墨線有輕重;嘴袋的黃色是一束一束、方向不一的掃筆。
   - version 2:姿勢清單照順序是 idle、happy、oops、read、sleep;各姿勢的格數、holds、靜止格、速度(尷尬和看書比待機慢、睡覺最慢);
     每個姿勢的每一格都畫得出來、畫兩次一樣、不超出畫布、沒有藍色、白色身體有塗白;減少動態時換到哪個姿勢都只畫那個姿勢的靜止格;
     看書那幾格多了書頁的白色。
   - version 3:看書改成正面捧書:每一格都有一本書(一大片白色、在身體下半),書沒有任何黃色,嘴袋的黃色跟書頂之間留白縫;
     其他姿勢沒有書;睡覺的 z 和呆毛離畫布上緣至少 8%。
   - 第七版(仍是 version 3):看書(正面)跟其他姿勢互換時淡出淡入(約 150 ms,用 requestAnimationFrame;減少動態時不做),
     側面姿勢之間互換不淡入淡出。
   - version 4(第八版):姿勢清單最後多了 daydream 白日夢,上面每一條通用規則(格數、holds、速度、畫兩次一樣、不超出畫布、
     沒有藍色、白色身體有塗白、減少動態只畫靜止格)都照樣檢查它;另外檢查:趴著(身體寬比高多很多、肚子貼地、比站著低)、
     腳往後伸出屁股、身體上面左中右三本書(一本黃色封面)且各格上下飄而身體不動、跟站著的姿勢互換時淡出淡入。
   - 第九版(寵物):再多 9 個寵物姿勢 hungry、eat、nope、walk、run、takeoff、fly、land、flop。上面的通用規則(畫兩次一樣、不超出畫布、
     只三色、白色身體有塗白、減少動態只畫靜止格、照自己的 holds 播)一起檢查;另外:舊 6 姿勢的畫法跟 c9c0366 逐字相同(指紋基準
     tools/fixtures/pelican_art_c9c0366.json)、新姿勢的格數 / fps / 靜止格 / holds、facing、travel、cues(bite 在格數內、tip 在畫布內、
     eat 第 3 與 5 格嘴尖同點)、flyPlan 形狀、flyRise、seedIndex、onTick 回 travel、fly 照 flyPlan 播、筆粗算進去也不出畫布、
     腳不滑(設計值,和量線條抖動後的實際位置)。
   - 第九版(gaze):姿勢清單多了 gaze 坐著抬眼看書(首頁用),上面每一條通用規則都照樣檢查它;另外檢查:
     12 格、每格 1 拍、每秒 4 張、靜止格第 0 格;種子編號固定(idle 0 … daydream 5、gaze 6);
     每一格、64~300 各種大小的點離畫布邊至少一個線寬的一半加 1(墨線不碰畫布邊);只用墨黑、黃、純白;每一格都有書的白色(左上方)。
   - version 6(第十版):兩條線的第九版併在一起,姿勢清單是舊 7 個(含 gaze)接寵物 9 個;種子編號 SEED_NO 舊 7 個照舊、寵物 9 個是 6~14
     (hungry 跟 gaze 同是 6,見 SEED_NO 那條測試的註解)。 */
const OLD6 = ['idle', 'happy', 'oops', 'read', 'sleep', 'daydream'];          // 第九版之前的 6 個(指紋基準 c9c0366)
const POSES = OLD6.concat(['gaze']);                                          // 寵物以外的 7 個(gaze 是首頁的第九版)
const NEWP = ['hungry', 'eat', 'nope', 'walk', 'run', 'takeoff', 'fly', 'land', 'flop'];   // 第九版(寵物):寵物用的 9 個
const ALL = POSES.concat(NEWP);
/* 各姿勢的格數範圍 */
const FRAMES = { idle: [7, 10], happy: [9, 11], oops: [8, 10], read: [7, 9], sleep: [6, 8], daydream: [10, 13], gaze: [12, 12] };
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const crypto = require('crypto');

const REPO = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(REPO, 'js/pelican-art.js'), 'utf8');
const SIZES = [52, 96, 120, 160, 180, 300];

/* ---------- 假的 canvas:記下每一個呼叫和屬性設定 ---------- */
const digest = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
const fmt = (v) => (v && typeof v === 'object' && Array.isArray(v.log) ? 'img:' + digest(v.log.join('\n')) : String(v));
function makeCanvas() {
  const log = [];
  const c = { width: 300, height: 150, style: {}, log };
  const props = {};
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'canvas') return c;
      if (k in props) return props[k];
      return (...a) => { log.push(String(k) + '(' + a.map(fmt).join(',') + ')'); };
    },
    set(t, k, v) { props[k] = v; log.push(String(k) + '=' + fmt(v)); return true; },
  });
  c.getContext = () => ctx;
  return c;
}

/* 一個獨立的假頁面:自己的計時器、自己的 PelicanArt。碰到任何儲存就記下來;Math.random 一被呼叫就丟例外 */
function makeEnv(opt) {
  const o = Object.assign({ dpr: 1, reduce: false, raf: false }, opt);
  const timers = new Map(), touched = [], frames = [], clock = { t: 0 };
  let tid = 0;
  const g = {
    console, devicePixelRatio: o.dpr,
    matchMedia: () => ({ matches: o.reduce }),
    setInterval: (fn, ms) => { timers.set(++tid, { fn, ms }); return tid; },
    clearInterval: (id) => { timers.delete(id); },
    setTimeout: (fn, ms) => { timers.set(++tid, { fn, ms, once: true }); return tid; },
    clearTimeout: (id) => { timers.delete(id); },
    document: { createElement: () => makeCanvas() },
  };
  if (o.raf) {                                   // 淡入淡出用:requestAnimationFrame 記下來由測試手動推進,時間也由測試撥
    g.requestAnimationFrame = (fn) => { frames.push(fn); return frames.length; };
    g.performance = { now: () => clock.t };
  }
  ['localStorage', 'sessionStorage', 'indexedDB'].forEach((k) => Object.defineProperty(g, k, { get() { touched.push(k); return undefined; } }));
  Object.defineProperty(g.document, 'cookie', { get() { touched.push('cookie'); return ''; }, set() { touched.push('cookie'); } });
  g.window = g;
  vm.createContext(g);
  vm.runInContext('Math.random = function () { throw new Error("用了 Math.random"); };', g);
  vm.runInContext(o.src || SRC, g, { filename: 'pelican-art.js' });
  const flush = (ms) => { clock.t += ms; const list = frames.splice(0); list.forEach((fn) => fn()); return list.length; };
  return { A: g.PelicanArt, g, timers, touched, clock, flush, intervals: () => [...timers.values()].filter((t) => !t.once) };
}
const ART = makeEnv().A;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function frameLog(A, pose, k, variant, size, seed) {
  const c = makeCanvas();
  A.drawFrame(c.getContext('2d'), pose, k, seed === undefined ? { variant, size } : { variant, size, seed });
  return c.log;
}
/* 某個大小、某個 dpr 下,烤好的每一格(含開頭那一下 scale)的指紋 → [格, 抖動組] */
function bakedMap(A, pose, size, dpr, seed) {
  const px = size / A.metrics.width * dpr, m = new Map();
  for (let k = 0; k < A.frameCount(pose); k++) for (const v of [0, 1]) {
    m.set('img:' + digest(['scale(' + px + ',' + px + ')'].concat(frameLog(A, pose, k, v, size, seed)).join('\n')), [k, v]);
  }
  return m;
}
const painted = (canvas) => canvas.log.filter((l) => l.startsWith('drawImage(')).map((l) => l.slice(10).split(',')[0]);
const nums = (l) => l.slice(l.indexOf('(') + 1, -1).split(',').map(Number);

/* 從呼叫記錄裡抓出每一個用到的點(arc 用圓心加減半徑) */
function points(log) {
  const pts = [];
  log.forEach((l) => {
    if (/^(moveTo|lineTo)\(/.test(l)) { const [x, y] = nums(l); pts.push([x, y]); }
    else if (l.startsWith('quadraticCurveTo(')) { const [a, b, c, d] = nums(l); pts.push([a, b], [c, d]); }
    else if (l.startsWith('arc(')) { const [x, y, r] = nums(l); pts.push([x - r, y - r], [x + r, y + r]); }
  });
  return pts;
}
/* 每一次 fill() 的多邊形和當時的填色 */
function fills(log) {
  const out = [];
  let color = null, path = [];
  log.forEach((l) => {
    if (l.startsWith('fillStyle=')) color = l.slice(10);
    else if (l === 'beginPath()') path = [];
    else if (/^(moveTo|lineTo)\(/.test(l)) path.push(nums(l));
    else if (l === 'fill()') out.push({ color, path: path.slice() });
  });
  return out;
}
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
function inside(p, [x, y]) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/* 藍色系:藍色明顯比紅、綠都多(#0b72c4、淡藍 #dbeaf7 這種都算) */
function bluish(css) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(css).trim());
  if (!m) return true;                           // 不是 #rrggbb 的顏色一律當可疑
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return b > r + 12 && b >= g;
}

const T = {};

/* ---------- 介面 ---------- */
T['姿勢清單、version、metrics、速度'] = () => {
  const d = [];
  if (!eq(ART.poses, ALL)) d.push('poses ' + JSON.stringify(ART.poses));
  if (ART.version !== 6) d.push('version ' + ART.version);
  if (!eq(ART.metrics, { width: 300, height: 280, ground: 258 })) d.push('metrics ' + JSON.stringify(ART.metrics));
  if (!POSES.every((p) => ART.fps[p] > 0 && ART.fps[p] <= 8)) d.push('fps ' + JSON.stringify(ART.fps));
  // 尷尬比待機慢、看書不比待機快、睡覺最慢
  const f = ART.fps;
  if (!(f.oops < f.idle && f.read <= f.idle && POSES.every((p) => p === 'sleep' || f.sleep < f[p]))) d.push('速度順序 ' + JSON.stringify(f));
  ['animate', 'drawFrame', 'frameCount', 'holds'].forEach((k) => { if (typeof ART[k] !== 'function') d.push(k + ' 不是函式'); });
  return { ok: !d.length, detail: d.join(';') };
};
T['idle 約 8 格,holds 是正整數、一圈 2 到 4 秒;靜止格在範圍內;不認得的姿勢格數是 0'] = () => {
  const n = ART.frameCount('idle'), h = ART.holds('idle');
  const beats = h.reduce((a, b) => a + b, 0), sec = beats / ART.fps.idle;
  const ok = n >= 7 && n <= 10 && h.length === n && h.every((x) => Number.isInteger(x) && x >= 1 && x <= 4)
    && sec >= 2 && sec <= 4 && Number.isInteger(ART.calm.idle) && ART.calm.idle >= 0 && ART.calm.idle < n
    && ART.frameCount('zzz') === 0 && eq(ART.holds('zzz'), []);
  return { ok, detail: JSON.stringify({ n, h, sec, calm: ART.calm }) };
};

T['新姿勢:格數、holds(正整數、1 到 3)、靜止格都在範圍內;一圈的秒數合理(開心 1~3 秒,其他 2~5 秒)'] = () => {
  const d = [], info = {};
  POSES.slice(1).forEach((p) => {
    const n = ART.frameCount(p), h = ART.holds(p), c = ART.calm[p];
    const sec = h.reduce((a, b) => a + b, 0) / ART.fps[p];
    info[p] = { n, sec: +sec.toFixed(2), calm: c };
    if (!(n >= FRAMES[p][0] && n <= FRAMES[p][1])) d.push(p + ' 格數 ' + n);
    if (!(h.length === n && h.every((x) => Number.isInteger(x) && x >= 1 && x <= 3))) d.push(p + ' holds ' + JSON.stringify(h));
    if (!(Number.isInteger(c) && c >= 0 && c < n)) d.push(p + ' 靜止格 ' + c);
    const [lo, hi] = p === 'happy' ? [1, 3] : [2, 5];
    if (!(sec >= lo && sec <= hi)) d.push(p + ' 一圈 ' + sec.toFixed(2) + ' 秒');
  });
  return { ok: !d.length, detail: d.join(';') + ' ' + JSON.stringify(info) };
};

/* ---------- 畫法固定 ---------- */
T['同樣的參數畫兩次,呼叫序列相同(每個姿勢的每一格、兩種抖動、6 種大小);換抖動組、換格、換種子都不一樣'] = () => {
  const B = makeEnv().A, d = [];
  let n = 0, want = 0;
  for (const pose of ALL) for (const size of SIZES) for (let k = 0; k < ART.frameCount(pose); k++) {
    const a0 = frameLog(ART, pose, k, 0, size).join('\n'), a1 = frameLog(ART, pose, k, 1, size).join('\n');
    const b0 = frameLog(B, pose, k, 0, size).join('\n'), again = frameLog(ART, pose, k, 0, size).join('\n');
    n++;
    if (a0 !== b0 || a0 !== again) d.push(pose + ' ' + size + ' 第 ' + k + ' 格畫兩次不同');
    if (a0 === a1) d.push(pose + ' ' + size + ' 第 ' + k + ' 格兩種抖動一樣');
    if (a0.length < 2000) d.push(pose + ' ' + size + ' 第 ' + k + ' 格幾乎沒畫');
    if (k && a0 === frameLog(ART, pose, k - 1, 0, size).join('\n')) d.push(pose + ' ' + size + ' 第 ' + k + ' 格跟前一格一樣');
  }
  ALL.forEach((p) => { want += SIZES.length * ART.frameCount(p); });
  if (frameLog(ART, 'idle', 0, 0, 180, 7).join('\n') === frameLog(ART, 'idle', 0, 0, 180, 8).join('\n')) d.push('換種子沒變');
  // 不同姿勢的同一格不會畫成一樣(各姿勢的種子不同)
  if (frameLog(ART, 'idle', 0, 0, 180).join('\n') === frameLog(ART, 'oops', 0, 0, 180).join('\n')) d.push('idle 和 oops 第 0 格一樣');
  return { ok: !d.length && n === want, detail: n + ' 組;' + d.slice(0, 8).join('、') };
};

/* ---------- 播放 ---------- */
function run(opt, n, envOpt) {
  const env = makeEnv(Object.assign({ dpr: 2 }, envOpt));
  const canvas = makeCanvas(), ticks = [];
  const a = env.A.animate(canvas, Object.assign({ size: 180, fps: 8, maxDpr: 2, pose: 'idle', onTick: (t) => ticks.push(t) }, opt));
  for (let i = 1; i < n; i++) { const iv = env.intervals(); if (iv.length) iv[0].fn(); }
  return { env, a, canvas, ticks };
}
T['animate:照 holds 展開的順序循環,抖動組每圈輪替;間隔 1000/5 ms(基準 fps 8),setFps(4) 變兩倍;畫布大小照 size'] = () => {
  const { env, a, canvas, ticks } = run({}, 60);
  const want = [];
  ART.holds('idle').forEach((h, k) => { for (let j = 0; j < h; j++) want.push(k); });
  const got = ticks.map((t) => t.frame);
  const seqOk = got.every((k, i) => k === want[i % want.length]);
  const map = bakedMap(env.A, 'idle', 180, 2), kv = painted(canvas).map((x) => map.get(x));
  const kvOk = kv.length === 60 && kv.every((x, i) => x && x[0] === want[i % want.length]);
  const vary = new Set(kv.filter(Boolean).map((x) => x[1])).size === 2;
  const ms0 = env.intervals().map((t) => t.ms);
  a.setFps(4);
  const ms1 = env.intervals().map((t) => t.ms);
  const sizeOk = canvas.width === 360 && canvas.height === 336 && canvas.style.width === '180px' && canvas.style.height === '168px';
  a.stop();
  const ok = seqOk && kvOk && vary && eq(ms0, [200]) && eq(ms1, [400]) && a.fps === 2.5 && sizeOk && env.intervals().length === 0;
  return { ok, detail: JSON.stringify({ seqOk, kvOk, vary, ms0, ms1, fps: a.fps, w: canvas.width, h: canvas.height, style: canvas.style }) };
};
T['variants: 1 時只用抖動組 0'] = () => {
  const { env, canvas } = run({ variants: 1 }, 40);
  const map = bakedMap(env.A, 'idle', 180, 2), kv = painted(canvas).map((x) => map.get(x));
  return { ok: kv.length === 40 && kv.every((x) => x && x[1] === 0), detail: JSON.stringify(kv.slice(0, 6)) };
};
T['減少動態:只畫靜止格、不開計時器;setPose、setFps 之後也一樣;show 也畫靜止格'] = () => {
  const { env, a, canvas, ticks } = run({}, 1, { reduce: true });
  const map = bakedMap(env.A, 'idle', 180, 2);
  const calm = ART.calm.idle;
  const c0 = painted(canvas).map((x) => map.get(x));
  const iv0 = env.intervals().length;
  a.setPose('idle'); a.setFps(4);
  a.show(calm === 3 ? 4 : 3, 1);
  const all = painted(canvas).map((x) => map.get(x));
  const ok = a.reducedMotion === true && iv0 === 0 && env.intervals().length === 0 && ticks.length === 0
    && c0.length === 1 && all.length === 4 && all.every((x) => x && x[0] === calm && x[1] === 0);
  return { ok, detail: JSON.stringify({ iv0, left: env.intervals().length, all, ticks: ticks.length }) };
};
T['減少動態:setPose 換到每個新姿勢都只畫那個姿勢的靜止格、不開計時器;show 指定姿勢也一樣'] = () => {
  const { env, a, canvas } = run({}, 1, { reduce: true });
  const d = [];
  ALL.forEach((p) => {
    const map = bakedMap(env.A, p, 180, 2);
    const start = painted(canvas).length;
    a.setPose(p);
    a.show(ART.calm[p] + 1, 1, p);
    const got = painted(canvas).slice(start).map((x) => map.get(x));
    if (!(got.length === 2 && got.every((x) => x && x[0] === ART.calm[p] && x[1] === 0))) d.push(p + ' ' + JSON.stringify(got));
    if (a.pose !== p) d.push(p + ' pose 是 ' + a.pose);
  });
  return { ok: !d.length && env.intervals().length === 0, detail: d.join(';') + ' 計時器 ' + env.intervals().length };
};
T['播放新姿勢:setPose 之後照該姿勢的 holds 循環,間隔照該姿勢的速度'] = () => {
  const d = [];
  ALL.slice(1).forEach((p) => {
    const { env, a, ticks } = run({ pose: p }, 40);
    const want = [];
    if (p === 'fly') ART.flyPlan.forEach((q) => want.push(q[0]));        // 第九版:飛照 flyPlan 播,不看 holds
    else ART.holds(p).forEach((h, k) => { for (let j = 0; j < h; j++) want.push(k); });
    const got = ticks.map((t) => t.frame);
    if (!(got.length === 40 && got.every((k, i) => k === want[i % want.length]))) d.push(p + ' 順序 ' + got.slice(0, 12).join(','));
    const ms = env.intervals().map((t) => t.ms);
    if (!eq(ms, [1000 / ART.fps[p]])) d.push(p + ' 間隔 ' + JSON.stringify(ms));
    a.stop();
  });
  return { ok: !d.length, detail: d.join(';') };
};
T['show 會停掉計時器、只畫指定那一格(格號取餘數,負的也行)'] = () => {
  const { env, a, canvas } = run({}, 5);
  const before = env.intervals().length;
  const map = bakedMap(env.A, 'idle', 180, 2), n = ART.frameCount('idle');
  const start = painted(canvas).length;
  a.show(3, 1); a.show(n + 2, 0); a.show(-1, 1);
  const shown = painted(canvas).slice(start).map((x) => map.get(x));
  const ok = before === 1 && env.intervals().length === 0 && eq(shown, [[3, 1], [2, 0], [n - 1, 1]]);
  return { ok, detail: JSON.stringify({ before, after: env.intervals().length, shown }) };
};
T['重入:onTick 裡呼叫 setPose 只留一個計時器,stop() 之後一個都不剩'] = () => {
  const env = makeEnv({ dpr: 1 });
  const canvas = makeCanvas();
  let a = null, n = 0;
  a = env.A.animate(canvas, { size: 120, pose: 'idle', onTick: () => { if (a && n++ < 3) a.setPose('idle'); } });
  for (let i = 0; i < 6; i++) env.intervals()[0].fn();
  const live = env.intervals().length;
  a.stop();
  return { ok: live === 1 && env.intervals().length === 0, detail: 'live ' + live + ',stop 後 ' + env.intervals().length };
};
T['看書跟其他姿勢互換時淡出淡入約 150 ms(之後回到不透明);側面姿勢互換、減少動態時都不淡入淡出'] = () => {
  const d = [];
  const alphas = (c, from) => c.log.slice(from).filter((l) => l.startsWith('globalAlpha=')).map((l) => +l.slice(12));
  const env = makeEnv({ dpr: 1, raf: true }), c = makeCanvas();
  const a = env.A.animate(c, { size: 120, pose: 'idle' });
  let mark = c.log.length;
  a.setPose('happy');                                         // 側面 → 側面:不淡入淡出
  if (alphas(c, mark).length || env.flush(16)) d.push('idle → happy 有淡入淡出');
  mark = c.log.length;
  a.setPose('read');                                          // 側面 → 正面:淡入淡出
  const first = alphas(c, mark);
  if (!(first.length >= 2 && first[0] > 0.9 && first[1] < 0.1)) d.push('happy → read 第一張不是從舊畫面開始淡 ' + JSON.stringify(first));
  let n = 0, prev = first[1];
  for (let ms = 0; ms < 200; ms += 40) {
    const m = c.log.length;
    env.flush(40); n++;
    const al = alphas(c, m);
    if (al.length && !(al[1] >= prev)) d.push('新畫面沒有越來越清楚 ' + JSON.stringify(al));
    if (al.length) prev = al[1];
  }
  mark = c.log.length;
  if (env.flush(40)) d.push('150 ms 之後還在跑');
  env.intervals()[0].fn();                                     // 淡完之後照常播放,不再改透明度
  if (alphas(c, mark).length) d.push('淡完還在改透明度');
  mark = c.log.length;
  a.setPose('sleep');                                         // 正面 → 側面:也淡入淡出
  if (!alphas(c, mark).length) d.push('read → sleep 沒有淡入淡出');
  a.stop();
  const env2 = makeEnv({ dpr: 1, raf: true, reduce: true }), c2 = makeCanvas();
  const b = env2.A.animate(c2, { size: 120, pose: 'idle' });
  b.setPose('read'); b.setPose('idle');
  if (alphas(c2, 0).length || env2.flush(16)) d.push('減少動態時還在淡入淡出');
  return { ok: !d.length, detail: d.join(';') };
};
T['不讀寫任何儲存、不用 Math.random(原始碼裡也沒有這些字)'] = () => {
  const { env } = run({}, 30);
  const B = env.A;
  for (const size of SIZES) frameLog(B, 'idle', 0, 1, size);
  const words = ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'Math.random'].filter((w) => SRC.includes(w));
  return { ok: !env.touched.length && !words.length, detail: JSON.stringify({ touched: env.touched, words }) };
};

/* ---------- 畫出來的東西 ---------- */
T['所有點都在畫布裡(每個姿勢的每一格、兩種抖動、6 種大小,離邊至少 1 px,300×280)'] = () => {
  const W = ART.metrics.width, H = ART.metrics.height, bad = [];
  let worst = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pose of ALL) for (const size of SIZES) for (let k = 0; k < ART.frameCount(pose); k++) for (const v of [0, 1]) {
    points(frameLog(ART, pose, k, v, size)).forEach(([x, y]) => {
      worst = [Math.min(worst[0], x), Math.min(worst[1], y), Math.max(worst[2], x), Math.max(worst[3], y)];
      if (!(x >= 1 && x <= W - 1 && y >= 1 && y <= H - 1)) bad.push(pose + ' ' + size + '/' + k + '/' + v + ' ' + x.toFixed(1) + ',' + y.toFixed(1));
    });
  }
  return { ok: !bad.length, detail: '範圍 ' + worst.map((x) => x.toFixed(1)).join(',') + ';超出 ' + bad.length + ':' + bad.slice(0, 6).join('、') };
};
T['全身不出現藍色系:每個姿勢(含看書的書)所有填色和線色只有墨黑、黃、純白三種'] = () => {
  const seen = new Set();
  for (const pose of ALL) for (const size of SIZES) for (let k = 0; k < ART.frameCount(pose); k++) for (const v of [0, 1]) {
    frameLog(ART, pose, k, v, size).forEach((l) => { if (/^(fillStyle|strokeStyle)=/.test(l)) seen.add(l.split('=')[1].toLowerCase()); });
  }
  const list = [...seen].sort();
  const blue = list.filter(bluish);
  return { ok: !blue.length && eq(list, ['#151515', '#ffe100', '#ffffff']), detail: JSON.stringify({ list, blue }) };
};
T['白色身體有實際塗白:每一格都有一大片純白填色,蓋住頭、身體、上嘴和嘴袋,而且在黃色塗鴉和外框之前塗'] = () => {
  const d = [];
  const probes = { 頭: [190, 75], 身體: [215, 150], 肚子: [170, 225], 上嘴: [70, 103], 嘴袋: [100, 160] };
  for (const size of SIZES) for (let k = 0; k < ART.frameCount('idle'); k++) {
    const log = frameLog(ART, 'idle', k, 0, size);
    const white = fills(log).filter((f) => f.color === '#ffffff').sort((a, b) => area(b.path) - area(a.path));
    if (!white.length) { d.push(size + '/' + k + ' 沒有塗白'); continue; }
    const big = white[0].path, A = area(big);
    if (A < 25000) d.push(size + '/' + k + ' 白色面積只有 ' + Math.round(A));
    Object.entries(probes).forEach(([name, p]) => { if (!inside(big, p)) d.push(size + '/' + k + ' ' + name + '沒塗到'); });
    const iWhite = log.indexOf('fillStyle=#ffffff'), iYellow = log.indexOf('strokeStyle=#ffe100');
    const iOutline = log.findIndex((l, i) => i > iYellow && l === 'strokeStyle=#151515');
    if (!(iWhite >= 0 && iWhite < iYellow && iYellow < iOutline)) d.push(size + '/' + k + ' 塗白的順序不對');
    if (white.length < 4) d.push(size + '/' + k + ' 翅膀或呆毛沒塗白');
  }
  return { ok: !d.length, detail: d.slice(0, 8).join('、') };
};
T['新姿勢的白色身體也有塗白:每一格最大一片純白夠大、蓋住肚子中間,在黃色和外框之前塗;翅膀和呆毛也塗白'] = () => {
  const d = [];
  for (const pose of ALL.slice(1)) for (const size of SIZES) for (let k = 0; k < ART.frameCount(pose); k++) {
    const log = frameLog(ART, pose, k, 0, size);
    const white = fills(log).filter((f) => f.color === '#ffffff').sort((a, b) => area(b.path) - area(a.path));
    if (!white.length) { d.push(pose + ' ' + size + '/' + k + ' 沒有塗白'); continue; }
    const big = white[0].path, A = area(big);
    // 身體會壓扁(最扁約 0.8),面積下限放寬到 2 萬;肚子中間(身體中線、碗和肚子底部之間)一定在白色裡面
    // 第九版的餓(坐扁在地上)最扁,面積下限放寬到 1.8 萬
    // 2026-12-01 肚子餓換成正面攤平的饅頭形(寬 178、高約寬的 0.69),嘆氣最扁那幾格實量 17400~17900,下限 1.7 萬
    if (A < (pose === 'hungry' ? 17000 : NEWP.indexOf(pose) >= 0 ? 18000 : 20000)) d.push(pose + ' ' + size + '/' + k + ' 白色面積只有 ' + Math.round(A));
    const xs = big.map((p) => p[0]), ys = big.map((p) => p[1]);
    const probe = [(Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2 + 40, (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2];
    if (!inside(big, probe)) d.push(pose + ' ' + size + '/' + k + ' 身體中間沒塗到');
    const iWhite = log.indexOf('fillStyle=#ffffff'), iYellow = log.indexOf('strokeStyle=#ffe100');
    const iOutline = log.findIndex((l, i) => i > iYellow && l === 'strokeStyle=#151515');
    if (!(iWhite >= 0 && iWhite < iYellow && iYellow < iOutline)) d.push(pose + ' ' + size + '/' + k + ' 塗白的順序不對');
    if (white.length < 4) d.push(pose + ' ' + size + '/' + k + ' 翅膀或呆毛沒塗白');
  }
  return { ok: !d.length, detail: d.slice(0, 8).join('、') };
};
/* 書:最大一片「整個在畫布下半(上緣低於 175)、寬超過 100」的白色填色 */
function bookOf(log) {
  const box = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)]; };
  const cands = fills(log).filter((f) => f.color === '#ffffff' && f.path.length > 3).map((f) => box(f.path)).filter((b) => b[1] > 175 && b[2] - b[0] > 100);
  return cands.length ? cands.sort((a, b) => (b[2] - b[0]) - (a[2] - a[0]))[0] : null;
}
/* 黃色筆畫用到的每一個點 */
function yellowPoints(log) {
  let color = null;
  const out = [];
  log.forEach((l) => {
    if (l.startsWith('strokeStyle=')) color = l.slice(12);
    else if (color === '#ffe100' && /^(moveTo|lineTo)\(/.test(l)) out.push(nums(l));
    else if (color === '#ffe100' && l.startsWith('quadraticCurveTo(')) { const [a, b, c, d] = nums(l); out.push([a, b], [c, d]); }
  });
  return out;
}
T['看書的每一格都有書(下半一大片白色);書裡沒有黃色,嘴袋的黃色最低點離書頂至少 8(300 的畫布);其他姿勢沒有書'] = () => {
  const d = [];
  let minGap = Infinity;
  for (const size of SIZES) for (let k = 0; k < ART.frameCount('read'); k++) for (const v of [0, 1]) {
    const log = frameLog(ART, 'read', k, v, size), b = bookOf(log);
    if (!b) { d.push('read ' + size + '/' + k + ' 沒有書'); continue; }
    const ys = yellowPoints(log);
    if (!ys.length) d.push('read ' + size + '/' + k + ' 沒有嘴袋的黃色');
    const inBook = ys.filter(([x, y]) => x >= b[0] && x <= b[2] && y >= b[1]);
    if (inBook.length) d.push('read ' + size + '/' + k + ' 書裡有黃色 ' + inBook.length);
    const low = Math.max.apply(null, ys.filter(([x]) => x >= b[0] && x <= b[2]).map((p) => p[1]).concat([-Infinity]));
    minGap = Math.min(minGap, b[1] - low);
    if (b[1] - low < 8) d.push('read ' + size + '/' + k + ' 黃色離書頂只有 ' + (b[1] - low).toFixed(1));
  }
  ['idle', 'happy', 'oops', 'sleep', 'daydream'].forEach((p) => { for (let k = 0; k < ART.frameCount(p); k++) if (bookOf(frameLog(ART, p, k, 0, 180))) d.push(p + ' ' + k + ' 有書'); });
  return { ok: !d.length, detail: '最小白縫 ' + minGap.toFixed(1) + ';' + d.slice(0, 6).join('、') };
};
T['看書時嘴、嘴袋、書、腳整圈不動(各格的黃色範圍和書的位置都一樣)'] = () => {
  const d = [], ref = {};
  for (let k = 0; k < ART.frameCount('read'); k++) {
    const log = frameLog(ART, 'read', k, 0, 300), b = bookOf(log), ys = yellowPoints(log);
    const yb = [Math.min.apply(null, ys.map((p) => p[0])), Math.max.apply(null, ys.map((p) => p[1]))];
    if (!k) { ref.b = b; ref.yb = yb; continue; }
    if (b.some((x, i) => Math.abs(x - ref.b[i]) > 3)) d.push(k + ' 書動了 ' + JSON.stringify(b.map(Math.round)));
    if (yb.some((x, i) => Math.abs(x - ref.yb[i]) > 4)) d.push(k + ' 嘴袋動了 ' + JSON.stringify(yb.map(Math.round)));
  }
  return { ok: !d.length, detail: d.slice(0, 6).join('、') };
};
T['睡覺:每一格所有的點(含 z、呆毛)離畫布上緣至少 8%'] = () => {
  const lim = ART.metrics.height * 0.08, bad = [];
  for (const size of SIZES) for (let k = 0; k < ART.frameCount('sleep'); k++) for (const v of [0, 1]) {
    const top = Math.min.apply(null, points(frameLog(ART, 'sleep', k, v, size)).map((p) => p[1]));
    if (top < lim) bad.push(size + '/' + k + '/' + v + ' ' + top.toFixed(1));
  }
  return { ok: !bad.length, detail: '上限 ' + lim.toFixed(1) + ';' + bad.slice(0, 6).join('、') };
};
T['墨線有輕重(粗細很多種);嘴袋黃色是一束一束方向不一的掃筆(至少 30 束,方向至少差 25°)'] = () => {
  const log = frameLog(ART, 'idle', 0, 0, 180);
  let color = null;
  const inkW = new Set(), sweeps = [];
  let path = [];
  log.forEach((l) => {
    if (l.startsWith('strokeStyle=')) color = l.slice(12);
    else if (l.startsWith('lineWidth=') && color === '#151515') inkW.add(l.slice(10));
    else if (l === 'beginPath()') path = [];
    else if (/^(moveTo|lineTo)\(/.test(l)) path.push(nums(l));
    else if (l.startsWith('quadraticCurveTo(')) { const [a, b, c, d] = nums(l); path.push([a, b], [c, d]); }
    else if (l === 'stroke()' && color === '#ffe100' && path.length > 2) sweeps.push(path.slice());
  });
  // 每一束取第一筆的方向(第一點到離它最遠的點),換成 0~180°
  const angs = sweeps.map((p) => {
    let far = p[0], dmax = 0;
    p.forEach((q) => { const dd = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (dd > dmax) { dmax = dd; far = q; } });
    return ((Math.atan2(far[1] - p[0][1], far[0] - p[0][0]) * 180 / Math.PI) + 360) % 180;
  });
  const spread = angs.length ? Math.max.apply(null, angs) - Math.min.apply(null, angs) : 0;
  const ok = inkW.size >= 30 && sweeps.length >= 30 && spread >= 25;
  return { ok, detail: JSON.stringify({ inkWidths: inkW.size, sweeps: sweeps.length, spread: Math.round(spread) }) };
};
/* ---------- 第八版:白日夢 ---------- */
const boxOf = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)]; };
/* 某一格的身體(最大一片白色)外框範圍,和身體上面的白色填色(書)的範圍 */
function dayParts(log) {
  const white = fills(log).filter((f) => f.color === '#ffffff' && f.path.length > 2).sort((a, b) => area(b.path) - area(a.path));
  const body = boxOf(white[0].path);
  const books = white.slice(1).map((f) => boxOf(f.path)).filter((b) => b[3] < body[1] - 2);
  return { body, books };
}
/* 墨線用到的每一個點 */
function inkPoints(log) {
  let color = null;
  const out = [];
  log.forEach((l) => {
    if (l.startsWith('strokeStyle=')) color = l.slice(12);
    else if (color === '#151515' && /^(moveTo|lineTo)\(/.test(l)) out.push(nums(l));
    else if (color === '#151515' && l.startsWith('quadraticCurveTo(')) { const [a, b, c, e] = nums(l); out.push([a, b], [c, e]); }
  });
  return out;
}
T['白日夢:趴著(身體寬比高多 1.25 倍以上、肚子貼地、最高點比站著低 35 以上),腳往後伸出屁股'] = () => {
  const d = [], info = {};
  const idleTop = boxOf(fills(frameLog(ART, 'idle', 0, 0, 180)).filter((f) => f.color === '#ffffff').sort((a, b) => area(b.path) - area(a.path))[0].path)[1];
  for (const size of SIZES) for (let k = 0; k < ART.frameCount('daydream'); k++) {
    const log = frameLog(ART, 'daydream', k, 0, size), { body } = dayParts(log);
    const [x0, y0, x1, y1] = body, w = x1 - x0, h = y1 - y0;
    if (!k && size === 180) info.body = body.map(Math.round);
    if (!(w >= 1.25 * h)) d.push(size + '/' + k + ' 寬 ' + w.toFixed(0) + ' 高 ' + h.toFixed(0));
    if (Math.abs(y1 - ART.metrics.ground) > 3) d.push(size + '/' + k + ' 肚子離地 ' + (ART.metrics.ground - y1).toFixed(1));
    if (!(y0 >= idleTop + 35)) d.push(size + '/' + k + ' 最高點 ' + y0.toFixed(0) + '(待機 ' + idleTop.toFixed(0) + ')');
    const feet = inkPoints(log).filter(([x, y]) => x > x1 + 2 && y > ART.metrics.ground - 12);
    if (feet.length < 4) d.push(size + '/' + k + ' 屁股後面沒有腳 ' + feet.length);
  }
  return { ok: !d.length, detail: JSON.stringify(info) + ' ' + d.slice(0, 6).join('、') };
};
T['白日夢:身體上面飄著三本書(左、中、右各一,其中一本封面是黃色),各格之間上下飄、身體不跟著動'] = () => {
  const d = [], ys = [[], [], []], ref = {};
  const zone = (b) => { const c = (b[0] + b[2]) / 2; return c < 60 ? 0 : c < 140 ? 1 : 2; };
  for (const size of SIZES) for (let k = 0; k < ART.frameCount('daydream'); k++) {
    const log = frameLog(ART, 'daydream', k, 0, size), { body, books } = dayParts(log);
    const top = [Infinity, Infinity, Infinity];
    books.forEach((b) => { const z = zone(b); top[z] = Math.min(top[z], b[1]); });
    if (top.some((t) => t === Infinity)) d.push(size + '/' + k + ' 書不到三本 ' + JSON.stringify(books.map((b) => b.map(Math.round))));
    if (size === 180) top.forEach((t, z) => ys[z].push(t));
    const yellowUp = yellowPoints(log).filter(([, y]) => y < body[1] - 2);
    if (yellowUp.length < 10) d.push(size + '/' + k + ' 書上沒有黃色封面');
    if (!ref[size]) ref[size] = body;
    else if (Math.abs(body[0] - ref[size][0]) > 3 || Math.abs(body[3] - ref[size][3]) > 1.5) d.push(size + '/' + k + ' 身體動了 ' + body.map(Math.round));
  }
  const swing = ys.map((a) => Math.max.apply(null, a) - Math.min.apply(null, a));
  if (!swing.every((s) => s >= 6)) d.push('飄的幅度 ' + swing.map((s) => s.toFixed(1)).join(','));
  return { ok: !d.length, detail: '幅度 ' + swing.map((s) => s.toFixed(1)).join(',') + ' ' + d.slice(0, 6).join('、') };
};
T['白日夢(趴著)跟站著的姿勢互換時淡出淡入,白日夢再設一次白日夢不淡;減少動態時不淡'] = () => {
  const d = [];
  const alphas = (c, from) => c.log.slice(from).filter((l) => l.startsWith('globalAlpha=')).length;
  const env = makeEnv({ dpr: 1, raf: true }), c = makeCanvas();
  const a = env.A.animate(c, { size: 120, pose: 'idle' });
  [['daydream', true], ['daydream', false], ['read', true], ['daydream', true], ['sleep', true], ['happy', false]].forEach(([p, want]) => {
    env.flush(400);
    const mark = c.log.length, from = a.pose;
    a.setPose(p);
    const got = alphas(c, mark) > 0;
    if (got !== want) d.push(from + ' → ' + p + (want ? ' 沒有淡入淡出' : ' 有淡入淡出'));
  });
  a.stop();
  const env2 = makeEnv({ dpr: 1, raf: true, reduce: true }), c2 = makeCanvas();
  const b = env2.A.animate(c2, { size: 120, pose: 'idle' });
  b.setPose('daydream'); b.setPose('idle');
  if (alphas(c2, 0) || env2.flush(16)) d.push('減少動態時還在淡入淡出');
  return { ok: !d.length, detail: d.join(';') };
};

/* 結算卡的開心鵜鶘就是用 animate(canvas, { size, pose: 'happy', fps: 8 }) 一直循環播這 10 格:這裡把「會換格、每秒 8 張、停不停」鎖住 */
T['happy 循環播:基準 fps 8 時每秒 8 張(125 ms 一格)、10 格都輪過、一圈回到第 0 格、畫面每一拍都換;stop 之後不再動'] = () => {
  const d = [];
  const { env, a, canvas, ticks } = run({ pose: 'happy', size: 180 }, 41);
  const n = ART.frameCount('happy'), want = [];
  ART.holds('happy').forEach((h, k) => { for (let j = 0; j < h; j++) want.push(k); });
  const got = ticks.map((t) => t.frame);
  if (ART.fps.happy !== 8) d.push('fps.happy ' + ART.fps.happy);
  if (n !== 10) d.push('格數 ' + n);
  if (!eq(env.intervals().map((t) => t.ms), [125])) d.push('間隔 ' + JSON.stringify(env.intervals().map((t) => t.ms)));
  if (a.fps !== 8) d.push('a.fps ' + a.fps);
  if (!got.every((k, i) => k === want[i % want.length])) d.push('順序 ' + got.slice(0, 14).join(','));
  if (new Set(got).size !== n) d.push('沒輪過全部格');
  const map = bakedMap(env.A, 'happy', 180, 2), kv = painted(canvas).map((x) => map.get(x));
  if (!(kv.length === 41 && kv.every((x) => x))) d.push('畫的不是烤好的格');
  const changes = kv.slice(1).filter((x, i) => x[0] !== kv[i][0]).length;
  if (changes < n * 3) d.push('換格次數太少 ' + changes);
  a.stop();
  const before = painted(canvas).length;
  env.intervals().forEach((t) => t.fn());
  if (env.intervals().length || painted(canvas).length !== before) d.push('stop 之後還在動');
  return { ok: !d.length, detail: d.join(';') };
};

/* ---------- 第九版:gaze 坐著抬眼看書 ---------- */
T['gaze:12 格、每格 1 拍、每秒 4 張、靜止格第 0 格;種子編號固定(gaze 6,舊的六個照舊)'] = () => {
  const d = [];
  if (ART.frameCount('gaze') !== 12) d.push('格數 ' + ART.frameCount('gaze'));
  if (!eq(ART.holds('gaze'), Array(12).fill(1))) d.push('holds ' + JSON.stringify(ART.holds('gaze')));
  if (ART.fps.gaze !== 4) d.push('fps ' + ART.fps.gaze);
  if (ART.calm.gaze !== 0) d.push('靜止格 ' + ART.calm.gaze);
  const m = /const SEED_NO = (\{[^}]*\});/.exec(SRC);
  const no = m && Function('return ' + m[1])();
  /* 第十版:寵物的 9 個保留寵物分支上照位置算的 6~14(站長看過的畫面要逐像素不變),所以 hungry 跟 gaze 同是 6。
     編號只是種子的一部分,兩個姿勢的畫法不同,不會畫成同一張(下面另外比第 0 格);這裡不要求編號不重複 */
  if (!eq(no, { idle: 0, happy: 1, oops: 2, read: 3, sleep: 4, daydream: 5, gaze: 6, hungry: 6, eat: 7, nope: 8, walk: 9, run: 10, takeoff: 11, fly: 12, land: 13, flop: 14 })) d.push('SEED_NO ' + (m && m[1]));
  if (frameLog(ART, 'hungry', 0, 0, 180).join('\n') === frameLog(ART, 'gaze', 0, 0, 180).join('\n')) d.push('hungry 跟 gaze 一樣');
  if (!/const poseSeed = \(seed, pose\) => seed \* 1000 \+ SEED_NO\[pose\] \* 97;/.test(SRC)) d.push('poseSeed 沒用 SEED_NO');
  // 同一個種子,gaze 跟其他姿勢的第 0 格都不一樣
  POSES.slice(0, 6).forEach((p) => { if (frameLog(ART, p, 0, 0, 180).join('\n') === frameLog(ART, 'gaze', 0, 0, 180).join('\n')) d.push(p + ' 跟 gaze 一樣'); });
  return { ok: !d.length, detail: d.join(';') };
};
T['gaze:每一格、兩種抖動、64~300 的點離畫布邊至少「線寬一半 + 1」;顏色只有墨黑、黃、純白;每格左上方有書的白色'] = () => {
  const W = ART.metrics.width, H = ART.metrics.height, bad = [], colors = new Set(), noBook = [];
  for (const size of [64, 96, 100, 120, 140, 160, 220, 300]) for (let k = 0; k < 12; k++) for (const v of [0, 1]) {
    const log = frameLog(ART, 'gaze', k, v, size);
    let lw = 0, book = false, fill = '';
    log.forEach((l) => {
      if (l.startsWith('lineWidth=')) lw = +l.slice(10);
      if (/^(fillStyle|strokeStyle)=/.test(l)) colors.add(l.split('=')[1].toLowerCase());
      if (l.startsWith('fillStyle=')) fill = l.slice(10).toLowerCase();
      const mm = /^(moveTo|lineTo|bezierCurveTo|quadraticCurveTo)\((.*)\)$/.exec(l);
      if (!mm) return;
      const n = mm[2].split(',').map(Number);
      for (let i = 0; i + 1 < n.length; i += 2) {
        const [x, y] = [n[i], n[i + 1]], e = lw / 2 + 1;
        if (!(x >= e && x <= W - e && y >= e && y <= H - e)) bad.push(size + '/' + k + '/' + v + ' ' + x.toFixed(1) + ',' + y.toFixed(1) + ' 線寬 ' + lw.toFixed(1));
        if (fill === '#ffffff' && x < 130 && y < 120) book = true;
      }
    });
    if (!book) noBook.push(size + '/' + k + '/' + v);
  }
  const list = [...colors].sort();
  const ok = !bad.length && !noBook.length && eq(list, ['#151515', '#ffe100', '#ffffff']);
  return { ok, detail: JSON.stringify({ bad: bad.length, first: bad.slice(0, 4), colors: list, noBook: noBook.slice(0, 4) }) };
};

T['畫得小時墨線加粗(52 px 比 180 px 粗),180 px 以上不加粗'] = () => {
  const widths = (size) => frameLog(ART, 'idle', 0, 0, size).filter((l) => l.startsWith('lineWidth=')).map((l) => +l.slice(10));
  const max = (a) => Math.max.apply(null, a);
  const w52 = max(widths(52)), w180 = max(widths(180)), w300 = max(widths(300));
  return { ok: w52 > w180 * 1.5 && w180 === w300, detail: JSON.stringify({ w52, w180, w300 }) };
};

/* ---------- 第九版(version 5):寵物用的 9 個姿勢 ---------- */
/* 舊 6 個姿勢跟 c9c0366(第八版)逐筆相同:基準放在 tools/fixtures/pelican_art_c9c0366.json
   (每個姿勢每一格:兩種抖動 × 9 種大小 × 3 個種子(含沒給種子)的呼叫序列接起來的指紋,加上 holds、calm、fps、格數、metrics)。
   重做基準:node tools/test_pelican_art.js --baseline <c9c0366 版的 pelican-art.js> > tools/fixtures/pelican_art_c9c0366.json */
const FP_SIZES = [52, 62, 80, 96, 112, 120, 160, 200, 300];
function fingerprint(A) {
  const out = {
    _說明: '舊 6 姿勢(c9c0366 版 pelican-art.js)每格的指紋:sha1 前 16 碼,內容是 變體 0/1 × 大小 ' + FP_SIZES.join('/') + ' × 種子 沒給/7/3 的 drawFrame 呼叫序列接起來。重做:node tools/test_pelican_art.js --baseline <c9c0366 版 pelican-art.js>',
    metrics: A.metrics, poses: {},
  };
  OLD6.forEach((p) => {
    const hashes = [];
    for (let k = 0; k < A.frameCount(p); k++) {
      const logs = [];
      for (const v of [0, 1]) for (const size of FP_SIZES) for (const seed of [undefined, 7, 3]) logs.push(frameLog(A, p, k, v, size, seed).join('\n'));
      hashes.push(digest(logs.join('\n--\n')));
    }
    out.poses[p] = { frames: A.frameCount(p), holds: A.holds(p), calm: A.calm[p], fps: A.fps[p], hashes };
  });
  return out;
}
if (process.argv[2] === '--baseline') {
  const src = fs.readFileSync(process.argv[3], 'utf8');
  process.stdout.write(JSON.stringify(fingerprint(makeEnv({ src }).A), null, 1) + '\n');
  process.exit(0);
}
const BASE = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/pelican_art_c9c0366.json'), 'utf8'));

/* 讓測試能看到內部的姿勢資料(POSES、softXF、BEAK_TIP),並把 line() 抖過的點記下來(量腳滑用)。
   找不到那兩處就丟例外(測試失敗),不默默跳過。只讀 js/pelican-art.js */
const HOOK_ANCHOR = '    const p = pts.map(XF).map(([x, y]) => [x + (r() - 0.5) * 2 * j, y + (r() - 0.5) * 2 * j]);\n';
const EXPOSE_ANCHOR = '  window.PelicanArt = {';
function hooked() {
  const plain = SRC.replace(/\r\n/g, '\n');
  if (plain.split(HOOK_ANCHOR).length !== 2 || plain.split(EXPOSE_ANCHOR).length !== 2) throw new Error('js/pelican-art.js 的 line() 抖動那一行或 window.PelicanArt 那一行變了,測試要跟著改');
  const code = plain.replace(HOOK_ANCHOR, HOOK_ANCHOR + '    if (window.__rec) window.__rec.push(p);\n')
    .replace(EXPOSE_ANCHOR, '  window.__T = { POSES, softXF, BEAK_TIP };\n' + EXPOSE_ANCHOR);
  const noop = new Proxy({}, { get: () => () => {}, set: () => true });
  const g = { console, document: { createElement: () => ({ getContext: () => noop }) }, matchMedia: () => ({ matches: false }) };
  g.window = g;
  vm.createContext(g);
  vm.runInContext(code, g, { filename: 'pelican-art.js(測試用)' });
  return { g, A: g.PelicanArt, T: g.__T, ctx: noop };
}
let HK = null;
const hk = () => HK || (HK = hooked());

T['第九版:舊 6 姿勢每一格、每組抖動、每種大小的畫法跟 c9c0366 逐字相同(指紋基準),holds、calm、fps、格數、metrics 也沒變'] = () => {
  const now = fingerprint(ART), d = [];
  OLD6.forEach((p) => {
    const a = now.poses[p], b = BASE.poses[p];
    if (!b) { d.push(p + ' 基準裡沒有'); return; }
    if (a.frames !== b.frames) d.push(p + ' 格數 ' + a.frames + ' 不是 ' + b.frames);
    if (!eq(a.holds, b.holds) || a.calm !== b.calm || a.fps !== b.fps) d.push(p + ' holds/calm/fps 變了');
    a.hashes.forEach((h, k) => { if (h !== b.hashes[k]) d.push(p + ' 第 ' + k + ' 格畫法變了'); });
  });
  if (!eq(now.metrics, BASE.metrics)) d.push('metrics 變了');
  if (!eq(Object.keys(BASE.poses), OLD6)) d.push('基準的姿勢清單不是舊 6 個');
  const n = OLD6.reduce((s, p) => s + ART.frameCount(p), 0);
  return { ok: !d.length, detail: n + ' 格;' + d.slice(0, 8).join('、') };
};
T['第九版:舊姿勢用 animate 播(帶 seed)畫的每一張,都是 drawFrame 同樣參數烤出來的那一格;onTick 回 pose、frame、tick,travel 是 0'] = () => {
  const d = [];
  POSES.forEach((p) => {
    const { env, canvas, ticks } = run({ pose: p, seed: 5, size: 120 }, 30, { dpr: 1 });
    const map = bakedMap(env.A, p, 120, 1, 5), kv = painted(canvas).map((x) => map.get(x));
    if (!(kv.length === 30 && kv.every(Boolean))) d.push(p + ' 畫的不是烤好的格');
    if (!(ticks.length === 30 && ticks.every((t, i) => t.pose === p && kv[i] && kv[i][0] === t.frame && t.tick === i && t.travel === 0))) d.push(p + ' onTick 欄位不對 ' + JSON.stringify(ticks[0]));
  });
  return { ok: !d.length, detail: d.join(';') };
};
const SPEC = { hungry: [8, 4, 0], eat: [8, 8, 3], nope: [6, 8, 5], walk: [8, 8, 0], run: [6, 12, 1], takeoff: [3, 8, 0], fly: [8, 12, 0], land: [4, 8, 3], flop: [4, 8, 3] };
T['第九版:9 個新姿勢的格數、fps、靜止格、holds(正整數、walk 和 run 都是 1)、一圈秒數'] = () => {
  const d = [];
  NEWP.forEach((p) => {
    const [n, f, c] = SPEC[p], h = ART.holds(p);
    if (ART.frameCount(p) !== n) d.push(p + ' 格數 ' + ART.frameCount(p));
    if (ART.fps[p] !== f) d.push(p + ' fps ' + ART.fps[p]);
    if (ART.calm[p] !== c) d.push(p + ' calm ' + ART.calm[p]);
    if (!(h.length === n && h.every((x) => Number.isInteger(x) && x >= 1 && x <= 2))) d.push(p + ' holds ' + JSON.stringify(h));
    const sec = h.reduce((a, b) => a + b, 0) / f;
    if (!(sec >= 0.3 && sec <= 3)) d.push(p + ' 一圈 ' + sec.toFixed(2) + ' 秒');
  });
  ['walk', 'run'].forEach((p) => { if (!ART.holds(p).every((x) => x === 1)) d.push(p + ' 有 hold(每拍都前進,不能有)'); });
  return { ok: !d.length, detail: d.join(';') };
};
T['第九版:facing、travel、cues、flyPlan、flyRise、seedIndex 的形狀'] = () => {
  const d = [], cu = ART.cues, plan = ART.flyPlan, nEat = ART.frameCount('eat');
  if (ART.facing !== 'left') d.push('facing ' + ART.facing);
  if (!eq(ART.travel, { walk: 10, run: 20, fly: 0 })) d.push('travel ' + JSON.stringify(ART.travel));
  if (!(cu && cu.eat && eq(cu.eat.bite, [3, 5]) && cu.eat.ready === 0 && cu.eat.bite.every((k) => k >= 0 && k < nEat))) d.push('cues.eat ' + JSON.stringify(cu && cu.eat));
  if (!(cu.eat.tip[0] > 0 && cu.eat.tip[0] < ART.metrics.width && cu.eat.tip[1] > 0 && cu.eat.tip[1] < ART.metrics.height)) d.push('tip 不在畫布內 ' + JSON.stringify(cu.eat.tip));
  if (!(cu.happy && cu.happy.spin === 3 && cu.happy.spin < ART.frameCount('happy'))) d.push('cues.happy ' + JSON.stringify(cu.happy));
  if (!(Object.isFrozen(cu) && Object.isFrozen(cu.eat) && Object.isFrozen(cu.eat.bite) && Object.isFrozen(cu.eat.tip))) d.push('cues 沒凍結');
  if (!(Array.isArray(plan) && plan.length === 15 && plan.every((q) => q.length === 3 && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < ART.frameCount('fly')
    && (q[1] === 0 || q[1] === 1) && typeof q[2] === 'number'))) d.push('flyPlan 形狀 ' + JSON.stringify(plan));
  if (plan.reduce((s, q) => s + q[2], 0) !== -88) d.push('flyPlan 一圈淨升不是 88');
  if (!eq(Array.from(new Set(plan.map((q) => q[0]))).sort(), [0, 1, 2, 3, 4, 5, 6, 7])) d.push('flyPlan 沒用到全部 8 格');
  if (!(ART.flyRise.length === 8 && ART.flyRise.every((x) => typeof x === 'number'))) d.push('flyRise ' + JSON.stringify(ART.flyRise));
  const si = ART.seedIndex;
  if (!(si('run', 3) === 1 && si('run', 0) === 0 && si('run', 5) === 2 && si('fly', 5) === 2 && si('fly', 7) === 3
    && POSES.concat(['walk', 'hungry', 'eat', 'flop']).every((p) => [0, 1, 2, 3, 5].every((k) => si(p, k) === k)))) d.push('seedIndex');
  return { ok: !d.length, detail: d.join(';') };
};
T['第九版:eat 第 3、5 格嘴尖在同一點(差不到 1),cues.eat.tip 是兩個嘴尖的平均'] = () => {
  const { T: X } = hk(), d = [];
  const tip = (k) => X.softXF(X.POSES.eat[k]).body(X.BEAK_TIP);
  const a = tip(3), b = tip(5);
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1) d.push('兩個嘴尖差 ' + Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(2));
  if (Math.hypot((a[0] + b[0]) / 2 - ART.cues.eat.tip[0], (a[1] + b[1]) / 2 - ART.cues.eat.tip[1]) > 0.2) d.push('cues.eat.tip 不是兩個嘴尖的平均');
  return { ok: !d.length, detail: JSON.stringify({ a, b, tip: ART.cues.eat.tip }) + ' ' + d.join(';') };
};
/* 2026-12-01:肚子餓換成照站長草圖的正面版(每格 front:true),所以它跟側面姿勢互換會淡入淡出、跟同樣正面的 read 互換不淡 */
T['第九版:新姿勢每一格都帶 pet:true,除了肚子餓(正面)都沒有 front 和 lie,舊姿勢沒有 pet;側面姿勢互換不淡入淡出,換到趴著、正面的才淡'] = () => {
  const { T: X } = hk(), d = [];
  NEWP.forEach((p) => X.POSES[p].forEach((f, k) => { if (f.pet !== true || !!f.front !== (p === 'hungry') || f.lie) d.push(p + k); }));
  POSES.forEach((p) => X.POSES[p].forEach((f, k) => { if (f.pet) d.push('舊姿勢 ' + p + k + ' 不該有 pet'); }));
  const alphas = (c, from) => c.log.slice(from).filter((l) => l.startsWith('globalAlpha=')).length;
  const env = makeEnv({ dpr: 1, raf: true }), c = makeCanvas();
  const a = env.A.animate(c, { size: 120, pose: 'idle' });
  [['walk', false], ['run', false], ['fly', false], ['land', false], ['eat', false], ['hungry', true], ['eat', true], ['daydream', true], ['hungry', true], ['read', false], ['flop', true]].forEach(([p, want]) => {
    env.flush(400);
    const mark = c.log.length, from = a.pose;
    a.setPose(p);
    if ((alphas(c, mark) > 0) !== want) d.push(from + ' → ' + p + (want ? ' 沒淡' : ' 有淡'));
  });
  a.stop();
  return { ok: !d.length, detail: d.join(';') };
};
T['第九版:onTick 多回 travel(walk 10、run 20,乘上 size/300;其他姿勢 0);fly 照 flyPlan 的格號和抖動組播、每秒 12 拍;走跑每拍都換格'] = () => {
  const d = [];
  const seen = (pose, size, n) => { const r = run({ pose, size, fps: 8 }, n, { dpr: 1 }); return { ticks: r.ticks, ms: r.env.intervals().map((t) => t.ms), r }; };
  [['walk', 120, 4], ['run', 120, 8], ['walk', 300, 10], ['idle', 120, 0], ['fly', 120, 0], ['eat', 120, 0], ['takeoff', 120, 0], ['happy', 120, 0]].forEach(([p, size, want]) => {
    const { ticks } = seen(p, size, 20);
    if (!(ticks.length === 20 && ticks.every((t) => Math.abs(t.travel - want) < 1e-9))) d.push(p + ' ' + size + ' travel ' + JSON.stringify(ticks.slice(0, 2).map((t) => t.travel)) + ' 該是 ' + want);
  });
  const f = seen('fly', 120, 31), plan = ART.flyPlan;
  if (!f.ticks.every((t, i) => t.frame === plan[i % plan.length][0])) d.push('fly 格號不是照 flyPlan ' + f.ticks.slice(0, 15).map((t) => t.frame).join(''));
  if (!eq(f.ms, [1000 / 12])) d.push('fly 間隔 ' + JSON.stringify(f.ms));
  const map = bakedMap(f.r.env.A, 'fly', 120, 1), kv = painted(f.r.canvas).map((x) => map.get(x));
  if (!(kv.length === 31 && kv.every((x, i) => x && x[0] === plan[i % plan.length][0] && x[1] === (Math.floor(i / plan.length) + plan[i % plan.length][1]) % 2))) d.push('fly 的抖動組不是照 flyPlan(每圈兩組對調)');
  ['walk', 'run'].forEach((p) => {
    const t = seen(p, 120, 24).ticks.map((x) => x.frame);
    if (!t.every((k, i) => k === i % ART.frameCount(p))) d.push(p + ' 沒有每拍換一格 ' + t.slice(0, 10).join(''));
  });
  const w = seen('walk', 120, 1), r = seen('run', 120, 1);
  if (!eq(w.ms, [125]) || !eq(r.ms, [1000 / 12])) d.push('走跑的間隔 ' + JSON.stringify([w.ms, r.ms]));
  return { ok: !d.length, detail: d.join(';') };
};
T['第九版:跑步、飛的相鄰兩格(0、1 / 2、3 …)共用一組抖動(seedIndex),走路每格各用一組'] = () => {
  const d = [];
  // 共用抖動的兩格,畫面上的「外框那幾筆」抖動序列要相同:用一模一樣的亂數次序,所以兩格的呼叫數相同
  for (const p of ['run', 'fly']) for (let k = 0; k + 1 < ART.frameCount(p); k += 2) {
    const a = frameLog(ART, p, k, 0, 160), b = frameLog(ART, p, k + 1, 0, 160), c = frameLog(ART, p, k, 1, 160);
    if (a.join() === b.join()) d.push(p + k + ' 兩格畫得一樣');
    if (a.join() === c.join()) d.push(p + k + ' 兩種抖動畫得一樣');
  }
  return { ok: !d.length && ART.seedIndex('run', 1) === ART.seedIndex('run', 0) && ART.seedIndex('walk', 1) !== ART.seedIndex('walk', 0), detail: d.join(';') };
};
T['第九版:新姿勢的筆畫(含筆粗的一半)也不出畫布:每格 × 兩種抖動 × 6 種大小 × 3 個種子,離邊不超過 0.5 邏輯 px'] = () => {
  const W = ART.metrics.width, H = ART.metrics.height, bad = [];
  let worst = -Infinity;
  const ext = (log) => {
    let lw = 1, path = [];
    const out = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
    const add = (x, y, e) => { out.l = Math.min(out.l, x - e); out.r = Math.max(out.r, x + e); out.t = Math.min(out.t, y - e); out.b = Math.max(out.b, y + e); };
    log.forEach((l) => {
      if (l.startsWith('lineWidth=')) lw = +l.slice(10);
      else if (l === 'beginPath()') path = [];
      else if (/^(moveTo|lineTo)\(/.test(l)) { const [x, y] = nums(l); path.push([x, y]); }
      else if (l.startsWith('quadraticCurveTo(')) { const [a, b, c, e] = nums(l); path.push([a, b], [c, e]); }
      else if (l.startsWith('arc(')) { const [x, y, r] = nums(l); path.push([x - r, y - r], [x + r, y + r]); }
      else if (l === 'stroke()') path.forEach(([x, y]) => add(x, y, lw / 2));
      else if (l === 'fill()') path.forEach(([x, y]) => add(x, y, 0));
    });
    return out;
  };
  for (const pose of NEWP) for (const size of SIZES) for (let k = 0; k < ART.frameCount(pose); k++) for (const v of [0, 1]) for (const seed of [7, 3, 11]) {
    const e = ext(frameLog(ART, pose, k, v, size, seed));
    const over = Math.max(0 - e.l, 0 - e.t, e.r - W, e.b - H);
    worst = Math.max(worst, over);
    if (over > 0.5) bad.push(pose + k + '/' + size + '/' + v + '/' + seed + ' 超出 ' + over.toFixed(2));
  }
  return { ok: !bad.length, detail: '最多超出 ' + worst.toFixed(2) + ';' + bad.slice(0, 6).join('、') };
};
T['第九版:腳不滑(設計值):走跑著地的腳每拍往後移 = travel;餓、吃、搖頭腳掌固定;起飛第 0 格、落地腳掌在待機的位置'] = () => {
  const { T: X } = hk(), d = [];
  ['walk', 'run'].forEach((p) => {
    const F = X.POSES[p], n = F.length, tr = ART.travel[p];
    for (let k = 0; k < n; k++) {
      const a = F[k].feetAt, b = F[(k + 1) % n].feetAt;
      [0, 1].forEach((i) => { if (a[i][1] === 0 && b[i][0] - a[i][0] !== tr) d.push(p + ' ' + k + '→' + ((k + 1) % n) + ' 腳 ' + i + ' 移 ' + (b[i][0] - a[i][0])); });
    }
  });
  ['eat', 'nope'].forEach((p) => { if (!X.POSES[p].every((f) => f.soft && !f.soft.feetDx)) d.push(p + ' 腳掌會動'); });
  if (!X.POSES.hungry.every((f) => f.front && !f.feetAt)) d.push('hungry 應該是正面、看不到腳');   // 肚子餓(正面)攤在地上,沒有畫腳
  if (![X.POSES.takeoff[0]].concat(X.POSES.land).every((f) => !f.feet || f.feet === 'stand' || f.feet === 'reach')) d.push('起飛第 0 格或落地的腳不在待機位置');
  return { ok: !d.length, detail: d.slice(0, 6).join('、') };
};
T['第九版:腳不滑(量線條抖動後的實際位置):走、跑著地那隻腳的腳趾尖和腳踝,相鄰兩格差距跟 travel 差不到 1 邏輯 px(30 個種子 × 4 種大小)'] = () => {
  const { g, A, T: X, ctx } = hk(), d = [], worst = {};
  // 著地腳 = 前後兩格都 lift <= 4 的那隻;每格最前面記下的 line() 就是兩隻腳(遠的先、近的後),每隻 2 筆(96 以下)或 3 筆
  const feet = (pose, k, v, size, seed) => {
    g.__rec = [];
    A.drawFrame(ctx, pose, k, { size, seed, variant: v });
    const L = g.__rec, per = size <= 96 ? 2 : 3, out = {};
    g.__rec = null;
    [1, 0].forEach((i, n) => { const toe = L[n * per + 1]; out[i] = { front: toe[0], ankle: toe[1], back: toe[2] }; });
    return out;
  };
  ['walk', 'run'].forEach((pose) => {
    const n = A.frameCount(pose), tr = A.travel[pose], fa = X.POSES[pose].map((f) => f.feetAt), pairs = [];
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; [0, 1].forEach((i) => { if (fa[k][i][1] <= 4 && fa[k2][i][1] <= 4) pairs.push([k, k2, i]); }); }
    let m = 0, count = 0;
    [62, 96, 120, 200].forEach((size) => {
      for (let seed = 1; seed <= 30; seed++) for (const v of [0, 1]) pairs.forEach(([k, k2, i]) => {
        (k2 === 0 ? [v, 1 - v] : [v]).forEach((v2) => {                       // 換一圈時抖動組會換,兩種都量
          const a = feet(pose, k, v, size, seed)[i], b = feet(pose, k2, v2, size, seed)[i];
          ['front', 'ankle', 'back'].forEach((part) => {
            if (!a[part] || !b[part]) return;
            count++;
            const err = Math.abs(b[part][0] - a[part][0] - tr);
            if (err > m) m = err;
            if (err >= 1) d.push(pose + ' ' + size + ' ' + part + ' seed' + seed + ' ' + k + '→' + k2 + ' 差 ' + err.toFixed(2));
          });
        });
      });
    });
    worst[pose] = +m.toFixed(2) + '(量了 ' + count + ' 組)';
  });
  return { ok: !d.length, detail: JSON.stringify(worst) + ' ' + d.slice(0, 5).join('、') };
};

/* ---------- 過場:側面站著 ↔ 正面攤平(2026-12-03 重做)----------
   站長:照動畫補幀的方式做;否決的圖(原本的側面餓肚子格)就是廢棄,不能拿來補。
   這裡檢查:那批圖真的不在程式裡;每一格都是用筆重畫的(不貼圖、不縮放整張圖、不淡入淡出);中間格的位置真的在兩張關鍵格之間、
   一路往同一個方向移;先轉過來再沉下去(前半段還站著,不會出現側面坐在地上、頭垂到地的樣子);上嘴途中不會變成一條長線;
   掉下去每格多掉一點;播放照 80 ms 一格、可中斷、可半路折返 */
const TURN_SIZES = [64, 84, 98, 138, 300];
const turnLog = (A, dir, k, o) => { const c = makeCanvas(); A.drawTurn(c.getContext('2d'), dir, k, o); return c.log; };
const ND = ART.turnCount('down'), NU = ART.turnCount('up');
T['否決的側面餓肚子格不在程式裡;過場往下 10 格(預備 2、中間 5、著地回彈落定 3)、往上 8 格(預備與撐 2、中間 4、站起來 2),一格 80 ms'] = () => {
  if (/hungrySide|HUNGRY_SOFT|slumpImg/.test(SRC)) return { ok: false, detail: '程式裡還有被否決的側面餓肚子格' };
  const d = ART.turnSteps('down'), u = ART.turnSteps('up'), kind = (L) => L.map((s) => (s.m !== undefined ? 'm' : s.a ? 'a' : 'b')).join('');
  if (kind(d) !== 'aammmmmbbb' || kind(u) !== 'bbmmmmaa') return { ok: false, detail: kind(d) + ' / ' + kind(u) };
  const md = d.filter((s) => s.m !== undefined).map((s) => s.m), mu = u.filter((s) => s.m !== undefined).map((s) => s.m);
  if (!md.every((v, i) => v > 0 && v < 1 && (!i || v > md[i - 1])) || !mu.every((v, i) => v > 0 && v < 1 && (!i || v < mu[i - 1]))) return { ok: false, detail: '中間格的 t 沒有一路往同一邊走 ' + md + ' / ' + mu };
  return { ok: ND === 10 && NU === 8 && ART.turnMs === 80, detail: [ND, NU, ART.turnMs].join(',') };
};
T['過場的眼睛只閉一次、張一次:往下從預備第二格閉到著地,回彈才張開;往上從第一格閉到中間格結束,站起來才張開'] = () => {
  const shut = (s) => (s.m !== undefined ? true : s.b ? s.b.eyes === 'blink' : s.a.eyes === 'blink');
  const d = ART.turnSteps('down').map(shut), u = ART.turnSteps('up').map(shut), flips = (L) => L.filter((v, i) => i && v !== L[i - 1]).length;
  // 往下:張(走路)→ 張、閉 … 閉、張、張;往上:張(餓扁)→ 閉 … 閉、張、張
  return { ok: !d[0] && d[1] && flips(d) === 2 && u[0] && flips(u) === 1 && !u[u.length - 1], detail: JSON.stringify([d, u]) };
};
T['過場每一格都是用筆重畫的:有墨線、不貼圖、不改透明度;畫兩次一樣;點都在畫布裡;只用墨黑、黃、純白(64~300 各種大小、從走路或待機)'] = () => {
  const bad = [];
  for (const dir of ['down', 'up']) for (let k = 0; k < ART.turnCount(dir); k++) for (const size of TURN_SIZES) for (const pose of ['walk', 'idle']) {
    const o = { size, pose, k: pose === 'walk' ? (k * 3) % 8 : undefined }, log = turnLog(ART, dir, k, o), tag = [dir, k, size, pose].join(' ');
    if (log.filter((l) => l === 'stroke()').length < 12) bad.push(tag + ' 墨線太少');
    if (log.some((l) => /^(drawImage|scale|setTransform)\(|^globalAlpha=/.test(l))) bad.push(tag + ' 有貼圖、縮放或透明度');
    if (!eq(log, turnLog(ART, dir, k, o))) bad.push(tag + ' 畫兩次不一樣');
    if (log.some((l) => /NaN|Infinity/.test(l))) bad.push(tag + ' 有算不出來的數字');
    const out = points(log).filter(([x, y]) => x < 0 || x > 300 || y < 0 || y > 280);
    if (out.length) bad.push(tag + ' 出畫布 ' + JSON.stringify(out[0].map((v) => Math.round(v))));
    const colors = new Set(log.filter((l) => /^(fillStyle|strokeStyle)=/.test(l)).map((l) => l.split('=')[1].toLowerCase()));
    if (![...colors].every((c) => ['#151515', '#ffe100', '#ffffff'].includes(c))) bad.push(tag + ' 顏色 ' + [...colors]);
  }
  return { ok: !bad.length, detail: bad.slice(0, 6).join(';') };
};
T['中間格真的在兩張關鍵格之間:t=0 是站著的位置、t=1 是攤平的位置;頭頂、嘴尖一路往下,嘴尖一路往臉這邊移,身體一路變矮'] = () => {
  const G = (t) => ART.turnGeom(t, 'walk'), box = (L) => { const xs = L.map((p) => p[0]), ys = L.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const near = (p, q, tol) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol;
  const g0 = G(0), g1 = G(1), b0 = box(g0.ring), b1 = box(g1.ring), bad = [];
  // A:走路時整隻往右挪 12.5、身體往下放 3.5;B:hungry 第 0 格(身體 61~239、121.5~244.5;嘴尖 105.2,246.9;上嘴接臉 130.7,186.7)
  if (!near(g0.top[0], [14 + 12.5, 111.7 + 3.5], 1) || !near(g0.rim[0], [10.5 + 12.5, 112.6 + 3.5], 1) || Math.abs(b0[1] - 64) > 1.5 || Math.abs(b0[2] - (254 + 12.5)) > 2) bad.push('t=0 不是站著的位置 ' + JSON.stringify([g0.top[0], b0].map((v) => v.map(Math.round))));
  if (!near(g1.top[0], [105.2, 246.9], 1) || !near(g1.top[g1.top.length - 1], [130.7, 186.7], 1) || !near(g1.rim[0], [108.3, 235.7], 1)) bad.push('t=1 嘴不在攤平的位置');
  if (Math.abs(b1[0] - 61) > 2 || Math.abs(b1[2] - 239) > 2 || Math.abs(b1[1] - 121.5) > 2 || Math.abs(b1[3] - 244.5) > 2) bad.push('t=1 身體不是攤平的大小 ' + b1.map(Math.round));
  // 兩邊翅膀:t=0 另一邊那隻整個藏在身體裡(看不到),t=1 兩邊都在攤平的位置
  if (!g0.wingL.every(([x, y]) => x > b0[0] + 8 && x < b0[2] - 8 && y > b0[1] + 8 && y < b0[3] - 8)) bad.push('t=0 另一邊的翅膀沒有藏在身體裡');
  if (Math.abs(Math.min(...g1.wingL.map((p) => p[0])) - 15) > 1.5 || Math.abs(Math.max(...g1.wing.map((p) => p[0])) - 281) > 1.5) bad.push('t=1 翅膀不在攤平的位置');
  let prev = null;
  for (let i = 0; i <= 20; i++) {
    const g = G(i / 20), b = box(g.ring), cur = { top: b[1], h: b[3] - b[1], tipY: g.rim[0][1], tipX: g.rim[0][0] };
    if (prev && (cur.top < prev.top - 1e-6 || cur.h > prev.h + 1e-6 || cur.tipY < prev.tipY - 1e-6 || cur.tipX < prev.tipX - 1e-6)) bad.push('t=' + i / 20 + ' 往回走了 ' + JSON.stringify(cur));
    prev = cur;
  }
  return { ok: !bad.length, detail: bad.slice(0, 4).join(';') };
};
T['先轉過來、再沉下去:t 0.25 以前嘴尖只橫著移(高度不變);t 0.5 以前腳還踩著、嘴尖離地 80 以上(不會是側面坐在地上、頭垂到地);上嘴途中只會比站著時短;嘴尖走弧線'] = () => {
  const G = (t) => ART.turnGeom(t, 'walk'), bad = [], len = (g) => Math.hypot(g.top[0][0] - g.top[g.top.length - 1][0], g.top[0][1] - g.top[g.top.length - 1][1]);
  const g0 = G(0), g25 = G(0.25), g1 = G(1);
  if (Math.abs(g25.rim[0][1] - g0.rim[0][1]) > 0.5 || !(g25.rim[0][0] - g0.rim[0][0] >= 30)) bad.push('t=0.25 嘴尖不是只橫著移 ' + g25.rim[0].map(Math.round));
  for (let i = 0; i <= 10; i++) { const g = G(i / 20); if (g.uL !== 0 || 258 - g.rim[0][1] < 80) bad.push('t=' + i / 20 + ' 腳已經在收,或嘴尖快到地上'); }
  if (!(G(0.9).uL === 1 && G(0.9).uDrop === 1)) bad.push('t=0.9 腳或嘴袋還沒到位');
  const L0 = len(g0), L1 = len(g1);
  for (let i = 1; i < 20; i++) { const L = len(G(i / 20)); if (L > L0 + 0.5) bad.push('t=' + i / 20 + ' 上嘴比站著時長 ' + L.toFixed(0)); }
  if (!(len(G(0.5)) < L0 * 0.6 && L1 < L0)) bad.push('上嘴沒有先變短 ' + [L0, len(G(0.5)), L1].map(Math.round));
  // 弧線:嘴尖走到 t=0.4 時,離「A 到 B 的直線」至少 8,在直線的右上那一側(先橫後直)
  const a = g0.rim[0], b = g1.rim[0], m = G(0.4).rim[0], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const side = ((b[0] - a[0]) * (m[1] - a[1]) - (b[1] - a[1]) * (m[0] - a[0])) / L;
  if (!(side <= -8)) bad.push('嘴尖沒有走弧線,離直線 ' + side.toFixed(1));
  return { ok: !bad.length, detail: bad.slice(0, 4).join(';') };
};
T['重的先到、輕的慢到:嘴袋 t=0.9 到地上時身體還沒沉到底、呆毛還沒攤平;掉下去每格掉的不比前一格少;站起來先快後慢'] = () => {
  const G = (t) => ART.turnGeom(t, 'walk'), top = (t) => Math.min(...G(t).ring.map((p) => p[1])), bad = [];
  const g9 = G(0.9), g1 = G(1);
  if (Math.hypot(g9.rim[0][0] - g1.rim[0][0], g9.rim[0][1] - g1.rim[0][1]) > 0.5) bad.push('t=0.9 嘴袋還沒到地上');
  if (!(top(0.9) < top(1) - 4)) bad.push('t=0.9 身體已經沉到底');
  if (G(0.2).uT !== 0 || !(g9.uT < 1) || g1.uT !== 1) bad.push('呆毛沒有慢一拍,或最後沒攤平');
  const md = ART.turnSteps('down').filter((s) => s.m !== undefined).map((s) => s.m), dd = [0].concat(md).map(top), gaps = dd.slice(1).map((v, i) => v - dd[i]);
  if (!gaps.every((v, i) => v > 0 && (!i || v >= gaps[i - 1] - 0.1))) bad.push('掉下去的間距有變小 ' + gaps.map((v) => v.toFixed(1)));
  const mu = ART.turnSteps('up').filter((s) => s.m !== undefined).map((s) => s.m), du = mu.concat([0]).map(top), gu = du.slice(1).map((v, i) => du[i] - v);
  if (!gu.every((v) => v > 0) || !(gu[gu.length - 1] < gu[0])) bad.push('站起來沒有先快後慢 ' + gu.map((v) => v.toFixed(1)));
  return { ok: !bad.length, detail: bad.join(';') };
};
T['o.bridge:走路換肚子餓播完往下那一串、肚子餓換走路播完往上那一串(80 ms 一格,每一格是新畫的一張、不縮放不淡入淡出),過場中不叫 onTick,播完才開始新姿勢'] = () => {
  const env = makeEnv({ raf: true }), A = env.A, canvas = makeCanvas(), ticks = [], px = 84 / A.metrics.width;
  const a = A.animate(canvas, { size: 84, pose: 'walk', bridge: true, onTick: (t) => ticks.push(t.pose + t.frame) });
  for (let i = 0; i < 5; i++) env.intervals()[0].fn();                    // 走到第 5 格(0 是開頭那一下)
  const want = (dir, k, o) => 'img:' + digest(['scale(' + px + ',' + px + ')'].concat(turnLog(A, dir, k, Object.assign({ size: 84 }, o))).join('\n'));
  const n0 = painted(canvas).length, t0 = ticks.length, bad = [];
  a.setPose('hungry');
  if (env.intervals().length !== 1 || env.intervals()[0].ms !== 80) bad.push('過場的計時器不是 80 ms');
  for (let k = 1; k < ND; k++) { env.clock.t += 80; env.intervals()[0].fn(); }
  const got = painted(canvas).slice(n0), exp = Array.from({ length: ND }, (_, k) => want('down', k, { pose: 'walk', k: 5 }));
  if (!eq(got, exp)) bad.push('往下那一串不是照走路第 5 格的腳重畫的 ' + got.length);
  if (new Set(got).size !== ND) bad.push('往下有重複的格');
  if (ticks.length !== t0) bad.push('過場中叫了 onTick');
  if (canvas.log.some((l) => /^globalAlpha=/.test(l)) || canvas.log.filter((l) => /^scale\(/.test(l)).length) bad.push('主畫布上有透明度或縮放');
  env.clock.t += 80; env.intervals()[0].fn();                             // 再一下:過場播完,開始 hungry
  if (a.pose !== 'hungry' || env.intervals()[0].ms !== 250 || ticks[ticks.length - 1] !== 'hungry0') bad.push('播完沒有開始 hungry ' + ticks.slice(-1));
  const n1 = painted(canvas).length;
  a.setPose('walk');
  for (let k = 1; k < NU; k++) { env.clock.t += 80; env.intervals()[0].fn(); }
  if (!eq(painted(canvas).slice(n1), Array.from({ length: NU }, (_, k) => want('up', k, { pose: 'walk', k: 0 })))) bad.push('往上那一串不對');
  env.clock.t += 80; env.intervals()[0].fn();
  if (ticks[ticks.length - 1] !== 'walk0' || env.intervals()[0].ms !== 125) bad.push('站起來後沒有從走路第 0 格開始');
  return { ok: !bad.length, detail: bad.join(';') };
};
T['o.bridge:過場中再設同一個姿勢不重來;計時器被拖慢時照時間跳格;半路折返從反方向差不多的那一格接;stop、show 會中斷;待機也有過場'] = () => {
  const env = makeEnv({ raf: true }), A = env.A, canvas = makeCanvas(), px = 84 / A.metrics.width, bad = [];
  const want = (dir, k, o) => 'img:' + digest(['scale(' + px + ',' + px + ')'].concat(turnLog(A, dir, k, Object.assign({ size: 84 }, o))).join('\n'));
  const a = A.animate(canvas, { size: 84, pose: 'idle', bridge: true });
  let n = painted(canvas).length;
  a.setPose('hungry');
  env.clock.t += 80; env.intervals()[0].fn();
  a.setPose('hungry');                                                     // 再設一次:不重來
  env.clock.t += 80; env.intervals()[0].fn();
  if (!eq(painted(canvas).slice(n), [0, 1, 2].map((k) => want('down', k, { pose: 'idle' })))) bad.push('再設同一個姿勢時重來了,或待機的過場不對');
  env.clock.t += 240; env.intervals()[0].fn();                             // 拖慢:一次跳到第 5 格
  if (painted(canvas).slice(-1)[0] !== want('down', 5, { pose: 'idle' })) bad.push('拖慢時沒有跳格');
  n = painted(canvas).length;
  a.setPose('idle');                                                       // 折返:往下第 5 格 → 往上從對應的那一格接
  const back = Math.round((1 - 5 / (ND - 1)) * (NU - 1));
  if (painted(canvas).slice(n)[0] !== want('up', back, { pose: 'idle' })) bad.push('折返沒有從往上的第 ' + back + ' 格接');
  a.stop();
  if (env.intervals().length) bad.push('stop 後計時器還在');
  a.setPose('hungry'); a.show(0, 0, 'hungry');
  if (env.intervals().length) bad.push('show 後計時器還在');
  return { ok: !bad.length, detail: bad.join(';') };
};
T['o.bridge:用 show 停在走路某一格之後換肚子餓,腳照那一格踩、不會出錯(待機播到第 9 格再 show 走路也一樣)'] = () => {
  const env = makeEnv({ raf: true }), A = env.A, canvas = makeCanvas(), px = 84 / A.metrics.width, bad = [];
  const want = (dir, k, o) => 'img:' + digest(['scale(' + px + ',' + px + ')'].concat(turnLog(A, dir, k, Object.assign({ size: 84 }, o))).join('\n'));
  const a = A.animate(canvas, { size: 84, pose: 'idle', bridge: true });
  for (let i = 0; i < 30; i++) env.intervals()[0].fn();                    // 待機播一陣子(格的編號會超過走路的 8 格)
  a.show(6, 0, 'walk');
  const n = painted(canvas).length;
  try { a.setPose('hungry'); } catch (e) { return { ok: false, detail: '丟例外 ' + e.message }; }
  if (painted(canvas).slice(n)[0] !== want('down', 0, { pose: 'walk', k: 6 })) bad.push('腳不是照 show 的那一格踩');
  return { ok: !bad.length, detail: bad.join(';') };
};
/* 2026-12-04 站長:「好像還是有一些時候走路吉祥物切換到餓扁的時候會用漸變而不是我們逐格變化 請你修掉」。
   原本只有走路、待機跟餓扁互換才播過場;落地、摔跤、睡覺、跑、吃、開心、搖頭這些(走動那隻用 show 播完一串動作之後接 setPose)換餓扁還是淡入淡出。
   現在:給了 o.bridge 時,任何站著的側面姿勢跟餓扁互換都播那一串格子(走路以外的姿勢從待機的站姿接),主畫布上不出現透明度 */
const SIDE_PET = ['land', 'flop', 'sleep', 'run', 'eat', 'happy', 'nope', 'takeoff', 'fly'];
T['o.bridge:落地、摔跤、睡覺、跑、吃、開心、搖頭、起飛、飛換肚子餓都播往下那一串(從待機的站姿),換回來播往上那一串;都不淡入淡出'] = () => {
  const bad = [];
  SIDE_PET.forEach((q) => [false, true].forEach((viaShow) => {
    const env = makeEnv({ raf: true }), A = env.A, canvas = makeCanvas(), px = 84 / A.metrics.width, tag = q + (viaShow ? '(show)' : '(setPose)');
    const want = (dir, k) => 'img:' + digest(['scale(' + px + ',' + px + ')'].concat(turnLog(A, dir, k, { size: 84, pose: 'idle' })).join('\n'));
    const a = A.animate(canvas, { size: 84, pose: viaShow ? 'idle' : q, bridge: true });
    if (viaShow) a.show(A.frameCount(q) - 1, 0, q);                        // 走動那隻播完一串動作(落地、摔跤)停在最後一格
    else for (let i = 0; i < 3; i++) env.intervals()[0].fn();
    const n0 = painted(canvas).length;
    a.setPose('hungry');
    if (env.intervals().length !== 1 || env.intervals()[0].ms !== 80) { bad.push(tag + ' 換餓扁沒有播過場'); return; }
    for (let k = 1; k < ND; k++) { env.clock.t += 80; env.intervals()[0].fn(); }
    if (!eq(painted(canvas).slice(n0), Array.from({ length: ND }, (_, k) => want('down', k)))) bad.push(tag + ' 往下那一串不對');
    env.clock.t += 80; env.intervals()[0].fn();
    if (a.pose !== 'hungry' || env.intervals()[0].ms !== 250) bad.push(tag + ' 播完沒有開始 hungry');
    const n1 = painted(canvas).length;
    a.setPose(q);
    if (env.intervals().length !== 1 || env.intervals()[0].ms !== 80) { bad.push(tag + ' 餓扁換回來沒有播過場'); return; }
    for (let k = 1; k < NU; k++) { env.clock.t += 80; env.intervals()[0].fn(); }
    if (!eq(painted(canvas).slice(n1), Array.from({ length: NU }, (_, k) => want('up', k)))) bad.push(tag + ' 往上那一串不對');
    env.clock.t += 80; env.intervals()[0].fn();
    if (a.pose !== q || env.intervals()[0].ms === 80) bad.push(tag + ' 站起來後沒有開始 ' + q);
    env.flush(50); env.flush(50);
    if (canvas.log.some((l) => /^globalAlpha=/.test(l))) bad.push(tag + ' 主畫布上有透明度(淡入淡出)');
  }));
  return { ok: !bad.length, detail: bad.slice(0, 6).join(';') };
};
T['o.bridge:看書、白日夢(不是站著的側面)跟餓扁互換不播過場,照舊;同一種站姿之間(待機換落地)直接換'] = () => {
  const bad = [];
  ['read', 'daydream'].forEach((q) => {
    const env = makeEnv({ raf: true }), c = makeCanvas(), a = env.A.animate(c, { size: 84, pose: q, bridge: true });
    a.setPose('hungry');
    if (env.intervals()[0].ms === 80) bad.push(q + ' 換餓扁播了過場');
  });
  { const env = makeEnv({ raf: true }), c = makeCanvas(), a = env.A.animate(c, { size: 84, pose: 'idle', bridge: true });
    a.setPose('land'); env.flush(50);
    if (env.intervals()[0].ms === 80 || c.log.some((l) => /^globalAlpha=/.test(l))) bad.push('待機換落地不是直接換'); }
  return { ok: !bad.length, detail: bad.join(';') };
};
T['沒給 o.bridge 時跟以前一樣淡入淡出(吃東西換肚子餓也是);減少動態不播過場'] = () => {
  const bad = [];
  { const env = makeEnv({ raf: true }), c = makeCanvas(), a = env.A.animate(c, { size: 84, pose: 'walk' });
    a.setPose('hungry'); env.flush(50);
    if (env.intervals()[0].ms !== 250 || !c.log.some((l) => /^globalAlpha=0\./.test(l))) bad.push('沒給 bridge 時沒有照舊淡入淡出'); }
  { const env = makeEnv({ raf: true, reduce: true }), c = makeCanvas(), a = env.A.animate(c, { size: 84, pose: 'walk', bridge: true });
    const n = painted(c).length; a.setPose('hungry');
    if (env.intervals().length || painted(c).length !== n + 1) bad.push('減少動態時播了過場'); }
  { const env = makeEnv({ raf: true }), c = makeCanvas(), a = env.A.animate(c, { size: 84, pose: 'eat' });
    a.setPose('hungry'); env.flush(50);
    if (env.intervals()[0].ms !== 250 || !c.log.some((l) => /^globalAlpha=0\./.test(l))) bad.push('沒給 bridge 時吃東西換肚子餓沒有照舊淡入淡出'); }
  return { ok: !bad.length, detail: bad.join(';') };
};

/* ---------- 2026-12-04:顯示用(display: true) ----------
   站長 12/03~12/04:「餓扁的 線粗的都不適合(放大)」「就是要大的顯示的地方不要用 只有吉祥物可以用」。
   粗線版 = 150 px 以下自動加粗、96 以下換簡化臉的那些畫法,只給走動的那隻(js/pet-roam2.js,不帶 display)。
   其他地方(寵物卡、餵食畫面、空狀態、結算卡、首頁)一律帶 display: true:不管畫多大都畫正常線版(跟 150 px 以上同一套畫法)。
   餓扁那張(hungry)列在 mascotOnly,顯示的地方不用(呼叫端換成 idle:js/pet-ui.js 的 setBase、js/ui.js 的 poseOk)。 */
const DISPLAY_SIZES = [52, 64, 84, 96, 100, 106, 120, 130, 149];
function displayLog(A, pose, k, variant, size) {
  const c = makeCanvas();
  A.drawFrame(c.getContext('2d'), pose, k, { variant, size, display: true });
  return c.log;
}
T['顯示用:150 以下也畫正常線版,每個姿勢每一格的呼叫序列跟不帶 display 的 150 px 一模一樣(gaze 另外查);150 以上帶不帶都一樣'] = () => {
  const bad = [];
  ALL.filter((p) => p !== 'gaze').forEach((p) => {
    for (let k = 0; k < ART.frameCount(p); k++) for (const v of [0, 1]) {
      const want = digest(frameLog(ART, p, k, v, 150).join('\n'));
      DISPLAY_SIZES.forEach((s) => { if (digest(displayLog(ART, p, k, v, s).join('\n')) !== want) bad.push(p + '/' + k + '/' + v + '/' + s); });
    }
  });
  ALL.forEach((p) => {
    for (let k = 0; k < ART.frameCount(p); k++) for (const s of [150, 180, 220, 300]) {
      if (digest(displayLog(ART, p, k, 0, s).join('\n')) !== digest(frameLog(ART, p, k, 0, s).join('\n'))) bad.push('>=150 ' + p + '/' + k + '/' + s);
    }
  });
  return { ok: !bad.length, detail: JSON.stringify({ n: bad.length, first: bad.slice(0, 8) }) };
};
T['顯示用:正常線版就是 300 px 那一套(hungry、gaze 以外的姿勢,150 px 跟 300 px 的呼叫序列相同)'] = () => {
  const bad = [];
  ALL.filter((p) => p !== 'gaze' && p !== 'hungry').forEach((p) => {
    for (let k = 0; k < ART.frameCount(p); k++) if (digest(frameLog(ART, p, k, 0, 150).join('\n')) !== digest(frameLog(ART, p, k, 0, 300).join('\n'))) bad.push(p + '/' + k);
  });
  return { ok: !bad.length, detail: JSON.stringify(bad.slice(0, 8)) };
};
T['顯示用:筆不加粗(84、120 px 的最粗筆跟 300 px 一樣),不帶 display 時照舊加粗(走動那隻)'] = () => {
  const max = (log) => Math.max.apply(null, log.filter((l) => l.startsWith('lineWidth=')).map((l) => +l.slice(10)));
  const out = ['idle', 'happy', 'sleep', 'eat', 'nope', 'oops'].map((p) => {
    const w300 = max(frameLog(ART, p, 0, 0, 300));
    return { p, w300, d84: max(displayLog(ART, p, 0, 0, 84)), d120: max(displayLog(ART, p, 0, 0, 120)), m84: max(frameLog(ART, p, 0, 0, 84)), m120: max(frameLog(ART, p, 0, 0, 120)) };
  });
  const ok = out.every((o) => o.d84 === o.w300 && o.d120 === o.w300 && o.m84 > o.w300 * 1.4 && o.m120 > o.w300 * 1.2);
  return { ok, detail: JSON.stringify(out) };
};
T['顯示用 gaze:小尺寸也是正常線版(筆的粗細、筆畫數跟 150 px 一樣),每個點離畫布邊至少「線寬一半 + 1」'] = () => {
  const W = ART.metrics.width, H = ART.metrics.height, bad = [];
  const shape = (log) => log.filter((l) => /^(lineWidth=|stroke\(|fill\()/.test(l)).join('|');
  for (const size of [84, 96, 100, 120, 130, 140]) for (let k = 0; k < 12; k++) for (const v of [0, 1]) {
    const log = displayLog(ART, 'gaze', k, v, size);
    if (shape(log) !== shape(frameLog(ART, 'gaze', k, v, 150))) bad.push('畫法不同 ' + size + '/' + k + '/' + v);
    let lw = 0;
    log.forEach((l) => {
      if (l.startsWith('lineWidth=')) lw = +l.slice(10);
      const mm = /^(moveTo|lineTo|bezierCurveTo|quadraticCurveTo)\((.*)\)$/.exec(l);
      if (!mm) return;
      const n = mm[2].split(',').map(Number);
      for (let i = 0; i + 1 < n.length; i += 2) {
        const [x, y] = [n[i], n[i + 1]], e = lw / 2 + 1;
        if (!(x >= e && x <= W - e && y >= e && y <= H - e)) bad.push(size + '/' + k + '/' + v + ' ' + x.toFixed(1) + ',' + y.toFixed(1) + ' 線寬 ' + lw.toFixed(1));
      }
    });
  }
  return { ok: !bad.length, detail: JSON.stringify({ n: bad.length, first: bad.slice(0, 6) }) };
};
T['顯示用:animate({ display: true }) 烤出來的每一格就是 drawFrame({ display: true }) 那一張;不帶時是加粗那一張'] = () => {
  const size = 120, px = size / ART.metrics.width;
  const fp = (log) => 'img:' + digest(['scale(' + px + ',' + px + ')'].concat(log).join('\n'));
  const out = [true, false].map((display) => {
    const env = makeEnv({ dpr: 1, reduce: true }), c = makeCanvas();
    env.A.animate(c, display ? { size, pose: 'idle', seed: 7, display: true } : { size, pose: 'idle', seed: 7 });
    const k = env.A.calm.idle, got = painted(c)[0];
    return { display, got, plain: fp(displayLog(env.A, 'idle', k, 0, size)), thick: fp(frameLog(env.A, 'idle', k, 0, size, 7)) };
  });
  const ok = out[0].got === out[0].plain && out[0].got !== out[0].thick && out[1].got === out[1].thick && out[1].got !== out[1].plain;
  return { ok, detail: JSON.stringify(out) };
};
T['mascotOnly:只有走動那隻能用的姿勢清單是 [hungry](餓扁那張),外面改不到裡面那份'] = () => {
  const A = makeEnv().A, a = A.mascotOnly;
  let frozen = false;
  try { a.push('idle'); } catch (e) { frozen = true; }
  return { ok: Array.isArray(a) && eq(A.mascotOnly, ['hungry']) && (frozen || eq(A.mascotOnly, ['hungry'])), detail: JSON.stringify(A.mascotOnly) };
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let r;
    try { r = await T[name](); } catch (e) { r = { ok: false, detail: '例外 ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' ') : e) }; }
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + (r.ok ? '' : '\n     ' + r.detail));
  }
  console.log('\n' + pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
