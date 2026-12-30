// Turns somebody's own picture into a character code can move.
// The AI only looks at the picture (and sometimes redraws it once in an open pose). It answers with numbers, never with program code.
// Those numbers are checked, moved onto the real edges in the picture, and handed to puppet.mjs, which builds the skin, skeleton and face.
import { createHash } from 'node:crypto'; import sharp from 'sharp';
import '../public/engine/skin.js';
import { ask, paint } from './ask.mjs'; import { settings } from './db.mjs'; import { build } from './puppet.mjs'; import { copyPerson } from './artist.mjs';
export const SIZE = 1000, PAD = 6;
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, x) => a + (b - a) * x, hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), med = (L) => [...L].sort((a, b) => a - b)[L.length >> 1];

/* ---------- cutting out ---------- */
/* Takes the background away, trims to the character and makes it 1000 pixels on the long side. key: the picture has a plain green or pink screen behind it. */
export async function tidy(buf, key) {
  const { data: d, info } = await sharp(buf, { limitInputPixels: 5e7 }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true }), w = info.width, h = info.height, N = w * h; let clear = 0, busy = false, white = false; for (let i = 3; i < N * 4; i += 4) if (d[i] < 30) clear++;
  if (clear < N / 50) {
    const rim = []; for (let x = 0; x < w; x += 4) rim.push(x, (h - 1) * w + x); for (let y = 0; y < h; y += 4) rim.push(y * w, y * w + w - 1); const base = [0, 1, 2].map((k) => med(rim.map((i) => d[i * 4 + k]))), far = (i, b = base) => Math.max(Math.abs(d[i * 4] - b[0]), Math.abs(d[i * 4 + 1] - b[1]), Math.abs(d[i * 4 + 2] - b[2]));
    if (key) {
      /* A screen colour is taken out everywhere, also between an arm and the body, and its shine is taken off the edges. */
      const g = key === 'green', much = (i) => (g ? d[i * 4 + 1] - Math.max(d[i * 4], d[i * 4 + 2]) : Math.min(d[i * 4], d[i * 4 + 2]) - d[i * 4 + 1]), full = Math.max(60, med(rim.map(much)));
      for (let i = 0; i < N; i++) { const m = much(i) / full; if (m <= 0.1) continue; const a = 1 - cl((m - 0.1) / 0.62); d[i * 4 + 3] = Math.round(a * 255); if (g) d[i * 4 + 1] = Math.max(d[i * 4], d[i * 4 + 2]); else { d[i * 4] = Math.min(d[i * 4], d[i * 4 + 1] + 20); d[i * 4 + 2] = Math.min(d[i * 4 + 2], d[i * 4 + 1] + 20); } }
    } else {
      busy = rim.filter((i) => far(i) > 42).length > rim.length * 0.12; white = Math.min(...base) > 190;
      if (!busy) { const seen = new Uint8Array(N), st = rim.slice(); for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x); while (st.length) { const p = st.pop(); if (seen[p]) continue; seen[p] = 1; const f = far(p); if (f > 46) continue; d[p * 4 + 3] = f > 26 ? Math.round(((f - 26) / 20) * 255) : 0; const x = p % w; if (x) st.push(p - 1); if (x < w - 1) st.push(p + 1); if (p >= w) st.push(p - w); if (p < N - w) st.push(p + w); } }
    }
  }
  /* Only the character stays: specks and signatures far from it go. */
  const lab = new Int32Array(N), size = [0]; for (let i = 0; i < N; i++) if (!lab[i] && d[i * 4 + 3] > 60) { const id = size.length, q = [i]; lab[i] = id; let n = 0; while (q.length) { const p = q.pop(), x = p % w; n++; for (const j of [x ? p - 1 : p, x < w - 1 ? p + 1 : p, p - w, p + w]) if (j >= 0 && j < N && !lab[j] && d[j * 4 + 3] > 60) { lab[j] = id; q.push(j); } } size.push(n); }
  const most = Math.max(...size); if (most < 900) throw Object.assign(new Error('We could not find a character in that picture'), { ours: true }); let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let i = 0; i < N; i++) if (d[i * 4 + 3] > 60 && size[lab[i]] < most * 0.012) d[i * 4 + 3] = 0; else if (d[i * 4 + 3] > 140) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const cut = await sharp(d, { raw: { width: w, height: h, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).resize(SIZE, SIZE, { fit: 'inside' }).extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: '#0000' }).raw().toBuffer({ resolveWithObject: true });
  return { d: new Uint8ClampedArray(cut.data), w: cut.info.width, h: cut.info.height, busy, white, small: Math.max(x1 - x0, y1 - y0) < 380 };
}
const raw = (P) => sharp(Buffer.from(P.d.buffer, P.d.byteOffset, P.d.byteLength), { raw: { width: P.w, height: P.h, channels: 4 } });

/* ---------- looking ---------- */
const N = { type: 'number' }, S = { type: 'string' }, B = { type: 'boolean' }, en = (...v) => ({ type: 'string', enum: v }), list = (items) => ({ type: 'array', items }), obj = (p) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), P2 = obj({ x: N, y: N });
const LIMB = (a, b, c, d) => obj({ side: en('left', 'right'), [a]: P2, [b]: P2, [c]: P2, [d]: P2, thickness: N, hidden: B });
const LOOKS = obj({
  what: S, name: S, photo_of_real_person: B, unsuitable: B, look: en('flat', 'textured'), outline: N, view: en('front', 'three quarters', 'side', 'back'), whole_body: B, ready_to_move: B, problems: list(S),
  neck_y: N, hip_y: N, centre_x: N, head: obj({ left: N, right: N, top: N, bottom: N }),
  eyes: list(obj({ kind: en('ball', 'dot', 'closed'), x: N, y: N, rx: N, ry: N, square: B, pupil: obj({ x: N, y: N, r: N }) })), brows: list(obj({ left: N, top: N, right: N, bottom: N })),
  mouth: obj({ x: N, y: N, width: N, tilt: N, drawn: B, open: B, box: obj({ left: N, top: N, right: N, bottom: N }), teeth: B, room_below: N }),
  arms: list(LIMB('shoulder', 'elbow', 'wrist', 'tip')), legs: list(LIMB('hip', 'knee', 'ankle', 'toe')), hem: list(P2), loose: list(obj({ kind: en('hair', 'ear', 'tail', 'cloth', 'wing'), on: en('head', 'body'), points: list(P2), thickness: N })), colours: list(S)
});
const EYE = `You are a character rigger. You look at one picture of a cartoon character and write down exactly where everything is, so software can bend its arms and legs and move its face. Coordinates are pixels in the picture you are given: x from the left edge, y from the top edge. "left" and "right" mean left and right in the picture. Be precise to a few pixels, because joints that are off make the character break.

Describe what is really there. Never force a human body on it: a one-eyed monster has one eye, a snake has no arms, a banana may have only arms, a spider has eight legs. Leave out what does not exist (empty list).

what: one sentence saying who this is, with clothes, colours and special details. name: a short fun name for them.
photo_of_real_person: true only for a photograph or lifelike picture of an actual human being. unsuitable: true for nudity, sexual content, gore or hate symbols.
look: "flat" for drawings with plain colour areas (with or without outlines), "textured" for fur, painted light and shadow, 3D or realistic material. outline: thickness of the drawn outline in pixels, 0 if there is none.
ready_to_move: true only if the whole body is visible from the front or almost the front, and every arm hangs or points clear of the body with empty background visible between arm and body, and hands and legs are not covering other parts. problems: short reasons when it is not.
neck_y: the line where the head can turn on the body (chin height for short necks). 0 if head and body are one piece, like a talking banana, a ghost or an egg. hip_y: where the legs start, or the lowest quarter of the body when there are no legs. centre_x: the middle of the body. head: the box around the head without hair or hat sticking out, or around the face when there is no separate head.
eyes: "ball" when there is an eyeball or white area with a pupil or iris in it, "dot" when the eye is only a small dark shape, "closed" when it is drawn shut. x, y centre and rx, ry half width and half height of the visible eyeball (or the dot). square: true for pixel-art or square eyes. pupil: centre and radius of the whole coloured iris (or the pupil when there is no iris); r 0 for dots.
brows: a tight box around each eyebrow, only if drawn as separate marks. mouth: x, y where the lips meet, width of the closed or drawn mouth, tilt in degrees (0 when level); drawn: is a mouth visible, open: is it open; box around the drawn mouth with teeth and tongue; teeth: would this character have teeth (false for beaks); room_below: pixels from the mouth to the chin or the edge of the face. If no mouth is drawn, choose the natural place for one.
arms: arms, wings used like arms, tentacles or fins at the sides. shoulder = the middle of the joint inside the body where it starts, elbow = the bend or the middle, wrist = where the hand starts, tip = the end of the longest finger. thickness = full thickness of the arm halfway. hidden: true when a part is covered or cut off. legs: hip = middle of the joint where the leg leaves the body (also when covered by clothes), ankle = the top edge of the shoe or boot, or where a bare foot starts, toe = the lowest point of the sole towards the front of the foot.
hem: only when a coat, skirt, shirt, shell or round body ends lower than where the legs start and covers their tops: 4 to 8 points from left to right along that lower edge. Empty when trousers or bare legs run on into the body.
loose: things that should swing: hair tufts, long hair, ears, tails, scarves, capes, antennae. points from where it is attached to its end, 2 to 5 points. thickness = full thickness. At most 8.
colours: the 5 most important colours as hex.`;
/* The picture goes over a calm grey, so white and black characters both stand out. */
const seen = (globalThis.__jellyseen ||= new Map());
/* The same picture is only looked at once, so trying again after a hiccup costs nothing extra. */
export async function study(P, user, note = '') {
  const data = await raw(P).flatten({ background: '#aeb6c2' }).png({ compressionLevel: 9 }).toBuffer();
  const key = createHash('sha1').update(data).update(note).digest('hex'); if (seen.has(key)) return structuredClone(seen.get(key));
  const L = await ask({ model: settings().artist, system: EYE, schema: LOOKS, max: 7000, user, effort: 'low', image: { type: 'png', data }, prompt: `The picture is ${P.w} pixels wide and ${P.h} pixels tall. The grey behind the character is empty.${note ? `\nThe owner says about the last try: ${JSON.stringify(note)}. Look again with that in mind.` : ''}` });
  seen.set(key, structuredClone(L)); if (seen.size > 60) seen.delete(seen.keys().next().value); return L;
}

/* ---------- drawing it once in an open pose ---------- */
const count = (n, a) => (n ? `exactly ${n} ${a}${n === 1 ? '' : 's'}` : `no ${a}s`);
export async function restage(buf, L, user, note = '') {
  const greens = (L.colours || []).filter((c) => { const v = [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16)); return v[1] > v[0] + 24 && v[1] > v[2] + 24; }).length, key = greens ? 'pink' : 'green', arms = L.arms.length, legs = L.legs.length, picture = await sharp(buf).rotate().flatten({ background: '#ffffff' }).resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  const prompt = `Redraw this exact same character as a reference sheet picture for animation. ${L.what}
Keep everything that makes it this character: the same art style and materials, same proportions, same face, same colours, clothes, patterns, accessories and little details. It has ${count(L.eyes.length, 'eye')}, ${count(arms, 'arm')} and ${count(legs, 'leg')}. Do not add or remove any, do not make it cuter, slimmer or more human.
Pose: seen straight from the front, whole body in the picture, standing upright and symmetrical.${arms ? ' Every arm stretched straight out sideways and level, fully away from the body, hands open with the fingers slightly apart, sleeves complete.' : ''}${legs ? ' Legs straight down and slightly apart with clear space between them, both feet flat on the same line.' : ''}
Face: looking straight ahead, eyes fully open, eyebrows relaxed, mouth closed as one small simple line.
Nothing in the hands. No shadow on the ground, no text, no other things. One character only. Behind it one completely flat, even ${key === 'green' ? 'bright green (#00FF00)' : 'bright magenta (#FF00FF)'} colour, with none of that colour on the character.${note ? `\nThe owner asks for this too: ${JSON.stringify(note)}` : ''}`;
  return { buf: await paint({ prompt, image: { type: 'jpeg', data: picture }, user }), key };
}

/* ---------- from what was seen to exact joints ---------- */
const at = (P, x, y) => { x = cl(Math.round(x), 0, P.w - 1); y = cl(Math.round(y), 0, P.h - 1); const i = (y * P.w + x) * 4; return [P.d[i], P.d[i + 1], P.d[i + 2], P.d[i + 3]]; }, on = (P, x, y) => x >= 0 && y >= 0 && x < P.w && y < P.h && P.d[(Math.round(y) * P.w + Math.round(x)) * 4 + 3] > 130, diff = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + Math.abs(a[3] - b[3]) * 0.6;
/* How far it is to the edge on both sides of a point, measured straight across a limb. */
function across(P, p, u, most) { const n = [-u[1], u[0]], go = (s) => { for (let k = 1; k <= most; k++) if (!on(P, p[0] + n[0] * s * k, p[1] + n[1] * s * k) && !on(P, p[0] + n[0] * s * (k + 2), p[1] + n[1] * s * (k + 2))) return k; return null; }; return on(P, ...p) ? [go(-1), go(1)] : [null, null]; }
/* Fits an oval to the place where the colour changes most. */
function oval(P, e, inside) {
  const A = [...Array(56)].map((_, i) => (i / 56) * Math.PI * 2), score = ([x, y, rx, ry]) => { const L = A.map((a) => { const c = Math.cos(a), s = Math.sin(a); if (inside && !inside(x + c * rx * 1.02, y + s * ry * 1.02)) return null; const g = Math.max(1.6, Math.min(rx, ry) * 0.07); return diff(at(P, x + c * (rx - g), y + s * (ry - g)), at(P, x + c * (rx + g), y + s * (ry + g))); }).filter((v) => v !== null).sort((a, b) => b - a), k = Math.max(8, Math.ceil(L.length * 0.72)); return L.length < 10 ? 0 : (L.slice(0, k).reduce((a, b) => a + b, 0) / k) * (1 + (rx + ry) / (e[2] + e[3]) * 0.05); };
  let best = e.slice(), top = score(best); const r0 = Math.min(e[2], e[3]), lim = [r0 * 0.4, r0 * 0.4, e[2] * 0.3, e[3] * 0.3], round = !!inside; for (const st of [r0 * 0.16, r0 * 0.08, r0 * 0.04, 0.5]) for (let k = 0; k < 6; k++) { let moved = false; for (let i = 0; i < (round ? 3 : 4); i++) for (const s of [-1, 1]) { const t = best.slice(); t[i] += st * s; if (round) t[3] = t[2]; if (Math.abs(t[i] - e[i]) > lim[i] + 0.5) continue; const q = score(t); if (q > top * 1.004) { top = q; best = t; moved = true; } } if (!moved) break; }
  return top > 26 ? best : e;
}
/* Does the ink line of the body run right across the start of this arm? Then the arm is behind the body. Answers how far along the arm that line ends. */
function rootLine(P, b) {
  const l = hyp(b.p[0], b.p[2]) || 1, u = [(b.p[2][0] - b.p[0][0]) / l, (b.p[2][1] - b.p[0][1]) / l], n = [-u[1], u[0]], dark = (v, s) => { const x = Math.round(b.p[0][0] + n[0] * v + u[0] * s), y = Math.round(b.p[0][1] + n[1] * v + u[1] * s); if (x < 0 || y < 0 || x >= P.w || y >= P.h) return 0; const i = (y * P.w + x) * 4; return P.d[i + 3] > 200 && P.d[i] * 0.3 + P.d[i + 1] * 0.59 + P.d[i + 2] * 0.11 < 100 ? 1 : 0; }, H = []; let all = 0;
  for (let v = -b.r * 0.72; v <= b.r * 0.72; v += Math.max(1.5, b.r / 10)) { all++; let run = 0; for (let s = Math.min(l * 0.7, b.r * 2.4); s > -b.r * 1.8; s--) { if (dark(v, s)) run++; else if (run) { if (run > 2 && run < 34) { H.push([v, s + run + 1]); break; } if (run >= 34) break; run = 0; } } }
  if (H.length < all * 0.8) return null; const slopes = []; for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) slopes.push((H[j][1] - H[i][1]) / (H[j][0] - H[i][0])); const k = med(slopes), a = med(H.map(([v, s]) => s - k * v)); return Math.abs(k) < 1.4 && H.filter(([v, s]) => Math.abs(s - k * v - a) < 5).length > H.length * 0.75 ? { a, k } : null;
}
/* Arms like that, and thin arms in front of a wide body, get a sheet of their own, cut out along their real outline. */
function outline(P, b) { const u0 = hyp(b.p[0], b.p[2]) || 1, u = [(b.p[2][0] - b.p[0][0]) / u0, (b.p[2][1] - b.p[0][1]) / u0], n = [-u[1], u[0]], h = P.h, U = [], D = []; let begun = false; for (let s = 0; s <= hyp(b.p[0], b.p[3]) + 12; s += 5) { const q = [b.p[0][0] + u[0] * s, b.p[0][1] + u[1] * s]; if (b.root && q[0] * u[0] + q[1] * u[1] < Math.max(...b.root.map((r) => r[0] * u[0] + r[1] * u[1])) + 2) continue; const hand = s > u0 - b.r, [a, c] = across(P, q, u, hand ? h * 0.11 : b.r * 2.1); if (!begun && (a === null || c === null)) continue; begun = true; const x = hand ? h * 0.11 : (a ?? b.r) + 3, y = hand ? h * 0.11 : (c ?? b.r) + 3; U.push([q[0] - n[0] * x, q[1] - n[1] * x]); D.push([q[0] + n[0] * y, q[1] + n[1] * y]); } if (b.root) { U.unshift(b.root[0]); D.unshift(b.root[1]); } return U.length > 6 ? [...U, ...D.reverse()] : null; }
const pt = (p, P) => [cl(+p?.x || 0, 2, P.w - 3), cl(+p?.y || 0, 2, P.h - 3)];
/* L: what was seen. The answer is everything puppet.mjs needs, plus a list of parts we are less sure about. */
export function toSpec(L, P) {
  const { w, h } = P, notes = [], floor = h - PAD - 1, line = L.look === 'flat', num = (v, a, b, d) => (Number.isFinite(+v) ? cl(+v, a, b) : d), unit = (a, b) => { const l = hyp(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const neck = +L.neck_y > h * 0.06 && +L.neck_y < h * 0.85 ? +L.neck_y : null; let cx = num(L.centre_x, w * 0.1, w * 0.9, w / 2), hip = num(L.hip_y, (neck || h * 0.2) + 30, floor - 10, h * 0.7);
  const count = { arm: 0, leg: 0 }, ids = (kind, side) => `${kind === 'arm' ? 'a' : 'l'}${side < 0 ? 'L' : 'R'}${count[kind]++ > 1 ? count[kind] : ''}`;
  const limb = (b, names, kind) => {
    const p = names.map((n) => pt(b[n], P)); if (hyp(p[0], p[3]) < h * 0.03) return null; const side = kind === 'arm' ? (p[3][0] < p[0][0] - 2 ? -1 : p[3][0] > p[0][0] + 2 ? 1 : b.side === 'left' ? -1 : 1) : b.side === 'left' ? -1 : 1; let r = num(b.thickness, 8, 260, 40) / 2; const T = [], u = unit(p[0], p[2]), free = [];
    /* The middle of the limb is where both edges are equally far away. */
    for (const k of [0.4, 0.55, 0.7, 0.85, 1]) { const q = [mix(p[0][0], p[2][0], k), mix(p[0][1], p[2][1], k)], [a, c] = across(P, q, u, r * 3 + 12); free.push(a !== null && c !== null); if (a !== null && c !== null) T.push((a + c) / 2); }
    for (const i of [1, 2]) { const [a, c] = across(P, p[i], u, r * 3 + 12); if (a !== null && c !== null && Math.abs(a - c) < r * 3) { p[i][0] += (-u[1] * (c - a)) / 2; p[i][1] += (u[0] * (c - a)) / 2; } }
    if (T.length > 1) r = cl(Math.max(med(T), r * 0.6), 4, 130);
    if (kind === 'arm') { const v = unit(p[2], p[3]), most = hyp(p[2], p[3]) * 1.45, n = [-v[1], v[0]]; let far = 0, o = 0; for (let s = 2; s < most; s++) for (let q = -r * 1.6; q <= r * 1.6; q += 3) if (on(P, p[2][0] + v[0] * s + n[0] * q, p[2][1] + v[1] * s + n[1] * q)) { far = s; o = q; } if (far > 8) p[3] = [p[2][0] + v[0] * far + n[0] * o * 0.5, p[2][1] + v[1] * far + n[1] * o * 0.5]; }
    return { id: ids(kind, side), side, p, r, free: free.slice(1).filter(Boolean).length >= 3 && !b.hidden };
  };
  const arms = (L.arms || []).slice(0, 6).map((b) => limb(b, ['shoulder', 'elbow', 'wrist', 'tip'], 'arm')).filter(Boolean), legs = (L.legs || []).slice(0, 8).map((b) => limb(b, ['hip', 'knee', 'ankle', 'toe'], 'leg')).filter(Boolean);
  const aL = arms.find((b) => b.side < 0), aR = arms.find((b) => b.side > 0); if (aL && aR) cx = mix(cx, (aL.p[0][0] + aR.p[0][0]) / 2, 0.5);
  /* How wide the body is, measured under the arms. */
  const under = []; if (aL && aR) for (let y = Math.max(aL.p[0][1] + aL.r * 1.5, aR.p[0][1] + aR.r * 1.5); y < hip - 4; y += 6) { if (!on(P, cx, y)) continue; let a = Math.round(cx), b = a; while (a > 0 && on(P, a - 1, y)) a--; while (b < w - 1 && on(P, b + 1, y)) b++; if (b - a < Math.abs(aR.p[0][0] - aL.p[0][0]) * 2.1) under.push((b - a) / 2); }
  const half = cl(under.length > 4 ? med(under) * 0.96 : aL && aR ? (Math.abs(aR.p[0][0] - aL.p[0][0]) / 2) * 0.96 : (() => { const y = mix(neck || h * 0.2, hip, 0.55); let a = cx, b = cx; while (a > 0 && on(P, a - 1, y)) a--; while (b < w && on(P, b + 1, y)) b++; return ((b - a) / 2) * 0.9; })(), 30, w * 0.48); if (arms.some((b) => !b.free)) notes.push('arms');
  /* Legs: feet on the floor, each leg with its own strip of the picture. */
  const foot = Math.max(...legs.map((b) => b.p[3][1]), 0); for (const b of legs) { b.toe = Math.abs(b.p[3][0] - b.p[2][0]) > 7 ? Math.sign(b.p[3][0] - b.p[2][0]) : b.side; b.p[3][1] = Math.max(b.p[2][1] + 8, foot - b.p[3][1] < h * 0.05 ? floor - 4 : b.p[3][1]); if (b.p[1][1] <= b.p[0][1] + 4) b.p[1][1] = mix(b.p[0][1], b.p[3][1], 0.45); if (b.p[2][1] <= b.p[1][1] + 4) b.p[2][1] = mix(b.p[1][1], b.p[3][1], 0.75);
    /* A leg that is as good as straight starts out straight, or standing still would look bow-legged. */
    const [A, K, Z] = b.p, t = cl((K[1] - A[1]) / (Z[1] - A[1] || 1), 0.25, 0.75), X = mix(A[0], Z[0], t); if (Math.abs(K[0] - X) < b.r * 0.8) b.p[1] = [X, mix(A[1], Z[1], t)]; }
  const row = (y, x) => { if (!on(P, x, y)) { let k = 1; while (k < 26 && !on(P, x - k, y) && !on(P, x + k, y)) k++; if (k >= 26) return null; x += on(P, x - k, y) ? -k : k; } let a = Math.round(x), b = a; while (a > 0 && on(P, a - 1, y)) a--; while (b < w - 1 && on(P, b + 1, y)) b++; return [a, b]; };
  let hem = (L.hem || []).map((p) => pt(p, P)).sort((a, b) => a[0] - b[0]).filter((p, i, A) => !i || p[0] > A[i - 1][0] + 3).slice(0, 12); if (hem.length < 2 || !legs.length || hem.every((p) => p[1] < h * 0.2 || p[1] > floor - 12)) hem = null;
  const split = (a, b) => { const A = [], n = 9; for (let i = 0; i <= n; i++) { const y = mix(Math.max(a.p[1][1], b.p[1][1]), floor - 8, i / n), q = row(y, mix(a.p[1][0], a.p[3][0], i / n)), r = row(y, mix(b.p[1][0], b.p[3][0], i / n)); if (q && r && q[1] < r[0]) A.push((q[1] + r[0]) / 2); } return A.length ? med(A) : (a.p[2][0] + b.p[2][0]) / 2; }, order = [...legs].sort((a, b) => a.p[2][0] - b.p[2][0]);
  if (hem) { const hy = Math.max(...hem.map((p) => p[1])); order.forEach((b, i) => { let x0 = 1e9, x1 = -1e9; for (let k = 0; k <= 16; k++) { const y = mix(hy + 5, floor - 3, k / 16), t = cl((y - b.p[1][1]) / (b.p[3][1] - b.p[1][1] || 1)), q = row(y, mix(b.p[1][0], mix(b.p[2][0], b.p[3][0], t), t)); if (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[1]); } } if (x0 > x1) { x0 = b.p[1][0] - b.r * 1.3; x1 = b.p[1][0] + b.r * 1.3; } const l = i ? split(order[i - 1], b) : 0, r = i < order.length - 1 ? split(b, order[i + 1]) : w; b.span = [Math.round(Math.max(x0 - 3, l, 0)), Math.round(Math.min(x1 + 3, r, w))]; });
    const inLeg = (x) => order.some((b) => x >= b.span[0] - 2 && x <= b.span[1] + 2), g0 = (x) => { for (let i = 0; i < hem.length - 1; i++) if (x <= hem[i + 1][0]) return mix(hem[i][1], hem[i + 1][1], cl((x - hem[i][0]) / (hem[i + 1][0] - hem[i][0]))); return hem.at(-1)[1]; }, real = []; for (let x = hem[0][0]; x <= hem.at(-1)[0]; x += 6) { if (inLeg(x)) continue; const g = g0(x); let y = null; for (let k = -46; k <= 46; k++) if (on(P, x, g + k) && !on(P, x, g + k + 1) && !on(P, x, g + k + 5) && (y === null || Math.abs(k) < Math.abs(y - g))) y = g + k; if (y !== null) real.push([x, y]); } if (real.length > 2) { const push = (x) => { const near = [...real].sort((a, b) => Math.abs(a[0] - x) - Math.abs(b[0] - x)).slice(0, 5); return [x, g0(x) + med(near.map(([a, b]) => b - g0(a)))]; }; hem = [...Array(9)].map((_, i) => push(mix(hem[0][0], hem.at(-1)[0], i / 8))); } }
  const joined = order.length > 1 && order.slice(1).every((b, i) => { const a = order[i]; return [0.4, 0.6, 0.8].every((k) => { const y = mix(a.p[1][1], a.p[2][1], k), q = row(y, a.p[1][0]), r = row(y, b.p[1][0]); return q && r && q[0] === r[0]; }); }); if (joined) notes.push('legs'); const long = legs.length ? med(legs.map((b) => b.p[3][1] - (hem ? Math.max(...hem.map((p) => p[1])) - 10 : b.p[0][1]))) : 0;
  for (const b of legs) { if (b.r < 24) Object.assign(b, { soft: cl(46 / b.r, 1.4, 3) }); else Object.assign(b, { soft: 1.3, tight: 1.6 }); }
  /* Thin arms in front of a wide body get a sheet of their own, cut out along their real outline. */
  if (line) for (const b of arms) { const q = b.free && rootLine(P, b); if (!q) continue; const u = unit(b.p[0], b.p[2]), n = [-u[1], u[0]], at = (v, s) => [b.p[0][0] + n[0] * v + u[0] * s, b.p[0][1] + n[1] * v + u[1] * s], W = b.r + 7; b.root = [at(-W, q.a - W * q.k + 1), at(W, q.a + W * q.k + 1)]; b.p[0] = at(0, q.a - b.r * 0.6); const L = hyp(b.p[0], b.p[2]), e = hyp(b.p[0], b.p[1]) / L; if (e < 0.35 || e > 0.7) b.p[1] = [mix(b.p[0][0], b.p[2][0], 0.52), mix(b.p[0][1], b.p[2][1], 0.52)]; }
  for (const b of arms) { if (!b.root && b.r < 20 && line && b.free && !neck) b.thin = 1; if (b.r < 24) Object.assign(b, { soft: cl(42 / b.r, 1.4, 3), give: 1.5, tr: Math.max(18, b.r * 1.5) }); }
  /* Eyes and mouth. */
  const eyes = (L.eyes || []).slice(0, 8).filter((e) => e.kind !== 'closed' && on(P, e.x, e.y)).map((e) => { const rx = num(e.rx, 2.5, w * 0.25, 10), ry = num(e.ry, 2.5, h * 0.25, 10); if (e.kind === 'dot') return { kind: 'dot', c: [e.x, e.y], rx, ry }; const f = e.square ? [e.x, e.y, rx, ry] : oval(P, [e.x, e.y, rx, ry]), o = { kind: 'ball', c: [f[0], f[1]], rx: f[2], ry: f[3], ...(e.square ? { n: 7 } : {}) }; if (+e.pupil?.r > 1.5) { const r = Math.min(+e.pupil.r, f[2] * 0.95), q = oval(P, [cl(+e.pupil.x, f[0] - f[2], f[0] + f[2]), cl(+e.pupil.y, f[1] - f[3], f[1] + f[3]), r, r], (x, y) => ((x - f[0]) / f[2]) ** 2 + ((y - f[1]) / f[3]) ** 2 < 0.9); if (q[2] < Math.min(f[2], f[3] * 1.3) * 0.93) o.iris = { c: [q[0], q[1]], r: q[2] }; } return o; }).filter((e, i, A) => A.findIndex((q) => hyp(q.c, e.c) < Math.max(4, e.rx * 0.6)) === i);
  if ((L.eyes || []).length !== eyes.length) notes.push('eyes'); const box = (b, k = 5) => { const q = [Math.min(b.left, b.right) - k, Math.min(b.top, b.bottom) - k, Math.max(b.left, b.right) + k, Math.max(b.top, b.bottom) + k].map((v, i) => Math.round(cl(v, 1, (i % 2 ? h : w) - 2))); return q[2] - q[0] > 6 && q[3] - q[1] > 4 && q[2] - q[0] < w * 0.5 && q[3] - q[1] < h * 0.35 ? q : null; };
  const m = L.mouth || {}, M = { at: [cl(num(m.x, 0, w, cx), 5, w - 5), cl(num(m.y, 0, h, (neck || hip) * 0.8), 5, h - 5)], w: num(m.width, 12, w * 0.4, 60), room: num(m.room_below, 10, h * 0.3, 50) * 0.85, teeth: !!m.teeth, r: Math.abs(+m.tilt) > 4 ? num(m.tilt, -45, 45, 0) : 0 }; if (m.drawn && m.box) { const q = box(m.box, 4); if (q) M.has = { box: q, open: !!m.open }; } { const H = L.head || {}, wide = +H.right - +H.left; M.w = Math.max(M.w, w * 0.035, wide > 40 ? wide * 0.17 : 0); }
  const eyeY = eyes[0]?.c[1] ?? M.at[1] - 60, r0 = row(eyeY, eyes.length ? eyes.reduce((s, e) => s + e.c[0], 0) / eyes.length : cx), H = L.head || {}, face = [Math.max(r0 ? r0[0] : 0, num(H.left, 0, w, 0) - 12), Math.min(r0 ? r0[1] : w, num(H.right, 0, w, w) + 12), num(H.top, 0, h * 0.8, 6)]; if (face[1] - face[0] < 40) { face[0] = cx - half; face[1] = cx + half; }
  const loose = (L.loose || []).slice(0, 8).map((b, i) => ({ id: `s${i}`, kind: b.kind, on: b.on === 'head' && neck ? 'head' : 'body', p: (b.points || []).slice(0, 5).map((p) => pt(p, P)), r: num(b.thickness, 8, 260, 40) / 2, ...(b.kind === 'ear' ? { soft: 0.6 } : b.kind === 'cloth' ? { soft: 0.4 } : b.r > 60 ? { soft: 0.5 } : {}) })).filter((b) => b.p.length > 1 && hyp(b.p[0], b.p.at(-1)) > 14);
  /* A bobble at the end of a feeler moves in one piece. */
  for (const b of loose) { const a = b.p.at(-2), z = b.p.at(-1), u = unit(a, z), R = b.r * 4 + 10; let r = b.r; for (const k of [0.6, 0.8, 1]) { const [p, q] = across(P, [mix(a[0], z[0], k), mix(a[1], z[1], k)], u, R); if (p !== null && q !== null) r = Math.max(r, (p + q) / 2); } b.r = Math.min(r + 2, 130); }
  const tied = arms.filter((b) => !b.free).map((b) => b.id); for (const b of [...arms, ...legs]) delete b.free;
  return { notes, tied, spec: { style: line ? 'line' : 'soft', lw: line ? cl(num(L.outline, 0, 20, 5) || 4, 3, 12) : 0, fringe: !line && P.white, floor, neck, ...(neck ? { neckBand: Math.round(cl(h * 0.03, 14, 40)) } : {}), hip, cx, half, face, ...(long ? { step: Math.round(cl(long * 0.95, 70, 290)) } : {}), arms, legs, ...(hem ? { hem, hemRange: line ? 7 : 9, legTop: 70 } : {}), loose, eyes, brows: (L.brows || []).slice(0, 8).map((b) => box(b)).filter(Boolean), ...(eyes.some((e) => e.kind === 'ball') || !line ? { plain: true } : {}), mouth: M } };
}
/* Can the arms be lifted off this picture as it is? */
export const ready = (L, P, notes) => !P.busy && L.ready_to_move && L.whole_body && ['front', 'three quarters'].includes(L.view) && !notes.includes('arms') && !(notes.includes('legs') && L.legs.length > 1) && !L.eyes.some((e) => e.kind === 'closed') && !(L.mouth?.drawn && L.mouth.open);

/* ---------- testing ---------- */
/* Lifts, bends and drops every limb once and looks at the skin: does everything move, and does nothing tear? */
export async function trial(rig, sheets) {
  const K = globalThis.JellySkin, bad = new Set(), R = K.ready(structuredClone({ ...rig, sheets: sheets.map(({ file, id, ...s }) => ({ src: '', ...s })) })); for (const [i, s] of sheets.entries()) {
    const { data, info } = await sharp(s.file).extend({ top: 2, bottom: 2, left: 2, right: 2, background: '#0000' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), p = new Uint32Array(info.width * info.height); for (let k = 0; k < p.length; k++) p[k] = data[k * 4 + 3] << 24; const T = { w: info.width, h: info.height, levels: [{ w: info.width, h: info.height, p, k: 1 }] }, N2 = K.net(R, i, T);
    for (const [j, b] of N2.limbs.entries()) { let n = 0, hand = 0; for (let v = 0; v < N2.V.n; v++) if (N2.V.limb[v] === j && N2.V.w[v] > 0.9) { n++; if (N2.V.f[v] > 0.6) hand++; } if (n < 6 || !hand) bad.add(b.id.startsWith('a') ? 'arms' : 'legs'); }
  } return [...bad];
}

/* ---------- all together ---------- */
/* tell: study, redraw, look, bones, face, test. Returns everything that has to be saved. */
/* how: 'code' redraws the character as code, 'picture' bends the picture itself. Left open, flat cartoons become code and fur, paint and 3D keep their picture. */
export async function rebuild({ buf, user, note = '', again = false, how, tell = () => {} }) {
  tell({ step: 'study' }); let P = await tidy(buf), L = await study(P, user, again ? '' : note), redrawn = false, stuck = false; const stop = (m) => { throw Object.assign(new Error(m), { ours: true }); };
  if (L.photo_of_real_person) stop('That looks like a photo of a real person. Use a drawing or a made-up character instead.'); if (L.unsuitable) stop('We can not bring this picture to life. Please choose another one.');
  let S = toSpec(L, P);
  if (how === 'code' || (!how && L.look === 'flat' && !P.busy)) { tell({ step: 'redraw' }); const drawing = await copyPerson({ P, L, spec: S.spec, note, user }).catch((e) => { if (how === 'code') throw e; console.error('copy', e.message); return null; }); if (drawing) { tell({ step: 'test' }); return { drawing, spec: { facts: { coded: true, small: false, unsure: [] } }, name: String(L.name || '').slice(0, 30), what: String(L.what || '').slice(0, 300), look: L.look, picture: P }; } }
  if (again || !ready(L, P, S.notes)) { tell({ step: 'redraw', why: L.problems?.slice(0, 3) }); const r = await restage(buf, L, user, note).catch((e) => { if (e.broke && !again && S.spec.arms.length + S.spec.legs.length + S.spec.eyes.length) { stuck = true; return null; } throw e; }); if (r) { P = await tidy(r.buf, r.key); const L2 = await study(P, user); S = toSpec({ ...L2, name: L.name }, P); L = { ...L2, name: L.name, what: L.what }; redrawn = true; } } else tell({ step: 'redraw', skip: true });
  /* Arms that are part of the coat in the picture would pull the coat along. They stay down until the character is redrawn. */
  if (stuck) S.spec.arms = S.spec.arms.filter((b) => !S.tied.includes(b.id)); const b = await make(P, S.spec, tell); S.spec.facts = { redrawn, stuck, small: P.small && !redrawn, unsure: [...new Set([...S.notes, ...b.weak])] };
  return { ...b, spec: S.spec, redrawn, stuck, name: String(L.name || '').slice(0, 30), what: String(L.what || '').slice(0, 300), look: L.look, picture: P };
}
export async function make(P, spec, tell = () => {}) {
  tell({ step: 'bones' }); const t = Date.now(); const b = await build(P.d, P.w, P.h, { ...structuredClone(spec), arms: spec.arms.map((b) => ({ ...structuredClone(b), ...((b.thin || b.root) && outline(P, b) ? { own: outline(P, b) } : {}) })) }); tell({ step: 'face' }); tell({ step: 'test' }); const weak = await trial(b.rig, b.sheets); return { ...b, spec, weak, ms: Date.now() - t };
}
/* A saved character's own picture, ready to build from again. */
export async function open(file) { const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: new Uint8ClampedArray(data), w: info.width, h: info.height }; }
export const still = (P) => raw(P).webp({ quality: 92, alphaQuality: 100 }).toBuffer();
