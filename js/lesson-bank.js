/* 課程頁(lesson.html)的課程題:按「開始」「繼續」、進一個回合之前,先把要用的課程題備好(js/bank.js 的 prepare,題目在雲端)。
   沒有課程題的堂什麼都不做、不連網。取不到時一律不把沒備好的題當成做完(不略過、不記成交卷),lines 是段落總覽通知列的兩行(js/lesson-core.js 的 TEXT.bank):
   - retry 是 true(斷線、要重新整理、太久、登入失效、別的分頁換了帳號):再按一次就會好;
   - retry 是 false(每天或每小時的上限、暫停取題、雲端還沒有這套函式、回應不對):按「開始」時改用題庫題重選、照常開;
     已經選好的堂(繼續、回合)沒辦法換題,跟 retry 一樣回總覽寫兩行,段維持作答中。
   window.LESSON_BANK = {
     idsOf(lesson, state, slots) → 這幾段(沒給是全部)選好的區塊裡的課程題題號,去重;個人段照區塊編號的範圍(回顧 80–84、弱點補練 85–89、前測檢討 90–97)
     openIds(lesson, state) → 還沒交卷、也沒略過的段的課程題(換裝置、重新整理後按「繼續」只取這些)
     prepare(ids, { onWait }) → Promise<{ ok, gone, missing, error, retry, lines }>,一律 resolve:ok 是全部備好(下架的不算錯);
       有這一頁還沒備好的課程題時先呼叫 onWait()(畫「載入中…」用),都備好了不呼叫
     unusable(id) → 下架的課程題(找得到的判斷用)
     rebase(state, now) → 選好還沒寫進度的那一份,開始時間換成 now(再按一次「開始」時沿用同一份選題)
   }
   上一頁快取回來、這台已經換人或登出時重新載入:js/bank-db.js 統一處理。 */
(function (root) {
  'use strict';
  const RANGE = { review: [80, 85], weak: [85, 90], test_review: [90, 98] };
  const RETRY = { offline: true, reload: true, timeout: true, login: true, account: true };
  const OK = Object.freeze({ ok: true, gone: [], missing: [], error: null, retry: false, lines: null });
  const text = () => (root.LESSON_CORE && root.LESSON_CORE.TEXT ? root.LESSON_CORE.TEXT.bank : null);
  const uniq = (a) => a.filter((x, i) => a.indexOf(x) === i);
  const isDb = (id) => !!(root.BANK && typeof root.BANK.isDb === 'function' && root.BANK.isDb(id));

  function idxOfSlot(lesson, state, slot) {
    const seg = (lesson.segments || []).filter((s) => s.slot === slot)[0];
    const out = seg ? (seg.blocks || []).map((b) => b.idx) : [];
    const r = RANGE[slot];
    if (r) Object.keys((state && state.pk) || {}).map(Number).filter((i) => i >= r[0] && i < r[1]).forEach((i) => out.push(i));
    return out;
  }
  function idsOf(lesson, state, slots) {
    const pk = (state && state.pk) || {};
    const idx = slots ? [].concat(...slots.map((s) => idxOfSlot(lesson, state, s))) : Object.keys(pk).map(Number);
    return uniq([].concat(...idx.map((i) => (pk[i] && Array.isArray(pk[i].ids) ? pk[i].ids : []))).filter((id) => typeof id === 'string' && isDb(id)));
  }
  function openIds(lesson, state) {
    const seg = (state && state.seg) || {};
    const slots = (lesson.segments || []).map((s) => s.slot).filter((s) => !seg[s] || (seg[s].st !== 'done' && seg[s].st !== 'skip'));
    return idsOf(lesson, state, slots);
  }
  /* 通知列的兩行;帳號已經在別的分頁換掉照 js/cloud.js 給的字(可能有換行);每天上限的 lines.info 是 ⓘ 的說明 */
  function linesOf(code, detail) {
    const X = text() || {};
    if (code === 'account') return String(typeof detail === 'string' && detail ? detail : (X.login || [])[0] || '').split('\n').filter(Boolean);
    const lines = (X[code] || X.failed || []).slice();
    if (code === 'day_limit' && X.info) lines.info = X.info;
    return lines;
  }
  /* 這一頁還沒備好的(畫「載入中…」用;讀不到 BANK_DB 就當作要等) */
  function waiting(ids) {
    const B = root.BANK_DB;
    if (!B || typeof B.cached !== 'function') return true;
    return B.cached(ids).some((x, i) => x === null && !(typeof B.gone === 'function' && B.gone(ids[i])));
  }
  async function prepare(list, opt) {
    const want = uniq((Array.isArray(list) ? list : []).filter((id) => typeof id === 'string' && isDb(id)));
    if (!want.length) return OK;
    if (opt && typeof opt.onWait === 'function' && waiting(want)) opt.onWait();
    let r;
    try { r = await root.BANK.prepare(want); } catch (e) { console.error(e); r = { ok: false, error: 'failed' }; }
    const gone = Array.isArray(r && r.gone) ? r.gone : [];
    if (r && r.ok) return Object.assign({}, OK, { gone });
    const code = (r && r.error) || 'failed';
    const missing = Array.isArray(r && r.missing) ? r.missing.slice() : want.filter((id) => gone.indexOf(id) < 0);
    return { ok: false, gone, missing, error: code, retry: !!RETRY[code], lines: linesOf(code, r && r.detail) };
  }
  const unusable = (id) => !!(root.BANK && typeof root.BANK.gone === 'function' && root.BANK.gone(id));
  function rebase(state, now) {
    const pk = {};
    Object.keys(state.pk || {}).forEach((k) => { pk[k] = Object.assign({}, state.pk[k], { at: 0 }); });
    return Object.assign({}, state, { startedAt: now, pk });
  }

  root.LESSON_BANK = Object.freeze({ idsOf, openIds, prepare, unusable, rebase });
})(typeof globalThis !== 'undefined' ? globalThis : this);
