/* 站長後台的自動續訂(js/admin-owner-overview.js 的待停扣、自動續訂清單、通知信、暫停新訂閱)。
   假環境在 tools/owner_test_kit.js。用法:node tools/test_owner_auto.js */
const K = require('./owner_test_kit');
const { FX, clone, world, settle, area, btn, dlg, field, setVal, pick, ok, run } = K;

const NOW = FX['owner_overview.d14'].data.server_now;
const SUB = (over = {}) => Object.assign({ id: 'sub-1', email: 'amy@example.com', kind: 'student', seats: null, amount: 199, status: 'active', end_reason: null,
  next_charge_on: '2026-12-08', anchor_at: '2026-11-08T02:00:00Z', charged: 1, auth_times: 12, card4: '1111', last_notice: 'queued', period_no: 'P1' }, over);
const STOP = (over = {}) => Object.assign({ id: 'sub-9', email: 'bob@example.com', kind: 'teacher', seats: 30, status: 'cancelled', end_reason: null,
  next_charge_on: '2026-12-02', days_left: 2, period_no: 'P261101aaa', flags: [] }, over);

function setup(o = {}) {
  const w = world();
  const ov = clone(FX['owner_overview.d14']);
  ov.data.auto = Object.assign({ subscriptions: 0, stop_needed: 0, mail_failed: 0, mail_held: 0, new_paused: false, renew_open: false }, o.auto || {});
  const reply = { data: ov.data, error: null };
  const base = w.route;
  w.route = (fn, args) => {
    if (fn === 'owner_overview') return clone(reply);
    if (fn === 'owner_stop_queue') return { data: { rows: o.stops || [], server_now: NOW }, error: null };
    if (fn === 'owner_subscriptions') return { data: { rows: o.subs || [], server_now: NOW }, error: null };
    if (fn === 'owner_mail_list') return { data: { rows: o.mails || [] }, error: null };
    if (/^owner_(mark_gateway_stopped|cancel_subscription|stop_subscription|set_auto_new_paused|mail_retry)$/.test(fn)) return { data: { ok: true }, error: null };
    return base(fn, args);
  };
  return w;
}
async function overview(w, autoUi) {
  const L = await area(w);
  L.ctx.PAID_AUTO_UI = autoUi === true;
  await btn(L.el, '總覽').click(); await settle(); await settle();
  return L;
}
const NEW = ['owner_stop_queue', 'owner_subscriptions', 'owner_mail_list'];
const called = (w, fn) => w.rpcs.filter(r => r[0] === fn);

run({
  '開關關著、auto 欄都是 0:不呼叫新的函式,畫面沒有自動續訂的段落(請求跟原本一樣)': async () => {
    const w = setup();
    const L = await overview(w, false);
    const heads = L.el.byClass('ow-overview')[0].find(n => n.tagName === 'H3').map(n => n.textContent);
    const okk = NEW.every(f => called(w, f).length === 0) && !heads.includes('待停扣') && !heads.includes('自動續訂') && !heads.includes('通知信');
    return { ok: okk, detail: heads.join() };
  },
  'auto 欄有數字(開關關著也一樣):讀新的三支;待停扣在最上面,照資料庫的順序,剩 3 天以內標紅': async () => {
    const w = setup({ auto: { stop_needed: 2 }, stops: [STOP(), STOP({ id: 'sub-8', email: 'cat@example.com', next_charge_on: '2026-12-20', days_left: 20 })] });
    const L = await overview(w, false);
    const ov = L.el.byClass('ow-overview')[0];
    const heads = ov.find(n => n.tagName === 'H3').map(n => n.textContent);
    const rows = ov.byClass('ow-stop');
    const warn = rows.map(r => r.byClass('ow-when')[0].className.includes('is-warn'));
    const okk = NEW.every(f => called(w, f).length === 1) && heads[0] === '待停扣' && rows.length === 2
      && rows[0].textContent.includes('bob@example.com') && rows[0].textContent.includes('剩 2 天') && warn.join() === 'true,false';
    return { ok: okk, detail: heads.join() + ' ' + warn.join() };
  },
  '已在藍新終止:備註必填,兩段確認才送 owner_mark_gateway_stopped': async () => {
    const w = setup({ auto: { stop_needed: 1 }, stops: [STOP()] });
    const L = await overview(w, true);
    await btn(L.el.byClass('ow-stop')[0], '已在藍新終止').click(); await settle();
    const d = dlg(L);
    await ok(d);
    const noNote = called(w, 'owner_mark_gateway_stopped').length === 0 && /請寫備註/.test(d.textContent);
    await setVal(field(d, 'note'), '已在後台終止');
    await ok(d);
    const once = called(w, 'owner_mark_gateway_stopped').length === 0 && /確定記下/.test(d.textContent);
    await ok(d);
    const sent = called(w, 'owner_mark_gateway_stopped');
    const okk = noNote && once && sent.length === 1 && JSON.stringify(sent[0][1]) === JSON.stringify({ p_sub: 'sub-9', p_note: '已在後台終止' });
    return { ok: okk, detail: JSON.stringify({ noNote, once, sent }) };
  },
  '代為終止要填收信時間(格式)與備註,兩段確認;送出臺北時間;停止提供可勾主管機關要求': async () => {
    const w = setup({ auto: { subscriptions: 1 }, subs: [SUB()] });
    const L = await overview(w, false);
    await btn(L.el.byClass('ow-autos')[0], '代為終止').click(); await settle();
    const d = dlg(L);
    await setVal(field(d, 'note'), '使用者來信');
    await setVal(field(d, 'at'), '12/5 10:03');
    await ok(d);
    const badTime = called(w, 'owner_cancel_subscription').length === 0 && /請照例子寫收信時間/.test(d.textContent);
    await setVal(field(d, 'at'), '2026-12-05 10:03');
    await ok(d); await ok(d);
    const c = called(w, 'owner_cancel_subscription');
    await btn(L.el.byClass('ow-autos')[0], '停止提供').click(); await settle();
    const d2 = dlg(L);
    await pick(field(d2, 'auth'));
    await setVal(field(d2, 'note'), '主管機關來函');
    await ok(d2); await ok(d2);
    const s = called(w, 'owner_stop_subscription');
    const okk = badTime && c.length === 1 && c[0][1].p_received_at === '2026-12-05T10:03:00+08:00' && c[0][1].p_sub === 'sub-1'
      && s.length === 1 && s[0][1].p_authority === true;
    return { ok: okk, detail: JSON.stringify({ badTime, c, s }) };
  },
  '暫停新訂閱:兩段確認;通知信的寄送失敗與暫停寄送可以重寄': async () => {
    const w = setup({ auto: { mail_failed: 1 }, mails: [{ id: 'm1', kind: 'pre_charge', status: 'failed', created_at: NOW, last_error: 'http_422:validation_error' }] });
    const L = await overview(w, false);
    await btn(L.el, '暫停新訂閱').click(); await settle();
    const d = dlg(L); await ok(d); await ok(d);
    const p = called(w, 'owner_set_auto_new_paused');
    await btn(L.el.byClass('ow-mails')[0], '重寄').click(); await settle();
    const r = called(w, 'owner_mail_retry');
    const okk = p.length === 1 && p[0][1].p_paused === true && r.length === 1 && r[0][1].p_id === 'm1' && /扣款前通知/.test(L.el.textContent);
    return { ok: okk, detail: JSON.stringify({ p, r }) };
  },
  '自動續訂區頂列:開放狀態用一般文字(不套膠囊、只寫是或否);暫停新訂閱的按鈕字不換行': async () => {
    const w = setup({ auto: { mail_failed: 1, renew_open: true }, mails: [{ id: 'm1', kind: 'pre_charge', status: 'failed', created_at: NOW, last_error: 'x' }] });
    const L = await overview(w, false);
    const top = L.el.byClass('ow-auto-top')[0];
    const st = top ? top.find(n => /ow-auto-open/.test(n.className || ''))[0] : null;
    const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'css', 'admin-owner.css'), 'utf8');
    const rule = (/\.ow-auto-pause \{([^}]*)\}/.exec(css) || [])[1] || '';
    const okk = !!st && st.textContent === '自動續訂開放：是' && !/ow-state/.test(st.className) && top.textContent === '自動續訂開放：是暫停新訂閱'
      && /white-space:\s*nowrap/.test(rule);
    return { ok: okk, detail: JSON.stringify({ st: st && [st.className, st.textContent], rule }) };
  },
  '待退款的新理由有中文:終止後仍扣款、未依約通知即扣款、重複成立': async () => {
    const w = setup();
    const L = await overview(w, false);
    const R = L.O.REFUND_REASON;
    return { ok: R.after_cancel === '終止後仍扣款' && R.no_notice === '未依約通知即扣款' && R.duplicate === '重複成立', detail: JSON.stringify(R) };
  },
});
