'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, DiceFive, Pause, Play, SpeakerHigh, SpeakerSlash, Sparkle } from '@phosphor-icons/react/ssr';
import { calm, useSeen } from './Film';
import { start } from './api';

const prompts = [
  'A cat and a toaster argue over the last slice of pizza.',
  'A tiny knight takes on a dragon who just wants a snack.',
  'A weather reporter tries to give the forecast on Saturn.',
  'A fox has one last letter to deliver before sunset.',
  'An astronaut teaches the Moon how to play golf.'
];

function Showcase({ films }) {
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const video = useRef(null), stage = useRef(null);
  const current = films[index];
  const neighbour = n => (index + n + films.length) % films.length;
  useSeen(stage, setVisible);
  useEffect(() => setPaused(calm()), []);
  useEffect(() => {
    const v = video.current;
    if (!visible || paused) v.pause();
    else v.play().catch(() => setPlaying(false));
    return () => v.pause();
  }, [index, visible, paused]);
  function toggle() {
    if (playing) {
      video.current.pause();
      setPaused(true);
    } else {
      setPaused(false);
      video.current.play().catch(() => setPlaying(false));
    }
  }
  return <div className="showcase" ref={stage} role="group" aria-label="Featured cartoons">
    <div className="posterFan">
      <Sparkle className="shine shineLeft" weight="fill" aria-hidden />
      <Sparkle className="shine shineRight" weight="fill" aria-hidden />
      {[-1, 1].map(n => {
        const film = films[neighbour(n)];
        return <button key={n} type="button" className={n < 0 ? 'fanSide previous' : 'fanSide next'}
          onClick={() => setIndex(neighbour(n))} aria-label={`Show ${film.name}`}>
          <img src={`/examples/${film.slug}.webp`} alt="" />
          <span>{n < 0 ? <ArrowLeft weight="bold" /> : <ArrowRight weight="bold" />}</span>
        </button>;
      })}
      <div className="fanFront">
        <video key={current.slug} ref={video} src={`/examples/${current.slug}.mp4`}
          poster={`/examples/${current.slug}.webp`} muted={muted} loop playsInline preload="none"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} aria-label={current.name} />
      </div>
    </div>
    <div className="showcaseActions">
      <button type="button" aria-label={playing ? 'Pause cartoon' : 'Play cartoon'} onClick={toggle}>
        {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
      </button>
      <Link className="showcaseTitle" href={`/examples/${current.slug}`} aria-live="polite">
        <span>{current.name}</span><ArrowUpRight weight="bold" />
      </Link>
      <button type="button" aria-label={muted ? 'Unmute cartoon' : 'Mute cartoon'} onClick={() => {
        video.current.muted = !muted;
        setMuted(!muted);
      }}>{muted ? <SpeakerSlash weight="fill" /> : <SpeakerHigh weight="fill" />}</button>
    </div>
  </div>;
}

export function HomeHero({ member, films, credits }) {
  const router = useRouter(), box = useRef(null);
  const [value, setValue] = useState(''), [prompt, setPrompt] = useState(0);
  function submit(e) {
    e.preventDefault();
    start.set({ idea: value.trim() || prompts[0] });
    router.push(member ? '/app/new' : '/signup');
  }
  function suggest() {
    const next = (prompt + 1) % prompts.length;
    setPrompt(next);
    setValue(prompts[next]);
    box.current.focus();
  }
  return <section className="homeIntro">
    <div className="introCopy">
      <h1>Your idea,<br /><span>animated.<svg aria-hidden="true" viewBox="0 0 390 26" fill="none">
        <path d="M5 21 Q147 -6 383 12 Q229 7 110 23" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </svg></span></h1>
      <p>Turn a few words into a 2D or 3D cartoon with voices, music and captions. Edit every scene before you share it.</p>
      <form onSubmit={submit} className="introForm">
        <label htmlFor="idea" className="sr">Your video idea</label>
        <textarea rows={2} maxLength={600} id="idea" ref={box} value={value} placeholder={prompts[0]}
          onChange={e => setValue(e.target.value)} onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }} />
        <div>
          <button className="suggestIdea" type="button" onClick={suggest}><DiceFive size={22} weight="bold" />Surprise me</button>
          <button className="btn red">Start a video <ArrowRight weight="bold" /></button>
        </div>
      </form>
      <div className="introNotes">
        {!member && credits > 0 && <span><Check weight="bold" />{credits} free credits</span>}
        <span><Check weight="bold" />Free editing</span>
        <span><Check weight="bold" />1080p export</span>
      </div>
    </div>
    <Showcase films={films} />
  </section>;
}
