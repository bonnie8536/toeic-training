/* 購買視窗(js/buy-dialog.js)與它的條文(js/buy-text.js)的測試。全部用假的 document 跑,不連網。
   - 勾選框載入時都沒勾;沒勾齊「下一步」不能按;每個畫面恰好一顆實色主按鈕。
   - 視窗上的字跟本站公告的購買前確認事項逐字相同:下面的 WANT 是條文原文(【】是要代入的值)。
   - 自動續訂的字只在 PAID_AUTO_UI 打開時出現;換購買方式時勾選清空。
   - 第二畫面送出的只有 {sku, mode, consents, version};伺服器的錯誤顯示在第二畫面,按鈕恢復;送出中 Esc 不關。
   用法:node tools/test_buy_dialog.js(另外用 TZ=UTC、TZ=Asia/Taipei 各跑一次) */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { fakeDom, settle } = require('./owner_test_kit');

const REPO = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const tryRead = f => { try { return read(f); } catch (e) { return ''; } };
const H_SRC = (read('js/common.js').match(/function h\(tag[\s\S]*?\n}\r?\n/) || [''])[0];
const SRC = ['js/plans-config.js', 'js/legal-text.js', 'js/buy-text.js', 'js/buy-dialog.js', 'js/checkout.js'].map(tryRead);
const RESULT_SRC = tryRead('js/pay-result.js');
const USER = { id: '3f2b8c1e-7d4a-4b9e-9c21-5a6e8f0d1b72', email: 's@x.com' };
const GOOD = { action: 'https://core.newebpay.com/MPG/mpg_gateway', order_no: 'S261126152300AB12C3D',
  fields: { MerchantID: 'MS0000000001', TradeInfo: 'ab'.repeat(8), TradeSha: 'C'.repeat(64), Version: '2.3' } };

/* 購買前確認事項的條文原文(【】是要代入的值) */
const WANT = Object.freeze({
  startUseStudent: '開始使用，指使用期間起算後，首次於登入狀態下，自行開啟須購買方案始得使用之練習頁面。開啟付款完成後自動導向之頁面，不屬開始使用。',
  startUseTeacher: '開始使用，指使用期間起算後，首次有下列情形之一：班級學生經由本人之老師方案，開啟須購買方案始得使用之頁面；本人於登入狀態下，自行開啟須購買方案始得使用之練習頁面。建立班級或邀請碼、學生加入班級，或開啟付款完成後自動導向之頁面，均不屬開始使用。',
  withdraw: '使用期間起算前，或使用期間起算日之次日起7日內尚未開始使用者，使用者得以電子郵件寄至rushuplanguage@gmail.com或以書面通知本站解除方案契約，本站應返還全部授權使用費。該期開始使用後，不適用消費者保護法第十九條第一項七日內解除契約之規定。\n使用期間起算後尚未開始使用者，得於該期使用期間屆滿前，以『我的』頁面、電子郵件或書面通知本站終止方案契約，本站應返還該期全部授權使用費。\n該期開始使用後終止者，除退款政策第六條、第七條所定情形外，該期授權使用費不予退還，使用者得繼續使用至該期使用期間屆滿。',
  withdrawAuto: '自動續訂之各期，分別適用前三段。',
  cancelEffect: '終止後，本站不再為使用者購買次期方案；終止後仍有扣款者，本站不開通該期方案，並於知悉之次日起15日內全額返還，使用者無須申請。當期得使用至屆滿。',
  modeAuto: '自動續訂（每月自動扣款）',
  modeSingle: '單次購買（1個月，到期不扣款）',
  plan: '方案：【方案名稱】',
  feeSingle: '授權使用費：新臺幣【金額】元，一次付清，本站不另收取其他費用。',
  feeAuto: '授權使用費：每期新臺幣【金額】元。首期於付款時扣款；第二期起，於每月【首期扣款日之日】日扣款，該月無該日者，於該月末日扣款。本站調整授權使用費者，依服務條款第十八條辦理。本站不另收取其他費用。',
  periodNow: '使用期間：1個月，自本站完成開通時起算，至次月相當日之24時止。',
  periodAfter: '使用期間：1個月，自【原方案或試用期間屆滿之日期時間】起算，至【屆滿日期】24時止。原方案之方案契約解除或終止者，依退款政策第十二條第三項提前起算。',
  periodTrialUp: '使用期間：1個月，自本站完成開通時起算，至次月相當日之24時止。老師方案試用期間同時屆滿，剩餘試用期間不予保留。',
  periodUpgrade: '使用期間：1個月，自本站完成開通時起算。原方案之方案契約同時終止，本站應依退款政策第七條計算，返還原方案尚未使用之授權使用費。原方案為自動續訂者，其自動續訂同時終止。',
  periodAuto: '使用期間：每期1個月。首期自首期扣款成功時起算，至【屆滿日期】24時止；其後各期自前一期屆滿時起算。',
  trialAuto: '所選方案之試用期間原至【試用屆滿日期時間】，尚餘【X日X小時】，將於首期起算時提前屆滿，剩餘試用期間不予保留。選擇單次購買者，自試用期間屆滿時起算。',
  activation: '開通方式：付款完成後於線上開通，不寄送實體商品。',
  renewSingle: '使用期間屆滿，方案契約即告終止，本站不再扣款。',
  renewAuto: '本站於每期扣款日7日前，以電子郵件及『我的』頁面通知扣款日及金額。使用者得隨時於『我的』頁面或以電子郵件寄至rushuplanguage@gmail.com終止自動續訂。',
  device: '使用本服務應具備之設備：【瀏覽器種類及最低版本】、能播放音訊及連接網際網路之裝置。',
  paySingle: '本站僅接受信用卡一次付清。使用者點選『確認並前往付款』後，應於藍新金流之付款頁輸入信用卡資料，本站不取得完整卡號。',
  payAuto: '本站以信用卡定期定額方式扣款，由藍新金流處理：首期於付款時扣款，第二期以後各期於每期扣款日以同一信用卡扣款。使用者點選『確認並前往付款』後，應於藍新金流之付款頁輸入信用卡資料，本站不取得完整卡號。',
  linkTerms: '服務條款',
  linkRefund: '退款政策',
  linkPrivacy: '隱私權政策',
  terms: '本人已閱讀並同意服務條款及退款政策，並同意以電子文件作為意思表示之方式。',
  exclusionSingle: '本人同意本站於本期使用期間起算時即提供本服務。本人已知悉：使用期間起算後，本人開始使用時起，本期不適用消費者保護法第十九條第一項七日內解除契約之規定；除退款政策第六條、第七條所定情形外，本期授權使用費不予退還，本人得使用至本期屆滿。本期尚未開始使用者，得於本期使用期間屆滿前終止並請求返還本期全部授權使用費。',
  exclusionAuto: '本人同意本站於本期及自動續訂各期之使用期間起算時即提供本服務。本人已知悉：各期使用期間起算後，本人開始使用時起，該期不適用消費者保護法第十九條第一項七日內解除契約之規定；除退款政策第六條、第七條所定情形外，該期授權使用費不予退還，本人得使用至該期屆滿。尚未開始使用之期，得於該期使用期間屆滿前終止並請求返還該期全部授權使用費。',
  span: '本期使用期間：【起算日期時間】起至【屆滿日期】24時止',
  autoRenew: '本人同意自動續訂：本站於每期使用期間屆滿時，以同一方案為本人購買次期方案，並於每月【首期扣款日之日】日（該月無該日者，於該月末日）以本人本次付款之信用卡扣繳新臺幣【金額】元，至自動續訂依服務條款終止時止。首期使用期間自【起算日期時間】起至【屆滿日期】24時止。本站於每期扣款日7日前以電子郵件通知。本人得隨時於『我的』頁面或以電子郵件終止自動續訂；終止後，本站不再為本人購買次期方案，終止後仍有扣款者，本站不開通該期方案並全額返還，當期得使用至屆滿。自動續訂各期之解除及退款，適用本人於本畫面勾選之排除七日內解除契約之同意及退款政策第二條、第五條之規定。',
  ageSingle: '本人已滿18歲；或本人未滿18歲，已取得法定代理人對本次購買之同意。',
  ageAuto: '本人已滿18歲；或本人未滿18歲，已取得法定代理人對本次購買及自動續訂各期扣款之同意。',
  ageNoteSingle: '未滿18歲者購買方案，應經法定代理人同意；未經同意者，除有民法第八十三條之情形外，本次購買之方案契約不生效力，本站應依退款政策第六條返還已支付之授權使用費。',
  ageNoteAuto: '未滿18歲者購買方案，應經法定代理人同意；未經同意者，除有民法第八十三條之情形外，本次購買及自動續訂各期之方案契約不生效力，本站應依退款政策第六條返還已支付之授權使用費。',
  next: '下一步',
  confirmTitle: '訂購內容確認',
  seller: '經營者：衝衝英文　客服信箱：rushuplanguage@gmail.com',
  confirmPlan: '方案：【方案名稱】',
  amountSingle: '金額：新臺幣【金額】元',
  amountAuto: '金額：每期新臺幣【金額】元；首期於付款時扣款，第二期起於每月【首期扣款日之日】日扣款，該月無該日者，於該月末日扣款。',
  confirmActivation: '開通方式：付款完成後於線上開通，不寄送實體商品。',
  endSingle: '到期即終止，本站不再扣款。',
  endAuto: '自動續訂（每月自動扣款）。扣款日7日前以電子郵件通知；得隨時於『我的』頁面或以電子郵件終止。',
  complaint: '申訴及退款：rushuplanguage@gmail.com。本站應自接獲申訴之日起15日內妥適處理。',
  version: '條款版本：【版本代號】',
  ok: '確認並前往付款',
  back: '返回修改',
  note: '使用者點選『確認並前往付款』後，方案契約成立；方案契約於付款完成時生效。',
  doneTitle: '付款成功',
  donePlan: '方案：【方案名稱】',
  doneAmountSingle: '金額：新臺幣【金額】元',
  doneAmountAuto: '本期金額：新臺幣【金額】元',
  doneSpan: '使用期間：【起算日期時間】起至【屆滿日期】24時止',
  order: '訂單編號：【訂單編號】',
  doneWithdraw: '本期解除期限：【解除期限之末日】24時；本期使用期間屆滿：【屆滿日期】24時。',
  doneWithdrawQueued: '本期解除期限：使用期間起算前，或至【解除期限之末日】24時；本期使用期間：【起算日期時間】起至【屆滿日期】24時止。',
  doneAuto: '自動續訂（每月自動扣款）：次期扣款日【日期】，扣款金額新臺幣【金額】元。扣款日7日前以電子郵件通知。得隨時於『我的』頁面或以電子郵件寄至rushuplanguage@gmail.com終止自動續訂。',
  contact: '退款及申訴：rushuplanguage@gmail.com',
  doneLink: '下載本次同意之服務條款及退款政策',
  unappliedTitle: '已收到付款，尚未開通',
  unappliedLine: '本站未於付款完成後開通所購方案者，使用者得依退款政策第六條請求返還已支付之全部授權使用費，或請求本站開通所購方案或延長使用期間。聯絡信箱：rushuplanguage@gmail.com',
});

/* 把【】依序換成給的值 */
function fill(tpl, vals) { let i = 0; return tpl.replace(/【[^】]*】/g, () => String(vals[i++])); }
const WITHDRAW = WANT.withdraw.split('\n');
const UPGRADE_SINGLE = WANT.periodUpgrade.replace('原方案為自動續訂者，其自動續訂同時終止。', '');

/* 時間:伺服器現在是臺北 2026-11-26 15:23 */
const NOW = '2026-11-26T07:23:00Z';
const PAST = { active: false, source: null, until: '2026-11-01T00:00:00Z', trial_until: '2026-11-01T00:00:00Z', paid_through: null, server_now: NOW,
  teacher_purchase_allowed: true, teacher_source: null, teacher_active: false, teacher_until: null,
  plan_starts: { student: NOW, teacher10: NOW, teacher30: NOW, teacher60: NOW }, plan_cuts: { teacher10: false, teacher30: false, teacher60: false } };
const acc = over => Object.assign({}, PAST, over);

function load(o) {
  o = o || {};
  const dom = fakeDom();
  const calls = [];
  const ctx = { console: { warn() {}, log() {}, error() {} }, setTimeout: fn => { setImmediate(fn); return 0; }, clearTimeout() {}, URLSearchParams, Date, JSON, Promise,
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} }, document: dom.document,
    location: { search: o.search || '', pathname: '/pricing.html', href: 'https://x/pricing.html' }, addEventListener() {} };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC[0], ctx);
  vm.runInContext(H_SRC, ctx);
  ctx.PAID_UI = true;
  ctx.PAID_AUTO_UI = o.auto === true;
  for (const s of SRC.slice(1, 4)) vm.runInContext(s, ctx);
  if (o.device !== undefined) ctx.LEGAL = Object.freeze(Object.assign({}, ctx.LEGAL, { device: o.device }));
  if (o.snapshots) ctx.LEGAL = Object.freeze(Object.assign({}, ctx.LEGAL, { snapshots: o.snapshots }));
  const access = o.access === undefined ? acc({}) : o.access;
  ctx.CLOUD = Object.assign({ enabled: true, ready: Promise.resolve(), user: USER, access, accessReady: Promise.resolve(access),
    startCheckout: (...a) => { calls.push(a); return Promise.resolve(GOOD); }, isOwner: async () => false }, o.cloud || {});
  vm.runInContext(SRC[4], ctx);
  return { ctx, dom, K: ctx.CHECKOUT, calls };
}
function open(o, group) {
  const L = load(o);
  L.K.buyDialog(group || 'student', null);
  L.box = L.dom.body.byClass('modal-buy')[0] || null;
  return L;
}
const inputs = (box, type) => box.find(n => n.tagName === 'INPUT' && n.attrs.type === type);
const boxes = box => inputs(box, 'checkbox');
const modeRadio = (box, v) => inputs(box, 'radio').find(n => n.attrs.name === 'buy-mode' && n.attrs.value === v);
const skuRadio = (box, v) => inputs(box, 'radio').find(n => n.attrs.name === 'buy-sku' && n.attrs.value === v);
const btnOf = (box, t) => box.byText(t)[0] || null;
const primaries = box => box.find(n => n.tagName === 'BUTTON' && /\bbtn\b/.test(n.className) && /\bprimary\b/.test(n.className) && !n.hidden);
async function tick(n) { n.checked = true; await n.fire('change'); await settle(); }
async function untick(n) { n.checked = false; await n.fire('change'); await settle(); }
async function checkAll(box) { for (const c of boxes(box)) await tick(c); }
async function pickSku(L, v) { inputs(L.box, 'radio').filter(x => x.attrs.name === 'buy-sku').forEach(x => { x.checked = false; }); await tick(skuRadio(L.box, v)); }
/* 畫面上只放文字的元素(葉子)的字,依序 */
function leaves(node) {
  return node.find(n => n.nodeType === 1 && !n.hidden && n.children.length > 0 && n.children.every(c => c.nodeType === 3) && n.textContent !== '')
    .map(n => n.textContent);
}
const body = box => box.byClass('buy-body')[0];
async function toConfirm(L) { await checkAll(L.box); await btnOf(L.box, '下一步').fire('click'); await settle(); }

/* 文案規則:沒有 emoji、破折號、「不是…而是」,中文旁邊的標點是全形 */
function copyProblems(s) {
  const out = [];
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s)) out.push('emoji');
  if (/[—–]|──/.test(s)) out.push('破折號');
  if (/不是[^。！？\n]{0,30}而是/.test(s)) out.push('不是…而是');
  const han = '[一-鿿]';
  if (new RegExp(han + '\\s*[,;:?!]|[,;:]\\s*' + han).test(s)) out.push('半形標點');
  if (/[!！]/.test(s)) out.push('驚嘆號');
  return out;
}
const cmp = (got, want) => JSON.stringify(got) === JSON.stringify(want);
const diffAt = (got, want) => { for (let i = 0; i < Math.max(got.length, want.length); i++) if (got[i] !== want[i]) return i + ': ' + JSON.stringify([got[i], want[i]]); return ''; };

/* 學生方案、無試用及有效方案、單次購買時第一畫面的內容(選擇項目以下、按鈕以上),照順序 */
function firstScreenStudent(device) {
  return [
    fill(WANT.plan, ['學生方案']), fill(WANT.feeSingle, ['199']), WANT.periodNow,
    WANT.exclusionSingle, WANT.startUseStudent, fill(WANT.span, ['本站完成開通時', '2026年12月26日']),
    WANT.activation, WANT.renewSingle, ...WITHDRAW, fill(WANT.device, [device]), WANT.paySingle,
    WANT.linkTerms, WANT.linkRefund, WANT.linkPrivacy,
    WANT.terms, WANT.ageSingle, WANT.ageNoteSingle,
  ];
}

const cases = {
  'PAID_AUTO_UI 沒開:沒有購買方式、只有單次購買的字、三個勾選框都沒勾;少勾任何一個「下一步」都不能按': async () => {
    const L = open({});
    if (!L.box) return { ok: false, detail: '沒有視窗' };
    const cb = boxes(L.box);
    const next = btnOf(L.box, '下一步');
    const states = [!!next && next.disabled === true];
    for (let k = 0; k < cb.length; k++) {
      for (const c of cb) await untick(c);
      for (const c of cb.filter((x, i) => i !== k)) await tick(c);
      states.push(next.disabled === true);
    }
    await checkAll(L.box);
    const checks = [
      inputs(L.box, 'radio').filter(n => n.attrs.name === 'buy-mode').length === 0,
      !/自動續訂|每月自動扣款|定期定額/.test(L.box.textContent),
      cmp(cb.map(c => c.attrs.value), ['exclusion_single', 'terms', 'age_single']),
      states.every(Boolean) && states.length === 4,
      next.disabled === false,
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify(states) };
  },
  'PAID_AUTO_UI 打開:兩種購買方式都沒選、「下一步」不能按;自動續訂多一項勾選;換方式勾選清空;試用中寫試用原至何時、尚餘幾日幾小時': async () => {
    const trial = acc({ active: true, source: 'trial', until: '2026-11-30T03:23:00Z', trial_until: '2026-11-30T03:23:00Z',
      plan_starts: { student: '2026-11-30T03:23:00Z', teacher10: NOW, teacher30: NOW, teacher60: NOW } });
    const L = open({ auto: true, access: trial });
    if (!L.box) return { ok: false, detail: '沒有視窗' };
    const a = modeRadio(L.box, 'auto'), s = modeRadio(L.box, 'single');
    const next = btnOf(L.box, '下一步');
    const r0 = { a: !!a && a.checked, s: !!s && s.checked, dis: next.disabled, n: boxes(L.box).length };
    await tick(a);
    const autoBoxes = boxes(L.box).map(c => c.attrs.value);
    const lines = leaves(body(L.box));
    await checkAll(L.box);
    const disAll = next.disabled;
    a.checked = false; await tick(s);
    const after = { vals: boxes(L.box).map(c => c.attrs.value), ticked: boxes(L.box).filter(c => c.checked).length, dis: next.disabled };
    const checks = [
      r0.a === false && r0.s === false && r0.dis === true,
      cmp(autoBoxes, ['exclusion_auto', 'terms', 'auto_renew', 'age_auto']),
      lines.includes(fill(WANT.periodAuto, ['2026年12月26日'])) && lines.includes(fill(WANT.trialAuto, ['2026年11月30日11時23分', '3日20小時'])),
      lines.includes(fill(WANT.feeAuto, ['199', '26'])) && lines.includes(WANT.renewAuto) && lines.includes(WANT.cancelEffect)
        && lines.includes(WANT.withdrawAuto) && lines.includes(WANT.payAuto) && lines.includes(WANT.ageNoteAuto),
      lines.includes(fill(WANT.autoRenew, ['26', '199', '首期扣款成功時', '2026年12月26日'])) && lines.includes(WANT.exclusionAuto) && lines.includes(WANT.ageAuto),
      disAll === false,
      cmp(after.vals, ['exclusion_single', 'terms', 'age_single']) && after.ticked === 0 && after.dis === true,
      leaves(body(L.box)).includes(fill(WANT.periodAfter, ['2026年11月30日11時23分', '2026年12月30日'])),
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify({ r0, autoBoxes, after }) };
  },
  '第 3 點三種起算(現在、接續、老師升級)逐字;升級的字沒有【】;老師試用中買較多名額寫現在起算、試用同時屆滿;升級的自動續訂那句只在 PAID_AUTO_UI 打開時接上': async () => {
    const p3 = L => leaves(body(L.box)).find(t => t.indexOf('使用期間：') === 0);
    const now = p3(open({}));
    const after = open({ access: acc({ plan_starts: { student: '2026-11-30T16:00:00Z', teacher10: NOW, teacher30: NOW, teacher60: NOW } }) });
    const afterSpan = leaves(body(after.box)).find(t => t.indexOf('本期使用期間：') === 0);
    const paidT = acc({ teacher_source: 'paid', teacher_active: true, seats: 10, teacher_until: '2026-12-10T16:00:00Z',
      plan_starts: { student: '2026-12-10T16:00:00Z', teacher10: '2026-12-10T16:00:00Z', teacher30: NOW, teacher60: NOW },
      plan_cuts: { teacher10: false, teacher30: true, teacher60: true } });
    const pick30 = async L => { await pickSku(L, 'teacher30_month'); return p3(L); };
    const up = await pick30(open({ access: paidT }, 'teacher'));
    const LA = open({ access: paidT, auto: true }, 'teacher');
    await tick(modeRadio(LA.box, 'single'));
    const upAuto = await pick30(LA);
    const same10 = p3(open({ access: paidT }, 'teacher'));
    const trialT = acc({ teacher_source: 'trial', teacher_active: true, seats: 10, teacher_until: '2026-11-30T16:00:00Z',
      plan_starts: { student: NOW, teacher10: '2026-11-30T16:00:00Z', teacher30: NOW, teacher60: NOW } });
    const trialUp = await pick30(open({ access: trialT }, 'teacher'));
    const checks = [
      now === WANT.periodNow,
      p3(after) === fill(WANT.periodAfter, ['2026年11月30日24時', '2026年12月31日']),
      afterSpan === fill(WANT.span, ['2026年11月30日24時', '2026年12月31日']),
      up === UPGRADE_SINGLE && !/[【】]/.test(up) && !/自動續訂/.test(up),
      upAuto === WANT.periodUpgrade,
      same10 === fill(WANT.periodAfter, ['2026年12月10日24時', '2027年1月10日']),
      trialUp === WANT.periodTrialUp,
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify({ now, a: p3(after), up, upAuto, same10, trialUp }) };
  },
  '第一畫面每一行、四段勾選、年齡下方那句:跟條文逐字(學生方案、單次購買)': async () => {
    const L = open({ device: '最近二年內發布之瀏覽器' });
    const got = leaves(body(L.box));
    const want = firstScreenStudent('最近二年內發布之瀏覽器');
    const links = body(L.box).find(n => n.tagName === 'A').map(a => [a.textContent, a.attrs.href, a.attrs.target, a.attrs.rel]);
    const checks = [
      cmp(got, want),
      cmp(links, [['服務條款', 'terms.html', '_blank', 'noopener'], ['退款政策', 'refund.html', '_blank', 'noopener'], ['隱私權政策', 'privacy.html', '_blank', 'noopener']]),
      L.box.byClass('auth-h')[0].textContent === '購買學生方案',
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + diffAt(got, want) };
  },
  '老師方案的第一畫面:方案名稱、金額(千分位)、老師方案的開始使用之說明(只在排除解除權那一項下方出現一次);選項價格寫新臺幣N元': async () => {
    const L = open({}, 'teacher');
    const got = leaves(body(L.box));
    const opts = L.box.byClass('buy-opt-amt').map(n => n.textContent);
    const checks = [
      got[0] === fill(WANT.plan, ['老師方案（學生名額10位）']) && got[1] === fill(WANT.feeSingle, ['390']),
      got.filter(t => t === WANT.startUseTeacher).length === 1 && !got.includes(WANT.startUseStudent),
      cmp(opts, ['新臺幣390元', '新臺幣890元', '新臺幣1,490元']),
      !/NT\$/.test(L.box.textContent),
    ];
    const L2 = open({}, 'teacher');
    await pickSku(L2, 'teacher60_month');
    checks.push(leaves(body(L2.box))[1] === fill(WANT.feeSingle, ['1,490']));
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify([got.slice(0, 2), opts]) };
  },
  '條文的來源:開始使用、解除及退款之說明只寫在 legal-text.js;buy-text.js 每一句都跟條文一樣': async () => {
    const L = load({});
    const T = L.ctx.BUY_TEXT, G = L.ctx.LEGAL;
    const bt = read('js/buy-text.js');
    const pairs = [
      [G.startUse.student, WANT.startUseStudent], [G.startUse.teacher, WANT.startUseTeacher], [G.withdraw.join('\n'), WANT.withdraw],
      [G.withdrawAuto, WANT.withdrawAuto], [G.cancelEffect, WANT.cancelEffect], [G.contact, WANT.contact],
      [T.modes.auto, WANT.modeAuto], [T.modes.single, WANT.modeSingle], [T.next, WANT.next],
      [T.info.fee.auto(1490, 31), fill(WANT.feeAuto, ['1,490', '31'])], [T.info.renew.auto, WANT.renewAuto], [T.info.payment.auto, WANT.payAuto],
      [T.consent.exclusion_auto, WANT.exclusionAuto], [T.consent.age_auto, WANT.ageAuto], [T.ageNote.auto, WANT.ageNoteAuto],
      [T.confirm.amount.auto(890, 5), fill(WANT.amountAuto, ['890', '5'])], [T.confirm.end.auto, WANT.endAuto], [T.confirm.ok, WANT.ok], [T.confirm.back, WANT.back],
      [T.done.title, WANT.doneTitle], [T.done.amount.single(199), fill(WANT.doneAmountSingle, ['199'])], [T.done.amount.auto(199), fill(WANT.doneAmountAuto, ['199'])],
      [T.done.span('a', 'b'), fill(WANT.doneSpan, ['a', 'b'])], [T.done.order('S1'), fill(WANT.order, ['S1'])],
      [T.done.withdraw('x', 'y'), fill(WANT.doneWithdraw, ['x', 'y'])], [T.done.withdrawQueued('x', 's', 'y'), fill(WANT.doneWithdrawQueued, ['x', 's', 'y'])],
      [T.done.auto('2026年12月26日', 199), fill(WANT.doneAuto, ['2026年12月26日', '199'])], [T.done.link, WANT.doneLink],
      [T.unapplied.title, WANT.unappliedTitle], [T.unapplied.line, WANT.unappliedLine], [T.info.plan('學生方案'), fill(WANT.donePlan, ['學生方案'])],
    ];
    const bad = pairs.map((p, i) => (p[0] === p[1] ? null : i)).filter(x => x !== null);
    const checks = [bad.length === 0, bt.indexOf(WANT.startUseStudent) < 0 && bt.indexOf(WITHDRAW[0]) < 0 && bt.indexOf(WANT.cancelEffect) < 0,
      typeof G.device === 'string'];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' 不同:' + bad.join(',') + ' ' + bad.map(i => JSON.stringify(pairs[i])).join(' ') };
  },
  '每個畫面恰好一顆實色主按鈕;勾選框載入時都沒勾(自動續訂打開時也一樣)': async () => {
    const out = [];
    for (const o of [{}, { auto: true }]) {
      const L = open(o);
      if (o.auto) await tick(modeRadio(L.box, 'auto'));
      out.push(primaries(L.box).length === 1 && primaries(L.box)[0].textContent === '下一步');
      out.push(boxes(L.box).every(c => c.checked === false && !('checked' in c.attrs)));
      await toConfirm(L);
      out.push(primaries(L.box).length === 1 && primaries(L.box)[0].textContent === '確認並前往付款');
    }
    return { ok: out.every(Boolean), detail: out.map(c => (c ? 'o' : 'x')).join('') };
  },
  '第二畫面每一行逐字、版本代號是 LEGAL.version;返回修改回第一畫面且勾選保留;確認送出 {sku, mode, consents, version}': async () => {
    const L = open({});
    await toConfirm(L);
    const head = L.box.byClass('auth-h')[0];
    const got = leaves(body(L.box));
    const want = [WANT.seller, fill(WANT.confirmPlan, ['學生方案']), fill(WANT.amountSingle, ['199']), WANT.periodNow, WANT.confirmActivation,
      WANT.endSingle, ...WITHDRAW, WANT.startUseStudent, WANT.complaint, fill(WANT.version, [L.ctx.LEGAL.version])];
    /* 按鈕下方那句:在「返回修改」之後 */
    const form = L.box.byClass('buy-form')[0];
    const kids = form ? form.children : [];
    const fine = kids.findIndex(n => n.textContent === WANT.note), backAt = kids.findIndex(n => n.textContent === WANT.back);
    const focusHead = L.dom.document.activeElement === head;
    await btnOf(L.box, '返回修改').fire('click'); await settle();
    const back = { title: L.box.byClass('auth-h')[0].textContent, ticked: boxes(L.box).filter(c => c.checked).length, dis: btnOf(L.box, '下一步').disabled };
    await btnOf(L.box, '下一步').fire('click'); await settle();
    await btnOf(L.box, '確認並前往付款').fire('click'); await settle();
    const [sku, ag] = L.calls[0] || [];
    const checks = [
      head.textContent === WANT.confirmTitle && focusHead,
      cmp(got, want) && fine > backAt && backAt > 0,
      back.title === '購買學生方案' && back.ticked === 3 && back.dis === false,
      L.calls.length === 1 && sku === 'student_month',
      !!ag && cmp(Object.keys(ag).sort(), ['consents', 'mode', 'version']) && ag.mode === 'single' && ag.version === L.ctx.LEGAL.version
        && cmp(ag.consents.slice().sort(), ['age_single', 'exclusion_single', 'terms']),
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + diffAt(got, want) + ' ' + JSON.stringify(back) };
  },
  '伺服器錯誤顯示在第二畫面、按鈕恢復;送出中按 Esc 或點遮罩不關、寫正在前往付款頁': async () => {
    let reject;
    const L = open({ cloud: { startCheckout: () => new Promise((res, rej) => { reject = rej; }) } });
    await toConfirm(L);
    const ok = btnOf(L.box, '確認並前往付款');
    ok.fire('click'); await settle();
    const sending = { text: ok.textContent, dis: ok.disabled, busy: L.box.getAttribute('aria-busy'), backDis: btnOf(L.box, '返回修改').disabled };
    L.dom.document.key({ key: 'Escape' });
    const mask = L.box.parentNode;
    await mask.fire('mousedown', { target: mask });
    const stillOpen = L.box.isConnected;
    if (reject) reject(new Error('目前還沒開放購買。'));
    await settle();
    const msg = L.box.byClass('auth-msg')[0];
    const after = { text: ok.textContent, dis: ok.disabled, busy: L.box.getAttribute('aria-busy'), msg: msg && msg.textContent, title: L.box.byClass('auth-h')[0].textContent };
    L.dom.document.key({ key: 'Escape' });
    const checks = [
      sending.text === '正在前往付款頁…' && sending.dis === true && sending.busy === 'true' && sending.backDis === true,
      stillOpen,
      after.text === '確認並前往付款' && after.dis === false && after.busy !== 'true' && after.msg === '目前還沒開放購買。' && after.title === '訂購內容確認',
      !!msg && /\bbad\b/.test(msg.className) && msg.attrs.role === 'alert',
      !L.box.isConnected,
    ];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify({ sending, after }) };
  },
  '站長的 NT$10 測試項目也走新的視窗(單次購買的字、同一組勾選)': async () => {
    const L = open({}, 'test');
    if (!L.box) return { ok: false, detail: '沒有視窗' };
    const got = leaves(body(L.box));
    await toConfirm(L);
    await btnOf(L.box, '確認並前往付款').fire('click'); await settle();
    const [sku, ag] = L.calls[0] || [];
    const checks = [got[0] === fill(WANT.plan, ['站長測試項目']) && got[1] === fill(WANT.feeSingle, ['10']),
      sku === 'test10' && !!ag && ag.mode === 'single' && ag.consents.length === 3];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify(got.slice(0, 2)) };
  },
  /* ---------- 付款完成畫面(checkout.js 的 stateView,pay-result.js 畫) ---------- */
  '付款完成畫面每一行逐字:學生方案、付款完成時起算(解除期限與屆滿);主要按鈕照舊不導向練習頁': async () => {
    const L = load({});
    const row = { status: 'paid', sku: 'student_month', item: 'student', months: 1, amount: 199, applied: true, merchant_trade_no: 'S261126152300AB12C3D',
      consent_version: 'terms-2026-10-17', purchase_mode: 'single', paid_at: NOW, server_now: NOW,
      plan: { starts_at: NOW, ends_at: '2026-12-26T16:00:00Z' }, withdraw_until: '2026-12-03T16:00:00Z' };
    const v = L.K.stateView({ state: 'paid', row });
    const text = x => (typeof x === 'string' ? x : x.text);
    const want = [fill(WANT.donePlan, ['學生方案']), fill(WANT.doneAmountSingle, ['199']), fill(WANT.doneSpan, ['2026年11月26日15時23分', '2026年12月26日']),
      fill(WANT.order, ['S261126152300AB12C3D']), ...WITHDRAW, fill(WANT.doneWithdraw, ['2026年12月3日', '2026年12月26日']), WANT.startUseStudent, WANT.contact];
    const got = v.lines.map(text);
    const prim = v.actions.filter(a => a.primary);
    const checks = [v.title === WANT.doneTitle, cmp(got, want), prim.length === 1 && prim[0].href === 'index.html' && prim[0].text === '開始練習',
      v.actions.some(a => a.href === 'me.html'), (v.links || []).length === 0, v.order === false];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + diffAt(got, want) };
  },
  '付款完成畫面:接續起算的老師方案寫「使用期間起算前，或至…」;條款版本有固定網址頁才放下載連結(新分頁)': async () => {
    const L = load({ snapshots: ['terms-2026-10-17'] });
    const row = { status: 'paid', sku: 'teacher30_month', item: 'teacher', seats: 30, months: 1, amount: 890, applied: true, merchant_trade_no: 'S261126152300AB12C3E',
      consent_version: 'terms-2026-10-17', purchase_mode: 'single', paid_at: NOW, server_now: NOW,
      plan: { starts_at: '2026-12-10T16:00:00Z', ends_at: '2027-01-10T16:00:00Z', seats: 30 }, withdraw_until: '2026-12-18T16:00:00Z' };
    const v = L.K.stateView({ state: 'paid', row });
    const got = v.lines.map(x => (typeof x === 'string' ? x : x.text));
    const want = [fill(WANT.donePlan, ['老師方案（學生名額30位）']), fill(WANT.doneAmountSingle, ['890']), fill(WANT.doneSpan, ['2026年12月10日24時', '2027年1月10日']),
      fill(WANT.order, ['S261126152300AB12C3E']), ...WITHDRAW, fill(WANT.doneWithdrawQueued, ['2026年12月18日', '2026年12月10日24時', '2027年1月10日']),
      WANT.startUseTeacher, WANT.contact];
    const other = L.K.stateView({ state: 'paid', row: Object.assign({}, row, { consent_version: 'terms-2099-01-01' }) });
    const bad = L.K.stateView({ state: 'paid', row: Object.assign({}, row, { consent_version: 'x.html?y' }) });
    const checks = [cmp(got, want), cmp(v.links, [{ text: WANT.doneLink, href: 'terms-2026-10-17.html', newTab: true }]),
      (other.links || []).length === 0 && (bad.links || []).length === 0, v.actions.find(a => a.primary).href === 'admin.html'];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + diffAt(got, want) };
  },
  '付款完成畫面:舊資料庫(沒有解除期限)照舊兩行;已收到付款沒開通照「已收到付款，尚未開通」的畫面;寫作批改照舊': async () => {
    const L = load({});
    const old = L.K.stateView({ state: 'paid', row: { status: 'paid', sku: 'student_month', item: 'student', months: 1, amount: 199, applied: true, server_now: NOW,
      plan: { starts_at: NOW, ends_at: '2026-12-26T16:00:00Z' } } });
    const un = L.K.stateView({ state: 'unapplied', row: { status: 'paid', sku: 'student_month', item: 'student', months: 1, amount: 199, applied: false } });
    const cre = L.K.stateView({ state: 'paid', row: { status: 'paid', sku: 'correction_one', item: 'credits', credits: 1, amount: 150, applied: true, withdraw_until: null } });
    const checks = [old.title === '付款成功' && old.lines.length === 2 && old.lines[1] === '已經開通 · 使用到 2026/12/26' && old.order !== false,
      un.title === WANT.unappliedTitle && un.lines[1] === WANT.unappliedLine,
      cre.lines.length === 2 && /批改/.test(cre.lines[1])];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify([old.lines, un.title]) };
  },
  'pay-result.js 畫付款完成畫面:每一點一行、說明用小字、下載連結開新分頁、訂單編號不重複寫': async () => {
    const row = { status: 'paid', sku: 'student_month', item: 'student', months: 1, amount: 199, applied: true, merchant_trade_no: 'S261126152300AB12C3D',
      consent_version: 'terms-2026-10-17', purchase_mode: 'single', paid_at: NOW, server_now: NOW,
      plan: { starts_at: NOW, ends_at: '2026-12-26T16:00:00Z' }, withdraw_until: '2026-12-03T16:00:00Z' };
    const L = load({ snapshots: ['terms-2026-10-17'], search: '?o=S261126152300AB12C3D', cloud: { myCheckout: async () => row, refreshAccess: async () => null } });
    const root = new L.dom.Node('div'); root.attrs.id = 'pay-root'; L.dom.body.append(root);
    L.dom.document.getElementById = id => L.dom.body.find(n => n.attrs && n.attrs.id === id)[0] || null;
    vm.runInContext(RESULT_SRC, L.ctx);
    for (const l of L.dom.document.listeners.filter(x => x.t === 'DOMContentLoaded')) await l.fn({});
    await settle(); await settle();
    const lines = root.byClass('pay-line').map(n => n.textContent);
    const law = root.byClass('pay-law').map(n => n.textContent);
    const a = root.find(n => n.tagName === 'A' && n.textContent === WANT.doneLink)[0];
    const orders = root.find(n => n.nodeType === 1 && n.children.every(c => c.nodeType === 3) && /S261126152300AB12C3D/.test(n.textContent));
    const card = root.byClass('pay-result')[0];
    const checks = [lines[0] === '方案：學生方案', law.length === 4 && law[0] === WITHDRAW[0],
      !!a && a.attrs.href === 'terms-2026-10-17.html' && a.attrs.target === '_blank' && a.attrs.rel === 'noopener',
      orders.length === 1, !!card && /\bis-legal\b/.test(card.className)];
    return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify({ lines: lines.slice(0, 2), law: law.length, orders: orders.length }) };
  },
  '新寫的文案沒有 emoji、破折號、「不是…而是」、半形標點、驚嘆號': async () => {
    const L = open({ auto: true });
    await tick(modeRadio(L.box, 'auto'));
    const t1 = L.box.textContent;
    await toConfirm(L);
    const t2 = L.box.textContent;
    const T = L.ctx.BUY_TEXT;
    const strs = JSON.stringify(T) + T.info.fee.auto(1, 1) + T.consent.auto_renew(1, 1, 'a', 'b') + T.done.auto('a', 1) + T.unapplied.line;
    const probs = copyProblems(t1 + '\n' + t2 + '\n' + strs);
    return { ok: probs.length === 0, detail: probs.join(',') || '無' };
  },
};

(async () => {
  let pass = 0;
  for (const [name, fn] of Object.entries(cases)) {
    let r;
    try { r = await fn(); } catch (e) { r = { ok: false, detail: '例外 ' + (e && e.message) }; }
    if (r.ok) pass++;
    console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  →  ' + r.detail);
  }
  console.log(pass + ' / ' + Object.keys(cases).length + ' 通過');
  process.exit(pass === Object.keys(cases).length ? 0 : 1);
})();
