/* 課程頁(lesson.html)的課程題:按「開始」「繼續」、進一個回合之前,先把要用的課程題備好(js/bank.js 的 prepare,題目在雲端)。
   沒有課程題的堂什麼都不做、不連網。取不到時分兩種:
   - 再按一次就會好的(斷線、要重新整理、太久、登入失效、別的分頁換了帳號):retry 是 true,lines 是段落總覽通知列的兩行(js/lesson-core.js 的 TEXT.bank);
   - 其他(每天或每小時的上限、暫停取題、雲端還沒有這套函式、回應不對):retry 是 false。按「開始」時改用題庫題重選、照常開;
     已經選好的堂(繼續、回合)沒辦法換題(進度裡先選好的那一份會蓋過後來的),那幾題這一頁先略過(skip),跟下架的題一樣。
   window.LESSON_BANK = {
     idsOf(lesson, state, slots) → 這幾段(沒給是全部)選好的區塊裡的課程題題號,去重;個人段照區塊編號的範圍(回顧 80–84、弱點補練 85–89、前測檢討 90–97)
     openIds(lesson, state) → 還沒交卷、也沒略過的段的課程題(換裝置、重新整理後按「繼續」只取這些)
     prepare(ids) → Promise<{ ok, gone, missing, error, retry, lines }>,一律 resolve:ok 是全部備好(下架的不算錯)
     skip(ids)、unusable(id) → 這一頁略過的課程題;unusable 是下架或略過(找得到的判斷用)
     rebase(state, now) → 選好還沒寫進度的那一份,開始時間換成 now(再按一次「開始」時沿用同一份選題)
   }
   另外:畫過課程題的頁從上一頁的快取原樣回來、這台已經換人或登出時,重新載入(不讓上一位的題目留在畫面上)。 */
(function (root) {
  'use strict';
  const RANGE = { review: [80, 85], weak: [85, 90], test_review: [90, 98] };
  const RETRY = { offline: true, reload: true, timeout: true, login: true, account: true };
  const OK = Object.freeze({ ok: true, gone: [], missing: [], error: null, retry: false, lines: null });
  const skipped = new Set();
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
  /* 帳號已經在別的分頁換掉:照 js/cloud.js 給的字(可能有換行) */
  function linesOf(code, detail) {
    const X = text() || {};
    if (code === 'account') return String(typeof detail === 'string' && detail ? detail : (X.login || [])[0] || '').split('\n').filter(Boolean);
    return (X[code] || []).slice();
  }
  async function prepare(list) {
    const want = uniq((Array.isArray(list) ? list : []).filter((id) => typeof id === 'string' && isDb(id) && !skipped.has(id)));
    if (!want.length) return OK;
    let r;
    try { r = await root.BANK.prepare(want); } catch (e) { console.error(e); r = { ok: false, error: 'failed' }; }
    const gone = Array.isArray(r && r.gone) ? r.gone : [];
    if (r && r.ok) return Object.assign({}, OK, { gone });
    const code = (r && r.error) || 'failed';
    const missing = Array.isArray(r && r.missing) ? r.missing.slice() : want.filter((id) => gone.indexOf(id) < 0);
    const retry = !!RETRY[code];
    return { ok: false, gone, missing, error: code, retry, lines: retry ? linesOf(code, r && r.detail) : null };
  }
  function skip(ids) {
    const list = (Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && isDb(id));
    if (list.length) console.info('課程題取不到,這一頁先略過:' + list.length + ' 題');
    list.forEach((id) => skipped.add(id));
  }
  const unusable = (id) => skipped.has(id) || !!(root.BANK && typeof root.BANK.gone === 'function' && root.BANK.gone(id));
  function rebase(state, now) {
    const pk = {};
    Object.keys(state.pk || {}).forEach((k) => { pk[k] = Object.assign({}, state.pk[k], { at: 0 }); });
    return Object.assign({}, state, { startedAt: now, pk });
  }
  root.addEventListener('pageshow', (e) => {
    const C = root.CLOUD;
    if (e && e.persisted && C && typeof C.accountCheck === 'function' && C.accountCheck()) root.location.reload();
  });

  root.LESSON_BANK = Object.freeze({ idsOf, openIds, prepare, skip, unusable, rebase });
})(typeof globalThis !== 'undefined' ? globalThis : this);
