'use client';
import { useEffect, useImperativeHandle, useRef } from 'react';
import { hydrate } from '@/lib/catalog.mjs'; import { withVoice } from '@/lib/voices.mjs';
let loading, solid; const script = (f) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = `/engine/${f}.js`; s.onload = ok; s.onerror = no; document.head.append(s); });
/* d3: also brings the 3D part, which only videos in 3D need. */
export function loadEngine(d3) {
  loading ||= window.Jelly && window.JellyBody ? Promise.resolve(window.Jelly) : (async () => { for (const f of ['props', 'icons', 'places', 'drawn', 'body', 'skin', 'jelly']) await script(f); return window.Jelly; })();
  return d3 ? loading.then((J) => (window.Jelly3D ? J : (solid ||= script('jelly3d')).then(() => J, (e) => { solid = null; throw e; }))) : loading;
}
/* A small picture of anything that was drawn or modelled for a video. */
const shot = new WeakMap(); export const stillOf = (d) => { if (!d?.d3) return window.JellyDrawn?.still(d); if (!shot.has(d)) shot.set(d, window.Jelly3D?.still(d, 420)); return shot.get(d); };
/* Plays a project live with the same engine that makes the final MP4. */
export function Film({ project, playing = false, loop = true, at = 0, onTime, onEnd, label = 'Video preview', ref, ...rest }) {
  const box = useRef(null), inner = useRef(null), film = useRef(null), time = useRef(at), cb = useRef({}); cb.current = { onTime, onEnd, loop };
  /* Moving things around only patches the film. Anything else draws it again. */
  const { layers, audio, volume, ...core } = project, key = JSON.stringify({ ...core, scenes: core.scenes.map(({ adj, ...s }) => s) }), moved = JSON.stringify([layers, core.scenes.map((s) => s.adj)]), now = useRef(project); now.current = project;
  const seek = (t) => { const f = film.current; time.current = f ? Math.min(Math.max(0, t), f.duration - 0.001) : t; f?.seek(time.current); };
  useImperativeHandle(ref, () => ({ seek, get time() { return time.current; }, get film() { return film.current; } }), []);
  useEffect(() => { const o = new ResizeObserver(([e]) => { if (inner.current) inner.current.style.transform = `scale(${e.contentRect.width / 1080})`; }); o.observe(box.current); return () => o.disconnect(); }, []);
  useEffect(() => { let off = false, f; loadEngine(now.current.dim === '3d').then((J) => { if (off) return; try { f = J.mount(inner.current, hydrate(withVoice(now.current))); } catch (e) { if (now.current.dim !== '3d') throw e; console.error(e); inner.current.innerHTML = '<p class="no3d">This browser can not show 3D right now. Turn on graphics acceleration in its settings, or open the video in another browser.</p>'; return; } film.current = f; seek(time.current); }); return () => { off = true; f?.destroy(); if (film.current === f) film.current = null; }; }, [key]);
  useEffect(() => { film.current?.patch(now.current); }, [moved]);
  useEffect(() => {
    if (!playing) return; let id, last = performance.now();
    const step = (n) => { const d = Math.min(0.1, (n - last) / 1000), f = film.current; last = n; if (f) { let t = time.current + d; if (t >= f.duration) { if (cb.current.loop) t = 0; else { seek(f.duration); if (cb.current.onEnd?.() === true) id = requestAnimationFrame(step); return; } } time.current = t; f.seek(t); cb.current.onTime?.(t); } id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [playing]);
  return <div ref={box} className="film" role="img" aria-label={label} {...rest}><div ref={inner} /></div>;
}
export const calm = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* True while the element is on screen, so off-screen previews do not use power. */
export function useSeen(ref, set) { useEffect(() => { const o = new IntersectionObserver(([e]) => set(e.isIntersecting), { rootMargin: '60px' }); o.observe(ref.current); return () => o.disconnect(); }, []); }
