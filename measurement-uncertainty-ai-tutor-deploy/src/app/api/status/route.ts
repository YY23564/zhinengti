import { configured } from '@/lib/ai';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
export function GET() {
  return NextResponse.json({ configured: configured(), accessRequired: Boolean(process.env.CHAT_ACCESS_TOKEN) }, { headers: { 'Cache-Control': 'no-store' } });
}
