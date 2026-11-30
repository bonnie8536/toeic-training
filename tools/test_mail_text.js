/* 通知信的字(supabase/functions/_shared/mail_text.ts)。
   - 共用的三段、「自動續訂之各期，分別適用前三段。」、終止完成的文字,跟 js/legal-text.js 逐字相同。
   - 每一種使用者信都要有字:公告全文還沒有之前,這一項記成 skip(等公告全文),不能用程式自己寫的字讓它通過。
   - 站長的兩封內部提醒有字、代入值跳脫。
   用法:node tools/test_mail_text.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

process.removeAllListeners('warning');
process.on('warning', (w) => { if (w.code !== 'MODULE_TYPELESS_PACKAGE_JSON') console.warn(w); });

const REPO = path.join(__dirname, '..');
const MT = import(require('url').pathToFileURL(path.join(REPO, 'supabase', 'functions', '_shared', 'mail_text.ts')).href);
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(REPO, 'js', 'legal-text.js'), 'utf8'), ctx);
const L = ctx.window.LEGAL;

test('共用文字跟 js/legal-text.js 逐字相同', async () => {
  const { SHARED } = await MT;
  assert.equal(SHARED.startUse.student, L.startUse.student);
  assert.equal(SHARED.startUse.teacher, L.startUse.teacher);
  assert.deepEqual([...SHARED.withdraw], [...L.withdraw]);
  assert.equal(SHARED.withdrawAuto, L.withdrawAuto);
  assert.equal(SHARED.cancelEffect, L.cancelEffect);
  assert.equal(SHARED.cancelDone('2026年12月5日10時3分', '2026年12月31日'), L.cancel.done('2026年12月5日10時3分', '2026年12月31日'));
});

test('站長的內部提醒:有主旨與本文,代入值跳脫,只放 Email、方案、次期扣款日、倒數', async () => {
  const { render } = await MT;
  const r = render('owner_stop', { rows: [{ email: 'a@example.com', plan: '<b>學生方案</b>', next_charge_on: '2026-12-08', days_left: 2, card: '4000' }] });
  assert.ok(r && r.subject && r.text && r.html);
  assert.match(r.text, /a@example\.com　<b>學生方案<\/b>　次期扣款日2026-12-08　剩2天/);
  assert.equal(r.html.includes('<b>學生方案'), false);
  assert.ok(r.html.includes('&lt;b&gt;'));
  assert.equal(r.text.includes('4000'), false);
  const d = render('owner_digest', { items: ['委託逾時：請到藍新後台確認有沒有成立。'] });
  assert.ok(d && /1項/.test(d.subject));
  assert.equal(render('nope', {}), null);
});

const USER_KINDS = ['auto_created', 'auto_charged', 'pre_charge', 'cancel_done', 'auto_ended', 'last_period', 'site_stop', 'after_cancel'];
for (const kind of USER_KINDS) {
  test('使用者信有字:' + kind, async (t) => {
    const { render, ready, USER_KINDS: K } = await MT;
    assert.ok(K.includes(kind));
    if (!ready(kind)) { t.skip('等公告全文'); return; }
    const r = render(kind, {});
    assert.ok(r && r.subject && r.text);
  });
}
