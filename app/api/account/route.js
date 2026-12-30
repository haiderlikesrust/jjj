import { rm } from 'node:fs/promises'; import path from 'node:path'; import { all, go, one } from '@/lib/db.mjs'; import { api, apiUser, HttpError, sessionKey, startSession, tooMany } from '@/lib/auth'; import { checkPassword, hashPassword } from '@/lib/password.mjs'; import { myCharacters, prefsOf, resolveCharacter, TONES, words } from '@/lib/people'; import { MUSIC, STYLES } from '@/lib/catalog.mjs';
import { hasSubscription } from '@/lib/whop.mjs';
const right = async (u, pass) => { if (tooMany(`pw:${u.id}`, 8, 15)) throw new HttpError(429, 'Too many tries. Wait 15 minutes.'); if (!(await checkPassword(String(pass || ''), one('SELECT pass FROM users WHERE id=?', u.id).pass))) throw new HttpError(400, 'That password is not right'); };
export const PATCH = api(async (req) => {
  const u = await apiUser(req), b = await req.json(); if (b.name !== undefined) { const n = words(b.name, 40); if (!n) throw new HttpError(400, 'Your name can not be empty'); go('UPDATE users SET name=? WHERE id=?', n, u.id); }
  if (b.next !== undefined) { if (String(b.next).length < 8 || String(b.next).length > 200) throw new HttpError(400, 'Use at least 8 characters'); await right(u, b.current); go('UPDATE users SET pass=? WHERE id=?', await hashPassword(String(b.next)), u.id); go('DELETE FROM sessions WHERE user=?', u.id); await startSession(u.id); }
  if (b.prefs) { const x = b.prefs, has = (v, l) => (l.includes(v) ? v : ''), p = { ...prefsOf(u), style: has(x.style, STYLES.map((s) => s.id)), character: x.character === 'none' || resolveCharacter(u.id, String(x.character || '')) ? x.character : '', captions: has(x.captions, ['pop', 'clean', 'one', 'soft']), music: has(x.music, [...MUSIC.map((m) => m.id), 'none']), tone: has(x.tone, TONES) || 'friendly', seconds: Math.max(10, Math.min(300, Math.round(+x.seconds) || 25)), volume: Math.max(0, Math.min(1, Number.isFinite(+x.volume) ? +x.volume : 0.5)) }; go('UPDATE users SET prefs=? WHERE id=?', JSON.stringify(p), u.id); }
  return Response.json({ ok: 1 });
});
export const POST = api(async (req) => {
  const u = await apiUser(req), b = await req.json(), key = await sessionKey();
  if (b.action === 'signout') { if (b.device) go('DELETE FROM sessions WHERE user=? AND rowid=? AND token<>?', u.id, +b.device || 0, key); else go('DELETE FROM sessions WHERE user=? AND token<>?', u.id, key); return Response.json({ ok: 1 }); }
  if (b.action === 'delete') {
    if (hasSubscription(u.id)) throw new HttpError(409, 'Manage your Whop subscription under Credits and wait for it to end before deleting this account.');
    await right(u, b.password); if (u.role === 'admin' && one("SELECT COUNT(*) n FROM users WHERE role='admin'").n < 2) throw new HttpError(400, 'You are the only admin. Give someone else the admin role first.'); if (one("SELECT 1 x FROM jobs WHERE user=? AND status='rendering'", u.id)) throw new HttpError(409, 'A video is being made right now. Try again in a minute.');
    const vids = all('SELECT id FROM videos WHERE user=?', u.id), root = path.join(process.cwd(), 'data'); go('DELETE FROM users WHERE id=?', u.id); for (const v of vids) for (const e of ['mp4', 'webp']) await rm(path.join(root, 'videos', `${v.id}.${e}`), { force: true }); if (/^[a-f0-9]{20}$/.test(u.id)) await rm(path.join(root, 'uploads', u.id), { recursive: true, force: true }); return Response.json({ ok: 1 });
  }
  throw new HttpError(400, 'Unknown action');
});
/* Everything we hold about this person, as one file. */
export const GET = api(async (req) => {
  const u = await apiUser(req), { note, ...you } = u, data = { you: { ...you, prefs: prefsOf(u) }, videos: all('SELECT id,title,style,seconds,status,created,updated,project FROM videos WHERE user=?', u.id).map((v) => ({ ...v, project: JSON.parse(v.project) })), characters: myCharacters(u.id), credits: all('SELECT delta,reason,created FROM ledger WHERE user=? ORDER BY id', u.id), orders: all('SELECT kind,item,amount,credits,status,created FROM orders WHERE user=?', u.id) };
  return new Response(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="jellycut-my-data.json"', 'Cache-Control': 'no-store' } });
});
