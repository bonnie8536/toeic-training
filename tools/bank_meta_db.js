/* 課程題的公開索引 data/bank-meta-db.js(window.BANK_META_DB;js/bank.js、js/bank-db.js 讀)。
   課程題的題目不在網站的檔案裡,索引只放題號與分類,欄位跟 data/bank-meta.js 同一個 Part 的一樣(算法跟 tools/bank_meta.py 相同),
   P7 另外加 ptypes(各篇文章的類型)。不放題目、選項、正解、詳解、翻譯、對話稿、文章、P3 標題、P1 照片說明、P2 口音、音檔檔名。
   用法:
     node tools/bank_meta_db.js --src <資料夾或檔> [<資料夾或檔>...]   讀題目檔格式的 JSON(跟 data/raw 同格式),寫 data/bank-meta-db.js
     node tools/bank_meta_db.js --empty                                 寫空的索引
     加 --check:只比對、不寫,跟現在的檔不同就結束碼 1;只寫 --check:檢查現在的檔格式對不對
     加 --out <檔>:寫到別的地方(測試用)
   檢查:題號格式、不跟 data/bank-meta.js 與 data/retired.json 重複、自己不重複、組的小題數(P3、P4 是 3,P6 是 4,P7 是 2 到 5)、
   P6 空格號是 1 起照順序、輸出只有允許的欄位;P1–P5 的來源可以多一欄 level(D1–D4,要跟 difficulty 對得上:D1 基礎、D2 中級、D3 與 D4 進階),有才帶進索引。錯誤訊息只寫題號與欄位名,不印題文。
   題型欄位(課表區塊寫 tagFilter 時用,見 js/pack-core.js):P3、P4、P7 來源每一小題都有合法的 qType(代碼見 TAG_CODES)才帶 qtypes(照小題順序);
   有帶 qtypes 或來源寫了 speakers、graphic 時,P3 帶 speakers(speakers 陣列的長度,沒有就數 dialogue[].s 不重複的人)、P3 P4 帶 graphic(來源 graphic 有沒有值)。
   沒帶 qtypes 的課程題組,在開了題型篩選的區塊選不到:匯入題組時每小題都要寫 qType。 */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const REPO = path.join(__dirname, '..');
const OUT = path.join(REPO, 'data', 'bank-meta-db.js');
const ID_RE = /^(l[1-4]|p[5-7])-[a-z0-9][a-z0-9_-]{0,46}$/;
const FIELDS = {
  '1': ['id', 'part', 'difficulty'], '2': ['id', 'part', 'difficulty', 'category', 'canYou'], '3': ['id', 'part', 'difficulty', 'size'],
  '4': ['id', 'part', 'difficulty', 'type', 'size'], '5': ['id', 'part', 'difficulty', 'category'], '6': ['id', 'part', 'types', 'size'],
  '7': ['id', 'part', 'format', 'size', 'words', 'ptypes'],
};
/* 可以有、可以沒有的欄位:level 是題目的級別(D1–D4,D4 是最難一級;difficulty 仍是三級),來源有才帶;題型欄位見檔頭。
   哪些 Part 能帶 level 看 LEVEL_PARTS(OPTIONAL 只列選填欄位) */
const OPTIONAL = { '1': ['level'], '2': ['level'], '3': ['level', 'qtypes', 'speakers', 'graphic'], '4': ['level', 'qtypes', 'graphic'], '5': ['level'], '7': ['qtypes'] };
const LEVEL_PARTS = ['1', '2', '3', '4', '5'];
const LIS_CODES = ['gist', 'speaker_place', 'detail', 'inference', 'problem', 'request', 'next', 'intent', 'graphic'];
const TAG_CODES = { '3': LIS_CODES, '4': LIS_CODES, '7': ['gist', 'detail', 'indicated', 'not', 'inference', 'synonym', 'intent', 'insertion'] };
const LEVEL_RE = /^D[1-4]$/;
const LEVEL_DIFF = { D1: '基礎', D2: '中級', D3: '進階', D4: '進階' };
/* level 的問題(沒有 level 回空陣列) */
function levelProblems(part, x) {
  if (!('level' in x)) return [];
  if (LEVEL_PARTS.indexOf(part) < 0) return ['level'];
  if (typeof x.level !== 'string' || !LEVEL_RE.test(x.level)) return ['level'];
  return LEVEL_DIFF[x.level] === x.difficulty ? [] : ['level 跟 difficulty 不一致'];
}
const SIZE = { '3': [3, 3], '4': [3, 3], '6': [4, 4], '7': [2, 5] };
const CODE = /^(?=.{1,24}$)[^\s{}<>]+(?: [^\s{}<>]+){0,2}$/;   // 分類、類型、格式:短代碼(最多三個字,例如 text message chain),不是句子

/* 跟 tools/bank_meta.py 同一套:字數用空白切詞;結構化文章把文字攤平,區塊類型 t、表頭開關 header、訊息時間 time 不算 */
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const flat = (v) => (typeof v === 'string' ? v : Array.isArray(v) ? v.map(flat).join(' ')
  : v && typeof v === 'object' ? Object.entries(v).filter(([k]) => ['t', 'header', 'time'].indexOf(k) < 0).map(([, x]) => flat(x)).join(' ') : '');
function rowOf(x) {
  const row = rowBase(x);
  if (LEVEL_PARTS.indexOf(row.part) > -1 && typeof x.level === 'string') row.level = x.level;
  return Object.assign(row, tagsOf(row.part, x));
}
/* 題型欄位(見檔頭) */
function tagsOf(part, x) {
  const codes = TAG_CODES[part];
  if (!codes || !Array.isArray(x.questions)) return {};
  const qs = x.questions.map((q) => q && q.qType);
  const tagged = qs.length > 0 && qs.every((t) => typeof t === 'string' && codes.indexOf(t) > -1);
  const out = tagged ? { qtypes: qs } : {};
  const extra = tagged || 'speakers' in x || 'graphic' in x;
  if (part === '3' && extra) out.speakers = Array.isArray(x.speakers) ? x.speakers.length : new Set((x.dialogue || []).map((d) => d && d.s)).size;
  if (part !== '7' && extra) out.graphic = !!x.graphic;
  return out;
}
function rowBase(x) {
  const part = x.id.charAt(1);
  const base = { id: x.id, part };
  if (part === '1') return Object.assign(base, { difficulty: x.difficulty });
  if (part === '2') return Object.assign(base, { difficulty: x.difficulty, category: x.category, canYou: /^(can|could) you\b/i.test(String(x.question || '').trim()) });
  if (part === '3') return Object.assign(base, { difficulty: x.difficulty, size: x.questions.length });
  if (part === '4') return Object.assign(base, { difficulty: x.difficulty, type: x.type, size: x.questions.length });
  if (part === '5') return Object.assign(base, { difficulty: x.difficulty, category: x.category });
  if (part === '6') return Object.assign(base, { types: x.questions.map((q) => q.type), size: x.questions.length });
  const row = Object.assign(base, { format: x.format, size: x.questions.length, words: x.passages.reduce((a, p) => a + words(p.content || flat(p.blocks || [])), 0) });
  return Object.assign(row, { ptypes: x.passages.map((p) => p.type) });
}

/* 一筆題目的錯誤(只寫欄位名) */
function problems(x) {
  const out = [];
  const id = x && x.id;
  if (typeof id !== 'string' || !ID_RE.test(id)) return ['題號格式'];
  const part = id.charAt(1);
  const need = { '1': ['difficulty'], '2': ['difficulty', 'category', 'question'], '3': ['difficulty'], '4': ['difficulty', 'type'], '5': ['difficulty', 'category'], '7': ['format'] }[part] || [];
  need.forEach((k) => { if (typeof x[k] !== 'string' || !x[k]) out.push(k); });
  if (SIZE[part]) {
    const n = Array.isArray(x.questions) ? x.questions.length : 0;
    if (n < SIZE[part][0] || n > SIZE[part][1]) out.push('questions 的小題數');
    if (part === '6' && Array.isArray(x.questions) && x.questions.some((q, i) => !q || q.num !== i + 1)) out.push('questions[].num');
    if (part === '6' && Array.isArray(x.questions) && x.questions.some((q) => !q || typeof q.type !== 'string')) out.push('questions[].type');
    if (part === '7' && (!Array.isArray(x.passages) || !x.passages.length || x.passages.some((p) => !p || typeof p.type !== 'string'))) out.push('passages');
  } else if (x.questions !== undefined) out.push('questions');
  return out.concat(levelProblems(part, x));
}
/* 輸出的一筆只有允許的欄位,字串欄位只有題號與短代碼 */
function rowProblems(r) {
  const out = [];
  const need = FIELDS[r && r.part];
  if (!need || typeof r.id !== 'string' || !ID_RE.test(r.id) || r.id.charAt(1) !== r.part) return ['id 或 part'];
  const allow = need.concat(OPTIONAL[r.part] || []);
  Object.keys(r).forEach((k) => { if (allow.indexOf(k) < 0) out.push('多了欄位 ' + k); });
  need.forEach((k) => { if (!(k in r)) out.push('少了欄位 ' + k); });
  if (LEVEL_PARTS.indexOf(r.part) > -1) levelProblems(r.part, r).forEach((p) => out.push(p));
  if ('qtypes' in r && (!Array.isArray(r.qtypes) || r.qtypes.length !== r.size || r.qtypes.some((t) => (TAG_CODES[r.part] || []).indexOf(t) < 0))) out.push('qtypes');
  if ('speakers' in r && !(Number.isInteger(r.speakers) && r.speakers >= 1 && r.speakers <= 3)) out.push('speakers');
  if ('graphic' in r && typeof r.graphic !== 'boolean') out.push('graphic');
  ['difficulty', 'category', 'type', 'format'].forEach((k) => { if (k in r && (typeof r[k] !== 'string' || !CODE.test(r[k]))) out.push(k); });
  ['types', 'ptypes'].forEach((k) => { if (k in r && (!Array.isArray(r[k]) || r[k].some((v) => typeof v !== 'string' || !CODE.test(v)))) out.push(k); });
  ['size', 'words'].forEach((k) => { if (k in r && !Number.isInteger(r[k])) out.push(k); });
  if ('canYou' in r && typeof r.canYou !== 'boolean') out.push('canYou');
  if (SIZE[r.part] && (r.size < SIZE[r.part][0] || r.size > SIZE[r.part][1])) out.push('size');
  return out;
}

/* repo 裡已經用掉的題號:題庫索引與淘汰清單 */
function usedIds(repo) {
  const ctx = {};
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(repo, 'data', 'bank-meta.js'), 'utf8'), ctx);
  const retired = JSON.parse(fs.readFileSync(path.join(repo, 'data', 'retired.json'), 'utf8')).retired || [];
  return { bank: new Set(ctx.BANK_META.items.map((r) => r.id)), retired: new Set(retired.map((r) => r.id)) };
}

/* items(讀到的順序)→ { rows(Part 1–7,各 Part 照讀到的順序), errors } */
function build(items, used) {
  const errors = [];
  const seen = new Set();
  const rows = [];
  items.forEach((x, i) => {
    const id = x && typeof x.id === 'string' ? x.id : '第 ' + (i + 1) + ' 筆';
    const bad = problems(x);
    if (bad.length) { errors.push(id + ':' + bad.join('、')); return; }
    if (seen.has(id)) { errors.push(id + ':題號重複'); return; }
    if (used.bank.has(id)) { errors.push(id + ':跟題庫的題號重複'); return; }
    if (used.retired.has(id)) { errors.push(id + ':是淘汰過的題號'); return; }
    seen.add(id);
    const row = rowOf(x);
    const rb = rowProblems(row);
    if (rb.length) { errors.push(id + ':' + rb.join('、')); return; }
    rows.push(row);
  });
  const sorted = ['1', '2', '3', '4', '5', '6', '7'].reduce((a, p) => a.concat(rows.filter((r) => r.part === p)), []);
  return { rows: sorted, errors };
}
/* 格式跟 tools/bank_meta.py 的 write 一樣:一行一筆、不轉義中文、不加空白 */
function render(rows) {
  return 'window.BANK_META_DB = {"v": 1, "items": [\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + (rows.length ? '\n' : '') + ']};\n';
}
/* 讀現在的索引檔:{ rows, errors } */
function readFile(file) {
  const ctx = {};
  ctx.window = ctx;
  vm.createContext(ctx);
  try { vm.runInContext(fs.readFileSync(file, 'utf8'), ctx); } catch (e) { return { rows: [], errors: ['讀不到 ' + path.basename(file)] }; }
  const M = ctx.BANK_META_DB;
  if (!M || M.v !== 1 || !Array.isArray(M.items)) return { rows: [], errors: ['格式不對:要是 window.BANK_META_DB = {"v": 1, "items": [...]}'] };
  const errors = [];
  const seen = new Set();
  M.items.forEach((r) => {
    const bad = rowProblems(r);
    if (r && seen.has(r.id)) bad.push('題號重複');
    if (r) seen.add(r.id);
    if (bad.length) errors.push(String(r && r.id) + ':' + bad.join('、'));
  });
  return { rows: M.items, errors };
}
/* 讀 --src:資料夾就讀裡面的 *.json(照檔名排序),檔案就讀那一個;每個檔是題目陣列 */
function loadSources(list) {
  const files = [];
  list.forEach((p) => {
    const st = fs.statSync(p);
    if (st.isDirectory()) fs.readdirSync(p).filter((f) => /\.json$/i.test(f)).sort().forEach((f) => files.push(path.join(p, f)));
    else files.push(p);
  });
  const items = [];
  files.forEach((f) => {
    let j;
    try { j = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch (e) { throw new Error(path.basename(f) + ' 不是 JSON'); }
    if (!Array.isArray(j)) throw new Error(path.basename(f) + ' 要是題目的陣列');
    items.push(...j);
  });
  return items;
}

module.exports = { rowOf, build, render, readFile, loadSources, usedIds, rowProblems, FIELDS, OPTIONAL, LEVEL_PARTS, TAG_CODES };

if (require.main === module) {
  const argv = process.argv.slice(2);
  const check = argv.indexOf('--check') > -1;
  const oi = argv.indexOf('--out');
  const out = oi > -1 ? path.resolve(argv[oi + 1]) : OUT;
  const si = argv.indexOf('--src');
  const src = si > -1 ? argv.slice(si + 1).filter((a, i, a2) => !a.startsWith('--') && a2.slice(0, i).every((b) => !b.startsWith('--'))) : null;
  const empty = argv.indexOf('--empty') > -1;
  if (!src && !empty) {
    if (!check) { console.log('用法:node tools/bank_meta_db.js --src <資料夾或檔>... | --empty [--check] [--out <檔>]'); process.exit(2); }
    const r = readFile(out);
    r.errors.slice(0, 20).forEach((e) => console.log('索引有問題:' + e));
    console.log(r.errors.length ? '共 ' + r.errors.length + ' 處。' : '索引格式正確(' + r.rows.length + ' 筆)。');
    process.exit(r.errors.length ? 1 : 0);
  }
  let res;
  try { res = empty ? { rows: [], errors: [] } : build(loadSources(src), usedIds(REPO)); } catch (e) { console.log(e.message); process.exit(2); }
  if (res.errors.length) {
    res.errors.slice(0, 30).forEach((e) => console.log('不能放進索引:' + e));
    console.log('共 ' + res.errors.length + ' 筆有問題,沒有寫出。');
    process.exit(1);
  }
  const text = render(res.rows);
  if (check) {
    const now = fs.existsSync(out) ? fs.readFileSync(out, 'utf8').replace(/\r\n/g, '\n') : null;
    if (now === text) { console.log('索引是最新的(' + res.rows.length + ' 筆)。'); process.exit(0); }
    console.log(now === null ? '還沒有索引檔。' : '索引跟產生的不一樣:執行 node tools/bank_meta_db.js 重新產生。');
    process.exit(1);
  }
  fs.writeFileSync(out, text);
  console.log('寫出 ' + path.relative(REPO, out).split(path.sep).join('/') + '(' + res.rows.length + ' 筆)。');
}
