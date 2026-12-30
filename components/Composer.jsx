'use client';
import { useEffect, useMemo, useRef, useState } from 'react'; import { useRouter } from 'next/navigation'; import { FORMATS } from '@/lib/formats.js'; import Link from 'next/link'; import { Plus, Waveform, Sparkle, Lightbulb, CaretDown, ArrowRight, ArrowUUpLeft, Check, MagicWand, MaskHappy, PaintBrush, Timer, ChatCircleDots, SpeakerHigh, SpeakerSlash, X } from '@phosphor-icons/react/ssr';
import { ScriptReview } from './ScriptReview';
import { StylePreview } from './StylePreview';
import { exportCost } from '@/lib/timing.mjs';
import { call, start, work } from './api'; import { loadEngine, stillOf } from './Film'; import { Troupe } from './Troupe'; import { STYLES, CHARACTERS } from '@/lib/catalog.mjs';
export const faces = (mine) => [...CHARACTERS.map((c) => ({ id: `lib:${c.id}`, name: c.name, img: c.poses.idle, hue: 0, base: c.id })), ...mine.map((c) => ({ id: c.id, name: c.name, img: c.poses?.idle || c.src || `/art/characters/${c.base}/idle.webp`, hue: c.hue, base: c.base, src: c.src, poses: c.poses, drawing: c.drawing, rig: c.rig, about: c.about, mine: true }))];
const PARTS = [['who', 'Who', 'A clumsy wizard '], ['where', 'Where', 'It happens in '], ['does', 'What happens', 'Suddenly, '], ['says', 'What they say', 'Someone says "'], ['feels', 'Feeling', 'The mood is ']];
const LOOKS = ['Claymation with fingerprints', 'Neon 80s poster', 'Ink and watercolour', 'Paper cut-outs with shadows', 'Black and white horror film', 'A child\'s crayon drawing', 'Old printed comic', 'Cozy knitted wool'];
const LOOKS3 = ['Shiny vinyl toys', 'Claymation with fingerprints', 'Cozy felt and wool', 'Carved wooden toys', 'Low poly, sharp edges', 'Glossy candy and jelly', 'Neon city at night', 'Dark and spooky, one lamp'];
const TONES = [['friendly', 'Friendly'], ['funny', 'Funny'], ['serious', 'Serious'], ['spicy', 'Spicy 18+']], HINT = ['A burnt out wizard works in an office. His boss is a tiny dragon in a tie…', 'Why do cats knock things off tables? Explain it as a heist film.', 'My grandma fights a vending machine and wins. She says "I told you so."', 'A snail delivers pizza. The pizza is still hot, but the customer is now 80.'];
/* Cuts the text into marked and plain pieces. Speech is always found here, the rest comes from the helper. */
function pieces(text, found) {
  const tag = new Array(text.length).fill(''), low = text.toLowerCase(), put = (a, b, k) => { for (let i = a; i < b; i++) if (!tag[i]) tag[i] = k; };
  for (const m of text.matchAll(/["“][^"”\n]+["”]?/g)) put(m.index, m.index + m[0].length, 'says'); for (const k of ['look', 'feels', 'who', 'where', 'does']) for (const w of [...(found[k] || [])].sort((a, b) => b.length - a.length)) { const q = w.toLowerCase(); for (let i = low.indexOf(q); i >= 0; i = low.indexOf(q, i + q.length)) if (!/\p{L}/u.test(low[i - 1] || ' ') && !/\p{L}/u.test(low[i + q.length] || ' ')) put(i, i + q.length, k); }
  const out = []; for (let i = 0; i < text.length; ) { let j = i; while (j < text.length && tag[j] === tag[i]) j++; out.push([text.slice(i, j), tag[i]]); i = j; } return out;
}
/* While a video is being made: every drawing lands on the table the moment it is finished. */
function Making({ made, idea, d3, voice, reviewing }) {
  const dialog = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let active = true;
    loadEngine(d3).then(() => active && setReady(true)).catch(() => {});
    return () => { active = false; el.close(); document.body.style.overflow = previous; };
  }, [d3]);
  const n = made.names.length, count = made.done.length;
  const stages = reviewing ? ['Write script', 'Review'] : ['Story', d3 ? 'Models' : 'Artwork', ...(voice ? ['Voices'] : []), 'Editor'];
  const current = made.complete ? stages.length - 1 : made.talk ? 2 : made.planned ? 1 : 0;
  const [spoken, lines] = made.talk || [0, 0];
  const progress = current === 1 ? count / (n || 1) : current === 2 && lines ? spoken / lines : 0;
  const status = made.complete ? 'Opening the editor' : made.talk ?
    (spoken === lines ? 'Timing the scenes' : 'Recording line ' + (spoken + 1) + ' of ' + lines) :
    made.planned ? (n && count < n ? (d3 ? 'Modelling ' : 'Drawing ') + (count + 1) + ' of ' + n : 'Setting the scenes') : 'Writing the story';
  return <dialog className="mkg" ref={dialog} aria-label="Creating your video" onCancel={e => e.preventDefault()}>
    <div className="mkgt">
      <span className="tag" role="status">{status}</span>
      <h1>{made.title || (reviewing ? 'Drafting your script' : 'Building your cartoon')}</h1>
      <p>{made.planned ? (made.names.filter(x => !made.done.includes(x)).slice(0, 3).join(' · ') || 'Keep this tab open until your video is ready.') : '“' + idea.slice(0, 150) + (idea.length > 150 ? '…' : '') + '”'}</p>
      <div className="mkbar" aria-hidden="true"><i style={{ width: (made.complete ? 100 : 100 * (current + progress) / stages.length) + '%' }} /></div>
      <ol className="make-steps">{stages.map((stage,i) =>
        <li key={stage} aria-current={i === current ? 'step' : undefined} className={i < current ? 'done' : ''}>
          {i < current ? <Check weight="bold" /> : <span>{i+1}</span>}{stage}
        </li>)}</ol>
    </div>
    <div className="mkgb">
      {ready && made.list.slice(-6).map((d,i) => <figure key={d.name} className={d.drawing.kind} style={{ '--r': ((i*37)%9-4)+'deg' }}><img src={stillOf(d.drawing)} alt={d.name} /></figure>)}
      {(!ready || !made.list.length) && <div className="make-cast" aria-hidden="true">
        {['fox','cat','robot'].map(id => <img key={id} src={'/art/characters/'+id+'/happy.webp'} alt="" />)}
      </div>}
    </div>
  </dialog>;
}
export function Composer({ me, mine, off = {}, max, per45, writer, prefs, full, stage, seed, after }) {
  const [draft, setDraft] = useState(null);
  const r = useRouter(), all = useMemo(() => faces(mine), [mine]), available = STYLES.filter(s => off[s.id] !== false), styles = available.filter(s => !s.dim), can3 = off['3d'] !== false, spicy = me.spicy;
  const [idea, setIdea] = useState(''), [found, setFound] = useState({}), [before, setBefore] = useState(null), [open, setOpen] = useState(''), [cast, setCast] = useState(() => (all.some((c) => c.id === prefs.character) ? [prefs.character] : [])), [style, setStyle] = useState(styles.some((s) => s.id === prefs.style) || (can3 && prefs.style === '3d') ? prefs.style : available[0]?.id || 'free'), [look, setLook] = useState(''), [colour, setColour] = useState(''), [sec, setSec] = useState(Math.max(10, Math.min(max, after?.seconds || prefs.seconds))), [tone, setTone] = useState(prefs.tone === 'spicy' && !spicy ? 'friendly' : prefs.tone), [manner, setManner] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [made, setMade] = useState(null), [talk, setTalk] = useState(true), [effects, setEffects] = useState(true), [hint, setHint] = useState(0);
  const box = useRef(null), back = useRef(null), asked = useRef(''), parts = useMemo(() => pieces(idea, found), [idea, found]), has = new Set(parts.map((x) => x[1]).filter(Boolean)), st = STYLES.find((s) => s.id === style), d3 = after ? after.d3 : style === '3d', cost = exportCost(sec, per45), chosen = cast.map((id) => all.find((c) => c.id === id)).filter(Boolean);
  useEffect(() => { const s = start.take(); if (s?.example) open1({ example: s.example }); else if (s?.idea) { stage?.expand(); setIdea(s.idea); } const t = setInterval(() => setHint((x) => (x + 1) % HINT.length), 5000); return () => clearInterval(t); }, []);
  useEffect(() => { if (stage && !stage.open) return; const e = box.current; e.style.height = 'auto'; e.style.height = Math.min(e.scrollHeight, innerHeight * 0.52) + 'px'; if (back.current) back.current.scrollTop = e.scrollTop; }, [idea, stage?.open]);
  useEffect(() => { const q = idea.trim(); if (!writer || q.length < 12 || q === asked.current) return; const t = setTimeout(() => { asked.current = q; call('/api/mark', 'POST', { idea: q }).then((x) => x.who && asked.current === q && setFound(x)).catch(() => {}); }, 900); return () => clearTimeout(t); }, [idea, writer]);
  useEffect(() => { if (!seed) return; setIdea(seed.idea); setErr(''); setCast(seed.cast || []); setBefore(null); const e = box.current; e.focus({ preventScroll: true }); e.closest('.mkbox')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [seed]);
  const troupe = useMemo(() => [...all.filter((c) => c.mine && (c.rig || c.drawing || (c.base && !c.src))), ...all.filter((c) => !c.mine)], [all]);
  const selectStyle = s => {
    setStyle(s.id);
    setLook('');
    setOpen('');
  };
  const open1 = async (body) => { setErr(''); setBusy('Opening…'); try { r.push(`/app/video/${(await call('/api/videos', 'POST', body)).id}`); } catch (e) { setErr(e.message); setBusy(''); } };
  const go = async (e, approval) => {
    e?.preventDefault(); if (busy) return; if (!after && !available.length) return setErr('Video creation is paused. Try again later.'); if (idea.trim().length < 3) { setErr('Write a few words first. One line is enough.'); return box.current.focus(); } setErr(''); setBusy(approval ? 'Making…' : 'Writing…'); const m = { title: approval?.review.title || '', names: [], done: [], list: [], planned: !!approval }; setMade(m);
    try {
      const x = await work('/api/videos', approval || { idea, style, characters: cast, seconds: sec, tone, manner, look, colour, voices: talk, effects, ...(after ? { after: after.id } : {}) }, (o) => { if (o.step === 'draw') Object.assign(m, { title: o.title, planned: true, names: o.names }); else if (o.step === 'drawn') { m.done = [...m.done, o.name]; if (o.drawing) m.list = [...m.list, o]; } else if (o.step === 'cast') m.talk = [0, o.count]; else if (o.step === 'said') m.talk = [o.n, o.of]; else return; setMade({ ...m }); });
      if (x.draft) { setDraft(x); setBusy(''); setMade(null); return; }
      setDraft(null);
      setMade({ ...m, complete: true });
      const notes = [...new Set([...(x.topic ? ['The script writer is off. Add the facts to the scenes.'] : []), ...(x.notes || []), ...(x.misses?.length ? ['Check these actions in the preview — ' + x.misses.join(', ')] : [])])];
      try { sessionStorage.setItem('jelly-note', JSON.stringify({ id: x.id, notes })); } catch {}
      r.push(`/app/video/${x.id}`);
    } catch (x) { setErr(x.message); setBusy(''); setMade(null); }
  };
  const better = async () => { if (idea.trim().length < 3) { setErr('Write a few words first, then I can improve them.'); return box.current.focus(); } setErr(''); setBusy('improve'); try { const x = await call('/api/improve', 'POST', { idea, names: chosen.map((c) => c.name) }); setBefore(idea); setIdea(x.idea); } catch (e) { setErr(e.message); } setBusy(''); };
  const add = (text) => { const t = idea.trim(), n = (t ? t + (/[.!?…"”]$/.test(t) ? ' ' : '. ') : '') + text; setIdea(n); setTimeout(() => { box.current.focus(); box.current.setSelectionRange(n.length, n.length); }, 0); };
  const pick = (id) => setCast((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < 5 ? [...c, id] : c)), pill = (k, I, children) => <button type="button" className={`pil ${open === k ? 'on' : ''}`} aria-expanded={open === k} onClick={() => setOpen(open === k ? '' : k)}><I size={19} weight="bold" />{children}</button>;
  return <>{draft && !made && <ScriptReview draft={draft} change={setDraft} approve={() => go(null,draft)} back={() => { setDraft(null); setErr(''); }} writer={writer} talk={talk} per45={per45} error={err} />}{made && <Making made={made} reviewing={!draft && !made.complete} idea={idea} d3={d3} voice={writer && talk} />}{stage && <Troupe cast={troupe} chosen={cast} pick={id => { stage.expand(); pick(id); }} note={idea} />}<div id={stage ? 'studio-composer' : undefined} hidden={stage && !stage.open} className={full && !after && available.length ? 'creation-grid' : 'creation-alone'}><form className={`cmp ${full ? 'full' : ''}`} onSubmit={go}>
    <div className="compose-heading">
      <label htmlFor="idea"><Sparkle weight="fill" />Your idea</label>
      {!after && can3 && styles.length > 0 && <div className="dim" role="group" aria-label="Animation">
        {[['2D', styles[0]], ['3D', STYLES.find(s => s.id === '3d')]].map(([label,s]) => <button key={label} type="button" className={!!s.dim === d3 ? 'on' : ''} aria-pressed={!!s.dim === d3} onClick={() => { if (!!s.dim !== d3) selectStyle(s); }}>{label}</button>)}
      </div>}
    </div>
    <div className="cmt"><div className="hl" ref={back} aria-hidden="true">{parts.map(([t, k], i) => (k ? <mark key={i} className={k}>{t}</mark> : t))}{'\n'}</div><textarea id="idea" ref={box} rows={3} maxLength={6000} value={idea} onChange={(e) => { setIdea(e.target.value); setErr(''); }} onScroll={(e) => { back.current.scrollTop = e.target.scrollTop; }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } }} placeholder={after ? 'They open a restaurant. The first guest is a food critic…' : HINT[hint]} spellCheck={false} /></div>
    {full && !after && !idea.trim() && <details className="storyStarters">
      <summary><Lightbulb size={18} weight="duotone" />Try a story starter <CaretDown weight="bold" /></summary>
      <div className="fmts" role="group" aria-label="Story starters">
        <div>{FORMATS.map(x => <button type="button" key={x.name} style={{ background: `var(--${x.tint})` }}
          onClick={() => { setIdea(x.idea); setBefore(''); setErr(''); box.current.focus(); }}>{x.name}</button>)}</div>
      </div>
    </details>}
    <div className="lgd">{PARTS.map(([k, n, t]) => <button type="button" key={k} className={`lg ${k} ${has.has(k) ? 'in' : ''}`} aria-label={has.has(k) ? `${n}: found in your text` : `Add: ${n}`} onClick={() => !has.has(k) && add(t)}>{has.has(k) && <Check size={14} weight="bold" />}{n}</button>)}<span className="grow" />{before !== null && <button type="button" className="btn s" onClick={() => { setIdea(before); setBefore(null); }}><ArrowUUpLeft weight="bold" />Undo</button>}{writer && <button type="button" className="btn s imp" disabled={!!busy} title={writer ? 'Adds the missing details to your idea' : 'Needs the script writer'} onClick={better}><MagicWand weight="fill" />{busy === 'improve' ? 'Improving…' : 'Improve'}</button>}</div>
    <div className="cmo"><div className="pils">{pill('who', MaskHappy, <>{after && !chosen.length ? 'Same cast' : chosen.length ? <span className="fcs">{chosen.map((c) => <img key={c.id} src={c.img} alt={c.name} />)}</span> : 'Cast'}</>)}{!after && pill('look', PaintBrush, <><span className="cut">{look || (style === 'free' || d3 ? 'Art style' : st.name)}</span>{colour && <i className="dot" style={{ background: colour }} />}</>)}{pill('tone', ChatCircleDots, <><span className="cut">{manner || TONES.find((x) => x[0] === tone)[1]}</span></>)}{pill('len', Timer, <>{sec}s</>)}{writer && <button type="button" className={full ? "pil audioPill" : "pil"} aria-pressed={talk} onClick={() => setTalk(!talk)}>{talk ? <SpeakerHigh size={19} weight="bold" /> : <SpeakerSlash size={19} weight="bold" />}{full ? 'Voices' : talk ? 'Voices on' : 'No voices'}</button>}<button type="button" className={full ? "pil audioPill" : "pil"} aria-pressed={effects} title="Add sound effects to the action" onClick={() => setEffects(!effects)}><Waveform size={19} weight="bold" />{full ? 'Sound FX' : effects ? 'Sound FX on' : 'Sound FX off'}</button></div></div>
    {err && <p className="err" role="alert">{err}</p>}
    {open === 'who' && <div className="cpn"><p>{after ? 'Everybody from the last episode is here already. Pick somebody to join them.' : chosen.length ? `${chosen.map((c) => c.name).join(', ')} will be in it.` : 'New characters are drawn for every story. Or pick up to five who must be in it.'}</p><div className="fgr">{all.map((c) => <button type="button" key={c.id} className={cast.includes(c.id) ? 'on' : ''} aria-pressed={cast.includes(c.id)} onClick={() => pick(c.id)}><img src={c.img} alt="" loading="lazy" style={{ filter: c.hue ? `hue-rotate(${c.hue}deg)` : undefined }} /><span className="cut">{c.name}</span></button>)}<Link href="/app/characters/make" className="fnew"><b>+</b><span>Make one</span></Link></div></div>}
    {open === 'look' && <div className="cpn"><label className="field"><span>Describe the look in your own words</span><input className="inp" value={look} maxLength={600} onChange={(e) => setLook(e.target.value)} placeholder="Leave empty and the look will fit the story" /></label><div className="chips">{(d3 ? LOOKS3 : LOOKS).map((x) => <button type="button" key={x} className={`chip t ${look === x ? 'on' : ''}`} onClick={() => setLook(look === x ? '' : x)}>{x}</button>)}</div>
      <div className="row clr"><span className="lbl">Main colour</span><button type="button" className={`chip t ${colour ? '' : 'on'}`} onClick={() => setColour('')}>Any</button>{['#FF6B5E', '#FFC53D', '#2FBF8F', '#3E8BFF', '#8B5CF6', '#232046'].map((c) => <button type="button" key={c} className={`sw ${colour === c ? 'on' : ''}`} style={{ background: c }} aria-label={`Colour ${c}`} aria-pressed={colour === c} onClick={() => setColour(c)} />)}<label className="sw own"><input type="color" aria-label="Your own colour" value={colour || '#8B5CF6'} onChange={(e) => setColour(e.target.value)} /></label></div>
      {!d3 && <><span className="lbl">Or start from a ready style</span><div className="stl">{styles.map((s) => <button type="button" key={s.id} className={s.id === style ? 'on' : ''} aria-pressed={s.id === style} onClick={() => selectStyle(s)}>{s.id === 'free' ? <span className="any">Any</span> : <img src={`/examples/${s.example}.webp`} alt="" loading="lazy" />}<span>{s.id === 'free' ? 'No style' : s.name}</span></button>)}</div></>}</div>}
    {open === 'tone' && <div className="cpn"><div className="chips">{TONES.map(([k, n]) => <button type="button" key={k} disabled={k === 'spicy' && !spicy} className={`chip ${tone === k && !manner ? 'on' : ''}`} aria-pressed={tone === k && !manner} onClick={() => { setTone(k); setManner(''); }}>{n}</button>)}</div>{!spicy && <p className="sm">Spicy is rude, sweary comedy. It is part of the <Link className="ul" href="/app/billing">Creator and Pro plans</Link>.</p>}<label className="field"><span>Or in your own words</span><input className="inp" value={manner} maxLength={200} onChange={(e) => setManner(e.target.value)} placeholder="Like a nature documentary that is losing its patience" /></label></div>}
    {open === 'len' && <div className="cpn"><label className="field"><span>About {sec} seconds</span><input type="range" min={10} max={max} step={5} value={sec} onChange={(e) => setSec(+e.target.value)} /></label></div>}
    <div className="generate-row">
      <div className="estimate">
        <strong>{me.role === 'admin' ? 'Free export' : 'Estimated export · ' + cost + (cost === 1 ? ' credit' : ' credits')}</strong>
        <span>{writer ? 'Review and edit your script for free' : 'Local mode · Review before creating'}</span>
      </div>
      <button type="submit" className="btn red big generate" disabled={!!busy || (!after && !available.length)} title="Ctrl or ⌘ + Enter">
        {busy && busy !== 'improve' ? busy : <>Review script<ArrowRight weight="bold" /></>}
      </button>
    </div>
    {full && <button type="button" className="start-blank" disabled={!!busy || !available.length} onClick={() => open1({ blank: true, style: d3 ? '3d' : styles[0]?.id, characters: cast, colour })}><Plus weight="bold" />Start with a blank video</button>}
    </form>
    {full && !after && available.length > 0 && <StylePreview selected={st} choices={available} onSelect={selectStyle} />}
    </div></>;
}
