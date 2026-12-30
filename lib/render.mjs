import os from 'node:os'; import path from 'node:path';
import { compose, ROOT } from './compose.mjs';
import { run } from './run.mjs';
export { run };
/* RENDER_WORKERS: how many browsers draw frames at once (each one needs memory). Empty picks a number that fits the machine: a server with 4 processors and 8 GB gets 2. RENDER_GPU=off for servers without a graphics card. */
const fit = Math.min(Math.floor(os.totalmem() / 3e9), Math.floor(os.cpus().length / 2), 6), n = Math.min(16, Math.max(1, Math.round(+process.env.RENDER_WORKERS || fit))), LIMITS = ['--workers', String(n), ...(n > 1 ? ['--no-low-memory-mode'] : []), ...(process.env.RENDER_GPU === 'off' ? ['--no-browser-gpu'] : [])];
export async function renderVideo(project, { work, out, thumb, onProgress = () => {} }) {
  const dur = await compose(project, work);
  await run(process.execPath, [path.join(ROOT, 'node_modules/hyperframes/bin/hyperframes.mjs'), 'render', work, '-o', out, '--fps', '30', '--quality', 'standard', ...LIMITS], (l) => { const m = /"pct":(\d+)/.exec(l); if (m) onProgress(+m[1]); }, project.dim === '3d' ? 45 * 6e4 : 6e5); /* 3D without a graphics card is slow, so it gets longer. */
  if (thumb) await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.min(dur * 0.35, 3)), '-i', out, '-frames:v', '1', '-vf', 'scale=540:-2', '-c:v', 'libwebp', '-quality', '82', thumb]);
  return dur;
}
