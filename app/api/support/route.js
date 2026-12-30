import { api, apiUser, HttpError, tooMany } from '@/lib/auth';
import { conversations, supportAction, unread } from '@/lib/support.mjs';
import { discordSettings } from '@/lib/support-discord.mjs';

const json = value => Response.json(value,{headers:{'Cache-Control':'private, no-store'}});
export const GET = api(async req => {
  const user = await apiUser(req);
  const params = new URL(req.url).searchParams;
  if (params.get('badge')) return json({unread:unread(user)});
  const inbox = params.get('inbox') === '1';
  const state = conversations(user,inbox,{
    view:params.get('view'),id:params.get('id'),closed:params.get('closed')==='1',q:params.get('q'),page:params.get('page'),before:params.get('before')
  });
  state.discord = !!discordSettings();
  if (inbox) {
    const config = discordSettings();
    state.server = config?.guild || null;
  }
  return json(state);
});

export const POST = api(async req => {
  const user = await apiUser(req);
  if (Number(req.headers.get('content-length')) > 12000) throw new HttpError(413,'Message too long');
  const body = await req.json();
  if (!body || typeof body !== 'object') throw new HttpError(400,'Invalid request');
  const reading = body.action==='read';
  if (tooMany('support-' + (reading?'read-':'send-') + user.id,reading?90:25,1))
    throw new HttpError(429,'Please wait a minute and try again.');
  return json({id:supportAction(user,body.inbox===true,body,!!discordSettings())});
});
