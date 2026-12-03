/* 課表設定(plan)與第 4 堂後的程度調整:純計算,不讀寫儲存、不碰畫面;讀寫在 js/lesson-data.js。對外是 window.LESSON_PLAN。
   載入時不依賴其他檔;soloCheckpoint 在函式裡才用 PACK_CORE(拼課表、建議日期、固定段交卷)。
   - 課程週:第 w 週是 plan.startDate ＋ 7(w−1) 天到 ＋7w−1 天(跟建議日期同一套)。日期是這台的當地日期 'YYYY-MM-DD'。
   - 每週堂數 plan.perWeek = [{ w, n }](照 w 排):第 x 週的值是最後一筆 w ≤ x 的 n,沒有是 2。第一次選當週生效、之後改下週生效,
     第 12 週之後不能改。plan.weeklyAskedAt:第一次問過(選了或按之後再選)的時間;沒有欄位或 null 都算還沒問過(舊的 plan 沒有這兩個欄位)。
   - 每週 1 堂:那一週的第 2 堂(偶數堂)是課後練習,可以不做、不擋下一堂(PACK_CORE.unlockState 的 optional)。
   - 程度調整:本期第 2–4 堂固定段(含小檢核)與前測檢討的題庫題、第一次作答,一科 ≥20 題才判,>80% 升一級、<45% 降一級;
     寫在 levels(起始程度),history 記一筆 reason 'calibrate'(沒變也記,用來判斷這一期做過了)。 */
(function (root) {
  'use strict';
  const LEVELS = ['entry', 'threshold', 'advanced', 'high'];
  const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
  const WEEKS = 12, MIN_N = 20, UP = 0.8, DOWN = 0.45;
  const isPlain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const pad = (n) => (n < 10 ? '0' : '') + n;

  /* ---------- 日期 ---------- */
  function dayNum(d) {
    const m = DATE.exec(String(d || ''));
    return m ? Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 864e5) : NaN;
  }
  /* 毫秒 → 這台的當地日期 */
  function localDay(ms) {
    const d = new Date(ms);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  /* 開始日的當地 00:00(毫秒) */
  function startMs(startDate) {
    const m = DATE.exec(String(startDate || ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : NaN;
  }
  /* 今天是第幾週(開始日之前算第 1 週);沒有 plan 或開始日回 null */
  function courseWeek(plan, today) {
    const s = isPlain(plan) ? dayNum(plan.startDate) : NaN, t = dayNum(today);
    if (!Number.isFinite(s) || !Number.isFinite(t)) return null;
    return Math.max(1, Math.floor((t - s) / 7) + 1);
  }

  /* ---------- 每週堂數 ---------- */
  const rowsOf = (plan) => (isPlain(plan) && Array.isArray(plan.perWeek) ? plan.perWeek.filter((e) => isPlain(e) && Number.isInteger(e.w) && (e.n === 1 || e.n === 2)) : []);
  function perWeekOf(plan, w) {
    const hit = rowsOf(plan).filter((e) => e.w <= w).sort((a, b) => a.w - b.w).pop();
    return hit ? hit.n : 2;
  }
  /* 選每週 n 堂(新的 plan):還沒選過當週生效、選過下週生效(同一週換掉);第 12 週之後不能改(堂數不動;還沒問過的只記成問過,問過的回原本的) */
  function withWeekly(plan, n, today, nowMs) {
    if (n !== 1 && n !== 2) throw new TypeError('每週堂數要是 1 或 2');
    if (!isPlain(plan)) throw new TypeError('沒有 plan');
    const cur = courseWeek(plan, today) || 1, rows = rowsOf(plan);
    const w = rows.length ? cur + 1 : cur;
    const stamp = { weeklyAskedAt: plan.weeklyAskedAt || new Date(nowMs).toISOString(), updatedAt: Math.max(nowMs, (Number(plan.updatedAt) || 0) + 1) };
    if (w > WEEKS) return plan.weeklyAskedAt ? plan : Object.assign({}, plan, stamp);
    const perWeek = rows.filter((e) => e.w !== w).concat([{ w, n }]).map((e) => ({ w: e.w, n: e.n })).sort((a, b) => a.w - b.w);
    return Object.assign({}, plan, { perWeek, lessonsPerWeek: perWeek[perWeek.length - 1].n }, stamp);
  }
  /* 第 no 堂是不是課後練習(偶數堂、那一週每週 1 堂) */
  function optionalOf(plan) {
    return (no) => no % 2 === 0 && perWeekOf(plan, no / 2) === 1;
  }
  function requiredCount(plan) {
    const opt = optionalOf(plan);
    let n = 0;
    for (let no = 1; no <= 24; no++) if (!opt(no)) n++;
    return n;
  }

  /* ---------- 本週一列 ---------- */
  /* 一堂進度裡的作答與交卷時間(毫秒) */
  function lessonTimes(s) {
    if (!isPlain(s) || !Number.isInteger(s.startedAt)) return [];
    const rows = Array.isArray(s.a) ? s.a.filter((x) => Array.isArray(x) && Number.isFinite(x[5])).map((x) => (s.startedAt + x[5]) * 1000) : [];
    const segs = isPlain(s.seg) ? Object.keys(s.seg).map((k) => s.seg[k]).filter((x) => isPlain(x) && Number.isInteger(x.t1)).map((x) => x.t1 * 1000) : [];
    return rows.concat(segs);
  }
  /* { w, done, want, days, wantDays }:本週要上幾堂、上完幾堂必上的、有作答的日數與目標日數(第 1、7、12 週少 1 天);第 12 週以後或沒有 plan 回 null */
  function weekGoal(opt) {
    const o = opt || {}, w = courseWeek(o.plan, o.today);
    if (!w || w > WEEKS) return null;
    const want = perWeekOf(o.plan, w), opt2 = optionalOf(o.plan), states = o.states || {};
    const done = [2 * w - 1, 2 * w].filter((no) => !opt2(no) && isPlain(states[no]) && states[no].doneAt).length;
    const from = dayNum(o.plan.startDate) + 7 * (w - 1);
    const ms = [].concat(...Object.keys(states).map((k) => lessonTimes(states[k])),
      (Array.isArray(o.hist) ? o.hist : []).map((h) => Number(h && h.t)), (Array.isArray(o.mockHistory) ? o.mockHistory : []).map((r) => Date.parse(r && r.d)));
    const days = new Set(ms.filter(Number.isFinite).map(localDay).filter((d) => dayNum(d) >= from && dayNum(d) < from + 7));
    return { w, done, want, days: days.size, wantDays: (want === 2 ? 3 : 2) - ([1, 7, 12].indexOf(w) > -1 ? 1 : 0) };
  }

  /* ---------- 獨立小檢核 ---------- */
  function pack() {
    const P = root.PACK_CORE;
    if (!P) throw new Error('要先載入 js/pack-core.js');
    return P;
  }
  /* 有進度的堂照它自己的級別拼,拼不出來用目前的 */
  function lessonFor(packs, levels, states, no) {
    const s = states && states[no];
    if (isPlain(s) && isPlain(s.levels)) { try { return pack().compose(packs, s.levels, no); } catch (e) { /* 用目前的級別 */ } }
    return pack().compose(packs, levels, no);
  }
  const cpSeg = (l) => l.segments.filter((s) => s.slot === 'checkpoint')[0] || null;
  function soloOk(o, no, opt, rows) {
    const P = pack(), states = o.states || {}, l = lessonFor(o.packs, o.levels, states, no), cp = cpSeg(l);
    if (!cp || !opt(no) || no > l.liveThrough || no >= 24) return null;
    const s = states[no], seg = isPlain(s) && isPlain(s.seg) ? s.seg.checkpoint : null;
    if (seg && seg.st === 'done') return null;
    if (!P.fixedDone(lessonFor(o.packs, o.levels, states, no - 1), states[no - 1])) return null;
    const m = no === 12 ? 15 : no + 1, ms = states[m];
    if (!(o.today >= P.suggestedDate(o.plan.startDate, m) || (isPlain(ms) && ms.startedAt))) return null;
    return rows[no] && rows[no].status === 'open' ? { no, minutes: cp.minutes } : null;
  }
  /* 每週 1 堂的學生沒上的第 4k 堂小檢核:到了第 4k＋1 堂(第 12 堂是第 15 堂)的建議日期起出現。opt = { plan, states, unlock, today, packs, levels }。
     回 { no, minutes }(最小的那一堂)或 null */
  function soloCheckpoint(opt) {
    const o = opt || {};
    if (!isPlain(o.plan) || !o.unlock || !Array.isArray(o.unlock.lessons)) return null;
    const opt2 = optionalOf(o.plan), rows = {};
    o.unlock.lessons.forEach((x) => { rows[x.no] = x; });
    for (let no = 2; no < 24; no++) { const hit = soloOk(o, no, opt2, rows); if (hit) return hit; }
    return null;
  }

  /* ---------- 程度調整 ---------- */
  const PART = /^(?:l([1-4])|p([5-7]))-/;
  const counted = (b) => (b < 80) || (b >= 90 && b <= 97);
  /* 第 2–4 堂的答對率:{ listening: { n, ok }, reading: { n, ok } }。lessonOf(no) 有給時,固定段只算那一堂課表上有的區塊編號 */
  function calibrationRates(states, lessonOf) {
    const out = { listening: { n: 0, ok: 0 }, reading: { n: 0, ok: 0 } };
    [2, 3, 4].forEach((no) => {
      const s = states && states[no];
      if (!isPlain(s) || !Array.isArray(s.a)) return;
      const l = typeof lessonOf === 'function' ? lessonOf(no) : null;
      const idx = l ? new Set([].concat(...l.segments.map((x) => (x.blocks || []).map((b) => b.idx)))) : null;
      s.a.forEach((x) => {
        const m = Array.isArray(x) ? PART.exec(String(x[1])) : null;
        if (!m || !Number.isInteger(x[0]) || !counted(x[0]) || !(x[4] & 2) || (idx && x[0] < 80 && !idx.has(x[0]))) return;
        const r = out[m[1] ? 'listening' : 'reading'];
        r.n++;
        if (x[4] & 1) r.ok++;
      });
    });
    return out;
  }
  function moved(level, rate) {
    const i = LEVELS.indexOf(level);
    if (i < 0 || !rate || rate.n < MIN_N) return level;
    const p = rate.ok / rate.n;
    return p > UP ? LEVELS[Math.min(i + 1, LEVELS.length - 1)] : p < DOWN ? LEVELS[Math.max(i - 1, 0)] : level;
  }
  /* 一科調整後的級別:答對率是在 base(上課時的級別)量的,從 base 算一級得到 to。沒有要動、或目前(cur)已經在那個方向(升時不低於 to、降時不高於 to)
     就留 cur,不然改成 to。base 跟 cur 一樣時就是照答對率升降一級 */
  function rebased(cur, base, rate) {
    const b = LEVELS.indexOf(base) > -1 ? base : cur, to = moved(b, rate), c = LEVELS.indexOf(cur), t = LEVELS.indexOf(to), d = t - LEVELS.indexOf(b);
    if (c < 0 || d === 0 || (d > 0 && c >= t) || (d < 0 && c <= t)) return cur;
    return to;
  }
  /* 新的 levels(newLevels 是 ONBOARD_CORE.newLevels)與 changed: { listening: [舊, 新] | null, reading }。
     taken 是第 2–4 堂上課時的級別({ listening, reading },照進度記的;沒給當作跟 prev 一樣):上到一半改過級別時,從上課時的級別算 */
  function calibrateLevels(prev, rates, nowIso, newLevels, taken) {
    if (!isPlain(prev) || typeof newLevels !== 'function') throw new TypeError('要給目前的 levels 與 newLevels');
    const tk = isPlain(taken) ? taken : {};
    const l = rebased(prev.listening, tk.listening, rates && rates.listening), r = rebased(prev.reading, tk.reading, rates && rates.reading);
    const source = Object.assign({}, isPlain(prev.source) ? prev.source : {});
    if (l !== prev.listening) source.listening = 'calibrate';
    if (r !== prev.reading) source.reading = 'calibrate';
    return {
      levels: newLevels(prev, l, r, source, 'calibrate', nowIso),
      changed: { listening: l !== prev.listening ? [prev.listening, l] : null, reading: r !== prev.reading ? [prev.reading, r] : null },
    };
  }
  /* 這一期的那一筆(history 裡 reason 'calibrate'、時間在開始日當地 00:00 以後的第一筆)的位置;沒有回 -1。
     兩台或兩個分頁各做一次時合併後會有兩筆(history 照時間排):取第一筆,它前一筆就是調整前的級別 */
  function termIndex(levels, startDate, sinceMs) {
    const h = isPlain(levels) && Array.isArray(levels.history) ? levels.history : [], s = startMs(startDate);
    const from = Number.isFinite(sinceMs) ? Math.max(s, sinceMs) : s;
    for (let i = 0; i < h.length; i++) if (isPlain(h[i]) && h[i].reason === 'calibrate' && Date.parse(h[i].at) >= from) return i;
    return -1;
  }
  /* sinceMs(可以沒有):這一期換課表開期的時間(毫秒);有給時起算點取開始日 00:00 與它晚的那個(上一期同一天做的那一筆不算這一期的) */
  function calibrated(levels, startDate, sinceMs) { return termIndex(levels, startDate, sinceMs) > -1; }
  /* 目前的級別:最上層有就用它,沒有用 history 最後一筆 */
  function current(levels) {
    const h = Array.isArray(levels.history) ? levels.history.filter(isPlain) : [], last = h[h.length - 1] || {};
    const pick = (k) => (typeof levels[k] === 'string' ? levels[k] : last[k]);
    return { listening: pick('listening'), reading: pick('reading') };
  }
  /* 畫面用:本期第一筆跟它前一筆比 → { changed };本期沒做過回 null。
     之後又改了級別(檢測結果頁、「我的」頁),目前兩科跟那一筆不一樣時兩科都回 null(不再顯示調整,免得跟「我的」頁的級別矛盾) */
  function calibration(levels, startDate, sinceMs) {
    const i = termIndex(levels, startDate, sinceMs);
    if (i < 0) return null;
    const h = levels.history, cur = h[i], prev = i > 0 && isPlain(h[i - 1]) ? h[i - 1] : null, now = current(levels);
    const kept = now.listening === cur.listening && now.reading === cur.reading;
    const diff = (k) => (kept && prev && prev[k] !== cur[k] ? [prev[k], cur[k]] : null);
    return { changed: { listening: diff('listening'), reading: diff('reading') } };
  }

  /* ---------- 換課表(開新一期) ---------- */
  const termOf = (plan) => (Number.isInteger(plan.term) && plan.term >= 1 && plan.term <= 99 ? plan.term : 1);
  /* 開堂紀錄 [期, 堂號, 開堂時間(epoch 秒)] 的清單:不是陣列當空的;只看最後 64 個、略過格式不對的;
     同一期同一堂只留一筆(取早的,跟兩台合併同一堂時一樣,兩台各開過一次也只算一堂),照時間由小到大、留最後 max 個(預設 4) */
  function startTimes(list, max) {
    const pos = (n, hi) => Number.isInteger(n) && n > 0 && n <= hi, best = new Map();
    (Array.isArray(list) ? list.slice(-64) : []).forEach((x) => {
      if (!Array.isArray(x) || !pos(x[0], 99) || !pos(x[1], 24) || !pos(x[2], Infinity)) return;
      const k = x[0] * 100 + x[1], o = best.get(k);
      if (!o || x[2] < o[2]) best.set(k, [x[0], x[1], x[2]]);
    });
    return Array.from(best.values()).sort((x, y) => x[2] - y[2] || x[0] * 100 + x[1] - y[0] * 100 - y[1]).slice(-(max || 4));
  }
  /* 新一期的 plan(新物件,不改 plan):opt = { table: { listening, reading }(新課表的級別), packVersions, today: 'YYYY-MM-DD', nowMs, startedAt(之前各期的開堂紀錄 [期, 堂號, epoch 秒]) }。
     期數加一、v 2、從今天開始;上一期記在 previous(只留一層);每週堂數沿用上一期最後的選擇、不再問;第 99 期不能再開(回 null) */
  function nextTerm(plan, opt) {
    if (!isPlain(plan) || !isPlain(opt) || !isPlain(opt.table)) throw new TypeError('要給 plan 與新課表');
    const term = termOf(plan), rows = rowsOf(plan).slice().sort((a, b) => a.w - b.w), last = rows.length ? rows[rows.length - 1].n : null;
    if (term >= 99) return null;
    const t = opt.table, pv = isPlain(opt.packVersions) ? opt.packVersions : {};
    return {
      v: 2, source: plan.source, classId: plan.classId,
      packs: { listening: 'pack-' + t.listening + '-v1', reading: 'pack-' + t.reading + '-v1' },
      packVersions: { listening: pv.listening, reading: pv.reading },
      startDate: opt.today, lessonsPerWeek: last, mainDay: new Date(startMs(opt.today)).getDay(), extDay: null,
      term: term + 1, postponedWeeks: 0,
      previous: { term, packs: plan.packs, startDate: plan.startDate, at: new Date(opt.nowMs).toISOString(), startedAt: startTimes(opt.startedAt) },
      perWeek: last ? [{ w: 1, n: last }] : [], weeklyAskedAt: plan.weeklyAskedAt || null,
      updatedAt: Math.max(opt.nowMs, (Number(plan.updatedAt) || 0) + 1),
    };
  }

  root.LESSON_PLAN = Object.freeze({
    WEEKS, courseWeek, perWeekOf, withWeekly, optionalOf, requiredCount, weekGoal, soloCheckpoint,
    calibrationRates, calibrateLevels, calibrated, calibration, nextTerm, startTimes,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
