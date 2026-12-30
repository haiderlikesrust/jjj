// Server-only catalog. A browser can select an item, never its price or grant.
import { randomUUID } from 'node:crypto';
import { Webhook } from 'standardwebhooks';
import { all, audit, go, moveCredits, now, one, settings, tx } from './db.mjs';

const account = 'biz_ZWz57UmRqtfwcg';
const offer = (id, name, product, variant, price, credits, characters) => Object.freeze({
  account, id, name, product, variant, price, credits, characters, kind: characters ? 'plan' : 'pack',
});
export const starter = offer('starter', 'Starter', 'prod_MW0A4wgDBfa00', 'plan_dQMXguwaYGpUf', 19, 90, 3);
export const catalog = Object.freeze([
  starter,
  offer('creator', 'Creator', 'prod_x4GgFxigBMLpY', 'plan_M2gjP4t9EXUt4', 39, 200, 15),
  offer('pro', 'Pro', 'prod_lzPwPo57lr0nB', 'plan_1tKpUDeTxJbTH', 89, 500, 50),
  offer('pack100', '100 credits', 'prod_KiWV4CliaOvKq', 'plan_TzCV3LMF7CpjT', 22, 100),
]);
export const offerFor = id => catalog.find(x => x.id === id);
const byVariant = variant => catalog.find(x => x.variant === variant);

export const apiVersion = '2026-12-16-2';
const minute = 60_000, day = 1440 * minute;
const live = 'https://api.whop.com/api/v1/';
const hasKey = () => !!process.env.WHOP_API_KEY?.trim();
const terminal = ['canceled', 'expired', 'completed'];
const accountOf = obj => obj?.account_id ?? obj?.account?.id;
function match(obj) {
  const item = byVariant(obj?.variant_id);
  return item && accountOf(obj) === account && obj.product_id === item.product ? item : null;
}
const time = s => typeof s === 'string' ? Date.parse(s) || 0 : 0;
const paymentId = id => typeof id === 'string' && /^pay_[a-zA-Z0-9]+$/.test(id);
const membershipId = id => typeof id === 'string' && /^mem_[a-zA-Z0-9]+$/.test(id);

export function checkoutEnabled(s = settings(), id = 'starter') {
  const item = offerFor(id);
  if (!hasKey() || !item) return false;
  const entry = (item.kind === 'plan' ? s.plans : s.packs).find(p => p.id === id);
  return entry?.price === item.price && entry.credits === item.credits &&
    (item.kind === 'pack' || (!entry.watermark && entry.characters === item.characters));
}

function siteOrigin() {
  const origin = new URL(process.env.SITE_URL || 'http://localhost:4310');
  if (origin.username || origin.password || (origin.protocol !== 'https:' &&
      !(origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)))) throw new Error('Invalid SITE_URL');
  return origin.origin;
}

async function request(path, options = {}) {
  if (!hasKey()) throw new Error('Whop is not configured');
  const headers = {
    Authorization: 'Bearer ' + process.env.WHOP_API_KEY.trim(),
    'Api-Version-Date': apiVersion, Accept: 'application/json',
  };
  if (options.body) {
    headers['Content-Type'] = 'application/json';
    headers['Idempotency-Key'] = options.ref;
  }
  const response = await fetch(live + path, {
    method: options.body ? 'POST' : 'GET', body: options.body && JSON.stringify(options.body), headers,
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Whop returned HTTP ' + response.status);
  return response.json();
}

export async function checkVariant(item = starter) {
  const v = await request('variants/' + item.variant);
  const pricing = item.kind === 'plan'
    ? v.billing_type === 'renewal' && Number(v.renewal_price) === item.price && Number(v.initial_price) === 0 && v.billing_period === 30
    : v.billing_type === 'one_time' && Number(v.initial_price) === item.price && !Number(v.renewal_price) && !v.billing_period;
  if (v.id !== item.variant || v.product?.id !== item.product || accountOf(v) !== account ||
      !pricing || v.currency !== 'usd' || v.trial_period_days || v.visibility === 'archived' ||
      (v.initial_price_due && cents(v.initial_price_due) !== item.price * 100)) {
    throw new Error('Whop ' + item.name + ' price changed');
  }
}

function checkoutUrl(value, id) {
  const url = new URL(value);
  if (url.origin !== 'https://whop.com' || url.username || url.password ||
      !/^ch_[a-zA-Z0-9]+$/.test(id) || url.pathname.replace(/\/$/, '') !== '/checkout/' + id) {
    throw new Error('Invalid Whop checkout');
  }
  return url.href;
}

export const membershipFor = user => one(`SELECT m.*, c.variant FROM whop_memberships m JOIN whop_checkouts c ON m.ref=c.ref
  WHERE c.user=? ORDER BY m.status='active' DESC, m.status NOT IN ('canceled','expired','completed') DESC,
    m.period_end DESC, m.updated DESC LIMIT 1`, user);
export function hasSubscription(user) {
  const m = membershipFor(user);
  return !!m && !terminal.includes(m.status);
}
export function billingState(user) {
  const m = membershipFor(user);
  const plan = m && !terminal.includes(m.status) && byVariant(m.variant);
  const open = all(`SELECT DISTINCT variant FROM whop_checkouts c WHERE user=? AND checkout IS NOT NULL AND created>?
    AND NOT EXISTS (SELECT 1 FROM whop_memberships WHERE ref=c.ref)
    AND NOT EXISTS (SELECT 1 FROM whop_pack_payments WHERE ref=c.ref)`, user, now() - day);
  const pendingItems = open.map(c => byVariant(c.variant)).filter(x => x && (!plan || x.kind === 'pack')).map(x => x.id);
  return {
    pending: pendingItems.length > 0, pendingItems,
    subscription: plan ? { item: plan.id, name: plan.name, status: m.status, end: m.period_end, canceling: !!m.canceling } : null,
  };
}

// A configuration belongs to the signed-in account that started it. No email-based matching.
export async function startCheckout(user, id = 'starter') {
  const item = offerFor(id);
  if (!item || !checkoutEnabled(settings(), id)) throw new Error('Checkout is unavailable');
  const origin = siteOrigin();
  await checkVariant(item);
  const intent = tx(() => {
    const u = one('SELECT plan,status FROM users WHERE id=?', user);
    if (u?.status !== 'active' || (item.kind === 'plan' && (u.plan !== 'free' || hasSubscription(user)))) {
      throw new Error('Existing plan or request');
    }
    const previous = one(`SELECT * FROM whop_checkouts c WHERE user=? AND variant=? AND created>?
      AND NOT EXISTS (SELECT 1 FROM whop_memberships WHERE ref=c.ref)
      AND NOT EXISTS (SELECT 1 FROM whop_pack_payments WHERE ref=c.ref)
      ORDER BY created DESC LIMIT 1`, user, item.variant, now() - 30 * minute);
    if (previous) return previous;
    const ref = randomUUID();
    go('INSERT INTO whop_checkouts(ref,user,variant,created) VALUES(?,?,?,?)', ref, user, item.variant, now());
    return { ref };
  });
  if (intent.url) return checkoutUrl(intent.url, intent.checkout);
  const session = await request('checkout_configurations', {
    ref: intent.ref, body: {
      account_id: account, variant_id: item.variant, mode: 'payment',
      metadata: { jellycut_ref: intent.ref },
      ...(origin.startsWith('https:') && { redirect_url: origin + '/app/billing?whop=return' }),
    },
  });
  if (session.account_id !== account || session.mode !== 'payment' ||
      (session.variant && session.variant.id !== item.variant)) throw new Error('Checkout mismatch');
  const url = checkoutUrl(session.purchase_url, session.id);
  go('UPDATE whop_checkouts SET checkout=?,url=? WHERE ref=?', session.id, url, intent.ref);
  return url;
}

function findCheckout(payment, membership) {
  const id = membership?.id ?? payment?.membership_id;
  const pack = match(payment)?.kind === 'pack';
  const linked = pack
    ? one('SELECT c.* FROM whop_checkouts c JOIN whop_pack_payments p ON p.ref=c.ref WHERE p.id=?', payment.id)
    : one('SELECT c.* FROM whop_checkouts c JOIN whop_memberships m ON m.ref=c.ref WHERE m.id=?', id);
  const ref = payment?.metadata?.jellycut_ref ?? membership?.metadata?.jellycut_ref;
  if (ref != null && typeof ref !== 'string') return null;
  const session = payment?.checkout_configuration_id;
  const c = linked ?? (ref ? one('SELECT * FROM whop_checkouts WHERE ref=?', ref) :
    typeof session === 'string' && one('SELECT * FROM whop_checkouts WHERE checkout=?', session));
  if (!c?.checkout || c.variant !== (payment ?? membership).variant_id) return null;
  if ([payment, membership].some(o => o?.metadata?.jellycut_ref != null && o.metadata.jellycut_ref !== c.ref)) return null;
  if ((pack || payment?.billing_reason === 'subscription_create') && payment.checkout_configuration_id &&
      payment.checkout_configuration_id !== c.checkout) return null;
  return c;
}

function saveMembership(m, c) {
  const updated = time(m.updated_at), end = time(m.current_period_end), start = time(m.current_period_start);
  if (!updated || !['active','past_due','trialing','scheduled','unresolved',...terminal].includes(m.status) ||
      (m.status === 'active' && (!start || end <= start))) throw new Error('Invalid membership period');
  go(`INSERT INTO whop_memberships(id,ref,status,canceling,period_start,period_end,updated,checked)
    VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status, canceling=excluded.canceling,
    period_start=excluded.period_start, period_end=excluded.period_end, updated=excluded.updated, checked=excluded.checked
    WHERE whop_memberships.ref=excluded.ref AND whop_memberships.updated<=excluded.updated`,
    m.id, c.ref, m.status, +!!m.cancel_at_period_end, start, end, updated, now());
}

// Only verified, paid periods affect access. A pack never creates a membership.
export function refreshAccess(user) {
  const active = all(`SELECT c.variant, MAX(m.period_end) expires FROM whop_memberships m JOIN whop_checkouts c ON c.ref=m.ref
    JOIN whop_payments p ON p.membership=m.id WHERE c.user=? AND m.status='active'
    AND m.period_end>? AND p.reversed=0 AND p.paid>=m.period_start-? AND p.paid<m.period_end
    GROUP BY c.variant`, user, now(), day)
    .map(row => ({ ...row, item: byVariant(row.variant) })).filter(row => row.item?.kind === 'plan')
    .sort((a,b) => b.item.price - a.item.price)[0];
  const owned = one('SELECT 1 FROM whop_access WHERE user=?', user);
  if (active) {
    if (owned || one("SELECT 1 FROM users WHERE id=? AND plan='free'", user)) {
      go('UPDATE users SET plan=? WHERE id=?', active.item.id, user);
      go('INSERT OR REPLACE INTO whop_access(user,expires) VALUES(?,?)', user, active.expires);
    }
  } else if (owned) {
    go('DELETE FROM whop_access WHERE user=?', user);
    go("UPDATE users SET plan='free' WHERE id=?", user);
  }
}

function cents(money) {
  if (money?.currency !== 'usd' || !/^\d+(\.\d{1,2}0*)?$/.test(String(money.amount))) return null;
  const amount = Math.round(Number(money.amount) * 100);
  return Number.isSafeInteger(amount) ? amount : null;
}

// Spend the most recent subscription grant first. Reversing a different payment
// never counts as video usage, and unrelated balances are left alone.
function unusedGrant(user, id) {
  const grants = [];
  for (const row of all(`SELECT delta,ref FROM ledger WHERE user=? AND id>=(
    SELECT id FROM ledger WHERE user=? AND ref=? AND delta>0 LIMIT 1) ORDER BY id`, user, user, id)) {
    if (row.ref?.startsWith('whop:')) {
      if (row.delta > 0) grants.push({ id: row.ref, remaining: row.delta });
      else {
        const grant = grants.find(g => g.id === row.ref);
        if (grant) grant.remaining = 0;
      }
    } else if (row.delta < 0) {
      let spend = -row.delta;
      for (let i = grants.length - 1; i >= 0 && spend; i--) {
        const used = Math.min(spend, grants[i].remaining);
        grants[i].remaining -= used;
        spend -= used;
      }
    }
  }
  return grants[0]?.remaining ?? 0;
}

// Only server-defined table names are used in the payment queries.
function paymentStore(item) {
  return item.kind === 'pack' ? { table: 'whop_pack_payments', key: 'ref' } : { table: 'whop_payments', key: 'membership' };
}
function recordPayment(p, c, item) {
  const pack = item.kind === 'pack';
  const { table, key } = paymentStore(item);
  const owner = pack ? c.ref : p.membership_id;
  const reasons = pack ? ['one_time'] : ['subscription_create','subscription_cycle','subscription'];
  const paid = time(p.paid_at), updated = time(p.updated_at);
  if (!paid || !updated || p.status !== 'paid' || p.currency !== 'usd' ||
      !reasons.includes(p.billing_reason) || (p.quantity != null && p.quantity !== 1)) return;
  const id = 'whop:' + p.id;
  const prior = one(`SELECT * FROM ${table} WHERE id=?`, p.id);
  if (prior && (prior[key] !== owner || prior.reversed || prior.updated > updated)) return;
  const total = cents(p.total), refunded = cents(p.refunded_amount) ?? 0;
  const lost = ['dispute_lost','resolution_lost'].includes(p.substatus);
  const reversed = lost || p.auto_refunded || ['refunded','auto_refunded'].includes(p.substatus) || (total > 0 && refunded >= total);
  if (reversed) {
    go(`INSERT INTO ${table}(id,${key},paid,updated,reversed) VALUES(?,?,?,?,1)
        ON CONFLICT(id) DO UPDATE SET reversed=1,updated=excluded.updated`, p.id, owner, paid, updated);
    if (prior) {
      go('UPDATE orders SET status=? WHERE id=?', lost ? 'disputed' : 'refunded', id);
      // Only remove unused credits from this grant. Never make a balance negative.
      const balance = one('SELECT credits FROM users WHERE id=?', c.user).credits;
      const take = Math.min(balance, unusedGrant(c.user, id));
      if (take) moveCredits(c.user, -take, 'Whop payment reversed', id);
      audit('Whop', 'Payment reversed', c.user, p.id + ' • ' + take + ' unused credits removed');
    }
    return;
  }
  if (prior) {
    go(`UPDATE ${table} SET updated=? WHERE id=?`, updated, p.id);
    return;
  }
  if (cents(p.subtotal) !== item.price * 100 || total < item.price * 100 ||
      !['succeeded','partially_refunded','dispute_won','resolution_won','dispute_warning_closed'].includes(p.substatus)) return;
  go(`INSERT INTO ${table}(id,${key},paid,updated) VALUES(?,?,?,?)`, p.id, owner, paid, updated);
  go(`INSERT INTO orders(id,user,kind,item,amount,credits,status,created,decided) VALUES(?,?,?,?,?,?,'paid',?,?)`,
    id, c.user, item.kind, item.id, item.price, item.credits, paid, paid);
  // An old request remains in the audit trail but cannot be approved a second time.
  go(`UPDATE orders SET status='superseded',decided=? WHERE user=? AND kind=? AND item=? AND status='pending' AND created<=?`,
    now(), c.user, item.kind, item.id, paid);
  moveCredits(c.user, item.credits, item.name + (p.billing_reason === 'subscription_cycle' ? ' renewal' : '') + ' via Whop', id);
  audit('Whop', item.name + ' payment', c.user, p.id);
}

// Only accept canonical responses from Whop. The payment, order and grant commit together.
export function applyWhop(m, p = null) {
  const item = match(p ?? m);
  if (!item || (p && !paymentId(p.id))) return false;
  if (item.kind === 'plan') {
    if (!membershipId(m?.id) || match(m) !== item || (p && p.membership_id !== m.id)) return false;
  } else if (!p || m) return false;
  return tx(() => {
    const c = findCheckout(p, m);
    if (!c) return false;
    if (m) saveMembership(m, c);
    if (p) recordPayment(p, c, item);
    if (m) refreshAccess(c.user);
    return true;
  });
}

export function verifyEvent(body, headers) {
  const secret = process.env.WHOP_WEBHOOK_SECRET;
  if (!secret?.startsWith('ws_')) throw new Error('Missing webhook secret');
  return new Webhook(secret, { format: 'raw' }).verify(body, Object.fromEntries(headers));
}

async function loadMembership(id) {
  if (!membershipId(id)) throw new Error('Invalid membership');
  const m = await request('memberships/' + id);
  if (m.id !== id) throw new Error('Membership mismatch');
  return m;
}

async function syncPayment(p, user) {
  const item = match(p);
  if (!item || !paymentId(p.id) || (item.kind === 'plan' && !membershipId(p.membership_id))) return;
  const c = findCheckout(p);
  if (!c || (user && c.user !== user)) return;
  const { table } = paymentStore(item);
  const prior = one(`SELECT * FROM ${table} WHERE id=?`, p.id);
  if (prior && (prior.reversed || prior.updated >= time(p.updated_at))) return;
  const m = item.kind === 'pack' ? null : await loadMembership(p.membership_id);
  applyWhop(m, p);
}

// Resolve event IDs through the authenticated API so delayed deliveries cannot restore old access.
export async function handleEvent(event) {
  if (accountOf(event) !== account) return;
  const { type, data } = event;
  if (['membership.activated','membership.updated'].includes(type)) {
    if (!membershipId(data?.id)) return;
    const linked = one('SELECT 1 FROM whop_memberships WHERE id=?', data.id);
    if (!linked && !data.metadata?.jellycut_ref) return;
    const m = await loadMembership(data.id);
    applyWhop(m);
    return;
  }
  let id;
  if (['payment.succeeded','payment.failed','payment.requires_action'].includes(type)) id = data?.id;
  if (['refund.created','refund.updated','dispute.created','dispute.updated'].includes(type)) id = data?.payment_id ?? data?.payment?.id;
  if (!paymentId(id)) return;
  const p = await request('payments/' + id);
  if (p.id !== id) throw new Error('Payment mismatch');
  await syncPayment(p);
}

// Read a cursor-paginated list of seller payments. Ignore unrelated and direct-link purchases.
async function scanPayments(filter, user) {
  const query = new URLSearchParams({
    account_id: account,
    status: 'paid', first: '100', ...filter,
  });
  for (;;) {
    const page = await request('payments?' + query);
    for (const p of page.data) await syncPayment(p, user);
    if (!page.page_info?.has_next_page) break;
    const next = page.page_info.end_cursor;
    if (!next || query.get('after') === next) throw new Error('Invalid payments cursor');
    query.set('after', next);
  }
}

// A return URL is only a prompt to check Whop. Never grant credits from the browser's input.
export async function syncBuyer(user) {
  const checkout = one('SELECT MIN(created) first FROM whop_checkouts WHERE user=? AND checkout IS NOT NULL', user);
  if (!checkout.first) return;
  const member = membershipFor(user);
  if (member && !terminal.includes(member.status)) applyWhop(await loadMembership(member.id));
  // Include top-ups even if this buyer already holds a subscription.
  const since = Math.max(checkout.first - 5 * minute, now() - 35 * day);
  await scanPayments({ created_after: new Date(since).toISOString() }, user);
}

// Local servers cannot receive Whop callbacks. This also covers missed webhook deliveries.
export async function reconcileWhop() {
  if (!hasKey()) return;
  const first = one('SELECT MIN(created) first FROM whop_checkouts WHERE checkout IS NOT NULL').first;
  if (!first) return;
  const timestamp = now();
  const last = Number(one("SELECT value FROM settings WHERE key='_whop_sync'")?.value) || first;
  const cutoff = new Date(Math.max(first - 5 * minute, Math.min(last - day, timestamp - 3 * day))).toISOString();
  await scanPayments({ created_after: cutoff });
  await scanPayments({ refunded_after: new Date(last - day).toISOString() });
  // A dispute can be decided weeks after the original charge. Revisit open cases daily.
  const lastReview = Number(one("SELECT value FROM settings WHERE key='_whop_disputes'")?.value) || 0;
  if (timestamp - lastReview >= day) {
    await scanPayments({ dispute_created_after: new Date(first - 5 * minute).toISOString() });
    go("INSERT OR REPLACE INTO settings(key,value) VALUES('_whop_disputes',?)", String(timestamp));
  }
  for (const { id } of all(`SELECT m.id FROM whop_memberships m WHERE m.status NOT IN ('canceled','completed','expired') AND (m.checked<? OR m.period_end<=?)
    ORDER BY m.checked LIMIT 50`, timestamp - 30 * minute, timestamp)) {
    applyWhop(await loadMembership(id));
  }
  go("INSERT OR REPLACE INTO settings(key,value) VALUES('_whop_sync',?)", String(timestamp));
}

