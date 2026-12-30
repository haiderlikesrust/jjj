// Makes the four original background tracks from scratch (no samples, no licences needed).
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import path from 'node:path';
const SR = 44100, LEN = 64, hz = (n) => 440 * 2 ** ((n - 69) / 12); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const T = {
  bounce: { bpm: 112, ch: [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [55, 59, 62, 65]], arp: [0, 2, 1, 3, 2, 1, 3, 2], pl: 0.26, pad: 0.05, dec: 5.5, drum: 1 },
  warm: { bpm: 66, ch: [[60, 64, 67, 74], [57, 64, 67, 72], [53, 60, 64, 69], [55, 62, 65, 71]], arp: [0, 1, 2, 3, 2, 1, 2, 1], pl: 0.2, pad: 0.11, dec: 1.9, drum: 0 },
  curious: { bpm: 100, ch: [[57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67], [52, 56, 59, 64]], arp: [0, 3, 1, 3, 2, 3, 1, 2], pl: 0.24, pad: 0.04, dec: 7, drum: 0.6 },
  deep: { bpm: 74, ch: [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 58], [40, 47, 52, 56]], arp: [0, 2, 3, 2, 1, 3, 2, 3], pl: 0.13, pad: 0.16, dec: 2.4, drum: 0.35 }
};
mkdirSync('public/music', { recursive: true });
for (const [name, t] of Object.entries(T)) {
  const N = SR * LEN, L = new Float32Array(N), R = new Float32Array(N), beat = 60 / t.bpm, eighth = beat / 2;
  const note = (at, n, vol, dec, pan, soft) => { const s = Math.floor(at * SR), f = hz(n), m = Math.min(N - s, Math.floor((6 / dec) * SR)); for (let i = 0; i < m; i++) { const q = i / SR, e = Math.exp(-q * dec) * Math.min(1, q * 180), w = 6.28318 * f * q, v = (Math.sin(w) + 0.28 * Math.sin(2 * w) * Math.exp(-q * dec) + (soft ? 0 : 0.12 * Math.sin(3 * w) * Math.exp(-q * dec * 2))) * e * vol; L[s + i] += v * (1 - pan); R[s + i] += v * pan; } };
  for (let b = 0, at = 0; at < LEN; b++, at = b * eighth) {
    const bar = Math.floor(b / 8) % t.ch.length, c = t.ch[bar], k = b % 8;
    if (name !== 'warm' || k % 2 === 0 || b % 16 > 9) note(at, c[t.arp[k]] + 12, t.pl * (k % 4 === 0 ? 1 : 0.72), t.dec, 0.35 + ((k * 37) % 30) / 100);
    if (k === 0 || (t.drum === 1 && k === 5)) note(at, c[0] - 12, 0.3, 2.6, 0.5, true);
    if (k === 0) { const s = Math.floor(at * SR), m = Math.min(N - s, Math.floor(beat * 4.3 * SR)); c.forEach((n, j) => { const f = hz(n); for (let i = 0; i < m; i++) { const q = i / SR, e = Math.min(1, q * 1.6) * Math.min(1, (m - i) / SR / 0.5), v = Math.sin(6.28318 * f * q + Math.sin(q * 3 + j) * 0.5) * e * t.pad; L[s + i] += v * (0.4 + j * 0.07); R[s + i] += v * (0.6 - j * 0.07); } }); }
    if (t.drum) { const s = Math.floor(at * SR); if (k % 4 === 0) for (let i = 0; i < SR * 0.18 && s + i < N; i++) { const q = i / SR, v = Math.sin(6.28 * (48 * q + 9 * (1 - Math.exp(-q * 32)))) * Math.exp(-q * 20) * 0.5 * t.drum; L[s + i] += v; R[s + i] += v; } if (k % 2 === 1) { let p = 0; for (let i = 0; i < SR * 0.05 && s + i < N; i++) { const w = rnd(), v = (w - p) * Math.exp((-i / SR) * 90) * 0.06 * t.drum; p = w; L[s + i] += v * 0.8; R[s + i] += v; } } }
  }
  let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); const b = Buffer.alloc(44 + N * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { b.writeInt16LE((L[i] / pk) * 26000, 44 + i * 4); b.writeInt16LE((R[i] / pk) * 26000, 46 + i * 4); }
  const w = path.join(tmpdir(), `jelly-${name}.wav`); writeFileSync(w, b); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-af', 'aecho=0.8:0.6:180|310:0.22|0.13,lowpass=f=7500,loudnorm=I=-18', '-ar', '44100', '-b:a', '128k', `public/music/${name}.mp3`]); rmSync(w);
}
console.log('music ready');
