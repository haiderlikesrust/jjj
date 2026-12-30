// Optional one-shot local onboarding. No credentials in command-line arguments, shell history or logs.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const env = fileURLToPath(new URL('../.env.local', import.meta.url));
const present = () => existsSync(env) && /^\s*(?:export\s+)?WHOP_API_KEY\s*=\s*[^\s#]+/m.test(readFileSync(env, 'utf8'));
if (present()) throw new Error('WHOP_API_KEY already exists. No changes made.');
const route = '/' + randomUUID();
let origin, saved = false;
const server = createServer(async (req, res) => {
  res.setHeader('Content-Security-Policy', "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const fail = (reason = 'request') => { res.statusCode = 400; res.end('No changes made. Check ' + reason + '.'); };
  if (saved || 'http://' + req.headers.host !== origin || req.url !== route) return fail();
  if (req.method === 'GET') return res.end(`<!doctype html><title>Jellycut local setup</title>
    <h1>Connect Whop to Jellycut</h1><p>This form saves the restricted key only to this project's .env.local.</p>
    <form method="post" autocomplete="off"><label>Whop API key <input autofocus autocomplete="off" name="key" type="password" required minlength="20" maxlength="512" size="50"></label>
    <button>Save locally</button></form>`);
  if (req.method !== 'POST' || req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/x-www-form-urlencoded' || !(+req.headers['content-length'] <= 2048)) return fail();
  try {
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > 2048) return fail(); }
    const key = new URLSearchParams(body).get('key')?.trim();
    if (saved || present()) return fail('existing configuration');
    if (!key || !/^[a-zA-Z0-9_.+/:=-]{20,512}$/.test(key)) return fail('key format');
    appendFileSync(env, '\nWHOP_API_KEY=' + key + '\n', { mode: 0o600 });
    saved = true;
    res.end('<title>Jellycut setup saved</title><h1>Whop key saved locally.</h1><p>You can close this tab.</p>');
    server.close();
  } catch { fail('local file access'); }
});
server.listen(0, '127.0.0.1', () => {
  origin = 'http://127.0.0.1:' + server.address().port;
  console.log('Open the local setup form at ' + origin + route);
});
setTimeout(() => server.close(), 15 * 60_000).unref();
