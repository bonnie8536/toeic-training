/* 刪除帳號前先說會退款的付費期(js/profile.js 的 deleteUser、js/cloud.js 的 deletePreview、js/legal-text.js 的 deleteNote)。
   用假的 DOM、假的 CLOUD、假的 UI.confirm 跑,不連網路。重點:
   - PAID_UI 沒開:不查付費期,第一個確認框的字跟以前一模一樣,兩次都按確定才刪。
   - PAID_UI 開:第一個確認框前先查(my_delete_preview);原句後面接尚未開始使用、要全額退款的期數與金額,以及已開始使用的當期不退。
   - 查不到或回來的東西不對:寫「沒辦法查詢付費方案，請稍後再試。」,不開確認框、不刪。
   用法:node tools/test_delete_preview.js */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const KIT = require('./owner_test_kit');

const REPO = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const H_SRC = (read('js/common.js').match(/function h\(tag[\s\S]*?\n}\r?\n/) || [''])[0];
const ORIG = '雲端上的進度、錯題與寫作內容會永久刪除。付款紀錄依法保留。';
const FAIL_MSG = '沒辦法查詢付費方案，請稍後再試。';
const USER = { id: '3f2b8c1e-7d4a-4b9e-9c21-5a6e8f0d1b72', email: 's@x.com', user_metadata: { name: '學生' } };

/* o.paid:PAID_UI;o.preview:deletePreview 的結果(函式就照呼叫);o.answers:每個確認框按確定(true)或取消 */
async function run(o) {
  const dom = KIT.fakeDom();
  const baseQs = dom.document.querySelector;
  dom.document.querySelector = s => (s === '.me-msg' ? dom.body.byClass('me-msg')[0] || null : baseQs(s));
  const log = [];
  const asks = [];
  const answers = (o.answers || [true, true]).slice();
  const ctx = { console: { warn() {}, log() {}, error() {} }, document: dom.document, setTimeout, clearTimeout, Promise,
    location: { origin: 'https://x', pathname: '/me.html', href: 'https://x/me.html', search: '', reload() {} }, alert() {}, confirm: () => true, prompt: () => null };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('js/plans-config.js'), ctx);
  vm.runInContext(read('js/legal-text.js'), ctx);
  ctx.PAID_UI = o.paid;
  ctx.UI = { confirm: async (x) => { asks.push(x); return answers.length ? answers.shift() : false; }, prompt: async () => null, alert: async () => true };
  ctx.CLOUD = {
    enabled: true, user: USER, ready: Promise.resolve(null), isTeacher: false, nameOf: u => (u && u.user_metadata ? u.user_metadata.name : ''),
    deletePreview: () => { log.push('preview'); return typeof o.preview === 'function' ? o.preview() : Promise.resolve(o.preview); },
    deleteAccount: () => { log.push('delete'); return Promise.resolve(); },
    logout: () => Promise.resolve(),
  };
  vm.runInContext(H_SRC, ctx);
  vm.runInContext(read('js/profile.js'), ctx);
  const root = dom.document.createElement('div');
  dom.body.append(root);
  ctx.PROFILE.renderAccount(root);
  const btn = root.byText('刪除帳號')[0];
  if (!btn) throw new Error('沒有刪除帳號的按鈕');
  await btn.fire('click');
  await new Promise(r => setTimeout(r, 80));
  await KIT.settle();
  const msg = root.byClass('me-msg')[0];
  return { log, asks, msg: msg ? msg.textContent : null };
}
const first = r => (r.asks[0] ? r.asks[0].body : null);

const cases = {};
cases['PAID_UI 沒開:不查付費期,第一個確認框的字照舊,兩次確定才刪'] = async () => {
  const r = await run({ paid: false, preview: () => { throw new Error('不該查'); } });
  const no = await run({ paid: false, answers: [true, false] });
  const checks = [r.log.join() === 'delete', first(r) === ORIG, r.asks.length === 2 && r.asks[1].body === 's@x.com', no.log.join() === ''];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + JSON.stringify(r.log) };
};
cases['PAID_UI 開:有沒用過的期與用過的當期,原句後面接兩句(期數、金額、15 日內退款;當期不退)'] = async () => {
  const r = await run({ paid: true, preview: { refund_count: 2, refund_total: 1688, used_current: true } });
  const want = ORIG + '尚未開始使用之付費期共2期，刪除後全額退回原信用卡，共新臺幣1,688元，於收到刪除之次日起15日內退款。'
    + '已開始使用之當期不予退還，刪除後即無法繼續使用。';
  const checks = [first(r) === want, r.log.join() === 'preview,delete', r.asks[0].danger === true && r.asks[0].ok === '刪除'];
  return { ok: checks.every(Boolean), detail: checks.map(c => (c ? 'o' : 'x')).join('') + ' ' + first(r) };
};
cases['PAID_UI 開:只有沒用過的期、只有用過的當期、都沒有,各自只接該接的字'] = async () => {
  const a = await run({ paid: true, preview: { refund_count: 1, refund_total: 199, used_current: false } });
  const b = await run({ paid: true, preview: { refund_count: 0, refund_total: 0, used_current: true } });
  const c = await run({ paid: true, preview: { refund_count: 0, refund_total: 0, used_current: false } });
  const checks = [
    first(a) === ORIG + '尚未開始使用之付費期共1期，刪除後全額退回原信用卡，共新臺幣199元，於收到刪除之次日起15日內退款。',
    first(b) === ORIG + '已開始使用之當期不予退還，刪除後即無法繼續使用。', first(c) === ORIG,
    [a, b, c].every(x => x.log.join() === 'preview,delete'),
  ];
  return { ok: checks.every(Boolean), detail: checks.map(x => (x ? 'o' : 'x')).join('') };
};
cases['PAID_UI 開:查不到、回來的格式不對,都寫查不到、不開確認框、不刪'] = async () => {
  const bad = [() => Promise.reject(new Error('連不上雲端伺服器')), null, { refund_count: '2', refund_total: 398, used_current: false },
    { refund_count: 1, refund_total: -1, used_current: false }, { refund_count: 1, refund_total: 199 }];
  const out = [];
  for (const p of bad) out.push(await run({ paid: true, preview: p }));
  const ok = out.every(r => r.asks.length === 0 && r.log.join() === 'preview' && r.msg === FAIL_MSG);
  return { ok, detail: JSON.stringify(out.map(r => [r.log.join(), r.asks.length, r.msg])) };
};
cases['PAID_UI 開:第一個確認框按取消就不刪;第二個確認框照舊寫帳號的 Email'] = async () => {
  const p = { refund_count: 1, refund_total: 199, used_current: false };
  const no = await run({ paid: true, preview: p, answers: [false] });
  const yes = await run({ paid: true, preview: p });
  const checks = [no.log.join() === 'preview' && no.asks.length === 1, yes.asks[1] && yes.asks[1].body === 's@x.com' && yes.asks[1].ok === '刪除帳號'];
  return { ok: checks.every(Boolean), detail: checks.map(x => (x ? 'o' : 'x')).join('') };
};
cases['js/cloud.js 的 deletePreview 呼叫 my_delete_preview(登入者本人,跟其他讀取一樣經過 callRpc)'] = async () => {
  const src = read('js/cloud.js');
  const checks = [/function deletePreview\(\) \{ return callRpc\('my_delete_preview', \{\}\); \}/.test(src), / deletePreview, /.test(src)];
  return { ok: checks.every(Boolean), detail: checks.map(x => (x ? 'o' : 'x')).join('') };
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
