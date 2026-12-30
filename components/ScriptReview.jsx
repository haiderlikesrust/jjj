'use client';
import { useEffect, useRef } from 'react';
import { ArrowUp, ArrowDown, ArrowRight, Trash, X } from '@phosphor-icons/react/ssr';
import { duration, exportCost } from '@/lib/timing.mjs';

const labels = { text:'Caption or narration', title:'On-screen title', label:'Label', label2:'Second label', lines:'Lines', value:'Value', value2:'Second value', count:'Count', unit:'Unit', act:'Action' };
const limits = { text:400, title:120, label:60, label2:60, lines:2000, value:14, value2:14, count:7, unit:8, act:500 };
const revised = (list,i,next) => list.map((v,n) => n === i ? next : v);

export function ScriptReview({ draft, change, approve, back, writer, talk, per45, error }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  const { review } = draft, { scenes } = review, total = duration(scenes);
  const edit = patch => change({ ...draft, review:{ ...review, ...patch } });
  const move = (i,delta) => {
    const order = [...scenes], [row] = order.splice(i,1);
    if (delta) order.splice(i+delta,0,row);
    edit({ scenes:order });
  };
  return <dialog ref={dialog} className="script-check" aria-label="Review script" onCancel={back}>
    <form onKeyDown={e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); }} onSubmit={e => { e.preventDefault(); approve(); }}>
      <header>
        <div className="row"><h2 className="grow">Review your script</h2>
          <button type="button" className="btn pale ic" onClick={back} aria-label="Back to idea"><X /></button>
        </div>
        <p className="sm mid">{scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'} · About {total}s · Estimated export cost of {exportCost(total,per45)} credits</p>
      </header>
      <div className="script-body">
        <label className="field"><span>Video title</span><input className="inp" maxLength={80} required value={review.title} onChange={e => edit({ title:e.target.value })} /></label>
        {scenes.map((s,i) => {
          const patch = o => edit({ scenes:revised(scenes,i,{ ...s,...o }) });
          return <section key={s.index} className="script-scene">
            <div className="row">
              <strong className="grow">Scene {i+1} <small>{s.seconds}s</small></strong>
              <button type="button" className="btn ic" aria-label={'Move scene '+(i+1)+' up'} disabled={!i} onClick={() => move(i,-1)}><ArrowUp /></button>
              <button type="button" className="btn ic" aria-label={'Move scene '+(i+1)+' down'} disabled={i===scenes.length-1} onClick={() => move(i,1)}><ArrowDown /></button>
              <button type="button" className="btn ic" aria-label={'Remove scene '+(i+1)} disabled={scenes.length===1} onClick={() => move(i,0)}><Trash /></button>
            </div>
            {s.place && <p className="script-place">{s.place}</p>}
            {s.cast.map((c,k) => <fieldset key={k}>
              <legend>{c.name}</legend>
              {c.actions.map((action,j) => <input key={j} className="inp" value={action} maxLength={writer ? 200 : 500} aria-label={c.name+' action '+(j+1)} placeholder="What happens" onChange={e => patch({ cast:revised(s.cast,k,{ ...c, actions:revised(c.actions,j,e.target.value) }) })} />)}
            </fieldset>)}
            {s.says.map((q,j) => {
              const update = o => patch({ says:revised(s.says,j,{ ...q,...o }) });
              return <div key={j} className="review-line">
                <select aria-label="Speaker" value={q.who} onChange={e => update({who:e.target.value})}>
                  {[...new Set([q.who,...s.cast.map(c => c.name),'Narrator'])].map(w => <option key={w}>{w}</option>)}
                </select>
                <textarea className="inp" aria-label={'Dialogue '+(j+1)} rows={2} maxLength={160} value={q.text} onChange={e => update({ text:e.target.value })} />
              </div>;
            })}
            {Object.entries(s.words).map(([k,v]) => <label className="field" key={k}><span>{labels[k]}</span>
              <textarea className="inp" rows={k==='lines' ? 4 : v.length>80 ? 3 : 1} maxLength={limits[k]} placeholder="Optional" value={v} onChange={e => patch({ words:{ ...s.words,[k]:e.target.value } })} />
            </label>)}
          </section>;
        })}
      </div>
      <footer>
        {error && <p role="alert" className="err">{error}</p>}
        <p className="sm mid">{writer ? 'Approval starts artwork' + (talk ? ' and voice recording. Timing may change to fit speech.' : '. Voices are off.') : 'Approval opens your video in the editor. Local mode uses the built-in cast.'}</p>
        <div className="row"><button className="btn pale" type="button" onClick={back}>Back to idea</button><span className="grow" />
          <button className="btn red" type="submit">Approve & create <ArrowRight weight="bold" /></button>
        </div>
      </footer>
    </form>
  </dialog>;
}
