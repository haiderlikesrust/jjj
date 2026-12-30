import 'server-only'; import { cookies, headers } from 'next/headers'; import { redirect } from 'next/navigation'; import { createHash, randomBytes } from 'node:crypto'; import { cache } from 'react';
import { go, now, one, tx } from './db.mjs';
const NAME = 'jelly_session', DAYS = 30, hash = (t) => createHash('sha256').update(t).digest('hex');
export const getUser = cache(async () => {
  const t = (await cookies()).get(NAME)?.value; if (!t) return null;
  const u = one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?', hash(t), now()); if (!u || u.status === 'blocked') return null;
  if (one('SELECT 1 FROM whop_access WHERE user=? AND expires<=?', u.id, now())) {
    tx(() => {
      if (go('DELETE FROM whop_access WHERE user=? AND expires<=?', u.id, now()))
        go("UPDATE users SET plan='free' WHERE id=? AND plan IN ('starter','creator','pro')", u.id);
      u.plan = one('SELECT plan FROM users WHERE id=?', u.id).plan;
    });
  }
  if (now() - u.seen > 300000) go('UPDATE users SET seen=? WHERE id=?', now(), u.id); delete u.pass; return u;
});
export async function requireUser() { const u = await getUser(); if (!u) redirect('/login'); return u; }
export async function requireAdmin() { const u = await getUser(); if (!u) redirect('/login'); if (u.role !== 'admin') redirect('/app'); return u; }
export async function startSession(id) { const t = randomBytes(32).toString('base64url'); go('DELETE FROM sessions WHERE expires<?', now()); go('INSERT INTO sessions(token,user,expires,agent,created) VALUES(?,?,?,?,?)', hash(t), id, now() + DAYS * 864e5, String((await headers()).get('user-agent') || '').slice(0, 300), now()); (await cookies()).set(NAME, t, { httpOnly: true, sameSite: 'lax', secure: (process.env.SITE_URL || '').startsWith('https'), path: '/', maxAge: DAYS * 86400 }); }
export async function sessionKey() { const t = (await cookies()).get(NAME)?.value; return t ? hash(t) : ''; }
export async function endSession() { const c = await cookies(), t = c.get(NAME)?.value; if (t) go('DELETE FROM sessions WHERE token=?', hash(t)); c.delete(NAME); }
export function tooMany(key, max, minutes) { go('DELETE FROM tries WHERE at<?', now() - 864e5); const n = one('SELECT COUNT(*) n FROM tries WHERE key=? AND at>?', key, now() - minutes * 6e4).n; if (n >= max) return true; go('INSERT INTO tries(key,at) VALUES(?,?)', key, now()); return false; }
export async function ip() { return (await headers()).get('x-real-ip') || 'local'; }
/* For API routes: right person, and the request really came from our own pages. */
export function sameOrigin(req) { const o = req.headers.get('origin'); let h = ''; try { h = new URL(o).host; } catch {} if (!h || h !== req.headers.get('host')) throw new HttpError(403, 'Wrong origin'); }
export async function apiUser(req) { if (req.method !== 'GET') sameOrigin(req); const u = await getUser(); if (!u) throw new HttpError(401, 'Please log in again'); return u; }
export class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }
export const api = (fn) => async (req, ctx) => { try { return await fn(req, ctx?.params ? await ctx.params : {}); } catch (e) { if (!(e instanceof HttpError) && !e.message) console.error(e); return Response.json({ error: e.message || 'Something went wrong' }, { status: e.status || 400 }); } };
