'use client';
import { SupportChat } from './Support';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link'; import { usePathname } from 'next/navigation'; import { Plus, ArrowUpRight, MaskHappy, Coins, GearSix, SignOut, DotsThree, X, ShieldCheck, Megaphone, Headset, ChartBar, Users, FilmSlate, Receipt, SlidersHorizontal, Tag, ListChecks, ArrowLeft } from '@phosphor-icons/react/ssr'; import { Logo } from './Logo'; import { call } from './api';
const USER = [['/app', 'Videos', FilmSlate], ['/app/characters', 'Characters', MaskHappy], ['/app/new', 'New video', Plus], ['/app/billing', 'Billing', Coins], ['/app/settings', 'Settings', GearSix]];
const ADMIN = [['/admin', 'Overview', ChartBar], ['/admin/users', 'People', Users], ['/admin/videos', 'Exports', FilmSlate], ['/admin/orders', 'Orders', Receipt], ['/admin/support','Support',Headset], ['/admin/plans', 'Plans', Tag], ['/admin/advertising','Ad planner',Megaphone], ['/admin/settings', 'Controls', SlidersHorizontal], ['/admin/log', 'Activity', ListChecks]];
export function Shell({ me, admin, waiting = 0, supportWaiting:initialWaiting = 0, children }) {
  const p = usePathname(), items = admin ? ADMIN : me.role === 'admin' ? [...USER, ['/admin', 'Admin', ShieldCheck]] : USER;
  const menu = useRef(null);
  const [supportWaiting,setSupportWaiting]=useState(initialWaiting);
  useEffect(()=>{
    if (!admin) return;
    setSupportWaiting(initialWaiting);
    const receive=e=>setSupportWaiting(e.detail);
    window.addEventListener('support-waiting',receive);
    return ()=>window.removeEventListener('support-waiting',receive);
  },[admin,initialWaiting]);
  const logout = async () => {
    await call('/api/auth', 'POST', { action: 'logout' });
    location.href = '/';
  };
  return <div className={admin ? 'app adminApp' : 'app studioApp'}>
    {!admin && <header className="studioMobile">
      <Logo href="/app" />
      <Link href="/app/billing"><Coins size={20} weight="fill" />{me.credits} {me.credits === 1 ? 'credit' : 'credits'}</Link>
      <button onClick={logout} aria-label="Log out"><SignOut size={20} /></button>
    </header>}
    <aside className="side">
      <Logo href={admin ? '/admin' : '/app'} />
      {admin && <div className="adminName"><ShieldCheck size={18} weight="fill" />Admin</div>}
      <nav aria-label={admin ? 'Admin' : 'Studio'}>
        {items.map(([h, n, I], index) => {
          const active = p === h || (h !== '/app' && h !== '/admin' && p.startsWith(h + '/'));
          return <Link key={h} href={h} className={`${admin && index >= 4 ? 'adminSecondary' : h === '/app/new' ? 'navCreate' : ''} ${active ? 'on' : ''}`} aria-current={active ? 'page' : undefined}>
            <I size={21} weight={h === '/app/new' ? 'bold' : active ? 'fill' : 'regular'} />{n}
            {n === 'Support' && supportWaiting>0 && <span className="tag warn">{supportWaiting}</span>}
            {n === 'Orders' && waiting > 0 && <span className="tag warn">{waiting}</span>}
          </Link>;
        })}
        {!admin && <SupportChat />}
        {admin && <>
          <button className={'adminMore' + (ADMIN.slice(4).some(([h]) => h === p) ? ' on' : '')}
            aria-haspopup="dialog" onClick={() => menu.current.showModal()}><DotsThree size={21} weight="bold" />More{supportWaiting>0 && <b className="moreNotice"/>}</button>
          <Link className="adminSecondary" href="/app"><ArrowLeft size={21} />Studio</Link>
        </>}
      </nav>
      {admin ? <button className="out" style={{ marginTop: 'auto' }} onClick={logout}><SignOut size={21} />Log out</button>
        : <>
          <Link href="/app/billing" className="wal">
            <span className="walPlan">{me.planName} plan <ArrowUpRight size={17} weight="bold" /></span>
            <b className="num">{me.credits}</b>
            <span className="sm">{me.credits === 1 ? 'credit left' : 'credits left'}</span>
            <img src="/art/characters/fox/happy.webp" alt="" />
          </Link>
          <div className="profileRow">
            <Link href="/app/settings" title="Account settings">
              <span className="monogram">{me.name.trim().slice(0,1).toUpperCase() || 'J'}</span>
              <b className="cut">{me.name}</b>
            </Link>
            <button onClick={logout} aria-label="Log out" title="Log out"><SignOut size={20} /></button>
          </div>
        </>}
    </aside>
    {admin && <dialog ref={menu} className="adminMenu" aria-label="More admin tools"
      onClick={e => { if (e.target === menu.current) menu.current.close(); }}>
      <div>
        <div className="row"><h2 className="grow">Admin</h2>
          <button aria-label="Close" className="btn pale ic" onClick={() => menu.current.close()}><X size={17} /></button>
        </div>
        {ADMIN.slice(4).map(([h,n,Icon]) => <Link key={h} href={h} aria-current={h === p ? 'page' : undefined}
          onClick={() => menu.current.close()}><Icon size={21} />{n}{n==='Support' && supportWaiting>0 && <span className="tag warn">{supportWaiting}</span>}</Link>)}
        <Link href="/app" onClick={() => menu.current.close()}><ArrowLeft size={21} />Back to Studio</Link>
        <button className="adminExit" onClick={logout}><SignOut size={21} />Log out</button>
      </div>
    </dialog>}
    <main className="main">{children}</main>
  </div>;
}
