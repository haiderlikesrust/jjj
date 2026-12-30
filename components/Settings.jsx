'use client';
import { useEffect, useRef, useState } from 'react'; import { useRouter } from 'next/navigation'; import Link from 'next/link'; import { Desktop, DeviceMobile, DownloadSimple, SignOut, UserCircle, Sliders, ShieldCheck, Coins, Database, Play, Pause, FilmSlate, ArrowRight, CheckCircle, UserList, Export } from '@phosphor-icons/react/ssr';
import { call } from './api'; import { faces } from './Composer'; import { MUSIC, STYLES } from '@/lib/catalog.mjs';
const NAV = [
  ['you', 'Profile', UserCircle],
  ['new', 'Video defaults', Sliders],
  ['plan', 'Plan', Coins],
  ['safe', 'Security', ShieldCheck],
  ['data', 'Data', Database]
];
const device = (a) => { const os = /iPhone|iPad/.test(a) ? (/iPad/.test(a) ? 'iPad' : 'iPhone') : /Android/.test(a) ? 'Android' : /Windows/.test(a) ? 'Windows' : /Mac OS/.test(a) ? 'Mac' : /Linux/.test(a) ? 'Linux' : '', b = /Edg\//.test(a) ? 'Edge' : /OPR\//.test(a) ? 'Opera' : /Firefox\//.test(a) ? 'Firefox' : /Chrome\//.test(a) ? 'Chrome' : /Safari\//.test(a) ? 'Safari' : ''; return [b, os].filter(Boolean).join(' on ') || 'Unknown device'; };
const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const Pick = ({ n, val, map, on }) => <div className="field" role="group" aria-label={n}><span>{n}</span><div className="chips">{map.map(([k, t, dis]) => <button type="button" key={k} className={`chip t ${val === k ? 'on' : ''}`} aria-pressed={val === k} disabled={dis} title={dis || undefined} onClick={() => on(k)}>{t}</button>)}</div></div>;

// Sliders may change faster than the network. Keep just the latest pending edit,
// and never let an older request finish after a more recent one.
function useDefaults(prefs) {
  const [p, setP] = useState(prefs);
  const [status, setStatus] = useState('');
  const latest = useRef(prefs), pending = useRef(null), writing = useRef(false), timer = useRef();
  async function flush() {
    if (writing.current || !pending.current) return;
    writing.current = true;
    while (pending.current) {
      const prefs = pending.current;
      pending.current = null;
      try {
        await call('/api/account', 'PATCH', { prefs }, { keepalive: true });
        if (!pending.current) setStatus('Saved');
      } catch (e) {
        if (!pending.current) setStatus(e.message);
      }
    }
    writing.current = false;
  }
  function change(patch) {
    latest.current = { ...latest.current, ...patch };
    setP(latest.current);
    pending.current = latest.current;
    setStatus('Saving…');
    clearTimeout(timer.current);
    if ('volume' in patch || 'seconds' in patch) timer.current = setTimeout(flush, 250);
    else flush();
  }
  useEffect(() => {
    function sendPending() {
      clearTimeout(timer.current);
      flush();
    }
    window.addEventListener('pagehide', sendPending);
    return () => {
      window.removeEventListener('pagehide', sendPending);
      sendPending();
    };
  }, []);
  return [p, change, status];
}

export function Settings({ me, prefs, mine, slotsUsed, off, max, per45, plan, devices, since, made, videos }) {
  const r = useRouter();
  const [p, set, status] = useDefaults(prefs);
  const [msg, setMsg] = useState(null), [at, setAt] = useState('you'), [playing, setPlaying] = useState('');
  const [name, setName] = useState(me.name), [saving, setSaving] = useState(false);
  const snd = useRef(null), bye = useRef(null);
  const all = faces(mine), who = all.find(c => c.id === p.character);
  const say = (t, bad) => setMsg({ t, bad });
  const style = STYLES.find(s => off[s.id] !== false && s.id === p.style);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4000);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    function followHash() {
      const section = location.hash.slice(1);
      setAt(NAV.some(([k]) => section === k) ? section : 'you');
    }
    followHash();
    window.addEventListener('hashchange', followHash);
    window.addEventListener('popstate', followHash);
    return () => {
      window.removeEventListener('hashchange', followHash);
      window.removeEventListener('popstate', followHash);
    };
  }, []);
  useEffect(() => {
    setPlaying('');
    return () => { snd.current?.pause(); };
  }, [at]);
  const form = done => async e => {
    e.preventDefault();
    const f = e.currentTarget;
    setSaving(true);
    try {
      await call('/api/account', 'PATCH', Object.fromEntries(new FormData(f)));
      say(done);
      if (f.elements.namedItem('next')) f.reset();
      else setName(name.trim().replace(/\s+/g, ' '));
      r.refresh();
    } catch (x) { say(x.message, true); }
    finally { setSaving(false); }
  };
  const hear = (m) => { snd.current?.pause(); if (playing === m.id) return setPlaying(''); snd.current = new Audio(m.src); snd.current.volume = p.volume; snd.current.onended = () => setPlaying(''); snd.current.play().catch(() => setPlaying('')); setPlaying(m.id); };
  const out = async (id) => { try { await call('/api/account', 'POST', { action: 'signout', device: id }); say(id ? 'Logged out on that device' : 'Logged out everywhere else'); r.refresh(); } catch (x) { say(x.message, 1); } };
  const kill = async (e) => { e.preventDefault(); try { await call('/api/account', 'POST', { action: 'delete', password: new FormData(e.target).get('password') }); location.href = '/'; } catch (x) { say(x.message, 1); } };
  return <div className="settingsDesk">
    <h1>Settings</h1>
    <nav className="settingsNav" aria-label="Settings">
      {NAV.map(([k, label, Icon]) => <a key={k} href={`#${k}`} aria-current={at === k ? 'location' : undefined}>
        <Icon size={21} weight={at === k ? 'fill' : 'regular'} />{label}
      </a>)}
    </nav>
    <div className="setb">
    <section aria-label="Profile" hidden={at !== 'you'} className="accountPage">
      <div className="accountHero">
        <img alt="" src={who?.img || '/art/characters/monster/happy.webp'} style={who?.hue ? { filter: `hue-rotate(${who.hue}deg)` } : undefined} />
        <div className="grow">
          <h2>{me.name}</h2>
          <p>Member since {day(since)}</p>
        </div>
        <a className="btn white s" href="#plan"><Coins size={19} weight="fill" />{me.credits} credits <ArrowRight weight="bold" /></a>
      </div>
      <div className="profileCards">
        <form className="card" onSubmit={form('Name saved')}>
          <h2>Profile details</h2>
          <label className="field"><span>Display name</span>
            <input className="inp" name="name" value={name} onChange={e => setName(e.target.value)} maxLength={40} required autoComplete="name" />
          </label>
          <label className="field"><span>Email <small>Read only</small></span>
            <input className="inp" type="email" value={me.email} readOnly />
          </label>
          <button className="btn ink" disabled={saving || !name.trim() || name.trim() === me.name}>{saving ? 'Saving…' : 'Save changes'}</button>
        </form>
        <div className="card profileStats">
          <h2>Your studio</h2>
          <a href="#plan"><Coins />Current plan <b>{plan.name}</b><ArrowRight /></a>
          <Link href="/app"><FilmSlate />Videos <b>{videos}</b><ArrowRight /></Link>
          <div><Export />Exports <b>{made}</b></div>
          <Link href="/app/characters"><UserList />Characters <b>{slotsUsed} / {me.characters}</b><ArrowRight /></Link>
          <a href="#new"><Sliders />Video defaults <b>{Math.min(max, p.seconds)}s</b><ArrowRight /></a>
        </div>
      </div>
    </section>
    <section hidden={at !== 'new'} className="card defaultsPage">
      <div className="defaultsTitle">
        <div><h2>Video defaults</h2><p className="mid">Changes save automatically. You can override them for each video.</p></div>
        <span role="status">{status === 'Saved' && <CheckCircle weight="fill" size={18} />}{status}</span>
        {status && !['Saved', 'Saving…'].includes(status) && <button className="btn pale s" onClick={() => set({})}>Retry</button>}
      </div>
      <div className="field" role="group" aria-label="Favourite style"><span>Favourite style</span><div className="strip"><button type="button" className={`opt any ${style ? '' : 'on'}`} aria-pressed={!style} onClick={() => set({ style: '' })}><span className="th">Ask me</span><span className="n">No favourite</span></button>{STYLES.filter((s) => off[s.id] !== false).map((s) => <button type="button" key={s.id} className={`opt ${p.style === s.id ? 'on' : ''}`} aria-pressed={p.style === s.id} onClick={() => set({ style: s.id })}><span className="th"><img src={`/examples/${s.example}.webp`} alt="" loading="lazy" /></span><span className="n">{s.name}</span></button>)}</div></div>
      <div className="field" role="group" aria-label="Star of the show"><span>Star of the show</span><div className="strip f"><button type="button" className={`opt c ${who ? '' : 'on'}`} aria-pressed={!who} onClick={() => set({ character: '' })}><span className="th">Any</span><span className="n">Style decides</span></button>{all.map((c) => <button type="button" key={c.id} className={`opt c ${p.character === c.id ? 'on' : ''}`} aria-pressed={p.character === c.id} onClick={() => set({ character: c.id })}><img src={c.img} alt="" loading="lazy" style={{ filter: c.hue ? `hue-rotate(${c.hue}deg)` : undefined }} /><span className="n cut">{c.name}</span></button>)}</div></div>
      <div className="duo"><Pick n="Tone" val={p.tone} on={(x) => set({ tone: x })} map={[['friendly', 'Friendly'], ['funny', 'Funny'], ['serious', 'Serious'], ['spicy', 'Spicy 18+', me.spicy ? '' : 'Part of the Creator and Pro plans']]} /><Pick n="Captions" val={p.captions} on={(x) => set({ captions: x })} map={[['', 'Style decides'], ['pop', 'Bouncy'], ['clean', 'Clean'], ['one', 'A few words'], ['soft', 'Soft serif']]} />
        <div className="field" role="group" aria-label="Music"><span>Music</span><div className="chips">{[{ id: '', name: 'Style decides' }, ...MUSIC, { id: 'none', name: 'No music' }].map((m) => <span className="mchip" key={m.id}>{m.src && <button type="button" aria-label={`Hear ${m.name}`} onClick={() => hear(m)}>{playing === m.id ? <Pause weight="fill" /> : <Play weight="fill" />}</button>}<button type="button" className={`chip t ${p.music === m.id ? 'on' : ''}`} aria-pressed={p.music === m.id} onClick={() => set({ music: m.id })}>{m.name}</button></span>)}</div></div>
        <div className="field"><label className="field"><span>Music volume: {Math.round(p.volume * 100)}%</span><input type="range" min={0} max={1} step={0.05} value={p.volume} onChange={(e) => { set({ volume: +e.target.value }); if (snd.current) snd.current.volume = +e.target.value; }} /></label><label className="field"><span>Usual length: {Math.min(max, p.seconds)} seconds</span><input type="range" min={10} max={max} step={5} value={Math.min(max, p.seconds)} onChange={(e) => set({ seconds: +e.target.value })} /></label></div></div></section>
    <section hidden={at !== 'plan'} className="card planc"><div className="grow"><h2>{plan.name} plan</h2><p>{plan.price ? `$${plan.price} a month, ${plan.credits} credits each month.` : 'Free plan.'} {me.watermark ? 'Exports include a watermark.' : 'Exports are watermark-free.'} Up to {me.characters} saved character{me.characters === 1 ? '' : 's'}.</p><Link className="btn ink" href="/app/billing">Change plan or top up</Link></div><div className="bigc"><b className="num">{me.credits}</b><span>credits left, about {Math.floor(me.credits / per45)} video{Math.floor(me.credits / per45) === 1 ? '' : 's'} of 45 seconds</span></div></section>
    <section hidden={at !== 'safe'} className="card"><h2>Security</h2><div className="duo"><form className="field" style={{ gap: 14, alignContent: 'start' }} onSubmit={form('Password changed. Other devices were logged out.')}><h3>Change password</h3><input type="text" name="username" autoComplete="username" defaultValue={me.email} hidden readOnly /><label className="field"><span>Current password</span><input className="inp" type="password" name="current" autoComplete="current-password" required /></label><label className="field"><span>New password</span><input className="inp" type="password" name="next" autoComplete="new-password" minLength={8} required /><small className="mid sm">At least 8 characters</small></label><button className="btn ink" disabled={saving} style={{ justifySelf: 'start' }}>Change password</button></form>
      <div><h3>Where you are logged in</h3><ul className="devs">{devices.map((d) => <li key={d.id}>{/Android|iPhone|iPad/.test(d.agent) ? <DeviceMobile size={26} /> : <Desktop size={26} />}<div className="grow"><b>{device(d.agent)}</b><span className="mid sm">{d.here ? 'This device' : d.created ? `Since ${day(d.created)}` : 'Earlier'}</span></div>{!d.here && <button className="btn white s" onClick={() => out(d.id)}>Log out</button>}</li>)}</ul>{devices.length > 1 && <button className="btn pale s" onClick={() => out()}><SignOut weight="bold" />Log out everywhere else</button>}</div></div></section>
    <section hidden={at !== 'data'} className="card"><h2>Your data</h2><div className="duo"><div className="field" style={{ alignContent: 'start', justifyItems: 'start', gap: 12 }}><h3>Take a copy</h3><p className="mid">Your videos, characters and credit history in one file.</p><a className="btn pale" href="/api/account" download><DownloadSimple weight="bold" />Download my data</a></div><div className="field" style={{ alignContent: 'start', justifyItems: 'start', gap: 12 }}><h3>Leave Jellycut</h3><p className="mid">Deletes your account, videos, characters and credits for good.</p><button className="btn" style={{ color: 'var(--bad)', background: '#FFE7E4' }} onClick={() => bye.current.showModal()}>Delete my account</button></div></div></section></div>
    <dialog ref={bye} aria-label="Delete account"><form className="kbd" style={{ display: 'grid', gap: 18 }} onSubmit={kill}><h2 style={{ fontSize: 32 }}>Delete everything?</h2><p>Your {videos} video{videos === 1 ? '' : 's'}, your characters and {me.credits} credits will be gone. This cannot be undone.</p><label className="field"><span>Your password</span><input className="inp" type="password" name="password" autoComplete="current-password" required /></label>{msg?.bad && <p className="err" role="alert">{msg.t}</p>}<div className="row"><button type="button" className="btn pale" onClick={() => bye.current.close()}>Keep my account</button><button className="btn" style={{ background: 'var(--bad)', color: '#fff' }}>Delete it all</button></div></form></dialog>
    {msg && <div className={`toast ${msg.bad ? 'badt' : ''}`} role="status">{msg.t}</div>}</div>;
}
