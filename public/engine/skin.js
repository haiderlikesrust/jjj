/* Jellycut skin. A character is one or more painted sheets stretched over a skeleton.
   Every sheet becomes a fine net of triangles. Each corner of the net knows how much every bone pulls on it,
   so an arm bends like an arm and the coat stays on. No pieces are cut out, so there is nothing to come apart.
   The net is painted by the small painter below: plain arithmetic on the processor, no graphics card, and the
   same frame always comes out the same. Eyes and mouths are built from numbers and drawn in the character's own colours. */
(function (G) {
  const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, x) => a + (b - a) * x, sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, RAD = Math.PI / 180, TAU = Math.PI * 2;
  const near = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

  /* ---------- painted sheets ---------- */
  const TEX = new Map();
  /* A sheet as numbers, colours already multiplied by how solid they are, with half and quarter sizes for small figures. */
  function sheet(img, hue, w, h) {
    const key = img.src + '|' + hue + '|' + w; if (TEX.has(key)) return TEX.get(key);
    const c = document.createElement('canvas'), W = Math.round(w) + 4, H = Math.round(h) + 4; c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); if (hue) x.filter = `hue-rotate(${hue}deg)`; x.imageSmoothingQuality = 'high'; x.drawImage(img, 2, 2, W - 4, H - 4);
    const d = x.getImageData(0, 0, W, H).data, p = new Uint32Array(W * H); for (let i = 0; i < p.length; i++) { const a = d[i * 4 + 3]; if (a) p[i] = ((a << 24) | (((d[i * 4 + 2] * a + 127) / 255) << 16) | (((d[i * 4 + 1] * a + 127) / 255) << 8) | ((d[i * 4] * a + 127) / 255)) >>> 0; }
    const levels = [{ p, w: W, h: H, k: 1 }]; for (let n = 0; n < 2; n++) { const s = levels[n], w2 = (s.w >> 1) + 1, h2 = (s.h >> 1) + 1, q = new Uint32Array(w2 * h2); for (let j = 0; j < s.h >> 1; j++) for (let i = 0; i < s.w >> 1; i++) { const a = j * 2 * s.w + i * 2, A = s.p[a], B = s.p[a + 1], C = s.p[a + s.w], D = s.p[a + s.w + 1]; if (!(A | B | C | D)) continue; const f = (z) => (((A >>> z) & 255) + ((B >>> z) & 255) + ((C >>> z) & 255) + ((D >>> z) & 255) + 2) >> 2; q[j * w2 + i] = ((f(24) << 24) | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0; } levels.push({ p: q, w: w2, h: h2, k: s.k / 2 }); }
    const o = { levels, w: W, h: H }; if (TEX.size > 40) TEX.delete(TEX.keys().next().value); TEX.set(key, o); return o;
  }

  /* ---------- the painter ---------- */
  let BUF = new Uint32Array(0), BYTES = null, out = null, outX = null; const box = { x: 0, y: 0, w: 0, h: 0 };
  function begin(x0, y0, x1, y1, W, H) { const a = Math.max(0, Math.floor(x0) - 1), b = Math.max(0, Math.floor(y0) - 1), c = Math.min(W, Math.ceil(x1) + 2), d = Math.min(H, Math.ceil(y1) + 2); if (c <= a || d <= b) return false; box.x = a; box.y = b; box.w = c - a; box.h = d - b; const n = box.w * box.h; if (BUF.length < n) { const m = new ArrayBuffer(Math.ceil(n * 1.3) * 4); BUF = new Uint32Array(m); BYTES = new Uint8ClampedArray(m); } else BUF.fill(0, 0, n); return true; }
  /* One triangle. Corners in screen pixels and in sheet pixels. Neighbours share their edge exactly: every pixel belongs to one of them, never none and never both. */
  function tri(T, ax, ay, bx, by, cx, cy, au, av, bu, bv, cu, cv) {
    let t; if (ay > by) { t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; t = au; au = bu; bu = t; t = av; av = bv; bv = t; } if (by > cy) { t = bx; bx = cx; cx = t; t = by; by = cy; cy = t; t = bu; bu = cu; cu = t; t = bv; bv = cv; cv = t; } if (ay > by) { t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; t = au; au = bu; bu = t; t = av; av = bv; bv = t; }
    const den = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (den < 1e-4 && den > -1e-4) return;
    const y0 = Math.max(0, Math.ceil(ay - 0.5)), y1 = Math.min(box.h - 1, Math.ceil(cy - 0.5) - 1); if (y1 < y0) return;
    const ux = ((bu - au) * (cy - ay) - (cu - au) * (by - ay)) / den, uy = ((cu - au) * (bx - ax) - (bu - au) * (cx - ax)) / den, vx = ((bv - av) * (cy - ay) - (cv - av) * (by - ay)) / den, vy = ((cv - av) * (bx - ax) - (bv - av) * (cx - ax)) / den;
    const dux = Math.round(ux * 65536), dvx = Math.round(vx * 65536), P = T.p, tw = T.w, uM = (T.w - 2) * 65536, vM = (T.h - 2) * 65536, W = box.w, s1 = (cx - ax) / (cy - ay), s2 = by > ay ? (bx - ax) / (by - ay) : 0, s3 = cy > by ? (cx - bx) / (cy - by) : 0;
    for (let y = y0; y <= y1; y++) {
      const Y = y + 0.5, l = ax + (Y - ay) * s1, r = Y < by ? ax + (Y - ay) * s2 : bx + (Y - by) * s3; let xa = l < r ? l : r, xb = l < r ? r : l; xa = Math.ceil(xa - 0.5); xb = Math.ceil(xb - 0.5) - 1; if (xa < 0) xa = 0; if (xb >= W) xb = W - 1; if (xb < xa) continue;
      let u = Math.round((au + (xa + 0.5 - ax) * ux + (Y - ay) * uy) * 65536), v = Math.round((av + (xa + 0.5 - ax) * vx + (Y - ay) * vy) * 65536), o = y * W + xa;
      for (let x = xa; x <= xb; x++, o++, u += dux, v += dvx) {
        const uu = u < 0 ? 0 : u > uM ? uM : u, vv = v < 0 ? 0 : v > vM ? vM : v, q = (vv >> 16) * tw + (uu >> 16), a = P[q], b = P[q + 1], c = P[q + tw], d = P[q + tw + 1]; if (!(a | b | c | d)) continue; const f = (uu >> 8) & 255, g = (vv >> 8) & 255, e = 256 - f, i = 256 - g;
        const rt = ((Math.imul(a & 0xff00ff, e) + Math.imul(b & 0xff00ff, f)) >>> 8) & 0xff00ff, rb = ((Math.imul(c & 0xff00ff, e) + Math.imul(d & 0xff00ff, f)) >>> 8) & 0xff00ff, gt = ((Math.imul((a >>> 8) & 0xff00ff, e) + Math.imul((b >>> 8) & 0xff00ff, f)) >>> 8) & 0xff00ff, gb = ((Math.imul((c >>> 8) & 0xff00ff, e) + Math.imul((d >>> 8) & 0xff00ff, f)) >>> 8) & 0xff00ff;
        const rr = ((Math.imul(rt, i) + Math.imul(rb, g)) >>> 8) & 0xff00ff, gg = (Math.imul(gt, i) + Math.imul(gb, g)) & 0xff00ff00, al = gg >>> 24; if (al > 252) BUF[o] = rr | gg | 0xff000000; else if (al) { const k = 256 - al - (al >> 7), z = BUF[o]; BUF[o] = (rr | gg) + ((((Math.imul(z & 0xff00ff, k) >>> 8) & 0xff00ff) | (Math.imul((z >>> 8) & 0xff00ff, k) & 0xff00ff00)) >>> 0); }
      }
    }
  }
  function finish(x) {
    const n = box.w * box.h; for (let i = 0; i < n; i++) { const p = BUF[i], a = p >>> 24; if (a && a < 255) { const k = 255 / a, f = (z) => Math.min(255, Math.round(((p >>> z) & 255) * k)); BUF[i] = ((a << 24) | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0; } }
    if (!out) { out = document.createElement('canvas'); outX = out.getContext('2d'); } if (out.width < box.w || out.height < box.h) { out.width = Math.max(out.width, box.w); out.height = Math.max(out.height, box.h); }
    outX.clearRect(0, 0, box.w + 1, box.h + 1); outX.putImageData(new ImageData(BYTES.subarray(0, n * 4), box.w, box.h), 0, 0); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(out, 0, 0, box.w, box.h, box.x, box.y, box.w, box.h); x.restore();
  }

  /* ---------- the net ---------- */
  const C = 4;
  /* How far every spot of the picture is from a bone, walking only over the character itself. So a hand near the hip belongs to the arm. */
  function walk(M, w, h, line, start = 0) {
    const D = new Float32Array(w * h).fill(1e6), ring = []; const add = (i, d) => { if (d < D[i]) { D[i] = d; const k = Math.round(d * 2); (ring[k] ||= []).push(i); } };
    for (let s = 0; s < line.length - (line.length > 1 ? 1 : 0); s++) { const a = line[s], b = line[s + 1] || a, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / C)); for (let i = 0; i <= n; i++) { const X = Math.round(mix(a[0], b[0], i / n) / C), Y = Math.round(mix(a[1], b[1], i / n) / C); let best = -1, bd = 1e9; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = X + dx, y = Y + dy; if (x < 0 || y < 0 || x >= w || y >= h || !M[y * w + x]) continue; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = y * w + x; } } if (best >= 0) add(best, start + Math.sqrt(bd)); } }
    const N = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    for (let k = 0; k < ring.length; k++) for (const i of ring[k] || []) { const d = D[i]; if (Math.round(d * 2) < k) continue; const x = i % w, y = (i / w) | 0; for (const [dx, dy, c] of N) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < w && b < h && M[b * w + a]) add(b * w + a, d + c); } }
    /* Just outside the edge the nearest spot inside counts, so edges move with what they belong to. */
    for (let n = 0; n < 9; n++) { const up = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (D[i] < 1e5) continue; let b = 1e6; for (const [dx, dy] of N) { const a = x + dx, c = y + dy; if (a >= 0 && c >= 0 && a < w && c < h) b = Math.min(b, D[c * w + a]); } if (b < 1e5) up.push(i, b); } for (let j = 0; j < up.length; j += 2) D[up[j]] = up[j + 1]; }
    return D;
  }
  /* Where p lies along a chain of points: how far along, how far aside, on which stretch. */
  function along(L, x, y) { let best = null, at = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, u = ((x - a[0]) * dx + (y - a[1]) * dy) / l, v = cl(u, i ? 0 : -1e4, i === L.length - 2 ? 1e4 : l), ox = x - a[0] - (dx / l) * v, oy = y - a[1] - (dy / l) * v, d = Math.hypot(ox, oy); if (!best || d < best.d) best = { d, s: at + v }; at += l; } return best; }
  const lens = (L) => { const o = [0]; for (let i = 1; i < L.length; i++) o.push(o[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return o; };
  /* Lengths and resting angles of every bone, worked out once from where the joints are. */
  const READY = new WeakMap(); function ready(R) {
    let o = READY.get(R); if (o) return o; const limb = (b) => { const p = b.p, d = (i) => Math.max(1, Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1])), a = (i) => Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]); return { ...b, l1: d(0), l2: d(1), l3: d(2), t1: a(0), t2: a(1), t3: a(2) }; };
    o = { ...R, bones: { arms: (R.bones.arms || []).map(limb), legs: (R.bones.legs || []).map(limb), loose: R.bones.loose || [] }, nets: new Map() }; READY.set(R, o); return o;
  }
  function net(R, i, T) {
    const S = R.sheets[i], key = T.w + '|' + i, NETS = R.nets; if (NETS.has(key)) return NETS.get(key);
    const [bx, by, bw, bh] = S.box, k = (T.w - 4) / bw, w = Math.ceil(bw / C) + 6, h = Math.ceil(bh / C) + 6, M = new Uint8Array(w * h), P = T.levels[0], ox = bx - 3 * C, oy = by - 3 * C;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.round((x - 3) * C * k) + 2, Y = Math.round((y - 3) * C * k) + 2, z = Math.max(1, Math.round((C * k) / 2)); let on = 0; for (let b = -z; b <= z && !on; b += z) for (let a = -z; a <= z; a += z) { const u = X + a, v = Y + b; if (u >= 0 && v >= 0 && u < P.w && v < P.h && P.p[v * P.w + u] >>> 24 > 24) { on = 1; break; } } M[y * w + x] = on; }
    const loc = (L) => L.map((p) => [p[0] - ox, p[1] - oy]), B = R.bones, has = (id) => (!S.only || S.only.includes(id)) && !S.not?.includes(id), free = S.only && !S.only.includes('body'), limbs = [...(B.arms || []), ...(B.legs || [])].filter((b) => has(b.id)), loose = (B.loose || []).filter((b) => has(b.id));
    const spine = [[R.cx ?? R.w / 2, R.hip], [R.cx ?? R.w / 2, R.neck ? R.neck - (R.neck - 0) * 0.45 : R.hip * 0.3]], tr = Math.max(20, R.half || 100), DT = free ? null : walk(M, w, h, loc(spine)), DL = limbs.map((b) => walk(M, w, h, loc(b.p))), DS = loose.map((b) => walk(M, w, h, loc(b.p)));
    const get = (D, x, y) => { const a = cl((x - ox) / C, 0, w - 1.01), b = cl((y - oy) / C, 0, h - 1.01), i = a | 0, j = b | 0, f = a - i, g = b - j, q = [[D[j * w + i], (1 - f) * (1 - g)], [D[j * w + i + 1], f * (1 - g)], [D[(j + 1) * w + i], (1 - f) * g], [D[(j + 1) * w + i + 1], f * g]].filter((z) => z[0] < 1e5 && z[1] > 0); if (!q.length) return 1e5; let s = 0, n = 0; for (const [d, z] of q) { s += d * z; n += z; } return (s / n) * C; };
    /* Where a limb leaves the body, and how much cloth or fur around the joint gives way. */
    const from = limbs.map((b) => (DT ? get(DT, b.p[0][0], b.p[0][1]) : 0)).map((v) => (v > 9e4 ? tr : v)), band = limbs.map((b) => b.tr || cl(b.r * 1.55, 20, 110));
    const g = S.step || Math.max(9, Math.max(bw, bh) / 84), nx = Math.ceil(bw / g) + 2, ny = Math.ceil(bh / g) + 2, X = [], Y = [], ids = new Int32Array((nx + 1) * (ny + 1)).fill(-1), tris = [];
    const full = (x0, y0, x1, y1) => { for (let y = Math.max(0, Math.floor((y0 - oy) / C)); y <= Math.min(h - 1, Math.ceil((y1 - oy) / C)); y++) for (let x = Math.max(0, Math.floor((x0 - ox) / C)); x <= Math.min(w - 1, Math.ceil((x1 - ox) / C)); x++) if (M[y * w + x]) return true; return false; };
    const X0 = bx - g, Y0 = by - g, vert = (a, b) => { const q = b * (nx + 1) + a; if (ids[q] < 0) { ids[q] = X.length; X.push(X0 + a * g); Y.push(Y0 + b * g); } return ids[q]; };
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) if (full(X0 + a * g, Y0 + b * g, X0 + (a + 1) * g, Y0 + (b + 1) * g)) { const p = vert(a, b), q = vert(a + 1, b), r = vert(a, b + 1), s = vert(a + 1, b + 1); if ((a + b) % 2) tris.push([p, q, r], [q, s, r]); else tris.push([p, q, s], [p, s, r]); }
    const n = X.length, V = { n, X: Float32Array.from(X), Y: Float32Array.from(Y), limb: new Int8Array(n).fill(-1), w: new Float32Array(n), e: new Float32Array(n), f: new Float32Array(n), s: new Float32Array(n), head: new Float32Array(n), loose: [], fing: [] };
    for (let i = 0; i < n; i++) {
      const x = X[i], y = Y[i], dt = DT ? get(DT, x, y) : 1e5; let bi = -1, bw2 = 0, bd = 9e4;
      limbs.forEach((b, j) => { const d = get(DL[j], x, y) - b.r; if (d < bd) { bd = d; bi = j; } }); if (bi >= 0) { const b = limbs[bi], far = (dt - from[bi]) / (2 * band[bi]), L = lens(b.p), s = along(b.p, x, y).s, hand = Math.max(0, b.l3 * 0.62 - b.r) * sm((s - L[2]) / (b.l3 * 0.4) + 0.5); bw2 = free ? 1 : sm(0.5 + Math.min(1.1, far) - (Math.max(0, bd - hand) / Math.max(b.r, 24)) * 0.5 - Math.max(0, (bd - hand) / Math.max(b.r, 24) - 0.4) * 0.7); } if (free && limbs.length === 1) { bi = 0; bw2 = 1; }
      if (bi >= 0 && bw2 > 0.002) { const b = limbs[bi], L = lens(b.p), q = along(b.p, x, y); V.limb[i] = bi; V.w[i] = bw2; V.s[i] = q.s; V.e[i] = b.p.length > 2 ? sm((q.s - L[1]) / (b.r * (b.soft || 1.9)) + 0.5) : 0; /* A thumb or a heel that sticks out next to the joint belongs to the hand or foot, not half to each. */ V.f[i] = b.p.length > 3 ? Math.max(sm((q.s - L[2]) / (b.r * 1.1) + 0.5), free ? sm((q.d - b.r * 1.35) / (b.r * 0.5)) * sm((q.s - L[2] + b.l3 * 0.45) / (b.l3 * 0.2)) : 0) : 0; }
      if (R.neck && has('head')) { const c = R.neckBand || Math.max(26, R.h * 0.05); V.head[i] = free && S.only.includes('head') ? 1 : sm((R.neck + c * (R.neckLow ?? 1) - y) / (c * (1 + (R.neckLow ?? 1)))) * (1 - bw2); }
    }
    loose.forEach((b, j) => { const L = lens(b.p), len = L.at(-1), W = new Float32Array(n); for (let i = 0; i < n; i++) { const d = get(DS[j], X[i], Y[i]); if (d > 9e4) continue; const q = along(b.p, X[i], Y[i]), side = 1 - sm((d - b.r) / (b.r * 0.9)); W[i] = side * sm((q.s + b.r * 0.25) / (len * 0.45 + b.r * 0.25)) * (0.55 + 0.45 * cl(q.s / len)) * (1 - (b.on === 'head' ? V.w[i] : 0)); } V.loose.push({ b, W }); });
    for (const [j, b] of limbs.entries()) for (const f of b.f || []) { const L = lens(f), W = new Float32Array(n); let any = 0; for (let i = 0; i < n; i++) if (V.limb[i] === j && V.f[i] > 0.3) { const q = along(f, X[i], Y[i]); W[i] = q.d < (b.fr || b.r * 0.32) * 1.5 ? cl(q.s / L.at(-1), 0, 1.15) : 0; if (W[i]) any = 1; } if (any) V.fing.push({ limb: j, p: f, W }); }
    /* Legs behind, then body and head, arms in front. Inside each, what pulls hardest comes last. */
    const L0 = [], L1 = [], L2 = []; for (const t of tris) { let a = -1, w = 0; for (const v of t) if (V.w[v] > w) { w = V.w[v]; a = V.limb[v]; } const m = (V.w[t[0]] + V.w[t[1]] + V.w[t[2]]) / 3, arm = a >= 0 && (B.arms || []).includes(limbs[a]); if (S.back) { L0.push(...t); L2.push(...t); continue; } (m < 0.5 ? L1 : arm ? L2 : L0).push(...t); }
    /* Along an arm the hand comes last, so a forearm lies over the sleeve above it. */
    { const T2 = []; for (let i = 0; i < L2.length; i += 3) T2.push([L2[i], L2[i + 1], L2[i + 2], V.limb[L2[i]] * 1e5 + V.s[L2[i]] + V.s[L2[i + 1]] + V.s[L2[i + 2]]]); T2.sort((a, b) => a[3] - b[3]); L2.length = 0; for (const q of T2) L2.push(q[0], q[1], q[2]); }
    const o = { V, limbs, back: S.back ? limbs[0]?.id : 0, tris: [Int32Array.from(L0), Int32Array.from(L1), Int32Array.from(L2)], k, U: Float32Array.from(X, (q) => (q - bx) * k + 2), W: Float32Array.from(Y, (q) => (q - by) * k + 2), PX: new Float32Array(n), PY: new Float32Array(n), size: n }; NETS.set(key, o); return o;
  }

  /* ---------- moving the net ---------- */
  const turn = (p, jx, jy, a) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - jx, y = p[1] - jy; p[0] = jx + x * c - y * s; p[1] = jy + x * s + y * c; };
  function move(N, A, to) {
    const { V, limbs, PX, PY } = N, p = [0, 0], q = [0, 0], { map, head, sway, face } = A;
    for (let i = 0; i < V.n; i++) {
      p[0] = V.X[i]; p[1] = V.Y[i]; const wh = V.head[i], j = V.limb[i], w = V.w[i];
      if (face && wh > 0) face(p, wh); for (const { b, W } of V.loose) if (W[i]) { const o = sway(b); turn(p, b.p[0][0], b.p[0][1], o[0] * W[i]); if (o[1]) { const L = b.p.at(-1), l = Math.hypot(L[0] - b.p[0][0], L[1] - b.p[0][1]) || 1, ux = (L[0] - b.p[0][0]) / l, uy = (L[1] - b.p[0][1]) / l, s = (p[0] - b.p[0][0]) * ux + (p[1] - b.p[0][1]) * uy; p[0] += ux * s * o[1] * W[i]; p[1] += uy * s * o[1] * W[i]; } }
      if (wh) head(p, wh);
      if (j >= 0) {
        const b = limbs[j], P = A.limb[b.id], L = b.p; if (P) {
          for (const f of V.fing) if (f.limb === j && f.W[i]) { const c = P.curl?.(f.p) || 0; if (c) { const a = f.p[0], e = f.p.at(-1), l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, ux = (e[0] - a[0]) / l, uy = (e[1] - a[1]) / l, s = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy; p[0] -= ux * s * c * 0.66; p[1] -= uy * s * c * 0.66; } }
          if (P.flip !== undefined && P.flip !== 1) { const l = Math.hypot(L.at(-1)[0] - L[0][0], L.at(-1)[1] - L[0][1]) || 1, ux = (L.at(-1)[0] - L[0][0]) / l, uy = (L.at(-1)[1] - L[0][1]) / l, d = -(p[0] - L[0][0]) * uy + (p[1] - L[0][1]) * ux, k = d * (P.flip - 1); p[0] -= uy * k; p[1] += ux * k; }
          if (V.f[i]) turn(p, L[2][0], L[2][1], P.a3 * V.f[i]); if (V.e[i]) { if (P.k2 !== 1) { const ux = Math.cos(b.t2), uy = Math.sin(b.t2), s = mix(cl((p[0] - L[1][0]) * ux + (p[1] - L[1][1]) * uy, 0, b.l2), b.l2, V.f[i]); p[0] += ux * s * (P.k2 - 1); p[1] += uy * s * (P.k2 - 1); } turn(p, L[1][0], L[1][1], P.a2 * V.e[i]); }
          q[0] = p[0] - L[0][0]; q[1] = p[1] - L[0][1]; if (P.k1 !== 1) { const ux = Math.cos(b.t1), uy = Math.sin(b.t1), s = mix(cl(q[0] * ux + q[1] * uy, 0, b.l1), b.l1, V.e[i]); q[0] += ux * s * (P.k1 - 1); q[1] += uy * s * (P.k1 - 1); }
          /* At the shoulder the turn fades from the body into the arm, so the cloth between them stretches and folds. */
          const c = Math.cos(P.sa), s = Math.sin(P.sa), rx = P.S[0] + q[0] * c - q[1] * s, ry = P.S[1] + q[0] * s + q[1] * c; if (w < 0.999) { const m = map(p[0], p[1]); p[0] = mix(m[0], rx, w); p[1] = mix(m[1], ry, w); } else { p[0] = rx; p[1] = ry; } turn(p, P.S[0], P.S[1], P.a1 * w); PX[i] = p[0]; PY[i] = p[1]; continue;
        }
      }
      const m = map(p[0], p[1]); PX[i] = m[0]; PY[i] = m[1];
    }
    for (let i = 0; i < V.n; i++) { const x = PX[i], y = PY[i]; PX[i] = to.a * x + to.c * y + to.e; PY[i] = to.b * x + to.d * y + to.f; }
  }
  function paint(T, N, part, scale, front = 0) { const t = N.tris[part]; if (!t.length) return; const L = T.levels[scale > 0.62 ? 0 : scale > 0.3 ? 1 : 2], k = L.k, { PX, PY, U, W } = N, bx = box.x, by = box.y; /* In a sharp bend a few triangles turn over. They go underneath the ones that did not. */
    for (let turned = front ? 1 : 0; turned >= 0; turned--) for (let i = 0; i < t.length; i += 3) { const a = t[i], b = t[i + 1], c = t[i + 2]; if (front && (((PX[b] - PX[a]) * (PY[c] - PY[a]) - (PX[c] - PX[a]) * (PY[b] - PY[a])) * front < 0) !== !!turned) continue; tri(L, PX[a] - bx, PY[a] - by, PX[b] - bx, PY[b] - by, PX[c] - bx, PY[c] - by, U[a] * k - 0.5, W[a] * k - 0.5, U[b] * k - 0.5, W[b] * k - 0.5, U[c] * k - 0.5, W[c] * k - 0.5); } }

  /* ---------- faces ----------
     e: [how open, lower lid up, slant, smile shape when shut]. m: [open, wide, curve, round, teeth, clenched, wavy, tongue]. */
  const EYES = { open: [1, 0, 0, 0], wide: [1.16, 0, 0, 0], half: [0.5, 0.06, 0, 0], closed: [0, 0, 0, 0], happy: [0, 0.7, 0, 1], angry: [0.8, 0.16, 1, 0], sad: [0.76, 0.06, -1, 0] };
  const MOUTHS = { flat: [0, 0.62, 0.1, 0, 0, 0, 0, 0], smile: [0, 1, 1, 0, 0, 0, 0, 0], sad: [0, 0.8, -0.9, 0, 0, 0, 0, 0], o: [0.52, 0.42, 0, 1, 0, 0, 0, 0.3], laugh: [0.92, 1.1, 0.85, 0, 1, 0, 0, 1], wail: [1, 0.86, -0.35, 0.3, 0.5, 0, 0, 1], grit: [0.3, 0.98, 0, 0, 0, 1, 0, 0], wavy: [0, 0.85, -0.15, 0, 0, 0, 1, 0], talk: [0.12, 0.72, 0.2, 0, 0.5, 0, 0, 0.5], chew: [0.1, 0.6, 0.25, 0, 0, 0, 0, 0] };
  /* The shape a mouth makes for each sound, read from the letters. */
  const SOUND = { a: [0.86, 0.86, 0.1, 0, 0.6, 0, 0, 0.7], e: [0.46, 1.02, 0.35, 0, 0.9, 0, 0, 0.6], i: [0.34, 1.06, 0.4, 0, 0.9, 0, 0, 0.5], o: [0.68, 0.56, 0, 1, 0, 0, 0, 0.4], u: [0.34, 0.4, 0, 1, 0, 0, 0, 0.2], m: [0, 0.68, 0.1, 0, 0, 0, 0, 0], f: [0.14, 0.72, 0.05, 0, 1, 0, 0, 0], l: [0.4, 0.8, 0.2, 0, 0.8, 0, 0, 1], s: [0.18, 0.9, 0.25, 0, 1, 0, 0, 0.2], x: [0.3, 0.76, 0.1, 0.1, 0.5, 0, 0, 0.4] };
  const LETTER = { a: 'a', h: 'a', e: 'e', i: 'i', y: 'i', o: 'o', u: 'u', w: 'u', q: 'u', m: 'm', b: 'm', p: 'm', f: 'f', v: 'f', l: 'l', t: 'l', d: 'l', n: 'l', s: 's', z: 's', c: 's', j: 's', g: 'x', k: 'x', r: 'x', x: 's' }, WORDS = new Map();
  function sounds(text) { if (WORDS.has(text)) return WORDS.get(text); const o = []; for (const w of String(text).toLowerCase().normalize('NFD').replace(/[^\p{L} ]/gu, '').split(/\s+/)) { let last = ''; for (const c of w.replace(/ee|ea/g, 'i').replace(/oo|ou/g, 'u').replace(/th/g, 'l').replace(/sh|ch/g, 's').replace(/ph/g, 'f').replace(/([^aeiou])e$/, '$1')) { const k = LETTER[c] || 'x'; if (k !== last) o.push([k, 'aeiou'.includes(k) ? 1.35 : 0.65]); last = k; } if (o.length) o.push(['_', 0.35]); } let s = 0; const r = o.map(([k, l]) => { s += l; return [k, s]; }); WORDS.set(text, { r, all: s || 1 }); return WORDS.get(text); }
  /* p: how far through the line. open: how loud right now, 0 to 1. */
  function speak(text, p, open) { const { r, all } = sounds(text || 'la la la'), at = cl(p) * all, i = Math.max(0, r.findIndex((q) => q[1] >= at)), s = r[i] || ['x', 1], a = i ? r[i - 1][1] : 0, f = sm((at - a) / Math.max(0.01, s[1] - a) - 0.35), S = (k) => (k === '_' ? MOUTHS.flat : SOUND[k]), A = S(s[0]), B2 = S((r[i + 1] || s)[0]), o = A.map((v, j) => mix(v, B2[j], f)); o[0] *= s[0] === 'm' && f < 0.4 ? 0 : cl(0.3 + open * 1.15, 0, 1.15); return o; }
  const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  /* Blinks come at uneven moments, shut fast and open slower. Now and then there are two. */
  function blink(t, seed) { let c = 0; for (let k = Math.floor(t / 3.1) - 1; k <= Math.floor(t / 3.1); k++) { const at = k * 3.1 + hash(k * 3.7 + seed * 1.9) * 2.3, one = (s) => { const u = t - s; return u < 0 || u > 0.27 ? 0 : u < 0.08 ? sm(u / 0.08) : u < 0.115 ? 1 : 1 - sm((u - 0.115) / 0.155); }; c = Math.max(c, one(at), hash(k * 9.1 + seed) > 0.8 ? one(at + 0.31) : 0); } return c; }

  /* One eye, in the picture's own measures. L is what the character's eye looks like. */
  function eye(x, img, L, e, gx, gy, i, n) {
    if (L.base) e = [e[0] * L.base, e[1], e[2], e[3]];
    const [cx, cy] = L.c, { rx, ry } = L, side = n < 2 ? 0 : i ? 1 : -1, dot = L.kind === 'dot', N = 22, open = cl(e[0], 0, 1.2), shut = 1 - cl(open), big = Math.max(1, open), sx = rx * (dot ? mix(1, 1.18, (big - 1) / 0.16) : big ** 0.45), sy = ry * (dot ? mix(1, 1.18, (big - 1) / 0.16) : big ** 0.6), mx = dot ? gx * rx * 0.42 : 0, my = dot ? gy * ry * 0.3 : 0;
    const line = (u, s) => mix(0.5, -0.3, e[3]) * sy * s, up = (u, s) => { const o = cl(cl(open) + (n < 2 ? -Math.abs(e[2]) * 0.16 * (e[2] > 0 ? 1 : 0.4) : side * u * e[2] * 0.3 - Math.abs(e[2]) * 0.1) * Math.min(1, open * 3)); return mix(line(u, s), -sy * s, o); }, low = (u, s) => mix(sy * s, line(u, s), Math.max(e[1] * (e[3] > 0.5 ? 1 : 0.8), 1 - cl(open / 0.45)));
    x.save(); x.translate(cx + mx, cy + my); if (L.r) x.rotate(L.r * RAD); const pts = (f) => [...Array(N + 1)].map((_, j) => { const u = -Math.cos((Math.PI * j) / N), s = L.n ? (1 - Math.abs(u) ** L.n) ** (1 / L.n) : Math.sqrt(Math.max(0, 1 - u * u)); return [u * sx, f(u, s)]; }), U = pts(up), D = pts(low), trace = (P, on) => P.forEach(([a, b], j) => (j || on ? x.lineTo(a, b) : x.moveTo(a, b)));
    if (L.ring) { const q = L.ring.w; x.beginPath(); x.ellipse(0, 0, sx + q * 0.5, sy + q * 0.5, 0, 0, 7); x.fillStyle = L.lid; x.fill(); x.lineWidth = q; x.strokeStyle = L.ring.c; x.stroke(); }
    /* The closed lid is the character's own skin or fur, rounded with soft light and shade. */
    if (L.kind === 'ball' && shut > 0.02) { const hx = (a) => L.shade + Math.round(a * shut * (L.sh || 0.8)).toString(16).padStart(2, '0'); x.save(); x.scale(sx / sy, 1); x.translate(0, sy * 0.04); let g = x.createRadialGradient(0, 0, sy * 0.45, 0, 0, sy * 1.2); g.addColorStop(0, hx(0)); g.addColorStop(0.62, hx(L.flat ? 0 : 66)); g.addColorStop(0.78, hx(L.flat ? 0 : 46)); g.addColorStop(1, hx(0)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, sy * 1.2, 0, 7); x.fill(); g = x.createRadialGradient(-sy * 0.2, -sy * 0.42, 0, -sy * 0.2, -sy * 0.42, sy * 0.75); g.addColorStop(0, `rgba(255,255,255,${L.flat ? 0 : 0.2 * shut})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, sy * 0.98, 0, 7); x.fill(); x.restore(); }
    if (open > 0.03) {
      x.save(); x.beginPath(); trace(U); trace([...D].reverse(), true); x.closePath(); x.clip(); const [a, b, w, h] = L.ball, z = (L.grow || 1.04); if (dot) { const q = mix(0.55, 1, cl(open)); x.drawImage(img, a, b, w, h, -sx * z, -sy * z * q, sx * 2 * z, sy * 2 * z * q); } else x.drawImage(img, a, b, w, h, -sx * z, -sy * z, sx * 2 * z, sy * 2 * z);
      if (L.iris) { const q = L.iris, r = q.r * (open > 1 ? mix(1, 0.86, (open - 1) / 0.16) : 1), fx = (rx - q.r) * 0.62, fy = (ry - q.r) * 0.6, X = q.c[0] - cx + cl(gx, -1.1, 1.1) * fx, Y = q.c[1] - cy + cl(gy, -1.1, 1.1) * fy, sq = Math.sqrt(1 - (cl(Math.abs(gx)) * 0.36) ** 2), [ia, ib, iw, ih] = q.rect, w2 = (r * iw) / q.r / 2; x.drawImage(img, ia, ib, iw, ih, X - w2 * sq, Y - w2, w2 * 2 * sq, w2 * 2); }
      if (L.kind === 'ball') { x.strokeStyle = 'rgba(30,8,40,.045)'; x.lineCap = x.lineJoin = 'round'; for (let j = 7; j > 0; j--) { x.lineWidth = sy * 0.075 * j; x.beginPath(); trace(U); x.stroke(); } } x.restore();
    }
    const lw = L.lw, edge = cl(shut * 5) * (dot && open > 0.62 ? cl((1 - open) * 8) : 1); if (edge > 0.02) { x.globalAlpha *= edge; x.strokeStyle = L.lash; x.lineCap = x.lineJoin = 'round'; x.lineWidth = lw; if (open <= 0.03) { x.beginPath(); trace(U.slice(1, -1)); x.stroke(); if (L.lashes) { x.lineWidth = lw * 0.6; for (const j of [4, 7, 15, 18]) { const [a, b] = U[j]; x.beginPath(); x.moveTo(a, b); x.lineTo(a * 1.12, b + (e[3] > 0.5 ? -1 : 1) * sy * 0.17); x.stroke(); } } } else { x.beginPath(); trace(U.slice(1, -1)); x.stroke(); if (e[1] > 0.1 && L.kind === 'ball') { x.globalAlpha *= 0.5; x.lineWidth = lw * 0.55; x.beginPath(); trace(D.slice(2, -2)); x.stroke(); } } } x.restore();
  }
  function brow(x, img, b, e, br, ti, i, n) { const side = n < 2 ? 0 : i ? 1 : -1, r = e.ry; x.save(); x.translate(b.c[0], b.c[1] + br * r * (n < 2 ? 0.34 : 0.5) + (n < 2 ? Math.max(0, ti) * r * 0.16 : 0) - Math.abs(ti) * r * 0.05); x.rotate(side * -ti * 0.34 + (n < 2 ? ti * 0.02 : 0)); x.scale(1 + Math.max(0, br) * 0.05, 1 - br * 0.16 - (n < 2 ? Math.max(0, ti) * 0.42 : 0)); x.drawImage(img, ...b.rect, -b.rect[2] / 2, -b.rect[3] / 2, b.rect[2], b.rect[3]); x.restore(); }
  function mouth(x, Q, m, t) {
    const [cx, cy] = Q.at, W = Q.w, soft = Q.style === 'soft', o = cl(m[0], 0, 1.2), hw = W * 0.46 * m[1], N = 26, lw = Q.lw, low = Math.max(0, m[2]) * W * 0.13 + o * W * 0.45, fit = Q.room && low > Q.room ? Q.room / low : 1, y0 = (u) => m[2] * W * (0.13 - 0.29 * u * u) * mix(1, 0.6, m[3]) + m[6] * W * 0.045 * Math.sin(u * 9 + t * 7), s = (u) => (m[5] > 0.5 ? Math.sqrt(1 - u ** 8) : Math.sqrt(Math.max(0, 1 - u * u)) ** mix(0.9, 1, m[3])), P = (f) => [...Array(N + 1)].map((_, j) => { const u = -Math.cos((Math.PI * j) / N); return [u * hw, f(u)]; }), up = P((u) => y0(u) - o * W * mix(0.13, 0.3, m[3]) * s(u)), dn = P((u) => y0(u) + o * W * mix(0.45, 0.34, m[3]) * s(u)).map(([a, b]) => [a, b > 0 ? b * fit : b]), trace = (L, on) => L.forEach(([a, b], j) => (j || on ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.save(); x.translate(cx, cy); if (Q.r) x.rotate(Q.r * RAD); x.lineCap = x.lineJoin = 'round';
    /* On fur or skin with real light, lips press a soft shadow into it. */
    if (soft) { x.strokeStyle = Q.shade; for (const [w, a] of [[0.16, 0.1], [0.1, 0.12], [0.055, 0.16]]) { x.globalAlpha = a; x.lineWidth = W * w; x.beginPath(); trace(dn.map(([a, b]) => [a, b + W * 0.028])); x.stroke(); if (o > 0.05) { x.beginPath(); trace(up); x.stroke(); } } x.globalAlpha = 0.16; x.strokeStyle = Q.light || '#fff'; x.lineWidth = W * 0.035; x.beginPath(); trace(dn.slice(5, -5).map(([a, b]) => [a * 0.9, b + W * 0.085])); x.stroke(); x.globalAlpha = 1; }
    x.strokeStyle = Q.ink; x.lineWidth = lw;
    if (o > 0.045) {
      const shape = () => { x.beginPath(); trace(up); trace([...dn].reverse(), true); x.closePath(); }; const top = Math.min(...up.map((q) => q[1])), bot = Math.max(...dn.map((q) => q[1])); x.save(); shape(); if (soft) { const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#26060f'); g.addColorStop(1, Q.inside); x.fillStyle = g; } else x.fillStyle = Q.inside; x.fill(); x.clip();
      if (m[7] > 0.05 && o > 0.16) { x.fillStyle = Q.tongue; x.beginPath(); x.ellipse(0, bot + W * 0.03, hw * 0.66, (bot - top) * 0.46 * m[7], 0, 0, 7); x.fill(); if (soft) { x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.ellipse(-hw * 0.12, bot - (bot - top) * 0.24 * m[7], hw * 0.26, (bot - top) * 0.07, 0, 0, 7); x.fill(); } }
      if (m[5] > 0.5) { x.fillStyle = Q.teeth; x.fillRect(-hw, top, hw * 2, bot - top); x.lineWidth = lw * 0.5; x.strokeStyle = soft ? 'rgba(60,20,30,.35)' : Q.ink; x.beginPath(); x.moveTo(-hw, (top + bot) / 2); x.lineTo(hw, (top + bot) / 2); for (const u of [-0.5, 0, 0.5]) { x.moveTo(u * hw, top); x.lineTo(u * hw, bot); } x.stroke(); x.strokeStyle = Q.ink; x.lineWidth = lw; }
      else if (m[4] > 0.05 && o > 0.1 && Q.teeth) { const h = Math.min(W * 0.13, (bot - top) * 0.34) * m[4]; x.fillStyle = Q.teeth; x.beginPath(); trace(up); trace([...up].reverse().map(([a, b]) => [a * 0.97, b + h * (1 - 0.35 * (a / hw) ** 2)]), true); x.closePath(); x.fill(); } x.restore(); shape(); x.stroke();
    } else { x.beginPath(); trace(up.slice(1, -1)); x.stroke(); } x.restore();
  }
  /* Which face numbers belong to a pose. The body engine blends them over time, so moods melt into each other. */
  const faceOf = (n) => [...(EYES[n.eyes] || EYES.open), ...(MOUTHS[n.mouth] || MOUTHS.flat)];

  G.JellySkin = { sheet, net, move, paint, begin, finish, eye, brow, mouth, speak, blink, faceOf, near, lens, ready, TEX, get buf() { return { BUF, box }; } };
})(typeof window === 'undefined' ? globalThis : window);
