/* 課程頁的讀寫:讀學習包與字表、查試行班(這個分頁的 sessionStorage 鍵 lsn_pilot)、讀每堂進度、建立進度與學習計畫 plan(含補凍結)、
   組選題的 ctx(含之後兩次小檢核的預留題)、凍結、記作答、段的狀態、pts／rvq／tests_v1 的排隊寫入、syncPractice、作答前的紀錄快照、個人段試排、
   前測的最後畫面時間(sessionStorage 鍵 lsn_clock)、每週堂數(plan)、第 4 堂後的程度調整(levels)、前測的第一次作答(交給 ESTIMATE_STORE 寫 fa_v1)、
   程度檢測要避開的課程預留題。
   課程頁的檔裡只有這一支寫 store、讀寫 sessionStorage;進度鍵一律經過 js/pack-core.js 的 loadLesson、saveLesson、saveLessonLocal(先合併雲端那一份)。
   載入時不依賴其他檔:LESSON_CORE、PACK_CORE、LESSON_RULES、BANK、LESSON_PLAN、ONBOARD_CORE、CLASSES、CLOUD、store 都在函式裡才用,首頁可以只載 lesson-core.js 與這一支就判定試行班。
   sessionStorage 的兩個鍵不是 tr_ 開頭,搬家不管;讀寫不到就當沒有(重查班級、退回用最後作答時間)。
   時間:now 是 epoch 秒;作答紀錄、學習記錄的 t 是毫秒。today 是這台的當地日期(PACK_CORE.dayOf)。 */
(function (root) {
  'use strict';
  const FILE = { LESSON_CORE: 'js/lesson-core.js', PACK_CORE: 'js/pack-core.js', LESSON_RULES: 'js/lesson-rules.js', BANK: 'js/bank.js', LESSON_PLAN: 'js/lesson-plan.js' };
  function need(name) {
    const x = root[name];
    if (!x) throw new Error('要先載入 ' + FILE[name]);
    return x;
  }
  const core = () => need('LESSON_CORE');
  const pack = () => need('PACK_CORE');
  const rules = () => need('LESSON_RULES');
  const nowSec = () => Math.floor(Date.now() / 1000);
  const isPlain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  function hasStore() { return typeof store !== 'undefined' && store && typeof store.get === 'function'; }   // js/common.js 的 store

  /* ---------- 學習包、字表、小檢核清單(同一頁只讀一次;讀不到不記,下次重讀) ---------- */
  const SRC = {
    pack: { entry: 'data/packs/pack_entry.json', threshold: 'data/packs/pack_threshold.json', advanced: 'data/packs/pack_advanced.json' },
    words: { entry: 'data/packs/words_entry.json', threshold: 'data/packs/words_threshold.json', advanced: 'data/packs/words_advanced.json' },
    pool: 'data/packs/checkpoint_pool.json',
    phrases: 'data/phrases.js',
  };
  /* 進階課程的開關(js/packs-config.js 的 PACKS_ADVANCED);函式裡才讀 */
  const advOn = () => root.PACKS_ADVANCED === true;
  const files = new Map();
  const mem = { packs: null, words: {}, pool: null };
  function getJson(url) {
    if (files.has(url)) return files.get(url);
    const p = Promise.resolve().then(() => root.fetch(url)).then((r) => {
      if (!r || !r.ok) throw Object.assign(new Error('讀不到 ' + url), { status: r ? r.status : 0 });
      return r.json();
    }).catch((e) => {
      files.delete(url);
      console.error(url, e && e.status !== undefined ? e.status : e);
      throw e;
    });
    files.set(url, p);
    return p;
  }
  /* 回 { packs: { entry, threshold }, words: { entry, threshold }, pool };opt.lite 只讀學習包(首頁、總覽),words、pool 是 null。
     進階課程開著、或這一期的錨有進階(開過再關的學生照原課表上完)時,packs、words 多一個 advanced(多讀進階包與進階字表) */
  async function packs(opt) {
    const adv = advOn() || anchorHas('advanced');
    const [entry, threshold, advanced] = await Promise.all([getJson(SRC.pack.entry), getJson(SRC.pack.threshold)].concat(adv ? [getJson(SRC.pack.advanced)] : []));
    mem.packs = adv ? { entry, threshold, advanced } : { entry, threshold };
    if (opt && opt.lite) return { packs: mem.packs, words: null, pool: null };
    const [we, wt, pool, wa] = await Promise.all([getJson(SRC.words.entry), getJson(SRC.words.threshold), getJson(SRC.pool)].concat(adv ? [getJson(SRC.words.advanced)] : []));
    mem.words = adv ? { entry: we, threshold: wt, advanced: wa } : { entry: we, threshold: wt };
    mem.pool = pool;
    if (adv) await phrasesFor(wa);
    return { packs: mem.packs, words: mem.words, pool };
  }
  /* 字表有片語(kind 'phrase')時載一次 data/phrases.js(只有進階字表有;沒有片語的字表不載,頁面的請求照舊)。
     要在第一次查字之前載完;載不到記 console.error,那幾個片語略過 */
  let phraseRun = null;
  function phrasesFor(file) {
    const has = file && Array.isArray(file.words) && file.words.some((w) => w && w.kind === 'phrase');
    const doc = root.document;
    if (!has || (root.TOEIC && Array.isArray(root.TOEIC.phrases)) || !doc || typeof doc.createElement !== 'function') return Promise.resolve();
    if (!phraseRun) {
      phraseRun = new Promise((resolve) => {
        const s = doc.createElement('script');
        s.src = SRC.phrases;
        s.onload = () => resolve();
        s.onerror = () => { phraseRun = null; console.error('讀不到 ' + SRC.phrases); resolve(); };
        (doc.head || doc.body).append(s);
      });
    }
    return phraseRun;
  }

  /* ---------- 試行班 ---------- */
  const PILOT_KEY = 'lsn_pilot', CLOCK_KEY = 'lsn_clock', PILOT_TIMEOUT_MS = 8000;
  function sGet(k) { try { return root.sessionStorage.getItem(k); } catch (e) { return null; } }
  function sSet(k, v) { try { root.sessionStorage.setItem(k, v); } catch (e) { /* 存不進去:下次開頁重查 */ } }
  function readJson(raw) { try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  /* 帳號:雲端帳號的資料夾(c 開頭),或還沒換資料夾時的 CLOUD.user */
  function accountId() {
    const pid = root.__PROFILE_ID;
    if (typeof pid === 'string' && pid.charAt(0) === 'c') return pid;
    const C = root.CLOUD;
    return C && C.user && typeof C.user.id === 'string' ? 'u' + C.user.id : null;
  }
  function readPlan() { return hasStore() ? store.get('plan', null) : null; }
  function pilotInput(membership) {
    const id = accountId();
    const c = readJson(sGet(PILOT_KEY));
    return {
      ui: root.PACKS_UI, pilotIds: Array.isArray(root.PACKS_PILOT_CLASSES) ? root.PACKS_PILOT_CLASSES : [], signedIn: !!id,
      teacher: !!(root.CLOUD && root.CLOUD.isTeacher), plan: id ? readPlan() : null,
      cached: id && isPlain(c) && c.p === id ? c : null, membership,
    };
  }
  /* 不連網就判得出來的(第 1–7 列與快取);要查班級名單時是 'checking' */
  function pilotNow() { return core().pilotState(pilotInput()); }
  async function listClasses() {
    const K = root.CLASSES;
    if (!K || !K.api || typeof K.api.list !== 'function') return { ok: false };
    let timer = null;
    const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve({ ok: false }), PILOT_TIMEOUT_MS); });
    try { return (await Promise.race([K.api.list(), timeout])) || { ok: false }; } catch (e) { return { ok: false }; } finally { clearTimeout(timer); }
  }
  async function checkPilot() {
    const first = pilotNow();
    if (first.state !== 'checking') return first;
    const C = root.CLOUD;
    if (C && C.ready) { try { await C.ready; } catch (e) { /* 照下面判 */ } }
    const again = pilotNow();                       // 登入、老師身分在 CLOUD.ready 之後才確定
    if (again.state !== 'checking' || (C && C.reloading)) return again;
    const out = core().pilotState(pilotInput(await listClasses()));
    if (out.state === 'pilot' || out.state === 'no') sSet(PILOT_KEY, JSON.stringify({ p: accountId(), s: out.state, c: out.classId }));
    return out;
  }
  let pilotRun = null;
  /* 判定試行班(同一頁同時叫只查一次);查到 pilot 或 no 記在這個分頁工作階段,unknown 不記 */
  function pilot() {
    if (!pilotRun) pilotRun = checkPilot().finally(() => { pilotRun = null; });
    return pilotRun;
  }

  /* ---------- 進度 ---------- */
  function termOf(plan) { return isPlain(plan) && Number.isInteger(plan.term) && plan.term >= 1 && plan.term <= 99 ? plan.term : 1; }
  let pinned = null;   // 上課頁開頁時釘住的期數(pinTerm);課程總覽、首頁不釘
  const curTerm = () => pinned || termOf(readPlan());
  /* 上課頁開頁(與重試)時釘住目前這一期:之後另一台換了課表,這一頁正在上的那一堂照舊寫回這一期。回釘住的期數 */
  function pinTerm() { pinned = termOf(readPlan()); return pinned; }
  /* 上課用的級別(LESSON_CORE.courseLevels:入門、門檻照原級別;進階、高分看這一期的錨與進階課程的開關);沒有起始程度回 null */
  function levels() { return core().courseLevels(store.get('levels', null), { advanced: advOn(), anchor: anchorOf() }); }
  /* 這一期的錨(開期時的課表級別):本期堂號最小、有級別的那份進度(兩台合併取開始早的那份,跟實際上過的課一致);
     沒有進度時看 plan.packs('pack-<級>-v1');都沒有(還沒開期)回 null */
  function anchorOf() {
    if (!hasStore()) return null;
    const st = states(), first = Object.keys(st).map(Number).sort((a, b) => a - b).map((no) => st[no]).filter((s) => isPlain(s) && isPlain(s.levels))[0];
    if (first) return { listening: first.levels.listening, reading: first.levels.reading };
    const plan = readPlan(), p = isPlain(plan) && isPlain(plan.packs) ? plan.packs : null;
    const lv = (x) => { const m = /^pack-([a-z]+)-v\d+$/.exec(String(x || '')); return m ? m[1] : null; };
    return p && lv(p.listening) && lv(p.reading) ? { listening: lv(p.listening), reading: lv(p.reading) } : null;
  }
  function anchorHas(level) {
    const a = anchorOf();
    return !!a && (a.listening === level || a.reading === level);
  }
  /* 新帳號(註冊未滿 7 天,跟伺服器的每日上限同一個時間 CLOUD.user.created_at)的進階學生一天只開一堂:
     課程題的每日上限是新帳號比較少;進階課程開著、課表任一科是進階時回 { dailyMax: 1 }(給 PACK_CORE.unlockState),其他回 {}。
     換到有進階的課表後 7 天內也一天一堂(上一期剛做過的題庫題 14 天內不選,新一期前幾堂多取課程題),回 { dailyMax: 1, termWait: true } */
  function unlockOpt(lv) {
    const C = root.CLOUD, at = C && C.user ? Date.parse(C.user.created_at) : NaN, prev = previousOf();
    const adv = advOn() && isPlain(lv) && (lv.listening === 'advanced' || lv.reading === 'advanced');
    const young = Number.isFinite(at) && Date.now() - at < 7 * 864e5, moved = !!prev && Math.abs(Date.now() - Date.parse(prev.at)) < 7 * 864e5;   // 換的那一台時鐘快、at 在未來也照差距算
    const base = adv && young ? { dailyMax: 1 } : adv && moved ? { dailyMax: 1, termWait: true } : {};
    const n = elsewhereToday();
    return n ? Object.assign({}, base, { startedElsewhere: n }) : base;
  }
  /* 這一期是換課表開的:plan.previous(at 是換的時間);第 1 期、舊格式回 null */
  function previousOf() {
    const p = readPlan(), x = isPlain(p) && termOf(p) > 1 && isPlain(p.previous) ? p.previous : null;
    return x && Number.isFinite(Date.parse(x.at)) ? x : null;
  }
  /* 本機比 term 早的各期開堂紀錄 [期, 堂號, 開堂時間(epoch 秒)] */
  function earlierStarts(term) {
    const out = [];
    for (let t = 1; t < term; t++) for (let no = 1; no <= 24; no++) { const s = localLesson(t, no); if (isPlain(s) && Number.isInteger(s.startedAt)) out.push([t, no, s.startedAt]); }
    return out;
  }
  /* 換課表的那一台帶過來的開堂紀錄(plan.previous.startedAt,跟 plan 一起同步;壞的值略過) */
  const carried = () => { const x = previousOf(); return need('LESSON_PLAN').startTimes(x && x.startedAt); };
  /* 比目前小的各期今天開過幾堂(本機近兩天的進度與 plan 帶的聯集,同一期同一堂只算一次、取早的開堂時間;用這一台的日期;PACK_CORE.unlockState 的 startedElsewhere)。第 1 期是 0 */
  function elsewhereToday() {
    const term = curTerm();
    if (term < 2 || !hasStore()) return 0;
    const P = pack(), now = nowSec(), today = P.dayOf(now), c = carried(), ks = new Set(c.map((x) => x[0] * 100 + x[1]));
    const mine = earlierStarts(term).filter((x) => Math.abs(x[2] - now) <= 2 * 86400 || ks.has(x[0] * 100 + x[1]));   // plan 帶的那幾堂,本機的時間再早也拿來比(取早的)
    return need('LESSON_PLAN').startTimes(mine.concat(c), 64).filter((x) => P.dayOf(x[2]) === today).length;
  }
  /* 換裝置:有 plan、本機還沒有本期任何進度時,先合併雲端的第 1 堂再決定上課的級別(錨照第 1 堂的進度,不只看 plan)。
     只在進階課程開著時讀雲端;關著不讀 */
  async function anchorSync() {
    if (!advOn() || !hasStore() || !isPlain(readPlan()) || Object.keys(states()).length) return;
    try { await pack().loadLesson(curTerm(), 1); } catch (e) { console.warn('讀不到雲端的第 1 堂，照本機的課表：', e); }
  }
  function localLesson(term, no) {
    const lessonKey = pack().lessonKey;
    return store.get(lessonKey(term, no), null);
  }
  /* 本機的 24 堂進度 { 堂號: 進度 }(沒有進度的堂不放) */
  function states() {
    const term = curTerm(), out = {};
    for (let no = 1; no <= 24; no++) { const s = localLesson(term, no); if (s) out[no] = s; }
    return out;
  }
  /* 開堂:本機與雲端合併 → { state, cloudRead } */
  function open(no) { return pack().loadLesson(curTerm(), no); }
  function warnOver(r, no) { if (r && r.over) console.warn('第 ' + no + ' 堂的進度超過 5 KB：', r.trimmed); }
  /* 補凍結:s 沒有就用選題那份;s 已經有(另一台先開了)就保留它的 startedAt 與已凍結的格,只補沒有的格 */
  function fillFrozen(s, picked, now) {
    if (!picked) throw new TypeError('要給選題的結果');
    if (!s) return picked;
    const P = pack();
    return Object.keys(picked.pk || {}).reduce((acc, k) => {
      if (acc.pk && acc.pk[k]) return acc;
      const e = picked.pk[k], extra = Object.assign({}, e);
      delete extra.at; delete extra.ids;
      return P.freeze(acc, Number(k), e.ids || [], now, extra);
    }, s);
  }
  function planOf(lesson, classId, now) {
    const lv = lesson.levels, pv = lesson.packVersion;
    return {
      v: 1, source: 'self', classId: classId || null,
      packs: { listening: 'pack-' + lv.listening + '-v1', reading: 'pack-' + lv.reading + '-v1' },
      packVersions: { listening: pv.listening, reading: pv.reading },
      startDate: pack().dayOf(now), lessonsPerWeek: null, mainDay: new Date(now * 1000).getDay(), extDay: null,
      term: 1, postponedWeeks: 0, previous: null, perWeek: [], weeklyAskedAt: null, updatedAt: Date.now(),
    };
  }
  /* 按「開始」:建立進度與凍結選題同一次寫(picked 是選題後的進度,選題丟錯時什麼都沒寫);第 1 堂同一次把聽力測驗設成作答中,
     沒有 plan 時寫一次 plan。回寫出的進度 */
  async function start(no, lesson, now, classId, picked) {
    const P = pack();
    if (pinned && pinned !== termOf(readPlan()) && !localLesson(pinned, no)) throw Object.assign(new Error('另一台換了課表'), { code: 'term_moved' });
    const r = await P.saveLesson(curTerm(), no, (s) => {
      const st = fillFrozen(s, picked, now);
      const seg = st.seg && st.seg.test_listening;
      return lesson.kind === 'test' && seg && seg.st === 'todo' ? P.setSegment(st, lesson, 'test_listening', 'doing', now) : st;
    }, { lesson });
    warnOver(r, no);
    if (no === 1 && !readPlan()) { store.set('plan', planOf(lesson, classId, now)); if (pinned) pinTerm(); }
    return r.state;
  }

  /* 個人段(回顧 80–84、弱點補練 85–89、前測檢討 90–97)的選題寫進進度:range = [起, 迄)。
     整段取先凍結的那一份:另一台已經凍結了這一段的任一格就用它的,不拼接;沒有才把 picked 在這一段的格補進去 */
  function takePersonal(s, picked, range) {
    if (!s) return picked;
    const inRange = (k) => Number(k) >= range[0] && Number(k) < range[1];
    if (Object.keys(s.pk || {}).some(inRange)) return s;
    const pk = Object.assign({}, s.pk);
    Object.keys(picked.pk || {}).filter(inRange).forEach((k) => { pk[k] = picked.pk[k]; });
    return Object.assign({}, s, { pk });
  }
  async function freeze(no, lesson, picked, range) {
    if (!picked || !Array.isArray(range) || range.length !== 2) throw new TypeError('要給選題的結果與區塊範圍');
    const r = await pack().saveLesson(curTerm(), no, (s) => takePersonal(s, picked, range), { lesson });
    warnOver(r, no);
    return r.state;
  }

  /* ---------- 選題 ---------- */
  const REC = {
    1: () => store.get('listen_p1', {}), 2: () => store.get('listen_p2', {}), 3: () => store.get('listen_p3', {}), 4: () => store.get('listen_p4', {}),
    5: () => store.get('drill_p5', {}), 6: () => store.get('drill_p6', {}), 7: () => store.get('drill_p7', {}),
  };
  /* 練習引擎寫的作答紀錄(drill_p*、listen_p*):即時回合補回只能看這些(模擬考在別的分頁剛交卷的不算這一回合的作答) */
  function roundRecords() {
    const out = {};
    Object.keys(REC).forEach((p) => { const v = REC[p](); out[p] = isPlain(v) ? v : {}; });
    return out;
  }
  /* 模擬考作答過的題(js/mock.js 交卷時寫):{ 題目 key: 交卷時間(毫秒) } */
  function mockSeen() {
    const v = hasStore() ? store.get('mock_seen', null) : null;
    return isPlain(v) ? v : {};
  }
  /* 程度檢測(placement_v1)作答過的題:做完(end 有值)的那幾次,有選答案的題 { 題目 key: { ok, t } },t 是那一次的結束時間(毫秒),
     同一題取 t 大的。沒選的、還沒做完的不算;形狀不對當沒有 */
  function placementSeen() {
    const v = hasStore() ? store.get('placement_v1', null) : null, out = {};
    (isPlain(v) && Array.isArray(v.runs) ? v.runs : []).forEach((r) => {
      const t = isPlain(r) && typeof r.end === 'string' ? Date.parse(r.end) : NaN;
      if (!Number.isFinite(t) || !Array.isArray(r.items)) return;
      r.items.forEach((it) => {
        if (!Array.isArray(it) || typeof it[1] !== 'string' || !it[1] || !Number.isInteger(it[2])) return;
        if (!Object.prototype.hasOwnProperty.call(out, it[1]) || out[it[1]].t < t) out[it[1]] = { ok: !!it[3], t };
      });
    });
    return out;
  }
  /* 課程以外作答過的題(模擬考、程度檢測):{ 題目 key: 毫秒 },兩邊都有取大的 */
  function outsideSeen() {
    const out = Object.assign({}, mockSeen()), pl = placementSeen();
    Object.keys(pl).forEach((k) => { if (!(Number(out[k]) >= pl[k].t)) out[k] = pl[k].t; });
    return out;
  }
  /* 選題用的作答紀錄(新物件):每個 Part 先放模擬考作答過的題 { ok, t }(mock_wrong 同一題答錯而且時間不比它舊時 ok 是 false),
     再疊程度檢測作答過的題(t 新的贏),最後用練習紀錄蓋上去(兩邊都有取 t 大的)。課程以外做過的題因此在課程裡算做過:
     小檢核不選、練習排在後面、14 天內做過照放寬規則 */
  function practiceRecords() {
    const round = roundRecords(), seen = mockSeen(), wrong = store.get('mock_wrong', null), pl = placementSeen(), out = {};
    const partOf = (k) => core().partOfId(k.split(':')[0]);
    Object.keys(round).forEach((p) => { out[p] = {}; });
    Object.keys(seen).forEach((k) => {
      const t = Number(seen[k]), p = partOf(k), w = isPlain(wrong) ? wrong[k] : null;
      if (p && out[p] && Number.isFinite(t)) out[p][k] = { ok: !(isPlain(w) && w.ok === false && Number(w.t) >= t), t };
    });
    Object.keys(pl).forEach((k) => {
      const p = partOf(k), m = p && out[p] ? out[p][k] : null;
      if (p && out[p] && !(m && m.t >= pl[k].t)) out[p][k] = pl[k];
    });
    Object.keys(round).forEach((p) => Object.keys(round[p]).forEach((k) => {
      const r = round[p][k], m = out[p][k];
      if (!m || !(m.t > Number(r && r.t))) out[p][k] = r;
    }));
    return out;
  }
  /* 本期前測的全部題(tests_v1 的 items,加上第 1 堂凍結的前測題) */
  function pretestIds() {
    const term = curTerm();
    const t = store.get('tests_v1', null), pre = isPlain(t) && isPlain(t['t' + term]) ? t['t' + term].pre : null;
    const ids = isPlain(pre) && Array.isArray(pre.items) ? pre.items.map((x) => x && x[0]) : [];
    const s = localLesson(term, 1);
    [0, 1].forEach((i) => { const e = s && s.pk ? s.pk[i] : null; (e && Array.isArray(e.ids) ? e.ids : []).forEach((id) => ids.push(id)); });
    return ids.filter((id, i) => typeof id === 'string' && ids.indexOf(id) === i);
  }
  /* 14 天內做過的題(題組取組 id),加上前測的題 */
  function seenIds(records, nowMs, testIds) {
    const from = nowMs - 14 * 864e5, out = new Set(testIds);
    Object.keys(records).forEach((p) => Object.keys(records[p] || {}).forEach((k) => {
      const r = records[p][k];
      if (r && Number(r.t) >= from) out.add(k.split(':')[0]);
    }));
    return Array.from(out);
  }
  /* 之後兩次小檢核的預留題(PACK_CORE.reserveFor,回 { ids, near, far }):有帳號才有,種子用帳號的資料夾名稱(雲端帳號 c 開頭、不含連字號);
     程度檢測做過的題在課程裡算做過、小檢核不選,清單先扣掉這些題(題組取組 id),不然預留到的題小檢核用不到。
     同一頁同一組條件只算一次。算不出來(例如題目索引沒載入)就這次不預留,照原本的選題 */
  const reserves = new Map();
  function reserveOf(lesson) {
    const id = accountId();
    if (!id || !mem.packs || !mem.pool || !Array.isArray(mem.pool.ids)) return undefined;
    const account = id.charAt(0) === 'u' ? 'c' + id.slice(1).replace(/-/g, '') : id;
    const done = new Set(Object.keys(placementSeen()).map((k) => k.split(':')[0]));
    const pool = mem.pool.ids.filter((x) => !done.has(x)), out = mem.pool.ids.filter((x) => done.has(x)).sort();
    const la = advOn();
    const key = [account, lesson.no, lesson.levels.listening, lesson.levels.reading, out.join(','), la].join('|');
    return () => {
      if (!reserves.has(key)) {
        const run = Promise.resolve().then(() => pack().reserveFor(mem.packs, lesson.levels, lesson.no, Object.assign({ account, pool, bank: root.BANK }, la ? { levelAware: true } : {})))
          .catch((e) => { reserves.delete(key); console.warn('預留題算不出來，這次不預留：', e); return []; });
        reserves.set(key, run);
      }
      return reserves.get(key);
    };
  }
  /* 選題的 ctx(要先 await packs() 才有字表與小檢核清單);進階課程開著時多 levelAware(照題目級別選,見 js/pack-core.js) */
  function ctx(lesson, now) {
    const records = practiceRecords(), testIds = pretestIds();
    const words = mem.words[lesson.levels.reading];
    return Object.assign(advOn() ? { levelAware: true } : {}, {
      bank: root.BANK, records, seen: seenIds(records, now * 1000, testIds),
      checkpointPool: mem.pool && Array.isArray(mem.pool.ids) ? mem.pool.ids.filter((id) => testIds.indexOf(id) < 0) : undefined,
      reserve: reserveOf(lesson),
      ear: root.TOEIC && root.TOEIC.ear,
      earRecords: { ear_d: store.get('ear_d', {}) || {}, ear_mp: store.get('ear_mp', {}) || {}, ear_n: store.get('ear_n', {}) || {}, ear_s: store.get('ear_s', {}) || {} },
      weekWords: words ? core().weekWordsFrom(words) : undefined, random: Math.random, now,
    });
  }
  /* 前測組卷:照配額 BANK.pick(不限難度、沒做過的先),Part 1→7 排成兩個 id 陣列 → { 0: 聽力, 1: 閱讀 }。
     先避開下一次小檢核的預留題(c.reserve),不夠才用 */
  async function testForm(c) {
    const B = c.bank || need('BANK'), Q = core().TEST_QUOTA, out = {};
    const hold = await pack().reserved(c);
    for (const slot of ['test_listening', 'test_reading']) {
      const ids = [];
      for (const [part, n] of Q[slot].parts) {
        const spec = { part, order: 'fresh', records: (c.records || {})[part] || {}, random: c.random };
        const got = await B.pick(Object.assign({ n, exclude: hold }, spec));
        if (got.length < n && hold.length) (await B.pick(Object.assign({}, spec, { n: n - got.length, exclude: got }))).forEach((id) => got.push(id));
        got.forEach((id) => ids.push(id));
      }
      out[Q[slot].idx] = ids;
    }
    return out;
  }
  const sameFrozen = (a, b) => JSON.stringify(Object.keys(a.pk || {}).sort()) === JSON.stringify(Object.keys(b.pk || {}).sort());
  /* 開頁補凍結:一般堂 pickFixed 補還沒凍結的;前測(kind 'test')缺 0 或 1 就重新組卷、只補缺的那一格(c.assemble 有給就用它)。沒變不寫 */
  async function fillFixed(no, lesson, state, c) {
    if (!state) return state;
    const P = pack();
    let picked;
    if (lesson.kind === 'test') {
      if (state.pk && state.pk[0] && state.pk[1]) return state;
      const form = await (typeof c.assemble === 'function' ? c.assemble(c) : testForm(c));
      picked = [0, 1].reduce((s, i) => P.freeze(s, i, form[i] || [], c.now), state);
    } else {
      const r = await P.pickFixed(lesson, state, c);
      if (r.need && r.need.length) console.info('選題不夠或放寬過：', r.need);
      picked = r.state;
    }
    if (sameFrozen(picked, state)) return state;
    const out = await P.saveLesson(curTerm(), no, (s) => fillFrozen(s || picked, picked, c.now), { lesson });
    warnOver(out, no);
    return out.state;
  }

  /* ---------- 個人段要的資料(回顧、弱點補練、前測檢討) ---------- */
  const finished = (state, slot) => !!(state && state.seg && state.seg[slot] && (state.seg[slot].st === 'done' || state.seg[slot].st === 'skip'));
  const frozenIn = (state, from, to) => Object.keys((state && state.pk) || {}).map(Number).some((i) => i >= from && i < to);
  /* pts(重算過的)、rvq、tests_v1、題目索引(id → 那一列);讀雲端最久 8 秒 */
  async function inputs(now) {
    const P = pack(), today = P.dayOf(now);
    const [pts, rvq, tests, rows] = await Promise.all([P.loadShared('pts', today), P.loadShared('rvq', today), P.loadShared('tests_v1', today), need('BANK').meta()]);
    return { today, pts, rvq, tests, meta: new Map(rows.map((r) => [r.id, r])) };
  }
  function keyOfEntry(e, meta) {
    const row = meta.get(e.id), keys = row ? rules().keysOfRow(row) : [];
    return keys[e.sub ? e.sub - 1 : 0] || null;
  }
  function secondsOf(e, meta) {
    const R = rules(), S = R.PRACTICE_SECONDS;
    if (!e.k && meta.get(e.id) && meta.get(e.id).db) return Infinity;   // 課程題的錯題重做不排進回顧(個人段只用題庫題)
    if (e.k) { const w = R.bankWhere(e.k), p = w ? w.part : '5'; return S[p] * (R.isGroupKey(e.k) ? 1 : 3); }
    const p = String(e.m || '').replace(/^p/, ''), row = meta.get(e.id);
    return /^[3467]$/.test(p) && row && row.size ? S[p] / row.size : S[p] || 0;
  }
  /* LESSON_RULES.pickReview 的 opt(回呼是同步的,只查題目索引) */
  function reviewOpt(seg, inp) {
    const R = rules();
    return {
      today: inp.today, seconds: seg.minutes * 60, maxUnits: seg.maxUnits || 12,
      secondsOf: (e) => secondsOf(e, inp.meta), keyOf: (e) => keyOfEntry(e, inp.meta), accuracy: (k) => R.accuracyOf(inp.pts[k], inp.today),
      usable: (e) => !!e.k || !(inp.meta.get(e.id) && inp.meta.get(e.id).db),   // 課程題的錯題重做到期就換成考點回顧(個人段只用題庫題)
    };
  }
  /* 回顧已經凍結的秒數(換裝置時從 80–84 重算;沒有凍結是 0) */
  function frozenReviewSeconds(state, inp) {
    const pk = (state && state.pk) || {};
    let sec = 0;
    const redo = pk[80];
    if (redo && Array.isArray(redo.ids)) redo.ids.forEach((id, i) => { sec += secondsOf({ id, m: (redo.m || [])[i], sub: (redo.sub || [])[i] }, inp.meta); });
    [81, 82, 83, 84].forEach((i) => { const k = pk[i] && /^point_review:(.+)$/.exec(pk[i].r || ''); if (k) sec += secondsOf({ k: k[1] }, inp.meta); });
    return sec;
  }
  /* 前測各 Part 的 { n, ok }:tests_v1 有就用,沒有從第 1 堂的進度算 */
  function testParts(inp) {
    const t = inp.tests && inp.tests['t' + curTerm()];
    if (t && t.pre && isPlain(t.pre.parts)) return t.pre.parts;
    const s = localLesson(curTerm(), 1);
    return s ? core().partsOf(s, (id) => (inp.meta.get(id) || {}).size, (k, id) => inp.meta.has(id)) : {};
  }
  function doneUnits() {
    const G = root.GRAMMAR, list = (root.TOEIC && root.TOEIC.grammar) || [];
    if (G && typeof G.done === 'function') return new Set(list.map((u) => u.id).filter((id) => !!G.done(id)));
    return new Set(Object.keys(store.get('grammar_done', {}) || {}));
  }
  /* LESSON_RULES.planWeak 的 opt。reviewUsed:回顧已排的秒數(null 時看凍結的);沒用完的回顧秒數給弱點補練 */
  function weakOpt(no, lesson, state, inp, reviewUsed) {
    const seg = (s) => lesson.segments.filter((x) => x.slot === s)[0];
    const rv = seg('review'), wk = seg('weak');
    const used = reviewUsed === null || reviewUsed === undefined ? frozenReviewSeconds(state, inp) : reviewUsed;
    const f = no < 24 && mem.packs ? pack().compose(mem.packs, lesson.levels, no + 1).focus : null;
    return {
      pts: inp.pts, levels: lesson.levels, today: inp.today, doneUnits: doneUnits(),
      seconds: (wk ? wk.minutes * 60 : 0) + Math.max(0, (rv ? rv.minutes * 60 : 0) - used),
      fallback: { testParts: testParts(inp), nextFocus: f ? f.listening.concat(f.reading) : [] },
    };
  }
  /* 段落總覽的試排(不寫任何鍵):回 { review, weak } 題數,不用試排的段是 null */
  async function trial(no, lesson, state) {
    const R = rules();
    const seg = (s) => lesson.segments.filter((x) => x.slot === s)[0];
    const rv = seg('review'), wk = seg('weak');
    const rvOpen = !!rv && !finished(state, 'review') && !frozenIn(state, 80, 85);
    const wkOpen = !!wk && !finished(state, 'weak') && !frozenIn(state, 85, 90);
    if (!rvOpen && !wkOpen) return { review: null, weak: null };
    const inp = await inputs(nowSec());
    let review = null, used = null, weak = null;
    if (rvOpen) { const r = R.pickReview(inp.rvq, reviewOpt(rv, inp)); review = r.units.length; used = r.seconds; }
    if (wkOpen) weak = R.planWeak(weakOpt(no, lesson, state, inp, used)).reduce((a, p) => a + (p.base ? 1 : 0) + R.weakCount(p), 0);
    return { review, weak };
  }

  /* ---------- 作答與段 ---------- */
  /* 每答一題(單字、前測)或一回合交卷:只寫本機。rows = [{ b, id, sub, c, ok, f, t }] */
  function record(no, lesson, rows) {
    const P = pack(), term = curTerm();
    if (!localLesson(term, no)) throw new Error('第 ' + no + ' 堂還沒開始');
    const f = P.saveLessonLocal(term, no, (s) => (rows || []).reduce((acc, r) => P.answer(acc, r), s), { lesson });
    warnOver(f, no);
    return f.state;
  }
  /* 段的狀態(先讀雲端合併,之後一律用回傳的進度) */
  async function segment(no, lesson, slot, st, now) {
    const P = pack();
    const r = await P.saveLesson(curTerm(), no, (s) => {
      if (!s) throw new Error('第 ' + no + ' 堂還沒開始');
      return P.setSegment(s, lesson, slot, st, now);
    }, { lesson });
    warnOver(r, no);
    return r.state;
  }
  /* 回合開始前:這幾題(作答紀錄的鍵)哪些已經有紀錄(練習紀錄,或模擬考、程度檢測作答過) */
  function snapshot(part, keys) {
    const get = REC[String(part).replace(/^[pPlL]/, '')];
    const rec = get ? get() || {} : {}, seen = outsideSeen();
    return new Set((keys || []).filter((k) => !!rec[k] || seen[k] !== undefined));
  }
  function sync(keys) { return pack().syncPractice(keys); }

  /* ---------- pts、rvq、tests_v1:一條排隊,照順序寫、不擋畫面 ---------- */
  let queue = Promise.resolve();
  function enqueue(fn) {
    const run = queue.then(fn);
    queue = run.then(() => undefined, (e) => { console.error('課程紀錄寫入失敗：', e); });
    return run.then((v) => v, () => null);
  }
  /* 這一批記之前、記之後的狀態比對,變成過關的鍵 */
  function newlyPassed(before, after, today) {
    const R = rules();
    return Object.keys(after || {}).filter((k) => R.statusOf(k, after[k], today) === 'passed' && R.statusOf(k, (before || {})[k], today) !== 'passed');
  }
  function rvqWrite(today, fn) { return pack().saveShared('rvq', fn, today); }
  /* 回顧規劃:同一個 rvq 寫入裡選項目(LESSON_RULES.pickReview),排在前面的寫入之後。回 pickReview 的結果 */
  function planReview(opt, d) {
    const today = dayNow(d);
    return enqueue(async () => {
      let out = null;
      await rvqWrite(today, (q) => { out = rules().pickReview(q, opt); return out.rvq; });
      return out;
    });
  }
  /* 沒給日期就用今天(這台的當地日期) */
  const dayNow = (today) => today || pack().dayOf(nowSec());
  /* 一批作答記進 pts(opt = { today, src, b });變成過關的考點接著排考點回顧。回變成過關的鍵 */
  function hits(answers, opt) {
    const o = Object.assign({}, opt, { today: dayNow(opt && opt.today) });
    return enqueue(async () => {
      let up = [];
      await pack().saveShared('pts', (p) => { const next = rules().addHits(p, answers, o); up = newlyPassed(p, next, o.today); return next; }, o.today);
      if (up.length) await rvqWrite(o.today, (q) => up.reduce((a, k) => rules().schedulePassed(a, k, o.today), q));
      return up;
    });
  }
  /* 答錯的題排回顧(refs = [{ m, id, sub }]) */
  function wrong(refs, d) {
    const today = dayNow(d);
    return enqueue(() => (refs && refs.length ? rvqWrite(today, (q) => refs.reduce((a, r) => rules().scheduleWrong(a, r, today), q)) : null));
  }
  function passed(keys, d) {
    const today = dayNow(d);
    return enqueue(() => (keys && keys.length ? rvqWrite(today, (q) => keys.reduce((a, k) => rules().schedulePassed(a, k, today), q)) : null));
  }
  /* 回顧做完的項目(items = [{ entry, ok }]) */
  function reviewed(items, d) {
    const today = dayNow(d);
    return enqueue(() => (items && items.length ? rvqWrite(today, (q) => items.reduce((a, x) => rules().reviewDone(a, x.entry, x.ok, today), q)) : null));
  }
  /* 小檢核判定:同一個 pts 寫入裡先判再記(src 'c'、b '<進度鍵>:cp'),接著答錯的題排回顧、會過關的考點排考點回顧。
     answers = [{ key, ok, first: true, m, id, sub }](檢核區塊全部可作答的小題,沒作答算錯)。已經判過就不再判、不再排。
     回 { fresh(這次判的), verdicts: [{ key, verdict, passes }] } */
  function checkpoint(no, answers, d) {
    const today = dayNow(d), b = pack().lessonKey(curTerm(), no) + ':cp';
    return enqueue(async () => {
      let out = null;
      await pack().saveShared('pts', (p) => {
        if (core().judged(p, b)) { out = { fresh: false, verdicts: core().verdictsOf(p, b) }; return p; }
        out = { fresh: true, verdicts: rules().judgeCheckpoint(answers, p, today) };
        return rules().addHits(p, answers, { today, src: 'c', b });
      }, today);
      if (!out.fresh) return out;
      const refs = (answers || []).filter((a) => !a.ok && a.m && a.id).map((a) => ({ m: a.m, id: a.id, sub: a.sub || null }));
      const keys = out.verdicts.filter((v) => v.passes).map((v) => v.key);
      if (refs.length || keys.length) {
        await rvqWrite(today, (q) => keys.reduce((a, k) => rules().schedulePassed(a, k, today), refs.reduce((a, r) => rules().scheduleWrong(a, r, today), q)));
      }
      return out;
    });
  }
  /* 前測紀錄:同一期只寫一次(已經有 pre 就不動) */
  function tests(pre, d) {
    const k = 't' + curTerm(), today = dayNow(d);
    return enqueue(() => pack().saveShared('tests_v1', (t) => (t[k] && t[k].pre ? t : Object.assign({}, t, { [k]: Object.assign({}, t[k], { pre }) })), today));
  }
  /* 第 1 堂兩段都交卷(doneAt 有值)才有前測紀錄:{ form, at, parts, items: [[id, sub, c, ok]] };沒作答的小題 c 是 -1、算錯 */
  async function pretest(state) {
    if (!state || !state.doneAt) return null;
    const meta = new Map((await need('BANK').meta()).map((r) => [r.id, r]));
    const C = core(), rows = new Map((state.a || []).map((x) => [x[0] + '|' + x[1] + '|' + (x[2] || 0), x]));
    const items = [];
    [0, 1].forEach((i) => ((state.pk && state.pk[i] && state.pk[i].ids) || []).forEach((id) => {
      if (!meta.has(id)) return;
      C.itemKeys(C.partOfId(id), meta.get(id), id).forEach((k) => {
        const x = rows.get(i + '|' + id + '|' + k.sub);
        items.push([id, k.sub, x ? x[3] : -1, !!x && (x[4] & 1) === 1]);
      });
    }));
    const parts = C.partsOf(state, (id) => (meta.get(id) || {}).size, (kind, id) => meta.has(id));
    return { form: 'interim_half', at: state.doneAt, parts, items };
  }
  function flush() { return queue; }

  /* ---------- 第一次作答紀錄(fa_v1,預估分數用) ----------
     估分的資料層(js/estimate-store.js 的 ESTIMATE_STORE)有載入才寫;沒載入的頁面略過,前測兩段交卷後寫的 tests_v1 之後由估分那邊補回。
     rows = [{ key(作答紀錄的鍵), c(選項,-1 是沒作答), ok, f(作答前作答紀錄沒有這一小題) }];沒作答、不是第一次作答的不寫
     (不是第一次的,第一次作答由學習記錄補回)。src 是一個字的來源(k 課程前測)。已經有的題不覆蓋。回新寫了幾題 */
  function firstAttempts(rows, src) {
    const S = root.ESTIMATE_STORE;
    if (!S || typeof S.recordMany !== 'function') return 0;
    const list = (Array.isArray(rows) ? rows : []).filter((r) => isPlain(r) && typeof r.key === 'string' && r.key && r.f === true && Number.isInteger(r.c) && r.c >= 0)
      .map((r) => ({ key: r.key, ok: r.ok ? 1 : 0, src }));
    if (!list.length) return 0;
    try { return S.recordMany(list); } catch (e) { console.warn('第一次作答紀錄寫不進去：', e); return 0; }
  }
  /* ---------- 程度檢測要避開的課程預留題 ----------
     這一期有任一堂的進度才有:上到的最後一堂(還沒上完就含那一堂)之後兩次小檢核的預留題(近的接遠的;PACK_CORE.reserveFor 回的 ids,種子跟課程選題相同)。
     沒有進度、沒有帳號、沒有起始程度、算不出來都回 []。回題目 id(題組是組 id),當 ESTIMATE.available 的 reserve。
     要用的頁面得載 js/lesson-core.js、js/pack-core.js、js/bank.js 與這一支(題庫、學習包、小檢核清單由這裡去讀) */
  async function placementReserve() {
    try {
      const st = states(), nos = Object.keys(st).map(Number), lv = levels();
      if (!nos.length || !lv || !accountId()) return [];
      const cur = Math.max.apply(null, nos), base = st[cur].doneAt ? cur : cur - 1;
      await packs();
      const run = reserveOf({ no: base, levels: lv });
      const got = run ? await run() : null;
      const ids = got && Array.isArray(got.ids) ? got.ids : Array.isArray(got) ? got : [];
      return ids.filter((id) => typeof id === 'string');
    } catch (e) {
      console.warn('課程預留題算不出來，檢測這次不避開：', e);
      return [];
    }
  }
  /* 學習記錄(只讀):即時回合補回時判斷第一次作答 */
  function hist() { const h = hasStore() ? store.get('hist', []) : []; return Array.isArray(h) ? h : []; }

  /* ---------- 課表設定:每週堂數 ---------- */
  /* 選每週 n 堂(LESSON_PLAN.withWeekly:還沒選過當週生效、選過下週生效);回寫出的 plan(第 12 週之後不能改,回原本的) */
  function setWeekly(n, now) {
    const plan = readPlan();
    if (!isPlain(plan)) throw new Error('還沒有課表設定');
    const next = need('LESSON_PLAN').withWeekly(plan, n, pack().dayOf(now), Date.now());
    if (next !== plan) store.set('plan', next);
    return next;
  }
  /* 「之後再選」:只記問過的時間,每週堂數維持沒選(照每週 2 堂排) */
  function askWeekly() {
    const plan = readPlan();
    if (!isPlain(plan) || plan.weeklyAskedAt) return plan;
    const next = Object.assign({}, plan, { weeklyAskedAt: new Date().toISOString(), updatedAt: Math.max(Date.now(), (Number(plan.updatedAt) || 0) + 1) });
    store.set('plan', next);
    return next;
  }
  /* 本週一列(LESSON_PLAN.weekGoal)與獨立小檢核(soloCheckpoint)要的資料 */
  function weekInputs() {
    const mh = hasStore() ? store.get('mock_history', []) : [];
    return { plan: readPlan(), states: states(), hist: hist(), mockHistory: Array.isArray(mh) ? mh : [] };
  }

  /* ---------- 第 4 堂後的程度調整 ---------- */
  /* 有進度的堂照進度裡的級別拼,沒有用目前上課的級別 */
  function lessonAt(no, st) {
    const lv = isPlain(st) && isPlain(st.levels) ? st.levels : levels();
    try { return pack().compose(mem.packs, lv, no); } catch (e) { return pack().compose(mem.packs, levels(), no); }
  }
  /* 該做了沒有:(1) 第 4 堂除了本堂結果以外的段都交卷或略過;(2) 第 4 堂是課後練習(每週 1 堂)、第 3 堂固定段都交卷,
     而且第 4 堂小檢核交卷了、或這次要開第 5 堂以後(第 5 堂還沒有進度) */
  function calibReady(plan, sts, opt) {
    const s4 = sts[4], l4 = lessonAt(4, s4);
    if (s4 && (s4.doneAt || l4.segments.filter((s) => s.slot !== 'wrapup').every((s) => finished(s4, s.slot)))) return true;
    if (!need('LESSON_PLAN').optionalOf(plan)(4) || !pack().fixedDone(lessonAt(3, sts[3]), sts[3])) return false;
    const cp = s4 && s4.seg && s4.seg.checkpoint;
    return !!(cp && cp.st === 'done') || (!!opt && Number(opt.opening) >= 5 && !sts[5]);
  }
  /* 第 2–5 堂的進度:先看本機;該做了才讀雲端合併第 2–4 堂(讀不到回 null) */
  async function calibStates(plan, opt) {
    const term = termOf(plan), local = {};
    [2, 3, 4, 5].forEach((no) => { const s = localLesson(term, no); if (s) local[no] = s; });
    if (!calibReady(plan, local, opt)) return { wait: true };
    const out = Object.assign({}, local);
    for (const no of [2, 3, 4]) {
      const r = await pack().loadLesson(term, no);
      if (!r.cloudRead) return null;
      if (r.state) out[no] = r.state; else delete out[no];
    }
    return calibReady(plan, out, opt) ? { states: out } : { wait: true };
  }
  async function cloudLevels(local) {
    const C = root.CLOUD, S = root.SYNC_MERGE;
    if (!C || typeof C.readKey !== 'function' || !S || typeof S.levels !== 'function') return null;
    try {
      const r = await C.readKey('levels');
      if (!r || r.ok !== true) return null;
      const m = S.levels(local, r.found ? r.v : null, Date.now());
      return m && m.ok && m.v ? m.v : null;
    } catch (e) { return null; }
  }
  /* 第 4 堂後校正一次(一期一次)。opt.opening:這次要開的堂號(上課頁開第 5 堂以後時給)。
     答對率是在上課時的級別量的(takenLevels),上到一半改過級別時從那個級別算一級(LESSON_PLAN.calibrateLevels)。
     回 { done: 'now'(這次做了)|'before'(這一期做過了)|'wait'(還不到時候)|'skip'(讀不到雲端或沒有資料,下次再試), changed }(changed 見 LESSON_PLAN.calibration)。
     同一頁同時呼叫(開頁一次、雲端合併後又一次)時排隊:前一次跑完才跑下一次,下一次看到做過了回 before */
  /* 第 2–4 堂上課時的級別:照第 4 堂的進度記的(沒有就看第 3、2 堂);都沒有回 null(當作跟目前一樣) */
  function takenLevels(states) {
    const s = [4, 3, 2].map((no) => states[no]).filter((x) => isPlain(x) && isPlain(x.levels))[0];
    return s ? { listening: s.levels.listening, reading: s.levels.reading } : null;
  }
  let calibQueue = Promise.resolve();
  function calibrate(now, opt) {
    const run = calibQueue.then(() => calibrateOnce(now, opt));
    calibQueue = run.catch(() => null);
    return run;
  }
  async function calibrateOnce(now, opt) {
    const LP = need('LESSON_PLAN'), O = root.ONBOARD_CORE, plan = readPlan(), local = hasStore() ? store.get('levels', null) : null;
    const skip = { done: 'skip', changed: null };
    if (!isPlain(plan) || !accountId() || !core().courseLevels(local) || !O || typeof O.newLevels !== 'function') return skip;
    if (pinned && pinned !== termOf(plan)) return skip;   // 這一頁釘住的是上一期(另一台換了課表)
    const since = isPlain(plan.previous) ? Date.parse(plan.previous.at) : undefined;   // 換課表開的期:上一期同一天做的那一筆不算這一期的
    const before = (lv) => ({ done: 'before', changed: LP.calibration(lv, plan.startDate, since).changed });
    if (LP.calibrated(local, plan.startDate, since)) return before(local);
    if (!mem.packs) await packs({ lite: true });
    const got = await calibStates(plan, opt);
    if (!got) return skip;
    if (got.wait) return { done: 'wait', changed: null };
    const merged = await cloudLevels(local);
    if (!merged) return skip;
    if (LP.calibrated(merged, plan.startDate, since)) return before(merged);
    const rates = LP.calibrationRates(got.states, (no) => lessonAt(no, got.states[no]));
    const out = LP.calibrateLevels(merged, rates, new Date(now * 1000).toISOString(), O.newLevels, takenLevels(got.states));
    store.set('levels', out.levels);
    return { done: 'now', changed: out.changed };
  }

  /* ---------- 換課表(開新一期) ---------- */
  /* 這一期的課表跟目前程度對的課表不同時回要換成的課表 { listening, reading }(LESSON_CORE.switchTarget);進階課程關著、還沒開期、不用換回 null */
  function switchTarget() { return hasStore() ? core().switchTarget(store.get('levels', null), anchorOf(), advOn()) : null; }
  /* 雲端那份 plan 先合併進來(讀不到照本機) */
  async function mergeCloudPlan() {
    const C = root.CLOUD, S = root.SYNC_MERGE;
    if (!C || typeof C.readKey !== 'function' || !S || typeof S.plan !== 'function') return;
    try {
      const r = await C.readKey('plan');
      if (!r || r.ok !== true) return;
      const m = S.plan(readPlan(), r.found ? r.v : null, Date.now());
      if (m && m.ok && m.v && !m.sameAsLocal) store.set('plan', m.v);
    } catch (e) { console.warn('讀不到雲端的課表設定，照本機的：', e); }
  }
  /* 換課表:開新一期(LESSON_PLAN.nextTerm),照目前的程度從第 1 堂開始;上一期的進度不動、不寫任何進度鍵。
     fromTerm 是畫出入口時的期數、expect 是那時的 switchTarget;先合併雲端的 plan 與第 1 堂,期數或要換的課表變了就不寫。
     now 是 epoch 秒。回 { ok: true, plan } 或 { ok: false, why: 'off'(關著)|'moved'(期數或課表變了)|'same'(不用換)|'max'(第 99 期) } */
  async function newTerm(fromTerm, now, expect) {
    if (!advOn()) return { ok: false, why: 'off' };
    if (!isPlain(readPlan()) || termOf(readPlan()) !== fromTerm) return { ok: false, why: 'moved' };
    await mergeCloudPlan();
    if (termOf(readPlan()) !== fromTerm) return { ok: false, why: 'moved' };
    try { await pack().loadLesson(fromTerm, 1); } catch (e) { console.warn('讀不到雲端的第 1 堂，照本機的課表：', e); }
    const target = switchTarget();
    if (!target) return { ok: false, why: 'same' };
    if (expect !== undefined && JSON.stringify(expect) !== JSON.stringify(target)) return { ok: false, why: 'moved' };
    await packs({ lite: true });
    const l1 = pack().compose(mem.packs, target, 1);
    const LP = need('LESSON_PLAN'), near = (x) => now - x[2] <= 36 * 3600 && x[2] - now <= 3600;   // 之前各期換課表前 36 小時內的開堂紀錄記進新 plan(記在未來的不帶,不然會把今天的擠掉),讀的那一台用自己的日期算今天
    const startedAt = LP.startTimes(earlierStarts(fromTerm + 1).filter(near).concat(carried()).filter(near));
    const next = LP.nextTerm(readPlan(), { table: target, packVersions: l1.packVersion, today: pack().dayOf(now), nowMs: now * 1000, startedAt });
    if (!next) return { ok: false, why: 'max' };
    store.set('plan', next);
    return { ok: true, plan: next };
  }

  /* ---------- 前測的最後畫面時間(這個分頁) ----------
     記 { p: 帳號, k: 進度鍵, s: 段, at }:同一個分頁先後登入兩個帳號時(公用電腦),進度鍵一樣,帳號不同就不用 */
  function clock(key, slot) {
    return {
      touch() { sSet(CLOCK_KEY, JSON.stringify({ p: accountId(), k: key, s: slot, at: nowSec() })); },
      last() {
        const v = readJson(sGet(CLOCK_KEY)), p = accountId();
        return isPlain(v) && !!p && v.p === p && v.k === key && v.s === slot && Number.isInteger(v.at) ? v.at : null;
      },
    };
  }

  root.LESSON_DATA = Object.freeze({
    packs, pilot, pilotNow, plan: readPlan, levels, states, open, start, ctx, testForm, fillFixed, trial, freeze, advanced: advOn, anchorSync, unlockOpt,
    inputs, reviewOpt, weakOpt, testIds: pretestIds, testParts, record, segment, snapshot, sync, hist, roundRecords, mockSeen, outsideSeen,
    hits, wrong, passed, reviewed, checkpoint, tests, pretest, planReview, flush, clock, firstAttempts, placementReserve,
    setWeekly, askWeekly, weekInputs, calibrate, pinTerm, term: curTerm, anchor: anchorOf, switchTarget, newTerm,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
