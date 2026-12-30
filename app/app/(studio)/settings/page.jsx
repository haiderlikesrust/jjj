import { requireUser, sessionKey } from '@/lib/auth'; import { me, myCharacters, prefsOf, publicSettings } from '@/lib/people'; import { all, one } from '@/lib/db.mjs'; import { Settings } from '@/components/Settings';
export const metadata = { title: 'Settings' };
export default async function Page() {
  const u = await requireUser(), s = publicSettings(), key = await sessionKey(), my = me(u), plan = s.plans.find((p) => p.id === u.plan) || s.plans[0];
  const cast = myCharacters(u.id, true);
  const devices = all('SELECT rowid id,token,agent,created FROM sessions WHERE user=? AND expires>? ORDER BY created DESC LIMIT 20', u.id, Date.now()).map(({ token, ...d }) => ({ ...d, here: token === key }));
  return <Settings me={my} prefs={prefsOf(u)} mine={cast.filter(c => c.ready)} slotsUsed={cast.length} off={s.styles} max={s.maxSeconds} per45={s.creditsPer45} plan={plan} devices={devices} since={u.created} made={one("SELECT COUNT(*) n FROM jobs WHERE user=? AND status='done'", u.id).n} videos={one('SELECT COUNT(*) n FROM videos WHERE user=?', u.id).n} />;
}
