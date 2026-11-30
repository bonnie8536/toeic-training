// resend.ts:用 Resend 寄一封信(只用 fetch,測試時換掉 fetch)。
// 同一封信每次重試都帶同一個 Idempotency-Key(信件佇列的 id),Resend 在 24 小時內不會重複寄。
// 結果只回 HTTP 狀態與 Resend 的錯誤代碼;不回、不記收件地址、內容、金鑰。
//   2xx 而且有 id → 寄出
//   429、5xx、逾時、連線錯誤 → 可以重試
//   其他 4xx → 不重試(收件地址無效之類)

import type { FetchLike } from './supabase_rest.ts';

export const RESEND_URL = 'https://api.resend.com/emails';

export type SendResult = { ok: boolean; id: string | null; status: number; code: string | null; retry: boolean };

export async function sendEmail({ apiKey, from, replyTo, to, subject, text, html, idempotencyKey, fetch, timeoutMs = 15000 }: {
  apiKey: string; from: string; replyTo: string | null; to: string; subject: string; text: string; html: string;
  idempotencyKey: string; fetch: FetchLike; timeoutMs?: number;
}): Promise<SendResult> {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  let res: Response;
  try {
    res = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ from, to: [to], subject, text, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
      signal: ctl ? ctl.signal : undefined,
    });
  } catch {
    return { ok: false, id: null, status: 0, code: 'network', retry: true };
  } finally {
    if (timer) clearTimeout(timer);
  }
  let body: unknown = null;
  try { body = await res.json(); } catch { body = null; }
  const b = (body && typeof body === 'object' ? body : {}) as { id?: unknown; name?: unknown };
  if (res.ok) {
    const id = typeof b.id === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(b.id) ? b.id : null;
    return id ? { ok: true, id, status: res.status, code: null, retry: false } : { ok: false, id: null, status: res.status, code: 'no_id', retry: true };
  }
  const code = typeof b.name === 'string' && /^[a-z_]{1,60}$/.test(b.name) ? b.name : null;
  return { ok: false, id: null, status: res.status, code, retry: res.status === 429 || res.status >= 500 };
}
