import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/api-utils';
import { listAudit } from '@/lib/admin-users-store';

/** Nhật ký hoạt động 180 ngày gần nhất (100 dòng mới nhất), chỉ Chủ cơ sở xem. */
export async function GET(req: Request) {
  const gate = await requireAdmin(req, 'settings');
  if (gate.denied) return gate.denied;
  const entries = await listAudit();
  return NextResponse.json({ entries }, { headers: { 'Cache-Control': 'no-store' } });
}
