'use client';
import { useState } from 'react';
import { Plus, Trash } from '@phosphor-icons/react/ssr';
import { actorOf } from '@/lib/catalog.mjs';
import { CAM, CAM3, r2 } from './kinds';
import { Box, Seg } from './Panels';

const wide = { x:540, y:960, zoom:1, at:0 };
const names = ['Still','Close-up','Slow zoom','Pull back','Track actor'];
function Slider({ label, value, min, max, step=1, suffix='', on }) {
  return <label className="field sm sl"><span>{label}<em>{value}{suffix}</em></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e => on(+e.target.value)} />
  </label>;
}

export function Camera({ scene:s, d3, time, seek, set, commit }) {
  const [target,setTarget] = useState(s.follow ?? 0);
  const cast = s.cast || [], focus = s.follow ?? (cast[target] ? target : 0);
  const from = s.clip?.from || 0, end = r2(from + s.seconds);
  const cursor = r2(Math.max(0,Math.min(time,s.seconds)) + from);
  const keys = s.shots || [];
  const selected = keys.findIndex(q => Math.abs(q.at - cursor) < 0.005);
  const key = keys[selected];
  const actor = cast[focus], size = actor?.size || (cast.length>2 ? 560 : cast.length===2 ? 700 : 900);
  const home = actor?.x ?? (cast.length<=1 ? 540 : cast.length===2 ? [310,780][focus] : 160+760*focus/(cast.length-1));
  const face = { x:Math.round(home), y:Math.round((actor?.y ?? s.floor ?? 1640)-size*0.68), zoom:1.8 };
  const apply = (shots,follow) => {
    const list = shots.map(q => ({ ...q, at:r2(q.at+from) }));
    commit({ shots:list, follow, cam:undefined });
    seek(shots.at(-1).at || s.seconds * 0.65);
  };
  const preset = label => {
    const last = r2(s.seconds*0.9);
    if (label === 'Still') apply([wide]);
    if (label === 'Close-up') apply([{ ...face, at:0 }]);
    if (label === 'Slow zoom') apply([wide,{ ...face, zoom:1.55, at:last, ease:'smooth' }]);
    if (label === 'Pull back') apply([{ ...face, at:0 },{ ...wide, at:last, ease:'smooth' }]);
    if (label === 'Track actor') apply([{ ...face, x:540, zoom:1.45, at:0 }],focus);
  };
  const add = () => {
    const pose = window.JellyBody?.cameraAt(keys,cursor) || wide;
    const next = { ...pose, x:Math.round(pose.x), y:Math.round(pose.y), zoom:r2(pose.zoom), at:cursor, ease:'smooth', quick:undefined };
    commit({ shots:[...keys,next].sort((a,b) => a.at-b.at), cam:undefined });
    seek(cursor-from);
  };
  const change = patch => {
    set({ shots:keys.map((q,i) => selected===i ? { ...q,...patch } : q), cam:undefined });
    seek((patch.at ?? cursor)-from);
  };
  const remove = () => {
    const shots = keys.filter((_,i) => i!==selected);
    commit({ shots:shots.length ? shots : undefined, follow:shots.length ? s.follow : undefined });
    if (shots.length) seek(shots[Math.max(0,selected-1)].at-from);
  };
  const min = Math.max(from,r2((keys[selected-1]?.at ?? -1)+0.01));
  const max = Math.min(end,r2((keys[selected+1]?.at ?? 100)-0.01));
  return <div className="camera">
    <Box n="Camera">
      {cast.length>0 && <label className="cam-subject">Subject<select aria-label="Camera subject" value={focus} onChange={e => {
        const index = Number(e.target.value); setTarget(index);
        if (s.follow != null) commit({ follow:index });
      }}>{cast.map((c,i) => <option key={i} value={i}>{c.name || c.drawn || actorOf(c.base)?.name || 'Actor '+(i+1)}</option>)}</select></label>}
      <div className="chips">{names.map(n => <button className={'chip t'+(n==='Track actor' && s.follow!=null ? ' on' : '')} type="button" key={n} disabled={n==='Track actor' && !cast.length} onClick={() => preset(n)}>{n}</button>)}</div>
      <small className="mid">Presets replace the camera path. {s.follow!=null ? 'Following horizontal movement.' : 'Zoom in to pan.'}</small>
    </Box>
    <div className="cam-keys">
      <Slider label="Scene time" value={r2(cursor-from)} min={0} max={s.seconds} step={0.01} suffix="s" on={seek} />
      <div className="row"><b className="grow">Keyframes · {keys.length}/12</b>
        <button type="button" className="btn s ink" aria-label="Add keyframe" disabled={!!key || keys.length>=12} onClick={add}><Plus />Add</button></div>
      <div className="chips">{keys.map((q,i) => <button type="button" key={i} className={'chip t'+(i===selected?' on':'')} disabled={q.at<from || q.at>end} aria-pressed={selected===i} onClick={() => seek(q.at-from)}>{r2(q.at-from)}s</button>)}</div>
      {!key && <small className="mid">Choose a keyframe to adjust it, or add one at the playhead.</small>}
      {key && <>
        <div className="row"><strong className="grow">Keyframe {selected+1}</strong><button className="btn ic pale" onClick={remove} aria-label="Delete keyframe"><Trash /></button></div>
        {max>min && <Slider label="Keyframe time" min={r2(min-from)} max={r2(max-from)} step={0.01} value={r2(key.at-from)} suffix="s" on={v => change({ at:r2(v+from) })} />}
        <Slider label="Zoom" value={key.zoom} min={1} max={6} step={0.05} suffix="×" on={zoom => change({ zoom })} />
        <Slider label={s.follow!=null ? 'Tracking offset' : 'Horizontal focus'} min={0} max={1080} value={key.x} on={x => change({ x })} />
        <Slider label="Vertical focus" min={0} max={1920} value={key.y} on={y => change({ y })} />
        {d3 && <>
          <Slider label="Orbit" min={-180} max={180} value={key.turn || 0} suffix="°" on={turn => change({ turn })} />
          <Slider label="Tilt" min={-25} max={80} value={key.tilt || 0} suffix="°" on={tilt => change({ tilt })} />
        </>}
        {key.at>from && <Box n="Move into this keyframe"><Seg label="Camera easing" val={key.ease || (key.quick?'quick':'')} map={{ smooth:'Smooth',linear:'Linear',cut:'Cut','':'Ease in',quick:'Quick' }} on={v => change({ ease:v==='quick' ? undefined : v, quick:v==='quick' })} /></Box>}
      </>}
    </div>
    {d3 ? <Box n="3D presets"><div className="chips">{Object.values(CAM3).slice(1).map(([n,f]) => <button key={n} type="button" className="chip t" onClick={() => apply(f(s.seconds))}>{n}</button>)}</div></Box>
      : <Box n="Whole scene motion"><Seg label="Whole scene motion" val={s.cam} map={CAM} on={cam => commit({ cam:cam || undefined })} /></Box>}
  </div>;
}
