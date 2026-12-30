import { one, settings } from '@/lib/db.mjs'; import { api, apiUser, HttpError, tooMany } from '@/lib/auth'; import { resolveCharacter } from '@/lib/people'; import { cleanProject } from '@/lib/project.mjs'; import { hasWriter } from '@/lib/writer.mjs'; import { addVoices } from '@/lib/speech.mjs'; import { toRecord } from '@/lib/voices.mjs'; import { progress } from '@/lib/progress';
export const maxDuration = 300;
/* Records every line that has no voice yet, or whose words or voice changed. */
export const POST = api(async (req, { id }) => {
  const u = await apiUser(req), b = await req.json(), s = settings(), v = one('SELECT project FROM videos WHERE id=? AND user=?', id, u.id); if (!v) throw new HttpError(404, 'Video not found'); if (!hasWriter()) throw new HttpError(503, 'Voices are not switched on yet');
  const c = b.project?.character, project = cleanProject(b.project ? { ...b.project, character: c ? resolveCharacter(u.id, String(c.id || '')) || (c.base ? { base: c.base, id: `lib:${c.base}`, hue: c.hue } : null) : null } : JSON.parse(v.project), { user: u.id, maxSeconds: 600 });
  if (toRecord(project).length && u.role !== 'admin' && tooMany(`voice:${u.id}`, u.plan === 'free' ? s.voicesFree : s.voicesPaid, 1440)) throw new HttpError(429, 'You have used all your voice recordings for today. Everything already recorded still plays.');
  return progress(async (tell) => { const r = await addVoices(project, { user: u.id, tell, maxSeconds: s.maxSeconds }); return { ...r, project: cleanProject(r.project, { user: u.id, maxSeconds: 600 }) }; });
});
