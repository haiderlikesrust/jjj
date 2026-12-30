// Turns a film written the way the AI writes them into a normal project.
import { toScenes } from '../writer.mjs'; import { cleanDrawn } from '../svg.mjs';
export function film({ slug, name, style, tag, look, drawn, project = {}, scenes, moves, audio = [] }) {
  const d = cleanDrawn(drawn), r = toScenes({ title: name, scenes, moves }, { drawn: d });
  if (r.notes.length) throw new Error(slug + ': ' + r.notes.join(' '));
  return { slug, name, style, tag, project: { captions: 'pop', transition: 'cut', volume: 0.3, ...project, drawn: d, artline: look, moves: r.moves, scenes: r.scenes, audio: audio.map(([n, at, vol = 0.55], i) => ({ id: 'fx' + i, src: `/sfx/${n}.mp3`, name: n, at, dur: 2, len: 2, vol })) } };
}
export const person = (build, skin, head, body, arm, leg, what) => ({ kind: 'person', build, skin, head, body, arm, leg, what });
export const place = (svg, what) => ({ kind: 'place', what, svg: `<svg viewBox="0 0 1080 1920">${svg}</svg>` });
export const thing = (svg, what) => ({ kind: 'thing', what, svg: `<svg viewBox="0 0 400 400">${svg}</svg>` });
/* Same shape many times: rep(6, (i) => `<rect x="${i * 180}" .../>`) */
export const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
