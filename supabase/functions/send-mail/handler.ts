// send-mail 的處理邏輯(不碰 Deno,測試用 Node 直接跑:node tools/test_send_mail.js)。
// 由資料庫排程每 5 分鐘呼叫一次(verify_jwt = false;只認 x-cron-secret 標頭,跟 Secret CRON_SECRET 用固定時間比對)。
// 流程:mail_claim 取一批到期的信 → 每封用 _shared/mail_text.ts 產生內容 → Resend 寄出 → mail_done 記結果。
//   * MAIL_SEND_OPEN 不是 'true':一封都不寄,每封記 held(不算失敗、不算寄出;打開後也不自動補寄)。
//   * 還沒有公告全文的信(render 回 null):記 held,錯誤代碼 no_text。
//   * 第一次送出超過 24 小時還沒成功:Resend 的冪等鍵已經過期,不再送(記 failed),避免重複寄。
//   * 429、5xx、逾時、連線錯誤:記 retry(資料庫照退避表排下一次);其他 4xx 記 failed。
// log 只記數字與錯誤代碼:不記收件地址、內容、金鑰。

import { makeRpc, type FetchLike } from '../_shared/supabase_rest.ts';
import { render } from '../_shared/mail_text.ts';
import { sendEmail } from '../_shared/resend.ts';
import { timingSafeEqual } from '../_shared/newebpay.ts';

export type Log = { info: (...a: unknown[]) => void; warn: (...a: unknown[]) => void; error: (...a: unknown[]) => void };
export type SendMailDeps = { env: (name: string) => string | undefined; fetch: FetchLike; log?: Log; now?: () => Date };

type Claimed = { id: string; kind: string; to_email: string | null; data: unknown; first_sent_at: string | null };

const BATCH = 20;
const IDEM_MS = 24 * 3600e3;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export function createSendMailHandler(deps: SendMailDeps): (req: Request) => Promise<Response> {
  const log: Log = deps.log ?? console;
  const now = deps.now ?? (() => new Date());

  return async function handle(req: Request): Promise<Response> {
    if (req.method !== 'POST') return json(405, { error: 'method' });
    const secret = deps.env('CRON_SECRET') ?? '';
    const got = req.headers.get('x-cron-secret') ?? '';
    // 沒設密語時一律拒絕(不能變成空字串對空字串)
    if (secret.length < 16 || !timingSafeEqual(secret, got)) return json(401, { error: 'unauthorized' });

    const url = (deps.env('SUPABASE_URL') ?? '').trim();
    const serviceKey = (deps.env('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
    if (!url || !serviceKey) { log.error('send-mail: 設定不完整'); return json(500, { error: 'config' }); }
    const open = deps.env('MAIL_SEND_OPEN') === 'true';
    const apiKey = deps.env('RESEND_API_KEY') ?? '';
    const from = (deps.env('MAIL_FROM') ?? '').trim();
    const replyTo = (deps.env('MAIL_REPLY_TO') ?? '').trim() || null;
    const ownerTo = (deps.env('MAIL_OWNER_TO') ?? '').trim();
    if (open && (!apiKey || !from || !ownerTo)) { log.error('send-mail: 寄信設定不完整'); return json(500, { error: 'config' }); }

    const rpc = makeRpc({ url, key: serviceKey, fetch: deps.fetch });
    const count = { claimed: 0, sent: 0, held: 0, retry: 0, failed: 0 };
    try {
      const { data, error } = await rpc<Claimed[]>('mail_claim', { p_limit: BATCH });
      if (error) throw new Error(`claim ${error.status} ${error.code ?? ''}`);
      const list = Array.isArray(data) ? data : [];
      count.claimed = list.length;
      for (const m of list) {
        const done = async (ok: boolean, providerId: string | null, err: string | null, retry: 'retry' | 'fail' | 'held' | null) => {
          const r = await rpc('mail_done', { p_id: m.id, p_ok: ok, p_provider_id: providerId, p_error: err, p_retry: retry });
          if (r.error) throw new Error(`done ${r.error.status} ${r.error.code ?? ''}`);
        };
        if (!open) { await done(false, null, 'held', 'held'); count.held++; continue; }
        const first = m.first_sent_at ? Date.parse(m.first_sent_at) : NaN;
        if (Number.isFinite(first) && now().getTime() - first > IDEM_MS) { await done(false, null, 'idem_expired', 'fail'); count.failed++; continue; }
        const content = render(m.kind, m.data);
        if (!content) { await done(false, null, 'no_text', 'held'); count.held++; continue; }
        const to = m.to_email || (m.kind.startsWith('owner_') ? ownerTo : '');
        if (!to) { await done(false, null, 'no_address', 'fail'); count.failed++; continue; }
        const s = await sendEmail({ apiKey, from, replyTo, to, subject: content.subject, text: content.text, html: content.html,
          idempotencyKey: m.id, fetch: deps.fetch });
        if (s.ok) { await done(true, s.id, null, null); count.sent++; continue; }
        const err = `http_${s.status}${s.code ? ':' + s.code : ''}`;
        await done(false, null, err, s.retry ? 'retry' : 'fail');
        if (s.retry) count.retry++; else count.failed++;
      }
      log.info(`send-mail: claimed ${count.claimed} sent ${count.sent} held ${count.held} retry ${count.retry} failed ${count.failed}`);
      return json(200, count);
    } catch (e) {
      log.error('send-mail: 處理失敗', e instanceof Error ? e.message.slice(0, 200) : 'unknown');
      return json(500, { error: 'retry' });
    }
  };
}
