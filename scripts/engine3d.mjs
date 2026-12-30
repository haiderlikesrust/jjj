// Packs the 3D engine (engine3d/) into one file the site and the video maker load. Run after changing anything in there: npm run engine3d
import { build } from 'esbuild'; import path from 'node:path'; import { statSync } from 'node:fs';
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'public/engine/jelly3d.js');
await build({ entryPoints: [path.join(root, 'engine3d/index.js')], bundle: true, minify: true, format: 'iife', target: 'es2023', outfile: out, legalComments: 'none' }); console.log('public/engine/jelly3d.js', Math.round(statSync(out).size / 1024) + ' KB');
