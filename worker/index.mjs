// Turns queued jobs into MP4s, one at a time. Run it beside the website: npm run worker
import { mkdir, rm, rename } from 'node:fs/promises'; import path from 'node:path';
import { all, one, go, now, refundJob, settings, tx } from '../lib/db.mjs'; import { renderVideo } from '../lib/render.mjs'; import { ROOT } from '../lib/compose.mjs';
const out = path.join(ROOT, 'data/videos'), work = path.join(ROOT, 'data/work'); await mkdir(out, { recursive: true }); await mkdir(work, { recursive: true });
const beat = () => go("INSERT INTO settings(key,value) VALUES('_worker',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", JSON.stringify(now())); setInterval(beat, 5000); beat();
// A job left half-done by a crash or restart goes back in the queue.
const rescue = () => { for (const j of all("SELECT id FROM jobs WHERE status='rendering' AND beat<?", now() - 90000)) go("UPDATE jobs SET status='queued',progress=0 WHERE id=?", j.id); };
const next = () => tx(() => { const j = one("SELECT * FROM jobs WHERE status='queued' ORDER BY priority DESC, created LIMIT 1"); if (j) { go("UPDATE jobs SET status='rendering',started=?,beat=?,tries=tries+1,progress=1 WHERE id=?", now(), now(), j.id); go("UPDATE videos SET status='rendering' WHERE id=?", j.video); } return j; });
async function make(j) {
  const t = now(), tmp = path.join(out, `${j.id}.part.mp4`), dir = path.join(work, j.id), b = setInterval(() => go('UPDATE jobs SET beat=? WHERE id=?', now(), j.id), 10000);
  try {
    await renderVideo(JSON.parse(j.project), { work: dir, out: tmp, thumb: path.join(out, `${j.video}.webp`), onProgress: (p) => go('UPDATE jobs SET progress=? WHERE id=?', Math.min(99, p), j.id) });
    await rename(tmp, path.join(out, `${j.video}.mp4`));
    tx(() => { go("UPDATE jobs SET status='done',progress=100,finished=?,took=?,error=NULL WHERE id=?", now(), (now() - t) / 1000, j.id); go("UPDATE videos SET status='ready',exports=exports+1,exported=? WHERE id=?", now(), j.video); });
    console.log('made', j.id, ((now() - t) / 1000).toFixed(1) + 's');
  } catch (e) {
    console.error('failed', j.id, e.message);
    if (j.tries < 1) go("UPDATE jobs SET status='queued',progress=0,error=? WHERE id=?", e.message.slice(0, 900), j.id);
    else { go("UPDATE jobs SET status='failed',finished=?,error=? WHERE id=?", now(), e.message.slice(0, 900), j.id); go("UPDATE videos SET status='failed' WHERE id=?", j.video); refundJob(j.id, 'Refund: video failed'); }
  } finally { clearInterval(b); await rm(dir, { recursive: true, force: true }); await rm(tmp, { force: true }); }
}
console.log('Render worker is waiting for videos'); let stop = false; for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stop = true; });
while (!stop) { rescue(); const j = settings().making ? next() : null; if (j) await make(j); else await new Promise((r) => setTimeout(r, 1200)); }
process.exit(0);
