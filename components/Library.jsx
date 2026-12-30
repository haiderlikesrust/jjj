'use client';
import { useEffect, useRef, useState } from 'react'; import Link from 'next/link'; import { useRouter } from 'next/navigation'; import { ArrowRight, DotsThree, PencilSimple, DownloadSimple, Copy, FilmSlate, Trash, X, MagnifyingGlass, Plus, SquaresFour, Rows, CaretUp, Play, Sparkle, PushPin } from '@phosphor-icons/react/ssr'; import { Clip } from './Landing'; import { Composer } from './Composer'; import { Ideas } from './Ideas'; import { Film, calm, useSeen } from './Film'; import { RailControls } from './RailControls'; import { call, mmss } from './api';
export const STATE = { draft: ['Draft', ''], queued: ['In the queue', 'blue'], rendering: ['Making it', 'blue'], ready: ['Ready', 'good'], failed: ['Needs a retry', 'bad'] };
const kept = new Map();
/* The real video, not a stand-in picture. Drafts are drawn live from the project, finished ones play the file. */
function Poster({ v, on }) {
  const b = useRef(null), [seen, setSeen] = useState(false), [p, setP] = useState(null), key = v.id + v.updated; useSeen(b, setSeen); const file = v.exported && !(v.updated > v.exported + 1500);
  useEffect(() => { if (!seen || file || p?.key === key) return; if (kept.has(key)) return setP({ key, project: kept.get(key) }); let off = false; call(`/api/videos/${v.id}?project`).then((x) => { kept.set(key, x.project); if (!off) setP({ key, project: x.project }); }).catch(() => {}); return () => { off = true; }; }, [seen, file, key]);
  return <span className="pst" ref={b}>{file ? on ? <video src={`/api/videos/${v.id}/file?v=${v.exported}`} poster={`/api/videos/${v.id}/file?thumb&v=${v.exported}`} muted loop autoPlay playsInline /> : <img src={`/api/videos/${v.id}/file?thumb&v=${v.exported}`} alt="" loading="lazy" /> : p && seen ? <Film project={p.project} playing={on} at={Math.min(2.2, p.project.scenes[0].seconds * 0.65)} label="" /> : null}</span>;
}
export function Examples({ list, title = 'Open an example and change it' }) {
  const rail = useRef(null);
  const r = useRouter(), [busy, setBusy] = useState(''), [error, setError] = useState(''); const open = async (slug) => { setError(''); setBusy(slug); try { r.push(`/app/video/${(await call('/api/videos', 'POST', { example: slug })).id}`); } catch (e) { setError(e.message); setBusy(''); } };
  return <section className="exs"><div className="bar"><h2>{title}</h2><RailControls rail={rail} label="examples" /></div>{error && <p className="err" role="alert">{error}</p>}<div className="exr" ref={rail}>{list.map((e) => <button key={e.slug} disabled={!!busy} onClick={() => open(e.slug)}><span className="clip"><Clip slug={e.slug} /></span><b>{busy === e.slug ? 'Opening…' : e.name}</b></button>)}</div></section>;
}
export function Library({ first, name, composer, examples }) {
  const r = useRouter(), [list, setList] = useState(first), [limit, setLimit] = useState(24), [q, setQ] = useState(''), [f, setF] = useState('all'), [menu, setMenu] = useState(null), [msg, setMsg] = useState(''), [over, setOver] = useState(''), [seed, setSeed] = useState(null), busy = list.some((v) => ['queued', 'rendering'].includes(v.status));
  const [creating, setCreating] = useState(!first.length);
  const [view, setView] = useState('grid');
  const [sort, setSort] = useState('pinned');
  const [pinning, setPinning] = useState({});
  const request = useRef(0);
  async function togglePin(v) {
    setPinning(prev => ({ ...prev, [v.id]: true }));
    try {
      const { pinned } = await call(`/api/videos/${v.id}`, 'POST', { action: 'pin', pinned: !v.pinned });
      // Ignore polling responses started before this change was confirmed.
      request.current++;
      setList(items => items.map(x => x.id === v.id ? { ...x, pinned: Number(pinned) } : x));
      setMsg(pinned ? 'Video pinned' : 'Video unpinned');
    } catch (e) {
      setMsg(e.message);
    } finally {
      setPinning(prev => ({ ...prev, [v.id]: false }));
    }
  }
  useEffect(() => {
    try { if (localStorage.getItem('jelly-library-view') === 'list') setView('list'); } catch {}
  }, []);
  function switchView(next) {
    setView(next);
    try { localStorage.setItem('jelly-library-view', next); } catch {}
  }
  function expand() {
    setCreating(true);
    requestAnimationFrame(() => document.getElementById('idea')?.focus({ preventScroll: true }));
  }
  useEffect(() => setLimit(24), [q, f]);
  const load = async () => {
    const seq = ++request.current;
    const { videos } = await call('/api/videos');
    if (seq === request.current) setList(videos);
  };
  useEffect(() => { if (!busy) return; const t = setInterval(() => load().catch(() => {}), 2000); return () => clearInterval(t); }, [busy]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 4000); return () => clearTimeout(t); }, [msg]);
  useEffect(() => { if (!menu) return; const c = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest('.menu')) setMenu(null); }; addEventListener('pointerdown', c); addEventListener('keydown', c); return () => { removeEventListener('pointerdown', c); removeEventListener('keydown', c); }; }, [menu]);
  const act = async (fn, done) => { setMenu(null); try { await fn(); await load(); done && setMsg(done); r.refresh(); } catch (e) { setMsg(e.message); } };
  const last = list[0];
  const matches = list.filter(v => v.title.toLowerCase().includes(q.trim().toLowerCase()));
  const groups = {
    all: matches,
    work: matches.filter(v => v.status !== 'ready'),
    ready: matches.filter(v => v.status === 'ready'),
    pinned: matches.filter(v => v.pinned)
  };
  const shown = groups[f];
  if (sort === 'pinned') shown.sort((a, b) => b.pinned - a.pinned);
  if (sort === 'title') shown.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'oldest') shown.reverse();
  const stay = (v) => ({ onPointerEnter: (e) => e.pointerType === 'mouse' && !calm() && setOver(v.id), onPointerLeave: () => setOver('') });
  return <div className="library">
    <section className="mkbox studioHero">
      <div className="studioTitle">
        <h1>{last ? 'What happens next' : 'What’s your first story'}, {name.trim().split(/\s+/)[0] || 'director'}?</h1>
        <div className="studioActions">
          <button type="button" className="btn ink" aria-expanded={creating} aria-controls="studio-composer"
            onClick={() => creating ? setCreating(false) : expand()}>
            {creating ? <><CaretUp weight="bold" /> Hide prompt</> : <><Plus weight="bold" /> Quick start</>}
          </button>
          {last ? <Link className="btn white resumeVideo" href={`/app/video/${last.id}`} title={last.title}>
            <span><small>Continue editing</small><strong>{last.title}</strong></span><ArrowRight weight="bold" />
          </Link> : <a className="btn white" href="#story-ideas"><Sparkle weight="fill" /> See ideas</a>}
        </div>
      </div>
      <Composer {...composer} stage={{ open: creating, expand }} seed={seed} />
    </section>

    {list.length > 0 && <section aria-labelledby="library-heading">
      <div className="libraryControls">
        <div className="libraryBar">
          <h2 id="library-heading">Your videos <span>{list.length}</span></h2>
          <label className="srch">
            <MagnifyingGlass size={19} weight="bold" />
            <input type="search" aria-label="Search videos" value={q} onChange={e => setQ(e.target.value)} placeholder="Search videos" />
          </label>
          <div className="viewSwitch" role="group" aria-label="Library layout">
            {[['grid', 'Grid view', SquaresFour], ['list', 'List view', Rows]].map(([key, label, Icon]) =>
              <button type="button" key={key} aria-label={label} title={label} aria-pressed={view === key} onClick={() => switchView(key)}>
                <Icon size={21} weight={view === key ? 'fill' : 'regular'} />
              </button>)}
          </div>
        </div>
        <div className="libraryTools">
          <div className="videoFilters" role="group" aria-label="Filter videos">
            {[['all', 'All'], ['work', 'In progress'], ['ready', 'Ready'], ['pinned', 'Pinned']].map(([key, label]) =>
              <button key={key} aria-pressed={f === key} onClick={() => setF(key)}>
                {key === 'pinned' && <PushPin weight="fill" />}{label} <span>{groups[key].length}</span>
              </button>)}
          </div>
          <select className="sortVideos" aria-label="Sort videos" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="pinned">Pinned first</option>
            <option value="updated">Last edited</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
      </div>
      {!shown.length && <div className="emptyResults">
        {f === 'pinned' && !q.trim() ? <>
          <PushPin size={32} /><h3>No pinned videos yet</h3>
          <p className="mid">Use the pin on a video to keep it at the top of your library.</p>
        </> : <><MagnifyingGlass size={31} /><h3>No matching videos</h3></>}
        <button className="btn pale s" onClick={() => { setF('all'); setQ(''); }}>Clear filters</button>
      </div>}
      <div className={`vids projectGrid ${view}`}>
        {shown.slice(0, limit).map(v => {
          const [n, c] = STATE[v.status] || STATE.draft;
          const on = ['queued', 'rendering'].includes(v.status);
          const date = new Date(v.updated);
          return <article className="vid" key={v.id}>
            <Link className="clip" href={`/app/video/${v.id}`} aria-label={`Open ${v.title}`} {...stay(v)}>
              <Poster v={v} on={over === v.id} />
              <span className={`tag ${c}`}>{n}{v.status === 'rendering' ? ` ${v.progress || 0}%` : ''}</span>
              <span className="len num">{mmss(v.seconds)}</span>
              <span className="previewEdit"><Play size={14} weight="fill" /> Open</span>
              {on && <span className="pr"><i style={{ width: `${v.status === 'queued' ? 3 : v.progress || 4}%` }} /></span>}
            </Link>
            <div className="t">
              <div className="grow">
                <b><Link href={`/app/video/${v.id}`}>{v.title}</Link></b>
                <time dateTime={date.toISOString()}>{date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</time>
              </div>
              {view === 'list' && <><span className={`tag ${c}`}>{n}{v.status === 'rendering' ? ` ${v.progress || 0}%` : ''}</span>
                <span className="num rowDuration">{mmss(v.seconds)}</span></>}
              <button className="pinVideo" type="button" aria-label={`Pin ${v.title}`} aria-pressed={!!v.pinned}
                title={v.pinned ? 'Unpin video' : 'Pin video'} disabled={pinning[v.id]} onClick={() => togglePin(v)}>
                <PushPin size={19} weight={v.pinned ? 'fill' : 'bold'} />
              </button>
              <div className="menu"><button className="btn ic" aria-label={`Options for ${v.title}`} aria-expanded={menu === v.id} onClick={() => setMenu(menu === v.id ? null : v.id)}><DotsThree size={26} weight="bold" /></button>{menu === v.id && <div><Link href={`/app/video/${v.id}`}><PencilSimple size={18} />Edit</Link>{v.exported && <a href={`/api/videos/${v.id}/file?download&v=${v.exported}`} onClick={() => setMenu(null)}><DownloadSimple size={18} />Download</a>}<Link href={`/app/new?after=${v.id}`}><FilmSlate size={18} />Next episode</Link><button onClick={() => act(() => call(`/api/videos/${v.id}`, 'POST', { action: 'copy' }), 'Copied')}><Copy size={18} />Make a copy</button>{v.status === 'queued' && <button onClick={() => act(() => call(`/api/videos/${v.id}`, 'POST', { action: 'cancel' }), 'Cancelled, credits returned')}><X size={18} />Cancel export</button>}{!on && <button style={{ color: 'var(--bad)' }} onClick={() => confirm(`Delete "${v.title}"? This can not be undone.`) && act(() => call(`/api/videos/${v.id}`, 'DELETE'), 'Deleted')}><Trash size={18} />Delete</button>}</div>}</div>
            </div>
          </article>;
        })}
      </div>
      {shown.length > limit && <div className="more-videos"><button className="btn white" onClick={() => setLimit(n => n + 24)}>Show more videos ({shown.length - limit} left)</button></div>}
    </section>}

    <div id="story-ideas"><Ideas use={x => {
      setCreating(true);
      setSeed({ idea: x.idea, cast: x.who.filter(w => w.startsWith('lib:')) });
    }} /></div>
    {list.length < 12 && <Examples list={examples.slice(0, 8)} title="Examples you can edit" />}
    {msg && <div className="toast" role="status">{msg}</div>}
  </div>;
}
