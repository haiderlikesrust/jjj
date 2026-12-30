// Cuts 2x2 sheets drawn on green into separate transparent pictures, and sizes the backgrounds.
// Usage: node scripts/prepare-art.mjs <folder with raw pictures>
import sharp from 'sharp'; import { mkdir, readFile, writeFile } from 'node:fs/promises'; import { cutSheet } from '../lib/cutout.mjs'; import { existsSync } from 'node:fs';
const raw = process.argv[2]; if (!raw) throw new Error('Give the folder with the raw pictures');
const cut = async (file, outs, feet) => { if (!existsSync(`${raw}/${file}`)) return console.log('skipped', file); const made = await cutSheet(await readFile(`${raw}/${file}`), feet); for (const [k, o] of outs.entries()) { await mkdir(o.replace(/\/[^/]+$/, ''), { recursive: true }); await writeFile(o, made[k]); } };
const ch = (n) => ['idle', 'happy', 'point', 'shock'].map((p) => `public/art/characters/${n}/${p}.webp`), cu = (...n) => n.map((x) => `public/art/cutouts/${x}.webp`);
await Promise.all([
  cut('scut/1.png', cu('umbrella-young', 'sewing', 'leaving', 'umbrella-old'), false), cut('hcut/1.png', cu('ship', 'ship-stuck', 'hauling', 'wreck'), false),
  ...['gorilla', 'cat', 'skeleton', 'gran', 'robot', 'kid'].map((n, i) => cut(`char/${i + 1}.png`, ch(n), true))]);
await mkdir('public/art/scenes', { recursive: true });
await Promise.all(Object.entries({ street: 'sbg/1', bedroom: 'sbg/2', platform: 'sbg/3', 'street-late': 'sbg/4', sea: 'hbg/1', 'ice-night': 'hbg/2', 'ice-plain': 'hbg/3', 'sea-bed': 'hbg/4' }).map(([n, f]) => existsSync(`${raw}/${f}.png`) && sharp(`${raw}/${f}.png`).resize(1080, 1920, { fit: 'cover' }).webp({ quality: 86 }).toFile(`public/art/scenes/${n}.webp`)));
console.log('art ready');
