import { Check, CheckCircle, Coins, PlusCircle } from '@phosphor-icons/react/ssr';
import { requireUser } from '@/lib/auth';
import { all } from '@/lib/db.mjs';
import { publicSettings } from '@/lib/people';
import { billingState, catalog, checkoutEnabled } from '@/lib/whop.mjs';
import { planCards } from '@/components/Site';
import { Ask } from '@/components/Ask';
import { WhopCheckout, WhopStatus } from '@/components/WhopBilling';

const cast = { free: 'cat', starter: 'fox', creator: 'monster', pro: 'knight' };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function PlanAction({ plan, current, subscription, pending, whop, waiting }) {
  if (plan.id === current) return <span className="planNote"><CheckCircle weight="fill" size={20} /> Your plan</span>;
  if (!plan.price) return <span className="planNote">Free to start</span>;
  if (subscription) return <a className="planNote" href="#subscription">Manage in Whop</a>;
  if (whop) return current === 'free'
    ? <WhopCheckout item={plan.id} name={plan.name} resume={pending} />
    : <span className="planNote">Contact us to switch</span>;
  return <Ask kind="plan" item={plan.id} waiting={waiting} label={`Request ${plan.name}`} />;
}

export default async function Page({ searchParams }) {
  const u = await requireUser(), settings = publicSettings(), plans = planCards(settings);
  const current = plans.find(p => p.id === u.plan) || plans[0];
  const log = all('SELECT id,delta,reason,created FROM ledger WHERE user=? ORDER BY id DESC LIMIT 40', u.id);
  const waiting = all("SELECT item FROM orders WHERE user=? AND status='pending'", u.id).map(x => x.item);
  const left = Math.floor(u.credits / settings.creditsPer45);
  const enabled = catalog.filter(x => checkoutEnabled(settings, x.id)).map(x => x.id);
  const { subscription, pending, pendingItems } = billingState(u.id);
  const returned = (await searchParams).whop === 'return';
  return <div className="billing">
    <header className="bar"><h1>Plans &amp; credits</h1><span className="planPill">{current.name} plan</span></header>
    <div id="subscription">
      {(enabled.length > 0 || subscription) && <WhopStatus subscription={subscription} pending={pending} returned={returned} credits={u.credits} current={u.plan} />}
    </div>
    <section className="balanceStrip" aria-label="Credit balance">
      <div className="balanceSummary">
        <Coins weight="duotone" size={34} />
        <div><b className="num">{u.credits} {u.credits === 1 ? 'credit' : 'credits'} left</b>
          <p>{left ? `Enough for ${left} ${left === 1 ? 'video' : 'videos'} of 45 seconds.` : 'A 45-second export needs ' + settings.creditsPer45 + ' credits.'} Re-export for {settings.reExport} {settings.reExport === 1 ? 'credit' : 'credits'}.</p>
        </div>
      </div>
      {settings.packs.map(p => <div className="packOffer" id={p.id} key={p.id}>
        <PlusCircle weight="duotone" size={28} />
        <div><b>{p.name}</b><p>${p.price} one time</p></div>
        {enabled.includes(p.id)
          ? <div><WhopCheckout item={p.id} name={p.name} pack resume={pendingItems.includes(p.id)} /></div>
          : <Ask kind="pack" item={p.id} label="Request pack" waiting={waiting.includes(p.id)} />}
      </div>)}
    </section>
    <h2 className="bh">Monthly plans</h2>
    <div className="planGrid">
      {plans.map(p => {
        const auto = enabled.includes(p.id);
        const available = auto && u.plan === 'free' && !subscription;
        return <article key={p.id} id={p.id} className={`tier tier-${p.id}${available ? ' direct' : ''}`} aria-labelledby={`tier-${p.id}`}>
          <div className="tierHead">
            <h3 id={`tier-${p.id}`}>{p.name}</h3>
            <div className="tierPrice num">${p.price}<span>{p.price ? ' / month' : ' forever'}</span></div>
            {cast[p.id] && <img src={`/art/characters/${cast[p.id]}/happy.webp`} alt="" />}
          </div>
          <div className="tierBody">
            <b>{p.credits} credits {p.price ? 'a month' : 'to start'}</b>
            <p>{p.videos} {p.videos === 1 ? 'video' : 'videos'} of 45 seconds</p>
            <ul>{p.lines.map(line => <li key={line}><Check weight="bold" />{line}</li>)}</ul>
            <PlanAction plan={p} current={u.plan} subscription={subscription} pending={pendingItems.includes(p.id)} whop={auto} waiting={waiting.includes(p.id)} />
          </div>
        </article>;
      })}
    </div>
    <p className="billingHelp">{enabled.length ? 'Subscriptions renew monthly. Manage or cancel in Whop. Credit packs are one-time purchases and keep your plan unchanged.' : settings.paymentsNote}</p>
    <h2 className="bh">Credit history</h2>
    <ul className="hist">{log.map(l => <li key={l.id}>
      <b className={`num ${l.delta > 0 ? 'up' : ''}`}>{l.delta > 0 && '+'}{l.delta}</b>
      <span className="grow">{l.reason}</span><time className="mid">{day(l.created)}</time>
    </li>)}{!log.length && <li className="mid">No credit activity yet.</li>}</ul>
  </div>;
}
