'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react/ssr';
import { calm } from './Film';

export function RailControls({ rail, label }) {
  const [edges, setEdges] = useState({ first: true, last: true });
  useEffect(() => {
    const row = rail.current;
    const measure = () => {
      const first = row.scrollLeft < 4;
      const last = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
      setEdges(old => old.first === first && old.last === last ? old : { first, last });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    if (row.firstElementChild) observer.observe(row.firstElementChild);
    row.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', measure);
    };
  }, [rail]);

  if (edges.first && edges.last) return null;
  const scroll = dir => rail.current.scrollBy({
    left: dir * rail.current.clientWidth * 0.8,
    behavior: calm() ? 'auto' : 'smooth'
  });
  return <div className="row ida">
    <button type="button" className="btn ic white" aria-label={`Earlier ${label}`} disabled={edges.first} onClick={() => scroll(-1)}><ArrowLeft size={20} weight="bold" /></button>
    <button type="button" className="btn ic white" aria-label={`More ${label}`} disabled={edges.last} onClick={() => scroll(1)}><ArrowRight size={20} weight="bold" /></button>
  </div>;
}
