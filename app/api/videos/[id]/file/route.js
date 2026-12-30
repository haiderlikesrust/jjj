import { createReadStream } from 'node:fs'; import { stat } from 'node:fs/promises'; import path from 'node:path'; import { Readable } from 'node:stream'; import { one } from '@/lib/db.mjs'; import { api, apiUser, HttpError } from '@/lib/auth';
// Sends a finished video (or its thumbnail) to its owner or an admin, in pieces so seeking works.
export const GET = api(async (req, { id }) => {
  const u = await apiUser(req), v = one('SELECT id,user,title FROM videos WHERE id=?', id); if (!v || (v.user !== u.id && u.role !== 'admin')) throw new HttpError(404, 'Video not found');
  const q = new URL(req.url).searchParams, thumb = q.has('thumb'), f = path.join(process.cwd(), 'data/videos', `${v.id}.${thumb ? 'webp' : 'mp4'}`), st = await stat(f).catch(() => null); if (!st) throw new HttpError(404, 'Not made yet');
  const h = { 'Content-Type': thumb ? 'image/webp' : 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=3600' }; if (q.has('download')) h['Content-Disposition'] = `attachment; filename="${v.title.replace(/[^\w -]+/g, '').trim() || 'jellycut'}.mp4"`;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''); let a = 0, z = st.size - 1, code = 200;
  if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) z = Math.min(z, +m[2]); } else a = Math.max(0, st.size - +m[2]); if (a > z) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${st.size}` } }); code = 206; h['Content-Range'] = `bytes ${a}-${z}/${st.size}`; }
  h['Content-Length'] = String(z - a + 1); return new Response(Readable.toWeb(createReadStream(f, { start: a, end: z })), { status: code, headers: h });
});
