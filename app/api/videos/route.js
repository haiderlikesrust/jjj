import { keepScript, claimScript, finishReview } from '@/lib/review.mjs';
import { accentSounds } from '@/lib/staging.mjs';
import { duration } from '@/lib/timing.mjs';
import { checkCapacity, createVideo, listVideos, one, settings } from '@/lib/db.mjs'; import { api, apiUser, HttpError, tooMany } from '@/lib/auth'; import { me, mineFor, prefsOf, resolveCharacter, words } from '@/lib/people'; import { progress } from '@/lib/progress'; import { cleanProject } from '@/lib/project.mjs'; import { EXAMPLES } from '@/lib/examples.mjs'; import { STYLES } from '@/lib/catalog.mjs'; import { hasWriter, writeScript } from '@/lib/writer.mjs'; import { addVoices } from '@/lib/speech.mjs';
export const maxDuration = 300;
export const GET = api(async (req) => { const u = await apiUser(req); return Response.json({ credits: u.credits, videos: listVideos(u.id) }); });
export const POST = api(async (req) => {
  const u = await apiUser(req), b = await req.json(), s = settings(), my = me(u); let title, project; const save = (title, project, extra = {}) => { if (!b.example) { const w = prefsOf(u); project = cleanProject({ ...project, captions: w.captions || project.captions, music: w.music || project.music, volume: w.volume }, { user: u.id, maxSeconds: s.maxSeconds }); } const id = createVideo(u.id, title, project.style, JSON.stringify(project), duration(project.scenes)); return { id, ...extra }; };
  checkCapacity(u.id);
  if (b.example) { const e = EXAMPLES.find((x) => x.slug === b.example); if (!e) throw new HttpError(404, 'That example is gone'); title = e.name; project = cleanProject({ ...e.project, style: e.style, character: e.character && resolveCharacter(u.id, `lib:${e.character}`) }, { user: u.id, maxSeconds: s.maxSeconds }); }
  else if (!b.blank) {
    const claimed = b.draft ? claimScript(u.id, String(b.draft), b.review) : null;
    try {
      const body = claimed?.request || b;
      const { st, stars, colour, seconds, before } = options(u, body, s);
      const idea = String(body.idea || '').trim().slice(0,6000);
      if (idea.length < 3) throw new HttpError(400, 'Tell us what the video is about');
      if (body.tone === 'spicy' && !my.spicy) throw new HttpError(403, 'Spicy scripts are part of the Creator and Pro plans');
      const request = {
        idea, style:st.id, characters:stars.map(c => c.id), seconds, colour,
        tone:['friendly','funny','serious','spicy'].includes(body.tone) ? body.tone : 'friendly',
        look:words(body.look,600), manner:words(body.manner,200), after:before ? body.after : null,
        effects:body.effects !== false, voices:body.voices !== false
      };
      const inputs = { ...request, styleId:st.id, stars, mine:mineFor(u.id), before, user:u.id, maxSeconds:s.maxSeconds };
      if (!claimed) {
        if (hasWriter() && u.role !== 'admin' && tooMany('write:' + u.id, u.plan === 'free' ? s.scriptsFree : s.scriptsPaid, 1440)) throw new HttpError(429, 'You have used all your scripts for today. You can still edit your videos or start from an example.');
        return progress(async tell => {
          const script = await writeScript({ ...inputs, tell, planOnly:true });
          return keepScript(u.id, request, script);
        });
      }
      return progress(async tell => {
        let success = false;
        try {
          const r = await writeScript({ ...inputs, tell, approved:claimed.approved });
          if (request.voices && !r.starter) try {
            r.project = (await addVoices(r.project, { user:u.id, tell, maxSeconds:s.maxSeconds })).project;
          } catch (e) {
            console.error('voices', e.message);
            r.notes = ['No voices this time. ' + (/^Spoken/.test(e.message) ? e.message : 'Open Sound to record them.'), ...(r.notes || [])];
          }
          if (request.effects) r.project.audio = accentSounds(r.project);
          const result = save(r.title, r.project, { starter:r.starter, topic:r.topic, notes:r.notes, misses:r.misses });
          success = true;
          return result;
        } finally {
          finishReview(u.id, String(b.draft), success);
        }
      });
    } catch (e) {
      if (claimed) finishReview(u.id, String(b.draft), false);
      throw e;
    }
  } else {
    const { st, stars, colour } = options(u,b,s);
    title = 'Untitled video';
    project = cleanProject({ ...st, style:st.id, character:stars[0] || null, scenes:[{ kind:'stage', seconds:4, title:'Your first line', cast:stars.map(c => ({ ...c, act:'walks in and waves' })), palette:colour || st.palette }] }, { user:u.id, maxSeconds:s.maxSeconds });
  }
  return Response.json(save(title, project));
});

function options(u,b,s) {
    const prev = b.after ? one('SELECT title,style,project FROM videos WHERE id=? AND user=?', String(b.after), u.id) : null; if (b.after && !prev) throw new HttpError(404, 'The last episode is gone'); const before = prev && { title: prev.title, project: JSON.parse(prev.project) }; 
    const st = STYLES.find((x) => x.id === (prev?.style || b.style)); if (!st || s.styles[st.id] === false) throw new HttpError(400, 'Choose a style');
    const stars = [...new Set([...(before ? [before.project.character, ...before.project.scenes.flatMap((x) => x.cast || [])].filter(Boolean).filter((k) => !k.drawn).map((k) => k.id || (k.base && `lib:${k.base}`)) : []), ...(Array.isArray(b.characters) ? b.characters : [b.character])])].filter(Boolean).slice(0, 5).map((x) => resolveCharacter(u.id, String(x))).filter(Boolean), colour = /^#[0-9a-f]{6}$/i.test(b.colour || '') ? b.colour : '', seconds = Math.min(s.maxSeconds, Math.max(8, +b.seconds || 25));
    return { st, stars, colour, seconds, before };
}
