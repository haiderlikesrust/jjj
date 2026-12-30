// Finish the director's instructions with the same timing and motion parser used at playback.
import '../public/engine/body.js';
import { ticks, budgets, scaleStage } from './timing.mjs';

const bound = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round = v => ticks(v) / 100;

// Use a gentle push toward a speaker if no camera move was supplied. Keep
// wide shots for moving groups, with the same screen coordinates in 2D and 3D.
function frame(scene, index, d3) {
  if (scene.kind !== 'stage' || scene.seconds < 1.4 || scene.shots?.length || !scene.cast?.length) return scene;
  const cast = scene.cast;
  const focus = scene.says?.find(q => cast[q.by]);
  const actor = focus ? cast[focus.by] : cast.length === 1 ? cast[0] : null;
  if (!actor) return scene;
  const x = bound(+actor.x || 540, 300, 780), y = bound((actor.y || 1640) - (actor.size || 850) * 0.65, 820, 1180);
  const start = { at: 0, x: 540, y: 960, zoom: 1 };
  const end = { at: round(bound(focus?.at || scene.seconds * 0.72, 0.75, scene.seconds - 0.35)), x, y: Math.round(y), zoom: focus ? 1.22 : 1.1 };
  if (d3) { start.turn = index % 2 ? -6 : 6; end.turn = 0; end.tilt = 4; }
  return { ...scene, shots: [start, end] };
}

export function stageScenes(scenes, maxSeconds, d3 = false) {
  const lengths = scenes.map(s => ticks(bound(+s.seconds || 3, 0.3, 15)));
  const limit = ticks(maxSeconds);
  if (lengths.length * 30 > limit) throw new Error('Too many scenes for this length. Try a shorter story.');
  const slots = lengths.reduce((a,b) => a+b,0) > limit ? budgets(lengths, limit, 30) : lengths.map(t => t/100);
  return scenes.map((s,i) => {
    const scene = scaleStage(s, slots[i]);
    const match = d3 && /^\/art\/places\/([a-z-]+)\.webp$/.exec(scene.image || '');
    if (match) { scene.place = match[1]; delete scene.image; }
    return frame(scene, i, d3);
  });
}

// One accent per scene at most. Place these after speech has adjusted the action lengths.
const lengths = { thud: 0.5, boing: 0.8, whoosh: 0.55, ding: 1.4, pop: 0.16 };
const cues = new Map([
  ['fall', ['thud', 0.72]], ['slip', ['thud', 0.78]], ['trip', ['thud', 0.74]],
  ['jump', ['boing', 0.17]], ['throw', ['whoosh', 0.5]], ['spin', ['whoosh', 0.18]],
  ['flip', ['whoosh', 0.23]], ['idea', ['ding', 0.35]], ['appear', ['pop', 0.14]],
  ['vanish', ['pop', 0.65]], ['explode', ['thud', 0.5]], ['kick', ['thud', 0.48]]
]);
export function accentSounds(project) {
  const audio = [];
  let offset = 0, last = -3;
  for (const scene of project.scenes) {
    const candidates = [];
    for (const actor of scene.cast || []) {
      const motion = globalThis.JellyBody.plan(actor.act, scene.seconds, { own: project.moves });
      for (const beat of motion.beats) {
        const cue = cues.get(beat.v);
        if (!cue || beat.own || beat.guess) continue;
        const [name, fraction] = cue;
        const time = round(beat.at + Math.min(beat.len, beat.per || beat.len) * fraction);
        if (time < scene.seconds - 0.1 && offset + time - last >= 2.5) candidates.push({ name, time });
      }
    }
    const cue = candidates.sort((a,b) => a.time - b.time)[0];
    if (cue && audio.length < 16) {
      last = round(offset + cue.time);
      const len = lengths[cue.name];
      audio.push({ id: 'cue' + audio.length, src: '/sfx/' + cue.name + '.mp3', name: cue.name, at: last, len, dur: Math.min(len, round(scene.seconds - cue.time)), vol: 0.32 });
    }
    offset = round(offset + scene.seconds);
  }
  return audio;
}
