'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowSquareOut, CreditCard } from '@phosphor-icons/react';
import { call } from './api';

export function WhopCheckout({ item, name, resume, price, onSelect, pack = false }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    // A browser that blocked the popup may restore a stale page on Back.
    function resumePage(event) {
      if (event.persisted) router.refresh();
    }
    window.addEventListener('pageshow', resumePage);
    return () => window.removeEventListener('pageshow', resumePage);
  }, [router]);
  async function checkout() {
    if (loading) return;
    onSelect?.();
    setLoading(true);
    setError('');
    // Open on the click itself so the browser can keep the local billing page available.
    let tab;
    if (window.location.protocol === 'http:') {
      try { tab = window.open('about:blank', '_blank'); } catch { /* Same-tab fallback below. */ }
    }
    try {
      if (tab) tab.opener = null;
      const { url } = await call('/api/whop/checkout', 'POST', { item });
      if (!tab || tab.closed) return window.location.assign(url);
      tab.location.replace(url);
      if (price) router.push('/app/billing?whop=return');
      else router.refresh();
    } catch (e) {
      if (tab) tab.close();
      setError(e.message);
    }
    finally { setLoading(false); }
  }
  const label = loading ? 'Opening Whop…' : resume ? 'Continue checkout' : pack ? 'Buy with Whop' : 'Subscribe with Whop';
  return <>
    <button type="button" className={price ? 'ppc num priceAction' : pack ? 'btn white buyPack' : 'btn red openPlan'} disabled={loading}
      aria-busy={loading} aria-label={price ? `Open Whop checkout for ${item} at ${price} a month` : undefined} onClick={checkout}>
      {price ? <>${price}<ArrowSquareOut size={17} weight="bold" /><small>{loading ? 'Opening…' : 'a month'}</small></>
        : <><CreditCard size={20} weight="bold" />{label}</>}
    </button>
    {error && <small className="checkoutError" role="alert">{error}</small>}
  </>;
}

export function WhopStatus({ subscription, pending, returned, current, credits }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const paid = subscription?.status === 'active' && current === subscription.item;
  useEffect(() => {
    if (!pending && (!subscription || paid)) return;
    function checkOnReturn() {
      if (document.visibilityState === 'visible') setAttempt(n => n + 1);
    }
    document.addEventListener('visibilitychange', checkOnReturn);
    return () => document.removeEventListener('visibilitychange', checkOnReturn);
  }, [pending, subscription, paid]);
  useEffect(() => {
    if (!attempt && !returned && !pending && (!subscription || paid)) return;
    let stopped = false, timer;
    async function sync(n) {
      setBusy(true);
      setMessage('Checking payment status with Whop…');
      try {
        const result = await call('/api/whop/sync', 'POST');
        if (stopped) return;
        const changed = result.credits !== credits || result.plan !== current ||
          JSON.stringify(result.subscription) !== JSON.stringify(subscription) || result.pending !== pending;
        if (changed) {
          router.refresh();
          setMessage('');
        } else if ((pending || (subscription?.status === 'active' && !paid)) && (returned || attempt) && n < 3) {
          timer = setTimeout(() => sync(n + 1), 4000);
          return;
        } else {
          setMessage(pending ? 'No completed payment yet. If you paid, check again shortly.' : 'Checked with Whop.');
        }
      } catch (e) { if (!stopped) setMessage(e.message); }
      if (!stopped) setBusy(false);
    }
    sync(0);
    return () => { stopped = true; clearTimeout(timer); };
  }, [attempt, pending, returned, current, credits, subscription, router, paid]);

  if (!subscription && !pending && !returned) return null;
  const date = subscription?.end ? new Date(subscription.end).toLocaleDateString('en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
  }) : '';
  const label = !pending && !subscription && returned ? 'Whop orders' : paid ? `${subscription.name} is active` : subscription ? 'Check your subscription' : 'Whop checkout';
  const detail = paid ? (date ? (subscription.canceling ? 'Access ends ' : 'Renews ') + date + '.' : '') :
    subscription?.status === 'past_due' ? 'Your last payment failed. Update your payment method in Whop.' :
    subscription ? `${subscription.name} access needs a confirmed payment for this period.` :
    pending ? 'Return here after paying to check your credits.' : 'Check your credit history below.';
  return <section className="whopStatus">
    <div className="grow"><b>{label}</b> {detail}
      {message && <div className="sm mid" role="status">{message}</div>}
    </div>
    <button className="btn s pale" disabled={busy} onClick={() => setAttempt(n => n + 1)}>Check status</button>
    <a className="btn s ink" href="https://whop.com/@me/settings/orders/" target="_blank" rel="noreferrer">
      {subscription ? 'Manage subscription' : 'Whop orders'} <ArrowSquareOut size={16} weight="bold" />
    </a>
  </section>;
}
