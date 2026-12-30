import { api, apiUser, HttpError, tooMany } from '@/lib/auth';
import { checkoutEnabled, hasSubscription, offerFor, startCheckout } from '@/lib/whop.mjs';
import { settings } from '@/lib/db.mjs';

export const POST = api(async req => {
  const user = await apiUser(req);
  // The original Starter button sent an empty POST. All new clients send just the item ID.
  const id = req.body ? (await req.json().catch(() => null))?.item : 'starter';
  const item = offerFor(id);
  if (!item) throw new HttpError(400, 'Choose a plan or credit pack.');
  if (!checkoutEnabled(settings(), id)) throw new HttpError(503, 'This Whop price is unavailable right now.');
  if (item.kind === 'plan' && (user.plan !== 'free' || hasSubscription(user.id)))
    throw new HttpError(409, 'You already have a plan. Check your subscription before starting another.');
  if (tooMany('whop-start:' + user.id, 12, 5)) throw new HttpError(429, 'Wait a few minutes before trying again.');
  try {
    const url = await startCheckout(user.id, id);
    return Response.json({ url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    throw new HttpError(502, 'Could not open Whop checkout. Try again in a moment.');
  }
});
