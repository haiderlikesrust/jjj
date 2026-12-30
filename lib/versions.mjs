import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { all, go, now, one, tx } from './db.mjs';

function fail(status,message) {
  throw Object.assign(new Error(message), { status });
}
function current(user,id,revision) {
  const v = one('SELECT * FROM videos WHERE id=? AND user=?', id,user);
  if (!v) fail(404,'Video not found');
  if (revision !== undefined && v.revision !== revision) fail(409,'This video changed in another tab. Reload before saving.');
  return v;
}

function snapshot(v,label) {
  const data = deflateRawSync(v.project,{ level:2 });
  go('INSERT INTO versions(video,title,project,seconds,label,created) VALUES(?,?,?,?,?,?)',v.id,v.title,data,v.seconds,label,now());
  go('DELETE FROM versions WHERE video=? AND id NOT IN (SELECT id FROM versions WHERE video=? ORDER BY id DESC LIMIT 30)',v.id,v.id);
}

export function listVersions(user,id) {
  current(user,id);
  return all('SELECT id,title,label,created,seconds FROM versions WHERE video=? ORDER BY id DESC',id);
}

export function readVersion(user,id,key) {
  const row = one('SELECT h.title,h.project,h.seconds FROM versions h JOIN videos v ON v.id=h.video WHERE h.video=? AND v.user=? AND h.id=?',id,user,key);
  if (!row) fail(404,'Version not found');
  return { ...row, project:inflateRawSync(row.project).toString() };
}

export function nameVersion(user,id,revision,label) {
  return tx(() => {
    snapshot(current(user,id,revision),String(label || '').trim().slice(0,60) || 'Saved version');
    return listVersions(user,id);
  });
}

function replace(v,next) {
  go('UPDATE videos SET title=?,project=?,seconds=?,updated=?,revision=revision+1 WHERE id=? AND user=?',
    next.title,next.project,next.seconds,now(),v.id,v.user);
  return current(v.user,v.id);
}

export function saveProject(user,id,revision,next) {
  return tx(() => {
    const v = current(user,id,revision);
    if (v.title === next.title && v.project === next.project) return v;
    const last = one('SELECT created FROM versions WHERE video=? ORDER BY id DESC LIMIT 1',id);
    // Group typing and slider drags while always keeping the initial draft.
    if (!last || now() - last.created >= 60000) snapshot(v,last ? 'Autosave' : 'Original draft');
    return replace(v,next);
  });
}

export function restoreVersion(user,id,revision,key) {
  return tx(() => {
    const v = current(user,id,revision);
    if (v.status === 'queued' || v.status === 'rendering') fail(409,'Wait for the current export to finish.');
    const next = readVersion(user,id,key);
    snapshot(v,'Before restore');
    return replace(v,next);
  });
}
