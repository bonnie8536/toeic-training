// mail_text.ts:自動續訂的通知信。
// 寄給使用者的信是法律文字:共用的三段(開始使用之說明、解除及退款之說明、終止自動續訂之效果)跟 js/legal-text.js
// 逐字相同(node tools/test_mail_text.js 比對)。各封信的主旨與本文還沒有公告的全文之前,render 回 null,
// 寄信函式把那一封記成 held(不寄、不算失敗),不會用程式自己寫的字寄出。
// 寄給站長的兩封(owner_stop、owner_digest)是內部提醒,字由這裡定。
// 代入值一律跳脫後才放進 HTML;純文字與 HTML 兩種都產生。

export type MailKind = 'auto_created' | 'auto_charged' | 'pre_charge' | 'cancel_done' | 'auto_ended' | 'last_period'
  | 'site_stop' | 'after_cancel' | 'owner_stop' | 'owner_digest';
export const USER_KINDS: readonly MailKind[] = Object.freeze(['auto_created', 'auto_charged', 'pre_charge', 'cancel_done',
  'auto_ended', 'last_period', 'site_stop', 'after_cancel']);
export const OWNER_KINDS: readonly MailKind[] = Object.freeze(['owner_stop', 'owner_digest']);

// 跟 js/legal-text.js 逐字相同
export const SHARED = Object.freeze({
  startUse: Object.freeze({
    student: '開始使用，指使用期間起算後，首次於登入狀態下，自行開啟須購買方案始得使用之練習頁面。開啟付款完成後自動導向之頁面，不屬開始使用。',
    teacher: '開始使用，指使用期間起算後，首次有下列情形之一：班級學生經由本人之老師方案，開啟須購買方案始得使用之頁面；本人於登入狀態下，自行開啟須購買方案始得使用之練習頁面。建立班級或邀請碼、學生加入班級，或開啟付款完成後自動導向之頁面，均不屬開始使用。',
  }),
  withdraw: Object.freeze([
    '使用期間起算前，或使用期間起算日之次日起7日內尚未開始使用者，使用者得以電子郵件寄至rushuplanguage@gmail.com或以書面通知本站解除方案契約，本站應返還全部授權使用費。該期開始使用後，不適用消費者保護法第十九條第一項七日內解除契約之規定。',
    '使用期間起算後尚未開始使用者，得於該期使用期間屆滿前，以『我的』頁面、電子郵件或書面通知本站終止方案契約，本站應返還該期全部授權使用費。',
    '該期開始使用後終止者，除退款政策第六條、第七條所定情形外，該期授權使用費不予退還，使用者得繼續使用至該期使用期間屆滿。',
  ]),
  withdrawAuto: '自動續訂之各期，分別適用前三段。',
  cancelEffect: '終止後，本站不再為使用者購買次期方案；終止後仍有扣款者，本站不開通該期方案，並於知悉之次日起15日內全額返還，使用者無須申請。當期得使用至屆滿。',
  // 終止自動續訂畫面:終止完成後顯示並以電子郵件寄送的文字(【】是代入值)
  cancelDone: (at: string, end: string) => '自動續訂已於' + at + '終止。當期使用期間至' + end
    + '24時止。終止後仍有扣款者，本站不開通該期方案，並於知悉之次日起15日內全額返還，使用者無須申請。',
});

// 各封使用者信的主旨與本文。還沒有公告的全文:null
const USER_TEXT: Readonly<Record<string, null | ((d: Record<string, unknown>) => { subject: string; lines: string[] })>> = Object.freeze({
  auto_created: null,
  auto_charged: null,
  pre_charge: null,
  cancel_done: null,
  auto_ended: null,
  last_period: null,
  site_stop: null,
  after_cancel: null,
});

export function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

// 站長的內部提醒:指示句,只放 Email、方案、次期扣款日、倒數
function ownerText(kind: MailKind, d: Record<string, unknown>): { subject: string; lines: string[] } | null {
  const rows = Array.isArray(d.rows) ? d.rows.filter((r) => r && typeof r === 'object') as Record<string, unknown>[] : [];
  if (kind === 'owner_stop') {
    return {
      subject: '待停扣的自動續訂：' + rows.length + '筆',
      lines: ['請到藍新後台終止下列委託，再到站長後台按「已在藍新終止」。'].concat(rows.map((r) =>
        str(r.email) + '　' + str(r.plan) + '　次期扣款日' + str(r.next_charge_on) + '　剩' + str(r.days_left) + '天')),
    };
  }
  if (kind === 'owner_digest') {
    const items = Array.isArray(d.items) ? d.items.map(str).filter(Boolean) : [];
    return { subject: '自動續訂待處理事項：' + items.length + '項', lines: ['請到站長後台處理下列事項。'].concat(items) };
  }
  return null;
}

export type Rendered = { subject: string; text: string; html: string };

// 回 null = 這一封還沒有可以寄的字
export function render(kind: string, data: unknown): Rendered | null {
  const d = data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : {};
  let body: { subject: string; lines: string[] } | null = null;
  if ((OWNER_KINDS as readonly string[]).includes(kind)) body = ownerText(kind as MailKind, d);
  else if (Object.prototype.hasOwnProperty.call(USER_TEXT, kind)) {
    const f = USER_TEXT[kind];
    body = f ? f(d) : null;
  }
  if (!body) return null;
  return {
    subject: body.subject,
    text: body.lines.join('\n\n'),
    html: '<!doctype html><html lang="zh-Hant"><body>' + body.lines.map((l) => '<p>' + escapeHtml(l) + '</p>').join('') + '</body></html>',
  };
}

// 這一種信現在有沒有字(站長後台用來標「等公告全文」)
export function ready(kind: string): boolean {
  if ((OWNER_KINDS as readonly string[]).includes(kind)) return true;
  return Object.prototype.hasOwnProperty.call(USER_TEXT, kind) && USER_TEXT[kind] !== null;
}
