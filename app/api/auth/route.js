import { go, moveCredits, newId, now, one, settings, tx } from '@/lib/db.mjs'; import { checkPassword, hashPassword } from '@/lib/password.mjs'; import { api, endSession, HttpError, ip, sameOrigin, startSession, tooMany } from '@/lib/auth';
const DUMMY = await hashPassword('not-a-real-password');
export const POST = api(async (req) => {
  sameOrigin(req); const b = await req.json(), email = String(b.email || '').trim().toLowerCase(), pass = String(b.password || '');
  if (b.action === 'logout') { await endSession(); return Response.json({ ok: 1 }); }
  if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) throw new HttpError(400, 'Check the email address'); if (pass.length > 200) throw new HttpError(400, 'That password is too long');
  const from = await ip();
  if (b.action === 'signup') {
    const s = settings(); if (!s.signups) throw new HttpError(403, 'New accounts are closed right now'); if (pass.length < 8) throw new HttpError(400, 'Use at least 8 characters for the password');
    if (tooMany(`signup:${from}`, 10, 1440)) throw new HttpError(429, 'Too many new accounts from here today');
    if (one('SELECT 1 x FROM users WHERE email=?', email)) throw new HttpError(409, 'There is already an account with this email');
    const id = newId(), hash = await hashPassword(pass);
    tx(() => { go('INSERT INTO users(id,email,name,pass,created,seen) VALUES(?,?,?,?,?,?)', id, email, String(b.name || email.split('@')[0]).trim().slice(0, 40), hash, now(), now()); if (s.signupCredits > 0) moveCredits(id, s.signupCredits, 'Welcome credits'); });
    await startSession(id); return Response.json({ ok: 1 });
  }
  if (tooMany(`login:${from}`, 40, 15) || tooMany(`login:${email}`, 8, 15)) throw new HttpError(429, 'Too many tries. Wait 15 minutes and try again.');
  const u = one('SELECT * FROM users WHERE email=?', email), ok = await checkPassword(pass, u?.pass || DUMMY); if (!u || !ok) throw new HttpError(401, 'Email or password is not right'); if (u.status === 'blocked') throw new HttpError(403, 'This account is paused. Contact support.');
  go('DELETE FROM tries WHERE key=?', `login:${email}`); await startSession(u.id); return Response.json({ ok: 1, admin: u.role === 'admin' });
});
