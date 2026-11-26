/* 站長後台的待退款與每期使用狀態(js/admin-owner-overview.js、js/admin-owner-lookup.js、js/admin-owner-core.js)。
   - 總覽最上面「待退款」:照伺服器的順序(期限早的在前)、剩幾天、3 天以內標 is-warn、原因的字;沒有申請時不出現。
   - 查帳號每筆方案付款下面一行使用狀態;有 open 申請:「記下已退款」送申請金額與畫面上的使用狀態;
     can_close 才有「關閉申請」;沒有申請:「退款」旁有「登記退款申請」,已開始使用的要再勾「仍要退款」並寫備註才送 p_force。
   假環境在 tools/owner_test_kit.js。用法:node tools/test_owner_refund.js */
const K = require('./owner_test_kit');
const { FX, ACC, clone, world, settle, area, btn, dlg, field, setVal, ok, lines, run } = K;

const PAM = () => clone(FX['owner_lookup.paid_with_credits'].data);
const NOW = '2026-12-06T02:00:00Z';
const ROW = (id, reason, due, extra) => Object.assign({ id, payment_id: 'p' + id, email: 'u' + id + '@example.test', merchant_trade_no: 'S00000000000' + id,
  amount: 199, reason, channel: 'system', requested_at: NOW, due_at: due, keep_access: false, account_deleted: false, can_close: false }, extra || {});

async function overview(w) {
  const L = await area(w);
  const ov = L.O.overview({});
  L.dom.body.append(ov.el);
  ov.show(); await settle();
  return { L, el: ov.el };
}
async function pam(w, usage) {
  w.usage = usage;
  const L = await area(w);
  L.a.lookup(ACC.pam.email); await settle();
  const pay = L.el.byClass('ow-pay').find(li => li.textContent.includes('學生方案'));
  return { L, pay };
}

const cases = {
  '待退款:最上面一段、照伺服器的順序、剩幾天、3 天以內標 is-warn、六種原因的字、帳號已刪除': async () => {
    const w = world();
    w.queue = { server_now: NOW, rows: [
      ROW(1, 'not_applied', '2026-12-08T16:00:00Z'), ROW(2, 'unused', '2026-12-20T16:00:00Z', { channel: 'me_page' }),
      ROW(3, 'upgrade', '2026-12-21T16:00:00Z', { keep_access: true }), ROW(4, 'owner', '2026-12-22T16:00:00Z', { channel: 'email' }),
      ROW(5, 'account_deleted', '2026-12-22T16:00:00Z', { account_deleted: true }), ROW(6, 'role_changed', '2026-12-23T16:00:00Z')] };
    const { el } = await overview(w);
    const sec = el.byClass('ow-refunds')[0];
    const first = el.byClass('ow-ov-body')[0].children[0];
    const items = sec.byClass('ow-refund');
    const reasons = items.map(li => li.byClass('ow-state')[0].textContent);
    const due = items.map(li => li.byClass('ow-when')[0].textContent);
    const warn = items.map(li => /is-warn/.test(li.byClass('ow-when')[0].className));
    const okk = first === sec && JSON.stringify(reasons) === JSON.stringify(['已收款未開通', '尚未開始使用，使用者申請', '升級名額，比例返還', '站長登記', '刪除帳號', '改為學生'])
      && due[0] === '期限 12/8（剩 3 天）' && due[1] === '期限 12/20（剩 15 天）' && JSON.stringify(warn) === '[true,false,false,false,false,false]'
      && items[0].textContent.includes('S000000000001') && items[0].textContent.includes('新臺幣199元') && items[4].textContent.includes('帳號已刪除')
      && sec.textContent.includes('請在期限前到藍新後台退款，再到查帳號頁按「記下已退款」。');
    return { ok: okk, detail: JSON.stringify({ reasons, due, warn }) };
  },
  '待退款:沒有申請時這段不出現;讀不到時寫原因': async () => {
    const w = world();
    const a = await overview(w);
    const w2 = world(); w2.next.owner_refund_queue = [{ data: null, error: { message: '只有站長可以執行這個動作', code: 'P0001' } }];
    const b = await overview(w2);
    const okk = a.el.byClass('ow-refunds').length === 0 && w.calls('owner_refund_queue').length === 1 && /只有站長可以執行這個動作/.test(b.el.textContent);
    return { ok: okk, detail: b.el.textContent.slice(0, 120) };
  },
  '查帳號:方案付款下面寫使用狀態(班級學生開的寫出學生 Email);寫作批改沒有這一行': async () => {
    const w = world(); const d = PAM();
    const sp = d.payments.find(p => p.item === 'student');
    const { L, pay } = await pam(w, { usage: [{ payment_id: sp.id, first_at: '2026-12-03T12:15:00Z', what: 'reading', via: 'class_student', actor_email: 'kid@example.test' }], requests: [], server_now: NOW });
    const use = pay.byClass('ow-use')[0].textContent;
    const credit = L.el.byClass('ow-pay').find(li => li.textContent.includes('寫作批改')).byClass('ow-use').length;
    const calls = w.calls('owner_payment_usage');
    return { ok: use === '已開始使用　12/03 20:15　閱讀訓練（班級學生 kid@example.test）' && credit === 0 && calls.length === 1 && calls[0].p_who === ACC.pam.email,
      detail: JSON.stringify({ use, credit, calls }) };
  },
  '有 open 申請:「記下已退款」確認框的字與送出的參數;沒有 can_close 就沒有「關閉申請」': async () => {
    const w = world(); const d = PAM();
    const sp = d.payments.find(p => p.item === 'student');
    const req = { id: 9, payment_id: sp.id, reason: 'unused', status: 'open', amount: 199, due_at: '2026-12-20T16:00:00Z', can_close: false };
    const { L, pay } = await pam(w, { usage: [], requests: [req], server_now: NOW });
    const names = pay.find(n => n.tagName === 'BUTTON').map(b => b.textContent).join();
    const reqLine = pay.byClass('ow-req')[0].textContent;
    await btn(pay, '記下已退款').click(); await settle();
    const dl = dlg(L);
    const title = dl.byClass('ac-dialog-h')[0].textContent, okText = dl.byClass('ow-ok')[0].textContent;
    w.next.owner_refund_payment = [{ data: { payment_id: sp.id, moved: 0, credits_taken_back: 0 }, error: null }];
    await ok(dl);
    const a = w.calls('owner_refund_payment')[0];
    const okk = names === '記下已退款' && reqLine === '待退款　新臺幣199元　期限 12/20' && title === '已在藍新後台退款新臺幣199元？' && okText === '記下已退款'
      && JSON.stringify(a) === JSON.stringify({ p_payment: sp.id, p_amount: 199, p_note: null, p_seen_first_use: null, p_seen_none: true });
    return { ok: okk, detail: JSON.stringify({ names, reqLine, title, a }) };
  },
  'can_close 的申請(已收款未開通、已替他開通):有「關閉申請」,要寫備註才送': async () => {
    const w = world(); const d = PAM();
    const sp = d.payments.find(p => p.item === 'student');
    const req = { id: 11, payment_id: sp.id, reason: 'not_applied', status: 'open', amount: 199, due_at: '2026-12-20T16:00:00Z', can_close: true };
    const { L, pay } = await pam(w, { usage: [], requests: [req], server_now: NOW });
    await btn(pay, '關閉申請').click(); await settle();
    const dl = dlg(L);
    await ok(dl);
    const none = w.calls('owner_close_refund_request').length;
    await setVal(field(dl, 'note'), '使用者選擇開通');
    w.next.owner_close_refund_request = [{ data: { id: 11, closed: true }, error: null }];
    await ok(dl);
    const a = w.calls('owner_close_refund_request')[0];
    return { ok: none === 0 && JSON.stringify(a) === JSON.stringify({ p_id: 11, p_note: '使用者選擇開通' }), detail: JSON.stringify({ none, a }) };
  },
  '沒有申請:「退款」旁有「登記退款申請」;沒用過的照送;退款確認框第一行是使用狀態': async () => {
    const w = world(); const d = PAM();
    const sp = d.payments.find(p => p.item === 'student');
    const { L, pay } = await pam(w, { usage: [], requests: [], server_now: NOW });
    const names = pay.find(n => n.tagName === 'BUTTON').map(b => b.textContent).join();
    await btn(pay, '退款').click(); await settle();
    const first = lines(dlg(L))[1];
    await btn(dlg(L), '取消').click(); await settle();
    await btn(pay, '登記退款申請').click(); await settle();
    w.next.owner_request_refund = [{ data: { ok: true, request_id: 3, amount: 199, duplicate: false }, error: null }];
    await ok(dlg(L));
    const a = w.calls('owner_request_refund');
    const okk = names === '退款,登記退款申請' && first === '尚未開始使用' && a.length === 1
      && JSON.stringify(a[0]) === JSON.stringify({ p_payment: sp.id, p_channel: 'email', p_amount: null, p_force: false, p_note: null });
    return { ok: okk, detail: JSON.stringify({ names, first, a }) };
  },
  '登記退款申請遇到已開始使用:第二個確認框寫出使用時間與不退時要寄的告知(時間、項目、異議方式),沒勾「仍要退款」或沒寫備註都不送,勾了才帶 p_force': async () => {
    const w = world(); const d = PAM();
    const sp = d.payments.find(p => p.item === 'student');
    const { L, pay } = await pam(w, { usage: [{ payment_id: sp.id, first_at: '2026-12-03T12:15:00Z', what: 'mock', via: 'self', actor_email: ACC.pam.email }], requests: [], server_now: NOW });
    await btn(pay, '登記退款申請').click(); await settle();
    const MSG = '這一期已開始使用（2026/12/03 20:15），照退款政策不退；仍要退款請勾選確認。';
    w.next.owner_request_refund = [{ data: null, error: { message: MSG, code: 'P0001' } }];
    await ok(dlg(L));
    const d2 = dlg(L);
    const l2 = lines(d2);
    const box = d2.find(n => n.tagName === 'INPUT' && n.attrs.type === 'checkbox')[0];
    const unchecked = box && box.checked === false;
    await setVal(field(d2, 'note'), '使用者來信');
    await ok(d2);
    const blocked = w.calls('owner_request_refund').length;
    box.checked = true; await box.fire('change'); await settle();
    w.next.owner_request_refund = [{ data: { ok: true, request_id: 4, amount: 199, duplicate: false }, error: null }];
    await ok(d2);
    const a = w.calls('owner_request_refund');
    const NOTICE = '本期方案已於2026年12月3日20時15分開始使用（模擬考），依退款政策，本期授權使用費不予退還。對開始使用之時間或項目有異議者，得提出其他資料，以電子郵件寄至rushuplanguage@gmail.com。';
    const okk = l2.includes(MSG) && l2.includes('不退款時，以電子郵件把下面這段寄給使用者：') && l2.includes(NOTICE) && unchecked && blocked === 1 && a.length === 2
      && JSON.stringify(a[1]) === JSON.stringify({ p_payment: sp.id, p_channel: 'email', p_amount: null, p_force: true, p_note: '使用者來信' });
    return { ok: okk, detail: JSON.stringify({ l2, unchecked, blocked, a }) };
  },
  '不退款的告知:班級學生開啟的寫出來;沒有使用紀錄、項目不認得時不產生': async () => {
    const w = world();
    const L = await area(w);
    const O = L.O;
    const got = [O.usedNotice({ first_at: '2026-12-03T12:15:00Z', what: 'reading', via: 'class_student' }), O.usedNotice(null), O.usedNotice({ first_at: 'x', what: 'reading' }),
      O.usedNotice({ first_at: '2026-12-03T12:15:00Z', what: 'nope', via: 'self' })];
    const want = ['本期方案已於2026年12月3日20時15分開始使用（閱讀訓練，班級學生開啟），依退款政策，本期授權使用費不予退還。對開始使用之時間或項目有異議者，得提出其他資料，以電子郵件寄至rushuplanguage@gmail.com。', '', '', ''];
    return { ok: JSON.stringify(got) === JSON.stringify(want), detail: JSON.stringify(got) };
  },
  '使用紀錄讀不到:不當成沒用過(寫原因,退款不帶使用狀態)': async () => {
    const w = world(); const d = PAM();
    const sp = d.payments.find(p => p.item === 'student');
    w.next.owner_payment_usage = [{ data: null, error: { message: 'Could not find the function public.owner_payment_usage', code: 'PGRST202' } }];
    const L = await area(w);
    L.a.lookup(ACC.pam.email); await settle();
    const pay = L.el.byClass('ow-pay').find(li => li.textContent.includes('學生方案'));
    const use = pay.byClass('ow-use')[0].textContent;
    await btn(pay, '退款').click(); await settle();
    const dl = dlg(L);
    w.next.owner_refund_payment = [{ data: { payment_id: sp.id, moved: 0 }, error: null }];
    await ok(dl); await ok(dl);
    const a = w.calls('owner_refund_payment')[0];
    return { ok: /^使用狀態讀不到：/.test(use) && JSON.stringify(a) === JSON.stringify({ p_payment: sp.id, p_amount: null, p_note: null }), detail: JSON.stringify({ use, a }) };
  },
};

run(cases);
