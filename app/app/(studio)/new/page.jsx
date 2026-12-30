import { requireUser } from '@/lib/auth'; import { me, myCharacters, prefsOf, publicSettings } from '@/lib/people'; import { one } from '@/lib/db.mjs'; import { hasWriter } from '@/lib/writer.mjs'; import { Composer } from '@/components/Composer'; import { Examples } from '@/components/Library'; import { EXAMPLES } from '@/lib/examples.mjs';
export default async function Page({ searchParams }) {
  const q = await searchParams, u = await requireUser(), s = publicSettings(), prefs = { ...prefsOf(u), ...(typeof q.who === 'string' ? { character: q.who } : {}), ...(typeof q.style === 'string' ? { style: q.style } : {}) };
  const v = typeof q.after === 'string' ? one('SELECT id,title,project FROM videos WHERE id=? AND user=?', q.after, u.id) : null, P = v && JSON.parse(v.project), after = v && { id: v.id, title: v.title, d3: P.dim === '3d', seconds: Math.round(P.scenes.reduce((a, x) => a + x.seconds, 0)), people: [...new Set([...Object.entries(P.drawn || {}).filter(([, d]) => d.kind === 'person').map(([n]) => n), ...P.scenes.flatMap((x) => x.cast || []).filter((k) => !k.drawn).map((k) => k.name).filter(Boolean)])].slice(0, 5) };
  return <div className="newp">
    <div className="newHeading">
      <div><h1>{after ? 'What happens next?' : 'New video'}</h1><p className="mid lead">{after ? `The next episode of “${after.title}”.${after.people.length ? ` ${after.people.join(', ')} will be back with the same faces and voices.` : ''}` : 'Describe your story, then review the script before creating your video.'}</p></div>
      {!after && <a className="jumpExamples" href="#editable-examples">Browse examples <span aria-hidden="true">↓</span></a>}
    </div>
    <Composer full key={after?.id || prefs.character + ':' + prefs.style} after={after} me={me(u)} mine={myCharacters(u.id)} off={s.styles} max={s.maxSeconds} per45={s.creditsPer45} writer={hasWriter()} prefs={prefs} />
    {!after && <div id="editable-examples"><Examples title="Start with an example" list={EXAMPLES.map((e) => ({ slug: e.slug, name: e.name, tag: e.tag }))} /></div>}
  </div>;
}
