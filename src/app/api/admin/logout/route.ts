import { NextResponse } from 'next/server';
import { buildSessionCookieHeader } from '@/lib/auth';

export async function POST() {
  const res = NextResponse.json({ authenticated: false }, { headers: { 'Cache-Control': 'no-store' } });
  res.headers.set('Set-Cookie', buildSessionCookieHeader('', true));
  return res;
}
