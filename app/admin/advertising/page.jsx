import { requireAdmin } from '@/lib/auth';
import { settings } from '@/lib/db.mjs';
import { AdPlanner } from '@/components/AdPlanner';

export default async function Page() {
  await requireAdmin();
  const plans=settings().plans.filter(p=>p.id!=='free').map(({name,price})=>({name,price}));
  return <AdPlanner plans={plans}/>;
}
