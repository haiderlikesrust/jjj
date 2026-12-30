import { api, apiUser, HttpError } from '@/lib/auth';
import { listVersions, nameVersion, readVersion, restoreVersion } from '@/lib/versions.mjs';

const preview = v => ({ title:v.title, project:JSON.parse(v.project), revision:v.revision, updated:v.updated });
export const GET = api(async (req,{ id }) => {
  const u = await apiUser(req), key = new URL(req.url).searchParams.get('version');
  if (key) return Response.json(preview(readVersion(u.id,id,Number(key))));
  return Response.json({ versions:listVersions(u.id,id) });
});

export const POST = api(async (req,{ id }) => {
  const u = await apiUser(req), body = await req.json();
  if (!Number.isInteger(body.revision)) throw new HttpError(400,'Reload the editor to use version history.');
  if (body.action === 'save') return Response.json({ versions:nameVersion(u.id,id,body.revision,body.label) });
  if (body.action === 'restore' && Number.isInteger(body.version)) return Response.json(preview(restoreVersion(u.id,id,body.revision,body.version)));
  throw new HttpError(400,'Unknown version action');
});
