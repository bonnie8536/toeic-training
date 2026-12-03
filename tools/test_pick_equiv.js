/* 入門、門檻課程的固定段選題,跟改版前(起點的匯出副本)比。不開瀏覽器、不連網。
   用法:node tools/test_pick_equiv.js --base <起點的匯出副本> [--out <差異 json>] [--what-if threshold:L07,L08]
   兩邊各用自己的 tools/lesson_kit.js 載入課程檔與課表;三包在記憶體裡都改成開放到第 24 堂。
   聽力、閱讀各三級的 9 種組合 × levelAware 關、開兩輪,固定種子的亂數、空作答紀錄、同一個時鐘,第 1–24 堂逐堂算預留題(reserveFor)再選固定段(pickFixed)。
   斷言:
   - 兩科都不是進階的 4 種組合:24 堂每個區塊選到的 id 逐項相同。
   - 有進階的 5 種組合:選題共用一條亂數,進階區塊一變,之後的區塊拿到的亂數就不同,所以入門、門檻的區塊比「候選池」:
     條件換算(where、ignored)、配比、照條件從題庫列出的全部 id(題庫順序),兩邊逐項相同。
   進階的區塊不斷言,選到的題不同的寫進 --out({ pack, lesson, blockId, levelAware, combo, before, after })。
   --what-if threshold:L07,L08:只在新的那一邊,把門檻那幾堂有 qType 條件的區塊加 tagFilter,列出門檻區塊選到的題怎麼變(寫進 --out 檔名加 _what_if;不斷言)。
   沒給 --base 印 SKIP、結束碼 0。 */
'use strict';
const fs = require('fs');
const path = require('path');

const argOf = (k) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : null; };
const BASE = argOf('--base') ? path.resolve(argOf('--base')) : null;
const OUT = argOf('--out') ? path.resolve(argOf('--out')) : null;
const WHAT_IF = argOf('--what-if');
if (!BASE) { console.log('SKIP 沒給 --base(起點的匯出副本),沒有比對。用法:node tools/test_pick_equiv.js --base <資料夾> [--out <json>] [--what-if threshold:L07,L08]'); process.exit(0); }
const NEW = path.join(__dirname, '..');
const J = JSON.stringify;
const LV = ['entry', 'threshold', 'advanced'];
const BANK_PART = { p1: '1', p2: '2', p3: '3', p4: '4', p5: '5', p6: '6', p7: '7' };
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* 加題型篩選之前的條件換算(起點的 PACK_CORE 沒有匯出,照原樣抄一份) */
const LEGACY_OK = ['difficulty', 'category', 'type', 'format', 'maxWordCount', 'canYou'];
function oldWhere(sel) {
  const lw = sel.legacyWhere || {}, w = {};
  ['difficulty', 'category', 'type', 'format'].forEach((k) => { if (lw[k]) w[k] = lw[k].slice(); });
  if (lw.maxWordCount) w.maxWords = lw.maxWordCount;
  if (typeof lw.canYou === 'boolean') w.canYou = lw.canYou;
  if (sel.where && sel.where.setSize) w.size = sel.where.setSize.slice();
  return { where: w, ignored: Object.keys(lw).filter((k) => LEGACY_OK.indexOf(k) < 0) };
}
/* what-if:門檻指定堂裡有 qType 條件的區塊加 tagFilter */
function whatIf(packs, spec) {
  const m = /^threshold:(.+)$/.exec(spec || '');
  if (!m) return packs;
  const nos = m[1].split(',').map((x) => +x.replace(/^L/, ''));
  const t = JSON.parse(J(packs.threshold));
  t.lessons.forEach((l) => {
    if (nos.indexOf(l.no) < 0) return;
    [].concat(...l.segments.map((s) => s.blocks || []), (l.checkpoint || {}).fill || []).forEach((b) => {
      if (b.select && b.select.where && b.select.where.qType) b.select.tagFilter = true;
    });
  });
  return Object.assign({}, packs, { threshold: t });
}

/* 一邊(dir)的一種組合:24 堂每個區塊選到的 id 與候選池 */
async function run(dir, levels, la, seed, spec) {
  const K = require(path.join(dir, 'tools/lesson_kit.js'));
  const e = K.env({ bank: true });
  e.ctx.Math = Object.assign(Object.create(Math), { random: rng(seed) });
  const live = (p) => Object.assign({}, p, { status: 'live', liveThrough: 24 });
  const packs = whatIf({ entry: live(K.PACKS.entry), threshold: live(K.PACKS.threshold), advanced: live(K.PACKS.advanced) }, spec);
  const P = e.P, B = e.ctx.BANK, NOW = K.NOW;
  const pool = K.POOL.ids;
  const random = rng(seed);
  const rows = [];
  for (let no = 1; no <= 24; no++) {
    const l = P.compose(packs, levels, no);
    if (l.kind === 'test') continue;
    const reserve = await P.reserveFor(packs, levels, no, Object.assign({ account: 'cequiv' + seed, pool, bank: B }, la ? { levelAware: true } : {}));
    const words = K.WORDS[levels.reading];
    const c = Object.assign(la ? { levelAware: true } : {}, {
      bank: B, records: { 1: {}, 2: {}, 3: {}, 4: {}, 5: {}, 6: {}, 7: {} }, seen: [], checkpointPool: pool.slice(), reserve,
      ear: e.ctx.TOEIC.ear, earRecords: {}, weekWords: words ? e.C.weekWordsFrom(words) : undefined, random, now: NOW,
    });
    const r = await P.pickFixed(l, P.newState(l, NOW), c);
    const blocks = [].concat(...l.segments.map((s) => s.blocks || []));
    for (const b of blocks) {
      const row = { lesson: no, blockId: b.blockId, pack: b.blockId.split('-')[0], ids: JSON.parse(J((r.state.pk[b.idx] || {}).ids || [])) };
      const part = BANK_PART[b.module];
      if (part && b.select && !b.ids) {
        const w = typeof P.bankWhereOf === 'function' ? P.bankWhereOf(b.select, part) : oldWhere(b.select);
        const mix = b.select.levelMix === 'pack' ? l.mix[b.track] : b.select.levelMix;
        const cand = await B.pick({ part, n: 1e6, where: w.where, records: {}, order: 'listed', db: true });
        row.pool = JSON.parse(J({ where: w.where, ignored: w.ignored, mix, cand }));
      }
      rows.push(row);
    }
  }
  return rows;
}

(async () => {
  const combos = [];
  LV.forEach((a) => LV.forEach((b) => combos.push({ listening: a, reading: b })));
  const diffs = [], whatIfDiffs = [];
  let same = 0, pools = 0, other = 0, fails = [];
  for (const la of [false, true]) {
    for (let i = 0; i < combos.length; i++) {
      const lv = combos[i], seed = 101 + i + (la ? 50 : 0);
      const name = lv.listening + '/' + lv.reading + (la ? ' levelAware' : '');
      const x = await run(BASE, lv, la, seed), y = await run(NEW, lv, la, seed);
      if (x.length !== y.length) { fails.push(name + ' 區塊數不同 ' + x.length + ' ≠ ' + y.length); continue; }
      const hasAdv = lv.listening === 'advanced' || lv.reading === 'advanced';
      x.forEach((a, k) => {
        const b = y[k];
        if (a.blockId !== b.blockId) {
          if (a.pack !== 'advanced' || b.pack !== 'advanced') fails.push(name + ' 第 ' + a.lesson + ' 堂區塊不同 ' + a.blockId + ' ≠ ' + b.blockId);
          return;
        }
        if (a.pack === 'advanced') {
          if (J(a.ids) !== J(b.ids)) diffs.push({ pack: 'advanced', lesson: a.lesson, blockId: a.blockId, levelAware: la, combo: lv, before: a.ids, after: b.ids });
          return;
        }
        if (!hasAdv) {
          if (J(a.ids) === J(b.ids)) same++; else fails.push(name + ' ' + a.blockId + ' 選到的題不同 ' + J(a.ids) + ' ≠ ' + J(b.ids));
        } else if (a.pool || b.pool) {
          if (J(a.pool) === J(b.pool)) pools++; else fails.push(name + ' ' + a.blockId + ' 候選池不同');
        } else other++;
      });
      if (WHAT_IF && (lv.listening === 'threshold' || lv.reading === 'threshold')) {
        const z = await run(NEW, lv, la, seed, WHAT_IF);
        y.forEach((b, k) => {
          const c = z[k];
          if (b.pack === 'threshold' && J(b.ids) !== J(c.ids)) whatIfDiffs.push({ pack: 'threshold', lesson: b.lesson, blockId: b.blockId, levelAware: la, combo: lv, before: b.ids, after: c.ids });
        });
      }
    }
  }
  if (OUT) {
    fs.writeFileSync(OUT, J({ advancedDiffs: diffs }, null, 1));
    if (WHAT_IF) fs.writeFileSync(OUT.replace(/\.json$/, '') + '_what_if.json', J({ whatIf: WHAT_IF, diffs: whatIfDiffs }, null, 1));
  }
  fails.slice(0, 20).forEach((m) => console.log('FAIL ' + m));
  console.log('入門、門檻區塊:選到的題相同 ' + same + '、候選池相同 ' + pools + '(有進階的組合裡不比亂數決定的單字、英語耳 ' + other + ')、不同 ' + fails.length + ';進階區塊選到的題不同 ' + diffs.length
    + (WHAT_IF ? ';what-if 門檻區塊換題 ' + whatIfDiffs.length : ''));
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
