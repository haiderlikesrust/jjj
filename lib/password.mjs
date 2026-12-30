import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto'; import { promisify } from 'node:util'; const s = promisify(scrypt);
export async function hashPassword(p) { const salt = randomBytes(16); return `s1$${salt.toString('base64url')}$${(await s(p.normalize('NFKC'), salt, 32)).toString('base64url')}`; }
export async function checkPassword(p, stored) { const [v, a, b] = String(stored).split('$'); if (v !== 's1') return false; const h = Buffer.from(b, 'base64url'); return timingSafeEqual(await s(p.normalize('NFKC'), Buffer.from(a, 'base64url'), 32), h); }
