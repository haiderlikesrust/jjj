import { actorOf } from './catalog.mjs';
import { go, newId, now, one, tx } from './db.mjs';
import { stageScenes } from './staging.mjs';

const fields = { title:120, text:400, lines:2000, label:60, label2:60, value:14, value2:14, count:7, unit:8, act:500 };
const text = (x,n) => typeof x === 'string' ? x.trim().slice(0,n) : '';
const invalid = () => { throw Object.assign(new Error('The script changed. Review the scenes again.'), { status:400 }); };

// Keep the writer's drawing instructions, rigs and references on the server.
export function scriptView(script, seconds) {
  if (!script.scenes?.length || script.scenes.length > 60) throw new Error('Try a story with between 1 and 60 scenes.');
  const lengths = stageScenes(script.scenes.map(s => ({ seconds:s.seconds })), Math.max(seconds, script.scenes.length * 0.3));
  return { title: text(script.title,80), scenes: script.scenes.map((s,index) => {
    const cast = (s.cast || []).slice(0,8).map((c,i) => ({
      name: c.who || c.name || c.drawn || actorOf(c.base)?.name || 'Actor ' + (i+1),
      actions: c.acts ? c.acts.slice(0,16).map(a => text(a.do,200)) : [text(c.act,500)]
    }));
    const says = (s.says || []).slice(0,12).map(q => ({
      who: q.who || cast[q.by]?.name || 'Narrator', text:text(q.text,160)
    }));
    const words = {};
    for (const [key,max] of Object.entries(fields)) {
      if (s[key] || (key === 'text' && s.kind !== 'chat')) words[key] = text(s[key], max);
    }
    return { index, seconds:lengths[index].seconds, kind:s.kind, place:s.place || /places\/([\w-]+)/.exec(s.image)?.[1] || '', words, cast, says };
  }) };
}

// Only merge editable text and a permutation/subset of existing scene IDs.
export function approveScript(script, edits) {
  const view = scriptView(script, 90), seen = new Set();
  if (!Array.isArray(edits?.scenes) || !edits.scenes.length || edits.scenes.length > view.scenes.length) invalid();
  const scenes = edits.scenes.map(e => {
    if (!Number.isInteger(e?.index) || seen.has(e.index) || !view.scenes[e.index]) invalid();
    seen.add(e.index);
    const row = view.scenes[e.index], s = structuredClone(script.scenes[e.index]);
    for (const key of Object.keys(row.words)) s[key] = text(e.words?.[key], fields[key]);
    if (row.cast.length) s.cast = row.cast.map((c,i) => {
      const actor = s.cast[i], acts = e.cast?.[i]?.actions;
      if (!Array.isArray(acts) || acts.length !== c.actions.length) invalid();
      if (actor.acts) actor.acts = actor.acts.slice(0,16).map((a,j) => ({ ...a, do:text(acts[j],200) || 'stands' }));
      else actor.act = text(acts[0],500) || 'stands';
      return actor;
    });
    if (!Array.isArray(e.says) || e.says.length !== row.says.length) invalid();
    if (row.says.length) s.says = row.says.map((line,i) => {
      const q = e.says[i], by = row.cast.findIndex(c => c.name === q?.who);
      if (by < 0 && q?.who !== 'Narrator' && q?.who !== line.who) invalid();
      const who = by >= 0 ? row.cast[by].name : q.who;
      const changed = { ...s.says[i], text:text(q.text,160), ...(script.starter ? {by} : {who}) };
      if (s.text === line.text && row.words.text === line.text) s.text = changed.text;
      return changed;
    }).filter(q => q.text);
    if (script.starter && s.says?.length) for (const line of s.says) if (s.cast?.[line.by]) delete s.cast[line.by].quiet;
    return s;
  });
  return { ...script, title:text(edits.title,80) || 'Untitled video', scenes };
}

export function keepScript(user, request, script) {
  const id = newId(), time = now(), review = scriptView(script, request.seconds);
  tx(() => {
    go('DELETE FROM scripts WHERE created < ?',time - 86400000);
    go('INSERT INTO scripts(id,user,request,script,created) VALUES(?,?,?,?,?)',id,user,JSON.stringify(request),JSON.stringify(script),time);
    go('DELETE FROM scripts WHERE user=? AND claimed IS NULL AND id NOT IN (SELECT id FROM scripts WHERE user=? ORDER BY created DESC,rowid DESC LIMIT 10)',user,user);
  });
  return { draft:id, review };
}

export function claimScript(user, id, edits) {
  return tx(() => {
    const row = one('SELECT * FROM scripts WHERE id=? AND user=? AND created>?',id,user,now()-86400000);
    if (!row) throw Object.assign(new Error('This script has expired. Write a new script from your idea.'), { status:410 });
    if (row.claimed && now()-row.claimed < 360000) throw Object.assign(new Error('This script is already being made.'), { status:409 });
    const approved = approveScript(JSON.parse(row.script),edits);
    go('UPDATE scripts SET claimed=? WHERE id=?',now(),id);
    return { request:JSON.parse(row.request), approved };
  });
}

export function finishReview(user,id,success) {
  go(success ? 'DELETE FROM scripts WHERE id=? AND user=?' : 'UPDATE scripts SET claimed=NULL WHERE id=? AND user=?', id,user);
}
