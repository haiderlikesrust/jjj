// Run once from a private container console. This never elevates an existing account.
import { randomBytes } from 'node:crypto';
import { go, newId, now, one, tx } from '../lib/db.mjs';
import { hashPassword } from '../lib/password.mjs';

const email = (process.argv[2] || '').trim().toLowerCase();
if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) {
  throw new Error('Pass an unused email as the only argument.');
}
const password = randomBytes(24).toString('base64url');
const hash = await hashPassword(password);
tx(() => {
  if (one("SELECT id FROM users WHERE role='admin' OR email=? LIMIT 1", email)) {
    throw new Error('An admin already exists or that email is in use. No account was changed.');
  }
  go("INSERT INTO users(id,email,name,pass,role,plan,created,seen) VALUES(?,?,'Admin',?,'admin','pro',?,?)",
    newId(), email, hash, now(), now());
});
console.log('Save this login in your password manager. It will only be printed once.');
console.log(email, password);
