import { NextResponse } from 'next/server';
import { runAllChecks } from '@/lib/connection-status';

export const dynamic = 'force-dynamic';

/** Connection status for Settings → About: is each outside service answering? */
export async function GET() {
  const services = await runAllChecks();
  return NextResponse.json(
    { checked_at: new Date().toISOString(), services },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
