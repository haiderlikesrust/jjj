import { api, apiUser, HttpError, tooMany } from '@/lib/auth';
import { one } from '@/lib/db.mjs';
import { billingState, syncBuyer } from '@/lib/whop.mjs';

export const POST = api(async req => {
  const user = await apiUser(req);
  if (!process.env.WHOP_API_KEY) throw new HttpError(503, 'Whop is unavailable.');
  if (tooMany('whop-sync:' + user.id, 10, 2)) throw new HttpError(429, 'Wait a moment before checking again.');
  try { await syncBuyer(user.id); }
  catch { throw new HttpError(502, 'Could not check Whop. Please try again shortly.'); }
  const updated = one('SELECT plan,credits FROM users WHERE id=?', user.id);
  return Response.json({ ...updated, ...billingState(user.id) }, { headers: { 'Cache-Control': 'no-store' } });
});
