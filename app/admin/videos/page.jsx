import { requireAdmin } from '@/lib/auth';
import { records } from '@/lib/reports.mjs';
import { AdminRecords } from '@/components/AdminRecords';
import { Jobs, Refresh } from '@/components/Admin';

export default async function Page({ searchParams }) {
  await requireAdmin();
  const result = records('videos', await searchParams);
  return <AdminRecords result={result} title="Exports" description="Track the render queue, investigate failures and review credits." empty="No exports yet" actions={<Refresh every={5000} />}>
    <Jobs rows={result.rows} />
  </AdminRecords>;
}
