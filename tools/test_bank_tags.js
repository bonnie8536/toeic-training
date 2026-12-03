/* 題目索引的題型欄位(data/bank-meta.js 的 qtypes、speakers、graphic、ptypes;tools/bank_meta.py 產生)與 js/bank.js 照這些欄位選題。
   node + vm:載真的題庫檔、索引與 js/bank.js;不開瀏覽器、不連網。
   用法:node tools/test_bank_tags.js(設 PYTHON=python 執行檔路徑,G9 才會跑 tools/merge_data.py) */
'use strict';
const fs = require('fs');
const os = require('os');
const vm = require('vm');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const J = JSON.stringify;
function findPython() {
  for (const c of [process.env.PYTHON, 'python3', 'python', 'py'].filter(Boolean)) {
    const r = spawnSync(c, ['-c', 'import sys; print(sys.version_info[0])'], { encoding: 'utf8' });
    if (r.status === 0 && String(r.stdout).trim() === '3') return c;
  }
  return null;
}
const PY = findPython();
const DATA = ['data/part5.js', 'data/part6.js', 'data/part7.js', 'data/listening.js'];

function sandbox(opt) {
  opt = opt || {};
  const ctx = { console, Promise, Map, Set, JSON, Object, Array, Math, Number, String, TypeError, Error };
  ctx.window = ctx;
  vm.createContext(ctx);
  DATA.forEach((f) => vm.runInContext(read(f), ctx, { filename: f }));
  vm.runInContext(read('data/bank-meta.js'), ctx, { filename: 'data/bank-meta.js' });
  if (opt.db) ctx.BANK_META_DB = { v: 1, items: opt.db };
  vm.runInContext('const store = { get: (k, fb) => fb };', ctx);
  vm.runInContext(read('js/bank.js'), ctx, { filename: 'js/bank.js' });
  return ctx;
}
const BASE = sandbox();
const B = BASE.BANK;
const T = BASE.TOEIC, L = T.listening;
const ITEMS = BASE.BANK_META.items;
const SETS = { '3': L.p3, '4': L.p4, '7': T.part7 };
const CODES = {
  '3': ['gist', 'speaker_place', 'detail', 'inference', 'problem', 'request', 'next', 'intent', 'graphic'],
  '4': ['gist', 'speaker_place', 'detail', 'inference', 'problem', 'request', 'next', 'intent', 'graphic'],
  '7': ['gist', 'detail', 'indicated', 'not', 'inference', 'synonym', 'intent', 'insertion'],
};
const rowsOf = (p) => ITEMS.filter((r) => r.part === p);
const rejects = (p) => p.then(() => 'resolved', (e) => (e && e.name) || 'error');
const all = (part, where, db) => B.pick({ part, n: 100000, where, records: {}, order: 'listed', db: !!db });

const T_ = {};

T_['G1 索引 P3、P4、P7 每列都有 qtypes,長度等於 size,值只有代碼表或 null'] = () => {
  const bad = [];
  ['3', '4', '7'].forEach((p) => rowsOf(p).forEach((r) => {
    if (!Array.isArray(r.qtypes) || r.qtypes.length !== r.size || r.qtypes.some((t) => t !== null && CODES[p].indexOf(t) < 0)) bad.push(r.id);
  }));
  const others = ITEMS.filter((r) => ['3', '4', '7'].indexOf(r.part) < 0 && 'qtypes' in r).map((r) => r.id);
  return { ok: !bad.length && !others.length, detail: J({ bad: bad.slice(0, 5), others: others.slice(0, 5) }) };
};

T_['G2 判題型的分布跟預期的各題型題數相同'] = () => {
  const count = (p) => rowsOf(p).reduce((a, r) => { r.qtypes.forEach((t) => { const k = t === null ? 'null' : t; a[k] = (a[k] || 0) + 1; }); return a; }, {});
  const sort = (o) => Object.keys(o).sort().reduce((a, k) => Object.assign(a, { [k]: o[k] }), {});
  const want = {
    '3': { gist: 13, speaker_place: 2, detail: 23, next: 9, request: 7, inference: 2, problem: 3, null: 1 },
    '4': { gist: 8, speaker_place: 3, detail: 34, next: 2, request: 8, inference: 1, problem: 1, null: 3 },
    '7': { gist: 38, detail: 72, inference: 32, indicated: 23, not: 33, synonym: 30, intent: 7 },
  };
  const got = { '3': sort(count('3')), '4': sort(count('4')), '7': sort(count('7')) };
  const ok = ['3', '4', '7'].every((p) => J(got[p]) === J(sort(want[p])));
  return { ok, detail: J(got) };
};

T_['G3 判不出的剛好是 l3-35:2、l4-15:2、l4-42:2、l4-45:1'] = () => {
  const nul = [];
  ['3', '4', '7'].forEach((p) => rowsOf(p).forEach((r) => r.qtypes.forEach((t, i) => { if (t === null) nul.push(r.id + ':' + i); })));
  return { ok: J(nul) === J(['l3-35:2', 'l4-15:2', 'l4-42:2', 'l4-45:1']), detail: nul.join(',') };
};

T_['G4 P3 speakers 全是 2、P3 P4 graphic 全是 false、P7 ptypes 跟 passages[].type 一樣'] = () => {
  const p3 = rowsOf('3'), p4 = rowsOf('4'), p7 = rowsOf('7');
  const sp = p3.every((r, i) => r.speakers === 2 && r.speakers === new Set(L.p3[i].dialogue.map((d) => d.s)).size);
  const gr = p3.concat(p4).every((r) => r.graphic === false);
  const pt = p7.every((r, i) => J(r.ptypes) === J(T.part7[i].passages.map((p) => p.type)));
  const stray = ITEMS.filter((r) => ('speakers' in r && r.part !== '3') || ('graphic' in r && ['3', '4'].indexOf(r.part) < 0) || ('ptypes' in r && r.part !== '7')).map((r) => r.id);
  return { ok: sp && gr && pt && !stray.length, detail: J({ sp, gr, pt, stray: stray.slice(0, 3) }) };
};

T_['G5 P7 有 intent 小題的剛好是 7 組簡訊串'] = () => {
  const chat = /^(text message chain|text message|text_message)$/;
  const intent = rowsOf('7').filter((r) => r.qtypes.indexOf('intent') > -1).map((r) => r.id).sort();
  const chains = rowsOf('7').filter((r) => r.ptypes.some((t) => chat.test(t))).map((r) => r.id).sort();
  const want = ['p7-b1-4', 'p7-b11-4', 'p7-b14-1', 'p7-b2-5', 'p7-b6-2', 'p7-b8-3', 'p7-b9-2'];
  return { ok: J(intent) === J(want) && J(chains) === J(want), detail: J({ intent, chains }) };
};

T_['G6 BANK.pick where.qtypes 是「任一小題符合」;null 不符合;沒有 qtypes 的列(假課程題)不符合'] = async () => {
  const db = [
    { id: 'l3-zz01', part: '3', difficulty: '中級', size: 3 },
    { id: 'l3-zz02', part: '3', difficulty: '中級', size: 3, qtypes: ['detail', 'detail', 'next'], speakers: 2, graphic: false },
  ];
  const c = sandbox({ db });
  const pick = (where) => c.BANK.pick({ part: '3', n: 100000, where, records: {}, order: 'listed', db: true });
  const want = rowsOf('3').filter((r) => r.qtypes.some((t) => t === 'problem' || t === 'request')).map((r) => r.id);
  const got = await pick({ qtypes: ['problem', 'request'] });
  const nxt = await pick({ qtypes: ['next'] });
  const nul = await pick({ qtypes: [null] });
  const ok = J(got) === J(want) && want.length > 0 && nxt.indexOf('l3-zz02') > -1 && nxt.indexOf('l3-zz01') < 0 && nul.length === 0;
  return { ok, detail: J({ got: got.length, want: want.length, nxt: nxt.slice(-2), nul }) };
};

T_['G7 BANK.pick where.speakers [3] 公開 P3 是 0 組;where.graphic true 是 0 組;where.ptypes 簡訊串 7 組'] = async () => {
  const s3 = await all('3', { speakers: [3] }), s2 = await all('3', { speakers: [2] });
  const g3 = await all('3', { graphic: true }), g4 = await all('4', { graphic: true }), g4f = await all('4', { graphic: false });
  const chat = await all('7', { ptypes: ['text message chain', 'text message', 'text_message'] });
  const ok = s3.length === 0 && s2.length === L.p3.length && g3.length === 0 && g4.length === 0 && g4f.length === L.p4.length && chat.length === 7;
  return { ok, detail: J({ s3: s3.length, s2: s2.length, g3: g3.length, g4: g4.length, g4f: g4f.length, chat: chat.length }) };
};

T_['G8 where 給不認得的值型(qtypes 不是陣列、graphic 不是布林)丟 TypeError'] = async () => {
  const a = await rejects(B.pick({ part: '3', n: 1, where: { qtypes: 'gist' } }));
  const b = await rejects(B.pick({ part: '3', n: 1, where: { graphic: 'yes' } }));
  const c = await rejects(B.pick({ part: '3', n: 1, where: { speakers: 2 } }));
  const d = await rejects(B.pick({ part: '7', n: 1, where: { ptypes: 'email' } }));
  return { ok: [a, b, c, d].every((x) => x === 'TypeError'), detail: J([a, b, c, d]) };
};

T_['G9 merge_data.py 產生的 bank-meta.js 跟 repo 一樣,其他 14 個輸出檔跟 repo 一樣'] = () => {
  if (!PY) return { skip: true, detail: '找不到 Python 3,設 PYTHON=python 執行檔路徑可以跑' };
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'bank-tags-'));
  try {
    const r = spawnSync(PY, [path.join(REPO, 'tools', 'merge_data.py')], { cwd: REPO, encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8', MERGE_OUT_DIR: out }) });
    if (r.status !== 0) return { ok: false, detail: 'merge_data.py exit ' + r.status + ' ' + String(r.stderr || r.stdout).slice(-300) };
    const files = fs.readdirSync(out).sort();
    const lf = (s) => s.replace(/\r\n/g, '\n');
    const diff = files.filter((f) => lf(fs.readFileSync(path.join(out, f), 'utf8')) !== lf(read('data/' + f)));
    return { ok: files.length === 15 && files.indexOf('bank-meta.js') > -1 && !diff.length, detail: J({ files: files.length, diff }) };
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
};

T_['G12 bank_meta.py 的 speakers 照對話裡不重複的說話人數算(假的三人題組是 3、兩人是 2、沒有對話是 0)'] = () => {
  if (!PY) return { skip: true, detail: '找不到 Python 3,設 PYTHON=python 執行檔路徑可以跑' };
  const set = (id, who) => ({ id, difficulty: '進階', questions: [{ q: 'What will the man do next?' }], dialogue: who.map((s) => ({ s, t: 'x' })) });
  const src = [set('l3-zz31', ['M', 'W1', 'W2', 'M']), set('l3-zz32', ['M', 'W', 'M']), Object.assign(set('l3-zz33', []), { dialogue: undefined })];
  const code = 'import sys, json; sys.path.insert(0, sys.argv[1]); import bank_meta; ' +
    'print(json.dumps([r["speakers"] for r in bank_meta.rows([], [], json.loads(sys.argv[2]), [], [], [], [])]))';
  const r = spawnSync(PY, ['-c', code, path.join(REPO, 'tools'), J(src)], { encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }) });
  if (r.status !== 0) return { ok: false, detail: 'exit ' + r.status + ' ' + String(r.stderr).slice(-300) };
  const got = JSON.parse(r.stdout);
  return { ok: J(got) === J([3, 2, 0]), detail: J(got) };
};

T_['G11 索引的題型欄位凍結(meta 回的列改不動 qtypes)'] = async () => {
  const r = (await B.meta('3'))[0];
  let changed = false;
  try { r.qtypes[0] = 'x'; changed = r.qtypes[0] === 'x'; } catch (e) { changed = false; }
  return { ok: Array.isArray(r.qtypes) && Object.isFrozen(r.qtypes) && !changed, detail: J(r.qtypes) };
};

(async () => {
  let pass = 0, skip = 0;
  const names = Object.keys(T_);
  for (const name of names) {
    let r;
    try { r = await T_[name](); } catch (e) { r = { ok: false, detail: '丟錯:' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e) }; }
    if (r.skip) skip++; else if (r.ok) pass++;
    console.log((r.skip ? 'SKIP ' : r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + String(r.detail).slice(0, 600));
  }
  console.log(pass + ' / ' + (names.length - skip) + ' 通過' + (skip ? '(略過 ' + skip + ' 項)' : ''));
  process.exit(pass + skip === names.length ? 0 : 1);
})();
