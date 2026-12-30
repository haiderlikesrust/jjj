import { all, one, go, now, tx } from './db.mjs';
import { importReply } from './support.mjs';

const snowflake = id => typeof id === 'string' && /^\d{17,20}$/.test(id);
export function discordSettings(env = process.env) {
  const { DISCORD_BOT_TOKEN:token, DISCORD_GUILD_ID:guild, DISCORD_SUPPORT_ROLE_ID:role, DISCORD_SUPPORT_CATEGORY_ID:category } = env;
  if (!token?.trim() || ![guild,role,category].every(snowflake) || new Set([guild,role,category]).size !== 3) return null;
  return { token:token.trim(), guild, role, category };
}

const VIEW = 1024n, CHAT = VIEW | 2048n | 65536n;
const topic = id => 'Jellycut ticket ' + id + ' | Staff messages go to the customer. Start private notes with // or use !close to finish.';
function privateRoom(room, config, bot, id) {
  if (!room || room.type !== 0 || room.parent_id !== config.category || room.guild_id !== config.guild ||
      room.topic !== topic(id) || !snowflake(room.id)) return false;
  const rules = room.permission_overwrites || [];
  const everyone = rules.find(p => p.type === 0 && p.id === config.guild);
  const staff = rules.find(p => p.type === 0 && p.id === config.role);
  const self = rules.find(p => p.type === 1 && p.id === bot);
  return !!(everyone && (BigInt(everyone.deny) & VIEW) && staff && self &&
    (BigInt(staff.allow) & CHAT) === CHAT && (BigInt(self.allow) & CHAT) === CHAT &&
    rules.every(r => r === self || r === staff || !(BigInt(r.allow) & VIEW)));
}

const problem = (message, wait=60000) => Object.assign(new Error(message),{ support:true,wait });
export function createDiscordBridge(config, request = fetch) {
  const { guild, role, category, token } = config;
  let bot, cooldown = 0;
  async function discord(path, body) {
    const response = await request('https://discord.com/api/v10' + path,{
      method:body ? 'POST':'GET', redirect:'error', signal:AbortSignal.timeout(12000),
      headers:{ Authorization:'Bot ' + token, 'Content-Type':'application/json' },
      body:body ? JSON.stringify(body) : undefined
    });
    const value = await response.json().catch(() => ({}));
    if (response.status === 429) {
      const wait = Math.max(1000, Math.ceil((Number(value.retry_after) || 30)*1000));
      cooldown = now()+wait;
      throw problem('Discord rate limit. Retrying automatically.',wait);
    }
    if (response.status === 401) cooldown = now()+60000;
    if (response.status===404 && path.includes('/members/')) return {};
    if (!response.ok) throw problem('Discord returned ' + response.status + '. Check the bot, category and permissions.');
    return value;
  }
  async function getRoom(ticket) {
    if (!bot) {
      const me = await discord('/users/@me');
      if (!me.bot || !snowflake(me.id)) throw problem('Use a Discord bot token.');
      bot = me.id;
    }
    let room;
    if (ticket.channel) room = await discord('/channels/' + ticket.channel);
    else {
      // The topic is also a recovery key if a create response was lost.
      const list = await discord('/guilds/' + guild + '/channels');
      if (!list.some(r => r.type === 4 && r.id === category)) throw problem('Support category missing or inaccessible.');
      room = list.find(r => r.topic === topic(ticket.id));
      if (!room) room = await discord('/guilds/' + guild + '/channels', {
        name:'ticket-' + ticket.id.slice(-10), type:0, parent_id:category, topic:topic(ticket.id),
        permission_overwrites:[
          {id:guild,type:0,deny:String(VIEW),allow:'0'},
          {id:role,type:0,allow:String(CHAT),deny:'0'},
          {id:bot,type:1,allow:String(CHAT),deny:'0'}
        ]
      });
    }
    if (!privateRoom(room,config,bot,ticket.id) || (ticket.channel && room.id !== ticket.channel))
      throw problem('Unexpected Discord channel permissions or topic. Delivery paused.');
    if (!ticket.channel) {
      go('UPDATE support_tickets SET channel=?,cursor=? WHERE id=?',room.id,room.id,ticket.id);
      ticket.cursor = room.id;
    }
    return room.id;
  }
  async function receive(ticket, channel) {
    const messages = await discord('/channels/' + channel + '/messages?limit=100&after=' + ticket.cursor);
    if (!Array.isArray(messages)) throw problem('Could not read Discord history.');
    const staff = new Map();
    messages.sort((a,b) => BigInt(a.id) < BigInt(b.id) ? -1 : 1);
    for (const m of messages) {
      if (m.channel_id !== channel || !snowflake(m.id)) throw problem('Unexpected Discord message source.');
      const text = m.content?.trim();
      if (!m.webhook_id && m.author && !m.author.bot && snowflake(m.author.id) && [0,19].includes(m.type) &&
          text && !text.startsWith('//')) {
        if (!staff.has(m.author.id)) {
          const member = await discord('/guilds/' + guild + '/members/' + m.author.id);
          staff.set(m.author.id,member.user?.id === m.author.id && member.roles?.includes(role));
        }
        if (staff.get(m.author.id)) importReply(ticket.id,channel,m,text.toLowerCase()==='!close');
      }
      go('UPDATE support_tickets SET cursor=? WHERE id=? AND channel=?',m.id,ticket.id,channel);
    }
    return messages.length === 100;
  }
  async function send(ticket, channel) {
    const pending = all('SELECT id,author,body FROM support_messages WHERE ticket=? AND discord IS NULL ORDER BY id LIMIT 6',ticket.id);
    for (const m of pending) {
      const label = m.author==='customer' ? 'Customer' : m.author==='system' ? 'Ticket update' : 'Support · web inbox';
      const result = await discord('/channels/' + channel + '/messages',{
        content:'**'+label+'** · #'+ticket.id.slice(-6)+'\n>>> '+m.body,
        flags:4, allowed_mentions:{parse:[]}, nonce:'jc-'+m.id, enforce_nonce:true
      });
      if (!snowflake(result.id) || result.channel_id !== channel) throw problem('Discord did not confirm delivery.');
      go('UPDATE support_messages SET discord=? WHERE id=?',result.id,m.id);
    }
    return pending.length===6;
  }
  return async function syncOne() {
    if (cooldown>now()) return false;
    // Claim one ticket in SQLite. A second Next process can safely share the queue.
    const ticket = tx(() => {
      const t = one(`SELECT id,channel,cursor,status FROM support_tickets t
        WHERE relay=1 AND retry<=? AND lease<=? AND (status='open' OR (channel IS NOT NULL AND
          EXISTS(SELECT 1 FROM support_messages WHERE ticket=t.id AND discord IS NULL)))
        ORDER BY retry,updated LIMIT 1`,now(),now());
      if (t) go('UPDATE support_tickets SET lease=? WHERE id=?',now()+180000,t.id);
      return t;
    });
    if (!ticket) return false;
    try {
      const channel = await getRoom(ticket);
      const more = ticket.status==='open' && await receive(ticket,channel);
      const out = await send(ticket,channel);
      go('UPDATE support_tickets SET retry=?,issue=NULL,lease=0 WHERE id=?',now()+(more||out?1000:4500),ticket.id);
    } catch (e) {
      const issue = e.support ? e.message : 'Discord unavailable. Messages are saved and will retry.';
      go('UPDATE support_tickets SET retry=?,issue=?,lease=0 WHERE id=?',now()+(e.wait||30000),issue,ticket.id);
    }
    return true;
  };
}

export function startSupport() {
  const config = discordSettings();
  if (!config || globalThis.__jellySupport) return;
  const syncOne = createDiscordBridge(config);
  const run = async () => {
    let delay = 1600;
    try { if (await syncOne()) delay=350; }
    catch { delay=15000; console.warn('Support sync will retry. Check the local database.'); }
    globalThis.__jellySupport = setTimeout(run,delay).unref();
  };
  globalThis.__jellySupport = setTimeout(run,1500).unref();
}
