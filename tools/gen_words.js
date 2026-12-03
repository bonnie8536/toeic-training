/* 產生每週新字表 data/packs/words_entry.json、words_threshold.json、words_advanced.json。
   用法:node tools/gen_words.js [--level <級>] [--out <資料夾>](寫檔;字序一次產生,之後跟著學習包版本走,不要隨意重產)
     沒給 --level 照舊產入門、門檻兩份;--level advanced 只產進階那一份。--out 寫到別的資料夾(測試用,預設 data/packs)
   字從站上現有資料取,不新寫:
   - 文章單字:data/articles.js 各篇的 vocab,依文章等級取(入門:初級;門檻:初級接中級),同級依篇號,篇內依原順序;
     同一個字(原形加詞性)只取第一次出現;
   - 不規則動詞(只有入門):data/verbs.js 依原順序;文章單字裡跟不規則動詞同形的字不重複收。
   每週字數照課程規劃(入門第 1–11 週每週約 20 字、門檻第 1–6、8–11 週每週約 25 字);
   現有字源去掉重複後不夠時,每週等量減少,不補新字。
   進階(advanced)另一套:文章單字依序取中級再中高級,入門、門檻字表收過的字(比原形,不分詞性)不收;
   文章單字另外略過 skipArticles 列的文章(科普、生活主題,不是職場情境)與 skip 列的字(對這一級偏簡單);中高級不夠時接高級;
   片語照 phrases 列的 id 依序取(從 data/phrases.js 挑職場常用的,不收入門程度的;入門、門檻收過的、進階文章單字已有的算錯誤);
   fullWeeks 列的週每週文章單字 24、片語 6(片語排在後面);之後的週文章單字不夠每週 24,
   跟入門、門檻一樣把剩下的等量分給各週(多的放前面),不補新字,片語照舊每週 6;
   只產 weeks 列的週;字源不夠就停,不寫檔。
   字的 id 是字序(從 1 起的整數,字串寫法),一堂的進度鍵用它。 */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const REPO = path.join(__dirname, '..');
const PLAN = {
  entry: { weeks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], perWeek: 20, levels: ['初級'], verbs: true, verbsByWeek: { 1: 10, 3: 13 } },
  threshold: { weeks: [1, 2, 3, 4, 5, 6, 8, 9, 10, 11], perWeek: 25, levels: ['初級', '中級'], verbs: false, verbsByWeek: {} },
  advanced: { weeks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], fullWeeks: [1, 2, 3, 4], perWeek: 30, vocabPerWeek: 24, phrasePerWeek: 6,
    levels: ['中級', '中高級', '高級'], after: ['entry', 'threshold'],
    skipArticles: ['art-18b', 'art-19a', 'art-19b'], skip: ['artificial intelligence', 'customer service'],
    phrases: ['ph-224', 'ph-228', 'ph-213', 'ph-222', 'ph-208', 'ph-128', 'ph-110', 'ph-111', 'ph-108', 'ph-218', 'ph-225', 'ph-210',
      'ph-203', 'ph-408', 'ph-415', 'ph-419', 'ph-405', 'ph-411', 'ph-307', 'ph-315', 'ph-317', 'ph-319', 'ph-423', 'ph-429',
      // 第 5 週起:其餘片語依 id 排序取,不收入門程度的、跟入門門檻進階文章單字同形的
      'ph-102', 'ph-104', 'ph-105', 'ph-106', 'ph-107', 'ph-112', 'ph-113', 'ph-114', 'ph-115', 'ph-119', 'ph-120', 'ph-122',
      'ph-124', 'ph-125', 'ph-126', 'ph-127', 'ph-129', 'ph-130', 'ph-201', 'ph-202', 'ph-204', 'ph-205', 'ph-206', 'ph-207',
      'ph-209', 'ph-211', 'ph-212', 'ph-214', 'ph-215', 'ph-216', 'ph-217', 'ph-219', 'ph-220', 'ph-221', 'ph-223', 'ph-226',
      'ph-227', 'ph-229', 'ph-230', 'ph-301', 'ph-302', 'ph-303', 'ph-304', 'ph-305', 'ph-306', 'ph-308', 'ph-309', 'ph-310'] },
};
const DEFAULT_LEVELS = ['entry', 'threshold'];

function loadSource() {
  const ctx = { console };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['data/articles.js', 'data/verbs.js', 'data/phrases.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(REPO, f), 'utf8'), ctx, { filename: f }));
  return { articles: ctx.TOEIC.articles, verbs: ctx.TOEIC.verbs, phrases: ctx.TOEIC.phrases };
}

const artNo = (id) => { const m = /^art-(\d+)([a-z])$/.exec(id); return m[1] * 100 + m[2].charCodeAt(0); };

function vocabList(articles, levels, verbBases) {
  const seen = new Set(), out = [];
  levels.forEach((lv) => {
    articles.filter((a) => a.level.indexOf(lv) === 0).sort((x, y) => artNo(x.id) - artNo(y.id)).forEach((a) => {
      a.vocab.forEach((v) => {
        const key = v.base.toLowerCase() + '|' + v.pos;
        if (seen.has(key) || verbBases.has(v.base.toLowerCase())) return;
        seen.add(key);
        out.push({ kind: 'vocab', article: a.id, base: v.base, pos: v.pos });
      });
    });
  });
  return out;
}

/* 每週字數:總數平均分給各週,多的字放前面的週(但不超過規劃的每週字數) */
function weekSizes(total, weeks, perWeek) {
  const base = Math.floor(total / weeks.length), extra = total % weeks.length;
  const sizes = weeks.map((w, i) => Math.min(perWeek, base + (i < extra ? 1 : 0)));
  return sizes;
}

/* 入門每週的動詞數:指定週先放,其餘週平分剩下的 */
function verbQuota(sizes, weeks, fixed, verbTotal) {
  const q = weeks.map((w) => (fixed[w] || 0));
  let left = verbTotal - q.reduce((a, b) => a + b, 0);
  const free = weeks.map((w, i) => i).filter((i) => !fixed[weeks[i]]);
  let k = 0;
  while (left > 0) { const i = free[k++ % free.length]; if (q[i] < sizes[i]) { q[i]++; left--; } else if (free.every((j) => q[j] >= sizes[j])) throw new Error('動詞放不下'); }
  return q;
}

const packVersionOf = (level) => JSON.parse(fs.readFileSync(path.join(REPO, 'data/packs/pack_' + level + '.json'), 'utf8')).packVersion;

/* 進階:前面幾級字表收過的字(原形小寫;動詞比 verbs.js 的原形) */
function usedBefore(levels, src) {
  const used = new Set();
  levels.forEach((lv) => {
    JSON.parse(fs.readFileSync(path.join(REPO, 'data/packs/words_' + lv + '.json'), 'utf8')).words.forEach((w) => {
      if (w.kind === 'verb') used.add(src.verbs.filter((v) => v.id === w.id)[0].base.toLowerCase());
      else used.add(String(w.base).toLowerCase());
    });
  });
  return used;
}
function buildAdvanced(level, src) {
  const plan = PLAN[level];
  const used = usedBefore(plan.after, src);
  const skip = new Set(plan.skip.map((x) => x.toLowerCase()));
  const vocab = vocabList(src.articles, plan.levels, new Set()).filter((v) => !used.has(v.base.toLowerCase()) && !skip.has(v.base.toLowerCase()) && plan.skipArticles.indexOf(v.article) < 0);
  const asVocab = new Set(vocab.map((v) => v.base.toLowerCase()));
  const byId = new Map(src.phrases.map((p) => [p.id, p]));
  const phrases = plan.phrases.map((id) => {
    const p = byId.get(id);
    if (!p) throw new Error('片語 ' + id + ' 不在 data/phrases.js');
    if (used.has(p.phrase.toLowerCase()) || asVocab.has(p.phrase.toLowerCase())) throw new Error('片語 ' + id + ' 已經收過');
    return { kind: 'phrase', id };
  });
  /* fullWeeks 列的週每週文章單字照規劃取足(字序已經在用,不能變);之後的週把剩下的文章單字等量分,片語照舊每週 phrasePerWeek */
  const full = plan.weeks.filter((w) => plan.fullWeeks.indexOf(w) > -1), rest = plan.weeks.filter((w) => plan.fullWeeks.indexOf(w) < 0);
  const restSizes = rest.length ? weekSizes(vocab.length - full.length * plan.vocabPerWeek, rest, plan.vocabPerWeek) : [];
  const sizes = full.map(() => plan.vocabPerWeek).concat(restSizes);
  const words = [], weeks = {};
  let vi = 0;
  plan.weeks.forEach((w, i) => {
    const from = words.length + 1;
    const v = vocab.slice(vi, vi + sizes[i]), p = phrases.slice(i * plan.phrasePerWeek, (i + 1) * plan.phrasePerWeek);
    if (sizes[i] < 1 || v.length < sizes[i] || p.length < plan.phrasePerWeek) throw new Error('第 ' + w + ' 週字源不夠');
    vi += sizes[i];
    v.concat(p).forEach((x) => words.push(Object.assign({ n: words.length + 1 }, x)));
    weeks[w] = { from, to: words.length };
  });
  return { schemaVersion: '1.0', level, packVersion: packVersionOf(level), planned: plan.perWeek, weeks, words };
}

function build(level, src) {
  const plan = PLAN[level];
  if (plan.after) return buildAdvanced(level, src);
  const verbs = plan.verbs ? src.verbs.map((v) => ({ kind: 'verb', id: v.id })) : [];
  const vb = new Set(plan.verbs ? src.verbs.map((v) => v.base.toLowerCase()) : []);
  const vocab = vocabList(src.articles, plan.levels, vb);
  const sizes = weekSizes(vocab.length + verbs.length, plan.weeks, plan.perWeek);
  const q = verbQuota(sizes, plan.weeks, plan.verbsByWeek, verbs.length);
  const words = [], weeks = {};
  let vi = 0, wi = 0;
  plan.weeks.forEach((w, i) => {
    const from = words.length + 1;
    const nv = sizes[i] - q[i];
    vocab.slice(vi, vi + nv).forEach((x) => words.push(Object.assign({ n: words.length + 1 }, x)));
    verbs.slice(wi, wi + q[i]).forEach((x) => words.push(Object.assign({ n: words.length + 1 }, x)));
    vi += nv; wi += q[i];
    weeks[w] = { from, to: words.length };
  });
  return { schemaVersion: '1.0', level, packVersion: packVersionOf(level), planned: plan.perWeek, weeks, words };
}

function render(o) {
  const head = JSON.stringify(Object.assign({}, o, { words: undefined })).slice(0, -1);
  return head + ',"words":[\n' + o.words.map((w) => JSON.stringify(w)).join(',\n') + '\n]}\n';
}

function main(argv) {
  const arg = (k) => { const i = argv.indexOf(k); return i > -1 ? argv[i + 1] : null; };
  const one = arg('--level'), out = arg('--out') ? path.resolve(arg('--out')) : path.join(REPO, 'data/packs');
  if (one && !PLAN[one]) { console.log('沒有這一級：' + one); process.exitCode = 2; return; }
  const src = loadSource();
  (one ? [one] : DEFAULT_LEVELS).forEach((level) => {
    const o = build(level, src);
    fs.writeFileSync(path.join(out, 'words_' + level + '.json'), render(o));
    const sz = Object.keys(o.weeks).map((w) => o.weeks[w].to - o.weeks[w].from + 1);
    console.log(level + '：' + o.words.length + ' 字；各週 ' + sz.join('、'));
  });
}
module.exports = { build, render, loadSource, PLAN };
if (require.main === module) main(process.argv.slice(2));
