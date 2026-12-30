'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react'; import { useRouter } from 'next/navigation'; import { ArrowsClockwise, X, Plus, Trash } from '@phosphor-icons/react/ssr'; import { call } from './api'; import { STYLES } from '@/lib/catalog.mjs';
const day = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
const JOB = { queued: ['Waiting', 'blue'], rendering: ['Being made', 'blue'], done: ['Done', 'good'], failed: ['Failed', 'bad'], cancelled: ['Cancelled', ''] };
export function Refresh({ every }) {
  const r = useRouter(), [pending, start] = useTransition();
  const [live, setLive] = useState(!!every);
  const refresh = () => start(() => r.refresh());
  useEffect(() => {
    if (!every || !live) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]')) refresh(); }, every);
    return () => clearInterval(t);
  }, [every, live, r]);
  return <div className="row">{every && <button aria-pressed={live} className="liveToggle" onClick={() => setLive(!live)}>{live ? 'Live' : 'Paused'}</button>}
    <button className="btn white s" disabled={pending} onClick={refresh}><ArrowsClockwise weight="bold" />Refresh</button></div>;
}

function useAct() {
  const r = useRouter(), [m, setM] = useState(null), inFlight = useRef(false);
  useEffect(() => { if (!m) return; const t = setTimeout(() => setM(null), 4500); return () => clearTimeout(t); }, [m]);
  const act = async (body, ok = 'Done') => {
    if (inFlight.current) return false;
    inFlight.current = true;
    try {
      await call('/api/admin', 'POST', body);
      setM({ text:ok });
      r.refresh();
      return true;
    } catch (e) { setM({ text:e.message, error:true }); return false; }
    finally { inFlight.current = false; }
  };
  return [act, m && <div className={m.error ? 'toast badt' : 'toast'} role="status">{m.text}</div>];
}
function AccountSummary({ account, onLeave }) {
  const { user, billing, payments } = account;
  const plan = billing.subscription;
  return <section className="accountSummary" aria-label="Account summary">
    <div className="row">
      <b className="grow">${payments.paid.toFixed(2)} paid · {payments.count} {payments.count === 1 ? 'order' : 'orders'}</b>
      <span className={'tag ' + (user.status === 'active' ? 'good' : 'bad')}>{user.status === 'active' ? 'Active' : 'Paused'}</span>
    </div>
    <p>Joined {day(user.created)}</p>
    {billing.managed && <p>Whop subscription{plan && <> · {plan.name} · {plan.status}
      {plan.canceling ? ' · Cancels at period end' : ''}{plan.end ? ' · Period ends ' + day(plan.end) : ''}</>}</p>}
    {billing.pending && <p>Unconfirmed Whop checkout in the past 24 hours</p>}
    <div className="row">
      {[['orders','Orders'],['videos','Exports'],['log','Activity']].map(([path,label]) =>
        <Link key={path} className="btn white s" onNavigate={onLeave}
          href={{ pathname:'/admin/' + path, query:{q:user.email} }}>{label}</Link>)}
    </div>
  </section>;
}

export function People({ rows, plans, meId }) {
  const [act, toast] = useAct(), d = useRef(null), [u, setU] = useState(null), [amt, setAmt] = useState(''), [why, setWhy] = useState(''), [note, setNote] = useState('');
  const [failure, setFailure] = useState(''), current = useRef(null);
  const [updating, setUpdating] = useState(false);
  const dirty = u && note !== u.user.note;
  const closeAccount = () => {
    if (!updating && (!dirty || confirm('Discard your unsaved private note?'))) d.current.close();
  };
  const load = async (id, resetNote = true) => {
    try {
      const x = await call(`/api/admin?user=${encodeURIComponent(id)}`);
      if (current.current === id) { setU(x); if (resetNote) setNote(x.user.note); setFailure(''); }
    } catch (e) { if (current.current === id) setFailure(e.message); }
  };
  const open = id => {
    current.current = id;
    setU(null); setAmt(''); setWhy(''); setFailure(''); d.current.showModal(); load(id);
  };
  const run = async (body, ok) => {
    if (updating) return false;
    setUpdating(true);
    try {
      if (!(await act(body, ok)) || current.current !== body.user) return false;
      await load(body.user, 'note' in body);
      return true;
    } finally { setUpdating(false); }
  };
  return <><div className="tw"><table><thead><tr><th>Person</th><th>Plan</th><th className="r">Credits</th><th className="r">Videos</th><th className="r">Paid</th><th>Last seen</th><th>State</th><th><span className="sr">Open</span></th></tr></thead><tbody>{rows.map((x) => <tr key={x.id}><td><b>{x.name}</b>{x.role === 'admin' && <span className="tag blue" style={{ marginLeft: 8 }}>Admin</span>}<div className="mid sm">{x.email}</div></td><td data-label="Plan">{plans.find((p) => p.id === x.plan)?.name}</td><td data-label="Credits" className="r">{x.credits}</td><td data-label="Videos" className="r">{x.videos}</td><td data-label="Paid" className="r">${x.paid || 0}</td><td data-label="Last seen" className="mid" suppressHydrationWarning>{day(x.seen)}</td><td data-label="State"><span className={`tag ${x.status === 'active' ? 'good' : 'bad'}`}>{x.status === 'active' ? 'Active' : 'Paused'}</span></td><td className="r"><button className="btn pale s" onClick={() => open(x.id)} aria-label={`Manage ${x.name}`}>Manage</button></td></tr>)}</tbody></table></div>
    <dialog ref={d} aria-label="Manage person" onClose={() => { current.current = null; }} onCancel={e => { e.preventDefault(); closeAccount(); }} onClick={e => e.target === d.current && closeAccount()} style={{ width: 760 }}><div inert={updating} aria-busy={updating} style={{ padding: 28, display: 'grid', gap: 24 }}><div className="row"><div className="grow"><h2 style={{ fontSize: 32 }}>{u?.user.name || (failure ? 'Could not load account' : 'Loading…')}</h2><p className="mid">{u?.user.email}</p></div><button className="btn pale ic" aria-label="Close" onClick={closeAccount}><X weight="bold" /></button></div>{failure && <p role="alert" className="err">{failure}</p>}{u && <>
      <AccountSummary account={u} onLeave={event => {
        if (dirty && !confirm('Discard your unsaved private note?')) event.preventDefault();
      }} />
      <form className="box" style={{ display: 'grid', gap: 14 }} onSubmit={(e) => { e.preventDefault(); if (!confirm(`Change ${u.user.email} from ${u.user.credits} to ${u.user.credits + Number(amt)} credits?`)) return; run({ action: 'credits', user: u.user.id, amount: +amt, reason: why }, 'Credits changed').then(ok => { if (ok) { setAmt(''); setWhy(''); } }); }}><h3>{u.user.credits} credits</h3><div className="row" style={{ flexWrap: 'wrap', alignItems: 'end' }}><label className="field" style={{ width: 130 }}><span>Add or remove</span><input className="inp" type="number" required value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="50 or -50" /></label><label className="field grow" style={{ minWidth: 180 }}><span>Reason (the customer sees this)</span><input className="inp" required maxLength={80} value={why} onChange={(e) => setWhy(e.target.value)} /></label><button className="btn ink">Apply</button></div></form>
      <div className="cols"><label className="field"><span>Plan</span><select className="inp" value={u.user.plan} disabled={u.billing.managed} onChange={e => {
        if (confirm(`Change ${u.user.email} to ${e.target.selectedOptions[0].text}? This changes access only. Credits and Whop billing stay the same.`)) {
          run({ action:'user', user:u.user.id, plan:e.target.value }, 'Plan changed');
        }
      }}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><small className="mid sm">{u.billing.managed ? 'Manage this subscription in Whop.' : 'Changing the plan does not add credits.'}</small></label><label className="field"><span>Role</span><select className="inp" disabled={u.user.id === meId} value={u.user.role} onChange={(e) => { if (e.target.value === 'admin' && !confirm(`Give ${u.user.email} full admin control?`)) return; run({ action: 'user', user: u.user.id, role: e.target.value }, 'Role changed'); }}><option value="user">Customer</option><option value="admin">Admin</option></select></label></div>
      <label className="field"><span>Private note</span><textarea className="inp" rows={2} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></label>
      {dirty && <div className="row">
        <button type="button" className="btn ink s" onClick={() => run({ action:'user', user:u.user.id, note }, 'Note saved')}>Save note</button>
        <button type="button" className="btn pale s" onClick={() => setNote(u.user.note)}>Discard</button>
      </div>}
      <div className="cols"><section><h3 style={{ marginBottom: 8 }}>Credit history</h3>{!u.ledger.length && <p className="mid sm">No credit changes yet.</p>}<table><tbody>{u.ledger.map((l, i) => <tr key={i}><td style={{ paddingLeft: 0 }}>{l.reason}<div className="mid sm">{day(l.created)}</div></td><td className="r">{l.delta > 0 ? '+' : ''}{l.delta}</td></tr>)}</tbody></table></section><section><h3 style={{ marginBottom: 8 }}>Videos</h3>{!u.videos.length && <p className="mid sm">No videos yet.</p>}<table><tbody>{u.videos.map((v) => <tr key={v.id}><td style={{ paddingLeft: 0 }}>{v.exports ? <a href={`/api/videos/${v.id}/file`} target="_blank" style={{ textDecoration: 'underline' }}>{v.title}</a> : v.title}</td><td className="r">{v.exports} export{v.exports === 1 ? '' : 's'}</td></tr>)}</tbody></table></section></div>
      {u.user.id !== meId && <button className="btn pale" style={{ justifySelf: 'start', color: u.user.status === 'active' ? 'var(--bad)' : 'var(--good)' }} onClick={() => (u.user.status !== 'active' || confirm('Pause this account? They will be logged out.')) && run({ action: 'user', user: u.user.id, status: u.user.status === 'active' ? 'blocked' : 'active' }, 'Saved')}>{u.user.status === 'active' ? 'Pause account' : 'Reopen account'}</button>}</>}{toast}</div></dialog></>;
}
export function Jobs({ rows }) { const [act, toast] = useAct(), b = (j, d, t) => <button key={d} className="btn pale s" onClick={() => (d === 'front' || confirm(`${t} for “${j.title}” (${j.email})?`)) && act({ action: 'job', job: j.id, do: d })}>{t}</button>;
  return <><div className="tw"><table><thead><tr><th>Video</th><th>State</th><th className="r">Credits</th><th className="r">Took</th><th>Asked</th><th><span className="sr">Actions</span></th></tr></thead><tbody>{rows.map((j) => <tr key={j.id}><td style={{ maxWidth: 360 }}><b>{j.title}</b><div className="mid sm">{j.email}</div><small className="recordId">{j.id}</small>{j.error && j.status !== 'done' && <details className="sm err"><summary>What went wrong</summary><pre style={{ whiteSpace: 'pre-wrap', fontSize: 13, overflowWrap: 'anywhere' }}>{j.error}</pre></details>}</td><td data-label="State"><span className={`tag ${JOB[j.status][1]}`}>{JOB[j.status][0]}{j.status === 'rendering' ? ` ${j.progress}%` : ''}</span></td><td data-label="Credits" className="r">{j.credits}{j.refunded ? <div className="mid sm">returned</div> : ''}</td><td data-label="Duration" className="r">{j.took ? `${j.took.toFixed(0)}s` : ''}</td><td data-label="Requested" className="mid" suppressHydrationWarning>{day(j.created)}</td><td><div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>{j.status === 'done' && <a className="btn pale s" href={`/api/videos/${j.video}/file`} target="_blank">Watch</a>}{j.status === 'queued' && [b(j, 'front', 'Move first'), b(j, 'cancel', 'Cancel')]}{['failed', 'cancelled'].includes(j.status) && b(j, 'retry', 'Try again')}{['done', 'failed'].includes(j.status) && j.credits > 0 && !j.refunded && b(j, 'refund', 'Return credits')}</div></td></tr>)}</tbody></table></div>{toast}</>; }
export function Orders({ rows }) { const [act, toast] = useAct();
  return <><div className="tw"><table><thead><tr><th>Person</th><th>Item</th><th className="r">Price</th><th className="r">Credits</th><th>Asked</th><th>State</th><th><span className="sr">Actions</span></th></tr></thead><tbody>{rows.map((o) => <tr key={o.id}><td><b>{o.name}</b><div className="mid sm">{o.email}</div></td><td>{o.label}<div className="mid sm">{o.id.startsWith('whop:') ? 'Whop' : 'Manual'}</div><small className="recordId">{o.id}</small></td><td data-label="Price" className="r">${o.amount}</td><td data-label="Credits" className="r">{o.credits}</td><td data-label="Requested" className="mid" suppressHydrationWarning>{day(o.created)}</td><td data-label="State"><span className={`tag ${{ paid: 'good', pending: 'warn', declined: '', refunded: '', disputed: 'warn', superseded: '' }[o.status]}`}>{{ paid: 'Paid', pending: 'Waiting', declined: 'Declined', refunded: 'Refunded', disputed: 'Disputed', superseded: 'Paid via Whop instead' }[o.status]}</span></td><td>{o.status === 'pending' && !o.id.startsWith('whop:') && <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}><button className="btn ink s" onClick={() => confirm(`Only do this after you received $${o.amount} from ${o.email}. Mark as paid?`) && act({ action: 'order', order: o.id, status: 'paid' }, 'Paid. Plan and credits are on.')}>Mark as paid</button><button className="btn pale s" onClick={() => confirm(`Decline the manual request from ${o.email}?`) && act({ action: 'order', order: o.id, status: 'declined' }, 'Declined')}>Decline</button></div>}</td></tr>)}</tbody></table></div>{toast}</>; }
const Tog = ({ v, on, children }) => <label className="tog"><input type="checkbox" role="switch" checked={!!v} onChange={(e) => on(e.target.checked)} />{children}</label>;
const F = ({ l, h, ...p }) => <label className="field"><span>{l}</span><input className="inp" {...p} />{h && <small className="mid sm">{h}</small>}</label>;
function OfferBadge({ offer, item }) {
  if (!offer) return <span className="tag">Manual</span>;
  const matches = Number(item.price) === offer.price && Number(item.credits) === offer.credits &&
    (!offer.characters || (!item.watermark && Number(item.characters) === offer.characters));
  return <span className={`tag ${matches && offer.ready ? 'good' : 'warn'}`}
    title={`Whop expects ${offer.price} and ${offer.credits} credits`}>{!matches ? 'Whop mismatch' : offer.ready ? 'Whop configured' : 'Check Whop setup'}</span>;
}
export function PlanForm({ plans, packs, offers }) {
  const [act, toast] = useAct(), [P, setP] = useState(plans.map((p) => ({ ...p, perks: p.perks.join('\n') }))), [Q, setQ] = useState(packs), up = (i, o) => setP(P.map((p, k) => (k === i ? { ...p, ...o } : p))), uq = (i, o) => setQ(Q.map((p, k) => (k === i ? { ...p, ...o } : p)));
  return <form className="adminPlans" onSubmit={(e) => { e.preventDefault(); act({ action: 'settings', values: { plans: P.map((p) => ({ ...p, credits: +p.credits, characters: +p.characters, priority: +p.priority, perks: p.perks.split('\n') })), packs: Q.map((q) => ({ ...q, credits: +q.credits })) } }, 'Saved. The website shows it now.'); }}><div className="cols">{P.map((p, i) => <section key={p.id} className="box" style={{ display: 'grid', gap: 14 }}><div className="row"><h3 className="grow">{p.name}</h3>{p.id !== 'free' && <OfferBadge item={p} offer={offers.find(x => x.id === p.id)} />}</div><F l="Name" value={p.name} maxLength={20} required onChange={(e) => up(i, { name: e.target.value })} /><div className="cols" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>{p.id !== 'free' && <><F l="Price a month ($)" type="number" min="0" step="0.01" value={p.price} onChange={(e) => up(i, { price: e.target.value })} /><F l="Credits a month" type="number" min="0" value={p.credits} onChange={(e) => up(i, { credits: e.target.value })} /></>}<F l="Saved characters" type="number" min="0" value={p.characters} onChange={(e) => up(i, { characters: e.target.value })} /><F l="Queue priority" type="number" min="0" max="9" value={p.priority} onChange={(e) => up(i, { priority: e.target.value })} /></div><label className="field"><span>Selling points, one per line</span><textarea className="inp" rows={4} value={p.perks} onChange={(e) => up(i, { perks: e.target.value })} /></label><Tog v={p.watermark} on={(v) => up(i, { watermark: v })}>Watermark on videos</Tog><Tog v={p.spicy} on={(v) => up(i, { spicy: v })}>Spicy scripts allowed</Tog></section>)}</div>
    <h2 style={{ fontSize: 28, margin: '38px 0 14px' }}>Credit packs</h2><div style={{ display: 'grid', gap: 10 }}>{Q.map((q, i) => <div key={i} className="box row" style={{ alignItems: 'end', flexWrap: 'wrap' }}><OfferBadge item={q} offer={offers.find(x => x.id === q.id)} /><div className="grow" style={{ minWidth: 160 }}><F l="Name" value={q.name} required onChange={(e) => uq(i, { name: e.target.value })} /></div><F l="Price ($)" type="number" min="0" step="0.01" value={q.price} onChange={(e) => uq(i, { price: e.target.value })} /><F l="Credits" type="number" min="1" value={q.credits} onChange={(e) => uq(i, { credits: e.target.value })} /><button type="button" className="btn ic" style={{ minHeight: 48 }} aria-label={`Remove ${q.name}`} onClick={() => setQ(Q.filter((_, k) => k !== i))}><Trash size={20} /></button></div>)}{Q.length < 6 && <button type="button" className="btn pale" style={{ justifySelf: 'start' }} onClick={() => setQ([...Q, { id: `p${Date.now().toString(36)}`, name: 'New pack', price: 10, credits: 40 }])}><Plus weight="bold" />Add a pack</button>}</div><div className="save"><button className="btn red">Save changes</button></div>{toast}</form>;
}
export function Controls({ s, writers, keySet }) {
  const [act, toast] = useAct(), [v, setV] = useState(s), set = (o) => setV({ ...v, ...o }), N = (k, l, h, x = {}) => <F l={l} h={h} type="number" value={v[k]} onChange={(e) => set({ [k]: e.target.value })} {...x} />, T = (k, l, h, n) => <F l={l} h={h} value={v[k]} maxLength={n} onChange={(e) => set({ [k]: e.target.value })} />, model = (k, l, list = writers) => <label className="field"><span>{l}</span><select className="inp" value={v[k]} onChange={(e) => set({ [k]: e.target.value })}>{list.map((w) => <option key={w}>{w}</option>)}</select></label>;
  return <form onSubmit={(e) => { e.preventDefault(); const o = { ...v }; for (const k of ['signupCredits', 'creditsPer45', 'reExport', 'maxSeconds', 'maxQueued', 'scriptsFree', 'scriptsPaid', 'changesFree', 'changesPaid', 'voicesFree', 'voicesPaid', 'renderCost', 'characterCredits']) o[k] = +o[k]; act({ action: 'settings', values: o }, 'Saved'); }}>
    <nav aria-label="Control sections" className="controlNav">
      <a href="#switches">Access</a><a href="#limits">Usage limits</a><a href="#models">AI models</a><a href="#messages">Messages</a><a href="#styles">Styles</a>
    </nav>
    <section className="sect" id="switches"><h2 style={{ fontSize: 28 }}>Access</h2><div className="set"><Tog v={v.signups} on={(x) => set({ signups: x })}>Allow new accounts</Tog><Tog v={v.making} on={(x) => set({ making: x })}>Allow exports</Tog><Tog v={v.spicy} on={(x) => set({ spicy: x })}>Allow spicy scripts</Tog><Tog v={v.characterMaker} on={(x) => set({ characterMaker: x })}>Draw characters with AI</Tog></div></section>
    <section className="sect" id="limits"><h2 style={{ fontSize: 28 }}>Credits and limits</h2><div className="set">{N('creditsPer45', 'Credits for 45 seconds', 'Shorter videos cost less')}{N('reExport', 'Credits to export again', 'After changes to a finished video')}{N('characterCredits', 'Credits to draw a character', 'Given back if the drawing fails')}{N('signupCredits', 'Free credits for new people')}{N('maxSeconds', 'Longest video (seconds)')}{N('maxQueued', 'Exports at once per person')}{N('scriptsFree', 'AI scripts a day, Free plan')}{N('scriptsPaid', 'AI scripts a day, paid plans')}{N('changesFree', 'AI changes a day, Free plan')}{N('changesPaid', 'AI changes a day, paid plans')}{N('voicesFree', 'Voice recordings a day, Free plan', 'New videos do not count')}{N('voicesPaid', 'Voice recordings a day, paid plans')}{N('renderCost', 'Your cost per video ($)', 'Used for the profit estimate', { step: '0.001' })}</div></section>
    <section className="sect" id="models"><div><h2 style={{ fontSize: 28 }}>AI models</h2><p className="mid" style={{ marginTop: 6 }}>{keySet ? 'Connected through OpenRouter.' : 'Not connected. Put OPENROUTER_API_KEY in the .env.local file and restart to switch it on.'}</p></div><div className="set">{model('writer', 'Normal scripts')}{model('spicyWriter', 'Spicy scripts')}{model('artist', 'Drawing people, places and characters')}</div></section>
    <section className="sect" id="messages"><h2 style={{ fontSize: 28 }}>Messages</h2><div className="set">{T('announcement', 'Announcement', 'Shown to everyone. Empty hides it.', 200)}{T('maintenance', 'Warning in the studio', 'For example: exports are slow today', 300)}{T('watermark', 'Watermark text', 'On videos from plans with a watermark', 40)}{T('paymentsNote', 'Note on the plan page', '', 400)}</div></section>
    <section className="sect" id="styles"><h2 style={{ fontSize: 28 }}>Styles customers can pick</h2><div className="set">{STYLES.map((x) => <Tog key={x.id} v={v.styles[x.id] !== false} on={(on) => set({ styles: { ...v.styles, [x.id]: on } })}>{x.name}</Tog>)}</div></section><div className="save"><button className="btn red">Save changes</button></div>{toast}</form>;
}
