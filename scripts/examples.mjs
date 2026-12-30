// Renders the example videos for the landing page: node scripts/examples.mjs [slug ...]
import { mkdir } from 'node:fs/promises'; import path from 'node:path';
import { EXAMPLES } from '../lib/examples.mjs'; import { ROOT } from '../lib/compose.mjs'; import { renderVideo, run } from '../lib/render.mjs';
// A tiny silent copy for moving strips, so pages stay light.
const small = async (slug) => { await mkdir(path.join(dir, 's'), { recursive: true }); await run('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, slug + '.mp4'), '-an', '-vf', 'scale=360:-2', '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(dir, 's', slug + '.mp4')]); };
const only = process.argv.slice(2), dir = path.join(ROOT, 'public/examples'); await mkdir(dir, { recursive: true });
for (const e of EXAMPLES.filter((x) => !only.length || only.includes(x.slug))) {
  const t = Date.now(), full = path.join(ROOT, 'data/examples', e.slug + '.mp4'); await mkdir(path.dirname(full), { recursive: true });
  try { const d = await renderVideo({ ...e.project, character: e.character ? { base: e.character, hue: 0 } : null }, { work: path.join(ROOT, 'data/work', e.slug), out: full, thumb: path.join(dir, e.slug + '.webp') });
    await run('ffmpeg', ['-v', 'error', '-y', '-i', full, '-vf', 'scale=720:-2', '-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '112k', path.join(dir, e.slug + '.mp4')]); await small(e.slug);
    console.log('ok', e.slug, d.toFixed(1) + 's video', ((Date.now() - t) / 1000).toFixed(1) + 's to make'); } catch (x) { console.log('FAILED', e.slug, x.message); process.exitCode = 1; }
}
