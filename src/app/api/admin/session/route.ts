import { NextResponse } from 'next/server';
import { getAdminPrincipal } from '@/lib/auth';

export async function GET(req: Request) {
  const viewer = await getAdminPrincipal(req);
  return NextResponse.json(
    { authenticated: Boolean(viewer), viewer },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
