/* Building blocks for 3D videos. Everything is described as data: solids with a place, a size and a colour.
   100 units is as tall as a grown-up. x goes right, y goes up (0 is the floor), z comes towards the viewer. */
import * as T from 'three'; import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'; import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
export { T };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, io = (x) => x * x * (3 - 2 * x), out = (x) => 1 - (1 - x) ** 3, back = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2), hump = (x) => Math.sin(Math.PI * cl(x)), pr = (t, a, d) => cl((t - a) / d), RAD = Math.PI / 180, rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const env = { low: false }, GEO = new Map(), MAT = new Map(), TEX = new Map();
const keep = (M, k, f) => { let v = M.get(k); if (!v) M.set(k, (v = f())); return v; };
export function forget() { for (const M of [GEO, MAT, TEX]) { for (const v of M.values()) v.dispose?.(); M.clear(); } }
const num = (v, d) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d), HEX = /^#[0-9a-f]{6}$/i, hex = (v, d) => (HEX.test(v) ? v : d);
export const tint = (c, k) => { const q = new T.Color(c), t = new T.Color(k < 0 ? '#000000' : '#ffffff'); return '#' + q.lerp(t, Math.abs(k)).getHexString(); };
export const hueOf = (deg) => (deg ? (c) => { const q = new T.Color(c), h = {}; q.getHSL(h); return '#' + q.setHSL((((h.h + deg / 360) % 1) + 1) % 1, h.s, h.l).getHexString(); } : (c) => c);

/* ---------- what things are made of ---------- */
const FIN = {
  soft: { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 }, matte: { roughness: 0.92 }, cloth: { roughness: 0.95, sheen: 0.6, sheenRoughness: 0.6 }, shiny: { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }, metal: { roughness: 0.28, metalness: 0.95 },
  glass: { roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.32, depthWrite: false }, water: { roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.72 }, glow: { roughness: 0.6 }, flat: {}
};
export const FINISH = Object.keys(FIN), PATTERNS = ['stripes', 'dots', 'checks', 'bricks', 'planks', 'tiles', 'grass', 'stars'];
function pattern(kind, a, b) {
  return keep(TEX, 'p' + kind + a + b, () => {
    const c = document.createElement('canvas'), N = 256; c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, N, N); x.fillStyle = x.strokeStyle = b;
    if (kind === 'stripes') x.fillRect(0, 0, N / 2, N); else if (kind === 'dots') for (const [i, j] of [[64, 64], [192, 192]]) { x.beginPath(); x.arc(i, j, 34, 0, 7); x.fill(); }
    else if (kind === 'checks') { x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); } else if (kind === 'tiles') { x.lineWidth = 10; x.strokeRect(0, 0, N, N); }
    else if (kind === 'bricks') { x.lineWidth = 9; for (let r = 0; r < 4; r++) { x.beginPath(); x.moveTo(0, r * 64); x.lineTo(N, r * 64); for (let q = 0; q < 3; q++) { const X = q * 128 + (r % 2) * 64; x.moveTo(X, r * 64); x.lineTo(X, r * 64 + 64); } x.stroke(); } }
    else if (kind === 'planks') { x.lineWidth = 6; for (let r = 0; r < 4; r++) { x.globalAlpha = 0.1 + 0.12 * rnd(r + 3); x.fillRect(0, r * 64, N, 64); x.globalAlpha = 1; x.beginPath(); x.moveTo(0, r * 64); x.lineTo(N, r * 64); const X = (r * 97) % 256; x.moveTo(X, r * 64); x.lineTo(X, r * 64 + 64); x.stroke(); } }
    else if (kind === 'grass') for (let i = 0; i < 260; i++) { x.globalAlpha = 0.25 + 0.4 * rnd(i); x.fillRect(rnd(i + 500) * N, rnd(i + 900) * N, 3, 5 + rnd(i + 7) * 7); }
    else for (let i = 0; i < 26; i++) { x.globalAlpha = 0.4 + 0.6 * rnd(i); x.beginPath(); x.arc(rnd(i + 50) * N, rnd(i + 90) * N, 1 + rnd(i + 20) * 3, 0, 7); x.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  });
}
export function M(color, finish = 'soft', o = {}) {
  const f = FIN[finish] ? finish : 'soft', k = [color, f, o.two || '', o.pat || '', o.side || '', o.power ?? '', o.map ? o.key : ''].join();
  return keep(MAT, k, () => {
    const q = { ...FIN[f] }, map = o.map || (o.pat ? pattern(o.pat, color, o.two) : null), base = { color: map ? '#ffffff' : color, ...(map ? { map } : {}), ...(o.map ? { transparent: true, alphaTest: 0.02 } : {}), side: o.side === 'both' ? T.DoubleSide : T.FrontSide };
    if (f === 'flat') return new T.MeshBasicMaterial({ ...base, toneMapped: false, fog: false });
    if (f === 'glow') Object.assign(q, { emissive: map ? '#ffffff' : color, emissiveIntensity: o.power ?? 0.95, ...(map ? { emissiveMap: map } : {}) });
    /* Without a graphics card every pixel is worked out by the processor, so the light is simpler there. */
    if (env.low) { const e = Object.fromEntries(['emissive', 'emissiveIntensity', 'emissiveMap', 'transparent', 'opacity', 'depthWrite', 'flatShading'].filter((n) => q[n] !== undefined).map((n) => [n, q[n]])); if (f === 'matte' || f === 'cloth' || f === 'glow') return new T.MeshLambertMaterial({ ...base, ...e }); const [shine, how] = { soft: [26, '#2a2a2a'], shiny: [90, '#8a8a8a'], metal: [70, '#d8dce8'], glass: [120, '#ffffff'], water: [90, '#9ab4cc'] }[f] || [26, '#2a2a2a']; return new T.MeshPhongMaterial({ ...base, ...e, shininess: shine, specular: how }); }
    if (q.sheen) q.sheenColor = new T.Color(color).lerp(new T.Color('#ffffff'), 0.4); return new T.MeshPhysicalMaterial({ ...base, ...q, envMapIntensity: 0.6 });
  });
}

/* ---------- shapes ---------- */
const P3 = (a) => V(num(a?.[0], 0), num(a?.[1], 0), num(a?.[2], 0)), bev = (r1, r2, h, b) => [[0, -h / 2], [Math.max(0, r1 - b * 1.7), -h / 2], [Math.max(0, r1 - b), -h / 2], [r1 - b * 0.3, -h / 2 + b * 0.3], [r1, -h / 2 + b], [r2, h / 2 - b], [Math.max(0, r2 - b * 0.3), h / 2 - b * 0.3], [Math.max(0, r2 - b), h / 2], [Math.max(0, r2 - b * 1.7), h / 2], [0, h / 2]];
const lathe = (p, n = 44) => new T.LatheGeometry(p.map((q) => new T.Vector2(Math.max(0, q[0]), q[1])), n), curve2 = (p, closed) => { const c = new T.CatmullRomCurve3(p.map((q) => V(num(q[0], 0), num(q[1], 0), 0)), closed); return c.getPoints(p.length * 7).map((q) => [q.x, q.y]); };
function lumps(w, h, d, amt, seed) { let g = new T.IcosahedronGeometry(0.5, env.low ? 5 : 9); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).multiplyScalar(2); const k = 0.5 * (1 + amt * (Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 + seed * 2) + 0.6 * Math.sin(v.z * 4.3 + seed * 3) + 0.35 * Math.sin(v.x * 7.1 + v.y * 5.3 + seed * 5))); p.setXYZ(i, v.x * k * w, v.y * k * h, v.z * k * d); } g.computeVertexNormals(); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(p.count * 2), 2)); return g; }
function tube(pts, r, end, closed) {
  const c = new T.CatmullRomCurve3(pts, closed, 'centripetal'), n = Math.min(90, pts.length * 9), k = 14, g = new T.TubeGeometry(c, n, 1, k, closed), p = g.attributes.position, q = V(); if (closed) { for (let i = 0; i <= n; i++) { c.getPointAt((i % n) / n, q); for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; p.setXYZ(a, q.x + (p.getX(a) - q.x) * r, q.y + (p.getY(a) - q.y) * r, q.z + (p.getZ(a) - q.z) * r); } } return g; }
  const R = (u) => r * mix(1, end, u); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const s = R(i / n); for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; p.setXYZ(a, q.x + (p.getX(a) - q.x) * s, q.y + (p.getY(a) - q.y) * s, q.z + (p.getZ(a) - q.z) * s); } }
  const tip = (u) => { const s = new T.SphereGeometry(Math.max(0.01, R(u)), k, 10), a = c.getPointAt(u); s.translate(a.x, a.y, a.z); return s; }; return mergeGeometries([g, tip(0), tip(1)]);
}
function flat(points, depth, soft, holes) { const s = new T.Shape((soft ? curve2(points, true) : points).map((q) => new T.Vector2(num(q[0], 0), num(q[1], 0)))), b = Math.min(depth * 0.3, 1.6); const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.05, depth - b * 2), bevelEnabled: b > 0.05, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -depth / 2 + b); return g; }
const puffAt = Array.from({ length: 17 }, (_, i) => { const y = 1 - (i / 16) * 2, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function shape(p) {
  const [w, h, d] = [0, 1, 2].map((i) => Math.max(0.05, num(p.size?.[i], num(p.size?.[0], 10)))), r = num(p.round, NaN), hw = w / 2;
  switch (p.is) {
    case 'ball': { const g = new T.SphereGeometry(0.5, w > 60 ? 64 : 36, w > 60 ? 40 : 24); g.scale(w, h, d); return g; }
    case 'dome': { const L = Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI / 2; return [Math.cos(a) * 0.5, Math.sin(a)]; }), g = lathe([[0, 0], [0.46, 0], ...L]); g.scale(w, h, d); return g; }
    case 'cyl': { const top = cl(num(p.top, 1), 0, 4); if (p.sides >= 3) { let g = new T.CylinderGeometry(hw * top, hw, h, Math.round(cl(p.sides, 3, 12)), 1); g.rotateY(Math.PI / Math.round(cl(p.sides, 3, 12))); g = g.toNonIndexed(); g.computeVertexNormals(); g.scale(1, 1, d / w); return g; } const b = Math.min(Number.isFinite(r) ? r : Math.min(w, h) * 0.05, h / 2.2, hw * 0.9), g = lathe(bev(hw, Math.max(top ? b : 0, hw * top), h, Math.max(0.01, b)), w > 80 ? 72 : 44); g.scale(1, 1, d / w); return g; }
    case 'capsule': { const g = new T.CapsuleGeometry(hw, Math.max(0.01, h - w), 10, 26); g.scale(1, 1, d / w); return g; }
    case 'ring': { const th = Math.max(0.05, num(p.thick, w * 0.12)), arc = cl(num(p.arc, 360), 5, 360) * RAD, g = new T.TorusGeometry(Math.max(0.05, (w - th) / 2), th / 2, 14, 52, arc); g.rotateZ(Math.PI / 2 - arc / 2); g.scale(1, h / w, 1); return g; }
    case 'tube': { const L = (p.points || []).map(P3); if (L.length < 2) L.push(V(0, 10, 0), V(0, 20, 0)); return tube(L, Math.max(0.05, num(p.thick, 4) / 2), cl(num(p.end, 1), 0, 4), !!p.closed); }
    case 'lathe': return lathe(p.soft ? curve2(p.points || [[5, 0], [5, 10]], false) : p.points || [[5, 0], [5, 10]], 52);
    case 'flat': return flat((p.points?.length > 2 ? p.points : [[-5, 0], [5, 0], [0, 8]]), Math.max(0.1, num(p.depth, 4)), p.soft);
    case 'rock': return lumps(w, h, d, cl(num(p.bump, 0.12), 0, 0.5), num(p.seed, 1));
    case 'puff': { const L = puffAt.map(([x, y, z], i) => { const s = 0.27 + 0.07 * rnd(i + num(p.seed, 1)), g = new T.SphereGeometry(s, 18, 13); g.translate(x * (0.5 - s), y * (0.5 - s), z * (0.5 - s)); return g; }), c = new T.SphereGeometry(0.36, 18, 12), g = mergeGeometries([...L, c]); g.scale(w, h, d); return g; }
    case 'text': case 'sheet': { const g = new T.PlaneGeometry(w, h); return g; }
    default: return new RoundedBoxGeometry(w, h, d, 4, Math.min(Number.isFinite(r) ? r : Math.min(w, h, d) * 0.08, w / 2.02, h / 2.02, d / 2.02));
  }
}
/* Patterns keep the same size on every shape. */
function lay(g, s) { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)), P = [p.getX(i), p.getY(i), p.getZ(i)]; if (y >= x && y >= z) { u[i * 2] = P[0] / s; u[i * 2 + 1] = P[2] / s; } else if (x >= z) { u[i * 2] = P[2] / s; u[i * 2 + 1] = P[1] / s; } else { u[i * 2] = P[0] / s; u[i * 2 + 1] = P[1] / s; } } g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g; }
export const geo = (p) => { const s = p.pattern && num(p.tile, 20); return keep(GEO, JSON.stringify([p.is, p.size, p.round, p.top, p.sides, p.arc, p.thick, p.end, p.points, p.closed, p.depth, p.soft, p.bump, p.seed, s]), () => { const g = shape(p); return s ? lay(g, Math.max(1, s)) : g; }); };
export const SHAPES = ['box', 'ball', 'dome', 'cyl', 'capsule', 'ring', 'tube', 'lathe', 'flat', 'rock', 'puff', 'text', 'sheet', 'group'];
const fontOf = (z) => `800 ${z}px "Jelly Display","Gabarito Variable",sans-serif`, letters = [];
function words(text, ink, w, h) {
  const key = ['w', text, ink, Math.round((w / h) * 20)].join(); return { key, map: keep(TEX, key, () => {
    const c = document.createElement('canvas'); c.height = w > h * 3 ? 192 : 320; c.width = Math.round(cl(c.height * (w / h), 64, 1600)); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    t.draw = () => { const x = c.getContext('2d'), L = String(text).split('\n'); let z = (c.height * 0.86) / L.length; x.clearRect(0, 0, c.width, c.height); x.font = fontOf(z); const most = Math.max(...L.map((l) => x.measureText(l).width)); if (most > c.width * 0.94) z *= (c.width * 0.94) / most; x.font = fontOf(z); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ink; L.forEach((l, i) => x.fillText(l, c.width / 2, c.height / 2 + (i - (L.length - 1) / 2) * z * 1.02 + z * 0.04)); t.needsUpdate = true; }; t.draw(); letters.push(t); return t;
  }) };
}
/* Lettering is drawn again once its font has arrived. */
export const fontIn = () => (document.fonts ? Promise.all([document.fonts.load('800 60px "Jelly Display"').catch(() => 0), document.fonts.load('800 60px "Gabarito Variable"').catch(() => 0)]).then(() => letters.forEach((t) => t.draw())) : Promise.resolve());

/* ---------- from data to objects ---------- */
const MOVES = ['x', 'y', 'z', 'rx', 'ry', 'rz', 's'], formula = (f) => (typeof window !== 'undefined' && window.JellyDrawn ? window.JellyDrawn.formula(f) : () => 0);
/* Builds a list of solids. live collects what moves by itself, swings collects what trails behind a moving body. */
export function build(parts, { live = [], swings = [], hue = (c) => c, left = { n: 900 }, deep = 0 } = {}) {
  const G = new T.Group(); for (const p of Array.isArray(parts) ? parts : []) {
    if (!p || left.n <= 0) continue; const one = (o, i = 0) => {
      let e; if (p.is === 'group') { e = new T.Group(); if (deep < 4) e.add(build(p.parts, { live, swings, hue, left, deep: deep + 1 })); }
      else {
        if (left.n-- <= 0) return null; const c = hue(hex(p.color, '#C9C4DA')), fin = p.finish, two = hue(hex(p.color2, tint(c, -0.18))), g = geo(p); let m;
        if (p.is === 'text') { const w = words(p.text ?? 'HELLO', c, num(p.size?.[0], 40), num(p.size?.[1], 12)); m = M(c, fin === 'glow' ? 'glow' : 'matte', { ...w, side: 'both' }); } else m = M(c, fin, { ...(PATTERNS.includes(p.pattern) ? { pat: p.pattern, two } : {}), ...(p.is === 'sheet' || (p.is === 'lathe' && p.open) ? { side: 'both' } : {}), ...(p.power != null ? { power: num(p.power, 1) } : {}) });
        e = new T.Mesh(g, m); e.castShadow = !['glass', 'water', 'glow', 'flat'].includes(fin) && p.is !== 'text'; e.receiveShadow = fin !== 'glow' && fin !== 'flat'; if (fin === 'glass') e.renderOrder = 2;
      }
      const a = p.at || [0, 0, 0], t = p.turn || [0, 0, 0]; e.position.set(num(a[0], 0) + o.x, num(a[1], 0) + o.y, num(a[2], 0) + o.z); e.rotation.set(num(t[0], 0) * RAD + o.rx, num(t[1], 0) * RAD + o.ry, num(t[2], 0) * RAD + o.rz, 'YXZ'); if (o.s !== 1) e.scale.setScalar(o.s);
      if (p.move && typeof p.move === 'object') { const f = {}; for (const k of MOVES) if (p.move[k]) f[k] = formula(String(p.move[k])); if (Object.keys(f).length) live.push({ e, f, b: [e.position.clone(), e.rotation.clone(), e.scale.x], i }); } if (p.swing) swings.push({ e, k: cl(num(p.swing, 0.6), 0, 2), r: e.rotation.clone(), s: Math.sign(e.position.x) || 1, i: swings.length }); G.add(e); return e;
    };
    const zero = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }, into = () => { const C = p.copies, S = p.scatter; if (C) { const n = Math.round(cl(num(C.n, 1), 1, 60)), st = C.step || [0, 0, 0], tn = C.turn || [0, 0, 0], gr = num(C.grow, 1); for (let i = 0; i < n; i++) one({ x: num(st[0], 0) * i, y: num(st[1], 0) * i, z: num(st[2], 0) * i, rx: num(tn[0], 0) * RAD * i, ry: num(tn[1], 0) * RAD * i, rz: num(tn[2], 0) * RAD * i, s: gr ** i }, i); } else if (S) { const n = Math.round(cl(num(S.n, 6), 1, 80)), q = num(S.seed, 1) * 31; for (let i = 0; i < n; i++) { const X = (rnd(q + i) - 0.5) * num(S.area?.[0], 100), Z = (rnd(q + i + 200) - 0.5) * num(S.area?.[1], 60), wx = X + num(p.at?.[0], 0), wz = Z + num(p.at?.[2], 0), low = !deep && !S.area?.[2] && Math.abs(wx) < 30 && wz > -24 && num(S.area?.[0], 100) > 90; /* The middle stays free, that is where people stand. */ one({ ...zero, x: X + (low ? (wx < 0 ? -1 : 1) * 34 : 0), y: (rnd(q + i + 400) - 0.5) * num(S.area?.[2], 0), z: Z, ry: rnd(q + i + 300) * 6.28, s: mix(num(S.size?.[0], 0.7), num(S.size?.[1], 1.3), rnd(q + i + 100)) }, i); } } else one(zero); };
    if (p.mirror) { const from = G.children.length; into(); const m = new T.Group(); m.scale.x = -1; const n = G.children.length, L = [...G.children].slice(from, n); into(); for (const e of [...G.children].slice(n)) m.add(e); if (L.length) G.add(m); } else into();
  } return G;
}
export function run(live, t, d = 4) { for (const { e, f, b, i } of live) { const v = { t: t + i * 0.37, d, p: cl(t / (d || 1)) }, g = (k) => (f[k] ? f[k](v) : 0); e.position.set(b[0].x + g('x'), b[0].y + g('y'), b[0].z + g('z')); e.rotation.set(b[1].x + g('rx') * RAD, b[1].y + g('ry') * RAD, b[1].z + g('rz') * RAD, 'YXZ'); if (f.s) e.scale.setScalar(Math.max(0.001, b[2] * f.s(v))); } }
/* Turns a flat drawing (an icon or a prop) into a solid one, layer on layer. Fits in a box of 100. */
export function relief(text) {
  const G = new T.Group(), I = new T.Group(); G.add(I); const doc = new SVGLoader().parse(text); let z = 0, n = 0;
  for (const p of doc.paths) { const st = p.userData.style, add = (g, c) => { const m = new T.Mesh(g, M('#' + new T.Color().setStyle(c).getHexString())); m.castShadow = m.receiveShadow = true; I.add(m); }, on = (c) => c && c !== 'none'; if (n++ > 60) break; const D = 12; if (on(st.fill)) for (const s of SVGLoader.createShapes(p)) { const g = new T.ExtrudeGeometry(s, { depth: D + z * 2, bevelEnabled: true, bevelSize: 1.6, bevelThickness: 2.4, bevelOffset: -1.6, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -D / 2 - z); add(g, st.fill); z += 0.8; } if (on(st.stroke) && st.strokeWidth > 0) { for (const q of p.subPaths) { const L = q.getPoints(10).map((a) => V(a.x, a.y, D / 2 + z)); if (L.length > 1 && !on(st.fill)) add(tube(L.filter((_, i) => i % 2 === 0 || i === L.length - 1), st.strokeWidth * 0.55, 1, false), st.stroke); } z += 0.8; } }
  const b = new T.Box3().setFromObject(I), s = b.getSize(V()), c = b.getCenter(V()), k = 100 / Math.max(s.x, s.y, 1); I.position.set(-c.x * k, c.y * k, -c.z * k); I.scale.set(k, -k, k); return G;
}
