'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from '@phosphor-icons/react/ssr';
import { WhopCheckout } from './WhopBilling';

export function PlanPicker({ plans, covers, current, member, whop = [] }) {
  const [id, setId] = useState((plans.find(p => p.id === 'creator') || plans[0]).id);
  const p = plans.find(x => x.id === id) || plans[0];
  const n = Math.min(60, Math.max(1, p.videos));
  const wide = Math.max(...[1, 2, 3, 4, 5].map(r => Math.min(1 / Math.ceil(n / r), 0.25 / r)));
  const href = plan => member ? '/app/billing#' + plan.id : plan.price ? '/signup?plan=' + plan.id : '/signup';

  return <div className="pp">
    <div className="ppl" role="group" aria-label="Plans">
      {plans.map(x => {
        const paid = x.price > 0;
        return <div key={x.id} className={`planRow ${x.id === id ? 'on' : ''}`}>
          <label>
            <input type="radio" name="plan" className="sr" checked={x.id === id} onChange={() => setId(x.id)} />
            <span className="grow"><b>{x.name}</b><small>{x.price ? `${x.videos} videos a month` : `${x.videos} video to try it`}{x.id === current && <em>Your plan</em>}</small></span>
            {paid ? <span className="sr">${x.price} a month</span>
              : <span className="ppc num">${x.price}{x.price > 0 && <small>a month</small>}</span>}
          </label>
          {paid && (whop.includes(x.id) ? <WhopCheckout price={x.price} item={x.id} name={x.name} onSelect={() => setId(x.id)} />
            : <Link className="ppc num priceAction" href={href(x)} aria-label={`View ${x.name} at ${x.price} a month`}>
              ${x.price}<ArrowRight size={17} weight="bold" /><small>a month</small>
            </Link>)}
        </div>;
      })}
    </div>
    <div className="ppr" aria-live="polite">
      <div className="ppv" key={id} style={{ '--w': `${(wide * 100).toFixed(3)}%` }} aria-hidden="true">
        {Array.from({ length: n }, (_, i) => <img key={i} src={`/examples/${covers[i % covers.length]}.webp`}
          alt="" loading="lazy" style={{ animationDelay: `${Math.min(i * 14, 420)}ms` }} />)}
      </div>
      <div className="ppb">
        <div><h3>{p.price ? `${p.videos} videos every month` : `${p.videos} free video, no card`}</h3>
          <p>{p.price ? `${p.credits} credits. A 45-second video uses ${p.each}.` : `${p.credits} credits to start. A 45-second video uses ${p.each}.`}</p>
        </div>
        <ul>{p.lines.map(l => <li key={l}><Check weight="bold" size={17} />{l}</li>)}</ul>
      </div>
      <div className="ppa"><Link className="btn red big" href={href(p)}>{p.price ? `Get ${p.name}` : 'Start free'}</Link></div>
    </div>
  </div>;
}
