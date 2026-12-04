/* 「我的」頁方案與付款(js/me-billing.js)與條文日期(js/legal-text.js)的測試。
   - 每筆付款的各行字逐字(含 24 時、接續起算的寫法、0 時起算寫前一日 24 時)。
   - 沒用過的期才有「申請全額退款」;兩段確認的字逐字;任一段取消不送;成功與失敗的畫面。
   - 下載條款連結只給格式對、而且有固定網址頁的版本;伺服器回來的字一律是文字節點。
   - LEGAL 的日期函式跑完 tools/fixtures/period_end.json;my_paid_periods 失敗時退回舊的付款紀錄。
   用法:node tools/test_me_billing.js(另外用 TZ=UTC、TZ=Asia/Taipei 各跑一次) */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { fakeDom, settle } = require('./owner_test_kit');

const REPO = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const tryRead = f => { try { return read(f); } catch (e) { return ''; } };
const COMMON = read('js/common.js');
const H_SRC = (COMMON.match(/function h\(tag[\s\S]*?\n}\r?\n/) || [''])[0];
const VEC = JSON.parse(read('tools/fixtures/period_end.json')).vectors;
const NOW = '2026-12-03T12:15:00Z';

function load(o) {
  o = o || {};
  const dom = fakeDom();
  const warns = [], asked = [], rpcs = [];
  const answers = (o.answers || [true, true]).slice();
  const ctx = { console: { warn: (...a) => warns.push(a.join(' ')), log() {}, error() {} }, document: dom.document, setTimeout, clearTimeout, Promise,
    URLSearchParams, localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {}, key: () => null, length: 0 },
    location: { pathname: '/me.html', search: '', href: 'https://x/me.html' }, addEventListener() {} };
  ctx.window = ctx;
  ctx.UI = { confirm: opt => { asked.push(opt); return Promise.resolve(answers.length ? answers.shift() : false); } };
  vm.createContext(ctx);
  vm.runInContext('Date.now = () => ' + Date.parse(NOW) + ';', ctx);   // 沙盒裡的現在固定在 NOW:頁面拿伺服器時間跟裝置時間取晚的,不固定的話寫死的扣款日會隨實際日期進出「9 日前」的範圍
  vm.runInContext(H_SRC, ctx);
  vm.runInContext(tryRead('js/legal-text.js'), ctx);
  if (o.snapshots) ctx.LEGAL = Object.freeze(Object.assign({}, ctx.LEGAL, { snapshots: o.snapshots }));
  vm.runInContext(read('js/paywall.js'), ctx);
  vm.runInContext(tryRead('js/me-billing.js'), ctx);
  ctx.CLOUD = {
    myPaidPeriods: () => { rpcs.push('my_paid_periods'); return o.periodsFail ? Promise.reject(new Error('Could not find the function')) : Promise.resolve(o.data); },
    myBilling: () => { rpcs.push('my_billing'); return Promise.resolve(o.billing || { grants: [], payments: [] }); },
    requestRefundUnused: id => { rpcs.push('request_refund_unused:' + id); return o.refundFail ? Promise.reject(new Error(o.refundFail)) : Promise.resolve(o.refundReply); },
    refreshAccess: () => { rpcs.push('refresh'); return Promise.resolve({}); },
    access: o.access || null,
    mySubscriptions: () => { rpcs.push('my_subscriptions'); return o.subsFail ? Promise.reject(new Error('x')) : Promise.resolve(o.subs || []); },
    cancelMySubscription: id => { rpcs.push('cancel_my_subscription:' + id); return Promise.resolve(o.cancelReply || {}); },
  };
  ctx.PAID_AUTO_UI = o.auto === true;
  const panel = new dom.Node('div'); dom.body.append(panel);
  return { ctx, dom, panel, warns, asked, rpcs, M: ctx.ME_BILLING, G: ctx.LEGAL, P: ctx.PAYWALL };
}
async function draw(o) { const L = load(o); await L.M.fill(L.panel, L.ctx.CLOUD, L.P.billingLines); await settle(); return L; }

const STUDENT = { payment_id: 'p-stu', item: 'student', months: 1, seats: null, amount: 199, method: 'newebpay', status: 'paid',
  merchant_trade_no: 'S2611261523ABCDEFG', paid_at: '2026-11-26T07:23:00Z', created_at: '2026-11-26T07:20:00Z', refunded_at: null, refund_amount: null,
  consent_version: 'terms-2099-01-01', purchase_mode: null, starts_at: '2026-11-26T07:23:00Z', ends_at: '2026-12-26T16:00:00Z', revoked_at: null,
  withdraw_until: '2026-12-03T16:00:00Z', first_used_at: null, refund_request: null, refundable_unused: true };
const TEACHER = Object.assign({}, STUDENT, { payment_id: 'p-tea', item: 'teacher', seats: 30, amount: 890, merchant_trade_no: 'S2611270000TEACHER',
  paid_at: '2026-11-27T02:00:00Z', starts_at: '2026-12-26T16:00:00Z', ends_at: '2027-01-26T16:00:00Z', withdraw_until: '2027-01-03T16:00:00Z',
  first_used_at: '2026-12-03T12:15:00Z', first_used_what: 'reading', first_used_via: 'class_student', refundable_unused: false });
const data = (...periods) => ({ grants: [], payments: [], credit_log: [], server_now: NOW, periods });
const linesOf = li => li.byClass('me-pay-line').map(n => n.textContent);

const cases = {
  '1 每筆付款的各行字逐字(臺北時間;0 時起算寫前一日 24 時;接續起算的解除期限寫法)': async () => {
    const L = await draw({ data: data(STUDENT, TEACHER) });
    const pays = L.panel.byClass('me-pay');
    const t = linesOf(pays[0]), s = linesOf(pays[1]);   // 新的在上面
    const okS = JSON.stringify(s) === JSON.stringify(['方案：學生方案', '金額：新臺幣199元', '使用期間：2026年11月26日15時23分起至2026年12月26日24時止',
      '訂單編號：S2611261523ABCDEFG', '本期解除期限：2026年12月3日24時；本期使用期間屆滿：2026年12月26日24時。']);
    const okT = JSON.stringify(t) === JSON.stringify(['方案：老師方案（學生名額30位）', '金額：新臺幣890元', '使用期間：2026年12月26日24時起至2027年1月26日24時止',
      '訂單編號：S2611270000TEACHER', '本期解除期限：使用期間起算前，或至2027年1月3日24時；本期使用期間：2026年12月26日24時起至2027年1月26日24時止。']);
    return { ok: okS && okT, detail: JSON.stringify({ s, t }) };
  },
  '2 沒用過的期才有「申請全額退款」;用過的寫「已開始使用」、時間、項目(班級學生開啟的寫出來),沒有按鈕': async () => {
    const L = await draw({ data: data(STUDENT, TEACHER) });
    const pays = L.panel.byClass('me-pay');
    const tb = pays[0].byText('申請全額退款').length, sb = pays[1].byText('申請全額退款').length;
    const tu = pays[0].byClass('me-pay-use')[0].textContent, su = pays[1].byClass('me-pay-use')[0].textContent;
    const cls = pays[1].byText('申請全額退款')[0].className;
    return { ok: tb === 0 && sb === 1 && tu === '使用狀態：已開始使用　2026年12月3日20時15分　閱讀訓練（班級學生開啟）' && su === '使用狀態：尚未開始使用' && cls === 'btn me-pay-refund',
      detail: JSON.stringify({ tb, sb, tu, su, cls }) };
  },
  '2b 區塊最後一次放解除及退款之說明、買過的那幾種開始使用之說明、聯絡信箱': async () => {
    const L = await draw({ data: data(STUDENT) });
    const law = L.panel.byClass('me-pay-law').map(n => n.textContent);
    const G = L.G;
    const ok = L.panel.byClass('me-pay-legal').length === 1 && JSON.stringify(law) === JSON.stringify(G.withdraw.concat([G.startUse.student, G.contact]))
      && G.contact === '退款及申訴：rushuplanguage@gmail.com';
    return { ok, detail: JSON.stringify(law).slice(0, 300) };
  },
  '3 兩段確認的字逐字;第一段或第二段取消都不送': async () => {
    const run = async answers => { const L = await draw({ data: data(STUDENT), answers }); await L.panel.byText('申請全額退款')[0].click(); await settle(); return L; };
    const a = await run([false]), b = await run([true, false]);
    const [x, y] = b.asked;
    const ok = a.asked.length === 1 && b.asked.length === 2 && !a.rpcs.some(r => /request_refund/.test(r)) && !b.rpcs.some(r => /request_refund/.test(r))
      && x.title === '申請全額退款？' && x.body === '本期授權使用費新臺幣199元將全額退回原信用卡。送出後本期立即停止使用。' && x.ok === '下一步' && x.cancel === '取消'
      && y.title === '確定申請退款？' && y.body.textContent === '訂單編號：S2611261523ABCDEFG送出後無法撤回；要繼續使用請重新購買。'
      && y.ok === '申請退款' && y.cancel === '取消' && y.danger === true;
    return { ok, detail: JSON.stringify({ a: a.asked.length, b: b.asked.length, x, y: y && { t: y.title, b: y.body.textContent } }) };
  },
  '4 成功:那一塊改「退款處理中」、按鈕拿掉、重新讀使用權、焦點移到那一行': async () => {
    const L = await draw({ data: data(STUDENT), refundReply: { ok: true, request_id: 7, amount: 199, due_at: '2026-12-21T16:00:00Z', duplicate: false } });
    await L.panel.byText('申請全額退款')[0].click(); await settle();
    const li = L.panel.byClass('me-pay')[0];
    const st = li.byClass('me-pay-state')[0];
    const ok = L.rpcs.includes('request_refund_unused:p-stu') && L.rpcs.includes('refresh') && li.byText('申請全額退款').length === 0
      && st.textContent === '退款處理中：新臺幣199元，本站於2026年12月21日24時前辦理退款至原信用卡。' && !st.hidden && L.dom.document.activeElement === st;
    return { ok, detail: JSON.stringify({ rpcs: L.rpcs, st: st.textContent }) };
  },
  '4b 失敗:顯示伺服器的訊息、按鈕恢復': async () => {
    const L = await draw({ data: data(STUDENT), refundFail: '這一期已開始使用，依退款政策不予退還；有疑問請寫信到 rushuplanguage@gmail.com。' });
    const b = L.panel.byText('申請全額退款')[0];
    await b.click(); await settle();
    const msg = L.panel.byClass('me-bill-msg').find(n => /bad/.test(n.className));
    const ok = msg && !msg.hidden && msg.textContent === '這一期已開始使用，依退款政策不予退還；有疑問請寫信到 rushuplanguage@gmail.com。'
      && msg.attrs.role === 'alert' && !b.disabled && b.textContent === '申請全額退款';
    return { ok, detail: JSON.stringify({ msg: msg && msg.textContent, dis: b.disabled, t: b.textContent }) };
  },
  '4c 已申請、已退款的狀態行': async () => {
    const open = Object.assign({}, STUDENT, { refundable_unused: false, revoked_at: NOW, refund_request: { status: 'open', amount: 199, requested_at: NOW, due_at: '2026-12-19T16:00:00Z' } });
    const done = Object.assign({}, STUDENT, { payment_id: 'p2', status: 'refunded', refund_amount: 199, refundable_unused: false, refund_request: { status: 'refunded', amount: 199 } });
    const L = await draw({ data: data(open, done) });
    const st = L.panel.byClass('me-pay-state').map(n => n.textContent);
    return { ok: st[0] === '已退款：新臺幣199元' && st[1] === '退款處理中：新臺幣199元，本站於2026年12月19日24時前辦理退款至原信用卡。', detail: JSON.stringify(st) };
  },
  '5 下載條款連結:格式不對或沒有固定網址頁不放;有的才放(新分頁);伺服器的字是文字節點': async () => {
    const bad = Object.assign({}, STUDENT, { consent_version: 'javascript:alert(1)', merchant_trade_no: '<img src=x onerror=alert(1)>' });
    const L1 = await draw({ data: data(STUDENT, bad) });
    const L2 = await draw({ data: data(STUDENT, bad), snapshots: ['terms-2099-01-01', 'javascript:alert(1)'] });
    const links2 = L2.panel.byClass('me-pay-terms');
    const html = L2.panel.find(n => n._html).length;
    const ok = L1.panel.byClass('me-pay-terms').length === 0 && links2.length === 1 && links2[0].attrs.href === 'terms-2099-01-01.html'
      && links2[0].attrs.target === '_blank' && links2[0].attrs.rel === 'noopener' && html === 0
      && L2.panel.textContent.includes('訂單編號：<img src=x onerror=alert(1)>');
    return { ok, detail: JSON.stringify({ l1: L1.panel.byClass('me-pay-terms').length, l2: links2.map(a => a.attrs.href), html }) };
  },
  '6 LEGAL 的日期函式跑完期滿向量(periodEnd、endDate、endDay、startText)': async () => {
    const { G } = load({});
    const bad = VEC.filter(x => G.periodEnd(x.start, x.months) !== new Date(x.end).toISOString() || G.endDate(x.end) + '24時' !== x.endText);
    const more = [G.startText('2026-11-26T15:23:00+08:00'), G.startText('2026-12-27T00:00:00+08:00'), G.endDay('2026-12-27T00:00:00+08:00'),
      G.startDay('2026-11-26T15:23:00+08:00'), G.periodEnd('x', 1), G.periodEnd('2026-11-26T15:23:00+08:00', 0), G.endDate(null), G.pageName('vocab'), G.pageName('index')];
    const ok = bad.length === 0 && JSON.stringify(more) === JSON.stringify(['2026年11月26日15時23分', '2026年12月26日24時', '2026/12/26', '2026/11/26', '', '', '', '單字訓練', ''])
      && Object.isFrozen(G) && G.version === (/CONSENT_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(REPO, 'supabase/functions/_shared/products.ts'), 'utf8')) || [])[1];
    return { ok, detail: JSON.stringify({ bad: bad.map(x => x.start), more }) };
  },
  '2c 自己開啟的寫頁面名稱;項目代號不認得只寫時間;舊資料庫沒有項目也只寫時間': async () => {
    const self = Object.assign({}, TEACHER, { first_used_via: 'self', first_used_what: 'vocab' });
    const odd = Object.assign({}, TEACHER, { payment_id: 'p3', first_used_via: 'self', first_used_what: '<b>x</b>' });
    const old = Object.assign({}, TEACHER, { payment_id: 'p4', first_used_via: undefined, first_used_what: undefined });
    const M = load({}).M;
    const got = [M.useLine(self), M.useLine(odd), M.useLine(old)];
    const ok = JSON.stringify(got) === JSON.stringify(['使用狀態：已開始使用　2026年12月3日20時15分　單字訓練', '使用狀態：已開始使用　2026年12月3日20時15分',
      '使用狀態：已開始使用　2026年12月3日20時15分']);
    return { ok, detail: JSON.stringify(got) };
  },
  '2d 使用期間那一段跟付款紀錄同一種日期寫法(「起至…24時止」)': async () => {
    const grants = [{ kind: 'student', source: 'paid', starts_at: '2026-11-26T07:23:00Z', ends_at: '2026-12-26T16:00:00Z', revoked_at: null },
      { kind: 'teacher', source: 'comp', seats: 10, starts_at: '2026-11-26T07:23:00Z', ends_at: null, revoked_at: null }];
    const L = await draw({ data: Object.assign(data(STUDENT), { grants }) });
    const sec = L.panel.byClass('me-bill-sec')[0];
    const rows = sec.byClass('me-bill-list')[0].children.map(n => n.textContent);
    const ok = JSON.stringify(rows) === JSON.stringify(['學生方案（付費）：2026年11月26日15時23分起至2026年12月26日24時止', '老師方案（贈送，10位以內）：2026年11月26日15時23分起，無期限']);
    return { ok, detail: JSON.stringify(rows) };
  },
  '1b 升級時被切短的原方案:屆滿不是臺北 0 時的,使用期間與付款紀錄寫到幾時幾分(服務條款第十三條第四項:顯示實際之使用期間)': async () => {
    const cut = Object.assign({}, TEACHER, { payment_id: 'p-cut', seats: 10, amount: 390, merchant_trade_no: 'S2612101530CUTTEST', paid_at: '2026-12-10T13:30:00Z',
      starts_at: '2026-12-10T13:30:00Z', ends_at: '2026-12-12T13:30:00Z', withdraw_until: '2026-12-18T16:00:00Z', first_used_at: null, refundable_unused: false });
    const grants = [{ kind: 'teacher', source: 'paid', seats: 10, starts_at: '2026-12-10T13:30:00Z', ends_at: '2026-12-12T13:30:00Z', revoked_at: null }];
    const L = await draw({ data: Object.assign(data(cut), { grants }) });
    const rows = L.panel.byClass('me-bill-sec')[0].byClass('me-bill-list')[0].children.map(n => n.textContent);
    const lines = linesOf(L.panel.byClass('me-pay')[0]);
    const want = ['方案：老師方案（學生名額10位）', '金額：新臺幣390元', '使用期間：2026年12月10日21時30分起至2026年12月12日21時30分止',
      '訂單編號：S2612101530CUTTEST', '本期解除期限：2026年12月18日24時；本期使用期間屆滿：2026年12月12日21時30分。'];
    const ok = JSON.stringify(rows) === JSON.stringify(['老師方案（付費，10位以內）：2026年12月10日21時30分起至2026年12月12日21時30分止'])
      && JSON.stringify(lines) === JSON.stringify(want);
    return { ok, detail: JSON.stringify({ rows, lines }) };
  },
  '1c 自動續訂的付款寫「本期金額」;解除及退款之說明之後加「自動續訂之各期，分別適用前三段。」;單次購買照舊': async () => {
    const auto = Object.assign({}, STUDENT, { payment_id: 'p-auto', purchase_mode: 'auto' });
    const L = await draw({ data: data(auto) });
    const L2 = await draw({ data: data(STUDENT) });
    const law = L.panel.byClass('me-pay-law').map(n => n.textContent), law2 = L2.panel.byClass('me-pay-law').map(n => n.textContent);
    const G = L.G;
    const ok = linesOf(L.panel.byClass('me-pay')[0])[1] === '本期金額：新臺幣199元' && linesOf(L2.panel.byClass('me-pay')[0])[1] === '金額：新臺幣199元'
      && JSON.stringify(law) === JSON.stringify(G.withdraw.concat([G.withdrawAuto, G.startUse.student, G.contact]))
      && JSON.stringify(law2) === JSON.stringify(G.withdraw.concat([G.startUse.student, G.contact]));
    return { ok, detail: JSON.stringify({ a: linesOf(L.panel.byClass('me-pay')[0])[1], law: law.length, law2: law2.length }) };
  },
  '2e 全額退款的金額照伺服器算的(升級返還已退時扣掉)': async () => {
    const p = Object.assign({}, STUDENT, { refund_full_amount: 150 });
    const L = await draw({ data: data(p), answers: [false] });
    await L.panel.byText('申請全額退款')[0].click(); await settle();
    return { ok: L.asked[0] && L.asked[0].body === '本期授權使用費新臺幣150元將全額退回原信用卡。送出後本期立即停止使用。', detail: JSON.stringify(L.asked[0]) };
  },
  '2f 樣式:付款紀錄每一行(含使用狀態)同字級同間距、使用狀態不另用淡色;付款完成畫面的欄位行跟說明行同一個間距': async () => {
    const css = read('css/paid.css');
    const one = (/\.me-pay-line, \.me-pay-use, \.me-pay-state, \.me-pay-more \{([^}]*)\}/.exec(css) || [])[1] || '';
    const legal = (/\.pay-result\.is-legal \.pay-line \{([^}]*)\}/.exec(css) || [])[1] || '';
    const law = (/\.pay-law \{([^}]*)\}/.exec(css) || [])[1] || '';
    const mt = s => (/margin:\s*([^;]+);/.exec(s) || [])[1];
    const checks = [/margin:\s*0 0 4px/.test(one), !/\.me-pay-use\s*\{/.test(css), /font-size:\s*14\.5px/.test(legal), mt(legal) === mt(law)];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') };
  },
  '7 my_paid_periods 讀不到:退回舊的付款紀錄畫法': async () => {
    const billing = { grants: [], payments: [{ id: 'x', item: 'student', months: 1, amount: 199, method: 'bank', status: 'paid', paid_at: '2026-11-26T07:23:00Z', created_at: '2026-11-26T07:23:00Z' }] };
    const L = await draw({ periodsFail: true, billing });
    const t = L.panel.textContent;
    const ok = L.rpcs.join() === 'my_paid_periods,my_billing' && /付款紀錄/.test(t) && /2026\/11\/26 學生方案 一個月 NT\$ 199/.test(t) && L.panel.byClass('me-pay').length === 0 && L.warns.length === 1;
    return { ok, detail: JSON.stringify({ rpcs: L.rpcs, t: t.slice(0, 160) }) };
  },
  'A1 自動續訂區:PAID_AUTO_UI 關著而且使用權沒有自動續訂,不讀委託(請求跟原本一樣)': async () => {
    const L = await draw({ data: data(STUDENT), access: { auto: null } });
    const L2 = await draw({ data: data(STUDENT) });
    return { ok: L.rpcs.join() === 'my_paid_periods' && L2.rpcs.join() === 'my_paid_periods' && L.panel.byClass('me-auto').length === 0, detail: L.rpcs.join() };
  },
  'A2 自動續訂中:方案、次期扣款資訊與終止自動續訂之效果逐字;按鈕描邊(這一區沒有實色);期次寫第 n 期': async () => {
    const sub = { id: 's1', kind: 'student', seats: null, amount: 199, status: 'active', next_charge_on: '2027-01-26', current_end: '2027-01-26T16:00:00Z' };
    const auto = Object.assign({}, STUDENT, { purchase_mode: 'auto', period_seq: 2 });
    const L = await draw({ data: data(auto), auto: true, subs: [sub] });
    const box = L.panel.byClass('me-auto')[0];
    const t = box ? box.find(n => n.tagName === 'P' && !n.hidden).map(n => n.textContent) : [];
    const btn = box ? box.byText('終止自動續訂')[0] : null;
    const first = L.panel.children[0];
    const checks = [
      L.rpcs.join() === 'my_paid_periods,my_subscriptions',
      JSON.stringify(t) === JSON.stringify(['自動續訂（每月自動扣款）　學生方案',
        '自動續訂（每月自動扣款）：次期扣款日2027年1月26日，扣款金額新臺幣199元。扣款日7日前以電子郵件通知。得隨時於『我的』頁面或以電子郵件寄至rushuplanguage@gmail.com終止自動續訂。',
        '終止後，本站不再為使用者購買次期方案；終止後仍有扣款者，本站不開通該期方案，並於知悉之次日起15日內全額返還，使用者無須申請。當期得使用至屆滿。']),
      !!btn && btn.className === 'btn me-auto-cancel', box.find(n => /\bprimary\b/.test(n.className || '')).length === 0,
      first && /me-autos/.test(first.className),
      linesOf(L.panel.byClass('me-pay')[0]).includes('期次：第2期') && linesOf(L.panel.byClass('me-pay')[0]).includes('本期金額：新臺幣199元'),
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify(t).slice(0, 200) };
  },
  'A3 終止:確認文字逐字(帶已付最後一期的屆滿日)、確認終止與取消;取消不送;終止後換成終止完成文字並重讀': async () => {
    const sub = { id: 's1', kind: 'teacher', seats: 30, amount: 890, status: 'active', next_charge_on: '2027-02-26', current_end: '2027-02-26T16:00:00Z' };
    const no = await draw({ data: data(STUDENT), auto: true, subs: [sub], answers: [false] });
    await no.panel.byText('終止自動續訂')[0].click(); await settle();
    const L = await draw({ data: data(STUDENT), auto: true, subs: [sub], answers: [true], cancelReply: { cancelled_at: '2026-12-05T02:03:00Z', current_end: '2027-02-26T16:00:00Z' } });
    await L.panel.byText('終止自動續訂')[0].click(); await settle(); await settle();
    const q = L.asked[0] || {};
    const checks = [
      !no.rpcs.some(r => /cancel/.test(r)),
      q.body === '使用者點選『確認終止』時，自動續訂即告終止。終止後，本站不再為使用者購買次期方案。當期使用期間至2027年2月26日24時止，使用者得使用至屆滿。終止後仍有扣款者，本站全額返還。',
      q.ok === '確認終止' && q.cancel === '取消',
      L.rpcs.includes('cancel_my_subscription:s1'),
      L.rpcs.filter(r => r === 'my_subscriptions').length === 2,
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify({ q, rpcs: L.rpcs }) };
  },
  'A4 已終止、當期還沒屆滿:使用者終止寫終止完成全文;其他事由(扣款失敗等)不放區塊、不借用終止完成的字;讀取失敗寫讀取失敗': async () => {
    const base = { id: 's1', kind: 'student', amount: 199, current_end: '2027-01-26T16:00:00Z', current_open: true };
    const L = await draw({ data: data(STUDENT), auto: true, subs: [Object.assign({ status: 'cancelled', cancelled_at: '2026-12-05T02:03:00Z' }, base),
      Object.assign({ status: 'ended', ended_at: '2026-12-26T00:00:00Z', end_reason: 'charge_failed' }, base, { id: 's2' })] });
    const t = L.panel.byClass('me-auto').map(b => b.byClass('me-pay-line').map(n => n.textContent).join(''));
    const F = await draw({ data: data(STUDENT), auto: true, subsFail: true });
    const checks = [
      t[0] === '自動續訂已於2026年12月5日10時3分終止。當期使用期間至2027年1月26日24時止。終止後仍有扣款者，本站不開通該期方案，並於知悉之次日起15日內全額返還，使用者無須申請。',
      t.length === 1 && L.M.doneText(Object.assign({ status: 'ended', ended_at: '2026-12-26T00:00:00Z' }, base)) === '',
      L.panel.byText('終止自動續訂').length === 0,
      /讀取失敗，請重新整理。/.test(F.panel.textContent) && F.panel.byClass('me-pay').length === 1,
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify(t) };
  },
  'A6 扣款前通知:次期扣款日 9 日前 0 時起顯示四款(扣款日與金額、次期使用期間、終止方式、當期使用情形)與解除及退款、開始使用之說明;之前不顯示': async () => {
    const sub = { id: 's1', kind: 'student', seats: null, amount: 199, status: 'active', next_charge_on: '2026-12-10', current_end: '2026-12-09T16:00:00Z',
      next_starts_at: '2026-12-09T16:00:00Z', next_ends_at: '2027-01-09T16:00:00Z', current_first_use_at: '2026-12-02T03:04:00Z' };
    const L = await draw({ data: data(STUDENT), auto: true, subs: [sub] });
    const pre = L.panel.byClass('me-auto-pre')[0];
    const t = pre ? pre.find(n => n.tagName === 'P').map(n => n.textContent) : [];
    const G = L.G;
    const want = ['扣款前通知', '扣款日及扣款金額：2026年12月10日，新臺幣199元。', '次期使用期間：2026年12月9日24時起至2027年1月9日24時止。',
      '終止自動續訂之方式：得隨時於本頁點選『終止自動續訂』，或以電子郵件寄至rushuplanguage@gmail.com，通知本站終止自動續訂。',
      '當期使用情形：已於2026年12月2日11時4分開始使用。'].concat(G.withdraw, [G.withdrawAuto, G.startUse.student]);
    const U = await draw({ data: data(STUDENT), auto: true, subs: [Object.assign({}, sub, { current_first_use_at: null })] });
    const ut = U.panel.byClass('me-auto-pre')[0] ? U.panel.byClass('me-auto-pre')[0].find(n => n.tagName === 'P').map(n => n.textContent) : [];
    const E = await draw({ data: data(STUDENT), auto: true, subs: [Object.assign({}, sub, { next_charge_on: '2026-12-13' })] });
    const checks = [JSON.stringify(t) === JSON.stringify(want), ut[4] === '當期使用情形：尚未開始使用。', E.panel.byClass('me-auto-pre').length === 0,
      pre && L.panel.byClass('me-auto')[0].byText('終止自動續訂').length === 1];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify(t).slice(0, 300) };
  },
  'A5 使用權說有自動續訂(PAID_AUTO_UI 關著也一樣)就讀委託;沒有自動續訂的委託不放區塊': async () => {
    const L = await draw({ data: data(STUDENT), access: { auto: { student: { next_charge_on: '2027-01-26' } } }, subs: [] });
    return { ok: L.rpcs.join() === 'my_paid_periods,my_subscriptions' && L.panel.byClass('me-auto').length === 0, detail: L.rpcs.join() };
  },
  '8 寫作批改等舊紀錄照一行寫法;沒有方案就不放解除及退款': async () => {
    const credit = { payment_id: 'c1', item: 'credits', credits: 5, months: null, amount: 650, method: 'bank', status: 'paid', paid_at: '2026-10-10T02:00:00Z', created_at: '2026-10-10T02:00:00Z' };
    const L = await draw({ data: data(credit) });
    const t = L.panel.textContent;
    return { ok: /寫作批改 5 篇/.test(t) && L.panel.byClass('me-pay').length === 0 && L.panel.byClass('me-pay-legal').length === 0, detail: t.slice(0, 160) };
  },
};

(async () => {
  let pass = 0;
  for (const [name, fn] of Object.entries(cases)) {
    let r;
    try { r = await fn(); } catch (e) { r = { ok: false, detail: '例外 ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' ') : e) }; }
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + r.detail);
  }
  console.log(pass + ' / ' + Object.keys(cases).length + ' 通過');
  process.exit(pass === Object.keys(cases).length ? 0 : 1);
})();
