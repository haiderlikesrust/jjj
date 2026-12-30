// Turns drawings into clean see-through cut-outs that stand on the same floor line.
import sharp from 'sharp';
const N = 640, webp = (s) => s.webp({ quality: 90, alphaQuality: 95 }).toBuffer();
function bounds(px, w, X0, Y0, W, H) { const solid = (x, y) => px[((Y0 + y) * w + X0 + x) * 4 + 3] > 140; let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 2; y < H - 2; y++) { let n = 0; for (let x = 2; x < W - 2; x++) if (solid(x, y)) n++; if (n > 3) { y0 = Math.min(y0, y); y1 = y; } } for (let x = 2; x < W - 2; x++) { let n = 0; for (let y = y0; y <= y1; y++) if (solid(x, y)) n++; if (n > 3) { x0 = Math.min(x0, x); x1 = x; } } return { x0, x1, y0, y1, solid }; }
export async function cutOne(buf) {
  const { data, info } = await sharp(buf, { limitInputPixels: 5e7 }).rotate().resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), w = info.width, h = info.height, hints = []; let clear = 0; for (let i = 3; i < data.length; i += 4) if (data[i] < 30) clear++; let see = clear > (w * h) / 50;
  if (!see) {
    const at = (x, y) => { const i = (y * w + x) * 4; return [data[i], data[i + 1], data[i + 2]]; }, far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]), c = [at(3, 3), at(w - 4, 3), at(3, h - 4), at(w - 4, h - 4), at(w >> 1, 3)], base = c[0];
    if (c.filter((x) => far(x, base) < 60).length >= 4) { const seen = new Uint8Array(w * h), st = []; for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1); while (st.length) { const p = st.pop(); if (seen[p]) continue; seen[p] = 1; const x = p % w, y = (p / w) | 0, d = far(at(x, y), base); if (d > 90) continue; data[p * 4 + 3] = d > 60 ? 110 : 0; if (x) st.push(p - 1); if (x < w - 1) st.push(p + 1); if (y) st.push(p - w); if (y < h - 1) st.push(p + w); } see = true; }
    else hints.push('The background is busy, so it will show in your videos. A plain background is removed for you.');
  }
  const b = bounds(data, w, 0, 0, w, h); if (b.x1 <= b.x0 || b.y1 <= b.y0) throw new Error('We could not find a character in that picture'); const W = b.x1 - b.x0 + 1, H = b.y1 - b.y0 + 1; if (Math.max(W, H) < 420) hints.push('The character is small in this picture and may look soft. Try a bigger one.'); if (see && b.y1 > h - 5) hints.push('The feet touch the bottom edge. If they are cut off, use a picture with the whole body.'); if (W > H * 1.5) hints.push('This looks wide. One character standing up works best.');
  const p = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).extract({ left: b.x0, top: b.y0, width: W, height: H }).resize(N - 10, N - 10, { fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
  return { file: await webp(sharp({ create: { width: N, height: N, channels: 4, background: '#0000' } }).composite([{ input: p.data, left: (N - p.info.width) >> 1, top: N - 6 - p.info.height }])), hints };
}
