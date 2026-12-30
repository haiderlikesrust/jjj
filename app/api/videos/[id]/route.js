import { saveProject } from '@/lib/versions.mjs';
import { duration } from '@/lib/timing.mjs';
import { rm } from 'node:fs/promises'; import path from 'node:path'; import { go, createVideo, now, one, planOf, queueJob, refundJob, setPinned, settings } from '@/lib/db.mjs'; import { api, apiUser, HttpError } from '@/lib/auth'; import { cleanProject } from '@/lib/project.mjs'; import { resolveCharacter } from '@/lib/people';
const mine = (u, id) => { const v = one('SELECT * FROM videos WHERE id=? AND user=?', id, u.id); if (!v) throw new HttpError(404, 'Video not found'); return v; };
const job = (id) => one('SELECT status,progress,error,created FROM jobs WHERE video=? ORDER BY created DESC LIMIT 1', id);
const view = (v) => ({ id: v.id, revision: v.revision, title: v.title, status: v.status, exports: v.exports, exported: v.exported, updated: v.updated, seconds: v.seconds, job: (({ error, ...j } = {}) => j)(job(v.id)) });
export const GET = api(async (req, { id }) => { const u = await apiUser(req), v = mine(u, id); return Response.json(new URL(req.url).searchParams.has('project') ? { project: JSON.parse(v.project) } : { ...view(v), credits: u.credits }); });
export const PATCH = api(async (req, { id }) => {
  const u = await apiUser(req), b = await req.json(), v = mine(u, id); let project = v.project, seconds = v.seconds;
  if (b.project) { const c = b.project.character; const p = cleanProject({ ...b.project, character: c ? resolveCharacter(u.id, String(c.id || '')) || (c.base ? { base: c.base, id: `lib:${c.base}`, hue: c.hue } : null) : null }, { user: u.id, maxSeconds: settings().maxSeconds }); project = JSON.stringify(p); seconds = duration(p.scenes); }
  const title = String(b.title ?? v.title).trim().slice(0,80) || 'Untitled video';
  return Response.json(view(saveProject(u.id,id,b.revision ?? v.revision,{ title,project,seconds })));
});
export const POST = api(async (req, { id }) => {
  const u = await apiUser(req), { action, pinned } = await req.json();
  if (action === 'pin') {
    if (typeof pinned !== 'boolean') throw new HttpError(400, 'Choose whether to pin the video');
    if (!setPinned(u.id, id, pinned)) throw new HttpError(404, 'Video not found');
    return Response.json({ pinned });
  }
  const v = mine(u, id), s = settings();
  if (action === 'export') { if (!s.making && u.role !== 'admin') throw new HttpError(503, 'Exports are paused for a moment. Your work is saved.'); const p = JSON.parse(v.project); if (u.role !== 'admin' && planOf(s, u.plan).watermark) p.watermark = s.watermark; const r = queueJob(v, p, s); return Response.json({ ...view(mine(u, id)), cost: r.cost, credits: one('SELECT credits FROM users WHERE id=?', u.id).credits }); }
  if (action === 'cancel') { const j = one("SELECT id FROM jobs WHERE video=? AND status='queued'", id); if (!j || !go("UPDATE jobs SET status='cancelled',finished=? WHERE id=? AND status='queued'", now(), j.id)) throw new HttpError(409, 'It has already started, so it can not be stopped now'); refundJob(j.id, 'Refund: export cancelled'); go('UPDATE videos SET status=? WHERE id=?', v.exported ? 'ready' : 'draft', id); return Response.json({ ...view(mine(u, id)), credits: one('SELECT credits FROM users WHERE id=?', u.id).credits }); }
  if (action === 'copy') return Response.json({ id: createVideo(u.id, `${v.title.slice(0, 73)} (copy)`, v.style, v.project, v.seconds) });
  throw new HttpError(400, 'Unknown action');
});
export const DELETE = api(async (req, { id }) => { const u = await apiUser(req); mine(u, id); if (one("SELECT 1 x FROM jobs WHERE video=? AND status IN('queued','rendering')", id)) throw new HttpError(409, 'Wait for the export to finish first'); go('DELETE FROM videos WHERE id=?', id); for (const e of ['mp4', 'webp']) await rm(path.join(process.cwd(), 'data/videos', `${id}.${e}`), { force: true }); return Response.json({ ok: 1 }); });
