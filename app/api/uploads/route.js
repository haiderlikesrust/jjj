import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'; import path from 'node:path'; import sharp from 'sharp'; import { newId } from '@/lib/db.mjs'; import { api, apiUser, HttpError, tooMany } from '@/lib/auth'; import { run } from '@/lib/run.mjs'; import { cutOne } from '@/lib/cutout.mjs'; import { PART } from '@/lib/rigcheck.mjs';
/* Pieces of a character's skin are not pictures anybody wants to pick. */
const home = (id) => path.join(process.cwd(), 'data/uploads', id);
/* The person's own pictures and sounds, newest first, for the editor's library. */
export const GET = api(async (req) => {
  const u = await apiUser(req), dir = home(u.id), names = (await readdir(dir).catch(() => [])).filter((f) => /^[a-f0-9]{20}\.(webp|mp3)$/.test(f) && !f.startsWith(PART)), files = await Promise.all(names.map(async (f) => ({ src: `/uploads/${u.id}/${f}`, at: (await stat(path.join(dir, f))).mtimeMs })));
  files.sort((a, b) => b.at - a.at); return Response.json({ pictures: files.filter((f) => f.src.endsWith('webp')).slice(0, 120).map((f) => f.src) });
});
export const POST = api(async (req) => {
  const u = await apiUser(req), size = +req.headers.get('content-length'); if (size > 22e6) throw new HttpError(413, 'That file is too big. Pictures can be 8 MB, sounds 20 MB.'); if (tooMany(`up:${u.id}`, 100, 1440)) throw new HttpError(429, 'Too many uploads today');
  const form = await req.formData(), f = form.get('file'); if (!f?.arrayBuffer || !f.size) throw new HttpError(400, 'Choose a file'); const dir = home(u.id), n = newId(); await mkdir(dir, { recursive: true }); const buf = Buffer.from(await f.arrayBuffer());
  if (String(f.type).startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(f.name || '')) {
    if (f.size > 20.5e6) throw new HttpError(400, 'Sounds can be up to 20 MB'); const raw = path.join(dir, `${n}.in`), out = path.join(dir, `${n}.mp3`); await writeFile(raw, buf);
    // Re-making the sound removes hidden data. Playlists and web links inside a file are refused.
    try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file,pipe', '-format_whitelist', 'mp3,wav,ogg,mov,aac,flac,matroska', '-i', raw, '-vn', '-map_metadata', '-1', '-t', '300', '-ac', '2', '-ar', '44100', '-b:a', '128k', out], undefined, 60000); const d = parseFloat(await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], undefined, 20000)); if (!(d > 0.05)) throw new Error(); return Response.json({ src: `/uploads/${u.id}/${n}.mp3`, dur: Math.round(d * 100) / 100 }); } catch { await rm(out, { force: true }); throw new HttpError(400, 'We could not read that sound. Try an MP3 or WAV.'); } finally { await rm(raw, { force: true }); }
  }
  if (f.size > 8.4e6) throw new HttpError(400, 'Choose a picture under 8 MB'); let out, hints;
  // Re-drawing the picture removes hidden data such as location and anything that is not a picture.
  if (form.get('kind') === 'character') { try { ({ file: out, hints } = await cutOne(buf)); } catch (e) { throw new HttpError(400, /could not find/.test(e.message) ? e.message : 'That file is not a picture we can read'); } }
  else try { out = await sharp(buf, { limitInputPixels: 5e7 }).rotate().resize(1920, 1920, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toBuffer(); } catch { throw new HttpError(400, 'That file is not a picture we can read'); }
  await writeFile(path.join(dir, `${n}.webp`), out); return Response.json({ src: `/uploads/${u.id}/${n}.webp`, hints });
});
