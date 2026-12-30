// Initialize the schema once before the site and the render worker open the same SQLite file.
import { spawn } from 'node:child_process';
import { db } from '../lib/db.mjs';
import { loadWhopKey } from './whop-env.mjs';
db().close();
if (process.env.JELLYCUT_SEALED_WHOP === '1') {
  loadWhopKey(process.env, 'data', 'public/deploy');
}
const services = new Set();
let stopping = false;
function stop(status) {
  if (stopping) return;
  stopping = true;
  process.exitCode = status;
  for (const child of services) child.kill('SIGTERM');
  setTimeout(() => {
    for (const child of services) child.kill('SIGKILL');
  }, 25_000).unref();
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(0));

function run(name, args, env) {
  const child = spawn(process.execPath, args, { stdio: 'inherit', env });
  services.add(child);
  child.on('error', err => {
    console.error(name, err.message);
    stop(1);
  });
  child.on('close', (code, signal) => {
    services.delete(child);
    if (!stopping) {
      console.error(name, 'stopped unexpectedly', signal || code);
      stop(1);
    }
  });
}

// The renderer only needs access to the queue and local rendering tools.
const workerKeys = ['PATH', 'HOME', 'TMPDIR', 'TEMP', 'TMP', 'SystemRoot', 'USERPROFILE',
  'NODE_ENV', 'JELLY_DB', 'RENDER_WORKERS', 'RENDER_GPU', 'HYPERFRAMES_BROWSER_PATH'];
run('worker', ['worker/index.mjs'], Object.fromEntries(workerKeys.filter(k => process.env[k]).map(k => [k, process.env[k]])));
run('web', ['node_modules/next/dist/bin/next', 'start', '-H', process.env.BIND_ADDRESS || '0.0.0.0', '-p', process.env.PORT || '4310'], process.env);

// Read-only readiness check, outside the request path. Never log provider responses.
if (process.env.WHOP_API_KEY) {
  const { checkVariant, catalog } = await import('../lib/whop.mjs');
  const results = await Promise.allSettled(catalog.map(item => checkVariant(item)));
  const count = results.filter(r => r.status === 'fulfilled').length;
  console.log(`Whop: verified ${count}/${catalog.length} configured offers`);
}
