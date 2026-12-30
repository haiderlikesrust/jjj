import 'server-only';
/* Long jobs answer line by line, so people see what is happening. The last line is the result or the problem. */
export function progress(work) {
  const enc = new TextEncoder(); let open = true;
  return new Response(new ReadableStream({
    async start(c) { const send = (o) => { if (open) try { c.enqueue(enc.encode(JSON.stringify(o) + '\n')); } catch { open = false; } }, beat = setInterval(() => send({ step: 'wait' }), 10000); try { send({ done: await work(send) }); } catch (e) { if (!e.status) console.error(e); send({ error: e.message || 'Something went wrong' }); } clearInterval(beat); if (open) try { c.close(); } catch {} open = false; }, cancel() { open = false; }
  }), { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
