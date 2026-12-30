'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play } from '@phosphor-icons/react/ssr';
import { calm } from './Film';

// The clip is a real example for the selected base style, never a fabricated preview of the prompt.
export function StylePreview({ selected, choices, onSelect }) {
  const video = useRef(null);
  const [playing, setPlaying] = useState(false);
  const index = choices.findIndex(s => s.id === selected.id);
  const step = n => onSelect(choices[(index + n + choices.length) % choices.length]);
  useEffect(() => {
    const element = video.current;
    if (!calm()) element.play().catch(() => {});
    return () => element.pause();
  }, [selected.example]);
  return <aside className="style-preview" aria-label="Example video">
    <div className="style-frame">
      <video ref={video} key={selected.example} src={`/examples/s/${selected.example}.mp4`}
        poster={`/examples/${selected.example}.webp`} muted playsInline loop preload="none"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button type="button" className="style-play" aria-label={playing ? 'Pause example' : 'Play example'}
        onClick={() => playing ? video.current.pause() : video.current.play().catch(() => {})}>
        {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
      </button>
    </div>
    <div className="style-details">
      <span>Style example</span>
      <strong aria-live="polite">{selected.id === 'free' ? 'Free style' : selected.name}</strong>
      {choices.length > 1 && <div className="style-switch">
        <button type="button" aria-label="Previous style" onClick={() => step(-1)}><ArrowLeft weight="bold" /></button>
        <span className="num">{index + 1} / {choices.length}</span>
        <button type="button" aria-label="Next style" onClick={() => step(1)}><ArrowRight weight="bold" /></button>
      </div>}
    </div>
  </aside>;
}
