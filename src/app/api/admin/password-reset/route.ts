import { NextResponse } from 'next/server';
import { extractVisitorIp, readJsonBody } from '@/lib/api-utils';
import { requestPasswordReset } from '@/lib/admin-accounts';
import { createRateLimiter } from '@/lib/rate-limit';

/** Mỗi địa chỉ xin được 5 thư trong 15 phút. */
const overLimit = createRateLimiter(15 * 60_000, 5);

/**
 * "Quên mật khẩu". Luôn trả lời giống nhau, có gửi thư hay không,
 * để người ngoài không dò được email nào là người quản trị.
 */
export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!overLimit(extractVisitorIp(req) ?? 'unknown')) {
    try {
      await requestPasswordReset(body.email);
    } catch (err) {
      console.error('[cms] password reset failed', err);
    }
  }
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
