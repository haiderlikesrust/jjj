// A scene is saved in hundredths of a second. Use the same unit at billing and validation boundaries.
export const ticks = seconds => Math.round(seconds * 100);
export const duration = scenes => scenes.reduce((sum, scene) => sum + ticks(scene.seconds), 0) / 100;
export const exportCost = (seconds, per45) => Math.max(1, Math.ceil(ticks(seconds) * per45 / 4500));

const bound = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round = v => ticks(v) / 100;

// Allocate whole ticks, retaining a minimum for every item and giving rounding
// remainders to the next item. This also handles zero-length model output.
export function budgets(weights, total, minimum) {
  let left = total, sum = weights.reduce((a,b) => a+b, 0);
  return weights.map((w,i) => {
    const share = bound(Math.round(left * w / sum), minimum, left - (weights.length-i-1) * minimum);
    sum -= w;
    left -= share;
    return share / 100;
  });
}

export function scaleStage(scene, seconds) {
  const ratio = seconds / Math.max(0.01, Number(scene.seconds) || 3);
  const at = v => round(bound((Number(v) || 0) * ratio, 0, seconds));
  const timed = obj => {
    const next = { ...obj };
    for (const key of ['at', 'until', 'goAt', 'goFor']) if (obj[key] != null) next[key] = at(obj[key]);
    return next;
  };
  const out = { ...scene, seconds };
  if (scene.cast) out.cast = scene.cast.map(k => {
    const c = { ...k };
    if (k.wear) c.wear = k.wear.map(timed);
    if (Array.isArray(k.act) && k.act.length) {
      const acts = k.act.slice(0, 16);
      const slots = budgets(acts.map(a => bound(+a[1] || 1, 0.01, 15)), ticks(seconds), 1);
      c.act = acts.map(([action],i) => [action, slots[i]]);
    }
    return c;
  });
  for (const key of ['shots','things','says']) if (scene[key]) out[key] = scene[key].map(timed);
  if (scene.shakes) out.shakes = scene.shakes.map(at);
  return out;
}

