import { api, apiUser, HttpError, tooMany } from '@/lib/auth'; import { mineFor, words } from '@/lib/people'; import { hasWriter, improve } from '@/lib/writer.mjs';
export const POST = api(async (req) => {
  const u = await apiUser(req), b = await req.json(), idea = String(b.idea || '').trim().slice(0, 6000); if (!hasWriter()) throw new HttpError(503, 'Improve is not switched on yet'); if (idea.length < 3) throw new HttpError(400, 'Write a few words first');
  if (u.role !== 'admin' && tooMany(`improve:${u.id}`, 40, 1440)) throw new HttpError(429, 'You have used Improve a lot today. Try again tomorrow.');
  const names = (Array.isArray(b.names) ? b.names : []).slice(0, 5).map((n) => words(n, 40)).filter(Boolean), mine = mineFor(u.id).map((m) => m.name); return Response.json({ idea: (await improve(idea, { names: [...names, ...mine.filter((n) => idea.toLowerCase().includes(n.toLowerCase()))], user: u.id })).slice(0, 6000) });
});
