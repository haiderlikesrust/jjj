import { requireAdmin } from '@/lib/auth';
import { records } from '@/lib/reports.mjs';
import { AdminRecords } from '@/components/AdminRecords';
import { settings } from '@/lib/db.mjs';
import { People } from '@/components/Admin';

export default async function Page({ searchParams }) {
  const admin = await requireAdmin();
  const result = records('users', await searchParams);
  return <AdminRecords result={result} title="People" description="Find a customer, review usage or manage an account." empty="No accounts yet">
    <People rows={result.rows} plans={settings().plans} meId={admin.id} />
  </AdminRecords>;
}
