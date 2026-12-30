import { api, apiUser, tooMany } from '@/lib/auth'; import { hasWriter, mark } from '@/lib/writer.mjs';
/* Finds who, where, what happens and so on in a prompt while somebody types. Costs next to nothing. */
export const POST = api(async (req) => { const u = await apiUser(req), idea = String((await req.json()).idea || '').slice(0, 3000); if (!hasWriter() || idea.trim().length < 12 || (u.role !== 'admin' && tooMany(`mark:${u.id}`, 400, 1440))) return Response.json({}); return Response.json(await mark(idea, u.id).catch(() => ({}))); });
