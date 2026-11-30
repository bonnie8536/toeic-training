/* 進階課程開著時的無頭 Chrome 測試:測試伺服器把 js/packs-config.js 的 PACKS_ADVANCED 換成 true、進階包換成開放到第 8 堂的複本、
   課程題索引與設定換成假的(repo 的檔不動);課程題的題文一律是假的(「測試題」)。不撥時鐘(只往後撥日期,避開一天兩堂的限制)。
   課程題索引:預設照公開題庫的分類與難度造一份(題號 l1-zz、l2-zz、p5-zz 開頭),另外 5 題分詞標最難一級;
   --meta <bank-meta-db.js> 改用那個檔的題號與分類(轉檔產出的索引;只讀題號與分類,題文照樣是假的,不寫進 repo)。
   情境:1 還沒開始的進階學生(首頁、課程頁、第 1 堂、第 3 堂整堂、第 4–8 堂、第 9 堂);2 借門檻上到第 5 堂的學生這一期照門檻;
   3 高分學生上進階;4 聽進階讀入門;5 最難一級(有題時選到、沒有時借進階);6 新帳號一天一堂;7 教師後台;8 開過再關。
   用法:node tools/test_lesson_adv_e2e.js [--port <埠,用兩個:伺服器、Chrome 除錯>] [--tmp <Chrome 使用者資料的資料夾>] [--shots <截圖資料夾>] [--meta <索引檔>] [--only <名稱的一段>] */
'use strict';
const fs = require('fs');
const os = require('os');
const vm = require('vm');
const path = require('path');
const assert = require('assert');
const K = require('./lesson_kit.js');
const X = require('./lesson_e2e_kit.js');
const F = require('./fixtures/bank_db/fake_env.js');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
const PORT = Number(opt('--port')) || 9510, DEBUG = PORT + 1;
const SHOTS = opt('--shots') ? path.resolve(opt('--shots')) : null;
const ONLY = opt('--only') || '';
X.configure({ port: PORT, debug: DEBUG, tmp: path.resolve(opt('--tmp') || os.tmpdir()), shots: SHOTS });
const { REPO, J, sleep, DAY_MS, SV, PILOT, user, nowMs, advance, tab, shot, drive, les, noErrors, freshCloud, seedUser, pilotUser } = X;
const AA = K.AA, AE = K.AE, TT = K.TT, HIGH = { listening: 'high', reading: 'high' }, AH = { listening: 'advanced', reading: 'high' };
const TOP = 'D' + 4;
/* 進階字表第 2 週(第 3 堂)的片語 */
const WEEK2 = (() => {
  const w = K.WORDS.advanced, box = {};
  box.window = box;
  vm.runInNewContext(fs.readFileSync(path.join(REPO, 'data/phrases.js'), 'utf8'), box);
  const by = new Map(box.TOEIC.phrases.map((x) => [x.id, x.phrase]));
  return w.words.slice(w.weeks[2].from - 1, w.weeks[2].to).filter((x) => x.kind === 'phrase').map((x) => by.get(x.id));
})();

/* ---------- 假的課程題 ---------- */
const realMeta = (() => { const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(REPO, 'data/bank-meta.js'), 'utf8'), box); return box.window.BANK_META.items; })();
const PREFIX = { '1': 'l1', '2': 'l2', '5': 'p5' };
function fakeMeta() {
  if (opt('--meta')) { const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.resolve(opt('--meta')), 'utf8'), box); return box.window.BANK_META_DB.items; }
  const rows = [];
  ['1', '2', '5'].forEach((p) => realMeta.filter((r) => r.part === p).forEach((r, i) => rows.push(Object.assign({}, r, { id: PREFIX[p] + '-zz' + String(i + 1).padStart(3, '0') }))));
  for (let i = 1; i <= 5; i++) rows.push({ id: 'p5-zztop' + i, part: '5', difficulty: '進階', category: '分詞', level: TOP });
  return rows;
}
const META = fakeMeta();
const TOP_IDS = META.filter((r) => r.level === TOP).map((r) => r.id);
const ITEMS = META.map((r) => Object.assign(F.fakeItem(r.id, r.size), r.difficulty ? { difficulty: r.difficulty } : {}, r.category ? { category: r.category } : {}));
const CONFIG = "window.BANK_CONFIG = Object.freeze({ mediaBase: 'http://127.0.0.1:" + PORT + "/media/', pickDb: true });";
function cloudOn(o) {
  const rows = o && o.noTop ? META.filter((r) => r.level !== TOP) : META;
  SV.bankMeta = 'window.BANK_META_DB = ' + J({ v: 1, items: rows }) + ';';
  SV.bankConfig = CONFIG;
  SV.packsAdvanced = !(o && o.off);
  SV.packAdvanced = K.PACKS_LIVE.advanced;
  return freshCloud(Object.assign({ bank: { items: ITEMS } }, o && o.teachers ? { teachers: o.teachers } : {}));
}

/* ---------- 種子:第 nos 堂已上完(兩天前,照 lv 的課表,真的選題);plan 照第 1 堂的級別 ---------- */
async function seed(c, u, lv, nos, o) {
  const t = Math.floor(nowMs() / 1000) - (o && o.today ? 3600 : 2 * 86400);
  const e = K.env({ bank: true, now: t, advanced: true, packFiles: { 'data/packs/pack_advanced.json': K.PACKS_LIVE.advanced } });
  await e.D.packs();
  for (const no of nos) {
    const lesson = e.P.compose(K.PACKS_LIVE, lv, no), cx = e.D.ctx(lesson, t);
    let s;
    if (lesson.kind === 'test') { const f = await e.D.testForm(cx); s = [0, 1].reduce((a, i) => e.P.freeze(a, i, f[i], t), e.P.newState(lesson, t)); }
    else s = (await e.P.pickFixed(lesson, e.P.newState(lesson, t), cx)).state;
    if (!(o && o.open === no)) s = lesson.segments.reduce((a, x) => e.P.setSegment(a, lesson, x.slot, 'done', t + 600), s);
    c.put(u.id, e.P.lessonKey(1, no), JSON.parse(J(s)), new Date((t + 700) * 1000).toISOString());
  }
  if (o && o.noPlan) return;
  const pk = (x) => 'pack-' + x + '-v1';
  c.put(u.id, 'plan', { v: 1, source: 'self', classId: PILOT, packs: { listening: pk(lv.listening), reading: pk(lv.reading) }, packVersions: {}, startDate: '2026-11-01',
    lessonsPerWeek: null, mainDay: 1, extDay: null, term: 1, postponedWeeks: 0, previous: null, weeklyAskedAt: new Date(nowMs() - 2 * DAY_MS).toISOString(), updatedAt: nowMs() - 2 * DAY_MS });
}
const learner = (c, n, name, lv) => { const u = user(n, name); pilotUser(c, u, lv); return u; };
const bodyText = (p) => p.eval("document.body.innerText.replace(/\\s+/g, ' ')");
/* 開第 no 堂、按「開始」、等到進度出現;回進度 */
async function startLesson(p, no) {
  await p.go('lesson.html?no=' + no, 1200);
  await p.wait("document.querySelector('.lsn-go')", '第 ' + no + ' 堂總覽:' + no);
  await p.click('.lsn-go');
  await p.wait('!!store.get(' + J('les_t1_' + String(no).padStart(2, '0')) + ', null)', '第 ' + no + ' 堂開始');
  return les(p, no);
}
/* 頁面裡把第 no 堂標成上完(每段交卷) */
const markDone = (p, no) => p.eval(`(() => { const k = 'les_t1_${String(no).padStart(2, '0')}', s = store.get(k, null); if (!s) return false;
  const t = s.startedAt + 600; Object.keys(s.seg).forEach((x) => { s.seg[x] = { st: 'done', t0: s.startedAt, t1: t }; }); s.doneAt = t; store.set(k, s); return true; })()`);
const idOf = (s) => [s.lessonId.listening, s.lessonId.reading];

const T = {};
T['1 還沒開始的進階學生:首頁開始第 1 堂;第 1–8 堂都是進階課表;第 3 堂技巧卡、片語字卡、片語檔只載一次;第 9 堂尚未開放'] = async () => {
  const c = cloudOn();
  const u = learner(c, 101, '進階甲', AA);
  const p = await tab(u, { url: 'index.html', net: true, smart: 0.7, mobile: true });
  await p.wait("/開始第 1 堂/.test(document.body.innerText)", '首頁卡開始第 1 堂', 20000);
  await p.go('lessons.html', 1500);
  await shot(p, '01_課程頁');
  const s1 = await startLesson(p, 1);
  assert.deepStrictEqual(idOf(s1), ['advanced-L01', 'advanced-L01']);
  await p.go('lesson.html?no=1', 1200);
  await p.wait("document.querySelector('.lsn-steps')", '第 1 堂總覽');
  await shot(p, '02_第1堂開場');
  await markDone(p, 1);
  await p.eval('LESSON_DATA.askWeekly(), true');   // 每週上幾堂:之後再選
  await advance(DAY_MS);
  const s2 = await startLesson(p, 2);
  await markDone(p, 2);
  assert.deepStrictEqual(idOf(s2), ['advanced-L02', 'advanced-L02']);
  await advance(DAY_MS);
  p.requests.length = 0;
  const tips = [], cardsHit = [];
  await p.go('lesson.html?no=3', 1200);
  try { await p.wait("document.querySelector('.lsn-steps')", '第 3 堂總覽'); } catch (e) { throw new Error(e.message + ' 畫面:' + (await bodyText(p)).slice(0, 300)); }
  await drive(p, { goOn: true, pace: 60, shots: {
    tip: async (q) => { const h = await q.text('.lsn-tip-h'); tips.push(h); return /分詞/.test(h || '') ? '03_技巧卡' : null; },
    cards: async (q) => { const t = await bodyText(q); if (WEEK2.some((x) => t.indexOf(x) > -1)) cardsHit.push(1); return '04_每週新字'; },
  }, until: (s) => s === 'result' });
  const s3 = await les(p, 3);
  assert.deepStrictEqual(idOf(s3), ['advanced-L03', 'advanced-L03']);
  assert.ok(s3.doneAt, '第 3 堂上完');
  assert.ok(tips.some((h) => /分詞/.test(h)), '第 3 堂有分詞的技巧卡:' + J(tips));
  assert.ok(cardsHit.length > 0, '第 3 堂的字卡有第 2 週的片語');
  const phr = p.requests.filter((r) => /\/data\/phrases\.js/.test(r)).length;
  assert.strictEqual(phr, 1, '片語檔載了 ' + phr + ' 次');
  const ids = [];
  for (let no = 4; no <= 8; no++) {
    await advance(DAY_MS);
    ids.push(idOf(await startLesson(p, no)).join('/'));
    await markDone(p, no);
  }
  assert.deepStrictEqual(ids, [4, 5, 6, 7, 8].map((n) => 'advanced-L0' + n + '/advanced-L0' + n));
  await p.go('lesson.html?no=9', 1200);
  await p.wait("document.querySelector('.ui-empty-text')", '第 9 堂');
  assert.strictEqual(await p.text('.ui-empty-text'), '第 9 堂尚未開放');
  noErrors(p, '進階甲');
  await p.close();
  return '技巧卡 ' + tips.join('、');
};

T['2 借門檻上到第 5 堂的學生(聽進階讀高分):第 5–8 堂都照門檻,不會前門檻後進階'] = async () => {
  const c = cloudOn();
  const u = learner(c, 102, '借門檻乙', AH);
  await seed(c, u, TT, [1, 2, 3, 4, 5], { open: 5 });
  const p = await tab(u, { url: 'lesson.html?no=5', smart: 0.7 });
  await p.wait("document.querySelector('.lsn-steps')", '第 5 堂總覽');
  const ids = [idOf(await les(p, 5)).join('/')];
  await markDone(p, 5);
  for (let no = 6; no <= 8; no++) { await advance(DAY_MS); ids.push(idOf(await startLesson(p, no)).join('/')); await markDone(p, no); }
  assert.deepStrictEqual(ids, [5, 6, 7, 8].map((n) => 'threshold-L0' + n + '/threshold-L0' + n));
  noErrors(p, '借門檻乙');
  await p.close();
};

T['3 高分學生(還沒開始)上進階課表'] = async () => {
  const c = cloudOn();
  const u = learner(c, 103, '高分丙', HIGH);
  const p = await tab(u, {});
  assert.deepStrictEqual(idOf(await startLesson(p, 1)), ['advanced-L01', 'advanced-L01']);
  noErrors(p, '高分丙');
  await p.close();
};

T['4 聽進階讀入門:第 3 堂拼得出、60 分,聽力段跟進階、閱讀段跟入門'] = async () => {
  const c = cloudOn();
  const u = learner(c, 104, '聽進讀入丁', AE);
  await seed(c, u, AE, [1, 2]);
  const p = await tab(u, {});
  const s = await startLesson(p, 3);
  assert.deepStrictEqual(idOf(s), ['advanced-L03', 'entry-L03']);
  const min = await p.eval('LESSON_DATA.packs().then((f) => PACK_CORE.compose(f.packs, LESSON_DATA.levels(), 3).segments.reduce((a, x) => a + x.minutes, 0))');
  assert.strictEqual(min, 60);
  noErrors(p, '聽進讀入丁');
  await p.close();
};

T['5 最難一級:有標最難一級的課程題時第 3 堂選得到;拿掉之後那一份借進階難度的題'] = async () => {
  if (!TOP_IDS.length) return 'SKIP 索引沒有最難一級的題(--meta 的檔)';
  const c = cloudOn();
  const u = learner(c, 105, '最難戊', AA);
  await seed(c, u, AA, [1, 2]);
  const p = await tab(u, {});
  const s = await startLesson(p, 3);
  const all = [].concat(...Object.keys(s.pk).map((k) => s.pk[k].ids || []));
  assert.ok(all.some((id) => TOP_IDS.indexOf(id) > -1), '選到最難一級的題');
  await p.close();
  const c2 = cloudOn({ noTop: true });
  const v = learner(c2, 106, '最難己', AA);
  await seed(c2, v, AA, [1, 2]);
  const q = await tab(v, {});
  const s2 = await startLesson(q, 3);
  const all2 = [].concat(...Object.keys(s2.pk).map((k) => s2.pk[k].ids || []));
  assert.ok(all2.every((id) => TOP_IDS.indexOf(id) < 0), '沒有最難一級的題');
  const lesson = await q.eval('LESSON_DATA.packs().then((f) => PACK_CORE.compose(f.packs, LESSON_DATA.levels(), 3))');
  const short = lesson.segments.flatMap((x) => x.blocks || []).filter((b) => /^p[1-5]$/.test(b.module) && s2.pk[b.idx] && s2.pk[b.idx].ids.length < b.count);
  assert.deepStrictEqual(short.map((b) => b.blockId), [], '題庫區塊都選滿');
  noErrors(q, '最難己');
  await q.close();
};

T['6 新帳號(註冊 3 天)的進階學生:今天上過第 1 堂,第 2 堂明天開放,並寫註冊滿 7 天後每天可以上 2 堂'] = async () => {
  const c = cloudOn();
  const u = Object.assign(learner(c, 107, '新帳號庚', AA), { created_at: new Date(nowMs() - 3 * DAY_MS).toISOString() });
  await seed(c, u, AA, [1], { today: true });
  const p = await tab(u, { url: 'lesson.html?no=2', mobile: true });
  await p.wait("document.querySelector('.ui-empty-text')", '第 2 堂');
  assert.deepStrictEqual([await p.text('.ui-empty-text'), await p.text('.ui-empty-note')], ['第 2 堂明天開放', '註冊滿 7 天後，每天可以上 2 堂']);
  assert.strictEqual(await p.eval("document.querySelector('.ui-empty-text').nextElementSibling.className"), 'ui-empty-note', '說明接在標題下面');
  await shot(p, '06_新帳號一天一堂');
  /* 首頁卡與課程總覽也照一天一堂:首頁卡第 2 堂是「明天開放」、不出「開始第 2 堂」;課程總覽第 2 堂那一列是「未開放」、不能點(跟一天兩堂上滿時同一種列) */
  const second = async (q) => {
    await q.go('index.html', 1200);
    await q.wait("/明天開放|開始第 2 堂/.test((document.querySelector('.lsn-home') || {}).innerText || '')", '首頁卡第 2 堂', 20000);
    const home = await q.eval("[[...document.querySelectorAll('.lsn-home .mock-tag')].map((x) => x.textContent), !!document.querySelector('.lsn-home-go')]");
    await q.go('lessons.html', 1200);
    await q.wait("document.querySelectorAll('.lsn-row').length > 1 && !/^\\s*$/.test(document.querySelectorAll('.lsn-row')[1].querySelector('.lsn-row-st').textContent)", '課程總覽第 2 堂', 20000);
    return home.concat(await q.eval("(() => { const r = document.querySelectorAll('.lsn-row')[1]; return [r.querySelector('.lsn-row-st').textContent, r.tagName === 'A']; })()"));
  };
  assert.deepStrictEqual(await second(p), [['明天開放'], false, '未開放', false], '新帳號的首頁卡與課程總覽');
  const old = Object.assign(learner(c, 108, '舊帳號辛', AA), { created_at: new Date(nowMs() - 30 * DAY_MS).toISOString() });
  await seed(c, old, AA, [1], { today: true });
  const q = await tab(old, {});
  const oldHome = await second(q);
  assert.deepStrictEqual([oldHome[1], oldHome[2], oldHome[3]], [true, '未開始', true],'舊帳號的首頁卡與課程總覽照常開第 2 堂:' + J(oldHome));
  assert.deepStrictEqual(idOf(await startLesson(q, 2)), ['advanced-L02', 'advanced-L02']);
  noErrors(p, '新帳號'); noErrors(q, '舊帳號');
  await p.close(); await q.close();
};

T['7 教師後台:上進階課表的學生寫「第 n 堂　進階」,借門檻的照舊「第 n 堂」'] = async () => {
  const t = user(110, '老師');
  const c = cloudOn({ teachers: [t.id] });
  const a = learner(c, 111, '進階甲', AA), b = learner(c, 112, '借門檻乙', AH);
  await seed(c, a, AA, [1, 2]);
  await seed(c, b, TT, [1, 2, 3, 4]);
  const p = await tab(t, { url: 'admin.html', mobile: true });
  await p.wait("document.querySelector('.cat-table')", '學生表', 20000);
  const vals = await p.eval("[...document.querySelectorAll('.cat-table tr')].slice(1).filter((tr) => !tr.querySelector('td[colspan]')).map((tr) => tr.children[4].textContent).sort()");
  assert.deepStrictEqual(vals, ['第 3 堂　進階', '第 5 堂']);
  /* 手機寬時表格在自己的框裡橫向捲動:截圖前捲到「目前堂號」那一欄 */
  await shot(p, '05_教師後台', { before: () => p.eval("(() => { const th = document.querySelectorAll('.cat-table tr:first-child th')[4]; let box = th; while (box && box.scrollWidth <= box.clientWidth) box = box.parentElement; if (box && th) box.scrollLeft = th.offsetLeft - 8; return true; })()") });
  noErrors(p, '老師');
  await p.close();
};

T['8 開過再關:錨是進階的學生第 4 堂照樣是進階;還沒開始的新學生上門檻'] = async () => {
  const c = cloudOn({ off: true });
  const u = learner(c, 113, '開過甲', AA);
  await seed(c, u, AA, [1, 2, 3]);
  const p = await tab(u, {});
  assert.deepStrictEqual(idOf(await startLesson(p, 4)), ['advanced-L04', 'advanced-L04']);
  const v = learner(c, 114, '新來乙', AA);
  const q = await tab(v, {});
  assert.deepStrictEqual(idOf(await startLesson(q, 1)), ['threshold-L01', 'threshold-L01']);
  noErrors(p, '開過甲'); noErrors(q, '新來乙');
  await p.close(); await q.close();
};

async function main() {
  let pass = 0, n = 0;
  try {
    await X.start();
    for (const name of Object.keys(T)) {
      if (ONLY && name.indexOf(ONLY) < 0) continue;
      n++;
      try { const d = await T[name](); pass++; console.info('PASS ' + name + (d ? '  →  ' + d : '')); } catch (e) {
        console.info('FAIL ' + name + '  →  ' + String(e && e.stack ? e.stack : e).replace(/\s+/g, ' ').slice(0, 1200));
        await X.closeAll();
      }
    }
  } finally {
    SV.packsAdvanced = null; SV.packAdvanced = null; SV.bankMeta = null; SV.bankConfig = null;
    await X.stop();
  }
  console.info(pass + ' / ' + n + ' 通過');
  process.exit(pass === n ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
