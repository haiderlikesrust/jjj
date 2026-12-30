// Lets through drawings only: shapes, colours and our own motion attributes. Anything that could run, load or link is dropped.
import { cleanSolid } from './solid.mjs';
const TAGS = new Set('g path rect circle ellipse line polyline polygon defs linearGradient radialGradient stop clipPath mask pattern text tspan use'.split(' ')), VOID = new Set('path rect circle ellipse line polyline polygon stop use'.split(' '));
const ATTR = new Set('d x y cx cy r rx ry x1 y1 x2 y2 fx fy points width height transform fill fill-opacity fill-rule clip-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-opacity opacity offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod id clip-path mask clipPathUnits maskUnits patternUnits patternTransform font-size font-weight text-anchor letter-spacing href data-x data-y data-r data-s data-sx data-sy data-a data-line data-o'.split(' '));
const lowTag = new Map([...TAGS].map((t) => [t.toLowerCase(), t])), lowAttr = new Map([...ATTR].map((t) => [t.toLowerCase(), t]));
const safe = (k, v) => {
  if (/[<>"\u0000-\u0008]/.test(v) || /&(?!amp;|lt;|gt;|quot;|#\d+;)/.test(v)) return false; if (k === 'href') return /^#[\w-]{1,40}$/.test(v); if (k === 'id') return /^[\w-]{1,40}$/.test(v);
  if (k.startsWith('data-')) return /^[\w\s.,+\-*/%()<>?:]{1,160}$/.test(v); if (/url|script|expression|import|:/i.test(v)) return /^url\(#[\w-]{1,40}\)$/.test(v.trim()) && ['fill', 'stroke', 'clip-path', 'mask'].includes(k); return true;
};
export function cleanSvg(text, max = 40000) {
  let q = String(text || '').slice(0, max * 2).replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, ''); const inner = /<svg[^>]*>([\s\S]*?)(?:<\/svg>|$)/i.exec(q); if (inner) q = inner[1]; const open = [], out = []; let skip = 0, n = 0;
  for (const m of q.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    if (m[5] !== undefined) { if (!skip && ['text', 'tspan'].includes(open.at(-1))) out.push(m[5].replace(/&(?!amp;|lt;|gt;|quot;|#\d+;)/g, '&amp;').replace(/>/g, '&gt;')); continue; }
    const tag = lowTag.get(m[2].toLowerCase()); if (!tag) { if (!m[4] && !VOID.has(m[2])) skip = Math.max(0, skip + (m[1] ? -1 : 1)); continue; } if (skip) continue;
    if (m[1]) { const i = open.lastIndexOf(tag); if (i >= 0) while (open.length > i) out.push(`</${open.pop()}>`); continue; }
    if (++n > 900) break; const at = [...m[3].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [lowAttr.get(a[1].toLowerCase().replace(/^xlink:/, '')), a[2] ?? a[3]]).filter(([k, v]) => k && safe(k, v)).map(([k, v]) => ` ${k}="${v}"`).join('');
    if (m[4] || VOID.has(tag)) out.push(`<${tag}${at}/>`); else { out.push(`<${tag}${at}>`); open.push(tag); }
  }
  while (open.length) out.push(`</${open.pop()}>`); const s = out.join(''); return s.length > max ? '' : s;
}
const HEX = /^#[0-9a-f]{6}$/i, NAME = (v) => String(v || '').toLowerCase().replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 40);
const r2 = (n) => Math.round(n * 10) / 10;
/* The biggest circle or ellipse in a drawing, as [x, y, half width, half height] with its outline. Drawings are measured, because the numbers an AI writes next to them are often a little off. */
const round = (svg) => { let best = null; if (/transform=/.test(svg)) return null; for (const m of svg.matchAll(/<(circle|ellipse)\b([^>]*)>/g)) { const at = (k) => { const q = new RegExp('\\s' + k + '="(-?[\\d.]+)"').exec(m[2]); return q ? +q[1] : 0; }, s = /\sstroke="(?!none)/.test(m[2]) ? (at('stroke-width') || 1) / 2 : 0, rx = (at('r') || at('rx')) + s, ry = (at('r') || at('ry')) + s; if (rx > 2 && ry > 2 && (!best || rx * ry > best[2] * best[3])) best = [at('cx'), at('cy'), rx, ry]; } return best; };
/* A character with a body of its own: any number of eyes, arms and legs. Every number is checked, every drawing cleaned. */
function cleanFree(v) {
  const n = (q, a, b) => { const x = Number(q); if (!Number.isFinite(x)) throw 0; return Math.round(Math.min(b, Math.max(a, x)) * 10) / 10; }, pt = (p) => { if (!Array.isArray(p) || p.length < 2) throw 0; return [n(p[0], 0, 1000), n(p[1], 0, 1000)]; }, some = (L, max, f) => (Array.isArray(L) ? L : []).slice(0, max).map((q) => { try { return f(q); } catch { return null; } }).filter(Boolean), svg = (q, max) => { const s = cleanSvg(q, max); if (!s) throw 0; return s; };
  try {
    const e = { kind: 'person', v: 3, skin: HEX.test(v.skin) ? v.skin : '#F2C9A5', ink: HEX.test(v.ink) ? v.ink : '#241a22', neck: v.neck ? n(v.neck, 80, 900) : null, hip: n(v.hip, 200, 960), cx: n(v.cx ?? 500, 200, 800), half: n(v.half, 30, 450), body: svg(v.body, 24000) };
    e.limbs = some(v.limbs, 14, (b) => { const p = b.p.slice(0, 4).map(pt); if (p.length !== 4 || Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1]) < 20) throw 0; for (let i = 0; i < 3; i++) if (Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) < 4) throw 0; return { kind: b.kind === 'leg' ? 'leg' : 'arm', side: b.side < 0 ? -1 : 1, back: b.back ? 1 : 0, p, r: n(b.r, 4, 130), svg: svg(b.svg, 9000) }; });
    e.loose = some(v.loose, 8, (b) => { const p = b.p.slice(0, 5).map(pt); if (p.length < 2) throw 0; return { kind: ['hair', 'ear', 'tail', 'cloth', 'wing'].includes(b.kind) ? b.kind : 'hair', on: b.on === 'head' ? 'head' : 'body', p, r: n(b.r, 4, 130) }; });
    e.eyes = some(v.eyes, 9, (q) => { const m = round(String(q.svg || '')), near = (a, c, w) => a && c && Math.hypot(a[0] - c[0], a[1] - c[1]) < w; if (near(m, q.c, 60)) q = { ...q, c: [m[0], m[1]], rx: m[2], ry: m[3] }; const i = q.iris && round(String(q.iris.svg || '')); if (near(i, q.iris?.c, 60)) q = { ...q, iris: { ...q.iris, c: [i[0], i[1]], r: Math.max(i[2], i[3]) } }; return { kind: q.kind === 'dot' ? 'dot' : 'ball', c: pt(q.c), rx: n(q.rx, 3, 260), ry: n(q.ry, 3, 260), svg: svg(q.svg, 5000), ...(q.kind !== 'dot' && q.iris ? { iris: { c: pt(q.iris.c), r: n(q.iris.r, 2, 200), svg: svg(q.iris.svg, 4000) } } : {}) }; });
    e.brows = some(v.brows, 9, (q) => { const b = [...pt(q.box), ...pt(q.box.slice(2))]; if (b[2] - b[0] < 4 || b[3] - b[1] < 2) throw 0; return { box: b, svg: svg(q.svg, 3000) }; }); /* One eyebrow over two eyes: the other one was forgotten. */ if (e.brows.length === 1 && e.eyes.length === 2) { const b = e.brows[0], m = r2(e.eyes[0].c[0] + e.eyes[1].c[0]); if (Math.abs((b.box[0] + b.box[2]) - m) > 20) e.brows.push({ box: [n(m - b.box[2], 0, 1000), b.box[1], n(m - b.box[0], 0, 1000), b.box[3]], svg: `<g transform="translate(${m} 0) scale(-1 1)">${b.svg}</g>` }); }
    e.mouth = v.mouth ? { at: pt(v.mouth.at), w: n(v.mouth.w, 12, 400) } : null; return e;
  } catch { return null; }
}
/* Everything one video had drawn for it: places, things and people. */
export function cleanDrawn(d) {
  if (!d || typeof d !== 'object') return null; const o = {}; let size = 0;
  for (const [n, v] of Object.entries(d).slice(0, 30)) {
    const name = NAME(n); if (!name || !v) continue; let e = null; if (v.d3) e = cleanSolid(v); else if (v.kind === 'person' && v.v === 3) e = cleanFree(v); else if (v.kind === 'person') { const p = {}; for (const k of ['head', 'body', 'arm', 'leg']) p[k] = cleanSvg(v[k], 16000); if (p.head && p.body && p.arm && p.leg) e = { kind: 'person', build: v.build === 'tall' ? 'tall' : 'short', skin: HEX.test(v.skin) ? v.skin : '#F2C9A5', ...p }; }
    else { const svg = cleanSvg(v.svg); if (svg) e = { kind: v.kind === 'place' ? 'place' : 'thing', svg }; } if (!e) continue; if (v.what) e.what = String(v.what).replace(/[\u0000-\u001f]+/g, ' ').slice(0, 400); size += JSON.stringify(e).length; if (size > 600000) break; o[name] = e;
  } return Object.keys(o).length ? o : null;
}
export { NAME as drawnName };
