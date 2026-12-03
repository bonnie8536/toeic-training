/* 課程題的公開索引(data/bank-meta-db.js)與產生工具(tools/bank_meta_db.js):node tools/test_bank_meta_db.js
   假題目在 tools/fixtures/bank_db/items.json(題文都寫「測試」),產出的樣子在 tools/fixtures/bank_db/meta-db.js。 */
'use strict';
const fs = require('fs');
const os = require('os');
const vm = require('vm');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const TOOL = path.join(__dirname, 'bank_meta_db.js');
const FIX = path.join(__dirname, 'fixtures', 'bank_db');
const HAVE = fs.existsSync(TOOL);
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const J = JSON.stringify;
const M = HAVE ? require('./bank_meta_db.js') : null;
const run = (...args) => spawnSync(process.execPath, [TOOL, ...args], { cwd: REPO, encoding: 'utf8' });
function tmp(fn) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bank-meta-db-'));
  try { return fn(d); } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
function load(files) {
  const ctx = {};
  ctx.window = ctx;
  vm.createContext(ctx);
  files.forEach((f) => vm.runInContext(read(f), ctx));
  return ctx;
}
const T = {};

T['用現有題庫跑同一套算法,每一筆跟 data/bank-meta.js 一樣(題庫題的題型欄位是題幹規則判的,課程題要來源帶,所以不比),輸出格式也一樣'] = () => {
  const c = load(['data/part5.js', 'data/part6.js', 'data/part7.js', 'data/listening.js', 'data/bank-meta.js']);
  const L = c.TOEIC.listening;
  const all = [].concat(L.p1, L.p2, L.p3, L.p4, c.TOEIC.part5, c.TOEIC.part6, c.TOEIC.part7);
  const rows = all.map(M.rowOf);
  const meta = c.BANK_META.items.map((r) => { const o = Object.assign({}, r); delete o.qtypes; delete o.speakers; delete o.graphic; return o; });
  const same = J(rows) === J(meta);
  const text = M.render(c.BANK_META.items).replace('window.BANK_META_DB = ', 'window.BANK_META = ');
  const fmt = text === read('data/bank-meta.js').replace(/\r\n/g, '\n');
  const bad = rows.filter((r) => M.rowProblems(r).length);
  const pt = rows.filter((r) => r.part === '7').every((r, i) => J(r.ptypes) === J(c.TOEIC.part7[i].passages.map((p) => p.type)));
  return { ok: same && fmt && !bad.length && pt, detail: J({ same, fmt, bad: bad.slice(0, 2).map((r) => r.id), pt }) };
};
T['repo 裡的 data/bank-meta-db.js 格式檢查通過;是空索引時跟 --empty 產生的一樣,有題號時跟 --empty 不一樣'] = () => {
  const a = run('--empty', '--check');
  const b = run('--check');
  const c = load(['data/bank-meta-db.js']);
  const empty = J(c.BANK_META_DB.items) === '[]';
  return { ok: (empty ? a.status === 0 : a.status !== 0) && b.status === 0 && c.BANK_META_DB.v === 1, detail: J([a.status, b.status, c.BANK_META_DB.items.length]) };
};
T['假題目產生的索引欄位正確、照 Part 排、跟 tools/fixtures/bank_db/meta-db.js 一樣;不含題文'] = () => tmp((d) => {
  const out = path.join(d, 'm.js');
  const r = run('--src', path.join(FIX, 'items.json'), '--out', out);
  const text = fs.readFileSync(out, 'utf8');
  const items = JSON.parse(fs.readFileSync(path.join(FIX, 'items.json'), 'utf8'));
  const leak = [];
  const walk = (v, k) => {
    if (typeof v === 'string') { if (['id', 'difficulty', 'category', 'type', 'format', 'passageType', 'label', 't', 'who', 'time', 's', 'accent'].indexOf(k) < 0 && text.indexOf(v) > -1) leak.push(k); return; }
    if (Array.isArray(v)) v.forEach((x) => walk(x, k));
    else if (v && typeof v === 'object') Object.keys(v).forEach((kk) => walk(v[kk], kk));
  };
  items.forEach((x) => walk(x, ''));
  const c = {};
  c.window = c;
  vm.createContext(c);
  vm.runInContext(text, c);
  const rows = c.BANK_META_DB.items;
  const parts = rows.map((r) => r.part).join('');
  const ok = r.status === 0 && text === fs.readFileSync(path.join(FIX, 'meta-db.js'), 'utf8').replace(/\r\n/g, '\n') && !leak.length && parts === '1223455677'
    && rows.find((r) => r.id === 'l2-zz02').canYou === true && J(rows.find((r) => r.id === 'p7-zz02').ptypes) === J(['email', 'text message chain'])
    && !/測試/.test(text) && !/accent|photoAlt|title|media|answer|options/.test(text);
  return { ok, detail: J({ status: r.status, leak, parts }) };
});
T['擋下:跟題庫或淘汰題號重複、自己重複、格式不對、組的小題數不對、P6 空格號不照順序;不寫檔,訊息只有題號與欄位名'] = () => tmp((d) => {
  const items = JSON.parse(fs.readFileSync(path.join(FIX, 'items.json'), 'utf8'));
  const base = items[5];
  const cases = {
    bank: Object.assign({}, base, { id: 'p5-b1-01' }),
    retired: Object.assign({}, items[1], { id: 'l2-02' }),
    self: base,
    fmt: Object.assign({}, base, { id: 'P5-ZZ9' }),
    size: Object.assign({}, items[3], { id: 'l3-zz09', questions: items[3].questions.slice(0, 2) }),
    num: Object.assign({}, items[7], { id: 'p6-zz09', questions: items[7].questions.map((q, i) => Object.assign({}, q, { num: i === 2 ? 9 : q.num })) }),
    p7: Object.assign({}, items[8], { id: 'p7-zz09', questions: items[8].questions.slice(0, 1) }),
  };
  const bad = [];
  Object.keys(cases).forEach((k) => {
    const f = path.join(d, k + '.json');
    const out = path.join(d, k + '.js');
    fs.writeFileSync(f, J(k === 'self' ? [base, base] : [base, cases[k]].filter((x, i) => k !== 'bank' || i)));
    const r = run('--src', f, '--out', out);
    if (r.status !== 1 || fs.existsSync(out) || /測試/.test(r.stdout + r.stderr) || !/不能放進索引/.test(r.stdout)) bad.push(k + ' ' + r.status);
  });
  return { ok: !bad.length, detail: bad.join(' | ') };
});
T['--check 抓得到手改;資料夾也能當 --src(照檔名順序讀)'] = () => tmp((d) => {
  const out = path.join(d, 'm.js');
  fs.copyFileSync(path.join(FIX, 'items.json'), path.join(d, 'a.json'));
  const w = run('--src', d, '--out', out);
  const same = run('--src', d, '--out', out, '--check');
  fs.writeFileSync(out, fs.readFileSync(out, 'utf8').replace('"中級"', '"進階"'));
  const diff = run('--src', d, '--out', out, '--check');
  const fmt = run('--check', '--out', out);
  return { ok: w.status === 0 && same.status === 0 && diff.status === 1 && fmt.status === 0, detail: J([w.status, same.status, diff.status, fmt.status]) };
});
T['格式檢查:手改出題文欄位、長句子、重複題號時 --check 不通過'] = () => tmp((d) => {
  const bad = [
    '{"id":"p5-zz01","part":"5","difficulty":"中級","category":"詞性變化","question":"測試"}',
    '{"id":"p5-zz01","part":"5","difficulty":"中級","category":"this is a long sentence"}',
    '{"id":"p5-zz01","part":"5","difficulty":"中級","category":"詞性變化"},\n{"id":"p5-zz01","part":"5","difficulty":"中級","category":"詞性變化"}',
  ];
  const r = bad.map((row, i) => {
    const out = path.join(d, i + '.js');
    fs.writeFileSync(out, 'window.BANK_META_DB = {"v": 1, "items": [\n' + row + '\n]};\n');
    return run('--check', '--out', out).status;
  });
  return { ok: r.every((s) => s === 1), detail: J(r) };
});

/* ---------- 最難一級(level):來源可以多一欄 level,值是 D1–D4,要跟 difficulty 對得上 ---------- */
const LV = (n) => 'D' + n;
const lvItems = () => [
  { id: 'p5-zz91', difficulty: '進階', category: '分詞', level: LV(4) },
  { id: 'p5-zz92', difficulty: '中級', category: '分詞', level: LV(2) },
  { id: 'l2-zz93', difficulty: '進階', category: 'WH問句', question: 'Where is it?', level: LV(3) },
  { id: 'l1-zz94', difficulty: '基礎', level: LV(1) },
];
T['level:來源有 level 的列,索引多一欄 level;沒有 level 的列跟原本一樣'] = () => {
  const items = lvItems().concat([{ id: 'p5-zz95', difficulty: '進階', category: '分詞' }]);
  const r = M.build(items, M.usedIds(REPO));
  const by = new Map(r.rows.map((x) => [x.id, x]));
  const ok = !r.errors.length && by.get('p5-zz91').level === LV(4) && by.get('l2-zz93').level === LV(3) && by.get('l1-zz94').level === LV(1)
    && !('level' in by.get('p5-zz95')) && J(Object.keys(by.get('p5-zz95'))) === J(['id', 'part', 'difficulty', 'category']);
  const back = tmp((d) => { const f = path.join(d, 'm.js'); fs.writeFileSync(f, M.render(r.rows)); return M.readFile(f).errors; });
  return { ok: ok && !back.length, detail: J({ errors: r.errors, back, rows: r.rows.map((x) => x.level || '-') }) };
};
T['level:沒有 level 的來源產出的索引跟原本逐位元相同(假題目的樣子不變)'] = () => tmp((d) => {
  const out = path.join(d, 'm.js');
  const r = run('--src', path.join(FIX, 'items.json'), '--out', out);
  const same = fs.readFileSync(out, 'utf8') === fs.readFileSync(path.join(FIX, 'meta-db.js'), 'utf8').replace(/\r\n/g, '\n');
  return { ok: r.status === 0 && same, detail: J([r.status, same]) };
});
T['level:值不在 D1–D4、跟 difficulty 對不上、P6 與 P7 帶 level 都不能放進索引;訊息只有題號與欄位名'] = () => {
  const bad = [
    { id: 'p5-zz81', difficulty: '進階', category: '分詞', level: 'D5' },
    { id: 'p5-zz82', difficulty: '中級', category: '分詞', level: LV(4) },
    { id: 'p5-zz83', difficulty: '進階', category: '分詞', level: LV(1) },
    { id: 'p5-zz84', difficulty: '基礎', category: '分詞', level: 4 },
  ];
  const r = M.build(bad, M.usedIds(REPO));
  const rowBad = M.rowProblems({ id: 'p6-zz85', part: '6', types: ['文法'], size: 4, level: LV(3) });
  const rowBad7 = M.rowProblems({ id: 'p7-zz86', part: '7', format: 'single', size: 2, words: 100, ptypes: ['email'], level: LV(3) });
  const onlyIds = r.errors.every((e) => /^p5-zz8\d:/.test(e) && /level/.test(e));
  const ok = r.errors.length === 4 && !r.rows.length && onlyIds && rowBad.some((x) => /level/.test(x)) && rowBad7.some((x) => /level/.test(x));
  return { ok, detail: J({ errors: r.errors, rowBad, rowBad7 }) };
};
T['level:索引檔手改出不一致的 level 時 --check 不通過;OPTIONAL 有匯出(轉檔工具要讀)'] = () => tmp((d) => {
  const out = path.join(d, 'x.js');
  fs.writeFileSync(out, 'window.BANK_META_DB = {"v": 1, "items": [\n{"id":"p5-zz01","part":"5","difficulty":"中級","category":"分詞","level":"' + LV(3) + '"}\n]};\n');
  const bad = run('--check', '--out', out).status;
  fs.writeFileSync(out, 'window.BANK_META_DB = {"v": 1, "items": [\n{"id":"p5-zz01","part":"5","difficulty":"進階","category":"分詞","level":"' + LV(4) + '"}\n]};\n');
  const good = run('--check', '--out', out).status;
  const opt = M.OPTIONAL && ['1', '2', '5'].every((p) => J(M.OPTIONAL[p]) === J(['level'])) && J(M.OPTIONAL['3']) === J(['level', 'qtypes', 'speakers', 'graphic'])
    && J(M.OPTIONAL['4']) === J(['level', 'qtypes', 'graphic']) && !M.OPTIONAL['6'] && J(M.OPTIONAL['7']) === J(['qtypes'])
    && J(M.LEVEL_PARTS) === J(['1', '2', '3', '4', '5']);
  return { ok: bad === 1 && good === 0 && !!opt, detail: J([bad, good, M.OPTIONAL]) };
});

/* 題型欄位:來源每小題都有合法 qType 才帶 qtypes;P3 帶 speakers、P3 P4 帶 graphic */
const q3 = (types) => types.map((t) => Object.assign({ q: '測試', options: ['a', 'b', 'c', 'd'], answer: 0 }, t ? { qType: t } : {}));
const p3 = (id, extra) => Object.assign({ id, difficulty: '中級', title: '測試', dialogue: [{ s: 'M', t: '測試' }, { s: 'W', t: '測試' }, { s: 'M2', t: '測試' }], questions: q3(['detail', 'intent', 'next']) }, extra || {});
T['題型:P3 來源帶 qType、speakers、graphic 時收進索引;每小題都有合法 qType 才帶 qtypes'] = () => {
  const items = [
    p3('l3-zz61'),
    p3('l3-zz62', { speakers: ['M', 'W'], graphic: { kind: 'table' }, questions: q3(['graphic', 'detail', 'detail']) }),
    p3('l3-zz63', { questions: q3(['detail', null, 'next']) }),
    { id: 'l4-zz64', difficulty: '中級', type: '廣告', speaker: 'M', talk: '測試', questions: q3(['gist', 'detail', 'next']) },
    { id: 'p7-zz65', format: 'single', passages: [{ type: 'text message chain', content: '測試 測試' }], questions: q3(['detail', 'intent']) },
  ];
  const r = M.build(items, M.usedIds(REPO));
  const by = new Map(r.rows.map((x) => [x.id, x]));
  const a = by.get('l3-zz61'), b = by.get('l3-zz62'), c = by.get('l3-zz63'), d = by.get('l4-zz64'), e = by.get('p7-zz65');
  const ok = !r.errors.length && J(a.qtypes) === J(['detail', 'intent', 'next']) && a.speakers === 3 && a.graphic === false
    && J(b.qtypes) === J(['graphic', 'detail', 'detail']) && b.speakers === 2 && b.graphic === true
    && !('qtypes' in c) && !('speakers' in c) && !('graphic' in c)
    && J(d.qtypes) === J(['gist', 'detail', 'next']) && d.graphic === false && !('speakers' in d)
    && J(e.qtypes) === J(['detail', 'intent']) && !('speakers' in e) && !('graphic' in e);
  const back = tmp((dd) => { const f = path.join(dd, 'm.js'); fs.writeFileSync(f, M.render(r.rows)); return M.readFile(f).errors; });
  return { ok: ok && !back.length, detail: J({ errors: r.errors, back, rows: r.rows }) };
};
T['題型:索引列的 qtypes 不在代碼表、長度不對、speakers 不是 1–3、graphic 不是布林都算錯;P7 不能有 speakers'] = () => {
  const base3 = { id: 'l3-zz71', part: '3', difficulty: '中級', size: 3 };
  const bad = [
    Object.assign({}, base3, { qtypes: ['detail', 'what', 'next'] }),
    Object.assign({}, base3, { qtypes: ['detail', 'next'] }),
    Object.assign({}, base3, { speakers: 4 }),
    Object.assign({}, base3, { graphic: 'no' }),
    { id: 'p7-zz72', part: '7', format: 'single', size: 2, words: 10, ptypes: ['email'], qtypes: ['detail', 'graphic'] },
    { id: 'p7-zz73', part: '7', format: 'single', size: 2, words: 10, ptypes: ['email'], speakers: 2 },
  ].map((x) => M.rowProblems(x));
  const good = M.rowProblems(Object.assign({}, base3, { qtypes: ['detail', 'intent', 'next'], speakers: 3, graphic: true }));
  return { ok: bad.every((x) => x.length > 0) && !good.length, detail: J({ bad, good }) };
};
T['level:P7 來源帶 level 跟原本一樣不能放進索引(加了 P7 的選填欄位也不收 level)'] = () => {
  const r = M.build([{ id: 'p7-zz66', format: 'single', level: 'D3', passages: [{ type: 'email', content: '測試' }], questions: q3(['detail', 'detail']) }], M.usedIds(REPO));
  return { ok: r.errors.length === 1 && /^p7-zz66:.*level/.test(r.errors[0]) && !r.rows.length, detail: J(r) };
};

(() => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let r;
    try { r = T[name](); } catch (e) { r = { ok: false, detail: '丟錯:' + (e && e.message) }; }
    if (!r.ok && !HAVE) r.detail = '(還沒有 tools/bank_meta_db.js)' + r.detail;
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + String(r.detail).slice(0, 400));
  }
  console.log(pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
