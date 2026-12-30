'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown, ArrowUp, ArrowsIn, ArrowsOut, ArrowsOutLineHorizontal, CheckCircle,
  Copy, CornersOut, Eye, EyeSlash, FilmStrip, GridFour, Image as Picture, MagnifyingGlassMinus,
  MagnifyingGlassPlus, Pause, Play, Plus, Repeat, Scissors, Shapes, SkipBack, SkipForward,
  SpeakerHigh, SpeakerSlash, Stack, Sticker, TextT, Trash, X
} from '@phosphor-icons/react/ssr';
import { mmss } from '../api';
import { r2 } from './kinds';

function Tool({ label, icon: Icon, active, onClick, disabled, className = '', children }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled}
    onClick={onClick} className={`cutTool ${className}`}>
    <Icon size={19} weight={active ? 'fill' : 'bold'} />{children}
  </button>;
}

const modeName = ['Off', 'Safe area', 'Thirds'];
export function CanvasTools({ mode, setMode, focus, toggleFocus, here, count, edit, busy, canEdit }) {
  const [menu, setMenu] = useState(false);
  const tools = useRef(null);
  useEffect(() => {
    if (!menu) return;
    const away = e => { if (!tools.current?.contains(e.target)) setMenu(false); };
    const key = e => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setMenu(false);
      tools.current?.querySelector('[aria-label="Preview guides"]')?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      document.removeEventListener('keydown', key, true);
    };
  }, [menu]);
  return <>
    <span className="sceneMeter">Scene {here + 1} <span>/ {count}</span></span>
    <div className="canvasTools" ref={tools}>
      <Tool icon={focus ? ArrowsIn : ArrowsOut} label={focus ? 'Exit focus mode' : 'Focus mode'} onClick={() => { setMenu(false); toggleFocus(); }} />
      <Tool icon={GridFour} label="Preview guides" active={mode !== 0} onClick={() => setMenu(!menu)} />
      {!focus && <button className="mobileEdit" disabled={busy || !canEdit} onClick={() => { setMenu(false); edit(); }}>Edit</button>}
      {menu && <div className="guidePicker" role="group" aria-label="Preview guides">
        <b>Preview guides</b>
        {modeName.map((name, i) => <button key={name} aria-pressed={i === mode} onClick={() => { setMode(i); setMenu(false); }}>
          {name}{i === mode && <CheckCircle size={18} weight="fill" />}</button>)}
        <small>Guides stay out of exports.</small>
        <button className="sr" onClick={() => setMenu(false)}>Close guides</button>
      </div>}
    </div>
  </>;
}

function Timecode({ t, dur, seek, stop }) {
  const [editing, setEditing] = useState(false);
  const time = Math.floor(t * 100 + 1e-7) / 100;
  const finish = input => {
    if (input.validity.valid) seek(input.valueAsNumber);
    setEditing(false);
  };
  if (editing) return <form className="jumpTime" onSubmit={e => {
    e.preventDefault();
    finish(e.currentTarget.elements.seconds);
  }}>
    <input name="seconds" type="number" step=".01" min="0" max={dur} aria-label="Go to seconds"
      required autoFocus defaultValue={time} onFocus={e => e.target.select()} onBlur={e => finish(e.currentTarget)}
      onKeyDown={e => { if (e.key === 'Escape') {
        e.preventDefault();
        e.currentTarget.value = '';
        setEditing(false);
      } }} />s
  </form>;
  return <button className="cutTime" title="Go to time in seconds" aria-label="Go to time" onClick={() => { stop(); setEditing(true); }}>
    {mmss(time)}<span className="subseconds">.{time.toFixed(2).slice(-2)}</span><i> / {mmss(dur)}<span className="subseconds">.{dur.toFixed(2).slice(-2)}</span></i>
  </button>;
}

export function PlaybackBar({ t, dur, seek, stop, play, toggle, repeat, onRepeat, prev, next, first, last,
  mute, onMute, split, copy, drop, busy, z, setZ, fit, minZoom, focus, addScene, part }) {
  return <div className="cutBar">
    <div className="cutGroup transport">
      <Tool label="Previous scene" icon={SkipBack} onClick={prev} disabled={first} />
      <button className="playCut" aria-label={play ? 'Pause' : 'Play'} title="Play or pause (Space)" onClick={toggle}>
        {play ? <Pause weight="fill" /> : <Play weight="fill" />}</button>
      <Tool label="Next scene" icon={SkipForward} onClick={next} disabled={last} />
      <Timecode t={t} dur={dur} seek={seek} stop={stop} />
      <Tool label="Loop playback" icon={Repeat} active={repeat} onClick={onRepeat} />
      <Tool label={mute ? 'Sound on' : 'Sound off'} icon={mute ? SpeakerSlash : SpeakerHigh} onClick={onMute} />
    </div>
    {!focus && <div className="cutGroup cutActions">
      <Tool label="Split at playhead" icon={Scissors} onClick={split} disabled={busy}><span>Split</span></Tool>
      <Tool label={part ? 'Duplicate scene' : 'Duplicate selection'} icon={Copy} onClick={copy} disabled={busy}><span>Duplicate</span></Tool>
      <Tool label={part ? 'Hide piece' : 'Delete selection'} icon={part ? EyeSlash : Trash} onClick={drop} disabled={busy} />
      <Tool label="Add scene" icon={Plus} onClick={addScene} disabled={busy} className="plusScene"><span>Scene</span></Tool>
    </div>}
    {!focus && <div className="cutGroup cutZoom">
      <Tool label="Zoom out" icon={MagnifyingGlassMinus} disabled={z <= minZoom} onClick={() => setZ(Math.max(minZoom, z / 1.3))} />
      <input type="range" aria-label="Timeline zoom" min={Math.log(minZoom)} max={Math.log(260)} step="any" value={Math.log(z)} onChange={e => setZ(Math.exp(+e.target.value))} />
      <Tool label="Zoom in" icon={MagnifyingGlassPlus} disabled={z >= 260} onClick={() => setZ(Math.min(260, z * 1.3))} />
      <Tool label="Fit timeline" icon={ArrowsOutLineHorizontal} onClick={fit} />
    </div>}
  </div>;
}

const kinds = { text: TextT, image: Picture, shape: Shapes, prop: Sticker };
export function Layers({ p, here, starts, sel, choose, order, layer, close, open, busy }) {
  const [local, setLocal] = useState(false);
  const start = starts[here], end = r2(start + p.scenes[here].seconds);
  const layers = [...p.layers].reverse().filter(l => !local || (l.start < end && l.end > start));
  return <section className="pan layerPane" aria-label="Layers" inert={busy}>
    <div className="row"><h2 className="grow">Layers</h2><button className="btn ic pale cls" aria-label="Close layers" onClick={close}><X /></button></div>
    <div className="tabs">
      {[false, true].map(current => <button key={String(current)} className={local === current ? 'on' : ''} aria-pressed={local === current}
        onClick={() => setLocal(current)}>{current ? 'This scene' : 'All layers'}</button>)}
    </div>
    {!layers.length && <div className="noLayers"><Stack size={34} weight="duotone" />
      <b>{local ? 'No overlays here' : 'Add your first layer'}</b>
      <p>Text, pictures, stickers and shapes appear above the scene.</p>
      <button className="btn ink s" onClick={() => open('text')}>Add text</button>
      <button className="btn pale s" onClick={() => open('add')}>Add artwork</button>
    </div>}
    {layers.map(l => {
      const i = p.layers.indexOf(l), selected = sel.t === 'layer' && sel.id === l.id;
      const Icon = kinds[l.type], name = l.text || l.prop || l.shape || (l.type === 'image' ? 'Picture' : 'Text');
      return <div key={l.id} className={`stackItem ${selected ? 'selected' : ''}`}>
        <div>
          <button className="layerSelect" aria-pressed={selected} onClick={() => choose(l)}>
            <Icon size={20} /><span><b className="cut">{name}</b><small>{l.start}s – {l.end}s{l.hidden ? ' · Hidden' : ''}</small></span>
          </button>
          <Tool label={`${l.hidden ? 'Show' : 'Hide'} ${name}`} icon={l.hidden ? EyeSlash : Eye} onClick={() => layer(l.id, { hidden: !l.hidden })} />
        </div>
        {selected && <div className="stackActions">
          <Tool label="Raise layer" icon={ArrowUp} disabled={i === p.layers.length - 1} onClick={() => order(l.id, 1)} />
          <Tool label="Lower layer" icon={ArrowDown} disabled={!i} onClick={() => order(l.id, -1)} />
          <Tool label="Centre on canvas" icon={CornersOut} onClick={() => layer(l.id, { x: 540, y: 960 })} />
          <Tool label="Match scene duration" icon={FilmStrip} onClick={() => layer(l.id, { start, end })} />
        </div>}
      </div>;
    })}
    {layers.length > 0 && <p className="mid sm">Top layers appear in front. Hidden layers also stay hidden in exports.</p>}
  </section>;
}

export function ExportReview({ name, credits, cost, watermark, dur, count, max, close, confirm, saving, error }) {
  const modal = useRef(null);
  useEffect(() => { modal.current.showModal(); }, []);
  const long = dur > max, short = credits < cost;
  return <dialog ref={modal} className="exportReview" aria-label="Review export" onCancel={e => { e.preventDefault(); if (!saving) close(); }}>
    <div className="row"><h2 className="grow">Export video</h2><button className="btn pale ic" aria-label="Close export" onClick={close} disabled={saving}><X /></button></div>
    <div className="exportInfo"><b>{name || 'Untitled video'}</b><span>{count} scene{count === 1 ? '' : 's'} · {dur}s · Vertical MP4</span></div>
    <dl>
      <div><dt>Resolution</dt><dd>1080 × 1920</dd></div>
      <div><dt>Watermark</dt><dd>{watermark ? 'Included' : 'Off'}</dd></div>
      <div><dt>Balance</dt><dd>{credits} credits</dd></div>
      <div><dt>Export cost</dt><dd>{cost ? cost + (cost === 1 ? ' credit' : ' credits') : 'Free'}</dd></div>
      {!short && <div><dt>After export</dt><dd>{credits - cost} credits</dd></div>}
    </dl>
    {error && <p role="alert" className="err">{error}</p>}
    {long ? <p className="err">Trim the video to {max} seconds or less.</p> : short ?
      <Link className="btn ink" href="/app/billing">Get more credits</Link> :
      <button className="btn red" disabled={saving} onClick={confirm}>{saving ? 'Preparing…' : 'Confirm export'}</button>}
    <button className="btn pale" disabled={saving} onClick={close}>Keep editing</button>
  </dialog>;
}
