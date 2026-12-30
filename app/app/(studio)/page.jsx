import { requireUser } from '@/lib/auth'; import { listVideos } from '@/lib/db.mjs'; import { me, myCharacters, prefsOf, publicSettings } from '@/lib/people'; import { hasWriter } from '@/lib/writer.mjs'; import { EXAMPLES } from '@/lib/examples.mjs'; import { Library } from '@/components/Library';
export default async function Page() {
  const u = await requireUser(), s = publicSettings(); return <Library name={u.name} composer={{ me: me(u), mine: myCharacters(u.id), off: s.styles, max: s.maxSeconds, per45: s.creditsPer45, writer: hasWriter(), prefs: prefsOf(u) }} examples={EXAMPLES.map((e) => ({ slug: e.slug, name: e.name, tag: e.tag }))} first={listVideos(u.id)} />;
}
