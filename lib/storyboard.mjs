import { linesOf, liveVoice } from './voices.mjs';
import { ticks } from './timing.mjs';
import { actorOf } from './catalog.mjs';

const stamp = ms => {
  const pad = n => String(Math.floor(n)).padStart(2, '0');
  return pad(ms / 3600000) + ':' + pad(ms / 60000 % 60) + ':' + pad(ms / 1000 % 60) + ',' + String(ms % 1000).padStart(3, '0');
};

// Use recorded timings when available. For silent scenes use the speech
// bubble or caption's display interval, including cuts made in the editor.
export function storyboard(project) {
  const speech = linesOf(project), live = liveVoice(project);
  let offset = 0;
  return project.scenes.map((scene, i) => {
    const start = offset, end = start + ticks(scene.seconds) * 10;
    offset = end;
    const from = ticks(scene.clip?.from || 0) * 10;
    const lines = speech.filter(l => l.i === i);
    const cues = lines.map((l, j) => {
      const voice = live[i]?.find(v => v.key === l.key);
      const bubble = l.key[0] === 's' ? scene.says?.[Number(l.key.slice(1))] : null;
      const at = voice?.at ?? (scene.kind === 'chat' ? j * (scene.clip?.of || scene.seconds) / lines.length : bubble?.at ?? 0);
      const until = voice ? at + voice.dur : bubble?.until ?? (scene.clip?.of || scene.seconds);
      return { ...l, recorded: !!voice, start: start + ticks(at) * 10 - from, end: start + ticks(until) * 10 - from };
    }).sort((a,b) => a.start - b.start);
    const visible = cues.map(line => ({
      ...line, start: Math.max(start, line.start),
      end: Math.min(end, line.end, cues.find(next => next.start > line.start)?.start ?? end)
    })).filter(l => l.end > l.start);
    const action = (scene.cast || []).map(c => {
      const name = c.name || actorOf(c.base)?.name || c.drawn || project.character?.name || '';
      const acts = Array.isArray(c.act) ? c.act.map(a => a[0]).join(', ') : c.act || '';
      return name && !acts.toLowerCase().includes(name.toLowerCase()) ? (name + ' ' + acts).trim() : acts;
    }).filter(Boolean).join(' · ');
    return { start, end, lines: visible, action, title: scene.title?.replace(/\*/g, '') || scene.label || '' };
  });
}

export function subtitles(board) {
  const cues = [];
  for (const scene of board) for (const line of scene.lines) {
    const last = cues.at(-1), text = line.text.replace(/\s+/g, ' ').trim();
    if (last?.start === line.start) {
      last.end = Math.max(last.end, line.end);
      last.text += '\n' + text;
    } else cues.push({ start: line.start, end: line.end, text });
  }
  return cues.map((l,i) =>
    [i + 1, stamp(l.start) + ' --> ' + stamp(l.end), l.text].join('\n')
  ).join('\n\n');
}

export function scriptText(board, title) {
  return [title, ...board.map((s,i) => [
    'Scene ' + (i + 1) + '  ·  ' + (s.end - s.start) / 1000 + 's',
    s.title, s.action, ...s.lines.map(l => l.who + ' — ' + l.text)
  ].filter(Boolean).join('\n'))].join('\n\n');
}
