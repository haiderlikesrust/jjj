'use client';
import { useEffect, useRef, useState } from 'react'; import { ArrowUUpLeft, ArrowUp, Play, X } from '@phosphor-icons/react/ssr'; import { work } from '../api';
const TRY = ['Make this scene funnier', 'Zoom in on the face at the end', 'Make somebody trip and fall', 'Set it at night in the rain', 'Give the ending a twist', 'Say everything in Spanish', 'Make it shorter and faster', 'Add a character who disagrees'];
/* Changing the video by talking about it. apply puts the new version in and says which scene to look at. */
export function Ask({ id, name, p, at, live, busy, setBusy, apply, undo, show, on, close }) {
  const key = `jelly-chat-${id}`, [log, setLog] = useState([]), [text, setText] = useState(''), [step, setStep] = useState(''), box = useRef(null), end = useRef(null), off = useRef(0);
  useEffect(() => { try { setLog(JSON.parse(localStorage.getItem(key)) || []); } catch {} off.current = Math.floor(Math.random() * TRY.length); }, []);
  useEffect(() => { const l = end.current?.parentElement, m = l && [...l.children].at(-2); if (l && m) l.scrollTop = m.offsetTop - l.offsetTop - 60; }, [log, step]);
  const keep = (l) => { setLog(l); try { localStorage.setItem(key, JSON.stringify(l.slice(-20).map(({ after, ...x }) => x))); } catch {} };
  const send = async (words) => {
    const q = words.trim(); if (busy || q.length < 3) return box.current.focus(); const said = [...log, { me: q, scene: at + 1 }], done = []; let names = []; keep(said); setText(''); setBusy(true); setStep('Reading your video');
    try {
      const r = await work(`/api/videos/${id}/change`, { words: q, project: live.current.p, title: name, at, history: log.filter((x) => x.me).slice(-4).map((x) => x.me) }, (o) => { if (o.step === 'draw') { names = o.names; setStep(`Drawing ${names[0]}`); } else if (o.step === 'cast') setStep('Recording the new lines'); else if (o.step === 'drawn') { done.push(o.name); const left = names.filter((n) => !done.includes(n)); setStep(left.length ? `Drawing ${left[0]}` : 'Putting it in'); } });
      const a = apply(r); keep([...said, { ai: r.reply, notes: r.notes, scene: a.scene + 1, after: a.after }]);
    } catch (e) { keep([...said, { ai: e.message, bad: true }]); setText(q); } setBusy(false); setStep('');
  };
  const ideas = [0, 1, 2, 3].map((i) => TRY[(off.current + log.length + i) % TRY.length]);
  return <section className="pan askp" aria-label="Ask for a change"><div className="row"><h2 className="grow">What should change?</h2><button className="btn ic pale cls" aria-label="Close" onClick={close}><X weight="bold" /></button></div>
    <div className="askl" aria-live="polite">{!log.length && <p className="mid">Say it like you would to a friend. New people, places and moves get drawn for you, and you can always undo.</p>}
      {log.map((m, i) => (m.me ? <p key={i} className="q">{m.me}</p> : <div key={i} className={`a ${m.bad ? 'bad' : ''}`}><p>{m.ai}</p>{(m.notes || []).slice(0, 3).map((n) => <p key={n} className="sm mid">{n}</p>)}{m.after && m.after === p && <div className="row"><button className="btn white s" onClick={() => show(m.scene - 1)}><Play weight="fill" />Watch</button><button className="btn white s" onClick={() => { undo(); keep(log.map((x, n) => (n === i ? { ...x, after: undefined, ai: 'Undone. Your video is back to how it was.', notes: [] } : x))); }}><ArrowUUpLeft weight="bold" />Undo</button></div>}</div>))}
      {busy && <p className="a wt" role="status"><i /><i /><i />{step}</p>}<span ref={end} /></div>
    {on ? <><div className="askt">{!busy && ideas.map((t) => <button key={t} className="chip t" onClick={() => { setText(t); box.current.focus(); }}>{t}</button>)}</div>
      <form className="askf" onSubmit={(e) => { e.preventDefault(); send(text); }}><label className="sr" htmlFor="ask">What should change</label><textarea id="ask" ref={box} rows={3} maxLength={2000} value={text} disabled={busy} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} placeholder="Make the thief trip and drop the coins, then zoom in on his face" /><div className="row"><span className="grow sm mid">Scene {at + 1} is open</span><button className="btn red ic" aria-label="Send" disabled={busy || text.trim().length < 3}><ArrowUp size={20} weight="bold" /></button></div></form></>
      : <p className="mid">Changing with words needs the script writer, which is off right now. The other tabs still work.</p>}</section>;
}
