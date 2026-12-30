import { scaleStage } from './timing.mjs';
// Who says what, with which voice. Used by the website, the editor and the film maker.
import { actorOf } from './catalog.mjs';
/* hz: how high the voice really is, measured from a recording. */
export const VOICES = [['Malcolm', 'm', 97], ['Blake', 'm', 102], ['Graham', 'm', 114], ['Vinny', 'm', 116], ['Hades', 'm', 122], ['Damon', 'm', 126], ['Clive', 'm', 142], ['Harold', 'm', 145], ['Victor', 'm', 146], ['Dennis', 'm', 150], ['Banjo', 'm', 154], ['Freddie', 'm', 165], ['Edward', 'm', 171], ['Hank', 'm', 176], ['Chip', 'm', 187], ['Theodore', 'm', 233], ['Morgana', 'f', 161], ['Seraphine', 'f', 186], ['Amara', 'f', 200], ['Winifred', 'f', 203], ['Eleanor', 'f', 214], ['Olivia', 'f', 226], ['Luna', 'f', 228], ['Pippa', 'f', 235], ['Ashley', 'f', 244], ['Selene', 'f', 258], ['Loretta', 'f', 269], ['Poppy', 'f', 289], ['Hana', 'f', 303], ['Pixie', 'f', 324], ['Snik', 'c', 324], ['Eldrin', 'c', 162]].map(([id, kind, hz]) => ({ id, kind, hz, note: hz < 112 ? 'very deep' : hz < 145 ? 'deep' : hz < 190 ? 'medium' : hz < 240 ? 'bright' : hz < 290 ? 'high' : 'very high', hear: `/art/voice/${id.toLowerCase()}.mp3` }));
export const voiceOf = (id) => VOICES.find((v) => v.id === id) || null;
const spoken = (t) => String(t || '').replace(/[\p{Extended_Pictographic}\u200d\ufe0f*_~#|]/gu, ' ').replace(/\s+/g, ' ').trim(), low = (t) => String(t || '').toLowerCase().trim(), TALK = /\b(?:talk|explain|sa(?:y|ys|ying)\b|teach|tell|sing|announc|lectur)/i;
const said = (a) => (Array.isArray(a) ? a.map((q) => q[0]).join(' ') : String(a || ''));
export const nameOf = (k, p) => low(k?.drawn || k?.name || actorOf(k?.base)?.name || p.character?.drawn || p.character?.name || actorOf(p.character?.base)?.name || 'someone');
/* Every line that is spoken: which scene, which line, who says it. by: place in the cast, -1 when nobody on screen says it. */
export function linesOf(p) {
  const star = p.character ? nameOf(p.character, p) : ''; return (p.scenes || []).flatMap((s, i) => {
    const L = [], add = (key, by, who, text, at = 0) => { const t = spoken(text); if (/[\p{L}\p{N}]/u.test(t)) L.push({ i, key, by, who, text: t, at }); };
    if (s.kind === 'chat') String(s.lines || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 8).forEach((l, n) => { const m = /^(me|them)\s*:\s*(.*)$/i.exec(l), me = m?.[1].toLowerCase() === 'me'; add('l' + n, -1, me ? 'me' : star || 'them', m ? m[2] : l, n); });
    else if (s.kind === 'stage') { const talks = s.says?.length ? -1 : (s.cast || []).findIndex((k) => TALK.test(said(k.act))); if (!(s.says || []).some((q) => low(q.text) === low(s.text))) add('t', talks, talks < 0 ? 'narrator' : nameOf(s.cast[talks], p), s.text, 0.2); (s.says || []).forEach((q, n) => add('s' + n, q.by ?? 0, q.by === -1 ? 'narrator' : nameOf(s.cast?.[q.by || 0], p), q.text, q.at || 0)); L.sort((a, b) => a.at - b.at); }
    else { const own = star && !s.noCharacter && !['paper', 'parable', 'gentle', 'type', 'stat', 'compare', 'rank'].includes(s.kind), t = spoken(s.title), x = spoken(s.text); add('t', own ? 0 : -1, own ? star : 'narrator', t && x && ['hook', 'fact', 'quiz', 'stat'].includes(s.kind) && !low(x).includes(low(t)) ? `${t}${/[.!?]$/.test(t) ? '' : '.'} ${x}` : x || t, 0.15); }
    return L;
  });
}
/* Lines whose words changed after recording are left out until they are recorded again. */
export const liveVoice = (p) => { if (!p.voices || p.voices.on === false) return []; const L = linesOf(p); return (p.scenes || []).map((s, i) => (s.voice || []).filter((v) => L.some((l) => l.i === i && l.key === v.key && l.text === v.text && l.who === v.who && l.by === v.by && (!p.voices.cast?.[l.who] || sounds(p.voices.cast[l.who]) === v.as)))); };
/* A recording belongs to one voice and one way of speaking. */
export const sounds = (c) => (c ? `${c.voice}|${c.how || ''}` : '');
/* What still has to be recorded: new words, changed words, or somebody who got another voice. */
export const toRecord = (p) => linesOf(p).filter((l) => { const c = p.voices?.cast?.[l.who]; return !c || !(p.scenes[l.i].voice || []).some((v) => v.key === l.key && v.by === l.by && v.text === l.text && v.who === l.who && v.as === sounds(c)); });
/* Where every recording plays in the whole film. */
const kept = new WeakMap();
export function tracksOf(p) { if (!kept.has(p)) kept.set(p, tracks(p)); return kept.get(p); }
function tracks(p) { const live = liveVoice(p), out = []; let at = 0; (p.scenes || []).forEach((s, i) => { const len = Math.min(15, Math.max(0.3, +s.seconds || 3)), from = s.clip ? +s.clip.from || 0 : 0; for (const v of live[i] || []) { const a = v.at - from; const skip = Math.max(0, -a); if (a < len && v.dur - skip > 0.05) out.push({ id: `v${i}${v.key}`, src: v.src, at: at + Math.max(0, a), ...(skip > 0.01 ? { skip } : {}), dur: Math.min(v.dur - skip, len - Math.max(0, a)), vol: p.voices.vol ?? 1 }); } at += len; }); return out; }
export const withVoice = (p) => { const live = liveVoice(p); return p?.scenes?.some((s) => s.voice) ? { ...p, scenes: p.scenes.map((s, i) => { const { voice, ...x } = s; return live[i]?.length ? { ...x, voice: live[i] } : x; }) } : p; };
/* Makes room for the voices: nobody talks over anybody, scenes grow when a line needs it, and everything else in the scene stretches along. */
export function retime(s, voice) {
  if (!voice.length) return s; const GAP = 0.14, q = voice.map(v => ({ ...v })).sort((a, b) => a.want - b.want), old = Math.max(0.3, +s.seconds || 3), r = (n) => Math.round(n * 100) / 100, need = 0.18 + q.reduce((a, v) => a + v.dur + GAP, 0) + 0.3, len = r(Math.min(15, Math.max(old, need, ...q.map((v) => Math.min(v.want, old * 0.6) + v.dur + 0.4)))), f = len / old, x = (n) => (n == null ? n : r(n * f)); let end = 0.04, stop = len - 0.25;
  if (need > 15.001) throw new RangeError('Spoken dialogue exceeds 15 seconds in one scene. Split the scene or shorten the lines.');
  for (const v of q) { v.at = Math.max(end + (end > 0.1 ? GAP : 0.1), v.want * f); end = v.at + v.dur; } for (const v of [...q].reverse()) { v.at = Math.max(0, Math.min(v.at, stop - v.dur)); stop = v.at - GAP; }
  const o = { ...(f > 1.001 ? scaleStage(s, len) : s), seconds: len, voice: q.map(({ want, ...v }) => ({ ...v, at: r(v.at) })) }, at = (k) => o.voice.find((v) => v.key === k);
  if (s.says) o.says = s.says.map((k, n) => { const v = at('s' + n); return v ? { ...k, at: Math.max(0, r(v.at - 0.1)), until: r(Math.min(len, v.at + v.dur + 0.35)) } : { ...k, at: x(k.at), until: x(k.until) }; }); return o;
}
/* Music steps back while people are talking. */
export const duck = (p) => (tracksOf(p).length ? 0.4 : 1);
