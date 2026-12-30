import { go, newId, now, one, settings } from '@/lib/db.mjs'; import { api, apiUser, HttpError } from '@/lib/auth';
import { checkoutEnabled, hasSubscription } from '@/lib/whop.mjs';
// Manual requests only. Never fulfill a Whop subscription through the admin queue.
export const POST = api(async (req) => {
  const u = await apiUser(req), { kind, item } = await req.json(), s = settings(), x = kind === 'plan' ? s.plans.find((p) => p.id === item && p.price > 0) : kind === 'pack' ? s.packs.find((p) => p.id === item) : null; if (!x) throw new HttpError(400, 'Choose a plan or pack');
  if (checkoutEnabled(s, item) || (kind === 'plan' && hasSubscription(u.id)))
    throw new HttpError(409, 'Use the Whop checkout or manage your existing subscription.');
  if (one("SELECT COUNT(*) n FROM orders WHERE user=? AND status='pending'", u.id).n >= 3) throw new HttpError(409, 'You already have requests waiting'); if (one("SELECT 1 x FROM orders WHERE user=? AND status='pending' AND item=?", u.id, item)) throw new HttpError(409, 'You already asked for this one');
  const id = newId(); go('INSERT INTO orders(id,user,kind,item,amount,credits,created) VALUES(?,?,?,?,?,?,?)', id, u.id, kind, item, x.price, x.credits, now()); return Response.json({ id });
});
