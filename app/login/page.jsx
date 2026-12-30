import { offerFor } from '@/lib/whop.mjs';
import { redirect } from 'next/navigation'; import { getUser } from '@/lib/auth'; import { Auth } from '@/components/Auth';
export const metadata = { title: 'Log in' };
export default async function Page({ searchParams }) { const offer = offerFor((await searchParams).plan); if (await getUser()) redirect(offer ? '/app/billing#' + offer.id : '/app'); return <main><Auth offer={offer && { id: offer.id, name: offer.name }} mode="login" /></main>; }
