import './studio.css';
import './workspace.css';
import { requireUser } from '@/lib/auth'; import { me, publicSettings } from '@/lib/people'; import { Shell } from '@/components/Shell';
export const metadata = { title: 'Studio', robots: { index: false } };
export default async function Layout({ children }) { const u = await requireUser(), s = publicSettings(); return <Shell me={me(u)}>{s.maintenance && <p className="note warn">{s.maintenance}</p>}{s.announcement && <p className="note">{s.announcement}</p>}{children}</Shell>; }
