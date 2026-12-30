'use client';
import { memo, useMemo, useRef, useState } from 'react';
import { ChatCircleDots, DownloadSimple, PencilSimple, Play, Pause, X } from '@phosphor-icons/react/ssr';
import { Film, useSeen } from '../Film';
import { mmss } from '../api';
import { K } from './kinds';
import { scriptText, storyboard, subtitles } from '@/lib/storyboard.mjs';

const Frame = memo(function Frame({ p, scene }) {
  const box = useRef(null);
  const [seen, setSeen] = useState(false);
  useSeen(box, setSeen);
  return <span className="board-frame" ref={box} aria-hidden="true">
    {seen && <Film key={scene.seconds} project={{ ...p, scenes: [{ ...scene, enter: 'cut' }], layers: [], audio: [] }} at={scene.seconds * 0.67} label="" />}
  </span>;
});

function download(text, name, extension) {
  const blob = new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (name.replace(/[\\/:*?"<>|]/g, '').trim() || 'Jellycut') + '.' + extension;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function Storyboard({ p, title, selected, playing, jump, close, writer, busy }) {
  const board = useMemo(() => storyboard(p), [p]);
  const captions = useMemo(() => subtitles(board), [board]);
  return <section className="pan storyboard" aria-label="Storyboard" inert={busy}>
    <div className="row"><h2 className="grow">Storyboard</h2><button className="btn ic pale cls" aria-label="Close storyboard" onClick={close}><X /></button></div>
    <div className="board-files">
      <button onClick={() => download(scriptText(board,title), title, 'txt')}><DownloadSimple />Script</button>
      <button disabled={!captions} title={captions ? 'Download subtitles' : 'Add dialogue or captions first'} onClick={() => download(captions,title,'srt')}><DownloadSimple />Captions</button>
    </div>
    <ol>{board.map((row,i) => {
      const scene = p.scenes[i], active = selected === i, on = playing === i;
      const line = row.title || row.lines[0]?.text || row.action || K[scene.kind].n;
      return <li key={i} className={active ? 'active' : ''}>
        <button className="board-main" aria-pressed={active} aria-label={'Select scene ' + (i+1)} onClick={() => jump(i, 'select')}>
          <Frame p={p} scene={scene} />
          <span className="board-text"><small className="num">{i+1} · {mmss(row.start/1000)} · {scene.seconds}s</small>
            <b>{line}</b>
            {row.lines.length > 0 && <small>{row.lines.length === 1 ? '1 line' : row.lines.length + ' lines'}{p.voices?.on && row.lines.some(l => !l.recorded) ? ' · Missing voice' : ''}</small>}
          </span>
        </button>
        <div className="board-actions">
          <button aria-label={(on ? 'Pause' : 'Play') + ' scene ' + (i+1)} onClick={() => jump(i,on ? 'pause' : 'play')}>{on ? <Pause weight="fill" /> : <Play weight="fill" />}{on ? 'Pause' : 'Play'}</button>
          <button aria-label={'Edit scene ' + (i+1)} onClick={() => jump(i,'edit')}><PencilSimple />Edit</button>
          {writer && <button aria-label={'Ask AI about scene ' + (i+1)} onClick={() => jump(i,'ask')}><ChatCircleDots />Ask</button>}
        </div>
      </li>;
    })}</ol>
  </section>;
}
