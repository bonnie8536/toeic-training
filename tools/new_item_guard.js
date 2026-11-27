/* 課程題的題文不得出現在 repo(repo 是公開的;課程題只放在雲端):比對 repo 外的指紋檔。
   指紋檔(環境變數 RUSHUP_NEW_ITEMS_FILE 指定,放在 repo 外;由 repo 外的工具從題目來源產生):
     { "v": 1, "kind": "new-item-fingerprints", "w": 8, "c": 12, "hashes": [16 個十六進位, ...],
       "files": [整個檔的 sha256, ...](選填:音檔、照片), "tokens": [媒體的相對路徑, ...](選填) }
     只放雜湊與媒體檔名,不放題文、不放題號。
   正規化(產生與比對共用 normalize):Unicode NFKC、轉小寫;英文只留 a–z、0–9 與 ',其他換成空白;中文只留漢字(去掉標點與空白)。
   一句話的指紋:英文 8 字以上取每個連續 8 字的窗,4–7 字整句一個窗,少於 4 字不取;中文 12 字以上取每個連續 12 字,6–11 字整句,少於 6 字不取。
     每個窗 sha256('w|' + 字數 + '|' + 文字) 或 sha256('c|' + 字數 + '|' + 文字) 取前 16 碼。
   比對前先把 \uXXXX 轉回字、拿掉 HTML 標籤。比對不到的(已知的限制):base64 之類的編碼、只貼選項(選項太短不取窗)。
   掃哪裡:git 追蹤的檔與沒追蹤也沒忽略的檔(整份正規化後算窗,跨行也算,換算回行號);還沒推送的提交(origin/main..HEAD,含合併提交)新增的行與提交訊息;
     二進位檔不比文字,改比整檔雜湊;課程題索引(data/bank-meta-db.js)裡的題號,audio/<題號>.mp3、img/listening/<題號>.jpg(.webp、.png)都不可以存在。
   命中時只印檔名與行號,不印文字、不印雜湊。
   用法:node tools/new_item_guard.js(工作目錄加還沒推送的提交);node tools/new_item_guard.js --commits [--remote <遠端>] -- <rev>...(推送前:只掃要推的提交,
     看的是要推的那個提交裡的索引、不是工作目錄;用題號命名的音檔、照片不靠指紋檔也擋)。
   沒設環境變數、檔案不存在或是空的:略過比對並說明;課程題索引裡有題號時,略過也算失敗(有課程題就一定要比對),推送前也一樣。 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const { execFileSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const ENV_NAME = 'RUSHUP_NEW_ITEMS_FILE';
const BIN = /\.(mp3|png|jpe?g|gif|webp|ico|woff2?|ttf|otf|pdf|zip|mp4|wav)$/i;
const EN = { min: 4, w: 8 }, ZH = { min: 6, w: 12 };
const HAN = /[㐀-䶿一-鿿豈-﫿]/g;
const sha = typeof crypto.hash === 'function' ? (s) => crypto.hash('sha256', s) : (s) => crypto.createHash('sha256').update(s).digest('hex');
const h16 = (s) => sha(s).slice(0, 16);

/* 比對前:\uXXXX 轉回字;HTML 標籤拿掉(段落、換行這類換成空白,其他直接拿掉,字中間夾標籤也連得起來) */
const BLOCK_TAG = /^<\/?(br|p|div|li|ul|ol|tr|td|th|h[1-6]|section|article|blockquote)\b/i;
function plain(s) {
  return s.replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/<\/?[a-zA-Z][^<>]{0,200}>/g, (m) => (BLOCK_TAG.test(m) ? ' ' : ''));
}
/* 一段文字 → { en: [英文字], zh: [漢字] } */
function normalize(text) {
  const t = plain(String(text || '')).normalize('NFKC').toLowerCase().replace(/[‘’ʼ]/g, "'");
  const en = t.replace(/[^a-z0-9']+/g, ' ').split(' ').map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean);
  const zh = t.match(HAN) || [];
  return { en, zh };
}
const key = (kind, list, sep) => kind + '|' + list.length + '|' + list.join(sep);
/* 一句話(題目的一個欄位)的指紋 */
function stringPrints(text) {
  const { en, zh } = normalize(text);
  const out = new Set();
  const take = (list, cfg, kind, sep) => {
    if (list.length >= cfg.w) for (let i = 0; i + cfg.w <= list.length; i++) out.add(h16(key(kind, list.slice(i, i + cfg.w), sep)));
    else if (list.length >= cfg.min) out.add(h16(key(kind, list, sep)));
  };
  take(en, EN, 'w', ' ');
  take(zh, ZH, 'c', '');
  return out;
}
/* 一個檔(整份,跨行也算)的每個窗:英文 4–8 字、中文 6–12 字的每個連續窗,fn(雜湊, 窗開頭的行號) */
function eachPrint(text, fn) {
  const take = (list, lines, cfg, kind, sep) => {
    for (let i = 0; i < list.length; i++) {
      let s = list[i];
      for (let k = 2; k <= cfg.w && i + k <= list.length; k++) {
        s += sep + list[i + k - 1];
        if (k >= cfg.min) fn(h16(kind + '|' + k + '|' + s), lines[i]);
      }
    }
  };
  const en = [], enLine = [], zh = [], zhLine = [];
  String(text || '').split('\n').forEach((line, i) => {
    const n = normalize(line);
    n.en.forEach((w) => { en.push(w); enLine.push(i + 1); });
    n.zh.forEach((c) => { zh.push(c); zhLine.push(i + 1); });
  });
  take(en, enLine, EN, 'w', ' ');
  take(zh, zhLine, ZH, 'c', '');
}
/* 一個檔的所有窗:雜湊 → 第一次出現的行號 */
function textPrints(text) {
  const out = new Map();
  eachPrint(text, (h, line) => { if (!out.has(h)) out.set(h, line); });
  return out;
}

/** @returns {{ skipped: string|null, hashes: Set<string>, files: Set<string>, tokens: string[] }} */
function loadPrints(env) {
  const empty = (why) => ({ skipped: why, hashes: new Set(), files: new Set(), tokens: [] });
  const file = (env || process.env)[ENV_NAME];
  if (!file) return empty('沒有設定 ' + ENV_NAME);
  if (!fs.existsSync(file)) return empty(ENV_NAME + ' 指定的檔案不存在');
  let j;
  try { j = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch (e) { throw new Error('指紋檔不是 JSON'); }
  if (!j || j.v !== 1 || j.kind !== 'new-item-fingerprints' || !Array.isArray(j.hashes)) throw new Error('指紋檔的格式不對');
  const hex = (n) => (x) => typeof x === 'string' && new RegExp('^[0-9a-f]{' + n + '}$').test(x);
  const r = { skipped: null, hashes: new Set(j.hashes.filter(hex(16))), files: new Set((j.files || []).filter(hex(64))), tokens: (j.tokens || []).filter((t) => typeof t === 'string' && t.length >= 6) };
  if (!r.hashes.size && !r.files.size && !r.tokens.length) return empty('指紋檔是空的');
  return r;
}

const gitIn = (repo) => (args, opt) => execFileSync('git', ['-C', repo, ...args], Object.assign({ maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'pipe'] }, opt || {}));
function listFiles(repo) {
  const g = gitIn(repo);
  const a = g(['ls-files', '-z']).toString('utf8').split('\0');
  const b = g(['ls-files', '-z', '--others', '--exclude-standard']).toString('utf8').split('\0');
  return Array.from(new Set(a.concat(b).filter(Boolean)));
}
const isBinary = (rel, buf) => BIN.test(rel) || buf.includes(0);
/* 一份文字的命中:[{ line }] */
function textHits(text, fp) {
  const lines = new Set();
  if (fp.hashes.size) eachPrint(text, (h, line) => { if (fp.hashes.has(h)) lines.add(line); });
  if (fp.tokens.length) String(text).split('\n').forEach((l, i) => { if (fp.tokens.some((t) => l.indexOf(t) > -1)) lines.add(i + 1); });
  return Array.from(lines).sort((x, y) => x - y);
}
/* 課程題索引(data/bank-meta-db.js 的內容)裡的題號;讀不懂回 null */
const META_FILE = 'data/bank-meta-db.js';
function idsOfMeta(text) {
  const ctx = {};
  ctx.window = ctx;
  try { vm.runInNewContext(String(text), ctx, { timeout: 2000 }); } catch (e) { return null; }
  const M = ctx.BANK_META_DB;
  if (!M || !Array.isArray(M.items)) return null;
  return M.items.map((r) => r && r.id).filter((x) => typeof x === 'string');
}
/* 用題號命名的音檔、照片的路徑 */
const MEDIA_OF = (id) => ['audio/' + id + '.mp3'].concat(['jpg', 'webp', 'png'].map((x) => 'img/listening/' + id + '.' + x));
/* 課程題索引裡的題號,音檔、照片不可以用題號放在 repo 裡 */
function idMediaHits(repo, files) {
  let ids = [];
  try { ids = idsOfMeta(fs.readFileSync(path.join(repo, META_FILE), 'utf8')) || []; } catch (e) { ids = []; }
  const have = new Set(files);
  const out = [];
  ids.forEach((id) => MEDIA_OF(id).forEach((p) => {
    if (have.has(p) || fs.existsSync(path.join(repo, p))) out.push({ file: p, line: 0, why: '課程題的音檔或照片' });
  }));
  return { ids, hits: out };
}
/* 提交裡新增的行(含合併提交)、提交訊息、新增的二進位檔 → 命中;ids(選填)是要推的頭的索引題號,用題號命名的音檔、照片一律算命中 */
function commitHits(repo, revs, fp, ids) {
  const g = gitIn(repo);
  const hits = [];
  const msgs = g(['log', '-m', '--format=%x00%h%x01%B', ...revs, '--']).toString('utf8');
  msgs.split('\0').filter(Boolean).forEach((part) => {
    const cut = part.indexOf('\x01');
    if (cut < 0) return;
    if (textHits(part.slice(cut + 1), fp).length) hits.push({ file: '', commit: part.slice(0, cut).trim(), line: 0, msg: true });
  });
  const log = g(['log', '-p', '-m', '--no-color', '--no-ext-diff', '--no-renames', '--format=commit %h', ...revs, '--']).toString('utf8');
  let commit = '', file = '', buf = [];
  const flush = () => {
    if (file && buf.length) textHits(buf.join('\n'), fp).forEach(() => hits.push({ file, commit, line: 0 }));
    buf = [];
  };
  log.split('\n').forEach((l) => {
    if (l.startsWith('commit ')) { flush(); commit = l.slice(7).trim(); file = ''; return; }
    if (l.startsWith('diff --git ')) { flush(); file = ''; return; }
    if (l.startsWith('+++ ')) { file = l.slice(4).replace(/^b\//, '').trim(); return; }
    if (file && l.startsWith('+')) buf.push(l.slice(1));
  });
  flush();
  const named = new Set([].concat(...(ids || []).map(MEDIA_OF)));
  if (fp.files.size || named.size) {
    const raw = g(['log', '-m', '--raw', '--no-abbrev', '--no-renames', '--format=commit %h', ...revs, '--']).toString('utf8');
    raw.split('\n').forEach((l) => {
      if (l.startsWith('commit ')) { commit = l.slice(7).trim(); return; }
      const m = /^:\d+ \d+ [0-9a-f]+ ([0-9a-f]+) [AM]\t(.+)$/.exec(l);
      if (!m || /^0+$/.test(m[1])) return;
      if (named.has(m[2])) { hits.push({ file: m[2], commit, line: 0, why: '課程題的音檔或照片' }); return; }
      if (fp.files.size && BIN.test(m[2]) && fp.files.has(sha(g(['cat-file', 'blob', m[1]])))) hits.push({ file: m[2], commit, line: 0 });
    });
  }
  const seen = new Set();
  return hits.filter((x) => { const k = x.file + '|' + x.commit + '|' + !!x.msg; if (seen.has(k)) return false; seen.add(k); return true; });
}
/* 工作目錄(加還沒推送的提交)→ { skipped, ids, hits, unpushed } */
function scanRepo(repo, fp, opt) {
  const files = listFiles(repo);
  const media = idMediaHits(repo, files);
  const hits = media.hits.slice();
  if (fp.skipped) return { skipped: fp.skipped, ids: media.ids, hits, unpushed: null };
  files.forEach((rel) => {
    let buf;
    try { buf = fs.readFileSync(path.join(repo, rel)); } catch (e) { return; }
    if (isBinary(rel, buf)) { if (fp.files.has(sha(buf))) hits.push({ file: rel, line: 0 }); return; }
    textHits(buf.toString('utf8'), fp).forEach((line) => hits.push({ file: rel, line }));
  });
  let unpushed = null;
  if (!(opt && opt.noCommits)) {
    let base = null;
    try { base = gitIn(repo)(['rev-parse', '--verify', '--quiet', 'origin/main']).toString('utf8').trim(); } catch (e) { base = null; }
    if (base) { const c = commitHits(repo, [base + '..HEAD'], fp, media.ids); hits.push(...c); unpushed = c.length; }
  }
  return { skipped: null, ids: media.ids, hits, unpushed };
}
/* 某個提交(例如 origin/main,已經公開的)所有文字檔的窗:產生指紋時扣掉這些(公開過的句子本來就在,不算新題的題文) */
function publishedPrints(repo, ref) {
  const g = gitIn(repo);
  const out = new Set();
  g(['ls-tree', '-r', '-z', ref]).toString('utf8').split('\0').filter(Boolean).forEach((ent) => {
    const tab = ent.indexOf('\t');
    const [, type, blob] = ent.slice(0, tab).split(' ');
    const rel = ent.slice(tab + 1);
    if (type !== 'blob' || BIN.test(rel)) return;
    const buf = g(['cat-file', 'blob', blob]);
    if (buf.includes(0)) return;
    eachPrint(buf.toString('utf8'), (h) => out.add(h));
  });
  return out;
}
const where = (h) => (h.msg ? '提交 ' + h.commit + ' 的提交訊息' : h.commit ? '提交 ' + h.commit + ' 的 ' + h.file : h.file + (h.line ? ':' + h.line : ''));
/* 給 tools/check_release.js:{ lines: [要印的字], fail } */
function releaseCheck(repo, env) {
  const fp = loadPrints(env);
  const r = scanRepo(repo, fp);
  const lines = [];
  r.hits.slice(0, 20).forEach((h) => lines.push((h.why || '新題的題文') + '出現在 repo:' + where(h)));
  if (r.hits.length) lines.push('共 ' + r.hits.length + ' 處。把這些內容拿掉(已經提交的要改寫還沒推送的提交)再發佈。');
  if (r.skipped) {
    lines.push('注意:' + r.skipped + ',這次沒有比對新題的題文。發佈前請設好再跑一次。');
    if (r.ids.length) lines.push('課程題索引裡有 ' + r.ids.length + ' 個題號,一定要比對:請設定 ' + ENV_NAME + '。');
  }
  return { lines, fail: r.hits.length > 0 || (!!r.skipped && r.ids.length > 0), result: r };
}

/* 推送前(--commits [--remote <名稱>] -- <rev>...):掃要推的提交;已經在那個遠端追蹤分支上的提交不重掃。
   要推的頭(不帶 ^ 的 rev)的課程題索引有題號時:沒設指紋檔、檔案不存在或是空的一律失敗;索引讀不懂也失敗。→ { lines, fail } */
function commitCheck(repo, argv, env) {
  const sep = argv.indexOf('--');
  const ri = argv.indexOf('--remote');
  const remote = ri > -1 && (sep < 0 || ri < sep) ? argv[ri + 1] : '';
  const revs = sep > -1 ? argv.slice(sep + 1) : [];
  if (!revs.length) return { lines: ['沒有要掃的提交。'], fail: false };
  const g = gitIn(repo);
  const lines = [];
  const remotes = g(['remote']).toString('utf8').split('\n').map((x) => x.trim()).filter(Boolean);
  const not = remote && remotes.indexOf(remote) > -1 ? ['--not', '--remotes=' + remote] : [];
  if (remote && !not.length) lines.push('注意:沒有叫 ' + remote + ' 的遠端,這次掃全部要推的提交。');
  const ids = new Set();
  let unreadable = false;
  revs.filter((r) => r[0] !== '^').forEach((rev) => {
    let text = null;
    try { text = g(['show', rev + ':' + META_FILE]).toString('utf8'); } catch (e) { text = null; }   // 這個提交沒有索引檔
    if (text === null) return;
    const list = idsOfMeta(text);
    if (!list) { unreadable = true; return; }
    list.forEach((id) => ids.add(id));
  });
  if (unreadable) lines.push('要推的提交裡的 ' + META_FILE + ' 讀不懂,沒辦法確認有沒有課程題。');
  const fp = loadPrints(env);
  const hits = commitHits(repo, revs.concat(not), fp, Array.from(ids));
  hits.slice(0, 30).forEach((h) => lines.push((h.why || '新題的題文') + '出現在要推的提交:' + where(h)));
  if (fp.skipped) {
    lines.push('注意:' + fp.skipped + ',沒有比對新題的題文。');
    if (ids.size) lines.push('要推的課程題索引裡有 ' + ids.size + ' 個題號,一定要比對:請設定 ' + ENV_NAME + '。');
  }
  return { lines, fail: hits.length > 0 || unreadable || (!!fp.skipped && ids.size > 0) };
}

module.exports = { normalize, stringPrints, textPrints, loadPrints, scanRepo, commitHits, commitCheck, publishedPrints, releaseCheck, ENV_NAME, BIN };

if (require.main === module) {
  const argv = process.argv.slice(2);
  let out;
  try {
    out = argv[0] === '--commits' ? commitCheck(REPO, argv.slice(1)) : releaseCheck(REPO);
  } catch (e) {
    console.log('沒辦法比對新題的題文:' + String(e.message).split('\n')[0]);
    process.exit(2);
  }
  out.lines.forEach((l) => console.log(l));
  if (!out.lines.length) console.log('沒有發現新題的題文。');
  process.exit(out.fail ? 1 : 0);
}
