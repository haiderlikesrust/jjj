import { readFile } from 'node:fs/promises'; import path from 'node:path'; import { api, apiUser, HttpError } from '@/lib/auth';
export const GET = api(async (req, { user, file }) => {
  const u = await apiUser(req); if ((user !== u.id && u.role !== 'admin') || !/^[a-f0-9]{20}$/.test(user) || !/^[a-f0-9]{20}\.(webp|mp3)$/.test(file)) throw new HttpError(404, 'Not found');
  const b = await readFile(path.join(process.cwd(), 'data/uploads', user, file)).catch(() => null); if (!b) throw new HttpError(404, 'Not found');
  const headers = { 'Content-Type': file.endsWith('mp3') ? 'audio/mpeg' : 'image/webp', 'Cache-Control': 'private, max-age=86400', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff' }, m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (m && +m[1] < b.length) { const a = +m[1], z = Math.min(b.length - 1, m[2] ? +m[2] : b.length - 1); if (z >= a) return new Response(b.subarray(a, z + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${a}-${z}/${b.length}` } }); }
  return new Response(b, { headers });
});
