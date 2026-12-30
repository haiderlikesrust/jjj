import Link from 'next/link';
import { ArrowRight, WarningCircle, CheckCircle, Pulse } from '@phosphor-icons/react/ssr';
import { requireAdmin } from '@/lib/auth';
import { overview } from '@/lib/stats';
import { ranges } from '@/lib/reports.mjs';
import { AdminTrends } from '@/components/AdminTrends';
import { Refresh } from '@/components/Admin';
import { STYLES } from '@/lib/catalog.mjs';
import { catalog, checkoutEnabled } from '@/lib/whop.mjs';
import { settings, one } from '@/lib/db.mjs';

const usd = n => n.toLocaleString('en-US', {style:'currency',currency:'USD'});
const num = n => n.toLocaleString('en-US');
function Facts({ title, list }) {
  return <section className="adminPanel facts">
    <h2>{title}</h2>
    <dl>{list.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}

export default async function Page({ searchParams }) {
  await requireAdmin();
  const o = overview((await searchParams).days), s = settings();
  const ready = catalog.filter(x => checkoutEnabled(s,x.id));
  const waiting = one("SELECT COUNT(*) n FROM support_tickets t WHERE status='open' AND (SELECT author FROM support_messages WHERE ticket=t.id ORDER BY id DESC LIMIT 1)='customer'").n;
  const alerts = [
    ...(waiting ? [['warn',waiting + (waiting===1?' support ticket needs a reply.':' support tickets need a reply.'),'/admin/support']] : []),
    ...o.todo,
    ...(ready.length < catalog.length ? [['warn', 'Whop checkout unavailable for ' + catalog.filter(x => !ready.includes(x)).map(x => x.name).join(', '), '/admin/plans']] : [])
  ];
  const links = [
    ['/admin/videos?status=queued','Queued exports',o.waiting],
    ['/admin/videos?status=rendering','Rendering',o.running],
    ['/admin/orders?status=pending','Pending orders',o.pending],
    ['/admin/plans','Whop offers configured',ready.length + ' / ' + catalog.length]
  ];
  return <>
    <div className="bar overviewBar">
      <div><h1>Overview</h1><p className="mid">Customers, payments and export activity</p></div>
      <div className="rangeTools">
        <nav aria-label="Report period">{ranges.map(n => <Link key={n} href={`/admin?days=${n}`} aria-current={o.report.days === n ? 'page' : undefined}>{n} days</Link>)}</nav>
        <Refresh />
      </div>
    </div>
    <div className="reportLayout">
      <AdminTrends report={o.report} />
      <section className="adminPanel liveQueue">
        <h2><Pulse size={23} weight="bold" />Operations</h2>
        <span className={`tag ${o.alive ? 'good' : 'bad'}`}>{o.alive ? <CheckCircle weight="fill" /> : <WarningCircle weight="fill" />}Render worker {o.alive ? 'online' : 'offline'}</span>
        {links.map(([href,n,v]) => <Link key={href} href={href}><span>{n}</span><b>{v}</b><ArrowRight size={15} /></Link>)}
        <small>Last 50 exports · {o.took ? o.took.toFixed(1) + 's average' : 'No completions yet'}</small>
      </section>
    </div>
    {alerts.length > 0 && <section className="adminAlerts" aria-label="Needs attention">
      {alerts.map(([kind,label,href]) => <Link key={label} className={kind} href={href}><WarningCircle size={18} weight="fill" /><span>{label}</span><ArrowRight weight="bold" /></Link>)}
    </section>}
    <div className="factGrid">
      <Facts title="Customers" list={[[ 'Total',num(o.people)],['Joined in 7 days',num(o.fresh)],['Active in 7 days',num(o.active)],['Paid plans',num(o.paying)],['Credits held',num(o.credits)]]} />
      <section className="adminPanel planMix"><h2>Plan breakdown</h2>{o.plans.map(p => <Link key={p.id} href={`/admin/users?role=user&plan=${p.id}`}>
        <span>{p.name}</span><b>{p.n}</b><i><i style={{ width:(100*p.n / Math.max(1,o.people))+'%' }} /></i>
      </Link>)}</section>
      <Facts title="Month to date" list={[[ 'Paid orders',usd(o.revenue)],['AI usage',usd(o.ai)],['Estimated render cost',usd(o.making)],['After these costs',usd(o.left)],['All-time paid',usd(o.allTime)]]} />
    </div>
    <div className="detailGrid">
      <section className="adminPanel"><h2>Popular styles</h2>
        {o.styles.length ? <div className="tw"><table><thead><tr><th>Style</th><th className="r">Videos</th><th className="r">Exports</th></tr></thead><tbody>
          {o.styles.map(row => <tr key={row.style}><td>{STYLES.find(x => x.id === row.style)?.name || row.style}</td><td className="r">{row.n}</td><td className="r">{row.made}</td></tr>)}
        </tbody></table></div> : <p className="mid">No videos yet.</p>}
      </section>
      <section className="adminPanel"><h2>AI usage this month</h2>
        {o.models.length ? <div className="tw"><table><thead><tr><th>Model</th><th>Calls</th><th>Failed</th><th>Tokens in / out</th><th>Cost</th></tr></thead>
          <tbody>{o.models.map(m => <tr key={m.model}><td>{m.model.split('/').at(-1)}</td><td>{m.n}</td><td>{m.f}</td><td>{num(m.i)} / {num(m.o)}</td><td>{usd(m.c)}</td></tr>)}</tbody></table></div> : <p className="mid">No AI requests yet.</p>}
      </section>
    </div>
  </>;
}
