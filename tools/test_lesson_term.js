/* 換課表(開新一期,js/lesson-data.js 的 newTerm 與相關的讀寫):進階課程開著時,這一期的課表跟程度對不上(借門檻的進階學生、進階改回門檻)
   要開新一期才換:期數加一、照目前的程度從第 1 堂開始、上一期的進度一個位元都不動。兩台同時換不會跳兩號;上課頁釘住期數;
   每日堂數跨期合算;新一期的前測、小檢核、字表照新課表;程度調整只看新一期開始之後的那一筆。
   進階包用 repo 的檔改成開放到第 8 堂(lesson_kit 的 PACKS_LIVE)。不開瀏覽器、不連網。用法:node tools/test_lesson_term.js */
'use strict';
const assert = require('assert');
const K = require('./lesson_kit.js');

const { eq, NOW, J, DAY } = K;
const AA = { listening: 'advanced', reading: 'advanced' }, TT = { listening: 'threshold', reading: 'threshold' }, EE = { listening: 'entry', reading: 'entry' };
const FILES = { 'data/packs/pack_advanced.json': K.PACKS_LIVE.advanced };
const env = (o) => K.env(Object.assign({ pilot: ['class-a'], packFiles: FILES, advanced: true }, o || {}));
const packOf = (lv) => 'pack-' + lv + '-v1';
const planOf = (lv, extra) => Object.assign({ v: 1, source: 'self', term: 1, classId: 'class-a', packs: { listening: packOf(lv), reading: packOf(lv) },
  packVersions: { listening: '1.0.0', reading: '1.0.0' }, startDate: '2026-11-01', perWeek: [], weeklyAskedAt: '2026-11-02T00:00:00.000Z', previous: null, updatedAt: 1 }, extra || {});
const done = (lv, no, at) => ({ v: 1, startedAt: at || NOW - DAY * (10 - no), doneAt: (at || NOW - DAY * (10 - no)) + 3600, levels: lv, seg: {}, pk: {}, a: [] });
/* 借門檻上完第 1–n 堂、程度是 lv 的學生 */
function student(o, lv, n, table) {
  const e = env(o);
  e.store.set('levels', lv);
  e.store.set('plan', planOf(table || 'threshold'));
  for (let no = 1; no <= n; no++) e.store.set(e.P.lessonKey(1, no), done(table === 'advanced' ? AA : TT, no));
  return e;
}
const termKeys = (e, t) => [...e.store.mem.keys()].filter((k) => k.indexOf('les_t' + t + '_') === 0).sort().map((k) => [k, e.store.mem.get(k)]);
/* 整堂上完的進度(固定段都交卷,下一堂才開得了) */
function finished(e, packs, lv, no, at) {
  const l = e.P.compose(packs, lv, no);
  let s = e.P.newState(l, at);
  l.segments.forEach((x) => { s = e.P.setSegment(s, l, x.slot, x.fixed ? 'done' : 'skip', at + 60); });
  return K.plain(s);
}
async function unlockOf(e) {
  const f = await e.D.packs({ lite: true }), lv = e.D.levels();
  return e.P.unlockState(Object.assign({ packs: f.packs, levels: lv, states: e.D.states(), today: e.P.dayOf(e.clock.sec()) }, e.D.unlockOpt(lv)));
}
/* 這一台的日期照當地時間往前 h 小時算(模擬時區不同的另一台) */
const shiftDay = (e, h) => ['getFullYear', 'getMonth', 'getDate'].forEach((m) => { e.ctx.Date.prototype[m] = function () { return new Date(this.getTime() - h * 3600e3)[m](); }; });
const T = {};

T['開新一期:借門檻上完第 1–4 堂的進階學生 → 期數 2、v 2、進階課表從第 1 堂開始;上一期的進度原樣留著'] = async () => {
  const e = student({}, AA, 4);
  eq([e.D.levels(), e.D.switchTarget(), e.D.term()], [TT, AA, 1]);
  const before = J(termKeys(e, 1));
  const r = await e.D.newTerm(1, NOW, AA);
  const plan = e.store.get('plan');
  eq([r.ok, plan.term, plan.v, plan.packs, plan.startDate, plan.previous.term, plan.previous.packs], [true, 2, 2, { listening: packOf('advanced'), reading: packOf('advanced') }, e.P.dayOf(NOW), 1, planOf('threshold').packs]);
  eq(J(termKeys(e, 1)), before, '上一期一個位元都不動');
  eq([e.D.states(), e.D.levels(), e.D.switchTarget(), e.D.term()], [{}, AA, null, 2]);
  const u = await unlockOf(e);
  eq([u.next, u.lessons[0].status, u.lessons[1].status], [1, 'open', 'locked']);
  const f = await e.D.packs({ lite: true });
  eq(e.P.compose(f.packs, e.D.levels(), 1).lessonId, { listening: 'advanced-L01', reading: 'advanced-L01' });
};

T['開關關著:沒有要換的課表、newTerm 回 off,plan 一個位元都不動、不讀雲端'] = async () => {
  const e = student({ advanced: false }, AA, 4);
  const before = J(e.store.get('plan'));
  const r = await e.D.newTerm(1, NOW, AA);
  eq([e.D.switchTarget(), r, J(e.store.get('plan')) === before, e.cloud.reads, e.D.term()], [null, { ok: false, why: 'off' }, true, [], 1]);
};

T['期數對不上(按鈕畫出來之後已經換過)、課表不用換、確認時的課表跟重算的不同:都不寫'] = async () => {
  const e = student({}, AA, 4);
  const before = J(e.store.get('plan'));
  eq(await e.D.newTerm(2, NOW, AA), { ok: false, why: 'moved' });
  eq(await e.D.newTerm(1, NOW, TT), { ok: false, why: 'moved' }, '確認框開著時另一台改了程度');
  const same = student({}, TT, 4);
  eq(await same.D.newTerm(1, NOW), { ok: false, why: 'same' });
  eq(J(e.store.get('plan')), before);
};

T['兩台:A 換了、B 還在第 1 期按換課表 → 讀雲端合併後是第 2 期,不寫、沒有第 3 期;都離線各自換 → 兩台都是第 2 期,合併後還是第 2 期、課表一樣'] = async () => {
  const cloud = K.cloudOf();
  const a = student({ cloud, upload: true }, AA, 4), b = student({ cloud }, AA, 4);
  cloud.put('plan', a.store.get('plan'));
  eq((await a.D.newTerm(1, NOW, AA)).ok, true);
  eq(await b.D.newTerm(1, NOW + 5, AA), { ok: false, why: 'moved' });
  eq([b.store.get('plan').term, J(b.store.get('plan')) === J(a.store.get('plan')), cloud.get('plan').term], [2, true, 2]);
  const off = K.cloudOf();
  off.ok = false;
  const c = student({ cloud: off }, AA, 4), d = student({ cloud: off }, AA, 4);
  eq([(await c.D.newTerm(1, NOW, AA)).ok, (await d.D.newTerm(1, NOW + 60, AA)).ok], [true, true]);
  const m = c.ctx.SYNC_MERGE.plan(c.store.get('plan'), d.store.get('plan'), Date.now());
  eq([c.store.get('plan').term, d.store.get('plan').term, m.ok, m.v.term], [2, 2, true, 2]);
  c.store.set('plan', m.v); d.store.set('plan', m.v);
  const f = await c.D.packs({ lite: true });
  const ids = (e) => [2, 3, 4, 5, 6, 7, 8].map((no) => J(e.P.compose(f.packs, e.D.levels(), no).lessonId));
  eq(ids(c), ids(d));
};

T['上課頁釘住期數:開頁後另一台換了課表,這台正在上的那一堂照舊寫回上一期;還沒開始的堂不能在上一期開(term_moved)'] = async () => {
  const e = student({}, AA, 4);
  const f = await e.D.packs({ lite: true });
  const l5 = e.P.compose(f.packs, TT, 5);
  e.store.set(e.P.lessonKey(1, 5), K.plain(e.P.newState(l5, NOW - 600)));
  eq(e.D.pinTerm(), 1);
  e.store.set('plan', e.ctx.LESSON_PLAN.nextTerm(e.store.get('plan'), { table: AA, packVersions: {}, today: e.P.dayOf(NOW), nowMs: NOW * 1000 }));
  eq(e.D.term(), 1, '釘住');
  e.D.record(5, l5, []);
  const s = await e.D.segment(5, l5, l5.segments[0].slot, 'done', NOW);
  eq([s.seg[l5.segments[0].slot].st, !!e.store.get('les_t1_05'), e.store.get('les_t2_05', null)], ['done', true, null]);
  const l6 = e.P.compose(f.packs, TT, 6);
  let code = null;
  try { await e.D.start(6, l6, NOW, 'class-a', K.plain(e.P.newState(l6, NOW))); } catch (x) { code = x.code; }
  eq([code, e.store.get('les_t1_06', null), e.store.get('les_t2_06', null), e.store.get('plan').term], ['term_moved', null, null, 2]);
  eq(e.D.pinTerm(), 2, '重新開頁釘到新一期');
  ['js/lesson-personal.js', 'js/lesson-test.js', 'js/lesson.js'].forEach((file) => assert.ok(/typeof D\.term === 'function'/.test(K.read(file)), file + ' 的進度鍵要用釘住的期數'));
};

T['每日堂數跨期合算:上一期今天開過 1 堂 → 新一期第 1 堂可以開、上完後第 2 堂明天;開過 2 堂 → 第 1 堂明天;新帳號進階一天 1 堂;同一天換兩次也算;第 1 期跟以前一樣'] = async () => {
  const today = (e, no) => e.store.set(e.P.lessonKey(1, no), done(TT, no, NOW - 3600 * (5 - no)));
  const one = student({}, AA, 3); today(one, 3);
  await one.D.newTerm(1, NOW, AA);
  eq([one.D.unlockOpt(AA), (await unlockOf(one)).lessons[0].status], [{ dailyMax: 1, termWait: true, startedElsewhere: 1 }, 'daily_limit']);
  one.store.set('levels', TT); one.store.set('plan', Object.assign({}, one.store.get('plan'), { packs: { listening: packOf('threshold'), reading: packOf('threshold') } }));
  eq([one.D.unlockOpt(TT), (await unlockOf(one)).lessons[0].status], [{ startedElsewhere: 1 }, 'open'], '新課表沒有進階:一天 2 堂、跨期合算');
  const f = await one.D.packs({ lite: true });
  one.store.set(one.P.lessonKey(2, 1), finished(one, f.packs, AA, 1, NOW - 60));
  eq((await unlockOf(one)).lessons[1].status, 'daily_limit');
  const two = student({}, AA, 4); today(two, 3); today(two, 4);
  await two.D.newTerm(1, NOW, AA);
  eq((await unlockOf(two)).lessons[0].status, 'daily_limit');
  const fresh = student({}, AA, 3); today(fresh, 3);
  fresh.ctx.CLOUD.user.created_at = new Date((NOW - 3 * DAY) * 1000).toISOString();
  await fresh.D.newTerm(1, NOW, AA);
  eq([fresh.D.unlockOpt(AA), (await unlockOf(fresh)).lessons[0].status], [{ dailyMax: 1, startedElsewhere: 1 }, 'daily_limit']);
  const twice = student({}, AA, 4); today(twice, 3); today(twice, 4);
  await twice.D.newTerm(1, NOW, AA);
  twice.store.set('levels', TT);
  eq((await twice.D.newTerm(2, NOW + 60, TT)).ok, true);
  eq([twice.store.get('plan').term, twice.D.unlockOpt(TT), (await unlockOf(twice)).lessons[0].status], [3, { startedElsewhere: 2 }, 'daily_limit']);
  const first = student({}, AA, 3); today(first, 3);
  first.ctx.CLOUD.user.created_at = new Date((NOW - 3 * DAY) * 1000).toISOString();
  eq([first.D.unlockOpt(TT), first.D.unlockOpt(AA), student({}, AA, 2).D.unlockOpt(AA)], [{}, { dailyMax: 1 }, {}], '第 1 期跟以前一樣');
};

T['換到進階課表後 7 天內一天 1 堂(termWait,上課頁的說明用換課表那一句);滿 7 天恢復 2 堂;換到門檻不限;新帳號照舊用註冊那一句'] = async () => {
  const e = student({}, AA, 4);
  await e.D.newTerm(1, NOW, AA);
  eq(e.D.unlockOpt(AA), { dailyMax: 1, termWait: true });
  const f = await e.D.packs({ lite: true });
  e.store.set(e.P.lessonKey(2, 1), finished(e, f.packs, AA, 1, NOW - 60));
  eq((await unlockOf(e)).lessons[1].status, 'daily_limit');
  e.clock.set(NOW + 7 * DAY + 60);
  eq(e.D.unlockOpt(AA), {}, '滿 7 天');
  const down = student({}, TT, 2, 'advanced');
  await down.D.newTerm(1, NOW, TT);
  eq(down.D.unlockOpt(TT), {}, '換到門檻');
  const young = student({}, AA, 4);
  young.ctx.CLOUD.user.created_at = new Date((NOW - 3 * DAY) * 1000).toISOString();
  await young.D.newTerm(1, NOW, AA);
  eq(young.D.unlockOpt(AA), { dailyMax: 1 }, '新帳號');
  assert.ok(/termWait \? C\.TERM_TEXT\.limitTerm : T\.empty\.limitNew/.test(K.read('js/lesson.js')), '上課頁的說明');
  eq(e.C.TERM_TEXT.limitTerm, '換課表滿 7 天後，每天可以上 2 堂');
};

T['換課表當天換到另一台:之前各期的開堂紀錄記在 plan(previous.startedAt),另一台本機沒有那幾堂也照樣算進今天;只帶換課表前後 36 小時內的、最多 4 個'] = async () => {
  const cloud = K.cloudOf();
  const a = student({ cloud, upload: true }, TT, 2, 'advanced');
  [1, 2].forEach((no) => a.store.set(a.P.lessonKey(1, no), done(AA, no, NOW - 3600 * (3 - no))));
  a.store.set('levels', TT);
  eq((await a.D.newTerm(1, NOW, TT)).ok, true);
  eq([a.store.get('plan').previous.startedAt, 'started' in a.store.get('plan').previous], [[[1, 1, NOW - 7200], [1, 2, NOW - 3600]], false]);
  const b = student({ cloud }, TT, 0);
  b.store.set('plan', a.store.get('plan'));
  eq([b.D.unlockOpt(TT), (await unlockOf(b)).lessons[0].status], [{ startedElsewhere: 2 }, 'daily_limit']);
  b.store.set(b.P.lessonKey(1, 2), done(AA, 2, NOW - 3600));
  eq(b.D.unlockOpt(TT), { startedElsewhere: 2 }, '本機也有的那一堂不重複算');
  b.clock.set(NOW + DAY);
  eq(b.D.unlockOpt(TT), {}, '隔天不算');
  const twice = student({}, AA, 4);
  twice.store.set(twice.P.lessonKey(1, 4), done(TT, 4, NOW - 600));
  await twice.D.newTerm(1, NOW, AA);
  twice.store.mem.delete(twice.P.lessonKey(1, 4));   // 第二次在另一台換:本機沒有第 1 期今天那一堂
  twice.store.set('levels', TT);
  await twice.D.newTerm(2, NOW + 60, TT);
  eq(twice.store.get('plan').previous.startedAt, [[1, 4, NOW - 600]], '同一天換兩次:上一期記的也帶下去');
  const many = student({}, AA, 6);
  [[1, 40], [2, 30], [3, 5], [4, 4], [5, 3], [6, 2]].forEach(([no, h]) => many.store.set(many.P.lessonKey(1, no), done(TT, no, NOW - h * 3600)));
  await many.D.newTerm(1, NOW, AA);
  eq(many.store.get('plan').previous.startedAt, [5, 4, 3, 2].map((h, i) => [1, 3 + i, NOW - h * 3600]), '36 小時外的不帶、最多 4 個');
};

T['兩台時區不同:換課表那一台的「今天」跟另一台不同時,另一台只算自己今天開的堂'] = async () => {
  const H = 3600, day0 = Math.floor(new Date(2026, 10, 25).getTime() / 1000);   // 另一台(B)當地 11/25 0:00
  const cloud = K.cloudOf();
  const a = student({ cloud, upload: true, now: day0 + 7 * H }, TT, 2, 'advanced');
  shiftDay(a, 8);   // A 比 B 晚 8 小時換日:B 前一天 22:00、22:40 開的兩堂跟 B 隔天 7:00 換課表,在 A 是同一天
  [1, 2].forEach((no) => a.store.set(a.P.lessonKey(1, no), done(AA, no, day0 - 2 * H + (no - 1) * 2400)));
  a.store.set('levels', TT);
  eq((await a.D.newTerm(1, day0 + 7 * H, TT)).ok, true);
  eq(a.D.unlockOpt(TT), { startedElsewhere: 2 }, 'A 自己看是同一天');
  const b = student({ cloud, now: day0 + 12 * H }, TT, 0);
  b.store.set('plan', a.store.get('plan'));
  eq([b.D.unlockOpt(TT), (await unlockOf(b)).lessons[0].status], [{}, 'open']);
};

T['同一堂在兩台各開過一次:換課表那一台帶的時間跟後來合併進來的較早時間不同,照期與堂號只算一堂'] = async () => {
  const e = student({}, TT, 2, 'advanced'), key = e.P.lessonKey(1, 3);
  e.store.set(key, done(AA, 3, NOW - 3600));
  eq((await e.D.newTerm(1, NOW, TT)).ok, true);
  eq(e.store.get('plan').previous.startedAt, [[1, 3, NOW - 3600]]);
  e.store.set(key, K.plain(e.ctx.SYNC_MERGE.lesson(e.store.get(key), done(AA, 3, NOW - 7200)).v));
  eq([e.store.get(key).startedAt, e.D.unlockOpt(TT), (await unlockOf(e)).lessons[0].status], [NOW - 7200, { startedElsewhere: 1 }, 'open']);
  e.store.set(e.P.lessonKey(1, 2), done(AA, 2, NOW - 5000));
  eq(e.D.unlockOpt(TT), { startedElsewhere: 2 }, '不同堂照樣各算一堂');
};

T['同一堂另一台幾天前就開過:換課表後合併進來的時間早過兩天,那一堂照早的時間算、不算今天'] = async () => {
  const e = student({}, TT, 2, 'advanced'), key = e.P.lessonKey(1, 3);
  e.store.set(key, done(AA, 3, NOW - 600));
  eq((await e.D.newTerm(1, NOW, TT)).ok, true);
  eq(e.D.unlockOpt(TT), { startedElsewhere: 1 }, '合併前:這一台今天開的算一堂');
  e.store.set(key, K.plain(e.ctx.SYNC_MERGE.lesson(e.store.get(key), done(AA, 3, NOW - 3 * DAY)).v));
  eq([e.store.get(key).startedAt, e.D.unlockOpt(TT), (await unlockOf(e)).lessons[0].status], [NOW - 3 * DAY, {}, 'open']);
};

T['另一台時鐘快:記在未來的開堂紀錄不帶進新一期,今天開的不會被擠掉'] = async () => {
  const e = student({}, AA, 5);
  [[1, -7200], [2, -3600], [3, 30 * 3600], [4, 30 * 3600 + 600], [5, 30 * 3600 + 1200]].forEach(([no, d]) => e.store.set(e.P.lessonKey(1, no), done(TT, no, NOW + d)));
  eq((await e.D.newTerm(1, NOW, AA)).ok, true);
  eq(e.store.get('plan').previous.startedAt, [[1, 1, NOW - 7200], [1, 2, NOW - 3600]]);
};

T['換課表那一台時鐘快:previous.at 在一年後 → 不算 7 天內;在 3 小時後 → 還算'] = async () => {
  const e = student({}, AA, 4);
  await e.D.newTerm(1, NOW, AA);
  const at = (s) => { const p = e.store.get('plan'); e.store.set('plan', Object.assign({}, p, { previous: Object.assign({}, p.previous, { at: new Date((NOW + s) * 1000).toISOString() }) })); };
  at(365 * DAY);
  eq(e.D.unlockOpt(AA), {});
  at(3 * 3600);
  eq(e.D.unlockOpt(AA), { dailyMax: 1, termWait: true });
};

T['previous.startedAt 壞掉(不是陣列、有不是正整數的值、很長):壞的略過、不丟例外;換課表照樣帶乾淨的'] = async () => {
  const e = student({}, TT, 0), t = NOW - 60;
  const base = planOf('threshold', { v: 2, term: 2, previous: { term: 1, packs: planOf('threshold').packs, startDate: '2026-11-01', at: new Date(NOW * 1000).toISOString() } });
  const set = (s) => e.store.set('plan', Object.assign({}, base, { previous: Object.assign({}, base.previous, { startedAt: s }) }));
  const r = (no, s) => [1, no, s], bad = [r(1, String(t)), r(1, t + 0.5), r(1, -t), r(1, 0), r(1, NaN), [0, 1, t], [100, 1, t], r(0, t), r(25, t), r(1.5, t), [1, 1], [t], t, null, {}];
  const cases = [['x', 0], [{ 0: r(1, t) }, 0], [null, 0], [bad.concat([r(1, t)]), 1], [[r(1, t), r(1, t - 5)], 1],
    [new Array(1e5).fill('x').concat([r(1, t), r(2, t - 1)]), 2], [new Array(1e5).fill(r(3, t - 2)).concat([r(1, t)]), 2]];
  const got = [];
  for (const [s, n] of cases) { set(s); const t0 = Date.now(); got.push([J(e.D.unlockOpt(TT)), (await unlockOf(e)).lessons[0].status, Date.now() - t0 < 2000]); }
  eq(got, cases.map(([, n]) => [J(n ? { startedElsewhere: n } : {}), n >= 2 ? 'daily_limit' : 'open', true]));
  set(bad.concat([r(2, t), r(2, t)]));
  e.store.set('levels', AA);
  eq((await e.D.newTerm(2, NOW, AA)).ok, true);
  eq(e.store.get('plan').previous.startedAt, [[1, 2, t]]);
};

T['換課表前先讀雲端的第 1 堂定錨:另一台已經照進階開了第 1 堂 → 不用換(same)'] = async () => {
  const cloud = K.cloudOf();
  const e = student({ cloud }, AA, 0);
  cloud.put(e.P.lessonKey(1, 1), done(AA, 1));
  eq(await e.D.newTerm(1, NOW, AA), { ok: false, why: 'same' });
  eq(e.store.get('plan').term, 1);
};

T['往下:這一期是進階、程度改門檻 → 這一期照進階上完;入口要換門檻,換了從門檻第 1 堂開始'] = async () => {
  const e = student({}, TT, 2, 'advanced');
  eq([e.D.levels(), e.D.switchTarget()], [AA, TT]);
  eq((await e.D.newTerm(1, NOW, TT)).ok, true);
  const f = await e.D.packs({ lite: true });
  eq([e.D.levels(), e.P.compose(f.packs, e.D.levels(), 1).lessonId.reading], [TT, 'threshold-L01']);
};

T['入門與門檻之間(開著):從下一堂起照新程度、同一期,沒有入口'] = async () => {
  const e = student({}, EE, 3);
  eq([e.D.levels(), e.D.switchTarget()], [EE, null]);
  e.store.set('levels', { listening: 'threshold', reading: 'entry' });
  eq([e.D.levels(), e.D.switchTarget()], [{ listening: 'threshold', reading: 'entry' }, null]);
};

T['新一期的前測紀錄、小檢核批次、字表照新一期與新課表;上一期的前測紀錄不動'] = async () => {
  const e = student({}, AA, 4);
  e.store.set('tests_v1', { t1: { pre: { form: 'interim_half', at: 1, parts: {}, items: [] } } });
  await e.D.newTerm(1, NOW, AA);
  e.D.tests({ form: 'interim_half', at: 2, parts: {}, items: [] });
  const ans = [{ key: 'P5.cat:分詞', ok: true, first: true, m: 'p5', id: 'p5-x', sub: null }];
  await e.D.checkpoint(4, ans);
  await e.D.flush();
  const t = e.store.get('tests_v1'), pts = e.store.get('pts', {});
  const bs = [].concat(...Object.keys(pts).map((k) => (pts[k].hits || []).map((h) => h.b)));
  eq([t.t1.pre.at, t.t2.pre.at, bs.indexOf('les_t2_04:cp') > -1, bs.indexOf('les_t1_04:cp') > -1], [1, 2, true, false]);
  const f = await e.D.packs();
  const l = e.P.compose(f.packs, e.D.levels(), 2), c = e.D.ctx(l, NOW);
  eq(c.weekWords(1, 'this_week'), e.C.weekWordsFrom(K.WORDS.advanced)(1, 'this_week'));
};

T['程度調整:換課表那天上一期剛調整過,新一期不算做過(要等新一期第 4 堂後);釘住的期數跟 plan 不同時不做'] = async () => {
  const e = student({}, AA, 4);
  const at = (h) => new Date((NOW - h * 3600) * 1000).toISOString();
  e.store.set('levels', Object.assign({}, AA, { source: { listening: 'calibrate', reading: 'calibrate' },
    history: [{ at: at(30 * 24), listening: 'threshold', reading: 'threshold', reason: 'score' }, { at: at(1), listening: 'advanced', reading: 'advanced', reason: 'calibrate' }] }));
  const p = e.store.get('plan');
  e.store.set('plan', Object.assign({}, p, { startDate: e.P.dayOf(NOW) }));
  eq((await e.D.calibrate(NOW)).done, 'before', '換之前:上一期做過了');
  await e.D.newTerm(1, NOW, AA);
  eq((await e.D.calibrate(NOW)).done, 'wait', '新一期:還不到時候,不是做過了');
  const pin = student({}, AA, 4);
  pin.D.pinTerm();
  pin.store.set('plan', Object.assign({}, pin.store.get('plan'), { term: 2, v: 2 }));
  eq((await pin.D.calibrate(NOW)).done, 'skip');
};

T['檔案:js/lesson-data.js、這支測試不到 800 行'] = () => {
  ['js/lesson-data.js', 'js/lesson.js', 'js/pack-core.js', 'tools/test_lesson_term.js'].forEach((f) => assert.ok(K.read(f).split('\n').length <= 800, f));
};

K.run(T);
