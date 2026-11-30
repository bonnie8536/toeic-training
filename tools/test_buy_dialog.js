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
  periodNow: '使用期間：1個月，自本站完成開通時起算，至次月與起算日相當日之24時止。',
  periodAfter: '使用期間：1個月，自【原方案或試用期間屆滿之日期時間】起算，至【屆滿日期】24時止。原方案於屆滿前解除或終止者，本方案提前至解除或終止時起算，其前尚有其他未屆滿之方案或試用期間者，接續其後起算；但原方案於開始使用後終止而得使用至屆滿者，仍自原方案原定之屆滿時起算；原方案因購買學生名額較多之老師方案而終止者，改自該老師方案屆滿時起算。',
  periodUpgrade: '使用期間：1個月，自本站完成開通時起算。原方案之方案契約同時終止，本站應依退款政策第七條計算，返還原方案尚未使用之授權使用費。本方案之方案契約經解除，或因尚未開始使用而返還全部授權使用費者，原方案回復至原屆滿時，本站已返還原方案之金額，於本方案應返還之金額中扣除。',
  /* 丁裡標示「自動續訂」的那一句(只在 PAID_AUTO_UI 打開時接上) */
  upgradeAuto: '原方案為自動續訂者，其自動續訂同時終止。',
  periodQueued: '您另有尚未起算之【方案名稱】，其使用期間改自本方案屆滿時起，依原排定之先後依序起算。',
  periodAuto: '使用期間：每期1個月。首期自首期扣款成功時起算，至【屆滿日期】24時止；其後各期自前一期屆滿時起算。',
  trialAuto: '所選方案之試用期間原至【試用屆滿日期時間】，尚餘【X日X小時】，將於首期起算時提前屆滿，剩餘試用期間不予保留。選擇單次購買者，自試用期間屆滿時起算。',
  periodNote: '本畫面所示之使用期間，係依開啟本畫面時之日期及情形計算；付款完成之日與開啟本畫面之日不同，或付款完成前試用期間屆滿，或其他方案開通、屆滿、解除或終止者，依本站完成開通時之日期及情形計算，並以付款完成畫面所示之使用期間為準。',
  activation: '開通方式：付款完成後於線上開通，不寄送實體商品。',
  device: '使用本服務應具備之設備：【瀏覽器種類及最低版本】、能播放音訊及連接網際網路之裝置。',
  paySingle: '本站僅接受信用卡一次付清。使用者點選『確認並前往付款』後，應於藍新金流之付款頁輸入信用卡資料，本站不取得完整卡號。',
  payAuto: '本站以信用卡定期定額方式扣款，由藍新金流處理：首期於付款時扣款，第二期以後各期於每期扣款日以同一信用卡扣款。使用者點選『確認並前往付款』後，應於藍新金流之付款頁輸入信用卡資料，本站不取得完整卡號。',
  linkTerms: '服務條款',
  linkRefund: '退款政策',
  linkPrivacy: '隱私權政策',
  terms: '本人已閱讀並同意服務條款及退款政策，並同意以電子文件作為意思表示之方式。',
  exclusionSingle: '本人同意本站於本期使用期間起算後，於須購買方案始得使用之練習頁面經開啟時，即提供該頁面之數位內容。本人已知悉：使用期間起算後，本人開始使用時起，本期不適用消費者保護法第十九條第一項七日內解除契約之規定；除退款政策第六條、第七條所定情形外，本期授權使用費不予退還，本人得使用至本期屆滿。本期尚未開始使用者，得於本期使用期間屆滿前終止並請求返還本期全部授權使用費。',
  exclusionAuto: '本人同意本站於本期及自動續訂各期之使用期間起算後，於須購買方案始得使用之練習頁面經開啟時，即提供該頁面之數位內容。本人已知悉：各期使用期間起算後，本人開始使用時起，該期不適用消費者保護法第十九條第一項七日內解除契約之規定；除退款政策第六條、第七條所定情形外，該期授權使用費不予退還，本人得使用至該期屆滿。尚未開始使用之期，得於該期使用期間屆滿前終止並請求返還該期全部授權使用費。',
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
  confirmActivation: '開通方式：付款完成後於線上開通，不寄送實體商品。',
  endSingle: '到期即終止，本站不再扣款。',
  endAuto: '自動續訂（每月自動扣款）。扣款日7日前以電子郵件通知；得隨時於『我的』頁面或以電子郵件終止。',
  complaint: '申訴及退款：rushuplanguage@gmail.com。本站應自接獲申訴之日起15日內妥適處理。',
  version: '條款版本：【版本代號】',
  more: '付款方式及未成年人購買之效果',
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
const UPGRADE_SINGLE = WANT.periodUpgrade;
const UPGRADE_AUTO = WANT.periodUpgrade + WANT.upgradeAuto;
/* 丁自「原方案之方案契約同時終止」起之文字(選擇自動續訂而升級時,接在戊之後) */
const UPGRADE_REST = UPGRADE_AUTO.replace('使用期間：1個月，自本站完成開通時起算。', '');
const HINT = '勾選以上全部項目後，才能按「下一步」。';

/* 時間:伺服器現在是臺北 2026-11-26 15:23 */
const NOW = '2026-11-26T07:23:00Z';
const PAST = { active: false, source: null, until: '2026-11-01T00:00:00Z', trial_until: '2026-11-01T00:00:00Z', paid_through: null, server_now: NOW,
  teacher_purchase_allowed: true, teacher_source: null, teacher_active: false, teacher_until: null,
  plan_starts: { student: NOW, teacher10: NOW, teacher30: NOW, teacher60: NOW }, plan_cuts: { teacher10: false, teacher30: false, teacher60: false } };
const acc = over => Object.assign({}, PAST, over);
/* 老師方案 10 位使用中(到臺北 12/11 0 時),買 30 位或 60 位是升級 */
const PAID_T = acc({ teacher_source: 'paid', teacher_active: true, seats: 10, teacher_until: '2026-12-10T16:00:00Z',
  plan_starts: { student: '2026-12-10T16:00:00Z', teacher10: '2026-12-10T16:00:00Z', teacher30: NOW, teacher60: NOW },
  plan_cuts: { teacher10: false, teacher30: true, teacher60: true } });
/* 老師試用或贈送的老師方案 10 位,期限內:30 位、60 位現在起算,10 位接在期限之後 */
const freeT = (source, until) => acc({ teacher_source: source, teacher_active: true, seats: 10, teacher_until: until,
  plan_starts: { student: NOW, teacher10: until || NOW, teacher30: NOW, teacher60: NOW } });

function load(o) {
  o = o || {};
  const dom = fakeDom();
  const calls = [];
  /* window 的監聽(列印前後展開收合區用)記在 heard;fire(type) 依序呼叫 */
  const heard = [];
  const ctx = { console: { warn() {}, log() {}, error() {} }, setTimeout: fn => { setImmediate(fn); return 0; }, clearTimeout() {}, URLSearchParams, Date, JSON, Promise,
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} }, document: dom.document,
    location: { search: o.search || '', pathname: '/pricing.html', href: 'https://x/pricing.html' },
    addEventListener(t, fn) { heard.push({ t, fn }); },
    removeEventListener(t, fn) { const i = heard.findIndex(x => x.t === t && x.fn === fn); if (i >= 0) heard.splice(i, 1); },
    heard, fire(t) { heard.filter(x => x.t === t).forEach(x => x.fn({ type: t })); } };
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
const inMore = n => { for (let p = n; p; p = p.parentNode) if (p.tagName === 'DETAILS') return true; return false; };
/* 收合區以外的葉子(字與 class),依序 */
function openNodes(node) {
  return node.find(n => n.nodeType === 1 && !n.hidden && n.children.length > 0 && n.children.every(c => c.nodeType === 3) && n.textContent !== '' && !inMore(n));
}
const openLeaves = node => openNodes(node).map(n => n.textContent);
/* 第二畫面的收合區:details、標題、內文(收合中也在畫面裡) */
function moreOf(box) {
  const d = box.find(n => n.tagName === 'DETAILS');
  const el = d[0] || null;
  const sum = el ? el.find(n => n.tagName === 'SUMMARY')[0] || null : null;
  return { count: d.length, el, sum, title: sum ? sum.textContent : null,
    lines: el ? leaves(el).filter((t, i) => !(i === 0 && sum && t === sum.textContent)) : [] };
}
const body = box => box.byClass('buy-body')[0];
async function toConfirm(L) { await checkAll(L.box); await btnOf(L.box, '下一步').fire('click'); await settle(); }
const periodOf = lines => lines.find(t => t.indexOf('使用期間：') === 0);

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
const marks = checks => checks.map(c => (c ? 'o' : 'x')).join('');

/* 第一畫面(選擇項目以下、按鈕以上):本期使用期間、(接續或升級時的使用期間全文)、排除解除權之同意、開始使用之說明、連結、條款、年齡 */
function firstScreen(span, extra, use, age) {
  return [span, ...extra, WANT.exclusionSingle, use || WANT.startUseStudent, WANT.linkTerms, WANT.linkRefund, WANT.linkPrivacy, WANT.terms, age || WANT.ageSingle];
}
/* 第二畫面收合區以外(單次購買):客服資訊、方案、授權使用費、使用期間、開通方式、到期、解除及退款、開始使用、設備、申訴、條款版本 */
function confirmOpen(L, name, amount, period, use) {
  return [WANT.seller, fill(WANT.confirmPlan, [name]), fill(WANT.feeSingle, [amount]), ...period, WANT.confirmActivation,
    WANT.endSingle, ...WITHDRAW, use || WANT.startUseStudent, fill(WANT.device, [L.ctx.LEGAL.device]), WANT.complaint, fill(WANT.version, [L.ctx.LEGAL.version])];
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
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify(states) };
  },
  'PAID_AUTO_UI 打開:兩種購買方式都沒選、「下一步」不能按;自動續訂多一項勾選;第一畫面只有試用提前屆滿那句與勾選,其餘在確認畫面;換方式勾選清空': async () => {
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
    const trialText = fill(WANT.trialAuto, ['2026年11月30日11時23分', '3日20小時']);
    const periodAuto = fill(WANT.periodAuto, ['2026年12月26日']);
    /* 服務條款第十二條第一項:購買畫面只放試用提前屆滿那句與四個勾選(其正下方開始使用之說明) */
    const wantFirst = [trialText, WANT.exclusionAuto, WANT.startUseStudent, WANT.linkTerms, WANT.linkRefund, WANT.linkPrivacy, WANT.terms,
      fill(WANT.autoRenew, ['26', '199', '首期扣款成功時', '2026年12月26日']), WANT.ageAuto];
    await checkAll(L.box);
    const disAll = next.disabled;
    await btnOf(L.box, '下一步').fire('click'); await settle();
    const conf = openLeaves(body(L.box)), more = moreOf(L.box);
    const wantConf = [WANT.seller, fill(WANT.confirmPlan, ['學生方案']), fill(WANT.feeAuto, ['199', '26']), periodAuto, trialText, WANT.periodNote,
      WANT.confirmActivation, WANT.endAuto, WANT.cancelEffect, ...WITHDRAW, WANT.withdrawAuto, WANT.startUseStudent, fill(WANT.device, [L.ctx.LEGAL.device]),
      WANT.complaint, fill(WANT.version, [L.ctx.LEGAL.version])];
    await btnOf(L.box, '返回修改').fire('click'); await settle();
    a.checked = false; await tick(s);
    const after = { vals: boxes(L.box).map(c => c.attrs.value), ticked: boxes(L.box).filter(c => c.checked).length, dis: next.disabled };
    const checks = [
      r0.a === false && r0.s === false && r0.dis === true,
      cmp(autoBoxes, ['exclusion_auto', 'terms', 'auto_renew', 'age_auto']),
      cmp(lines, wantFirst),
      !lines.includes(periodAuto) && !lines.some(t => /^授權使用費|^本期使用期間/.test(t)),
      disAll === false,
      cmp(conf, wantConf),
      more.title === WANT.more && cmp(more.lines, [WANT.payAuto, WANT.ageNoteAuto]),
      cmp(after.vals, ['exclusion_single', 'terms', 'age_single']) && after.ticked === 0 && after.dis === true,
      leaves(body(L.box)).includes(fill(WANT.periodAfter, ['2026年11月30日11時23分', '2026年12月30日'])),
    ];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + diffAt(lines, wantFirst) + ' ' + diffAt(conf, wantConf) + ' ' + JSON.stringify({ r0, autoBoxes, after, more: more.lines }) };
  },
  '使用期間三種起算(現在、接續、老師升級)逐字;現在開通與老師試用中買較多名額時第一畫面不另寫,確認畫面寫現在起算;升級的自動續訂那句只在 PAID_AUTO_UI 打開時接上': async () => {
    const p3 = L => periodOf(leaves(body(L.box)));
    const conf = async L => { await toConfirm(L); return periodOf(openLeaves(body(L.box))); };
    const nowL = open({});
    const nowFirst = p3(nowL), nowConf = await conf(nowL);
    const after = open({ access: acc({ plan_starts: { student: '2026-11-30T16:00:00Z', teacher10: NOW, teacher30: NOW, teacher60: NOW } }) });
    const afterSpan = leaves(body(after.box)).find(t => t.indexOf('本期使用期間：') === 0);
    const pick30 = async L => { await pickSku(L, 'teacher30_month'); return L; };
    const up = p3(await pick30(open({ access: PAID_T }, 'teacher')));
    const LA = open({ access: PAID_T, auto: true }, 'teacher');
    await tick(modeRadio(LA.box, 'single'));
    const upAuto = p3(await pick30(LA));
    const same10 = p3(open({ access: PAID_T }, 'teacher'));
    const trialL = await pick30(open({ access: freeT('trial', '2026-11-30T16:00:00Z') }, 'teacher'));
    const trialFirst = p3(trialL), trialConf = await conf(trialL);
    const checks = [
      nowFirst === undefined && nowConf === WANT.periodNow,
      p3(after) === fill(WANT.periodAfter, ['2026年11月30日24時', '2026年12月31日']),
      afterSpan === fill(WANT.span, ['2026年11月30日24時', '2026年12月31日']),
      up === UPGRADE_SINGLE && !/[【】]/.test(up) && !/自動續訂/.test(up),
      upAuto === UPGRADE_AUTO,
      same10 === fill(WANT.periodAfter, ['2026年12月10日24時', '2027年1月10日']),
      trialFirst === undefined && trialConf === WANT.periodNow,
    ];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ nowFirst, nowConf, a: p3(after), up, upAuto, same10, trialFirst, trialConf }) };
  },
  '第一畫面每一行跟條文逐字(學生方案、單次購買、現在開通):本期使用期間、排除解除權之同意與其下開始使用之說明、連結、條款、年齡': async () => {
    const L = open({ device: '最近2年內發布之瀏覽器' });
    const got = leaves(body(L.box));
    const want = firstScreen(fill(WANT.span, ['本站完成開通時', '2026年12月26日']), []);
    const links = body(L.box).find(n => n.tagName === 'A').map(a => [a.textContent, a.attrs.href, a.attrs.target, a.attrs.rel]);
    /* 排除解除權那一項的說明(aria-describedby)只有開始使用之說明;年齡那一項沒有說明 */
    const desc = boxes(L.box).map(c => (c.attrs['aria-describedby'] || '').split(' ').filter(Boolean)
      .map(id => (L.box.find(n => n.attrs && n.attrs.id === id)[0] || {}).textContent));
    const checks = [
      cmp(got, want),
      cmp(links, [['服務條款', 'terms.html', '_blank', 'noopener'], ['退款政策', 'refund.html', '_blank', 'noopener'], ['隱私權政策', 'privacy.html', '_blank', 'noopener']]),
      L.box.byClass('auth-h')[0].textContent === '購買學生方案',
      cmp(desc, [[WANT.startUseStudent], [], []]),
      L.box.find(n => n.tagName === 'DETAILS').length === 0,
    ];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + diffAt(got, want) + ' ' + JSON.stringify(desc) };
  },
  '老師方案的第一畫面:價格卡三張(新臺幣N元、千分位),其下本期使用期間;老師方案的開始使用之說明只出現一次;選 60 位時確認畫面寫新臺幣1,490元': async () => {
    const L = open({}, 'teacher');
    const got = leaves(body(L.box));
    const opts = L.box.byClass('buy-opt-amt').map(n => n.textContent);
    const want = firstScreen(fill(WANT.span, ['本站完成開通時', '2026年12月26日']), [], WANT.startUseTeacher);
    const checks = [
      cmp(got, want),
      got.filter(t => t === WANT.startUseTeacher).length === 1 && !got.includes(WANT.startUseStudent),
      cmp(opts, ['新臺幣390元', '新臺幣890元', '新臺幣1,490元']),
      !/NT\$/.test(L.box.textContent),
    ];
    const L2 = open({}, 'teacher');
    await pickSku(L2, 'teacher60_month');
    await toConfirm(L2);
    const conf = openLeaves(body(L2.box));
    checks.push(cmp(conf, confirmOpen(L2, '老師方案（學生名額60位）', '1,490', [WANT.periodNow, WANT.periodNote], WANT.startUseTeacher)));
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + diffAt(got, want) + ' ' + JSON.stringify(opts) + ' ' + diffAt(conf, confirmOpen(L2, '老師方案（學生名額60位）', '1,490', [WANT.periodNow, WANT.periodNote], WANT.startUseTeacher)) };
  },
  '接續起算(試用中或尚有方案):第一畫面本期使用期間之後寫接續起算的全文;確認畫面其後緊接使用期間之附註,收合區不再放附註': async () => {
    const L = open({ access: acc({ active: true, source: 'trial', trial_until: '2026-11-30T16:00:00Z', until: '2026-11-30T16:00:00Z',
      plan_starts: { student: '2026-11-30T16:00:00Z', teacher10: NOW, teacher30: NOW, teacher60: NOW } }) });
    const after = fill(WANT.periodAfter, ['2026年11月30日24時', '2026年12月31日']);
    const got = leaves(body(L.box));
    const want = firstScreen(fill(WANT.span, ['2026年11月30日24時', '2026年12月31日']), [after]);
    await toConfirm(L);
    const conf = openLeaves(body(L.box)), more = moreOf(L.box);
    const wantConf = confirmOpen(L, '學生方案', '199', [after, WANT.periodNote]);
    const checks = [cmp(got, want), cmp(conf, wantConf), cmp(more.lines, [WANT.paySingle, WANT.ageNoteSingle])];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + diffAt(got, want) + ' ' + diffAt(conf, wantConf) + ' ' + JSON.stringify(more.lines) };
  },
  '試用在 0 時屆滿時接續起算寫前一日24時(服務條款第十三條第二項末句);選自動續訂時試用原至何時也寫24時': async () => {
    const z = acc({ active: true, source: 'trial', trial_until: '2026-12-17T16:00:00Z', until: '2026-12-17T16:00:00Z',
      plan_starts: { student: '2026-12-17T16:00:00Z', teacher10: NOW, teacher30: NOW, teacher60: NOW } });
    const L = open({ access: z });
    const got = leaves(body(L.box));
    const LA = open({ access: z, auto: true });
    await tick(modeRadio(LA.box, 'auto'));
    const autoLines = leaves(body(LA.box));
    const checks = [
      got[0] === fill(WANT.span, ['2026年12月17日24時', '2027年1月17日']),
      got[1] === fill(WANT.periodAfter, ['2026年12月17日24時', '2027年1月17日']),
      autoLines[0] === fill(WANT.trialAuto, ['2026年12月17日24時', '21日8小時']),
    ];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify([got.slice(0, 2), autoLines[0]]) };
  },
  '老師升級(退款政策第十二條第三項但書):另有尚未起算的期時,升級全文之後依先後寫方案名稱(同名一次);沒有這個欄位或是空的就不寫': async () => {
    const queued = [{ item: 'teacher', seats: 10, starts_at: '2026-12-10T16:00:00Z' }, { item: 'student', seats: null, starts_at: '2026-12-10T16:00:00Z' },
      { item: 'teacher', seats: 10, starts_at: '2027-01-10T16:00:00Z' }];
    const L = open({ access: Object.assign({}, PAID_T, { queued_paid: queued }) }, 'teacher');
    await pickSku(L, 'teacher30_month');
    const q = fill(WANT.periodQueued, ['老師方案（學生名額10位）、學生方案']);
    const got = leaves(body(L.box));
    const want = firstScreen(fill(WANT.span, ['本站完成開通時', '2026年12月26日']), [UPGRADE_SINGLE, q], WANT.startUseTeacher);
    await toConfirm(L);
    const conf = openLeaves(body(L.box)), more = moreOf(L.box);
    const wantConf = confirmOpen(L, '老師方案（學生名額30位）', '890', [UPGRADE_SINGLE, q, WANT.periodNote], WANT.startUseTeacher);
    const none = [];
    for (const extra of [{ queued_paid: [] }, {}, { queued_paid: null }]) {
      const L2 = open({ access: Object.assign({}, PAID_T, extra) }, 'teacher');
      await pickSku(L2, 'teacher30_month');
      const f = leaves(body(L2.box));
      await toConfirm(L2);
      none.push(f[1] === UPGRADE_SINGLE && !f.concat(openLeaves(body(L2.box))).some(t => /^您另有尚未起算之/.test(t)));
    }
    const checks = [cmp(got, want), cmp(conf, wantConf), cmp(more.lines, [WANT.paySingle, WANT.ageNoteSingle]), none.every(Boolean)];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + diffAt(got, want) + ' ' + diffAt(conf, wantConf) + ' ' + JSON.stringify(none) };
  },
  '老師試用或贈送的老師方案期限內買較多名額:第一畫面只有本期使用期間;確認畫面寫現在起算,其後緊接使用期間之附註': async () => {
    const out = [];
    for (const a of [freeT('trial', '2026-11-30T16:00:00Z'), freeT('comp', '2027-02-28T16:00:00Z'), freeT('comp', null)]) {
      const L = open({ access: a }, 'teacher');
      await pickSku(L, 'teacher30_month');
      const got = leaves(body(L.box));
      await toConfirm(L);
      const conf = openLeaves(body(L.box));
      const want = confirmOpen(L, '老師方案（學生名額30位）', '890', [WANT.periodNow, WANT.periodNote], WANT.startUseTeacher);
      out.push({ first: cmp(got, firstScreen(fill(WANT.span, ['本站完成開通時', '2026年12月26日']), [], WANT.startUseTeacher)), conf: cmp(conf, want),
        more: cmp(moreOf(L.box).lines, [WANT.paySingle, WANT.ageNoteSingle]), d: diffAt(conf, want) });
    }
    /* 贈送的期限已過、或不是使用中:現在開通(附註一樣不收合,收合區沒有附註) */
    const L3 = open({ access: Object.assign(freeT('comp', '2026-11-20T16:00:00Z'), { teacher_active: false }) }, 'teacher');
    await pickSku(L3, 'teacher30_month');
    await toConfirm(L3);
    const past = !moreOf(L3.box).lines.includes(WANT.periodNote) && openLeaves(body(L3.box)).includes(WANT.periodNote);
    const ok = out.every(x => x.first && x.conf && x.more) && past;
    return { ok, detail: JSON.stringify(out) + ' past:' + past };
  },
  '條文的來源:開始使用、解除及退款之說明只寫在 legal-text.js;buy-text.js 每一句都跟條文一樣,已刪的句子不留': async () => {
    const L = load({});
    const T = L.ctx.BUY_TEXT, G = L.ctx.LEGAL;
    const bt = read('js/buy-text.js');
    const pairs = [
      [G.startUse.student, WANT.startUseStudent], [G.startUse.teacher, WANT.startUseTeacher], [G.withdraw.join('\n'), WANT.withdraw],
      [G.withdrawAuto, WANT.withdrawAuto], [G.cancelEffect, WANT.cancelEffect], [G.contact, WANT.contact],
      [T.modes.auto, WANT.modeAuto], [T.modes.single, WANT.modeSingle], [T.next, WANT.next],
      [T.info.fee.auto(1490, 31), fill(WANT.feeAuto, ['1,490', '31'])], [T.info.payment.auto, WANT.payAuto],
      [T.info.periodNote, WANT.periodNote], [T.info.period.queued('x'), fill(WANT.periodQueued, ['x'])], [T.confirm.more, WANT.more],
      [T.info.period.now(), WANT.periodNow], [T.info.period.upgrade(true), UPGRADE_AUTO], [T.info.period.upgrade(false), UPGRADE_SINGLE],
      [T.info.period.after('a', 'b'), fill(WANT.periodAfter, ['a', 'b'])],
      [T.consent.exclusion_auto, WANT.exclusionAuto], [T.consent.exclusion_single, WANT.exclusionSingle], [T.consent.age_auto, WANT.ageAuto], [T.ageNote.auto, WANT.ageNoteAuto],
      [T.confirm.end.auto, WANT.endAuto], [T.confirm.ok, WANT.ok], [T.confirm.back, WANT.back],
      [T.done.title, WANT.doneTitle], [T.done.amount.single(199), fill(WANT.doneAmountSingle, ['199'])], [T.done.amount.auto(199), fill(WANT.doneAmountAuto, ['199'])],
      [T.done.span('a', 'b'), fill(WANT.doneSpan, ['a', 'b'])], [T.done.order('S1'), fill(WANT.order, ['S1'])],
      [T.done.withdraw('x', 'y'), fill(WANT.doneWithdraw, ['x', 'y'])], [T.done.withdrawQueued('x', 's', 'y'), fill(WANT.doneWithdrawQueued, ['x', 's', 'y'])],
      [T.done.auto('2026年12月26日', 199), fill(WANT.doneAuto, ['2026年12月26日', '199'])], [T.done.link, WANT.doneLink],
      [T.unapplied.title, WANT.unappliedTitle], [T.unapplied.line, WANT.unappliedLine], [T.info.plan('學生方案'), fill(WANT.donePlan, ['學生方案'])],
    ];
    const bad = pairs.map((p, i) => (p[0] === p[1] ? null : i)).filter(x => x !== null);
    const checks = [bad.length === 0, bt.indexOf(WANT.startUseStudent) < 0 && bt.indexOf(WITHDRAW[0]) < 0 && bt.indexOf(WANT.cancelEffect) < 0,
      typeof G.device === 'string',
      T.info.renew === undefined && T.confirm.amount === undefined && T.info.period.trialUp === undefined];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' 不同:' + bad.join(',') + ' ' + bad.map(i => JSON.stringify(pairs[i])).join(' ') };
  },
  '每個畫面恰好一顆實色主按鈕;收合區的標題不是按鈕樣式;勾選框載入時都沒勾(自動續訂打開時也一樣)': async () => {
    const out = [];
    for (const o of [{}, { auto: true }]) {
      const L = open(o);
      if (o.auto) await tick(modeRadio(L.box, 'auto'));
      out.push(primaries(L.box).length === 1 && primaries(L.box)[0].textContent === '下一步');
      out.push(boxes(L.box).every(c => c.checked === false && !('checked' in c.attrs)));
      await toConfirm(L);
      out.push(primaries(L.box).length === 1 && primaries(L.box)[0].textContent === '確認並前往付款');
      const sums = L.box.find(n => n.tagName === 'SUMMARY');
      out.push(sums.length === 1 && !/\bbtn\b/.test(sums[0].className));
    }
    return { ok: out.every(Boolean), detail: marks(out) };
  },
  '確認畫面每一行逐字(單次購買、現在開通,使用期間之後緊接附註、不收合);收合區預設收合,只放付款方式與未滿18歲者之說明,標題寫明內容,內文一開始就在畫面裡;返回修改回第一畫面且勾選保留;確認送出 {sku, mode, consents, version}': async () => {
    const L = open({});
    await toConfirm(L);
    const head = L.box.byClass('auth-h')[0];
    const nodes = openNodes(body(L.box));
    const got = nodes.map(n => n.textContent);
    const want = confirmOpen(L, '學生方案', '199', [WANT.periodNow, WANT.periodNote]);
    const law = nodes.filter(n => /\bbuy-law\b/.test(n.className)).map(n => n.textContent);
    const more = moreOf(L.box);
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
      cmp(law, [...WITHDRAW, WANT.startUseStudent]),
      more.count === 1 && !!more.el && !('open' in more.el.attrs) && more.el.open !== true && /\bbuy-more\b/.test(more.el.className),
      more.title === WANT.more && /\bbuy-more-h\b/.test(more.sum.className) && more.el.children[0] === more.sum,
      cmp(more.lines, [WANT.paySingle, WANT.ageNoteSingle]),
      back.title === '購買學生方案' && back.ticked === 3 && back.dis === false,
      L.calls.length === 1 && sku === 'student_month',
      !!ag && cmp(Object.keys(ag).sort(), ['consents', 'mode', 'version']) && ag.mode === 'single' && ag.version === L.ctx.LEGAL.version
        && cmp(ag.consents.slice().sort(), ['age_single', 'exclusion_single', 'terms']),
    ];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + diffAt(got, want) + ' ' + JSON.stringify({ more: more.lines, back }) };
  },
  '列印時收合區展開,印完回到原狀;使用者自己展開的印完仍展開;返回修改或關閉後不再理會列印': async () => {
    const L = open({});
    await toConfirm(L);
    const d = moreOf(L.box).el;
    const n = t => L.ctx.heard.filter(x => x.t === t).length;
    const r = { listen: [n('beforeprint'), n('afterprint')] };
    L.ctx.fire('beforeprint'); r.during = d.open === true;
    L.ctx.fire('afterprint'); r.after = d.open === false;
    d.open = true;
    L.ctx.fire('beforeprint'); L.ctx.fire('afterprint'); r.mine = d.open === true;
    d.open = false;
    await btnOf(L.box, '返回修改').fire('click'); await settle();
    r.backListen = [n('beforeprint'), n('afterprint')];
    L.ctx.fire('beforeprint'); r.backUntouched = d.open === false;
    await btnOf(L.box, '下一步').fire('click'); await settle();
    r.again = [n('beforeprint'), n('afterprint')];
    const d2 = moreOf(L.box).el;
    L.ctx.fire('beforeprint'); r.again2 = d2.open === true; L.ctx.fire('afterprint');
    await L.box.byClass('modal-close')[0].fire('click'); await settle();
    r.closed = !L.box.isConnected && n('beforeprint') === 0 && n('afterprint') === 0;
    const ok = cmp(r.listen, [1, 1]) && r.during && r.after && r.mine && cmp(r.backListen, [0, 0]) && r.backUntouched && cmp(r.again, [1, 1]) && r.again2 && r.closed;
    return { ok, detail: JSON.stringify(r) };
  },
  '自動續訂不能選(伺服器 auto_allowed 是理由代碼):選項停用並記代碼、選項正下方放 LEGAL.autoBlocked 的指示句;兩個選項都不預選;換到可以的項目恢復;送出時帶同意框的扣款日': async () => {
    const t = acc({ auto_allowed: { student: 'plan_active', teacher10: true, teacher30: true, teacher60: true } });
    const L = open({ auto: true, access: t });
    const a = modeRadio(L.box, 'auto'), s = modeRadio(L.box, 'single');
    const whyNode = L.box.byClass('buy-opt-why')[0];
    const r0 = { dis: a.disabled, why: a.getAttribute('data-reason'), ac: a.checked, sc: s.checked,
      text: whyNode && !whyNode.hidden ? whyNode.textContent : null };
    const LT = open({ auto: true, access: t }, 'teacher');
    const at = modeRadio(LT.box, 'auto');
    const tw = LT.box.byClass('buy-opt-why')[0];
    const r1 = { dis: at.disabled, why: at.getAttribute('data-reason'), hid: !tw || tw.hidden === true };
    /* 可以選的時候:送出 { mode: auto, ..., charge_day: 臺北 26 日 } */
    const L2 = open({ auto: true, access: acc({ auto_allowed: { student: true } }) });
    await tick(modeRadio(L2.box, 'auto'));
    await toConfirm(L2);
    await btnOf(L2.box, '確認並前往付款').fire('click'); await settle();
    const sent = L2.calls[0] && L2.calls[0][1];
    const L3 = open({ auto: true, access: acc({ auto_allowed: { student: true } }) });
    const old = open({ auto: true, access: acc({}) });
    const checks = [
      r0.dis === true && r0.why === 'plan_active' && r0.ac === false && r0.sc === false,
      r0.text === '請於目前之方案或本站贈送之使用期限屆滿後，再選擇自動續訂。' && !/plan_active/.test(L.box.textContent),
      r1.dis === false && r1.why === null && r1.hid,
      !!sent && sent.mode === 'auto' && sent.charge_day === 26 && cmp(sent.consents, ['exclusion_auto', 'terms', 'auto_renew', 'age_auto']),
      modeRadio(L3.box, 'auto').disabled === false,
      modeRadio(old.box, 'auto').disabled === false,
    ];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ r0, r1, sent }) };
  },
  '自動續訂不能選的各種理由:指示句逐字;自動續訂中的「『我的』頁面」連到 me.html;不認得的理由用其他情形那一句': async () => {
    const want = { auto_active: '本方案已有自動續訂，請至『我的』頁面查看。', auto_pending: '自動續訂付款處理中，請於30分鐘後再試。',
      teacher_active: '請於目前之方案或本站贈送之使用期限屆滿後，再選擇自動續訂。', email_long: '帳號之電子郵件地址超過50字，請選擇單次購買。',
      paused: '自動續訂暫停受理，請選擇單次購買。', closed: '自動續訂暫停受理，請選擇單次購買。', owner: '本帳號無法選擇自動續訂，請選擇單次購買。',
      no_end: '本帳號無法選擇自動續訂，請選擇單次購買。' };
    const got = {};
    let link = null;
    for (const k of Object.keys(want)) {
      const L = open({ auto: true, access: acc({ auto_allowed: { student: k } }) });
      const w = L.box.byClass('buy-opt-why')[0];
      got[k] = w && !w.hidden ? w.textContent : null;
      if (k === 'auto_active' && w) { const an = w.find(n => n.tagName === 'A')[0]; link = an ? [an.getAttribute('href'), an.textContent] : null; }
    }
    const checks = [Object.keys(want).every(k => got[k] === want[k]), !!link && link[0] === 'me.html' && link[1] === '『我的』頁面'];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ got, link }) };
  },
  '自動續訂送出後伺服器回扣款日已變(charge_day_changed):回第一畫面、勾選清空;其他錯誤照舊留在確認畫面': async () => {
    const err = Object.assign(new Error('暫時無法建立付款'), { code: 'charge_day_changed' });
    const L = open({ auto: true, access: acc({ auto_allowed: { student: true } }), cloud: { startCheckout: () => Promise.reject(err) } });
    await tick(modeRadio(L.box, 'auto'));
    await toConfirm(L);
    await btnOf(L.box, '確認並前往付款').fire('click'); await settle();
    const title = L.box.byClass('auth-h')[0].textContent;
    const ticked = boxes(L.box).filter(c => c.checked).length;
    const next = btnOf(L.box, '下一步');
    const checks = [title === '購買學生方案' || title !== '訂購內容確認', ticked === 0, !!next && next.disabled === true, boxes(L.box).length === 4];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ title, ticked }) };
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
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ sending, after }) };
  },
  '站長的 NT$10 測試項目也走新的視窗(單次購買的字、同一組勾選)': async () => {
    const L = open({}, 'test');
    if (!L.box) return { ok: false, detail: '沒有視窗' };
    const got = leaves(body(L.box));
    await toConfirm(L);
    const conf = openLeaves(body(L.box));
    await btnOf(L.box, '確認並前往付款').fire('click'); await settle();
    const [sku, ag] = L.calls[0] || [];
    const checks = [got[0] === fill(WANT.span, ['本站完成開通時', '2026年12月26日']) && got[1] === WANT.exclusionSingle,
      conf[1] === fill(WANT.confirmPlan, ['站長測試項目']) && conf[2] === fill(WANT.feeSingle, ['10']) && conf[3] === WANT.periodNow,
      sku === 'test10' && !!ag && ag.mode === 'single' && ag.consents.length === 3];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify([got.slice(0, 2), conf.slice(1, 4)]) };
  },
  /* ---------- 付款完成畫面(checkout.js 的 stateView,pay-result.js 畫) ---------- */
  '付款完成畫面每一行逐字:學生方案、付款完成時起算(解除期限與屆滿);主要按鈕照舊不導向練習頁': async () => {
    const L = load({});
    const row = { status: 'paid', sku: 'student_month', item: 'student', months: 1, amount: 199, applied: true, merchant_trade_no: 'S261126152300AB12C3D',
      consent_version: 'terms-2099-01-01', purchase_mode: 'single', paid_at: NOW, server_now: NOW,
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
  '現在開通在臺北 23:59 開視窗:第一畫面的屆滿日依開視窗那一天;確認畫面不收合的附註寫明付款完成之日不同時以付款完成畫面為準,收合區沒有附註;付款完成畫面照開通時刻': async () => {
    const at = '2026-12-10T15:59:30Z';
    const L = open({ access: acc({ server_now: at, plan_starts: { student: at, teacher10: at, teacher30: at, teacher60: at } }) });
    const first = leaves(body(L.box));
    await toConfirm(L);
    const more = moreOf(L.box), conf = openLeaves(body(L.box));
    const done = L.K.stateView({ state: 'paid', row: { status: 'paid', sku: 'student_month', item: 'student', months: 1, amount: 199, applied: true,
      merchant_trade_no: 'S261211000010AB12C3D', consent_version: 'terms-2099-01-01', purchase_mode: 'single', paid_at: '2026-12-10T16:00:10Z',
      server_now: '2026-12-10T16:00:12Z', plan: { starts_at: '2026-12-10T16:00:10Z', ends_at: '2027-01-11T16:00:00Z' }, withdraw_until: '2026-12-18T16:00:00Z' } });
    const span = done.lines.map(x => (typeof x === 'string' ? x : x.text)).find(t => t.indexOf('使用期間：') === 0);
    const checks = [first[0] === fill(WANT.span, ['本站完成開通時', '2027年1月10日']),
      cmp(more.lines, [WANT.paySingle, WANT.ageNoteSingle]),
      conf.indexOf(WANT.periodNote) === conf.indexOf(fill(WANT.periodNow, [])) + 1 && conf.indexOf(WANT.periodNote) > 0,
      span === fill(WANT.doneSpan, ['2026年12月11日0時0分', '2027年1月11日'])];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ f: first[0], more: more.lines, span }) };
  },
  '使用期間之附註一律不收合:各種購買情形,確認畫面都在使用期間的文字之後、開通方式之前顯示附註一次;收合區只有付款方式與未滿18歲者之說明': async () => {
    const out = [];
    const runs = [
      { o: {}, role: null, sku: null, auto: false },
      { o: {}, role: 'teacher', sku: 'teacher10_month', auto: false },
      { o: { access: Object.assign(freeT('comp', '2026-11-20T16:00:00Z'), { teacher_active: false }) }, role: 'teacher', sku: 'teacher30_month', auto: false },
      { o: { auto: true }, role: null, sku: null, auto: true },
    ];
    for (const r of runs) {
      const L = r.role ? open(r.o, r.role) : open(r.o);
      if (r.auto) await tick(modeRadio(L.box, 'auto'));
      if (r.sku) await pickSku(L, r.sku);
      await toConfirm(L);
      const conf = openLeaves(body(L.box)), more = moreOf(L.box);
      const at = conf.indexOf(WANT.periodNote), p = conf.findIndex(t => t.indexOf('使用期間：') === 0);
      out.push({ once: conf.filter(t => t === WANT.periodNote).length === 1, after: p > 0 && at > p,
        before: at > 0 && at < conf.indexOf(WANT.confirmActivation),
        more: cmp(more.lines, r.auto ? [WANT.payAuto, WANT.ageNoteAuto] : [WANT.paySingle, WANT.ageNoteSingle]), title: more.title === WANT.more });
    }
    return { ok: out.every(x => x.once && x.after && x.before && x.more && x.title), detail: JSON.stringify(out) };
  },
  '開頁之後過了臺北午夜才開視窗:日期依開視窗的時刻(伺服器時間加上拿到使用權後經過的時間)': async () => {
    const at = '2026-12-10T15:50:00Z';
    const access = acc({ server_now: at, plan_starts: { student: at, teacher10: at, teacher30: at, teacher60: at } });
    const L = load({ access });
    L.ctx.BUY_DIALOG.seen(access, Date.now() - 20 * 60e3);
    L.K.buyDialog('student', null);
    L.box = L.dom.body.byClass('modal-buy')[0] || null;
    const first = leaves(body(L.box));
    const L2 = open({ access });
    const first2 = leaves(body(L2.box));
    const checks = [first[0] === fill(WANT.span, ['本站完成開通時', '2027年1月11日']), first2[0] === fill(WANT.span, ['本站完成開通時', '2027年1月10日'])];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify([first[0], first2[0]]) };
  },
  '選自動續訂而升級(服務條款第十五條第三項、第五項):第一畫面寫丁自原方案終止起的全文與另有尚未起算之期;確認畫面戊之後接同一段,附註不收合': async () => {
    const queued = [{ item: 'teacher', seats: 10, starts_at: '2026-12-10T16:00:00Z', moves: { teacher10: false, teacher30: true, teacher60: true } }];
    const L = open({ auto: true, access: Object.assign({}, PAID_T, { queued_paid: queued }) }, 'teacher');
    await tick(modeRadio(L.box, 'auto'));
    await pickSku(L, 'teacher30_month');
    const q = fill(WANT.periodQueued, ['老師方案（學生名額10位）']);
    const first = leaves(body(L.box));
    const K = L.ctx.BUY_TEXT.consent;
    const wantFirst = [UPGRADE_REST, q, WANT.exclusionAuto, WANT.startUseTeacher, WANT.linkTerms, WANT.linkRefund, WANT.linkPrivacy, WANT.terms,
      fill(WANT.autoRenew, ['26', '890', '首期扣款成功時', '2026年12月26日']), WANT.ageAuto];
    await toConfirm(L);
    const conf = openLeaves(body(L.box)), more = moreOf(L.box);
    const wantConf = [WANT.seller, fill(WANT.confirmPlan, ['老師方案（學生名額30位）']), fill(WANT.feeAuto, ['890', '26']), fill(WANT.periodAuto, ['2026年12月26日']),
      UPGRADE_REST, q, WANT.periodNote, WANT.confirmActivation, WANT.endAuto, WANT.cancelEffect, ...WITHDRAW, WANT.withdrawAuto, WANT.startUseTeacher,
      fill(WANT.device, [L.ctx.LEGAL.device]), WANT.complaint, fill(WANT.version, [L.ctx.LEGAL.version])];
    const checks = [cmp(first, wantFirst), cmp(conf, wantConf), cmp(more.lines, [WANT.payAuto, WANT.ageNoteAuto]), typeof K.auto_renew === 'function'];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + diffAt(first, wantFirst) + ' ' + diffAt(conf, wantConf) };
  },
  '升級時另有尚未起算之期:伺服器標成不會移的期(moves)不寫;全部不會移就不寫那一句;舊資料庫沒有 moves 照舊寫': async () => {
    const T10 = { item: 'teacher', seats: 10, starts_at: '2026-12-10T16:00:00Z' };
    const ST = { item: 'student', seats: null, starts_at: '2027-01-10T16:00:00Z' };
    const run = async queued => {
      const L = open({ access: Object.assign({}, PAID_T, { queued_paid: queued }) }, 'teacher');
      await pickSku(L, 'teacher30_month');
      return leaves(body(L.box)).find(t => /^您另有尚未起算之/.test(t)) || null;
    };
    const a = await run([Object.assign({ moves: { teacher10: false, teacher30: false, teacher60: true } }, T10), Object.assign({ moves: { teacher10: false, teacher30: true, teacher60: true } }, ST)]);
    const b = await run([Object.assign({ moves: { teacher10: false, teacher30: false, teacher60: true } }, T10)]);
    const c = await run([T10]);
    const checks = [a === fill(WANT.periodQueued, ['學生方案']), b === null, c === fill(WANT.periodQueued, ['老師方案（學生名額10位）'])];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify([a, b, c]) };
  },
  '沒勾齊時「下一步」上方寫要做什麼,按鈕的說明連到這一句;勾齊後這一句不顯示': async () => {
    const L = open({});
    const next = btnOf(L.box, '下一步');
    const hintEl = L.box.find(n => n.nodeType === 1 && n.textContent === HINT)[0] || null;
    const before = { shown: !!hintEl && !hintEl.hidden, linked: !!hintEl && (next.getAttribute('aria-describedby') || '').split(' ').indexOf(hintEl.getAttribute('id')) > -1 };
    await checkAll(L.box);
    const after = { hidden: !!hintEl && hintEl.hidden === true, dis: next.disabled };
    const checks = [before.shown, before.linked, after.hidden, after.dis === false];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ before, after }) };
  },
  '字級:第一畫面排除勾選下的開始使用之說明跟其他行同字級、墨色;收合區標題換行平均、點擊範圍至少44px': async () => {
    const css = read('css/paid.css').replace(/\s+/g, ' ');
    const rule = sel => { const m = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' ?\\{([^}]*)\\}').exec(css); return m ? m[1] : ''; };
    const def = rule('.modal-buy .buy-def'), sum = rule('.buy-more-h');
    const checks = [/font-size: ?14\.5px/.test(def), /color: ?var\(--ink\)/.test(def), /text-wrap: ?balance/.test(sum), /min-height: ?44px/.test(sum)];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ def, sum }) };
  },
  '字級:第二畫面的解除及退款之說明與開始使用之說明跟其他行同字級、墨色(排除解除權的告知不以小字、淡字顯示)': async () => {
    const css = read('css/paid.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
    /* 選擇器清單裡有這個選擇器的每一條規則,依出現順序取最後一個宣告 */
    const last = (sel, prop) => {
      let v = '';
      for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        if (!m[1].split(',').map(s => s.trim()).includes(sel)) continue;
        const d = new RegExp('(?:^|;)\\s*' + prop + ':\\s*([^;]+)').exec(m[2]);
        if (d) v = d[1].trim();
      }
      return v;
    };
    const law = { size: last('.buy-law', 'font-size'), color: last('.buy-law', 'color') };
    const ln = { size: last('.buy-line', 'font-size'), color: last('.buy-line', 'color') };
    const checks = [!!ln.size && law.size === ln.size, law.color === 'var(--ink)'];
    return { ok: checks.every(Boolean), detail: marks(checks) + ' ' + JSON.stringify({ law, ln }) };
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
