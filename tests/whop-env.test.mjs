import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publicEncrypt } from 'node:crypto';
import { loadWhopKey } from '../deploy/whop-env.mjs';

test('Whop runtime setting stays private and survives a new release using the same data volume', t => {
  const dir = mkdtempSync(join(tmpdir(), 'jellycut-whop-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const data = join(dir, 'data'), out = join(dir, 'public');
  mkdirSync(out);
  loadWhopKey({}, data, out);
  assert.deepEqual(readdirSync(out), ['whop-public.pem']);
  const publicFile = join(out, 'whop-public.pem');
  const key = readFileSync(publicFile, 'utf8');
  assert.match(key, /^-----BEGIN PUBLIC KEY-----/);
  const value = 'example-account-checkout-value';
  const sealed = publicEncrypt({ key, oaepHash: 'sha256' }, Buffer.from(value)).toString('base64url');
  const env = { WHOP_API_KEY_SEALED: sealed };
  loadWhopKey(env, data, out);
  assert.deepEqual(env, { WHOP_API_KEY: value });
  assert.equal(readFileSync(publicFile, 'utf8'), key);
  assert.throws(() => loadWhopKey({ WHOP_API_KEY_SEALED: sealed }, join(dir, 'empty'), out), /Missing Whop/);
  assert.throws(() => loadWhopKey({ WHOP_API_KEY_SEALED: 'bad' }, data, out));
  loadWhopKey({ WHOP_API_KEY: value }, join(dir, 'empty'), out);
});
