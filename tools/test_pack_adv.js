/* 進階學習包(data/packs/pack_advanced.json)、進階每週新字表(words_advanced.json)與檢查工具的進階部分:
   tools/check_packs.js(開放的堂有選不到的模組、字表沒涵蓋那一週算錯誤;三包互拼)、tools/check_pack_lists.js(級別清單、片語)、
   tools/gen_words.js --level、tools/lesson_kit.js 的三包。用法:node tools/test_pack_adv.js */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const copy = (x) => JSON.parse(JSON.stringify(x));
const CP = require('./check_packs.js');
const L = require('./check_pack_lists.js');
const SCHEMA = JSON.parse(read('data/packs/pack_schema.json'));
const HAVE = fs.existsSync(path.join(REPO, 'data/packs/pack_advanced.json'));
const ADV = HAVE ? JSON.parse(read('data/packs/pack_advanced.json')) : null;
const WORDS = fs.existsSync(path.join(REPO, 'data/packs/words_advanced.json')) ? JSON.parse(read('data/packs/words_advanced.json')) : null;
const PACKS = { entry: JSON.parse(read('data/packs/pack_entry.json')), threshold: JSON.parse(read('data/packs/pack_threshold.json')) };
const DATA = CP.loadData();
/* 進階課程的開關(js/packs-config.js):關著時進階包是 draft、開放到第 0 堂;開著時是 live、至少開放到第 1 堂 */
const ADV_ON = (() => { const c = { window: {} }; c.window = c; require('vm').runInNewContext(read('js/packs-config.js'), c); return c.PACKS_ADVANCED === true; })();
const live = (p, n) => Object.assign(copy(p), { status: 'live', liveThrough: n });
const blocksOf = (l, slot) => l.segments.filter((s) => s.slot === slot)[0].blocks;
async function check(pack, opt) {
  const count = await CP.bankCounts([pack], DATA.bank);
  return CP.checkPack(pack, DATA, Object.assign({ schema: SCHEMA, words: true, count }, opt || {}));
}
const T = {};

T['A1 進階包:schema 通過、24 堂、開放狀態跟開關一致(關著 draft 開放到第 0 堂、開著 live 至少開放到第 1 堂)、版號 1.0.0;check_packs 錯誤 0'] = async () => {
  assert.ok(HAVE, '還沒有 data/packs/pack_advanced.json');
  assert.deepEqual(CP.checkPack(ADV, DATA, { schema: SCHEMA, words: true, count: await CP.bankCounts([ADV], DATA.bank) }).errors, []);
  assert.deepEqual([ADV.level, ADV.packId, ADV.packVersion, ADV.lessons.length], ['advanced', 'pack-advanced-v1', '1.0.0', 24]);
  assert.ok(ADV_ON ? ADV.status === 'live' && ADV.liveThrough >= 1 : ADV.status === 'draft' && ADV.liveThrough === 0, '開關 ' + ADV_ON + ' 跟進階包 ' + ADV.status + '／' + ADV.liveThrough + ' 不一致');
  const text = read('data/packs/pack_advanced.json');
  assert.ok(!/[A-Za-z]:[\\/]|\/Users\//.test(text), '有本機路徑');
  const P = require('./private_patterns.js').loadPrivatePatterns();
  if (P.skipped) console.log('  （字樣清單略過：' + P.skipped + '）');
  assert.deepEqual(require('./private_patterns.js').privateHits(text, P.patterns), [], '有字樣清單上的字');
};

T['A2 第 6 堂閱讀段:沒有文章與移轉考題,技巧卡＋連接詞引導 4＋連接詞限時 6＋關係詞限時 7,800 秒'] = () => {
  const b = blocksOf(ADV.lessons[5], 'reading');
  assert.deepEqual(b.map((x) => [x.module, x.count, x.timing]), [['tip_cards', 1, 'untimed'], ['p5', 4, 'guided'], ['p5', 6, 'timed'], ['p5', 7, 'timed']]);
  assert.equal(b.reduce((a, x) => a + x.count * x.secondsPerUnit, 0), 800);
  assert.deepEqual(b.slice(1).map((x) => x.select.legacyWhere.category[0]), ['連接詞vs介系詞', '連接詞vs介系詞', '關係詞']);
  assert.ok(ADV.lessons.slice(0, 8).every((l) => l.segments.every((s) => (s.blocks || []).every((x) => ['articles', 'vocab_transfer', 'word_cards'].indexOf(x.module) < 0))));
};

T['A3 check_packs:開放的堂有課程選不到的模組(文章、移轉考題)算錯誤,之後的堂只提醒;MODULES 跟課程引擎同一份'] = async () => {
  const p = live(ADV, 8);
  const l6 = p.lessons[5];
  blocksOf(l6, 'reading')[0] = Object.assign(copy(blocksOf(l6, 'reading')[0]), { module: 'articles', ids: undefined, select: { where: {}, levelMix: 'none' }, unit: 'article', blockId: 'advanced-L06-reading-1' });
  delete blocksOf(l6, 'reading')[0].ids;
  const r = await check(p);
  assert.ok(r.errors.some((e) => /第 6 堂.*advanced-L06-reading-1.*選不到/.test(e)), r.errors.join(' / '));
  const later = await check(live(p, 4));
  assert.ok(!later.errors.some((e) => /選不到/.test(e)) && later.warnings.some((e) => /第 6 堂.*選不到/.test(e)));
};

T['A4 check_packs:開放的堂有單字區塊、字表沒涵蓋那一週算錯誤;字表涵蓋時不報'] = async () => {
  const p = live(ADV, 8);
  const r = await check(p, { wordWeeks: new Set([1, 2]) });
  assert.ok(r.errors.some((e) => /第 5 堂.*每週新字表沒有第 3 週/.test(e)), r.errors.join(' / '));
  const ok = await check(p, { wordWeeks: new Set([1, 2, 3, 4]) });
  assert.ok(!ok.errors.some((e) => /每週新字表沒有/.test(e)), ok.errors.join(' / '));
  const base = await check(live(PACKS.threshold, 8), { wordWeeks: new Set(Object.keys(JSON.parse(read('data/packs/words_threshold.json')).weeks).map(Number)) });
  assert.deepEqual(base.errors, []);
};

T['A5 三包互拼(含入門配進階)每堂都是 60 分'] = () => {
  const out = { errors: [] };
  CP.checkMix([PACKS.entry, PACKS.threshold, ADV], out);
  assert.deepEqual(out.errors, []);
};

T['A6 進階字表:第 1–4 週各 30 字(文章字 24＋片語 6)、第 5 週 15 字、第 6–12 週各 14 字(文章字 9/8/8/8/8/8/8/8＋片語 6)、通過檢查、跟產生器的結果相同;入門、門檻重產不變'] = () => {
  assert.ok(WORDS, '還沒有 data/packs/words_advanced.json');
  const src = L.loadSources();
  assert.deepEqual(L.checkWords(WORDS, ADV, src).errors, []);
  const weeks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  assert.deepEqual(Object.keys(WORDS.weeks).map((w) => [Number(w), WORDS.weeks[w].to - WORDS.weeks[w].from + 1]), weeks.map((w) => [w, w <= 4 ? 30 : w === 5 ? 15 : 14]));
  const kinds = (w, k) => WORDS.words.slice(WORDS.weeks[w].from - 1, WORDS.weeks[w].to).filter((x) => x.kind === k).length;
  assert.deepEqual(weeks.map((w) => kinds(w, 'phrase')), weeks.map(() => 6));
  assert.deepEqual(weeks.map((w) => kinds(w, 'vocab')), [24, 24, 24, 24, 9, 8, 8, 8, 8, 8, 8, 8]);
  assert.equal(WORDS.planned, 30);
  const G = require('./gen_words.js'), s = G.loadSource();
  assert.deepEqual(copy(G.build('advanced', s)), WORDS);
  ['entry', 'threshold'].forEach((lv) => assert.equal(G.render(G.build(lv, s)), read('data/packs/words_' + lv + '.json').replace(/\r\n/g, '\n'), lv));
  const all = new Set(['entry', 'threshold'].flatMap((lv) => JSON.parse(read('data/packs/words_' + lv + '.json')).words.filter((w) => w.base).map((w) => w.base.toLowerCase())));
  assert.ok(WORDS.words.every((w) => !w.base || !all.has(w.base.toLowerCase())), '跟入門、門檻字表不重複');
};

T['A6b 進階字表的片語照產生器指定的清單(職場常用),不收入門程度的片語;不收單篇文章特有、偏簡單的字'] = () => {
  const G = require('./gen_words.js'), plan = G.PLAN.advanced;
  assert.ok(Array.isArray(plan.phrases) && plan.phrases.length === 72, '產生器要指定 72 個片語');
  assert.equal(new Set(plan.phrases).size, 72, '片語不重複');
  assert.deepEqual(WORDS.words.filter((w) => w.kind === 'phrase').map((w) => w.id), plan.phrases);
  const basic = ['ph-101', 'ph-103', 'ph-109', 'ph-116', 'ph-117', 'ph-118', 'ph-121', 'ph-123'];
  assert.deepEqual(WORDS.words.filter((w) => basic.indexOf(w.id) > -1).map((w) => w.id), []);
  const skip = ['artificial intelligence', 'customer service', 'microplastic', 'microscope'];
  assert.deepEqual(WORDS.words.filter((w) => w.base && skip.indexOf(w.base.toLowerCase()) > -1).map((w) => w.base), []);
  assert.deepEqual(WORDS.words.filter((w) => ['art-18b', 'art-19a', 'art-19b'].indexOf(w.article) > -1).map((w) => w.base), [], '科普、生活主題的文章不收');
};

/* 上線前(第 1–4 週 120 字)的字序與週表的雜湊:JSON.stringify 後的 sha256 前 24 碼(寫滿 64 碼會被當成金鑰擋下)。不靠 git 歷史,淺層 clone 或匯出副本也會檢查 */
const WORDS_120_SHA = 'e366247ed65bbc29db04ce25';
const WEEKS_1_4_SHA = '0cd0b5cf61fc592f546ea118';
T['A6c 進階字表字序 1–120 跟上線前的版本逐項相同(學生進度鍵存字序)'] = () => {
  const sha = (x) => require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 24);
  assert.ok(WORDS.words.length >= 120);
  assert.equal(sha(WORDS.words.slice(0, 120)), WORDS_120_SHA, '字序 1–120');
  assert.equal(sha([1, 2, 3, 4].map((w) => WORDS.weeks[w])), WEEKS_1_4_SHA, '第 1–4 週');
};

T['A6d 每一堂「這一週」單字區塊的題數不超過那一週字表的字數'] = () => {
  const over = [];
  ADV.lessons.forEach((l, i) => {
    const need = l.segments.reduce((a, s) => a + (s.blocks || []).filter((b) => b.module === 'article_vocab' && b.select && (b.select.where.weekWords || []).indexOf('this_week') > -1)
      .reduce((x, b) => x + b.count, 0), 0);
    if (!need) return;
    const wk = WORDS.weeks[l.week];
    const have = wk ? wk.to - wk.from + 1 : 0;
    if (need > have) over.push('第 ' + (i + 1) + ' 堂(第 ' + l.week + ' 週)要 ' + need + ' 字、只有 ' + have);
  });
  assert.deepEqual(over, []);
};

T['A7 gen_words --level advanced --out:只寫那一級的字表,內容跟 repo 的相同'] = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-words-'));
  try {
    const r = spawnSync(process.execPath, [path.join(__dirname, 'gen_words.js'), '--level', 'advanced', '--out', d], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(fs.readdirSync(d), ['words_advanced.json']);
    assert.equal(fs.readFileSync(path.join(d, 'words_advanced.json'), 'utf8'), read('data/packs/words_advanced.json').replace(/\r\n/g, '\n'));
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
};

T['A8 check_pack_lists:級別清單從 data/packs 讀(入門、門檻在前);片語認得,找不到的片語、重複的片語報錯'] = () => {
  assert.deepEqual(L.levels(), ['entry', 'threshold', 'advanced']);
  const src = L.loadSources();
  const w = copy(WORDS);
  w.words[24] = { n: 25, kind: 'phrase', id: 'ph-999' };
  w.words[25] = Object.assign({}, w.words[26], { n: 26 });
  const r = L.checkWords(w, ADV, src);
  assert.ok(r.errors.some((e) => /字序 25 在站上的單字資料裡找不到/.test(e)) && r.errors.some((e) => /字序 2[67] 重複/.test(e)), r.errors.join(' / '));
  const pool = JSON.parse(read('data/packs/checkpoint_pool.json'));
  assert.deepEqual(L.checkPool(pool, src, ADV).errors, []);
};

T['A9 lesson_kit:PACKS 有進階(開放狀態跟開關一致)、PACKS_LIVE 的進階開到第 8 堂;AA、AT、TA、AE、EA 組合拼得出第 1–8 堂'] = () => {
  const K = require('./lesson_kit.js');
  assert.equal(K.PACKS.advanced.status, ADV_ON ? 'live' : 'draft');
  assert.deepEqual([K.PACKS_LIVE.advanced.status, K.PACKS_LIVE.advanced.liveThrough], ['live', 8]);
  const e = K.env();
  [K.AA, K.AT, K.TA, K.AE, K.EA].forEach((lv) => { for (let no = 1; no <= 8; no++) e.P.compose(K.PACKS_LIVE, lv, no); });
  assert.ok(K.WORDS.advanced && K.WORDS.advanced.level === 'advanced');
};

(async () => {
  let pass = 0;
  const names = Object.keys(T);
  for (const name of names) {
    let detail = '', ok = true;
    try { detail = (await T[name]()) || ''; } catch (e) {
      ok = false;
      detail = (e && e.actual !== undefined ? '實際 ' + JSON.stringify(e.actual) + ' 預期 ' + JSON.stringify(e.expected) + ' ' : '') + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : String(e));
    }
    if (ok) pass++;
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  →  ' + String(detail).slice(0, 500) : ''));
  }
  console.log(pass + ' / ' + names.length + ' 通過');
  process.exit(pass === names.length ? 0 : 1);
})();
