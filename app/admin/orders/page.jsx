import { requireAdmin } from '@/lib/auth';
import { records } from '@/lib/reports.mjs';
import { AdminRecords } from '@/components/AdminRecords';
import { settings } from '@/lib/db.mjs';
import { Orders } from '@/components/Admin';
import { offerFor } from '@/lib/whop.mjs';

export default async function Page({ searchParams }) {
  await requireAdmin();
  const result = records('orders', await searchParams), s = settings();
  const rows = result.rows.map(o => ({
    ...o, label: o.id.startsWith('whop:') ? (offerFor(o.item)?.name || o.item) :
      o.kind === 'plan' ? (s.plans.find(p => p.id === o.item)?.name || o.item) + ' plan' :
      s.packs.find(p => p.id === o.item)?.name || o.credits + ' credits'
  }));
  return <AdminRecords result={result} title="Orders" description="Whop payments sync automatically. Confirm receipt before approving a manual request." empty="No orders yet">
    <Orders rows={rows} />
  </AdminRecords>;
}
