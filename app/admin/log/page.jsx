import { requireAdmin } from '@/lib/auth';
import { records } from '@/lib/reports.mjs';
import { AdminRecords } from '@/components/AdminRecords';

export default async function Page({ searchParams }) {
  await requireAdmin();
  const result = records('log', await searchParams);
  return <AdminRecords result={result} title="Activity" description="Review changes to accounts, orders, exports and settings." empty="No activity yet">
    <div className="tw"><table>
      <thead><tr><th>When (UTC)</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
      <tbody>{result.rows.map(r => <tr key={r.id}>
        <td>{new Date(r.created).toLocaleString('en-GB', { year:'numeric',day:'numeric', month:'short',hour:'2-digit',minute:'2-digit',timeZone:'UTC' })}</td>
        <td data-label="Admin">{r.admin}</td><td data-label="Action"><b>{r.action}</b></td><td data-label="Target">{r.target || '—'}</td><td data-label="Details" className="mid">{r.detail || '—'}</td>
      </tr>)}</tbody>
    </table></div>
  </AdminRecords>;
}
