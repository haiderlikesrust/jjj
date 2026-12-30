export async function call(url, method = 'GET', body, { keepalive = false } = {}) {
  const f = body instanceof FormData; let r; try { r = await fetch(url, { method, keepalive, headers: body && !f ? { 'Content-Type': 'application/json' } : undefined, body: f ? body : body && JSON.stringify(body) }); } catch { throw new Error('No connection. Check your internet and try again.'); }
  const j = await r.json().catch(() => ({})); if (r.status === 401 && !url.includes('/auth')) location.href = '/login'; if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.'); return j;
}
/* For jobs that report while they work. tell gets every step. */
export async function work(url, body, tell = () => {}) {
  let r; try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('No connection. Check your internet and try again.'); } if (r.status === 401) location.href = '/login';
  if (!(r.headers.get('content-type') || '').includes('ndjson')) { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.'); return j; }
  const read = r.body.getReader(), dec = new TextDecoder(); let rest = '', out; const line = (l) => { if (!l.trim()) return; const o = JSON.parse(l); if (o.error) throw new Error(o.error); if (o.done) out = o.done; else tell(o); };
  for (;;) { let q; try { q = await read.read(); } catch { throw new Error('The connection dropped. Check your videos in a minute, it may have finished.'); } if (q.done) break; rest += dec.decode(q.value, { stream: true }); const L = rest.split('\n'); rest = L.pop(); L.forEach(line); } line(rest); if (!out) throw new Error('Something went wrong. Try again.'); return out;
}
export const start = { set: (o) => sessionStorage.setItem('jelly-start', JSON.stringify(o)), take() { const s = sessionStorage.getItem('jelly-start'); sessionStorage.removeItem('jelly-start'); try { return JSON.parse(s); } catch { return null; } } };
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
