// Supabase Edge Function:send-mail(verify_jwt = false:由資料庫排程呼叫,只認 x-cron-secret 標頭)。
// 處理邏輯在 handler.ts;這裡只接上 Deno 的環境變數與 fetch。
// 需要的 Secrets(值由站長自己在 Supabase 後台貼,不寫在任何檔案):
//   RESEND_API_KEY、MAIL_FROM(網站網域的寄件地址)、MAIL_REPLY_TO 與 MAIL_OWNER_TO(客服信箱)、
//   CRON_SECRET(排程呼叫時帶的密語)、MAIL_SEND_OPEN(true 才真的寄)
// 部署:supabase functions deploy send-mail --no-verify-jwt(config.toml 也寫了 verify_jwt = false)
import { createSendMailHandler } from './handler.ts';

const handler = createSendMailHandler({
  env: (name) => Deno.env.get(name),
  fetch: (input, init) => fetch(input, init),
});

Deno.serve(handler);
