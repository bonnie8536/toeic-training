/* 頁面測試用的假課程題雲端(tools/fixtures/lesson_cloud_stub.js 的 createCloud({ bank }) 接上):不連外網。
   照雲端函式的規則回應 bank_get(ids)、bank_rev():一次最多 20 小題、8 組;每天、兩天的小題數上限;每小時的呼叫次數上限;
   只有真的拿到題目的呼叫才記數。錯誤的形狀照 PostgREST(message、code、details 是 JSON 字串)。
   cfg = { items: [完整的假題目], retired: [停用的題號], rev: 版本碼, mode, dayMax, hourMax }
   mode:'ok'(預設)、'day_limit'、'hour_limit'、'closed'、'absent'(函式不存在)、'login'(沒登入)、'failed'(其他錯誤);可以中途改 bank.mode。
   bank.calls 記每次 bank_get:{ as, ids, q, sets, ok, error }。 */
'use strict';

const J = JSON.stringify;
const ID_RE = /^(l[1-4]|p[5-7])-[a-z0-9][a-z0-9_-]{0,46}$/;
const MAX_Q = 20, MAX_SETS = 8, MAX_IDS = 20;
const KEY_SINGLE = ['answer', 'explanation', 'translation', 'transcriptZh'];
const clone = (x) => JSON.parse(J(x));

/* 完整的題目 → 雲端存的 body 與 key(正解、詳解、翻譯分開放) */
function split(item) {
  const body = clone(item), key = {};
  delete body.id;
  delete body.media;
  if (!item.questions) { KEY_SINGLE.forEach((k) => { if (k in body) { key[k] = body[k]; delete body[k]; } }); return { body, key }; }
  ['translation', 'transcriptZh'].forEach((k) => { if (k in body) { key[k] = body[k]; delete body[k]; } });
  key.questions = body.questions.map((q) => { const o = { answer: q.answer, explanation: q.explanation }; delete q.answer; delete q.explanation; return o; });
  return { body, key };
}
const err = (message, code, details) => ({ data: null, error: { message, code, details: details === undefined ? null : details, hint: null } });

function makeBank(cfg) {
  const c = cfg || {};
  const byId = new Map((c.items || []).map((it) => [it.id, it]));
  const bank = {
    mode: c.mode || 'ok', retired: new Set(c.retired || []), rev: c.rev || 'r00000000001',
    dayMax: c.dayMax || 150, hourMax: c.hourMax || 30, used: {}, hour: {}, calls: [], revs: 0,
  };
  const live = () => Array.from(byId.keys()).filter((id) => !bank.retired.has(id));
  const nq = (it) => (it.questions ? it.questions.length : 1);
  const common = (as) => {
    if (bank.mode === 'absent') return err('Could not find the function public.bank_get without parameters in the schema cache', 'PGRST202');
    if (bank.mode === 'login' || !as) return err('bank:login_required', 'PT401');
    return null;
  };
  function get(args, as) {
    const ids = args && Array.isArray(args.ids) ? args.ids : null;
    const log = { as, ids: ids ? ids.slice() : null, q: 0, sets: 0, ok: false, error: null };
    bank.calls.push(log);
    const done = (r) => { log.error = r.error ? r.error.message : null; log.ok = !r.error; return r; };
    const c0 = common(as);
    if (c0) return done(c0);
    if (bank.mode === 'closed') return done(err('bank:closed', 'PT503'));
    if (bank.mode === 'failed') return done(err('bank:bad_ids', 'PT400'));
    if (!ids || ids.some((x) => typeof x !== 'string' || !ID_RE.test(x))) return done(err('bank:bad_ids', 'PT400'));
    const uniq = ids.filter((x, i) => ids.indexOf(x) === i);
    if (uniq.length > MAX_IDS) return done(err('bank:per_call_limit', 'PT400', J({ ids: uniq.length, max_q: MAX_Q, max_sets: MAX_SETS })));
    const rows = uniq.map((id) => byId.get(id)).filter((it) => it && !bank.retired.has(it.id));
    log.q = rows.reduce((a, it) => a + nq(it), 0);
    log.sets = rows.filter((it) => it.questions).length;
    if (log.q > MAX_Q || log.sets > MAX_SETS) return done(err('bank:per_call_limit', 'PT400', J({ q: log.q, sets: log.sets, max_q: MAX_Q, max_sets: MAX_SETS })));
    if (!rows.length) return done({ data: [], error: null });
    if (bank.mode === 'hour_limit' || (bank.hour[as] || 0) >= bank.hourMax) return done(err('bank:hour_limit', 'PT429', J({ calls: bank.hour[as] || 0, max: bank.hourMax })));
    const used = bank.used[as] || 0;
    if (bank.mode === 'day_limit' || used + log.q > bank.dayMax) {
      return done(err('bank:day_limit', 'PT429', J({ used, want: log.q, max: bank.dayMax, yday: 0, max2: bank.dayMax * 1.5, left: Math.max(0, bank.dayMax - used) })));
    }
    bank.used[as] = used + log.q;
    bank.hour[as] = (bank.hour[as] || 0) + 1;
    return done({ data: rows.map((it) => Object.assign({ id: it.id, part: it.id.charAt(1), n_q: nq(it) }, split(it), { media: it.media || {} })), error: null });
  }
  function rev(as) {
    bank.revs += 1;
    const c0 = common(as);
    if (c0) return c0;
    return { data: { rev: bank.rev, live: live().length, retired: Array.from(bank.retired) }, error: null };
  }
  bank.handle = (fn, args, as) => (fn === 'bank_get' ? get(args, as) : rev(as));
  bank.callsOf = (as) => bank.calls.filter((x) => !as || x.as === as);
  bank.okCalls = (as) => bank.callsOf(as).filter((x) => x.ok);
  return bank;
}

module.exports = { makeBank, split };
