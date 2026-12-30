import { all, audit, DEFAULTS, go, moveCredits, now, one, planOf, refundJob, setSetting, settings, tx } from '@/lib/db.mjs'; import { api, apiUser, HttpError } from '@/lib/auth'; import { WRITERS } from '@/lib/writer.mjs'; import { STYLES } from '@/lib/catalog.mjs';
const bad = (m) => { throw new HttpError(400, m); }, user = (id) => one('SELECT * FROM users WHERE id=?', id) || bad('User not found'), int = (v, a, b, n) => { const x = Number(v); if (!Number.isInteger(x) || x < a || x > b) bad(`${n} must be a whole number from ${a} to ${b}`); return x; };
const T = { signups: 'b', making: 'b', spicy: 'b', characterMaker: 'b', characterCredits: [0, 1000], maintenance: 300, announcement: 200, watermark: 40, paymentsNote: 400, signupCredits: [0, 1000], creditsPer45: [1, 1000], reExport: [0, 1000], maxSeconds: [10, 300], maxQueued: [1, 50], scriptsFree: [0, 500], scriptsPaid: [0, 5000], changesFree: [0, 500], changesPaid: [0, 5000], voicesFree: [0, 500], voicesPaid: [0, 5000] };
import { billingState, hasSubscription } from '@/lib/whop.mjs';
const A = {
  credits(b, a) { const u = user(b.user), n = int(b.amount, -100000, 100000, 'Credits'); if (!n) bad('Enter an amount'); if (!String(b.reason || '').trim()) bad('Write a short reason'); tx(() => { moveCredits(u.id, n, `Team: ${String(b.reason).trim().slice(0, 80)}`); audit(a.email, 'Changed credits', u.email, `${n > 0 ? '+' : ''}${n}. ${b.reason}`.slice(0, 200)); }); },
  user(b, a) {
    const u = user(b.user), s = settings();
    if (b.plan !== undefined && b.plan !== u.plan) { if (hasSubscription(u.id)) bad('End the subscription in Whop before changing the plan'); if (!s.plans.some((p) => p.id === b.plan)) bad('Unknown plan'); go('UPDATE users SET plan=? WHERE id=?', b.plan, u.id); audit(a.email, 'Changed plan', u.email, `${u.plan} to ${b.plan}`); }
    if (b.status !== undefined) { if (!['active', 'blocked'].includes(b.status)) bad('Unknown status'); if (u.id === a.id) bad('You can not pause your own account'); go('UPDATE users SET status=? WHERE id=?', b.status, u.id); if (b.status === 'blocked') go('DELETE FROM sessions WHERE user=?', u.id); audit(a.email, b.status === 'blocked' ? 'Paused account' : 'Reopened account', u.email); }
    if (b.role !== undefined) { if (!['user', 'admin'].includes(b.role)) bad('Unknown role'); if (u.id === a.id) bad('You can not change your own role'); go('UPDATE users SET role=? WHERE id=?', b.role, u.id); audit(a.email, 'Changed role', u.email, b.role); }
    if (b.note !== undefined) { go('UPDATE users SET note=? WHERE id=?', String(b.note).slice(0, 1000), u.id); audit(a.email, 'Edited note', u.email); }
  },
  job(b, a) {
    const j = one('SELECT * FROM jobs WHERE id=?', b.job) || bad('Job not found');
    if (b.do === 'retry') { if (!['failed', 'cancelled'].includes(j.status)) bad('Only stopped jobs can be tried again'); if (one("SELECT 1 x FROM jobs WHERE video=? AND status IN('queued','rendering')", j.video)) bad('This video is already being made'); go("UPDATE jobs SET status='queued',progress=0,tries=0,error=NULL,created=?,finished=NULL WHERE id=?", now(), j.id); go("UPDATE videos SET status='queued' WHERE id=?", j.video); }
    else if (b.do === 'cancel') { if (!go("UPDATE jobs SET status='cancelled',finished=? WHERE id=? AND status='queued'", now(), j.id)) bad('Only waiting jobs can be cancelled'); refundJob(j.id, 'Refund: cancelled by the team'); go("UPDATE videos SET status=CASE WHEN exported IS NULL THEN 'draft' ELSE 'ready' END WHERE id=?", j.video); }
    else if (b.do === 'refund') { if (!['done', 'failed', 'cancelled'].includes(j.status)) bad('Wait until this job has finished'); if (!refundJob(j.id, 'Refund from the team')) bad('There is nothing left to refund'); }
    else if (b.do === 'front') { if (!go("UPDATE jobs SET priority=10 WHERE id=? AND status='queued'", j.id)) bad('Only waiting jobs can be moved'); } else bad('Unknown action');
    audit(a.email, { retry: 'Retried job', cancel: 'Cancelled job', refund: 'Refunded job', front: 'Moved job to front' }[b.do], j.id);
  },
  order(b, a) {
    tx(() => { const o = one('SELECT * FROM orders WHERE id=?', b.order) || bad('Order not found'), u = user(o.user); if (!['paid', 'declined'].includes(b.status)) bad('Unknown status');
      if (b.status === 'paid' && o.kind === 'plan' && hasSubscription(u.id)) bad('This account has a Whop subscription');
      if (!go("UPDATE orders SET status=?,decided=? WHERE id=? AND status='pending'", b.status, now(), o.id)) bad('This order was already handled');
      if (b.status === 'paid') { if (o.kind === 'plan') go('UPDATE users SET plan=? WHERE id=?', o.item, u.id); moveCredits(u.id, o.credits, o.kind === 'plan' ? `${planOf(settings(), o.item).name} plan` : 'Credit pack', o.id); }
      audit(a.email, b.status === 'paid' ? 'Marked order as paid' : 'Declined order', u.email, `${o.item}, $${o.amount}`); });
  },
  settings(b, a) {
    const names = [];
    tx(() => { for (const [k, v] of Object.entries(b.values || {})) {
      let x; if (T[k] === 'b') x = !!v; else if (Array.isArray(T[k])) x = int(v, ...T[k], k); else if (T[k]) x = String(v ?? '').trim().slice(0, T[k]);
      else if (k === 'renderCost') { x = Number(v); if (!(x >= 0 && x < 100)) bad('Check the cost per video'); } else if (['writer', 'spicyWriter', 'artist'].includes(k)) { if (!WRITERS.includes(v)) bad('Unknown writer model'); x = v; }
      else if (k === 'styles') x = Object.fromEntries(STYLES.map((s) => [s.id, v?.[s.id] !== false])); else if (k === 'packs') x = pack(v);
      else if (k === 'plans') x = plans(v); else bad('Unknown setting');
      setSetting(k, x); names.push(k); } audit(a.email, 'Changed settings', names.join(', ')); });
  }
};
const text = (v, n, w) => { const s = String(v || '').trim().slice(0, n); if (!s) bad(`${w} can not be empty`); return s; }, price = (v) => { const n = Number(v); if (!(n >= 0 && n <= 100000)) bad('Check the price'); return Math.round(n * 100) / 100; };
const plans = (v) => DEFAULTS.plans.map((d) => { const p = (Array.isArray(v) ? v : []).find((x) => x.id === d.id) || bad('A plan is missing'); return { id: d.id, name: text(p.name, 20, 'Plan name'), price: d.id === 'free' ? 0 : price(p.price), credits: int(p.credits, 0, 1e6, 'Credits'), characters: int(p.characters, 0, 1000, 'Characters'), watermark: !!p.watermark, spicy: !!p.spicy, priority: int(p.priority, 0, 9, 'Queue priority'), perks: (Array.isArray(p.perks) ? p.perks : []).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 8) }; });
const pack = (v) => (Array.isArray(v) ? v : []).slice(0, 6).map((p, i) => ({ id: /^[a-z0-9-]{1,20}$/.test(p.id) ? p.id : `pack${i}`, name: text(p.name, 30, 'Pack name'), price: price(p.price), credits: int(p.credits, 1, 1e6, 'Credits') }));
export const POST = api(async (req) => { const a = await apiUser(req); if (a.role !== 'admin') throw new HttpError(403, 'Admins only'); const b = await req.json(); if (!Object.hasOwn(A, b.action)) bad('Unknown action'); A[b.action](b, a); return Response.json({ ok: 1 }); });
export const GET = api(async req => {
  const admin = await apiUser(req);
  if (admin.role !== 'admin') throw new HttpError(403, 'Admins only');
  const id = new URL(req.url).searchParams.get('user');
  const account = one('SELECT id,name,email,role,plan,status,note,credits,created,seen FROM users WHERE id=?', id);
  if (!account) bad('User not found');
  return Response.json({
    user:account,
    billing: { ...billingState(id), managed:hasSubscription(id) },
    payments:one("SELECT COUNT(*) AS count, COALESCE(SUM(amount),0) AS paid FROM orders WHERE user=? AND status='paid'", id),
    ledger:all('SELECT delta,reason,created FROM ledger WHERE user=? ORDER BY id DESC LIMIT 30', id),
    videos:all('SELECT id,title,status,exports,updated FROM videos WHERE user=? ORDER BY updated DESC LIMIT 20', id)
  }, { headers:{ 'Cache-Control':'private, no-store' } });
});
