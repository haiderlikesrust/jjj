import './admin.css';
import { requireAdmin } from '@/lib/auth'; import { one } from '@/lib/db.mjs'; import { me } from '@/lib/people'; import { Shell } from '@/components/Shell';
export const metadata = { title: 'Admin', robots: { index: false } };
export default async function Layout({ children }) { const u = await requireAdmin(); return <Shell admin supportWaiting={one("SELECT COUNT(*) n FROM support_tickets t WHERE status='open' AND (SELECT author FROM support_messages WHERE ticket=t.id ORDER BY id DESC LIMIT 1)='customer'").n} me={me(u)} waiting={one("SELECT COUNT(*) n FROM orders WHERE status='pending'").n}>{children}</Shell>; }
