'use client';
import { duration as sum, exportCost } from '@/lib/timing.mjs';
import { SupportChat } from './Support';
import { History } from './editor/History';
import { PostIt } from './PostIt';
import { Storyboard } from './editor/Storyboard';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'; import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ClockCounterClockwise, ArrowUUpLeft, ArrowUUpRight, DownloadSimple, Export, SquaresFour, FilmSlate, TextT, Sticker, Waveform, PaintBrush, ChatCircleDots, Keyboard, Stack, CheckCircle, X } from '@phosphor-icons/react/ssr';
import { begins, duplicateScene, fitZoom, follow, pasteAt, sceneAt } from '@/lib/editing.mjs';
import { CanvasTools, ExportReview, Layers, PlaybackBar } from './editor/Workspace';
import { loadEngine } from './Film'; import { call } from './api'; import { faces } from './Composer'; import { MUSIC, PALETTE_IDS, character } from '@/lib/catalog.mjs'; import { duck, tracksOf } from '@/lib/voices.mjs';
import { K, r2, uid } from './editor/kinds'; import { Stage } from './editor/Stage'; import { Timeline } from './editor/Timeline'; import { Panel, loadUploads } from './editor/Panels'; import { Inspector } from './editor/Inspector'; import { Ask } from './editor/Ask';
const TABS = [['board', 'Story', SquaresFour], ['ask', 'Ask AI', ChatCircleDots], ['scenes', 'Scenes', FilmSlate], ['text', 'Text', TextT], ['add', 'Art', Sticker], ['layers', 'Layers', Stack], ['sounds', 'Sound', Waveform], ['style', 'Look', PaintBrush]];
const KEYS = [['F', 'Toggle focus mode'], ['L', 'Loop playback'], ['Home / End', 'First or last frame'], ['Ctrl S', 'Save changes'], ['0', 'Fit timeline'], ['Space', 'Play or pause'], ['S', 'Split the scene at the red line'], ['Ctrl D', 'Copy what is selected'], ['Delete', 'Remove what is selected'], ['Ctrl Z', 'Undo'], ['Ctrl Shift Z', 'Redo'], ['Ctrl C, Ctrl V', 'Copy and paste a layer'], ['Arrow keys', 'Nudge a layer, or step through time'], ['Shift and arrows', 'Bigger steps'], ['Alt while dragging', 'Turn off snapping'], ['+ and -', 'Zoom the timeline'], ['Esc', 'Let go of the selection']];
const clean = (p) => ({ ...p, layers: p.layers || [], audio: p.audio || [], skin: p.skin || 'pop' });
export function Editor({ video, me, mine, prices, writer }) {
  const [p, setP] = useState(() => clean(video.project)), [name, setName] = useState(video.title), [sel, setSel] = useState({ t: 'scene', i: 0 }), [play, setPlay] = useState(false), [t, setT] = useState(video.project.scenes[0].seconds * 0.72), [saved, setSaved] = useState('Saved'), [v, setV] = useState(video), [credits, setCredits] = useState(me.credits), [msg, setMsg] = useState(''), [mute, setMute] = useState(false), [E, setE] = useState(null), [tab, setTab] = useState(video.project.scenes.length > 1 ? 'board' : writer ? 'ask' : 'scenes'), [busy, setBusy] = useState(false), [sheet, setSheet] = useState(''), [zoom, setZoom] = useState('auto'), [uploads, setUploads] = useState([]), [parts, setParts] = useState([]), [, tick] = useState(0);
  const router = useRouter();
  const [width, setWidth] = useState(410);
  const [focus, setFocus] = useState(false), [guides, setGuides] = useState(0);
  const [repeat, setRepeat] = useState(false), [sync, setSync] = useState(0);
  const [review, setReview] = useState(false), [exporting, setExporting] = useState(false), [exportError, setExportError] = useState('');
  const [solo, setSolo] = useState(null);
  const [history, setHistory] = useState(false);
  const revision = useRef(video.revision), saving = useRef(Promise.resolve(true));
  const [notes, setNotes] = useState([]);
  const [post, setPost] = useState(false), film = useRef(null), music = useRef(null), fx = useRef(new Map()), past = useRef([]), next = useRef([]), last = useRef({}), timer = useRef(null), live = useRef({}), clip = useRef(null), keys = useRef(null), body = useRef(null);
  const all = useMemo(() => faces(mine), [mine]), starts = useMemo(() => begins(p.scenes), [p.scenes]), dur = sum(p.scenes), here = sceneAt(starts, t), working = ['queued', 'rendering'].includes(v.status), cost = me.role === 'admin' ? 0 : v.exports > 0 ? prices.again : exportCost(dur, prices.per45); live.current = { p, name, t, dur };
  const song = p.music === 'own' ? p.song?.src : MUSIC.find((m) => m.id === p.music)?.src;
  useEffect(() => { loadEngine().then((J) => setE({ J, pal: J.PALETTES, props: window.JellyProps })); loadUploads().then(setUploads); try { const n = JSON.parse(sessionStorage.getItem('jelly-note')); if (n?.id === video.id) { sessionStorage.removeItem('jelly-note'); setNotes(n.notes || (n.text ? [n.text] : [])); } } catch {} }, []);
  useEffect(() => { if (!msg) return; const x = setTimeout(() => setMsg(''), 5000); return () => clearTimeout(x); }, [msg]);
  useEffect(() => { const i = sel.i ?? here, f = () => setParts(Object.keys(film.current?.film?.parts(i) || {})); f(); const x = setTimeout(f, 250); return () => clearTimeout(x); }, [sel.i, p.scenes, E]);
  /* saving */
  const save = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    setSaved('Saving…');
    const { p, name } = live.current;
    // Order overlapping saves so a slow response cannot overwrite a later revision.
    const result = saving.current.then(async () => {
      try {
        const r = await call('/api/videos/' + video.id, 'PATCH', { title:name, project:p, revision:revision.current });
        revision.current = r.revision;
        setV(o => ({ ...o, ...r }));
        if (!timer.current && saving.current === result) setSaved('Saved');
        return true;
      } catch (e) { setSaved('Not saved'); setMsg(e.message); return false; }
    });
    saving.current = result;
    return result;
  }, [video.id]);
  const leave = async event => {
    if (saved === 'Saved' && !timer.current) return;
    event.preventDefault();
    stop();
    const ok = timer.current || saved === 'Not saved' ? await save() : await saving.current;
    const latest = saving.current;
    if (ok && await latest && latest === saving.current && !timer.current) router.push('/app');
  };
  const openHistory = async () => {
    stop();
    setBusy(true);
    const ok = timer.current || saved === 'Not saved' ? await save() : await saving.current;
    setBusy(false);
    if (ok) setHistory(true);
  };
  const restored = data => {
    const project = clean(data.project);
    revision.current = data.revision;
    past.current = []; next.current = []; last.current = {};
    live.current = { p:project, name:data.title, t:0, dur:sum(project.scenes) };
    setP(project); setName(data.title); setSaved('Saved');
    setV(o => ({ ...o, ...data })); setSel({ t:'scene', i:0 });
    setT(0); film.current?.seek(0);
    setHistory(false); setSheet(''); setNotes([]);
    setMsg('Version restored. Your previous draft is in history.');
  };
  const later = () => { setSaved('Saving…'); clearTimeout(timer.current); timer.current = setTimeout(save, 900); };
  useEffect(() => {
    if (saved === 'Saved') return;
    const warn = e => { e.preventDefault(); if (timer.current) save(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saved, save]);
  useEffect(() => () => { if (timer.current) save(); }, [save]);
  /* every change goes through here, so undo always works. Changes with the same key join into one step. */
  const put = (n, key) => { const now = Date.now(), l = last.current; if (!key || l.key !== key || now - l.at > 900) { past.current.push(live.current.p); if (past.current.length > 100) past.current.shift(); } last.current = { key, at: now }; next.current = []; live.current.p = n; setP(n); later(); tick((x) => x + 1); };
  const step = (a, b) => { if (!a.current.length) return; b.current.push(live.current.p); const n = a.current.pop(); live.current.p = n; last.current = {}; setP(n); setSel((s) => (s.t === 'layer' && !n.layers.some((l) => l.id === s.id)) || (s.t === 'audio' && !n.audio.some((l) => l.id === s.id)) ? { t: 'scene', i: 0 } : s.i >= n.scenes.length ? { t: 'scene', i: n.scenes.length - 1 } : s); later(); }, undo = () => step(past, next), redo = () => step(next, past), begin = () => { last.current = {}; };
  const cur = () => live.current.p, whole = (o, k) => put({ ...cur(), ...o }, k), scene = (i, o, k) => put({ ...cur(), scenes: cur().scenes.map((x, n) => (n === i ? { ...x, ...o } : x)) }, k), layer = (id, o, k) => put({ ...cur(), layers: cur().layers.map((l) => (l.id === id ? { ...l, ...o } : l)) }, k), sound = (id, o, k) => put({ ...cur(), audio: cur().audio.map((l) => (l.id === id ? { ...l, ...o } : l)) }, k);
  const adj = (i, n, a, k) => { const c = { ...cur().scenes[i].adj }; if (a) c[n] = a; else delete c[n]; scene(i, { adj: Object.keys(c).length ? c : undefined }, k); };
  /* a new version from the AI goes in as one step */
  const apply = (r) => { const old = cur().scenes.map((x) => JSON.stringify(x)), n = clean(r.project), i = Math.max(0, n.scenes.findIndex((x, k) => JSON.stringify(x) !== old[k])); last.current = {}; if (r.title && r.title !== live.current.name) { setName(r.title); live.current.name = r.title; } put(n); show(i, n); return { scene: i, after: n }; }, show = (i, n = cur()) => { live.current.dur = sum(n.scenes); setSel({ t: 'scene', i }); stop(); setTimeout(() => { seek(begins(n.scenes)[i]); setPlay(true); }, 80); };
  function openPanel(key) { setSheet('pan'); setTab(key); }
  useEffect(() => {
    const timeline = body.current;
    const resize = new ResizeObserver(() => {
      if (timeline.clientWidth) setWidth(timeline.clientWidth);
    });
    resize.observe(timeline);
    return () => resize.disconnect();
  }, []);
  const fitted = fitZoom(width, dur), minZoom = Math.min(8, fitted);
  const fit = () => setZoom('fit');
  const scale = useCallback(value => value === 'fit' ? fitted
    : value === 'auto' ? Math.max(16, Math.min(110, fitted)) : Math.max(minZoom, value), [fitted, minZoom]);
  const z = scale(zoom);
  const setZ = useCallback(value => setZoom(old => typeof value === 'function' ? value(scale(old)) : value), [scale]);
  const toggleFocus = () => { setSheet(''); setFocus(x => !x); };
  /* time */
  const seek = x => {
    x = Math.max(0, Math.min(live.current.dur - 0.001, x));
    live.current.t = x;
    film.current?.seek(x);
    setT(x);
    if (play) setSync(n => n + 1);
  };
  const stop = () => { setPlay(false); setSolo(null); };
  const seekFrame = x => {
    stop();
    seek(x);
    const i = sceneAt(starts, live.current.t);
    setSel(prev => {
      if (prev.t === 'layer') {
        const l = cur().layers.find(l => l.id === prev.id);
        if (l && live.current.t >= l.start && live.current.t < l.end) return prev;
      }
      return prev.t === 'scene' && prev.i === i ? prev : { t: 'scene', i };
    });
  };
  const choose = s => {
    stop();
    setSel(s);
    if (s.t === 'scene' && sceneAt(starts, live.current.t) !== s.i) seek(starts[s.i] + p.scenes[s.i].seconds * 0.72);
  };
  const chooseLayer = l => {
    choose({ t: 'layer', id: l.id });
    if (t < l.start || t >= l.end) seek(l.start + Math.min(0.6, (l.end - l.start) / 2));
    if (innerWidth < 820) setSheet('insp');
  };
  useEffect(() => {
    if (live.current.t >= dur) seek(dur - 0.01);
    else film.current?.seek(live.current.t);
  }, [p.scenes]);
  const noises = () => [...cur().audio, ...tracksOf(cur())], loud = (p.volume ?? 0.5) * duck(p);
  const endShot = () => {
    const i = solo ?? 0;
    setSel({ t: 'scene', i });
    if (repeat) { seek(starts[i]); return true; }
    stop();
    seek(solo === null ? 0 : (starts[solo + 1] ?? dur) - 0.01);
  };
  const jump = (i, action) => {
    if (action === 'pause') return stop();
    const run = action === 'play';
    setSel({ t: 'scene', i });
    setSolo(run ? i : null);
    setPlay(run);
    seek(starts[i] + (run ? 0 : p.scenes[i].seconds * 0.67));
    if (action === 'ask') { setTab('ask'); setSheet('pan'); return; }
    setSheet(action === 'edit' && innerWidth < 820 ? 'insp' : '');
    if (action === 'edit') requestAnimationFrame(() => {
      const panel = document.querySelector('.insp');
      panel?.scrollTo(0, 0);
      if (innerWidth >= 820) panel?.querySelector('textarea, input[type=text], input:not([type])')?.focus();
    });
  };
  const heard = useRef(0), onTime = (x) => {
    if (solo !== null && x >= (starts[solo + 1] ?? dur)) return endShot();
    const a = heard.current; heard.current = x; const L = noises(); if (!mute) for (const s of L) if (s.at > a && s.at <= x) sing(s, 0); for (const [id, e] of fx.current) { const s = L.find((q) => q.id === id); if (!s || x >= s.at + s.dur || x < s.at) { e.pause(); fx.current.delete(id); } } setT(x); };
  const sing = (s, from) => { const e = new Audio(s.src); e.volume = s.vol; e.currentTime = from + (s.skip || 0); e.play().catch(() => {}); fx.current.set(s.id, e); };
  useEffect(() => { const m = music.current, off = () => { if (m) { m.onloadedmetadata = null; m.pause(); } fx.current.forEach((e) => e.pause()); fx.current.clear(); }; if (!play) return off(); const x = film.current?.time || 0; heard.current = x; if (!mute) for (const s of noises()) if (s.at <= x && x < s.at + s.dur) sing(s, x - s.at); if (m && song) { m.volume = mute ? 0 : loud; const go = () => { m.currentTime = m.duration ? x % m.duration : 0; m.play().catch(() => {}); }; m.readyState ? go() : ((m.onloadedmetadata = go), m.load()); } return off; }, [play, song, solo, sync, mute]);
  useEffect(() => { if (music.current) music.current.volume = mute ? 0 : loud; const active = new Map(noises().map(a => [a.id, a.vol])); fx.current.forEach((e, id) => { e.volume = mute ? 0 : (active.get(id) ?? 1); }); }, [mute, loud, p.audio, p.voices]);
  /* scenes */
  const reorder = (a, b) => { const c = cur(); if (b < 0 || b >= c.scenes.length || a === b) return; const o = c.scenes.map((_, i) => i), [x] = o.splice(a, 1); o.splice(b, 0, x); const n = follow(c, o.map((i) => c.scenes[i]), (i, q) => ({ i: o.indexOf(i), o: q })); put(n); setSel({ t: 'scene', i: b }); live.current.dur = sum(n.scenes); seek(begins(n.scenes)[b] + n.scenes[b].seconds * 0.6); };
  const trim = (i, s) => { const c = cur(), l = c.scenes.map((x, n) => (n === i ? { ...x, seconds:s, ...(x.shots && !x.clip ? { shots:x.shots.map(q => ({ ...q, at:r2(q.at * s / x.seconds) })) } : {}) } : x)); put(follow(c, l, (n, o) => ({ i: n, o: n === i ? Math.min(o, Math.max(0, s - 0.2)) : o })), `trim${i}`); };
  const room = () => cur().scenes.length < 60 || (setMsg('A video can have up to 60 scenes'), false), insert = (kind) => { stop(); if (!room()) return; const c = cur(), at = Math.min(sel.i ?? here, c.scenes.length - 1) + 1, pal = PALETTE_IDS[(PALETTE_IDS.indexOf(c.scenes[at - 1].palette || c.palette) + 1) % 6], l = [...c.scenes]; l.splice(at, 0, { kind, palette: pal, ...K[kind].s }); const n = follow(c, l, (i, o) => ({ i: i < at ? i : i + 1, o })); put(n); setSel({ t: 'scene', i: at }); live.current.dur = sum(n.scenes); setTimeout(() => seek(begins(n.scenes)[at] + n.scenes[at].seconds * 0.72), 30); setSheet(innerWidth < 1100 ? 'insp' : ''); };
  const split = () => { stop(); const c = cur(), b = begins(c.scenes), x = live.current.t, i = sceneAt(b,x), s = c.scenes[i], k = r2(x - b[i]); if (!room()) return; if (k < 0.3 || r2(s.seconds - k) < 0.3) return setMsg('Move the red line further into the scene first'); const from = s.clip?.from || 0, of = s.clip?.of || s.seconds, l = [...c.scenes]; l.splice(i, 1, { ...s, seconds: k, clip: { from, of } }, { ...s, seconds: r2(s.seconds - k), clip: { from: r2(from + k), of }, enter: 'cut' }); put(follow(c, l, (n, o) => (n < i ? { i: n, o } : n > i ? { i: n + 1, o } : o < k ? { i, o } : { i: i + 1, o: o - k }))); setSel({ t: 'scene', i: i + 1 }); seek(r2(b[i] + k)); };
  /* adding, copying, removing */
  const addLayer = (o) => { const c = cur(); if (c.layers.length >= 60) return setMsg('A video can have up to 60 layers'); const x = live.current.t, b = begins(c.scenes), i = b.findLastIndex((a) => a <= x), end = b[i] + c.scenes[i].seconds, start = end - x < 0.8 ? b[i] : r2(Math.max(b[i], x - 0.6)), l = { x: 540, y: 960, r: 0, w: 400, enter: 'pop', leave: 'none', loop: 'none', color: '#FFFFFF', edge: '#232046', opacity: 1, align: 'center', ...o, id: uid(), start: r2(start), end: r2(end) }; put({ ...c, layers: [...c.layers, l] }); stop(); setSel({ t: 'layer', id: l.id }); setSheet(''); };
  const addSound = async (src, n, d) => { if (!d) d = await new Promise((ok) => { const a = new Audio(src); a.onloadedmetadata = () => ok(a.duration); a.onerror = () => ok(1); }); if (cur().audio.length >= 40) return setMsg('A video can have up to 40 sounds'); const a = { id: uid(), src, name: n, at: r2(live.current.t), dur: r2(d), len: r2(d), vol: 1 }; put({ ...cur(), audio: [...cur().audio, a] }); stop(); setSel({ t: 'audio', id: a.id }); setSheet(''); setMsg(`${n} added`); };
  const drop = () => { stop(); const c = cur(); if (sel.t === 'layer') { put({ ...c, layers: c.layers.filter((l) => l.id !== sel.id) }); setSel({ t: 'scene', i: here }); } else if (sel.t === 'audio') { put({ ...c, audio: c.audio.filter((l) => l.id !== sel.id) }); setSel({ t: 'scene', i: here }); } else if (sel.t === 'part') { const a = c.scenes[sel.i].adj?.[sel.n]; adj(sel.i, sel.n, { x: 0, y: 0, s: 1, r: 0, px: 540, py: 960, ...a, hide: true }); setSel({ t: 'scene', i: sel.i }); setMsg('Hidden. You can show it again under Pieces.'); } else { if (c.scenes.length < 2) return setMsg('A video needs at least one scene'); const i = Math.min(sel.i, c.scenes.length - 1); const next = follow(c, c.scenes.filter((_, n) => n !== i), (n, o) => (n === i ? null : { i: n > i ? n - 1 : n, o })); put(next); const index = Math.min(i, next.scenes.length - 1); setSel({ t: 'scene', i: index }); seek(begins(next.scenes)[index] + next.scenes[index].seconds * 0.5); } setSheet(''); };
  const copy = () => {
    stop();
    const c = cur();
    if (sel.t === 'layer') {
      const l = c.layers.find(x => x.id === sel.id);
      if (l) paste(l);
    } else if (sel.t === 'audio') {
      if (c.audio.length >= 40) return setMsg('A video can have up to 40 sounds');
      const a = c.audio.find(x => x.id === sel.id);
      const n = { ...a, id: uid(), at: r2(Math.min(live.current.dur - 0.1, a.at + a.dur)) };
      put({ ...c, audio: [...c.audio, n] });
      setSel({ t: 'audio', id: n.id });
      seek(n.at);
    } else {
      const i = sel.i ?? here;
      let n;
      try { n = duplicateScene(c, i, uid); }
      catch (e) { return setMsg(e.message); }
      put(n);
      setSel({ t: 'scene', i: i + 1 });
      const target = begins(n.scenes)[i + 1] + n.scenes[i + 1].seconds * 0.6;
      live.current.dur = sum(n.scenes);
      seek(target);
    }
  };
  const paste = l => {
    const c = cur();
    if (c.layers.length >= 60) return setMsg('A video can have up to 60 layers');
    const n = { ...l, id: uid(), x: l.x + 50, y: l.y + 50 };
    put({ ...c, layers: [...c.layers, n] });
    setSel({ t: 'layer', id: n.id });
  };
  const order = (id, d) => { const l = [...cur().layers], i = l.findIndex((x) => x.id === id); [l[i], l[i + d]] = [l[i + d], l[i]]; put({ ...cur(), layers: l }); };
  const send = async (f, then) => { const b = new FormData(); b.append('file', f); setMsg('Uploading…'); try { const r = await call('/api/uploads', 'POST', b); setMsg(''); then(r); } catch (x) { setMsg(x.message); } };
  const onFile = (f, at) => send(f, (r) => { if (r.dur) return addSound(r.src, f.name.replace(/\.[^.]+$/, '').slice(0, 40), r.dur); setUploads((u) => [r.src, ...u]); addLayer({ type: 'image', src: r.src, w: 700, round: 28, ...(at ? { x: Math.round(at[0]), y: Math.round(at[1]) } : {}) }); });
  const pick = (x) => { const c = all.find((a) => a.id === x); if (c?.drawing) { const n = c.name.toLowerCase().replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 40) || 'star'; return whole({ character: { id: c.id, name: c.name, drawn: n }, drawn: { ...(cur().drawn || {}), [n]: c.drawing } }); } whole({ character: !c ? null : c.poses ? { id: c.id, name: c.name, poses: c.poses, moves: c.moves || undefined, hue: c.hue } : c.src ? { id: c.id, name: c.name, src: c.src, moves: c.moves || undefined } : { ...character(c.base), about: undefined, id: c.id, base: c.base, name: c.name, hue: c.hue } }); };
  const edit = () => { setSheet(innerWidth < 1100 ? 'insp' : ''); setTimeout(() => { const w = sel.t === 'layer' ? '#words' : { title: '#w-title', caption: '#w-text', label: '#w-label', counter: '#w-count' }[String(sel.n).replace(/\d+$/, '')], e = w && document.querySelector(w); e?.focus(); e?.select?.(); }, 60); };
  useEffect(() => {
    const k = (e) => {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!busy) save(); return; }
      const typing = (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !['range', 'checkbox', 'color'].includes(e.target.type)); if (typing || (busy && e.key !== ' ')) return; const c = e.ctrlKey || e.metaKey, q = e.key.toLowerCase(), l = sel.t === 'layer' && p.layers.find((x) => x.id === sel.id), hit = () => e.preventDefault();
      if (c && q === 'z') { hit(); e.shiftKey ? redo() : undo(); } else if (c && q === 'y') { hit(); redo(); } else if (c && q === 'd') { hit(); copy(); } else if (c && q === 'c' && l) { clip.current = l; setMsg('Copied'); } else if (c && q === 'v' && clip.current) { hit(); stop(); paste(pasteAt(clip.current, t, dur)); } else if (c) return;
      else if (e.key === ' ' && !e.target.closest('button,a')) { hit(); toggle(); } else if (q === 'f' && !e.repeat) toggleFocus();
      else if (q === 'l' && !e.repeat) setRepeat(v => !v);
      else if (q === '0') fit();
      else if (['Home', 'End'].includes(e.key) && e.target.type !== 'range') { hit(); seekFrame(e.key === 'Home' ? 0 : dur); }
      else if (q === 's') split(); else if (e.key === 'Delete' || e.key === 'Backspace') { hit(); drop(); } else if (e.key === 'Escape') { setFocus(false); setSel({ t: 'scene', i: here }); setSheet(''); } else if (q === '+' || q === '=') setZ((x) => Math.min(260, x * 1.25)); else if (q === '-') setZ((x) => Math.max(minZoom, x / 1.25)); else if (e.key.startsWith('Arrow') && e.target.type !== 'range') { hit(); const d = e.shiftKey ? 40 : 8, [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (l) layer(l.id, { x: l.x + x * d, y: l.y + y * d }, 'nudge'); else if (x) { seekFrame(t + (x * (e.shiftKey ? 15 : 1)) / 30); } } };
    const v = (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f?.type.startsWith('image/')) { e.preventDefault(); onFile(f); } }; addEventListener('keydown', k); addEventListener('paste', v); return () => { removeEventListener('keydown', k); removeEventListener('paste', v); };
  });
  const toggle = () => { if (play) return seekFrame(live.current.t); setSolo(null); if (!play && live.current.t > dur - 0.1) seek(0); setPlay(!play); };
  /* export */
  useEffect(() => { if (!working) return; const x = setInterval(async () => { try { const r = await call(`/api/videos/${video.id}`); setV((o) => ({ ...o, ...r })); setCredits(r.credits); if (r.status === 'ready') setMsg('Your video is ready'); if (r.status === 'failed') setMsg('That export did not work. Your credits are back, so please try again.'); } catch {} }, 1500); return () => clearInterval(x); }, [working]);
  const act = async action => {
    if (exporting) return;
    setExporting(true);
    setExportError('');
    try {
      if (action === 'export' && !(await save())) {
        setExportError('Save your changes before exporting. Return to the editor to retry.');
        return;
      }
      const r = await call(`/api/videos/${video.id}`, 'POST', { action });
      setV(o => ({ ...o, ...r }));
      if (r.credits !== undefined) setCredits(r.credits);
      if (action === 'cancel') setMsg('Cancelled. Your credits are back.');
      setReview(false);
    } catch (e) { if (action === 'export') setExportError(e.message); else setMsg(e.message); }
    finally { setExporting(false); }
  };
  const shown = useMemo(() => (me.watermark ? { ...p, watermark: prices.mark } : p), [p, me.watermark, prices.mark]), scNow = Math.min(sel.i ?? here, p.scenes.length - 1), long = dur > prices.max;
  return <div className="ed cutDesk" data-focus={focus} data-sheet={sheet}><header className="edtop">{notes.length > 0 && <aside className="generation-notes" role="status">
        <div><strong>Check your preview</strong>{notes.map((note,i) => <p key={i}>{note}</p>)}</div>
        <button className="btn ic" aria-label="Dismiss notes" onClick={() => setNotes([])}><X /></button>
      </aside>}<Link href="/app" onNavigate={leave} className="btn ic pale" aria-label="Back to your videos"><ArrowLeft weight="bold" /></Link><label className="grow"><span className="sr">Video name</span><input value={name} maxLength={80} onChange={(e) => { setName(e.target.value); live.current.name = e.target.value; later(); }} /></label><span className={`st ${saved === 'Not saved' ? 'err' : ''}`} role="status">
        {saved === 'Not saved' ? <button onClick={save}>Retry save</button> : <>{saved === 'Saved' && <CheckCircle size={17} weight="fill" />}{saved}</>}
      </span><button className="btn ic" aria-label="Undo" title="Undo (Ctrl Z)" disabled={busy || !past.current.length} onClick={undo}><ArrowUUpLeft size={20} /></button><button className="btn ic" aria-label="Redo" title="Redo (Ctrl Shift Z)" disabled={busy || !next.current.length} onClick={redo}><ArrowUUpRight size={20} /></button><button className="btn ic history-button" title="Version history" aria-label="Version history" disabled={busy} onClick={openHistory}><ClockCounterClockwise size={21}/></button><SupportChat compact onOpen={stop} /><button className="btn ic kb" aria-label="Keyboard shortcuts" title="Keyboard shortcuts" onClick={() => keys.current.showModal()}><Keyboard size={21} /></button>
      {v.exported && !working && <button className="btn pale s" aria-label="Post or download last export" onClick={() => { stop(); setPost(true); }}><DownloadSimple weight="bold" /><span className="hm">Last export</span></button>}{post && <PostIt id={video.id} title={name} stamp={v.exported} close={() => setPost(false)} />}<h1 className="sr">Editing {name}</h1>{working ? <><span className="tag blue" role="status" style={{ minHeight: 40, padding: '0 16px' }}>{v.status === 'queued' ? 'In the queue' : `Making it ${v.job?.progress || 0}%`}</span>{v.status === 'queued' && <button className="btn s" onClick={() => act('cancel')}>Cancel</button>}</> : <button className="btn red s renderBtn" onClick={() => { stop(); setExportError(''); setReview(true); }} disabled={busy || exporting}><Export weight="bold" />Export{cost > 0 && <span className="hm">{`${cost} credit${cost === 1 ? '' : 's'}`}</span>}</button>}</header>
    <div className="edb"><nav className="rail" aria-label="Editor tools">{TABS.filter(([key]) => writer || key !== 'ask').map(([k, n, I]) => <button key={k} className={tab === k && sheet !== 'insp' ? 'on' : ''} aria-pressed={tab === k} onClick={() => { setSheet(sheet === 'pan' && tab === k ? '' : 'pan'); setTab(k); }}><I size={23} weight={tab === k ? 'fill' : 'regular'} />{n}</button>)}</nav>
      {tab === 'layers' ? <Layers p={p} here={here} starts={starts} sel={sel} choose={chooseLayer} order={order}
        layer={layer} close={() => setSheet('')} open={openPanel} busy={busy} /> : tab === 'board' ? <Storyboard p={p} title={name} selected={play ? here : scNow} playing={play ? solo : null} jump={jump} writer={writer} busy={busy} close={() => setSheet('')} /> : tab === 'ask' ? <Ask id={video.id} name={name} p={p} at={scNow} live={live} busy={busy} setBusy={setBusy} apply={apply} undo={undo} show={show} on={writer} close={() => setSheet('')} /> : <Panel talk={{ id: video.id, live, apply, setBusy, on: writer }} busy={busy} tab={tab} p={p} E={E} all={all} uploads={uploads} close={() => setSheet('')} addScene={insert} addLayer={addLayer} addSound={addSound} whole={whole} setSkin={(x) => whole({ skin: x })} setPalette={(x) => put({ ...cur(), palette: x, scenes: cur().scenes.map((q) => ({ ...q, palette: x })) })} pick={pick} onFile={onFile} onMusicFile={(f) => send(f, (r) => (r.dur ? whole({ music: 'own', song: { src: r.src, name: f.name.replace(/\.[^.]+$/, '').slice(0, 60), dur: r.dur } }) : setMsg('Choose a sound file')))} />}
      <section className="view" aria-label="Preview" inert={busy}><CanvasTools mode={guides} setMode={setGuides} focus={focus} toggleFocus={toggleFocus} here={here}
          count={p.scenes.length} edit={edit} busy={busy} canEdit={!play} />
        <Stage guides={guides} p={p} shown={shown} film={film} t={t} play={play} sel={sel} setSel={setSel} here={here} layer={layer} adj={adj} begin={begin} onTime={onTime} onEnd={endShot} onEdit={edit} onFile={onFile} at={t} /></section>
      <Inspector key={`${sel.t}${sel.id || scNow}`} p={p} sel={sel.t === 'scene' ? { ...sel, i: scNow } : sel} setSel={setSel} E={E} dur={dur} parts={parts} cameraTime={t-starts[scNow]} cameraSeek={local => { stop(); seek(starts[scNow] + Math.max(0, Math.min(local, p.scenes[scNow].seconds - 0.001))); }} scene={scene} layer={layer} sound={sound} adj={adj} move={reorder} copy={copy} drop={drop} order={order} trim={trim} onUpload={(f, then) => send(f, (r) => { if (r.dur) return setMsg('Choose a picture'); setUploads((u) => [r.src, ...u]); then(r.src); })} close={() => setSheet('')} note={<p className={`sm ${long ? 'err' : 'mid'}`}>{long ? `This video is ${Math.round(dur)} seconds. Trim it to ${prices.max} or less to export.` : `You have ${credits} credits.${me.watermark ? ' Free exports have a small watermark.' : ''}`}</p>} /></div>
    <section className="time" ref={body} aria-label="Timeline">
      <PlaybackBar t={t} dur={dur} seek={seekFrame} stop={stop} play={play} toggle={toggle} repeat={repeat}
        onRepeat={() => setRepeat(!repeat)} prev={() => seekFrame(starts[here - 1] || 0)}
        next={() => seekFrame(starts[here + 1])} first={!here && t < 0.01} last={here === starts.length - 1}
        mute={mute} onMute={() => setMute(!mute)} split={split} copy={copy} drop={drop} busy={busy}
        z={z} setZ={setZ} fit={fit} minZoom={minZoom} focus={focus} part={sel.t === 'part'} addScene={() => openPanel('scenes')} />
      <div inert={busy}><Timeline p={p} t={t} dur={dur} starts={starts} sel={sel} setSel={choose} seek={seekFrame} stop={stop} z={z} minZoom={minZoom} setZ={setZ} layer={layer} sound={sound} trim={trim} move={reorder} begin={begin} play={play} musicName={p.music === 'none' ? 'No music' : p.music === 'own' ? p.song?.name || 'Your music' : MUSIC.find((m) => m.id === p.music)?.name} onMusic={() => { setTab('sounds'); setSheet(innerWidth < 1100 ? 'pan' : ''); }} /></div></section>
    {review && <ExportReview name={name} credits={credits} cost={cost} watermark={me.watermark}
      count={p.scenes.length} dur={dur} max={prices.max} close={() => setReview(false)}
      saving={exporting} error={exportError} confirm={() => act('export')} />}
    {history && <History id={video.id} revision={revision.current} current={p} working={working} close={() => setHistory(false)} restored={restored} />}
    <audio ref={music} src={song} loop preload="none" /><dialog ref={keys} aria-label="Keyboard shortcuts" onClick={(e) => e.target === keys.current && keys.current.close()}><div className="kbd"><div className="row"><h2 className="grow" style={{ fontSize: 30 }}>Shortcuts</h2><button className="btn pale ic" aria-label="Close" onClick={() => keys.current.close()}><X weight="bold" /></button></div><dl>{KEYS.map(([k, d]) => <div key={k}><dt>{k}</dt><dd>{d}</dd></div>)}</dl></div></dialog>{msg && <div className="toast" role="status">{msg}</div>}</div>;
}
