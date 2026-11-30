/* 進階課程的讀寫(js/lesson-data.js,開關 PACKS_ADVANCED):讀哪些檔、上課用的級別(這一期的錨)、選題 ctx 的 levelAware、預留題、
   換裝置時先合併第 1 堂。課程頁用的進階包在這裡用門檻包改級別做的假包(開放狀態),不讀 repo 的進階包。
   帳號:甲 還沒開始(聽讀進階)、乙 借門檻上到第 5 堂(聽進階讀高分)、丙 這一期上完(錨是門檻)。
   不開瀏覽器、不連網。用法:node tools/test_lesson_adv.js */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const K = require('./lesson_kit.js');

const { eq, NOW, J } = K;
const AA = { listening: 'advanced', reading: 'advanced' }, TT = { listening: 'threshold', reading: 'threshold' };
/* 假的進階包與字表:門檻的改級別;開放狀態、開到第 8 堂 */
const fakeAdv = () => {
  const p = JSON.parse(J(K.PACKS.threshold).replace(/threshold/g, 'advanced'));
  return Object.assign(p, { status: 'live', liveThrough: 8 });
};
const fakeWords = () => Object.assign(JSON.parse(J(K.WORDS.threshold)), { level: 'advanced' });
const FILES = { 'data/packs/pack_advanced.json': fakeAdv(), 'data/packs/words_advanced.json': fakeWords() };
const env = (o) => K.env(Object.assign({ pilot: ['class-a'], packFiles: FILES }, o || {}));
const packOf = (lv) => 'pack-' + lv + '-v1';
const planOf = (lv) => ({ v: 1, term: 1, classId: 'class-a', packs: { listening: packOf(lv), reading: packOf(lv) }, startDate: '2026-11-01', perWeek: [], updatedAt: 1 });
const done = (lv, no) => ({ v: 1, startedAt: NOW - 86400 * (10 - no), doneAt: NOW - 86400 * (10 - no) + 3600, levels: lv, seg: {}, pk: {}, a: [] });
const T = {};

T['packs:開關關著只讀原本的 5 個檔(跟起點一樣);開著多讀進階包與進階字表;首頁、總覽只讀學習包'] = async () => {
  const off = env();
  off.store.set('levels', AA);
  await off.D.packs();
  eq(off.fetches, ['data/packs/pack_entry.json', 'data/packs/pack_threshold.json', 'data/packs/words_entry.json', 'data/packs/words_threshold.json', 'data/packs/checkpoint_pool.json']);
  const on = env({ advanced: true });
  const r = await on.D.packs();
  eq(on.fetches.slice().sort(), ['data/packs/checkpoint_pool.json', 'data/packs/pack_advanced.json', 'data/packs/pack_entry.json', 'data/packs/pack_threshold.json',
    'data/packs/words_advanced.json', 'data/packs/words_entry.json', 'data/packs/words_threshold.json']);
  assert.ok(r.packs.advanced && r.words.advanced, '多一個鍵');
  const lite = env({ advanced: true });
  await lite.D.packs({ lite: true });
  eq(lite.fetches.slice().sort(), ['data/packs/pack_advanced.json', 'data/packs/pack_entry.json', 'data/packs/pack_threshold.json']);
  assert.equal(off.D.advanced(), false);
  assert.equal(on.D.advanced(), true);
};

T['甲(還沒開始、聽讀進階):關著上門檻,開著上進階;高分也上進階;入門、門檻不變'] = async () => {
  const lv = (levels, adv) => { const e = env({ advanced: adv }); e.store.set('levels', levels); return e.D.levels(); };
  eq(lv(AA, false), TT);
  eq(lv(AA, true), AA);
  eq(lv({ listening: 'high', reading: 'high' }, true), AA);
  eq(lv({ listening: 'entry', reading: 'threshold' }, true), { listening: 'entry', reading: 'threshold' });
  const e = env({ advanced: true });
  e.store.set('levels', AA);
  const f = await e.D.packs();
  const u = e.P.unlockState({ packs: f.packs, levels: e.D.levels(), states: {}, today: e.P.dayOf(NOW) });
  eq([u.lessons[0].status, u.lessons[8].status], ['open', 'not_live']);
  eq(e.P.compose(f.packs, e.D.levels(), 3).lessonId.reading, 'advanced-L03');
};

T['乙(借門檻上到第 5 堂):開著時第 5 堂照進度、第 6–8 堂照錨上門檻;不會變成前門檻後進階'] = async () => {
  const e = env({ advanced: true });
  e.store.set('levels', { listening: 'advanced', reading: 'high' });
  e.store.set('plan', planOf('threshold'));
  [1, 2, 3, 4].forEach((no) => e.store.set(e.P.lessonKey(1, no), done(TT, no)));
  e.store.set(e.P.lessonKey(1, 5), Object.assign(done(TT, 5), { doneAt: null }));
  const f = await e.D.packs();
  eq(e.D.levels(), TT);
  const ids = [5, 6, 7, 8].map((no) => e.P.compose(f.packs, e.D.levels(), no).lessonId.reading);
  eq(ids, ['threshold-L05', 'threshold-L06', 'threshold-L07', 'threshold-L08']);
};

T['丙(這一期上完、錨是門檻):開著也照舊,第 9 堂尚未開放'] = async () => {
  const e = env({ advanced: true });
  e.store.set('levels', AA);
  e.store.set('plan', planOf('threshold'));
  for (let no = 1; no <= 8; no++) e.store.set(e.P.lessonKey(1, no), done(TT, no));
  const f = await e.D.packs();
  eq(e.D.levels(), TT);
  const u = e.P.unlockState({ packs: f.packs, levels: e.D.levels(), states: e.D.states(), today: e.P.dayOf(NOW) });
  eq(u.lessons[8].status, 'not_live');
};

T['錨先看本期堂號最小那份進度:兩台剛開開關時各開第 1 堂,進度是進階、plan 是門檻 → 第 2–8 堂都跟第 1 堂進度一樣(進階)'] = async () => {
  const e = env({ advanced: true });
  e.store.set('levels', AA);
  e.store.set('plan', planOf('threshold'));
  e.store.set(e.P.lessonKey(1, 1), done(AA, 1));
  const f = await e.D.packs();
  eq(e.D.levels(), AA);
  eq([2, 3, 4, 5, 6, 7, 8].map((no) => e.P.compose(f.packs, e.D.levels(), no).lessonId.listening), [2, 3, 4, 5, 6, 7, 8].map((n) => 'advanced-L0' + n));
  const r = env({ advanced: true });
  r.store.set('levels', AA);
  r.store.set('plan', planOf('advanced'));
  r.store.set(r.P.lessonKey(1, 1), done(TT, 1));
  eq(r.D.levels(), TT, '反過來(進度門檻、plan 進階)一樣照進度');
};

T['換新裝置:有 plan、本機還沒有本期進度時先照 plan;anchorSync 先合併雲端第 1 堂,之後照第 1 堂的進度;關著時不讀雲端'] = async () => {
  const cloud = K.cloudOf();
  cloud.put('les_t1_01', done(AA, 1));
  const e = env({ advanced: true, cloud });
  e.store.set('levels', AA);
  e.store.set('plan', planOf('threshold'));
  eq(e.D.levels(), TT, '還沒合併照 plan');
  await e.D.anchorSync();
  eq(e.D.levels(), AA, '合併第 1 堂之後照進度');
  const p = env({ advanced: true });
  p.store.set('levels', AA);
  p.store.set('plan', planOf('advanced'));
  eq(p.D.levels(), AA, '只有 plan 照 plan');
  const c2 = K.cloudOf();
  c2.put('les_t1_01', done(AA, 1));
  const off = env({ cloud: c2 });
  off.store.set('levels', AA);
  off.store.set('plan', planOf('threshold'));
  await off.D.anchorSync();
  eq([c2.reads.length, off.D.levels()], [0, TT], '關著不讀雲端');
};

T['開過再關:錨是進階的學生照進階上完這一期(仍讀進階包與字表);還沒開期的照舊上門檻'] = async () => {
  const e = env();
  e.store.set('levels', AA);
  e.store.set('plan', planOf('advanced'));
  e.store.set(e.P.lessonKey(1, 1), done(AA, 1));
  const f = await e.D.packs();
  assert.ok(f.packs.advanced && f.words.advanced, '照錨讀進階檔');
  eq(e.D.levels(), AA);
  const n = env();
  n.store.set('levels', AA);
  eq(n.D.levels(), TT);
};

T['選題 ctx:開著時 levelAware 是 true(預留題也帶);關著時沒有這個欄位,預留題照舊'] = async () => {
  const run = async (adv) => {
    const e = env({ advanced: adv, bank: true });
    e.store.set('levels', adv ? AA : TT);
    const f = await e.D.packs();
    const l = e.P.compose(f.packs, e.D.levels(), 2);
    const seen = [], B = e.ctx.BANK;
    e.ctx.BANK = Object.assign({}, B, { pick: (spec) => { seen.push(spec.where || {}); return B.pick(spec); } });
    const c = e.D.ctx(l, NOW);
    const r = await c.reserve();
    return { la: c.levelAware, n: r.ids.length, level: seen.some((w) => Array.isArray(w.level)) };
  };
  const on = await run(true), off = await run(false);
  eq([on.la, on.level, off.la, off.level], [true, true, undefined, false]);
  assert.ok(on.n > 0 && off.n > 0);
};

T['新帳號一天一堂:開關開著、課表有進階、註冊未滿 7 天時 unlockOpt 給 dailyMax 1;其他(關著、門檻、註冊滿 7 天、不知道註冊時間)不給'] = () => {
  const made = (days) => new Date((NOW - days * 86400) * 1000).toISOString();
  const opt = (o, lv, created) => { const e = env(o); e.ctx.CLOUD.user.created_at = created; return e.D.unlockOpt(lv); };
  const TTx = { listening: 'threshold', reading: 'threshold' }, AT = { listening: 'advanced', reading: 'threshold' };
  eq([opt({ advanced: true }, AA, made(3)), opt({ advanced: true }, AT, made(6.9)), opt({ advanced: true }, AA, made(8)), opt({ advanced: true }, TTx, made(1)),
    opt({}, AA, made(1)), opt({ advanced: true }, AA, undefined)], [{ dailyMax: 1 }, { dailyMax: 1 }, {}, {}, {}, {}]);
  eq(env().ctx.LESSON_CORE.TEXT.empty.limitNew, '註冊滿 7 天後，每天可以上 2 堂');
};

T['頁面:載了 js/lesson-data.js 或 js/lesson-home.js 的頁,一定先載 js/packs-config.js(開關每一頁一致)'] = () => {
  const pages = fs.readdirSync(K.REPO).filter((f) => /\.html$/.test(f));
  const bad = [];
  let n = 0;
  pages.forEach((f) => {
    const s = K.read(f), at = (src) => s.indexOf('<script src="' + src + '"');
    const use = Math.max(at('js/lesson-data.js'), at('js/lesson-home.js'));
    if (use < 0) return;
    n++;
    const cfg = at('js/packs-config.js');
    if (cfg < 0 || cfg > use) bad.push(f);
  });
  eq(bad, []);
  assert.ok(/RESERVE_ON[\s\S]{0,400}packs-config/.test(K.read('js/placement.js')), 'placement.js 註解寫明打開 RESERVE_ON 時要一起載 packs-config.js');
  return n + ' 頁';
};

K.run(T);
