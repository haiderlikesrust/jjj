// First run: makes an admin and a test customer. Logins are written to seed.config.json (kept out of git).
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'; import { randomBytes } from 'node:crypto';
import { go, moveCredits, newId, now, one, tx } from '../lib/db.mjs'; import { hashPassword } from '../lib/password.mjs'; import { EXAMPLES } from '../lib/examples.mjs'; import { cleanProject } from '../lib/project.mjs';
const F = 'seed.config.json', pw = () => randomBytes(9).toString('base64url');
if (!existsSync(F)) writeFileSync(F, JSON.stringify({ admin: { email: 'admin@jellycut.test', name: 'Admin', password: pw() }, customer: { email: 'customer@jellycut.test', name: 'Test customer', password: pw() } }, null, 2));
const c = JSON.parse(readFileSync(F, 'utf8'));
for (const [k, x] of Object.entries(c)) {
  if (one('SELECT 1 y FROM users WHERE email=?', x.email)) { console.log('already there:', x.email); continue; }
  const id = newId(), h = await hashPassword(x.password); tx(() => { go('INSERT INTO users(id,email,name,pass,role,plan,created,seen) VALUES(?,?,?,?,?,?,?,?)', id, x.email, x.name, h, k === 'admin' ? 'admin' : 'user', k === 'admin' ? 'pro' : 'starter', now(), now()); moveCredits(id, k === 'admin' ? 500 : 90, 'Test credits'); });
  if (k !== 'admin') for (const slug of ['cat-monday', 'one-umbrella', 'the-bell']) { const e = EXAMPLES.find((y) => y.slug === slug), v = newId(), made = existsSync(`data/examples/${slug}.mp4`), p = cleanProject({ ...e.project, style: e.style, character: e.character && { base: e.character, id: `lib:${e.character}` } }, { user: id });
    if (made) { mkdirSync('data/videos', { recursive: true }); copyFileSync(`data/examples/${slug}.mp4`, `data/videos/${v}.mp4`); copyFileSync(`public/examples/${slug}.webp`, `data/videos/${v}.webp`); }
    go('INSERT INTO videos(id,user,title,style,project,seconds,status,exports,exported,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?)', v, id, e.name, e.style, JSON.stringify(p), p.scenes.reduce((a, s) => a + s.seconds, 0), made ? 'ready' : 'draft', made ? 1 : 0, made ? now() : null, now(), now()); }
  console.log('made', x.email);
}
console.log('Logins are in seed.config.json');
