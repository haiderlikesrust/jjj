'use client';
import { useEffect, useRef, useState } from 'react'; import { Check, Plus } from '@phosphor-icons/react/ssr'; import { calm, loadEngine } from './Film'; import { hydrate } from '@/lib/catalog.mjs';
/* Small habits, so nobody on the stage ever just stands there. */
const LIFE = [[['stands', 3.4], ['looks around', 2.6], ['stands', 4], ['waves', 1.8], ['stands', 3], ['stretches', 2.6]], [['stands', 2.2], ['dances', 3.2], ['stands', 4.6], ['shrugs', 1.4], ['stands', 3.4], ['yawns', 1.9]], [['stands', 4.4], ['thinks', 2.6], ['has an idea', 1.4], ['stands', 3.6], ['claps', 1.6], ['stands', 2.4]], [['stands', 1.4], ['juggles', 3.4], ['stands', 4.2], ['laughs', 1.9], ['stands', 3.2], ['flexes', 1.7]], [['stands', 3], ['hops', 1], ['stands', 4], ['looks around', 2.4], ['stands', 2], ['squats', 2.6], ['stands', 2]]];
/* The cast stands on top of the prompt box: they watch the pointer and what is typed, and a click puts them in the video. */
export function Troupe({ cast, chosen, pick, note }) {
  const box = useRef(null), cv = useRef(null), st = useRef({ x: -1, y: 0, seen: 0, plans: {}, typed: 0 }), [n, setN] = useState(5), who = cast.slice(0, n), key = who.map((c) => c.id).join(); st.current.note = note;
  useEffect(() => { const o = new ResizeObserver(([e]) => { const w = e.contentRect.width; setN(w < 420 ? 3 : w < 700 ? 4 : w < 1100 ? 5 : 6); }); o.observe(box.current); return () => o.disconnect(); }, []);
  useEffect(() => { st.current.typed = performance.now(); }, [note]);
  useEffect(() => { const before = st.current.was || [], s = st.current; for (const id of chosen) if (!before.includes(id)) s.plans[id] = { act: [['jumps', 0.9], ['cheers', 1.7]], from: -1 }; s.was = chosen; }, [chosen]);
  useEffect(() => {
    let off = false, raf, live = true; const s = st.current, c = cv.current, x = c.getContext('2d'), io = new IntersectionObserver(([e]) => { live = e.isIntersecting; }); io.observe(c);
    const move = (e) => { s.x = e.clientX; s.y = e.clientY; s.seen = performance.now(); }; addEventListener('pointermove', move, { passive: true });
    loadEngine().then(async () => {
      const B = window.JellyBody, D = window.JellyDrawn, T0 = performance.now(), M = []; for (const [i, k] of who.entries()) { const q = k.rig ? { src: k.img, rig: k.rig } : k.drawing ? D.person(k.drawing) : hydrate({ character: k.base ? { base: k.base } : null }).character; if (!q?.rig) continue; const p = B.picture(q.src); const wait = [p.ok, ...[...Object.values(q.rig.layers || {}), ...(q.rig.sheets || []).map((z) => z.src), q.rig.look?.src].filter(Boolean).map((u) => B.picture(u).ok)]; M.push({ i, k, rig: q.rig, src: q.src, p, wait, plan: null }); }
      await Promise.all(M.flatMap((m) => m.wait)); if (off) return; let last = 0;
      const plan = (act, len, m) => { const S = B.plan(act, len, { home: 0, own: {} }); S.seed = m.i * 3 + 1; S.leg = 60; S.see = () => m.eye; return S; };
      for (const m of M) { const L = LIFE[m.i % LIFE.length]; m.len = L.reduce((a, q) => a + q[1], 0); m.life = plan(L, m.len, m); m.eye = null; m.slow = [0, 0]; }
      const draw = (now) => {
        if (off) return; raf = requestAnimationFrame(draw); if (!live || document.hidden || now - last < 30) return; last = now; const r = c.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height; if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); const t = (now - T0) / 1000, slot = W / who.length;
        for (const m of M) {
          const X = slot * (m.i + 0.5), size = Math.min(H * 0.86, slot * 0.98), hx = r.left + X, hy = r.top + H - size * 0.72; let g = null; if (now - s.typed < 1600 && s.note) g = [Math.max(-0.7, Math.min(0.7, (r.left + W * 0.25 - hx) / 500)), 0.85]; else if (now - s.seen < 3500) g = [Math.max(-1, Math.min(1, (s.x - hx) / 260)), Math.max(-0.9, Math.min(0.95, (s.y - hy) / 260))];
          m.slow = [0, 1].map((k) => m.slow[k] + ((g ? g[k] : 0) - m.slow[k]) * 0.16); m.eye = g || Math.abs(m.slow[0]) + Math.abs(m.slow[1]) > 0.05 ? [m.slow[0], m.slow[1], 0] : null;
          let S = m.life, u = (t + m.i * 2.7) % m.len; const e = s.plans[m.k.id]; if (e) { if (e.from < 0) { e.from = t; e.S = plan(e.act, e.act.reduce((a, q) => a + q[1], 0), m); } if (t - e.from < e.S.end) { S = e.S; u = t - e.from; } else delete s.plans[m.k.id]; }
          const q = B.pose(m.rig, S, u); x.save(); x.globalAlpha = 0.16; x.fillStyle = '#232046'; x.beginPath(); x.ellipse(X, H - 5, size * 0.22 * (1 - Math.min(0.5, q.y)), 4.5, 0, 0, 7); x.fill(); x.restore(); x.save(); B.draw(x, m.p.i, m.rig, q, { X, Y: H - 6, size, t: t + m.i, hue: +m.k.hue || 0, seed: m.i, key: m.src }); x.restore();
        } if (calm()) cancelAnimationFrame(raf);
      }; raf = requestAnimationFrame(draw); s.poke = (id, act) => { s.plans[id] ||= { act, from: -1 }; };
    });
    return () => { off = true; cancelAnimationFrame(raf); io.disconnect(); removeEventListener('pointermove', move); };
  }, [key]);
  return <div className="trp" ref={box}><canvas ref={cv} aria-hidden="true" /><div className="trb" style={{ gridTemplateColumns: `repeat(${who.length},1fr)` }}>{who.map((c) => { const on = chosen.includes(c.id); return <button type="button" key={c.id} className={on ? 'on' : ''} aria-pressed={on} aria-label={`${on ? 'Take' : 'Put'} ${c.name} ${on ? 'out of' : 'in'} the video`} onPointerEnter={(e) => e.pointerType === 'mouse' && !on && st.current.poke?.(c.id, [['waves', 1.5]])} onClick={() => pick(c.id)}><span>{on ? <Check weight="bold" /> : <Plus weight="bold" />}{c.name.split(' ').slice(0, 2).join(' ')}</span></button>; })}</div></div>;
}
