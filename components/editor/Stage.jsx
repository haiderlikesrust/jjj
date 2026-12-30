'use client';
import { useEffect, useRef, useState } from 'react'; import { ArrowsClockwise } from '@phosphor-icons/react/ssr'; import { Film } from '../Film'; import { partName, titleOf } from './kinds';
const rad = (d) => (d * Math.PI) / 180, turn = (x, y, d) => [x * Math.cos(rad(d)) - y * Math.sin(rad(d)), x * Math.sin(rad(d)) + y * Math.cos(rad(d))];
/* The size of what can really be seen in one piece of a scene, before the person moved it. */
function bounds(w) {
  const e = w.firstElementChild; if (!e) return null; if (!/\b(ttl|cap)\b/.test(e.className) && e.dataset.part !== 'title') return e.getBoundingClientRect();
  const it = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), all = [], on = []; for (let n; (n = it.nextNode()); ) { if (!n.data.trim()) continue; const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (!b.width) continue; all.push(b); if (getComputedStyle(n.parentElement).visibility !== 'hidden') on.push(b); }
  const l = on.length ? on : all; if (!l.length) return null; const x = Math.min(...l.map((b) => b.left)), y = Math.min(...l.map((b) => b.top)); return { left: x, top: y, width: Math.max(...l.map((b) => b.right)) - x, height: Math.max(...l.map((b) => b.bottom)) - y };
}
/* The preview, where things are dragged, resized and turned directly. */
export function Stage({ guides, p, shown, film, t, play, sel, setSel, here, layer, adj, begin, onTime, onEnd, onEdit, onFile, at }) {
  const wrap = useRef(null), act = useRef(null), [box, setBox] = useState(null), [guide, setGuide] = useState({}), [drop, setDrop] = useState(false);
  const area = () => wrap.current.getBoundingClientRect(), pt = (e) => { const r = area(); return [((e.clientX - r.left) / r.width) * 1080, ((e.clientY - r.top) / r.width) * 1080]; };
  const base = (i, n) => { const w = film.current?.film?.parts(i)?.[n]; if (!w || w.style.display === 'none') return null; const tr = w.style.transform; w.style.transform = ''; const b = bounds(w); w.style.transform = tr; if (!b) return null; const r = area(), k = r.width / 1080; return { x: (b.left - r.left + b.width / 2) / k, y: (b.top - r.top + b.height / 2) / k, w: b.width / k + 16, h: b.height / k + 16 }; };
  const measure = (s) => {
    if (s.t === 'layer') { const l = p.layers.find((x) => x.id === s.id), n = film.current?.film?.layer(s.id); return l && !l.hidden && n && t >= l.start && t < l.end ? { x: l.x, y: l.y, w: n.offsetWidth, h: n.offsetHeight, r: l.r || 0 } : null; }
    if (s.t === 'part' && s.i === here) { const b = base(s.i, s.n), a = p.scenes[s.i]?.adj?.[s.n]; if (!b) return null; if (!a) return { ...b, r: 0 }; const [x, y] = turn((b.x - a.px) * a.s, (b.y - a.py) * a.s, a.r); return { x: a.px + x + a.x, y: a.py + y + a.y, w: b.w * a.s, h: b.h * a.s, r: a.r }; } return null;
  };
  useEffect(() => { if (play) return setBox(null); const f = () => setBox(measure(sel)); f(); const a = setTimeout(f, 90), b = setTimeout(f, 500); return () => { clearTimeout(a); clearTimeout(b); }; }, [p, t, sel, play]);
  const inside = (b, [x, y]) => { const [dx, dy] = turn(x - b.x, y - b.y, -b.r); return Math.abs(dx) <= b.w / 2 && Math.abs(dy) <= b.h / 2; };
  const find = (q) => { for (const l of [...p.layers].reverse()) { const b = measure({ t: 'layer', id: l.id }); if (b && inside(b, q)) return { t: 'layer', id: l.id }; } const c = Object.keys(film.current?.film?.parts(here) || {}).map((n) => ({ s: { t: 'part', i: here, n }, b: measure({ t: 'part', i: here, n }) })).filter((x) => x.b && inside(x.b, q)).sort((a, b) => a.b.w * a.b.h - b.b.w * b.b.h); return c[0]?.s || { t: 'scene', i: here }; };
  const down = (e) => {
    if (e.button) return; const mode = e.target.dataset?.h, q = pt(e); let s = sel, b = box; if (!mode) { s = find(q); setSel(s); b = measure(s); } if (!b || (s.t !== 'layer' && s.t !== 'part')) return;
    e.preventDefault(); wrap.current.setPointerCapture(e.pointerId); const l = s.t === 'layer' ? p.layers.find((x) => x.id === s.id) : null, c = l ? null : base(s.i, s.n), a = l ? null : p.scenes[s.i].adj?.[s.n] || { x: 0, y: 0, s: 1, r: 0, px: Math.round(c.x), py: Math.round(c.y) };
    act.current = { mode: mode || 'move', s, q, b, l, a, go: false }; begin();
  };
  const moveTo = (e) => {
    const c = act.current; if (!c) return; const q = pt(e), dx = q[0] - c.q[0], dy = q[1] - c.q[1]; if (!c.go && Math.hypot(dx, dy) < 5) return; c.go = true; let o;
    if (c.mode === 'move') { let x = c.b.x + dx, y = c.b.y + dy; const g = {}; if (!e.altKey) { if (Math.abs(x - 540) < 16) { x = 540; g.v = 1; } if (Math.abs(y - 960) < 16) { y = 960; g.h = 1; } } setGuide(g); o = c.l ? { x: Math.round(x), y: Math.round(y) } : { ...c.a, x: Math.round(c.a.x + x - c.b.x), y: Math.round(c.a.y + y - c.b.y) }; }
    else if (c.mode === 'turn') { let r = (Math.atan2(q[1] - c.b.y, q[0] - c.b.x) * 180) / Math.PI + 90; r = ((((r + 180) % 360) + 360) % 360) - 180; if (!e.altKey) for (const x of [0, 90, -90, 180, -180, 45, -45]) if (Math.abs(r - x) < 4) r = x; o = c.l ? { r: Math.round(r) } : { ...c.a, r: Math.round(r) }; }
    else if (c.mode === 'wide') { const [d] = turn(q[0] - c.b.x, q[1] - c.b.y, -c.b.r); o = { w: Math.max(80, Math.round(Math.abs(d) * 2)) }; }
    else { const k = Math.max(0.05, Math.hypot(q[0] - c.b.x, q[1] - c.b.y) / Math.max(1, Math.hypot(c.q[0] - c.b.x, c.q[1] - c.b.y))); o = c.l ? { w: Math.max(30, Math.min(2400, Math.round(c.l.w * k))), ...(c.l.size ? { size: Math.max(20, Math.min(500, Math.round(c.l.size * k))) } : {}) } : { ...c.a, s: Math.round(Math.max(0.1, Math.min(6, c.a.s * k)) * 100) / 100 }; }
    c.l ? layer(c.s.id, o, 'stage') : adj(c.s.i, c.s.n, o, 'stage');
  };
  const up = () => { act.current = null; setGuide({}); };
  const lay = sel.t === 'layer' && p.layers.find((l) => l.id === sel.id), k = '100cqw / 1080', name = sel.t === 'layer' ? (lay?.type === 'text' ? 'Text' : 'Sticker') : sel.t === 'part' ? partName(sel.n) : '';
  return <div className="fitb"><div className={`stg ${drop ? 'drop' : ''}`} ref={wrap} onPointerDown={down} onPointerMove={moveTo} onPointerUp={up} onPointerCancel={up} onDoubleClick={() => onEdit()} onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setDrop(true); } }} onDragLeave={() => setDrop(false)} onDrop={(e) => { e.preventDefault(); setDrop(false); const f = e.dataTransfer.files[0]; f && onFile(f, pt(e)); }}>
    <Film ref={film} project={shown} playing={play} loop={false} onTime={onTime} onEnd={onEnd} at={at} label={`Preview: ${titleOf(p.scenes[here])}`} />
    {guides > 0 && <div aria-hidden="true" className={guides === 1 ? 'safeFrame' : 'thirdsFrame'} />}
    {guide.v && <i className="gd v" />}{guide.h && <i className="gd h" />}
    {box && !play && <div className={`bx ${sel.t}`} style={{ left: `calc(${box.x} * ${k})`, top: `calc(${box.y} * ${k})`, width: `calc(${box.w} * ${k})`, height: `calc(${box.h} * ${k})`, rotate: `${box.r}deg` }}><em style={{ rotate: `${-box.r}deg` }}>{name}</em>{['nw', 'ne', 'se', 'sw'].map((c) => <b key={c} data-h="size" className={c} />)}{lay?.type === 'text' && <><b data-h="wide" className="w e" /><b data-h="wide" className="w l" /></>}<b data-h="turn" className="tn"><ArrowsClockwise weight="bold" size={15} /></b></div>}
  </div></div>;
}
