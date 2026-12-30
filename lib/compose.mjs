// Writes a self-contained folder that HyperFrames can turn into an MP4.
import { mkdir, copyFile, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { duration } from './timing.mjs';
import { MUSIC, hydrate } from './catalog.mjs'; import { duck, tracksOf, withVoice } from './voices.mjs';
export const ROOT = path.resolve(import.meta.dirname, '..');
export const seconds = (p) => duration(p.scenes.map(s => ({ seconds: Math.min(15, Math.max(0.3, +s.seconds || 3)) })));

// Pictures may only come from these two places, so a project can never point at other files.
export function assetFile(src) {
  const m = /^\/(art|uploads)\/([a-z0-9][a-z0-9/_-]*\.(?:webp|png|jpg|mp3|svg))$/i.exec(String(src || '').split('?')[0]);
  if (!m) return null;
  return m[1] === 'art' ? path.join(ROOT, 'public', 'art', m[2]) : path.join(ROOT, 'data', 'uploads', m[2]);
}
export async function compose(project, dir) {
  await rm(dir, { recursive: true, force: true }); await mkdir(path.join(dir, 'a'), { recursive: true });
  const seen = new Map();
  const local = async (src) => {
    const f = assetFile(src); if (!f) return '';
    if (!seen.has(src)) { const name = `a/${seen.size}${path.extname(f)}`; seen.set(src, name); await copyFile(f, path.join(dir, name)); }
    return seen.get(src);
  };
  const p = structuredClone(hydrate(withVoice(project))), voices = tracksOf(project), low = duck(project);
  const dressedUp = new Set(), skins = async (k) => { const r = k?.rig; if (r?.v !== 3 || dressedUp.has(r)) return; dressedUp.add(r); for (const s of r.sheets) s.src = await local(s.src); if (r.look?.src) r.look.src = await local(r.look.src); };
  if (p.character) { await skins(p.character); delete p.character.poses; if (p.character.src) p.character.src = await local(p.character.src); }
  for (const s of p.scenes) { if (s.image) s.image = await local(s.image); if (s.cut) s.cut = await local(s.cut); for (const k of s.cast || []) { await skins(k); for (const w of k.wear || []) await skins(w); if (k.src) k.src = await local(k.src); for (const w of k.wear || []) if (w.src) w.src = await local(w.src); } for (const k of s.things || []) if (k.image) k.image = await local(k.image); }
  /* Painted objects are found by name, so all of them travel with the film. */
  const d3 = p.dim === '3d', icon = (n) => readFile(path.join(ROOT, 'public/art/icons', n + '.svg'), 'utf8'); if (d3) p.flat = {}; p.art = {}; for (const f of await readdir(path.join(ROOT, 'public/art/things'))) p.art[path.parse(f).name] = await local('/art/things/' + f);
  const said = new Set(JSON.stringify(p.scenes).toLowerCase().split(/[^a-z]+/).flatMap((w) => [w, w.replace(/e?s$/, ''), w.replace(/s$/, '')])); for (const f of await readdir(path.join(ROOT, 'public/art/icons'))) { const n = path.parse(f).name; if (n.split('-').some((x) => said.has(x))) { p.art['icon:' + n] = await local('/art/icons/' + f); if (d3) p.flat[n] = await icon(n); } }
  for (const l of p.layers || []) if (l.type === 'image') l.src = await local(l.src);
  const logo = p.watermark ? await local('/art/jellycut.svg') : '';
  const dur = seconds(p), tune = MUSIC.find((m) => m.id === p.music);
  for (const f of ['jelly.js', 'props.js', 'icons.js', 'places.js', 'drawn.js', 'body.js', 'skin.js', ...(d3 ? ['jelly3d.js'] : [])]) await copyFile(path.join(ROOT, 'public/engine', f), path.join(dir, f));
  for (const f of ['gabarito-latin-wght-normal', 'newsreader-latin-wght-italic', 'figtree-latin-wght-normal', 'bangers-latin-400-normal', 'anton-latin-400-normal', 'patrick-hand-latin-400-normal']) await copyFile(path.join(ROOT, 'public/fonts', f + '.woff2'), path.join(dir, f + '.woff2'));
  const tags = [], clip = (id, src, at, len, vol, out, skip) => { len = Math.min(len, dur - at); if (len > 0.05) tags.push(`<audio id="${id}" src="${src}" data-start="${+at.toFixed(3)}" data-duration="${+len.toFixed(3)}" data-volume="${+vol.toFixed(3)}"${skip ? ` data-media-start="${+skip.toFixed(3)}"` : ''}${out ? ` data-fade-out="${out}"` : ''}></audio>`); };
  if (p.music !== 'none') { const own = p.music === 'own' && p.song, len = own ? Math.max(5, +own.dur || 60) : 64; if (own) { const f = await local(own.src); if (f) await copyFile(path.join(dir, f), path.join(dir, 'music.mp3')); } else if (tune) await copyFile(path.join(ROOT, 'public', tune.src), path.join(dir, 'music.mp3')); if (own || tune) for (let i = 0, at = 0; at < dur; i++, at = i * len) clip(`music${i}`, 'music.mp3', at, len, (p.volume ?? 0.5) * low, at + len >= dur ? 1.2 : 0); }
  for (const [i, a] of (p.audio || []).entries()) { const sfx = /^\/sfx\/([a-z]+)\.mp3$/.exec(a.src); let f = ''; if (sfx) { f = `a/s-${sfx[1]}.mp3`; await copyFile(path.join(ROOT, 'public/sfx', sfx[1] + '.mp3'), path.join(dir, f)); } else f = await local(a.src); if (f) clip(`sound${i}`, f, +a.at || 0, +a.dur || 1, a.vol ?? 1); }
  for (const v of voices) { const f = await local(v.src); if (f) clip(v.id, f, v.at, v.dur, v.vol, 0, v.skip); }
  await writeFile(path.join(dir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><title>Jellycut</title><style>
@font-face{font-family:"Jelly Display";src:url("gabarito-latin-wght-normal.woff2") format("woff2");font-weight:400 900}
@font-face{font-family:"Jelly Serif";src:url("newsreader-latin-wght-italic.woff2") format("woff2");font-style:italic;font-weight:200 800}
@font-face{font-family:"Jelly Plain";src:url("figtree-latin-wght-normal.woff2") format("woff2");font-weight:300 900}
@font-face{font-family:"Jelly Comic";src:url("bangers-latin-400-normal.woff2") format("woff2")}
@font-face{font-family:"Jelly Tall";src:url("anton-latin-400-normal.woff2") format("woff2")}
@font-face{font-family:"Jelly Hand";src:url("patrick-hand-latin-400-normal.woff2") format("woff2")}
html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#26234F}#stage{position:relative;width:1080px;height:1920px;overflow:hidden}</style></head><body>
<div id="stage" data-composition-id="jelly" data-start="0" data-duration="${dur}" data-width="1080" data-height="1920"><div id="view"></div>
${tags.join('\n')}
<script src="props.js"></script><script src="icons.js"></script><script src="places.js"></script><script src="drawn.js"></script><script src="body.js"></script><script src="skin.js"></script>${d3 ? '<script src="jelly3d.js"></script>' : ''}<script src="jelly.js"></script><script>
const film=Jelly.mount(document.getElementById('view'),${JSON.stringify(p).replace(/</g, '\\u003c')},{logo:${JSON.stringify(logo)}});
window.addEventListener('hf-seek',function(e){if(e.detail.waitUntil)e.detail.waitUntil(film.ready);film.seek(Number(e.detail.time)||0)});film.seek(window.__hfThreeTime||0);
</script></div></body></html>`);
  return dur;
}
