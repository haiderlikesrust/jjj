import { duration, ticks } from './timing.mjs';

export function begins(scenes) {
  let at = 0;
  return scenes.map(scene => {
    const start = at / 100;
    at += ticks(scene.seconds);
    return start;
  });
}

export function sceneAt(starts, time) {
  return Math.max(0, starts.findLastIndex(start => start <= time + 1e-7));
}

// Scene-local overlays and effects travel with the cut. A layer spanning
// the entire movie remains global when the first scene moves or disappears.
export function follow(p, scenes, map) {
  const before = begins(p.scenes), after = begins(scenes);
  const end = ticks(duration(scenes)), oldEnd = ticks(duration(p.scenes));
  const at = (t, minimum) => {
    const i = sceneAt(before, t);
    const next = map(i, (ticks(t) - ticks(before[i])) / 100);
    return next === null ? null : Math.max(0, Math.min(end - minimum, ticks(after[next.i] + next.o)));
  };
  const layers = p.layers.flatMap(l => {
    const global = p.scenes.length > 1 && ticks(l.start) === 0 && ticks(l.end) === oldEnd;
    const start = global ? 0 : at(l.start, 20);
    if (start === null) return [];
    const tail = ticks(l.end) === oldEnd && ticks(l.start) < ticks(before.at(-1));
    const stop = tail ? end : Math.min(end, start + Math.max(20, ticks(l.end) - ticks(l.start)));
    return [{ ...l, start: start / 100, end: stop / 100 }];
  });
  const audio = p.audio.flatMap(a => {
    const start = at(a.at, 10);
    return start === null ? [] : [{ ...a, at: start / 100 }];
  });
  return { ...p, scenes, layers, audio };
}

export function duplicateScene(p, index, uid) {
  if (p.scenes.length >= 60) throw new Error('A video can have up to 60 scenes.');
  const scene = p.scenes[index], start = ticks(begins(p.scenes)[index]);
  const len = ticks(scene.seconds), stop = start + len;
  const layers = p.layers.filter(l => ticks(l.start) >= start && ticks(l.end) <= stop);
  const effects = p.audio.filter(a => ticks(a.at) >= start && ticks(a.at) < stop);
  if (p.layers.length + layers.length > 60 || p.audio.length + effects.length > 40) {
    throw new Error('This copy would exceed 60 layers or 40 sounds. Remove a layer or sound first.');
  }
  const scenes = [...p.scenes];
  scenes.splice(index + 1, 0, structuredClone(scene));
  const copy = follow(p, scenes, (i, o) => ({ i: i > index ? i + 1 : i, o }));
  const shift = t => (ticks(t) + len) / 100;
  copy.layers.push(...layers.map(l => ({ ...l, id: uid(), start: shift(l.start), end: shift(l.end) })));
  copy.audio.push(...effects.map(a => ({ ...a, id: uid(), at: shift(a.at) })));
  return copy;
}

export function fitZoom(width, seconds) {
  return Math.max(0.1, Math.min(260, (width - 110) / seconds));
}

export function pasteAt(layer, time, duration) {
  const start = Math.min(ticks(time), ticks(duration) - 20);
  const end = Math.min(ticks(duration), start + ticks(layer.end) - ticks(layer.start));
  return { ...layer, start: start / 100, end: end / 100 };
}
