/* 進階課程的開關(js/packs-config.js 的 PACKS_ADVANCED)跟進階學習包要一致:
   - false:data/packs/pack_advanced.json 照 schema 檢查通過就好(可以是 draft／0,也可以是 live)。
   - true:下面每一條都要成立,不然結束碼 1:
     1. pack_advanced.json 的 status 是 live、liveThrough ≥ 1;
     2. 課程題索引 data/bank-meta-db.js 有題;第 1 到 liveThrough 堂的 P1、P2、P3、P5 題庫區塊,同一個條件(不分難度)在題庫＋課程題裡的題數
        ≥ 那個條件在這幾堂的總題數;P6、P7 只要有題;
     3. words_advanced.json 涵蓋第 1 到 ceil(liveThrough / 2) 週;
     4. 這幾堂用到的技巧卡都在 data/tips.js;
     5. 這幾堂的小檢核區塊,照條件在小檢核清單(data/packs/checkpoint_pool.json)裡選得到的題數 ≥ 區塊題數。
   用法:node tools/test_pack_gate.js [--config <packs-config.js>] [--pack <pack_advanced.json>] [--meta <bank-meta-db.js>](預設都是 repo 的檔) */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { validate } = require('./schema_lite.js');
const CP = require('./check_packs.js');

const REPO = path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? path.resolve(process.argv[i + 1]) : path.join(REPO, d); };
const CONFIG = arg('--config', 'js/packs-config.js'), PACK = arg('--pack', 'data/packs/pack_advanced.json'), META = arg('--meta', 'data/bank-meta-db.js');
const read = (f) => fs.readFileSync(f, 'utf8');
const BANK_PART = { p1: '1', p2: '2', p3: '3', p4: '4', p5: '5', p6: '6', p7: '7' };

function sandbox(files) {
  const ctx = { console: { log() {}, warn() {}, error() {}, info() {} }, Promise, Map, Set, JSON, Object, Array, Math, Number, String, TypeError, Error, Date, isNaN };
  ctx.window = ctx;
  vm.createContext(ctx);
  files.forEach((f) => vm.runInContext(read(f), ctx, { filename: f }));
  return ctx;
}
const bankBlocks = (l) => [].concat(...l.segments.map((s) => (s.blocks || []).map((b) => Object.assign({ slot: s.slot }, b)))).filter((b) => BANK_PART[b.module] && b.select);

async function gate(on, pack) {
  const bad = [];
  if (!on) return bad;
  if (pack.status !== 'live' || !(pack.liveThrough >= 1)) bad.push('1. 開關打開時學習包要是 live、開放到第 1 堂以上(現在 ' + pack.status + '／' + pack.liveThrough + ')');
  const upto = Math.max(0, pack.liveThrough || 0), lessons = pack.lessons.filter((l) => l.no <= upto);
  const ctx = sandbox([path.join(REPO, 'data/bank-meta.js'), META, path.join(REPO, 'js/bank.js')]);
  if (!(ctx.BANK_META_DB && ctx.BANK_META_DB.items.length)) bad.push('2. 課程題索引沒有題');
  const need = new Map();
  lessons.forEach((l) => bankBlocks(l).filter((b) => b.slot !== 'checkpoint').forEach((b) => {
    const part = BANK_PART[b.module], w = CP.legacyToBank(b.select);
    delete w.difficulty;
    const k = part + JSON.stringify(w);
    need.set(k, { part, w, n: (need.has(k) ? need.get(k).n : 0) + b.count });
  }));
  for (const x of need.values()) {
    const have = (await ctx.BANK.pick({ part: x.part, n: 100000, where: x.w, records: {}, order: 'listed', db: true })).length;
    if (/^[67]$/.test(x.part) ? have < 1 : /^[1235]$/.test(x.part) && have < x.n) bad.push('2. Part ' + x.part + ' ' + JSON.stringify(x.w) + ' 要 ' + x.n + '、有 ' + have);
  }
  const wf = path.join(REPO, 'data/packs/words_advanced.json');
  const weeks = fs.existsSync(wf) ? JSON.parse(read(wf)).weeks || {} : {};
  for (let w = 1; w <= Math.ceil(upto / 2); w++) if (!weeks[w]) bad.push('3. 進階字表沒有第 ' + w + ' 週');
  const tips = sandbox([path.join(REPO, 'data/tips.js')]).TIP_CARDS.cards.map((c) => c.id);
  lessons.forEach((l) => l.segments.forEach((s) => (s.blocks || []).filter((b) => b.module === 'tip_cards')
    .forEach((b) => b.ids.filter((x) => tips.indexOf(x.id) < 0).forEach((x) => bad.push('4. 第 ' + l.no + ' 堂的技巧卡 ' + x.id + ' 還沒有')))));
  const pool = JSON.parse(read(path.join(REPO, 'data/packs/checkpoint_pool.json'))).ids;
  for (const l of lessons) {
    for (const b of bankBlocks(l).filter((x) => x.slot === 'checkpoint' && !x.fill)) {
      const w = CP.legacyToBank(b.select);
      const have = (await ctx.BANK.pick({ part: BANK_PART[b.module], n: 100000, where: w, within: pool, records: {}, order: 'listed', db: true })).length;
      if (have < b.count) bad.push('5. 第 ' + l.no + ' 堂小檢核 ' + b.blockId + ' 要 ' + b.count + '、清單裡有 ' + have);
    }
  }
  return bad;
}

(async () => {
  const on = sandbox([CONFIG]).PACKS_ADVANCED === true;
  const pack = JSON.parse(read(PACK));
  const schema = JSON.parse(read(path.join(REPO, 'data/packs/pack_schema.json')));
  const bad = validate(schema, pack).map((e) => '格式 ' + e.path + '：' + e.msg).concat(await gate(on, pack));
  bad.forEach((m) => console.log('FAIL ' + m));
  console.log((on ? '進階課程開著' : '進階課程關著') + '；學習包 ' + pack.status + '／開放到第 ' + pack.liveThrough + ' 堂；' + (bad.length ? bad.length + ' 項不成立' : '通過'));
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
