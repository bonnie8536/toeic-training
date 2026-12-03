/* 課程題的題文不得出現在 repo(tools/new_item_guard.js):node tools/test_new_item_guard.js
   在暫存的 git repo 裡跑(比照 tools/test_secret_scan.js);假題文、假指紋檔都在執行時才組出來,這個檔不放指紋。 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const HAVE = fs.existsSync(path.join(__dirname, 'new_item_guard.js'));
const G = HAVE ? require('./new_item_guard.js') : null;
const J = JSON.stringify;
/* 假題文:一看就是假的 */
const SENT = 'The test parrot sings beside the silver lighthouse every quiet evening';
const SENT_ZH = '測試用的假題文鸚鵡在燈塔旁邊唱歌到很晚';
const SHORT = 'Yes, I did.';
const OLD = 'This test sentence was already public before the new items arrived';
const TOKEN = 'm/q7w2zk9a.mp3';

function repo(fn) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'new-item-'));
  const g = (...a) => execFileSync('git', ['-C', d, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const w = (f, s) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); };
  try {
    g('init', '-q'); g('config', 'user.email', 't@t.test'); g('config', 'user.name', 't'); g('config', 'commit.gpgsign', 'false'); g('config', 'core.autocrlf', 'false');
    w('data/bank-meta-db.js', 'window.BANK_META_DB = {"v": 1, "items": [\n]};\n');
    w('a.txt', 'hello\n' + OLD + '\n');
    g('add', '-A'); g('commit', '-q', '-m', 'a');
    g('update-ref', 'refs/remotes/origin/main', 'HEAD');
    return fn({ d, g, w });
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
function prints(dir, strings, extra) {
  const set = new Set();
  strings.forEach((s) => G.stringPrints(s).forEach((h) => set.add(h)));
  const f = path.join(dir, '..', path.basename(dir) + '-fp' + (++seq) + '.json');
  fs.writeFileSync(f, J(Object.assign({ v: 1, kind: 'new-item-fingerprints', w: 8, c: 12, hashes: [...set] }, extra || {})));
  return { env: { [G.ENV_NAME]: f }, file: f };
}
let seq = 0;
const T = {};

T['沒設環境變數、檔案不存在、內容是空的:略過並說明原因;課程題索引是空的時不算失敗'] = () => repo(({ d }) => {
  const a = G.loadPrints({});
  const b = G.loadPrints({ [G.ENV_NAME]: path.join(d, 'nope.json') });
  const p = prints(d, []);
  const c = G.loadPrints(p.env);
  const r = G.releaseCheck(d, {});
  fs.rmSync(p.file);
  const ok = /RUSHUP_NEW_ITEMS_FILE/.test(a.skipped) && b.skipped && c.skipped && !r.fail && r.lines.some((l) => /注意.*沒有比對新題的題文/.test(l));
  return { ok, detail: J([a.skipped, b.skipped, c.skipped, r.lines]) };
});
T['工作目錄有同一句(大小寫、標點、全形半形不同也算;跨行也算):命中,只印檔名與行號,不印文字、不印雜湊'] = () => repo(({ d, w }) => {
  const p = prints(d, [SENT, SENT_ZH]);
  w('js/x.js', '// ok\n// ＴＨＥ test, PARROT sings — beside the\n// silver lighthouse every QUIET evening!\n');
  w('notes.md', '第一行\n測試用的假題文，鸚鵡在燈塔旁邊「唱歌」到很晚。\n');
  const r = G.releaseCheck(d, p.env);
  fs.rmSync(p.file);
  const text = r.lines.join('\n');
  const ok = r.fail && /js\/x\.js:2/.test(text) && /notes\.md:2/.test(text) && text.indexOf('parrot') < 0 && text.indexOf('鸚鵡') < 0 && !/[0-9a-f]{16}/.test(text);
  return { ok, detail: text.slice(0, 300) };
});
T['只出現在還沒推送的提交(含合併提交解衝突時貼進去的)、工作目錄已經刪掉:照樣命中'] = () => repo(({ d, g, w }) => {
  const p = prints(d, [SENT]);
  w('b.txt', SENT + '\n'); g('add', '-A'); g('commit', '-q', '-m', 'b');
  fs.rmSync(path.join(d, 'b.txt')); g('add', '-A'); g('commit', '-q', '-m', 'c');
  const r1 = G.releaseCheck(d, p.env);
  /* 合併提交:兩邊都改 m.txt 同一行,解衝突時才放進去 */
  const main = g('rev-parse', '--abbrev-ref', 'HEAD');
  w('m.txt', 'base\n'); g('add', '-A'); g('commit', '-q', '-m', 'm0');
  g('checkout', '-q', '-b', 'side'); w('m.txt', 'side\n'); g('commit', '-q', '-am', 's');
  g('checkout', '-q', main); w('m.txt', 'main\n'); g('commit', '-q', '-am', 'm1');
  spawnSync('git', ['-C', d, 'merge', '-q', 'side'], { stdio: 'ignore' });
  w('m.txt', 'merged ' + 'The test parrot sings beside the silver lighthouse every quiet evening'.toUpperCase() + '\n');
  g('add', '-A'); g('commit', '-q', '--no-edit');
  w('m.txt', 'merged\n'); g('commit', '-q', '-am', 'clean');
  const hits = G.commitHits(d, [g('rev-parse', 'origin/main') + '..HEAD'], G.loadPrints(p.env));
  fs.rmSync(p.file);
  const merge = g('log', '-1', '--merges', '--format=%h');
  const ok = r1.fail && r1.lines.some((l) => /提交 [0-9a-f]+ 的 b\.txt/.test(l)) && hits.some((h) => h.file === 'm.txt' && merge.indexOf(h.commit) === 0);
  return { ok, detail: J({ r1: r1.lines.slice(0, 2), hits, merge }) };
});
T['太短的句子不取指紋(英文少於 4 字、中文少於 6 字);8 字以上每個連續 8 字一個窗'] = () => {
  const n8 = G.stringPrints('one two three four five six seven eight nine ten').size;
  const ok = G.stringPrints(SHORT).size === 0 && G.stringPrints('測試短句').size === 0 && G.stringPrints('Please send it tomorrow').size === 1
    && G.stringPrints('測試用的六個字').size === 1 && n8 === 3 && G.stringPrints('the ＴＥＳＴ, parrot. sings!').size === 1
    && [...G.stringPrints('the test parrot sings')][0] === [...G.stringPrints('THE  test — parrot “sings”')][0];
  return { ok, detail: n8 };
};
T['產生指紋時扣掉已經公開(origin/main)的句子;之後才加進分支的照樣擋'] = () => repo(({ d, w }) => {
  const pub = G.publishedPrints(d, 'origin/main');
  const all = new Set();
  [OLD, SENT].forEach((s) => G.stringPrints(s).forEach((h) => all.add(h)));
  const kept = [...all].filter((h) => !pub.has(h));
  const f = path.join(d, '..', path.basename(d) + '-fp2.json');
  fs.writeFileSync(f, J({ v: 1, kind: 'new-item-fingerprints', w: 8, c: 12, hashes: kept }));
  w('c.txt', OLD + '\n' + SENT + '\n');
  const r = G.releaseCheck(d, { [G.ENV_NAME]: f });
  fs.rmSync(f);
  const text = r.lines.join('\n');
  return { ok: kept.length < all.size && /c\.txt:2/.test(text) && !/a\.txt/.test(text) && !/c\.txt:1\b/.test(text), detail: text.slice(0, 200) };
});
T['二進位檔不比文字,比整檔雜湊;媒體的隨機檔名寫在文字檔裡也擋'] = () => repo(({ d, w }) => {
  const bin = Buffer.concat([Buffer.from(SENT), Buffer.from([0, 1, 2])]);
  w('img/x.jpg', bin); w('other.bin', Buffer.concat([Buffer.from(SENT), Buffer.from([0])]));
  const p1 = prints(d, [SENT]);
  const text = G.releaseCheck(d, p1.env).lines.join('\n');
  const p2 = prints(d, [], { files: [crypto.createHash('sha256').update(bin).digest('hex')], tokens: [TOKEN] });
  w('js/list.js', 'const a = "' + TOKEN + '";\n');
  const r2 = G.releaseCheck(d, p2.env);
  fs.rmSync(p1.file); fs.rmSync(p2.file);
  const t2 = r2.lines.join('\n');
  return { ok: !/x\.jpg|other\.bin/.test(text) && /img\/x\.jpg/.test(t2) && /js\/list\.js:1/.test(t2) && t2.indexOf(TOKEN) < 0, detail: text + ' / ' + t2 };
});
T['課程題索引裡的題號:audio/<題號>.mp3、img/listening/<題號>.jpg 存在就擋;索引有題號而沒設指紋檔時失敗'] = () => repo(({ d, w }) => {
  w('data/bank-meta-db.js', 'window.BANK_META_DB = {"v": 1, "items": [\n{"id":"l2-zz01","part":"2","difficulty":"基礎","category":"WH問句","canYou":false}\n]};\n');
  const none = G.releaseCheck(d, {});
  w('audio/l2-zz01.mp3', Buffer.from([0, 1]));
  const hit = G.releaseCheck(d, {});
  const ok = none.fail && none.lines.some((l) => /一定要比對/.test(l)) && hit.fail && hit.lines.some((l) => /audio\/l2-zz01\.mp3/.test(l));
  return { ok, detail: J([none.lines, hit.lines]) };
});
T['tools/check_release.js 有接上:沒設 RUSHUP_NEW_ITEMS_FILE 時印提醒;repo 的課程題索引是空的時不因此失敗,有題號時失敗並說一定要比對'] = () => {
  const env = Object.assign({}, process.env);
  delete env.RUSHUP_NEW_ITEMS_FILE;
  const r = spawnSync(process.execPath, [path.join(__dirname, 'check_release.js')], { cwd: REPO, env, encoding: 'utf8' });
  const out = r.stdout + r.stderr;
  const src = fs.readFileSync(path.join(__dirname, 'check_release.js'), 'utf8');
  const meta = fs.readFileSync(path.join(REPO, 'data/bank-meta-db.js'), 'utf8');
  const hasDb = /"id"\s*:/.test(meta);
  const guard = hasDb ? r.status !== 0 && /一定要比對/.test(out) : !/新題的題文出現在|一定要比對/.test(out);
  return { ok: /注意.*RUSHUP_NEW_ITEMS_FILE.*沒有比對新題的題文/.test(out) && guard && /new_item_guard/.test(src), detail: J({ hasDb, rc: r.status }) + ' ' + out.slice(0, 300) };
};

/* 推送前(--commits):看的是要推的那個提交,不是工作目錄 */
const META_ONE = 'window.BANK_META_DB = {"v": 1, "items": [\n{"id":"l2-zz01","part":"2","difficulty":"基礎","category":"WH問句","canYou":false}\n]};\n';
const check = (d, argv, env) => (typeof G.commitCheck === 'function' ? G.commitCheck(d, argv, env) : { lines: ['沒有 commitCheck'], fail: null });
T['推送前:要推的提交的課程題索引有題號、沒設指紋檔或指紋檔不存在時拒絕;索引是空的時照常(只印提醒)'] = () => repo(({ d, g, w }) => {
  const empty = check(d, ['--', 'HEAD', '^origin/main'], {});
  w('data/bank-meta-db.js', META_ONE); g('add', '-A'); g('commit', '-q', '-m', 'meta');
  const none = check(d, ['--', 'HEAD', '^origin/main'], {});
  const lost = check(d, ['--', 'HEAD', '^origin/main'], { [G.ENV_NAME]: path.join(d, 'nope.json') });
  /* 工作目錄把索引清空也一樣:看的是要推的那個提交 */
  w('data/bank-meta-db.js', 'window.BANK_META_DB = {"v": 1, "items": [\n]};\n');
  const dirty = check(d, ['--', 'HEAD', '^origin/main'], {});
  const ok = empty.fail === false && empty.lines.some((l) => /注意/.test(l)) && none.fail === true && none.lines.some((l) => /一定要比對/.test(l)) && lost.fail === true && dirty.fail === true;
  return { ok, detail: J([empty, none.lines, lost.lines, dirty.fail]) };
});
T['推送前:提交新增或改了用索引題號命名的音檔、照片(mp3、jpg、webp、png)就拒絕,不管有沒有設指紋檔;不是索引裡的題號不擋'] = () => repo(({ d, g, w }) => {
  const p = prints(d, [SENT]);
  w('data/bank-meta-db.js', META_ONE); g('add', '-A'); g('commit', '-q', '-m', 'meta');
  const base = g('rev-parse', 'HEAD');
  w('audio/l2-zz01.mp3', Buffer.from([0, 1, 2])); w('img/listening/l2-zz01.webp', Buffer.from([3, 4])); w('audio/l2-zz02.mp3', Buffer.from([5]));
  g('add', '-A'); g('commit', '-q', '-m', 'media');
  const a = check(d, ['--', 'HEAD', '^' + base], p.env);
  g('rm', '-q', 'audio/l2-zz01.mp3', 'img/listening/l2-zz01.webp'); g('commit', '-q', '-m', 'rm');
  const b = check(d, ['--', 'HEAD', '^origin/main'], p.env);
  fs.rmSync(p.file);
  const t = a.lines.join('\n');
  const ok = a.fail === true && /audio\/l2-zz01\.mp3/.test(t) && /img\/listening\/l2-zz01\.webp/.test(t) && !/l2-zz02/.test(t) && b.fail === true && /audio\/l2-zz01\.mp3/.test(b.lines.join('\n'));
  return { ok, detail: J([a.lines, b.lines]) };
});
T['推送前:提交訊息也比對,命中時寫是哪個提交的提交訊息,不印那句話'] = () => repo(({ d, g }) => {
  const p = prints(d, [SENT]);
  g('commit', '-q', '--allow-empty', '-m', 'fix', '-m', 'note: ' + SENT);
  const r = check(d, ['--', 'HEAD', '^origin/main'], p.env);
  fs.rmSync(p.file);
  const h = g('rev-parse', '--short', 'HEAD');
  const t = r.lines.join('\n');
  return { ok: r.fail === true && t.indexOf('提交訊息') > -1 && t.indexOf(h.slice(0, 7)) > -1 && t.indexOf('parrot') < 0, detail: t };
});
T['推送前 --remote:已經在遠端追蹤分支上的提交不重掃(推新分支時不掃整段公開歷史)'] = () => repo(({ d, g, w }) => {
  const p = prints(d, [SENT]);
  w('pub.txt', SENT + '\n'); g('add', '-A'); g('commit', '-q', '-m', 'pub');
  g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  g('remote', 'add', 'origin', d);
  w('new.txt', 'clean\n'); g('add', '-A'); g('commit', '-q', '-m', 'new');
  const head = g('rev-parse', 'HEAD');
  const all = check(d, ['--', head], p.env);
  const rem = check(d, ['--remote', 'origin', '--', head], p.env);
  const odd = check(d, ['--remote', 'nope', '--', head], p.env);
  fs.rmSync(p.file);
  return { ok: all.fail === true && rem.fail === false && odd.fail === true, detail: J([all.lines, rem.lines, odd.lines]) };
});
T['比對前先拿掉 HTML 標籤、把 \\uXXXX 轉回字:字中間夾標籤、中文轉成跳脫碼照樣命中'] = () => repo(({ d, w }) => {
  const p = prints(d, [SENT, SENT_ZH]);
  const tagged = SENT.split(' ').map((x) => x.split('').join('<b></b>')).join(' <i></i>');
  const esc = SENT_ZH.split('').map((c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  w('t1.html', '<p>' + tagged + '</p>\n');
  w('t2.json', '{"x":"' + esc + '"}\n');
  w('t3.js', 'if (a < b && c > d) x();\n');
  const r = G.releaseCheck(d, p.env);
  fs.rmSync(p.file);
  const t = r.lines.join('\n');
  return { ok: /t1\.html:1/.test(t) && /t2\.json:1/.test(t) && !/t3\.js/.test(t), detail: t };
});

(() => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let r;
    try { r = T[name](); } catch (e) { r = { ok: false, detail: '丟錯:' + (e && e.message) }; }
    if (!r.ok && !HAVE) r.detail = '(還沒有 tools/new_item_guard.js)' + r.detail;
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + String(r.detail).slice(0, 400));
  }
  console.log(pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
