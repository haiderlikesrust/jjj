// Run locally. Only the encrypted setting is printed. HTTPS authenticates the recipient.
import { createPublicKey, publicEncrypt } from 'node:crypto';
import { get } from 'node:https';
import { isIPv4 } from 'node:net';

const value = process.env.WHOP_API_KEY?.trim();
if (!value || !/^[a-zA-Z0-9_.+/:=-]{20,318}$/.test(value)) throw new Error('Missing or invalid local Whop key');
const host = 'jellycut.pro';
const address = process.argv[2] || host;
if (address !== host && !isIPv4(address)) throw new Error('Expected the server IPv4 address or no argument');
const pem = await new Promise((resolve, reject) => {
  const req = get({ hostname: address, servername: host, headers: { Host: host },
    path: '/deploy/whop-public.pem', timeout: 12_000 }, res => {
    if (res.statusCode !== 200) {
      res.resume();
      reject(new Error('Cannot read Jellycut deployment public key'));
      return;
    }
    let data = '';
    res.setEncoding('utf8');
    res.on('data', chunk => {
      data += chunk;
      if (data.length > 4096) res.destroy(new Error('Unexpected deployment key size'));
    });
    res.on('error', reject);
    res.on('end', () => resolve(data));
  });
  req.on('error', reject);
  req.on('timeout', () => req.destroy(new Error('Connection timed out')));
});
const key = createPublicKey(pem);
if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength !== 3072) throw new Error('Unexpected deployment key');
const sealed = publicEncrypt({ key, oaepHash: 'sha256' }, Buffer.from(value)).toString('base64url');
console.log('WHOP_API_KEY_SEALED=' + sealed);
