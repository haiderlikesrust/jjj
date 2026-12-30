'use client';
import { useState, useRef, useEffect } from 'react';
import { X, Play, Pause, ArrowCounterClockwise } from '@phosphor-icons/react/ssr';
import { call } from '../api';
import { Film } from '../Film';

export function History({ id, revision, current, working, close, restored }) {
  const modal = useRef(null), url = '/api/videos/' + id + '/versions';
  const [items,setItems] = useState(null), [label,setLabel] = useState(''), [error,setError] = useState('');
  const [preview,setPreview] = useState(null), [playing,setPlaying] = useState(false);
  const [busy,setBusy] = useState(false), [confirm,setConfirm] = useState(false);
  useEffect(() => {
    const el = modal.current;
    el.showModal();
    call(url).then(r => setItems(r.versions)).catch(e => setError(e.message));
    return () => el.close();
  }, [url]);
  const run = async (action,key) => {
    setBusy(true); setError(''); setConfirm(false); setPlaying(false);
    try {
      if (action === 'preview') {
        const v = await call(url + '?version=' + key);
        setPreview({ ...v, key });
      } else {
        const r = await call(url,'POST',{ action, revision, label, version:key });
        if (action === 'restore') restored(r);
        else { setItems(r.versions); setLabel(''); setPreview(null); }
      }
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const project = preview?.project || current;
  return <dialog ref={modal} className="versions" aria-label="Version history" onCancel={e => busy ? e.preventDefault() : close()}>
    <header className="row"><h2 className="grow">Version history</h2>
      <button className="btn ic pale" aria-label="Close history" disabled={busy} onClick={close}><X /></button>
    </header>
    <div className="version-grid">
      <div className="version-view">
        <Film key={preview?.key || 'current'} project={project} playing={playing} at={project.scenes[0].seconds * 0.65} label="Version preview" />
        <button className="btn s pale" onClick={() => setPlaying(!playing)}>{playing ? <Pause/> : <Play/>}{playing ? 'Pause' : 'Preview'}</button>
        <small>{preview ? preview.title : 'Current draft'}</small>
      </div>
      <div className="version-list">
        <form className="row" onSubmit={e => { e.preventDefault(); run('save'); }}>
          <input className="inp" aria-label="Version name" placeholder="Name this version" maxLength={60} value={label} onChange={e => setLabel(e.target.value)} />
          <button type="submit" disabled={busy} className="btn ink s">Save version</button>
        </form>
        <p className="sm mid">The last 30 versions are kept, including automatic saves.</p>
        {error && <p role="alert" className="err">{error}</p>}
        {!items && !error && <p role="status">Loading versions…</p>}
        {items?.length === 0 && <p className="sm mid">Save a version here or start editing to create a backup.</p>}
        <div className="versions-scroll">
          {items?.map(v => <button key={v.id} disabled={busy} aria-pressed={v.id===preview?.key} onClick={() => run('preview',v.id)}>
            <b>{v.label}</b><small>{v.title} · {v.seconds}s</small>
            <small>{new Date(v.created).toLocaleString()}</small>
          </button>)}
        </div>
        {preview && (working ? <p className="sm">You can restore after export finishes.</p> : confirm ?
          <div className="confirm-restore"><p className="sm">Replace your draft? A backup will be saved first. Previous exports stay unchanged.</p>
            <div className="row"><button className="btn s pale" onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn s red" onClick={() => run('restore',preview.key)}>Confirm restore</button></div></div> :
          <button className="btn s ink" disabled={busy} onClick={() => setConfirm(true)}><ArrowCounterClockwise />Restore this version</button>)}
      </div>
    </div>
  </dialog>;
}
