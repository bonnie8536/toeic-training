/* 學習包檢查:data/packs/pack_*.json。
   用法:node tools/check_packs.js [檔案…](沒給就檢查 data/packs 底下全部的 pack_*.json,不含 pack_schema.json)
   檢查:
   - 格式照 data/packs/pack_schema.json(v1.2);
   - 24 堂、堂號 1–24 依序、lessonId 與週次、段的順序、blockId 不重複、每堂分鐘合計 60、fixedShare 跟固定段分鐘一致、
     主考點格 18 格不重複、小檢核區塊跟考點一一對應;liveThrough:status 是 live 時至少 1、不是 live 時要 0;
     開放的堂就是第 1 堂到第 liveThrough 堂(只寫一個數字,所以一定連號);
   - 內容:單字、聽力(引導區塊加重播秒數)、閱讀段的練習秒數占段時間 85–100%;小檢核含說明 60 秒在 918–1,080 秒;
     文法單元、英語耳程度在題庫裡有;題庫題用題目索引(data/bank-meta.js)算可用量;
   - 兩包能互相拼課表(聽力一級、閱讀另一級時每堂仍是 60 分)。
   開放的堂(≤ liveThrough)內容有問題算錯誤;之後的堂只列成提醒。題量不足、每週新字表還沒做,一律列成提醒。
   課程選不到的區塊(沒有 ids、模組不在 js/pack-core.js 的 MODULES,例如文章、移轉考題)照同樣的規則:開放的堂算錯誤、之後的堂提醒。
   每週新字表有了以後,開放的堂的單字區塊要的「這一週」字表沒有那一週算錯誤。
   技巧卡逐張查 data/tips.js(還沒產生時當作一張都沒有):tip_cards 區塊引用的卡,開放的堂缺了算錯誤,之後的堂缺的整包列一條提醒;
   有測驗檢討段(test_review)的堂,js/lesson-rules.js 測驗檢討會配的卡(每個 Part 一張)也照同樣的規則查。
   題庫篩不了的條件(legacyWhere 裡 bank.js 不認得的欄位,例如 stemKeyword;P3、P4 指定題型):選題時不篩、可用量會算多。
   區塊標成 needs_tags 的整包列一條提醒;沒標的在開放的堂算錯誤(開放前要在題目索引補欄位,或標成 needs_tags)。
   開放的堂裡標成 needs_tags 的區塊,另列「開了題型篩選題庫可用幾組」(給要不要開篩選的人看)。
   區塊寫了 tagFilter: true 的照題型篩(js/pack-core.js bankWhereOf);開了篩選還有篩不了的條件是課表寫錯,不論開放與否都算錯誤。
   可用量一律用 bankWhereOf 換出來的條件算。
   有錯誤 exit 1。 */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { validate } = require('./schema_lite.js');

const REPO = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const REPLAY = { p1: 11, p2: 11, p3: 36, p4: 33 };
const PRACTICE_SLOTS = ['vocab', 'listening', 'reading'];
const BANK_PART = { p1: '1', p2: '2', p3: '3', p4: '4', p5: '5', p6: '6', p7: '7' };
const pad = (n) => (n < 10 ? '0' : '') + n;
const secondsOf = (blocks) => (blocks || []).reduce((a, b) => a + b.count * b.secondsPerUnit, 0);

/* 測驗檢討(test_review_v1)會配的技巧卡:聽力 Part 1–4、閱讀 Part 5–7 輪流當最弱的 Part,收集 planTestReview 配的卡。
   收集到的要剛好 Part 1–7 各一張;不是的話(planTestReview 的配法改了,這裡會漏查)丟錯,要一起改這個函式 */
function reviewTips(LR) {
  const ids = new Set();
  ['1', '2', '3', '4'].forEach((a) => ['5', '6', '7'].forEach((b) => {
    const parts = {};
    parts['P' + a] = { n: 1, ok: 0 };
    parts['P' + b] = { n: 1, ok: 0 };
    LR.planTestReview(parts).filter((x) => x.kind === 'tip').forEach((x) => ids.add(x.id));
  }));
  const list = [...ids].sort();
  const parts = list.map((id) => (/^tip-P([1-7])-/.exec(String(id)) || [])[1] || '?').join('');
  if (parts !== '1234567') {
    throw new Error('測驗檢討會配的技巧卡要 Part 1–7 各一張，從 js/lesson-rules.js 收集到 ' + list.length + ' 張：' + (list.join('、') || '無') +
      '；planTestReview 的配法改了的話，tools/check_packs.js 的 reviewTips 要一起改');
  }
  return list;
}

/* 題庫資料:題目索引、文法單元、英語耳、技巧卡(用 vm 載入網站的資料檔);測驗檢討會配的技巧卡 */
function loadData() {
  const ctx = { console, Promise, Map, Set, JSON, Object, Array, Math, Number, String, TypeError, Error, Date, isNaN };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['data/bank-meta.js', 'data/grammar.js', 'data/ear.js', 'js/bank.js', 'js/lesson-rules.js'].forEach((f) => vm.runInContext(read(f), ctx, { filename: f }));
  if (fs.existsSync(path.join(REPO, 'data/tips.js'))) vm.runInContext(read('data/tips.js'), ctx, { filename: 'data/tips.js' });
  const cards = ctx.TIP_CARDS ? ctx.TIP_CARDS.cards : [];
  return { bank: ctx.BANK, grammar: new Set(ctx.TOEIC.grammar.map((u) => u.id)), ear: ctx.TOEIC.ear,
    tips: new Set(cards.map((c) => c.id)), reviewTips: reviewTips(ctx.LESSON_RULES) };
}

/* 課表區塊的條件 → BANK.pick 的 where(js/pack-core.js 的 bankWhereOf);part 沒給就從 where.part 取 */
function whereOf(sel, part) {
  const p = part || String(((sel.where || {}).part || [])[0] || '').replace(/^P/, '');
  return core().bankWhereOf(sel, p);
}
function legacyToBank(sel, part) {
  return whereOf(sel, part).where;
}
/* 開了題型篩選的同一個區塊(算「開了可用幾組」) */
const tagged = (sel) => Object.assign({}, sel, { tagFilter: true });

/* 結構:每一堂都檢查,錯了一律是錯誤 */
function checkStructure(pack, out) {
  const err = (m) => out.errors.push(m);
  if (pack.status === 'live' && !(pack.liveThrough >= 1)) err('status 是 live，liveThrough 要至少 1');
  if (pack.status !== 'live' && pack.liveThrough !== 0) err('status 不是 live，liveThrough 要是 0');
  const cells = new Set((pack.pointCells || []).map((c) => c.week + c.track));
  if (cells.size !== 18) err('主考點格要 18 格不重複（週＋聽讀），實際 ' + cells.size);
  const ids = new Set();
  (pack.lessons || []).forEach((l, i) => {
    const at = '第 ' + l.no + ' 堂：';
    if (l.no !== i + 1) err(at + '堂號要從 1 依序到 24，這是第 ' + (i + 1) + ' 個');
    if (l.lessonId !== pack.level + '-L' + pad(l.no)) err(at + 'lessonId 要是 ' + pack.level + '-L' + pad(l.no));
    if (l.week !== Math.ceil(l.no / 2)) err(at + '週要是 ' + Math.ceil(l.no / 2));
    const segs = l.segments || [];
    segs.forEach((s, j) => { if (s.order !== j + 1) err(at + '段的 order 要依序 1、2、3…（' + s.slot + '）'); });
    if (new Set(segs.map((s) => s.slot)).size !== segs.length) err(at + '同一段出現兩次');
    const min = segs.reduce((a, s) => a + s.minutes, 0);
    if (min !== 60 || l.minutes !== 60) err(at + '分鐘合計要 60，實際 ' + min);
    const fixed = segs.filter((s) => s.fixed).reduce((a, s) => a + s.minutes, 0);
    const share = l.kind === 'test' ? 1 : Math.round(fixed / 60 * 100) / 100;
    if (Math.abs(l.fixedShare - share) > 1e-9) err(at + 'fixedShare 要是 ' + share + '（固定段 ' + fixed + ' 分），實際 ' + l.fixedShare);
    const blocks = [].concat(...segs.map((s) => (s.blocks || []).map((b) => [s.slot, b])), ((l.checkpoint || {}).fill || []).map((b) => ['checkpoint', b]));
    blocks.forEach(([slot, b]) => {
      if (ids.has(b.blockId)) err(at + 'blockId 重複：' + b.blockId);
      ids.add(b.blockId);
      if (b.blockId.indexOf(l.lessonId + '-' + slot + '-') !== 0) err(at + 'blockId 要是 ' + l.lessonId + '-' + slot + '-n：' + b.blockId);
    });
    const cpSeg = segs.filter((s) => s.slot === 'checkpoint')[0];
    if (cpSeg && l.checkpoint) {
      const c = l.checkpoint, n = c.listening.length + c.reading.length;
      if (cpSeg.blocks.length !== n) err(at + '小檢核區塊數要等於考點數 ' + n + '，實際 ' + cpSeg.blocks.length);
      cpSeg.blocks.forEach((b, k) => {
        const lis = /^p[1-4]$/.test(b.module);
        if ((k < c.listening.length) !== lis) err(at + '小檢核第 ' + (k + 1) + ' 個區塊要先聽力、再閱讀：' + b.blockId);
      });
      if (c.answerSeconds !== undefined && c.answerSeconds !== secondsOf(cpSeg.blocks)) err(at + 'answerSeconds 要是 ' + secondsOf(cpSeg.blocks));
    }
  });
}

function addReplay(slot, blocks) {
  return slot === 'listening' ? blocks.filter((b) => b.timing === 'guided' && REPLAY[b.module]).reduce((a, b) => a + b.count * REPLAY[b.module], 0) : 0;
}

/* 一個區塊的內容:回提醒或錯誤的文字陣列 [{ hard, msg }] */
function checkBlock(b, data, opt) {
  const out = [];
  const part = BANK_PART[b.module];
  if (part) {
    const want = /^[347]$/.test(part) || part === '6' ? 'set' : 'item';
    if (b.unit !== want) out.push({ hard: true, msg: b.blockId + ' 的單位要是 ' + want });
    if (b.select) {
      const lw = b.select.legacyWhere || {}, where = b.select.where || {};
      const bw = whereOf(b.select, part);
      if (b.select.tagFilter === true) {
        if (bw.ignored.length) out.push({ always: true, msg: b.blockId + ' 開了題型篩選，條件 ' + bw.ignored.join('、') + ' 題庫篩不了；拿掉這個條件，或不要開題型篩選' });
      } else {
        const LEGACY_OK = core().LEGACY_OK;
        const cant = Object.keys(lw).filter((k) => LEGACY_OK.indexOf(k) < 0).concat(/^[34]$/.test(part) && where.qType ? ['qType'] : []);
        if (cant.length) out.push(b.bankStatus === 'needs_tags' ? { group: 'filter', id: b.blockId } : { hard: true, msg: b.blockId + ' 的條件 ' + cant.join('、') + ' 題庫篩不了（選題時不篩，可用量算多了）；在題目索引補欄位，或標成 needs_tags' });
        if (b.bankStatus === 'needs_tags' && opt.live) {
          const t = whereOf(tagged(b.select), part);
          if (!t.ignored.length) out.push({ hard: false, msg: b.blockId + ' 開了題型篩選題庫可用 ' + opt.count(part, t.where) + ' 組（現在 ' + opt.count(part, bw.where) + ' 組）' });
        }
      }
      const have = opt.count(part, bw.where);
      if (have === 0) out.push({ hard: true, msg: b.blockId + ' 題庫裡沒有符合條件的題' });
      else if (have < b.count) out.push({ hard: false, msg: b.blockId + ' 題量不足：要 ' + b.count + '，題庫符合條件的有 ' + have });
    }
  }
  if (b.module === 'grammar' && b.select) b.select.where.unitIds.forEach((u) => { if (!data.grammar.has(u)) out.push({ hard: true, msg: b.blockId + ' 沒有文法單元 ' + u }); });
  if (/^ear_/.test(b.module) && b.select) {
    const sec = { ear_dictation: 'dictation', ear_pairs: 'pairs', ear_numbers: 'numbers', ear_shadow: 'shadow' }[b.module];
    const list = data.ear[sec] || (sec === 'shadow' ? data.ear.dictation : []);
    const n = list.filter((q) => (b.select.where.earLevel || []).indexOf(q.level) > -1).length;
    if (n < b.count) out.push({ hard: true, msg: b.blockId + ' 英語耳題量不足：要 ' + b.count + '，有 ' + n });
  }
  if (!b.ids && engineModules().indexOf(b.module) < 0) out.push({ hard: true, msg: b.blockId + ' 的模組 ' + b.module + ' 課程選不到' });
  if (b.module === 'tip_cards') b.ids.filter((x) => !data.tips.has(x.id)).forEach((x) => out.push({ group: 'tips', id: x.id, hard: true, msg: b.blockId + ' 的技巧卡 ' + x.id + ' 還沒有' }));
  if (b.module === 'article_vocab' && !opt.words) out.push({ group: 'words', id: b.blockId });
  if (b.bankStatus === 'needs_items') out.push({ hard: true, msg: b.blockId + ' 標成需要補題' });
  return out;
}

/* 課程引擎(js/pack-core.js):選得到的模組 MODULES、條件換算 bankWhereOf */
function core() {
  if (!global.PACK_CORE) {
    global.window = global;
    require('../js/lesson-rules.js');
    require('../js/pack-util.js');
    require('../js/pack-core.js');
  }
  return global.PACK_CORE;
}
function engineModules() {
  return core().MODULES.slice();
}
/* 開放的堂的單字區塊:「這一週」的字表(opt.wordWeeks 是字表有的週)沒有那一週算錯誤 */
function checkWeeks(l, b, opt, out, at) {
  const which = b.module === 'article_vocab' && b.select && b.select.where && b.select.where.weekWords;
  if (!opt.wordWeeks || !Array.isArray(which) || which.indexOf('this_week') < 0 || opt.wordWeeks.has(l.week)) return;
  out.errors.push(at + b.blockId + ' 用到的每週新字表沒有第 ' + l.week + ' 週');
}

/* 內容:開放的堂是錯誤,之後的堂是提醒(分組的項目在之後的堂整包列一條) */
function checkContent(pack, data, out, opt) {
  const missing = { tips: new Set(), words: new Set(), filter: new Set() };
  (pack.lessons || []).forEach((l) => {
    const live = l.no <= pack.liveThrough;
    const at = '第 ' + l.no + ' 堂：';
    const put = (x) => (x.always ? out.errors.push(at + x.msg) : x.group && !(live && x.hard) ? missing[x.group].add(x.id) : (live && x.hard ? out.errors : out.warnings).push(at + x.msg));
    if ((l.segments || []).some((s) => s.slot === 'test_review')) {
      data.reviewTips.filter((id) => !data.tips.has(id)).forEach((id) => put({ group: 'tips', id, hard: true, msg: '測驗檢討會配的技巧卡 ' + id + ' 還沒有' }));
    }
    (l.segments || []).forEach((s) => {
      if (PRACTICE_SLOTS.indexOf(s.slot) > -1) {
        const sec = secondsOf(s.blocks) + addReplay(s.slot, s.blocks), all = s.minutes * 60;
        if (sec < all * 0.85 || sec > all) put({ hard: true, msg: s.slot + ' 練習 ' + sec + ' 秒，占段時間 ' + Math.round(sec / all * 100) + '%（要 85–100%）' });
      }
      (s.blocks || []).forEach((b) => { checkBlock(b, data, Object.assign({}, opt, { live })).forEach(put); if (live) checkWeeks(l, b, opt, out, at); });
    });
    if (l.checkpoint) {
      const sec = l.checkpoint.answerSeconds + 60 + secondsOf(l.checkpoint.fill);
      if (sec < 918 || sec > 1080) put({ hard: true, msg: '小檢核 ' + sec + ' 秒（含說明 60 秒要 918–1,080）' });
      (l.checkpoint.fill || []).forEach((b) => checkBlock(b, data, Object.assign({}, opt, { live })).forEach(put));
      if (live && !opt.pool) out.warnings.push(at + '小檢核只從可用題清單選題，清單還沒有時上課會停在這一段');
    }
  });
  /* 還沒做的內容(技巧卡、每週新字表)整包列一次 */
  if (missing.tips.size) out.warnings.push('之後的堂用到的技巧卡還沒有 ' + missing.tips.size + ' 張：' + [...missing.tips].sort().join('、'));
  if (missing.words.size) out.warnings.push('每週新字表還沒有（' + missing.words.size + ' 個單字區塊用到）');
  if (missing.filter.size) out.warnings.push('有 ' + missing.filter.size + ' 個區塊的條件題庫篩不了、標成 needs_tags、沒開題型篩選（選題時不篩，可用量算多了）：' + [...missing.filter].sort().join('、'));
}

/* 兩包互相拼:聽力段跟一包、單字與閱讀段跟另一包,每堂仍是 60 分 */
function checkMix(packs, out) {
  const PC = core();
  const by = {};
  packs.forEach((p) => { by[p.level] = Object.assign({}, p, { status: 'live', liveThrough: 24 }); });
  const levels = Object.keys(by);
  levels.forEach((a) => levels.forEach((b) => {
    if (a === b) return;
    for (let no = 1; no <= 24; no++) {
      try { PC.compose(by, { listening: a, reading: b }, no); } catch (e) { out.errors.push('聽力 ' + a + '、閱讀 ' + b + ' 第 ' + no + ' 堂拼不起來：' + e.message); }
    }
  }));
}

function checkPack(pack, data, opt) {
  const out = { errors: [], warnings: [] };
  validate(opt.schema, pack).forEach((e) => out.errors.push('格式 ' + e.path + '：' + e.msg));
  if (!Array.isArray(pack.lessons)) return out;
  checkStructure(pack, out);
  checkContent(pack, data, out, opt);
  return out;
}

/* 先把所有題庫區塊的條件在題目索引裡算好可用量(BANK.pick 是非同步的),回同步查表的函式 */
async function bankCounts(packs, bank) {
  const map = new Map();
  for (const p of packs) {
    for (const l of p.lessons || []) {
      const blocks = [].concat(...(l.segments || []).map((s) => s.blocks || []), (l.checkpoint || {}).fill || []);
      for (const b of blocks) {
        const part = BANK_PART[b.module];
        if (!part || !b.select) continue;
        const ws = [legacyToBank(b.select, part)];
        if (b.select.tagFilter !== true && b.bankStatus === 'needs_tags') ws.push(legacyToBank(tagged(b.select), part));
        for (const w of ws) {
          const k = part + JSON.stringify(w);
          if (!map.has(k)) map.set(k, (await bank.pick({ part, n: 100000, where: w, records: {}, order: 'listed' })).length);
        }
      }
    }
  }
  return (part, w) => map.get(part + JSON.stringify(w));
}

function readPacks(list) {
  const out = [];
  list.forEach((f) => {
    try { out.push({ f, pack: JSON.parse(fs.readFileSync(path.resolve(REPO, f), 'utf8')) }); } catch (e) { out.push({ f, bad: e.message }); }
  });
  return out;
}

async function main(files) {
  const list = files.length ? files : fs.readdirSync(path.join(REPO, 'data/packs')).filter((f) => /^pack_(?!schema).+\.json$/.test(f)).map((f) => path.join('data/packs', f));
  const schema = JSON.parse(read('data/packs/pack_schema.json'));
  const data = loadData();
  const items = readPacks(list);
  const ok = items.filter((x) => x.pack);
  const opt = { schema, count: await bankCounts(ok.map((x) => x.pack), data.bank) };
  let errors = 0;
  items.filter((x) => x.bad).forEach((x) => { console.log('錯誤　' + x.f + ' 讀不懂：' + x.bad); errors++; });
  const packs = [];
  ok.forEach(({ f, pack }) => {
    const wf = path.join(REPO, 'data/packs/words_' + pack.level + '.json');
    opt.words = fs.existsSync(wf);
    opt.wordWeeks = opt.words ? new Set(Object.keys(JSON.parse(fs.readFileSync(wf, 'utf8')).weeks || {}).map(Number)) : undefined;
    opt.pool = fs.existsSync(path.join(REPO, 'data/packs/checkpoint_pool.json'));
    const r = checkPack(pack, data, opt);
    packs.push(pack);
    r.errors.forEach((m) => console.log('錯誤　' + f + ' ' + m));
    r.warnings.forEach((m) => console.log('提醒　' + f + ' ' + m));
    console.log(f + '：開放到第 ' + pack.liveThrough + ' 堂；錯誤 ' + r.errors.length + '、提醒 ' + r.warnings.length);
    errors += r.errors.length;
  });
  if (packs.length > 1) {
    const out = { errors: [] };
    checkMix(packs, out);
    out.errors.forEach((m) => console.log('錯誤　' + m));
    errors += out.errors.length;
  }
  if (!files.length) errors += require('./check_pack_lists.js').main() ? 1 : 0;
  console.log(errors ? '有 ' + errors + ' 個錯誤' : '通過');
  return errors ? 1 : 0;
}

module.exports = { checkPack, checkStructure, checkContent, checkMix, loadData, legacyToBank, bankCounts, reviewTips };
if (require.main === module) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e); process.exitCode = 2; });
