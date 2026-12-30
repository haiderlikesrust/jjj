import { requireUser } from '@/lib/auth';
import { me, myCharacters } from '@/lib/people';
import { settings } from '@/lib/db.mjs';
import { hasWriter } from '@/lib/writer.mjs';
import { CHARACTERS } from '@/lib/catalog.mjs';
import { Characters } from '@/components/Characters';

export const metadata = { title: 'Characters' };

// Send thumbnail paths only. The editor loads the full animation data on demand.
function preview({ id, name, base, hue, about, ready = 1, src, poses }) {
  const images = poses || CHARACTERS.find(c => c.id === base)?.poses;
  return { id, name, base, hue, about, ready: ready !== 0, img: images?.idle || src, happy: images?.happy };
}

export default async function Page() {
  const u = await requireUser(), profile = me(u), s = settings();
  return <Characters mine={myCharacters(u.id, true).map(preview)} house={CHARACTERS.map(c => preview({ ...c, base: c.id }))}
    max={profile.characters} draws={s.characterMaker && hasWriter()} />;
}
