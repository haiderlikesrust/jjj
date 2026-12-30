import { handleEvent, verifyEvent } from '@/lib/whop.mjs';

export async function POST(req) {
  if (!process.env.WHOP_WEBHOOK_SECRET || !process.env.WHOP_API_KEY) return new Response(null, { status: 503 });
  const limit = 1024 * 1024;
  if (Number(req.headers.get('content-length')) > limit) return new Response(null, { status: 413 });
  let event;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req.body) {
      size += chunk.length;
      if (size > limit) return new Response(null, { status: 413 });
      chunks.push(chunk);
    }
    event = verifyEvent(Buffer.concat(chunks), req.headers);
    if (!event?.type || !event.data) return new Response(null, { status: 400 });
  } catch { return new Response(null, { status: 401 }); }
  try { await handleEvent(event); }
  catch { return new Response(null, { status: 503 }); } // Retry on upstream and database failures.
  return new Response(null, { status: 204 });
}
