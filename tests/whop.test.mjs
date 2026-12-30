import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { Webhook } from 'standardwebhooks';

process.env.JELLY_DB = ':memory:';
process.env.WHOP_API_KEY = 'test-only';
process.env.SITE_URL = 'http://localhost:4310';
process.env.WHOP_WEBHOOK_SECRET = 'ws_' + '0123456789abcdef'.repeat(4);
globalThis.fetch = () => { throw new Error('Unexpected network request'); };
const { go, one, moveCredits, settings } = await import('../lib/db.mjs');
const { starter, catalog, apiVersion, checkoutEnabled, startCheckout, billingState, hasSubscription,
  applyWhop, syncBuyer, reconcileWhop, verifyEvent, handleEvent } = await import('../lib/whop.mjs');

const day = 86400000;
const epoch = Date.now() - 60_000;
const date = (offset = 0) => new Date(epoch + offset).toISOString();
const metadata = { jellycut_ref: 'from-billing' };
const seller = { product_id: starter.product, variant_id: starter.variant };
const membership = {
  ...seller, id: 'mem_1', account: { id: starter.account }, metadata, status: 'active',
  current_period_start: date(), current_period_end: date(30 * day), updated_at: date(),
};
const price = { currency: 'usd', amount: '19.00' };
const payment = {
  ...seller, id: 'pay_1', membership_id: membership.id, account_id: starter.account,
  checkout_configuration_id: 'ch_1', metadata, status: 'paid', substatus: 'succeeded',
  paid_at: date(), updated_at: date(), currency: 'usd', subtotal: price, total: price,
  billing_reason: 'subscription_create',
};
const renewal = {
  ...payment, id: 'pay_2', billing_reason: 'subscription_cycle', metadata: null,
  checkout_configuration_id: null, updated_at: date(day), paid_at: date(),
};
const refund = (p, t = 2 * day) => ({ ...p, updated_at: date(t), substatus: 'refunded', refunded_amount: price });
const account = (user = 'u') => ({ ...one('SELECT plan,credits FROM users WHERE id=?', user) });
const count = table => one('SELECT count(*) n FROM ' + table).n;
const variant = {
  product: { id: starter.product }, id: starter.variant, account: { id: starter.account },
  billing_type: 'renewal', currency: 'usd', initial_price: 0, renewal_price: 19, billing_period: 30,
};
const session = {
  id: 'ch_1', account_id: starter.account, mode: 'payment', variant: { id: starter.variant },
  purchase_url: 'https://whop.com/checkout/ch_1/',
};
function mockAPI(t, handle) {
  return t.mock.method(globalThis, 'fetch', async (url, init) => {
    const target = new URL(url);
    assert.equal(target.origin, 'https://api.whop.com');
    assert.equal(init.headers.Authorization, 'Bearer test-only');
    assert.equal(init.headers['Api-Version-Date'], apiVersion);
    assert.equal(init.redirect, 'error');
    const result = await handle(target.pathname.slice('/api/v1/'.length), target.searchParams, init);
    return result instanceof Response ? result : Response.json(result);
  });
}

beforeEach(() => {
  go('DELETE FROM users');
  go('DELETE FROM settings');
  go('DELETE FROM audit');
  process.env.SITE_URL = 'http://localhost:4310';
  for (const user of ['u','v']) {
    go('INSERT INTO users(id,email,name,pass,credits,created,seen) VALUES(?,?,?,?,7,?,?)',
      user, user + '@example.test', user, 'test', epoch, epoch);
  }
  go("INSERT INTO whop_checkouts(ref,user,variant,checkout,url,created) VALUES(?,'u',?,'ch_1',?,?)",
    metadata.jellycut_ref, starter.variant, session.purchase_url, epoch);
});

test('checkout fixes the price and buyer server-side, keeps localhost out of redirects and reuses a session', async t => {
  go('DELETE FROM whop_checkouts');
  let calls = 0;
  mockAPI(t, (path, _, init) => {
    if (path === 'variants/' + starter.variant) return variant;
    assert.equal(path, 'checkout_configurations');
    assert.equal(init.method, 'POST');
    const body = JSON.parse(init.body);
    const ref = one('SELECT ref FROM whop_checkouts WHERE user=?','u').ref;
    assert.equal(init.headers['Idempotency-Key'], ref);
    assert.deepEqual(body, { mode: 'payment', account_id: starter.account, variant_id: starter.variant, metadata: { jellycut_ref: ref } });
    calls++;
    return session;
  });
  assert.equal(await startCheckout('u'), session.purchase_url);
  assert.equal(await startCheckout('u'), session.purchase_url);
  assert.equal(calls, 1);
  assert.equal(billingState('u').pending, true);
  assert.deepEqual(account(), { plan: 'free', credits: 7 });
});

test('HTTPS uses only the configured origin and rejects a foreign checkout domain', async t => {
  process.env.SITE_URL = 'https://app.example.test/something';
  let count = 0;
  mockAPI(t, (path, _, init) => {
    if (path.startsWith('variants/')) return variant;
    assert.equal(JSON.parse(init.body).redirect_url, 'https://app.example.test/app/billing?whop=return');
    count++;
    return { ...session, purchase_url: 'https://whop.com.example.test/checkout/ch_1/' };
  });
  await assert.rejects(startCheckout('v'), /Invalid Whop checkout/);
  assert.equal(count, 1);
  assert.equal(billingState('v').pending, false);
  process.env.SITE_URL = 'http://not-local.example.test';
  await assert.rejects(startCheckout('v'), /Invalid SITE_URL/);
});

test('price drift blocks checkout and a paid Starter order supersedes its legacy request', async t => {
  const s = settings();
  assert.equal(checkoutEnabled(s), true);
  s.plans.find(p => p.id === 'starter').credits++;
  assert.equal(checkoutEnabled(s), false);
  let changed = true;
  mockAPI(t, () => ({ ...variant, renewal_price: changed ? 29 : 19 }));
  await assert.rejects(startCheckout('u'), /price changed/);
  changed = false;
  go("INSERT INTO orders(id,user,kind,item,amount,credits,created) VALUES('manual','u','plan','starter',19,90,?)", epoch);
  assert.equal(await startCheckout('u'), session.purchase_url);
  assert.equal(one("SELECT status FROM orders WHERE id='manual'").status, 'pending');
  applyWhop(membership, payment);
  assert.equal(one("SELECT status FROM orders WHERE id='manual'").status, 'superseded');
  assert.equal(account().credits, 97);
});

test('a Free user can open Starter while Creator and Pro requests are pending', async t => {
  go('DELETE FROM whop_checkouts');
  for (const [item, amount, credits] of [['creator',39,200],['pro',89,500]]) {
    go("INSERT INTO orders(id,user,kind,item,amount,credits,created) VALUES(?,'u','plan',?,?,?,?)", item, item, amount, credits, epoch);
  }
  mockAPI(t, path => path.startsWith('variants/') ? variant : session);
  assert.equal(await startCheckout('u'), session.purchase_url);
  assert.equal(one("SELECT count(*) n FROM orders WHERE status='pending'").n, 2);
  assert.deepEqual(account(), { plan: 'free', credits: 7 });
  go("UPDATE users SET plan='pro' WHERE id='u'");
  await assert.rejects(startCheckout('u'), /Existing plan/);
});

test('no access or credits from an unlinked, mismatched, unpaid or underpriced payment', () => {
  assert.equal(applyWhop({ ...membership, metadata: null }, { ...payment, checkout_configuration_id: null, metadata: null, customer_email: 'u@example.test' }), false);
  assert.equal(applyWhop({ ...membership, account: { id: 'biz_elsewhere' } }, payment), false);
  for (const fields of [
    { variant_id: 'plan_wrong' }, { product_id: 'prod_wrong' }, { account_id: 'biz_wrong' },
    { metadata: { jellycut_ref: 'wrong' } }, { checkout_configuration_id: 'ch_else' }, { membership_id: 'mem_2' },
  ]) assert.equal(applyWhop(membership, { ...payment, ...fields }), false);
  assert.equal(count('whop_memberships'), 0);
  for (const fields of [
    { status: 'open', substatus: 'failed' }, { status: 'pending' }, { substatus: 'pending' },
    { currency: 'eur' }, { total: { ...price, amount: '18.99' } }, { subtotal: null }, { billing_reason: 'manual' },
  ]) applyWhop(membership, { ...payment, ...fields });
  assert.deepEqual(account(), { plan: 'free', credits: 7 });
  assert.equal(count('orders'), 0);
});

test('a purchase and a renewal each grant exactly 90 credits, even when replayed out of order', () => {
  const lastMonth = { ...membership, current_period_start: date(-30 * day), current_period_end: date(), updated_at: date(-day) };
  const original = { ...payment, paid_at: date(-30 * day), updated_at: date(-30 * day) };
  applyWhop(lastMonth, original);
  applyWhop(lastMonth, original);
  assert.deepEqual(account(), { plan: 'free', credits: 97 });
  applyWhop(membership, renewal);
  applyWhop(membership, renewal);
  applyWhop(lastMonth, original);
  assert.deepEqual(account(), { plan: 'starter', credits: 187 });
  assert.equal(count('orders'), 2);
  assert.equal(count('ledger'), 2);
  assert.equal(billingState('u').pending, false);
  assert.equal(hasSubscription('u'), true);
  assert.equal(billingState('u').subscription.end, Date.parse(membership.current_period_end));
});

test('cancellation keeps access until expiry, then an old update cannot restore it', () => {
  applyWhop({ ...membership, cancel_at_period_end: true }, payment);
  assert.equal(billingState('u').subscription.canceling, true);
  assert.equal(account().plan, 'starter');
  applyWhop({ ...membership, status: 'expired', updated_at: date(day) });
  applyWhop(membership, payment);
  assert.deepEqual(account(), { plan: 'free', credits: 97 });
  assert.equal(count('whop_access'), 0);
  assert.equal(hasSubscription('u'), false);
});

test('a past-due membership suspends access without touching stored credits or higher manual plans', () => {
  applyWhop(membership, payment);
  applyWhop({ ...membership, status: 'past_due', updated_at: date(day) });
  assert.deepEqual(account(), { plan: 'free', credits: 97 });
  assert.equal(hasSubscription('u'), true);
  go("UPDATE users SET plan='creator' WHERE id='u'");
  applyWhop({ ...membership, updated_at: date(2 * day) });
  applyWhop({ ...membership, status: 'canceled', updated_at: date(3 * day) });
  assert.equal(account().plan, 'creator');
});

test('full reversal removes unused credits once, partial refunds leave the original grant in place', () => {
  applyWhop(membership, payment);
  moveCredits('u', -20, 'Export');
  moveCredits('u', 100, 'Pack');
  applyWhop(membership, { ...payment, substatus: 'partially_refunded', updated_at: date(day), refunded_amount: { ...price, amount: '3' } });
  assert.deepEqual(account(), { plan: 'starter', credits: 177 });
  applyWhop(membership, refund(payment));
  applyWhop(membership, refund(payment));
  applyWhop(membership, payment);
  assert.deepEqual(account(), { plan: 'free', credits: 107 });
  assert.equal(one('SELECT status FROM orders').status, 'refunded');
});

test('separate charge reversals cannot double count spend, and a reversed payment cannot be re-granted', () => {
  const old = { ...payment, paid_at: date(-30 * day) };
  applyWhop(membership, old);
  applyWhop(membership, renewal);
  moveCredits('u', -20, 'Export');
  applyWhop(membership, refund(old));
  assert.deepEqual(account(), { plan: 'starter', credits: 77 });
  applyWhop(membership, { ...renewal, substatus: 'dispute_lost', updated_at: date(2 * day) });
  assert.deepEqual(account(), { plan: 'free', credits: 7 });
  assert.equal(one("SELECT status FROM orders WHERE id='whop:pay_2'").status, 'disputed');
  const p = { ...payment, id: 'pay_3' };
  applyWhop(membership, refund(p));
  applyWhop(membership, p);
  assert.equal(count('orders'), 2);
});

test('buyer sync paginates, isolates users and accepts a verified checkout ID when metadata is absent', async t => {
  go("INSERT INTO whop_checkouts(ref,user,variant,checkout,created) VALUES('other','v',?,'ch_2',?)", starter.variant, epoch);
  let loads = 0;
  mockAPI(t, (path, params) => {
    if (path === 'memberships/mem_1') {
      loads++;
      return { ...membership, metadata: {} };
    }
    assert.equal(path, 'payments');
    assert.equal(params.get('account_id'), starter.account);
    assert.equal(params.get('status'), 'paid');
    if (!params.has('after')) return { data: [], page_info: { has_next_page: true, end_cursor: 'next' } };
    assert.equal(params.get('after'), 'next');
    return { data: [{ ...payment, metadata: null }] };
  });
  await syncBuyer('v');
  assert.equal(loads, 0);
  assert.deepEqual(account(), { plan: 'free', credits: 7 });
  await syncBuyer('u');
  assert.deepEqual(account(), { plan: 'starter', credits: 97 });
  assert.deepEqual(account('v'), { plan: 'free', credits: 7 });
  assert.equal(loads, 1);
});

test('background sync retries an outage without skipping payments and picks up older reversals', async t => {
  let fail = true, reversed = false;
  mockAPI(t, (path, params) => {
    if (fail) return new Response(null, { status: 503 });
    if (path === 'memberships/mem_1') return membership;
    assert.equal(path, 'payments');
    if (params.has('refunded_after')) return { data: reversed ? [refund(payment)] : [] };
    if (params.has('dispute_created_after')) return { data: [] };
    return { data: [payment] };
  });
  await assert.rejects(reconcileWhop(), /503/);
  assert.equal(count('settings'), 0);
  fail = false;
  await reconcileWhop();
  assert.equal(account().plan, 'starter');
  reversed = true;
  await reconcileWhop();
  await reconcileWhop();
  assert.deepEqual(account(), { plan: 'free', credits: 7 });
});

test('webhook signatures cover raw bytes, ID and timestamp and reject stale deliveries', () => {
  const signer = new Webhook(process.env.WHOP_WEBHOOK_SECRET, { format: 'raw' });
  const id = 'msg_bQPHmO2eBnHYtWWuxAN9K3Xd';
  const body = JSON.stringify({ id, type: 'payment.succeeded', api_version: 'v1' });
  assert.equal(signer.sign(id, new Date(1786381404 * 1000), body), 'v1,046B11XXOpx7zrQSTM+XYW8FwYZ+NqHCuvMDAF5Wr/A=');
  const headers = when => new Headers({
    'webhook-id': id, 'webhook-timestamp': String(Math.floor(when.getTime() / 1000)),
    'webhook-signature': signer.sign(id, when, body),
  });
  const fresh = headers(new Date());
  assert.deepEqual(verifyEvent(Buffer.from(body), fresh), JSON.parse(body));
  assert.throws(() => verifyEvent(Buffer.from(body + ' '), fresh));
  assert.throws(() => verifyEvent(Buffer.from(body), headers(new Date(Date.now() - day))));
  fresh.set('webhook-id', 'msg_invalid');
  assert.throws(() => verifyEvent(Buffer.from(body), fresh));
});

test('event delivery resolves the current payment and membership through Whop, even with duplicate events', async t => {
  let charge = payment;
  const fetch = mockAPI(t, path => {
    if (path === 'payments/pay_1') return charge;
    assert.equal(path, 'memberships/mem_1');
    return membership;
  });
  const event = { type: 'payment.succeeded', account_id: starter.account, data: { id: payment.id, status: 'fake' } };
  await handleEvent({ ...event, account_id: 'biz_other' });
  assert.equal(fetch.mock.callCount(), 0);
  await Promise.all([handleEvent(event), handleEvent(event)]);
  assert.deepEqual(account(), { plan: 'starter', credits: 97 });
  assert.equal(count('ledger'), 1);
  charge = refund(payment);
  await handleEvent({ ...event, type: 'refund.updated', data: { payment_id: payment.id } });
  await handleEvent(event);
  assert.deepEqual(account(), { plan: 'free', credits: 7 });
});

test('a failed order write rolls back subscription and balance together', () => {
  go("INSERT INTO orders(id,user,kind,item,amount,credits,created) VALUES('whop:pay_1','u','plan','starter',19,90,?)", epoch);
  assert.throws(() => applyWhop(membership, payment), /UNIQUE/);
  assert.equal(count('whop_memberships'), 0);
  assert.equal(count('whop_payments'), 0);
  assert.equal(count('ledger'), 0);
  assert.deepEqual(account(), { plan: 'free', credits: 7 });
});

const [, creator, pro, pack] = catalog;
function fixture(item) {
  const ref = 'ref-' + item.id;
  const checkout = 'ch_' + item.id;
  const fields = { variant_id: item.variant, product_id: item.product, metadata: { jellycut_ref: ref } };
  const money = { currency: 'usd', amount: String(item.price) };
  const m = { ...membership, ...fields, id: 'mem_' + item.id };
  const p = { ...payment, ...fields, id: 'pay_' + item.id, checkout_configuration_id: checkout,
    membership_id: item.kind === 'pack' ? null : m.id, billing_reason: item.kind === 'pack' ? 'one_time' : 'subscription_create',
    subtotal: money, total: money };
  go("INSERT INTO whop_checkouts(ref,user,variant,checkout,created) VALUES(?,'u',?,?,?)", ref, item.variant, checkout, epoch);
  return { m, p };
}

test('checkout pins each product and price, rejects unknown items, and never mixes pending links', async t => {
  go('DELETE FROM whop_checkouts');
  mockAPI(t, (path, params, init) => {
    if (path.startsWith('variants/')) {
      const item = catalog.find(x => path === 'variants/' + x.variant);
      return { ...variant, id: item.variant, product: { id: item.product },
        ...(item.kind === 'pack' ? { billing_type: 'one_time', initial_price: 22, renewal_price: 0, billing_period: null }
          : { renewal_price: item.price }) };
    }
    const body = JSON.parse(init.body);
    const item = catalog.find(x => x.variant === body.variant_id);
    assert.equal(one('SELECT variant FROM whop_checkouts WHERE ref=?', body.metadata.jellycut_ref).variant, item.variant);
    return { ...session, id: 'ch_' + item.id, variant: { id: item.variant }, purchase_url: 'https://whop.com/checkout/ch_' + item.id + '/' };
  });
  for (const item of catalog) {
    const url = await startCheckout('u', item.id);
    assert.equal(url, 'https://whop.com/checkout/ch_' + item.id + '/');
    assert.equal(await startCheckout('u', item.id), url);
  }
  await assert.rejects(startCheckout('u', 'plan_other'), /unavailable/);
  assert.equal(count('whop_checkouts'), 4);
  assert.equal(billingState('u').pendingItems.length, 4);
  assert.equal(count('ledger'), 0);
});

for (const [item, credits] of [[creator, 200], [pro, 500]]) {
  test(item.name + ' verifies payment, renews once per charge and expires on cancellation', () => {
    const { m, p } = fixture(item);
    assert.equal(applyWhop(m, payment), false);
    assert.equal(applyWhop(m, { ...p, metadata }), false);
    applyWhop(m, { ...p, subtotal: price, total: price });
    assert.equal(account().plan, 'free');
    const previous = { ...m, current_period_start: date(-30*day), current_period_end: date(), updated_at: date(-day) };
    const original = { ...p, paid_at: date(-30*day), updated_at: date(-30*day) };
    applyWhop(previous, original);
    const cycle = { ...p, id: 'pay_cycle', billing_reason: 'subscription_cycle', metadata: null, checkout_configuration_id: null };
    applyWhop(m, cycle);
    applyWhop(m, cycle);
    assert.deepEqual(account(), { plan: item.id, credits: 7 + credits * 2 });
    assert.equal(one("SELECT amount FROM orders WHERE id='whop:pay_cycle'").amount, item.price);
    assert.equal(billingState('u').subscription.item, item.id);
    applyWhop({ ...m, status: 'expired', updated_at: date(day) });
    assert.deepEqual(account(), { plan: 'free', credits: 7 + credits * 2 });
  });
}

test('one-time pack grants exactly 100 credits per distinct payment with no membership, even when replayed', () => {
  const { p } = fixture(pack);
  assert.equal(applyWhop(null, { ...p, metadata: null, checkout_configuration_id: null }), false);
  assert.equal(applyWhop(null, { ...p, metadata }), false);
  for (const change of [{ status: 'pending' }, { billing_reason: 'subscription_create' }, { total: price }, { quantity: 2 }]) {
    applyWhop(null, { ...p, ...change });
  }
  assert.equal(account().credits, 7);
  applyWhop(null, p);
  applyWhop(null, p);
  assert.equal(billingState('u').pendingItems.includes('pack100'), false);
  assert.deepEqual(account(), { plan: 'free', credits: 107 });
  assert.equal(hasSubscription('u'), false);
  assert.equal(count('whop_memberships'), 0);
  assert.equal(one('SELECT kind FROM orders').kind, 'pack');
  applyWhop(null, { ...p, id: 'pay_again', membership_id: 'mem_optional' });
  assert.deepEqual(account(), { plan: 'free', credits: 207 });
  applyWhop(null, refund(p));
  applyWhop(null, refund(p));
  assert.deepEqual(account(), { plan: 'free', credits: 107 });
});

test('pack sync and refund leave a paid Pro subscription and unrelated credits intact', async t => {
  const sub = fixture(pro);
  applyWhop(sub.m, sub.p);
  const { p } = fixture(pack);
  let latest = p;
  mockAPI(t, path => {
    if (path === 'memberships/' + sub.m.id) return sub.m;
    if (path === 'payments/' + p.id) return latest;
    assert.equal(path, 'payments');
    return { data: [latest] };
  });
  assert.deepEqual(billingState('u').pendingItems, ['pack100']);
  await syncBuyer('u');
  assert.deepEqual(account(), { plan: 'pro', credits: 607 });
  moveCredits('u', -25, 'Export');
  latest = { ...refund(p), metadata: null, checkout_configuration_id: null };
  await handleEvent({ type: 'refund.updated', account_id: starter.account, data: { payment_id: p.id } });
  assert.deepEqual(account(), { plan: 'pro', credits: 507 });
  assert.equal(billingState('u').pending, false);
});

test('subscribers can buy another pack immediately but cannot open a second subscription', async t => {
  applyWhop(membership, payment);
  const { p } = fixture(pack);
  applyWhop(null, p);
  mockAPI(t, path => {
    if (path === 'variants/' + pack.variant) return { ...variant, id: pack.variant, product: { id: pack.product },
      billing_type: 'one_time', initial_price: 22, renewal_price: 0, billing_period: null };
    if (path.startsWith('variants/')) return variant;
    return { ...session, id: 'ch_new', variant: { id: pack.variant }, purchase_url: 'https://whop.com/checkout/ch_new/' };
  });
  assert.equal(await startCheckout('u', pack.id), 'https://whop.com/checkout/ch_new/');
  await assert.rejects(startCheckout('u'), /Existing plan/);
  assert.equal(account().plan, 'starter');
});
