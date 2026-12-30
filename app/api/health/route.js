import { one } from '@/lib/db.mjs';

export const dynamic = 'force-dynamic';

export function GET() {
  try {
    const heartbeat = one("SELECT value FROM settings WHERE key='_worker'");
    if (Number(heartbeat?.value) > Date.now() - 60_000) {
      return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    }
  } catch {
    // Keep filesystem and database details out of public health responses.
  }
  return Response.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
