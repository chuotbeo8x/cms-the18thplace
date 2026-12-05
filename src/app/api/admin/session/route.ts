import { NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/auth';

export async function GET(req: Request) {
  return NextResponse.json(
    { authenticated: isAdminRequest(req) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
