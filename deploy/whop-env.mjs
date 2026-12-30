import { createPublicKey, generateKeyPairSync, privateDecrypt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The private key stays on the data volume. Only the public half is served.
// A plain runtime secret supplied by a secret manager takes precedence.
export function loadWhopKey(env, dataDir, publicDir) {
  if (env.WHOP_API_KEY?.trim()) return;
  const sealed = env.WHOP_API_KEY_SEALED?.trim();
  const dir = join(dataDir, '.secrets');
  const file = join(dir, 'whop-private.pem');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!existsSync(file)) {
    if (sealed) throw new Error('Missing Whop private key. Check the data volume before redeploying.');
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 });
    writeFileSync(file, privateKey.export({ format: 'pem', type: 'pkcs8' }), { flag: 'wx', mode: 0o600 });
  }
  const key = readFileSync(file);
  const publicKey = createPublicKey(key).export({ format: 'pem', type: 'spki' });
  writeFileSync(join(publicDir, 'whop-public.pem'), publicKey);
  if (!sealed) return;
  const value = privateDecrypt({ key, oaepHash: 'sha256' }, Buffer.from(sealed, 'base64url')).toString();
  if (!/^[a-zA-Z0-9_.+/:=-]{20,318}$/.test(value)) throw new Error('Invalid Whop key format');
  env.WHOP_API_KEY = value;
  delete env.WHOP_API_KEY_SEALED;
}
