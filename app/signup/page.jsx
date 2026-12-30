import { offerFor } from '@/lib/whop.mjs';
import { redirect } from 'next/navigation'; import { getUser } from '@/lib/auth'; import { publicSettings } from '@/lib/people'; import { Auth } from '@/components/Auth';
export const metadata = { title: 'Start free' };
export default async function Page({ searchParams }) { const offer = offerFor((await searchParams).plan); if (await getUser()) redirect(offer ? '/app/billing#' + offer.id : '/app'); const s = publicSettings(); return <main><Auth offer={offer && { id: offer.id, name: offer.name }} mode="signup" credits={s.signupCredits} open={s.signups} /></main>; }
