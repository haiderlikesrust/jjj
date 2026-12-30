// Checks the skeleton of a character before anything is saved or shown. Only known fields, only numbers in range, only this person's own pictures.
const num = (v, a, b) => { const n = Number(v); if (!Number.isFinite(n)) throw 0; return Math.round(Math.min(b, Math.max(a, n)) * 100) / 100; }, list = (a, min, max, f) => { if (!Array.isArray(a) || a.length < min || a.length > max) throw 0; return a.map(f); }, col = (c) => { if (!/^#[0-9a-f]{6}$/i.test(c)) throw 0; return c; }, id = (v) => { if (!/^[a-z][a-z0-9]{0,11}$/i.test(v)) throw 0; return v; };
export function cleanPuppet(r, okSrc) {
  try {
    const w = num(r.w, 60, 1400), h = num(r.h, 60, 1400), n = (v) => num(v, -300, 1700), len = (v) => num(v, 0.5, 900), pt = (p) => list(p, 2, 2, n), box = (p) => list(p, 4, 4, n), src = (s) => { if (!okSrc(s)) throw 0; return s; }, opt = (o, k, f) => (o[k] == null ? {} : { [k]: f(o[k]) }), unit = (v) => num(v, 0, 10);
    const bone = (min, max) => (b) => ({ id: id(b.id), side: +b.side < 0 ? -1 : 1, p: list(b.p, min, max, pt), r: len(b.r), ...opt(b, 'tr', len), ...opt(b, 'soft', unit), ...opt(b, 'tight', unit), ...opt(b, 'give', (v) => num(v, 1, 2)), ...opt(b, 'toe', (v) => Math.sign(num(v, -1, 1))), ...(b.f ? { f: list(b.f, 0, 6, (q) => list(q, 2, 4, pt)), fr: len(b.fr || 8) } : {}), ...opt(b, 'point', (v) => Math.round(num(v, 0, 5))), ...(b.on ? { on: b.on === 'head' ? 'head' : 'body', kind: ['hair', 'ear', 'tail', 'cloth', 'wing'].includes(b.kind) ? b.kind : 'hair' } : {}) });
    const L = r.look || {}, ids = (a) => list(a, 0, 40, id), o = { v: 3, w, h, floor: n(r.floor), neck: r.neck == null ? null : n(r.neck), hip: n(r.hip), cx: n(r.cx), half: len(r.half), ...opt(r, 'neckBand', len), ...opt(r, 'step', len), arms: list(r.arms, 4, 4, pt), legs: list(r.legs, 4, 4, pt), eyes: list(r.eyes, 1, 10, (e) => list(e, 3, 3, n)), mouth: list(r.mouth, 3, 3, n), face: list(r.face, 3, 3, n),
      bones: { arms: list(r.bones.arms, 0, 6, bone(4, 4)), legs: list(r.bones.legs, 0, 8, bone(4, 4)), loose: list(r.bones.loose || [], 0, 14, bone(2, 6)) },
      sheets: list(r.sheets, 1, 16, (s) => ({ src: src(s.src), box: box(s.box), ...opt(s, 'z', (v) => num(v, -5, 5)), ...opt(s, 'only', ids), ...opt(s, 'not', ids), ...(s.back ? { back: 1 } : {}) })),
      look: { ...(L.src ? { src: src(L.src) } : {}), eyes: list(L.eyes || [], 0, 10, (e) => ({ kind: e.kind === 'ball' ? 'ball' : 'dot', c: pt(e.c), rx: len(e.rx), ry: len(e.ry), grow: num(e.grow || 1, 1, 2), ball: box(e.ball), shade: col(e.shade), lash: col(e.lash), lw: len(e.lw), ...opt(e, 'sh', unit), ...opt(e, 'r', n), ...opt(e, 'n', (v) => num(v, 2, 12)), ...opt(e, 'base', unit), ...(e.flat ? { flat: 1 } : {}), ...(e.ring ? { ring: { w: len(e.ring.w), c: col(e.ring.c) }, lid: col(e.lid) } : {}), ...(e.iris ? { iris: { c: pt(e.iris.c), r: len(e.iris.r), rect: box(e.iris.rect) } } : {}) })), brows: list(L.brows || [], 0, 10, (b) => ({ c: pt(b.c), rect: box(b.rect) })), ...(L.plain ? { plain: 1 } : {}), gap: num(L.gap || 0, 0, 1000),
        ...(L.mouth ? { mouth: { at: pt(L.mouth.at), w: len(L.mouth.w), room: len(L.mouth.room), style: L.mouth.style === 'soft' ? 'soft' : 'line', lw: len(L.mouth.lw), ...opt(L.mouth, 'r', n), ink: col(L.mouth.ink), shade: col(L.mouth.shade), light: col(L.mouth.light), inside: col(L.mouth.inside), tongue: col(L.mouth.tongue), teeth: L.mouth.teeth ? col(L.mouth.teeth) : '' } } : {}) } };
    if (o.look.eyes.length && !o.look.src) throw 0; return o;
  } catch { return null; }
}
export const PART = 'ca57';
/* Joints somebody dragged by hand. Only points move, everything else stays as it was built. */
export function cleanPatch(q, spec) {
  const W = 1012, xy = (p) => list(p, 2, 2, (v) => num(v, 0, W)), o = structuredClone(spec), clear = (b, d) => { if (b.span) b.span = b.span.map((v) => Math.round(num(v + d, 0, W))); };
  try {
    for (const k of ['arms', 'legs']) for (const b of o[k] || []) { const p = q?.[k]?.[b.id]; if (!p) continue; const was = b.p[1][0]; b.p = list(p, 4, 4, xy); delete b.f; delete b.fr; delete b.point; clear(b, b.p[1][0] - was); if (Math.hypot(b.p[3][0] - b.p[0][0], b.p[3][1] - b.p[0][1]) < 12) throw 0; }
    if (Array.isArray(q?.eyes)) o.eyes.forEach((e, i) => { const n = q.eyes[i]; if (!n) return; const c = xy(n.c), d = [c[0] - e.c[0], c[1] - e.c[1]], k = num(n.rx, 2.5, 260) / e.rx; e.c = c; e.rx = num(e.rx * k, 2.5, 260); e.ry = num(e.ry * k, 2.5, 260); if (e.iris) e.iris = { ...e.iris, c: [num(e.iris.c[0] + d[0], 0, W), num(e.iris.c[1] + d[1], 0, W)], r: num(e.iris.r * k, 1, 200) }; });
    if (q?.mouth) { o.mouth.at = xy(q.mouth.at); o.mouth.w = num(q.mouth.w, 10, 420); } if (q?.neck != null && o.neck) o.neck = num(q.neck, 20, W - 40); return o;
  } catch { return null; }
}
