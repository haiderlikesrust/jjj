import { requireAdmin } from '@/lib/auth';
import { SupportDesk } from '@/components/Support';

export default async function Page() {
  await requireAdmin();
  return <SupportDesk inbox />;
}
