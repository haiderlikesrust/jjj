import { all, one, go, now, newId, tx, audit } from './db.mjs';

const categories = ['General','Billing','Editor','Exports','Generation','Account'];
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const guard = (user, inbox) => {
  if (inbox && user.role !== 'admin') fail(403, 'Admins only');
};
function ticketFor(user, inbox, id) {
  guard(user, inbox);
  const ticket = one('SELECT * FROM support_tickets WHERE id=?', id);
  if (!ticket || (!inbox && ticket.user !== user.id)) fail(404, 'Ticket not found');
  return ticket;
}

export function unread(user) {
  return one(`SELECT COUNT(*) n FROM support_tickets t JOIN support_messages m ON m.ticket=t.id
    WHERE t.user=? AND m.id>t.seen AND m.author IN ('admin','discord')`, user.id).n;
}

export function conversations(user, inbox, { id, closed, q, page, before, view } = {}) {
  guard(user, inbox);
  const search = typeof q === 'string' ? q.trim().slice(0,100).toLowerCase() : '';
  const last = '(SELECT author FROM support_messages WHERE ticket=t.id ORDER BY id DESC LIMIT 1)';
  const filters = { mine:' AND t.assigned=?', free:' AND t.assigned IS NULL', priority:' AND t.priority=1',
    waiting:" AND " + last + "='customer'" };
  const where = inbox ? `t.status=? AND (?='' OR instr(lower(u.name),?) OR instr(lower(u.email),?) OR instr(t.id,?)
    OR EXISTS (SELECT 1 FROM support_messages WHERE ticket=t.id AND instr(lower(body),?)))`
    + (Object.hasOwn(filters,view) ? filters[view] : '') : 't.user=?';
  const params = inbox ? [closed?'closed':'open',search,search,search,search,search,...(view==='mine'?[user.email]:[])] : [user.id];
  const from = ' FROM support_tickets t JOIN users u ON u.id=t.user WHERE ' + where;
  const total = one('SELECT COUNT(*) n' + from,...params).n;
  const pages = Math.max(1,Math.ceil(total/25));
  const p = Math.min(pages, Math.max(1, Math.floor(Number(page)) || 1));
  const tickets = all(`SELECT t.id,t.updated,t.status,t.category,
    (SELECT substr(body,1,110) FROM support_messages WHERE ticket=t.id ORDER BY id ASC LIMIT 1) AS subject,
    ${last} AS last,
    ${inbox ? 'u.name,u.email,t.assigned,t.priority' : "(SELECT COUNT(*) FROM support_messages WHERE ticket=t.id AND id>t.seen AND author IN ('admin','discord')) AS unread"}
    ${from} ORDER BY ${inbox && !closed ? "t.priority DESC, (last='customer') DESC," : ""} t.updated DESC,t.id LIMIT 25 OFFSET ?`,...params,(p-1)*25);
  const selected = id || tickets[0]?.id;
  const result = { tickets, total, pages, page:p, messages:[], unread:inbox ? 0 : unread(user) };
  if (inbox) result.counts = one(`SELECT COUNT(*) AS open, COUNT(*) FILTER(WHERE ${last}='customer') AS waiting,
    COUNT(*) FILTER(WHERE t.priority=1) AS priority, COUNT(*) FILTER(WHERE t.assigned=?) AS mine,
    COUNT(*) FILTER(WHERE t.assigned IS NULL) AS free FROM support_tickets t WHERE status='open'`,user.email);
  if (!selected) return result;
  const t = ticketFor(user,inbox,selected);
  result.active = { id:t.id, status:t.status, updated:t.updated, category:t.category, created:t.created, relay:!!t.relay };
  if (inbox) {
    Object.assign(result.active,one('SELECT name,email,plan,credits FROM users WHERE id=?',t.user),{
      channel:t.channel, issue:t.issue, priority:t.priority, assigned:t.assigned, mine:t.assigned===user.email
    });
    result.notes=all('SELECT id,admin,body,created FROM support_notes WHERE ticket=? ORDER BY id DESC LIMIT 50',t.id);
  }
  const limit = Number.isSafeInteger(Number(before)) && +before > 0 ? +before : Number.MAX_SAFE_INTEGER;
  result.messages = all(`SELECT id,author,body,created FROM support_messages WHERE ticket=? AND id<? ORDER BY id DESC LIMIT 101`, t.id, limit);
  result.more = result.messages.length > 100;
  if (result.more) result.messages.pop();
  result.messages.reverse();
  return result;
}

function append(id, author, text, key, discord, close) {
  const at = now();
  go('INSERT INTO support_messages(ticket,author,body,request,discord,created) VALUES(?,?,?,?,?,?)',id,author,text,key,discord,at);
  go(`UPDATE support_tickets SET status=?,updated=?,retry=CASE WHEN issue IS NULL THEN 0 ELSE retry END WHERE id=?`,close?'closed':'open',at,id);
}

export function supportAction(user, inbox, body, relay=false) {
  guard(user, inbox);
  const { action, id, request } = body;
  if (id != null && (typeof id !== 'string' || !/^[a-f0-9]{20}$/.test(id))) fail(400,'Invalid ticket');
  return tx(() => {
    if (action === 'read' && !inbox && id) {
      ticketFor(user,false,id);
      const last = Number(body.last);
      if (!Number.isSafeInteger(last) || !one('SELECT id FROM support_messages WHERE ticket=? AND id=?',id,last)) fail(400,'Invalid message');
      go('UPDATE support_tickets SET seen=MAX(seen,?) WHERE id=?',last,id);
      return id;
    }
    const manage = ['claim','release','priority','reopen','note'].includes(action);
    if (manage && !inbox) fail(403,'Admins only');
    if ((!manage && !['close','send'].includes(action)) || typeof request !== 'string' || !/^[a-zA-Z0-9-]{12,60}$/.test(request)) fail(400,'Invalid message request');
    const key = user.id + '/' + (inbox ? 'admin/' : 'customer/') + request;
    const prior = one('SELECT ticket FROM support_messages WHERE request=?',key);
    if (prior) return prior.ticket;
    const close = action === 'close';
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (manage) {
      if (!id) fail(400,'Select a ticket.');
      const t = ticketFor(user,true,id);
      if (action==='note') {
        if (!text || text.length>1500) fail(400,'Enter a private note first.');
        go('INSERT OR IGNORE INTO support_notes(ticket,admin,body,created,request) VALUES(?,?,?,?,?)',id,user.email,text,now(),key);
      } else if (action==='reopen') {
        if (t.status==='open') return id;
        if (one("SELECT id FROM support_tickets WHERE user=? AND status='open'",t.user)) fail(409,'This customer already has an open ticket.');
        go("UPDATE support_tickets SET status='open' WHERE id=?",id);
        append(id,'system','Support reopened this ticket.',key,null,false);
      } else if (action==='priority') {
        go('UPDATE support_tickets SET priority=? WHERE id=?',body.priority===true?1:0,id);
      } else {
        if (t.assigned && t.assigned!==user.email) fail(409,'This ticket is assigned to another admin.');
        go('UPDATE support_tickets SET assigned=? WHERE id=?',action==='claim'?user.email:null,id);
      }
      audit(user.email,'Support ' + action,one('SELECT email FROM users WHERE id=?',t.user).email,id);
      return id;
    }
    if (!close && (!text || text.length>1500)) fail(400,'Enter a message of up to 1,500 characters.');
    let target = id;
    if (!target) {
      if (close || inbox) fail(400,'Select a ticket first.');
      const open = one("SELECT id FROM support_tickets WHERE user=? AND status='open'",user.id);
      if (open) fail(409,'You have an open ticket. Open it to continue.');
      if (one('SELECT COUNT(*) n FROM support_tickets WHERE user=? AND created>?',user.id,now()-86400000).n>=5)
        fail(429,'You can start five tickets per day. Try again later.');
      target = newId();
      go('INSERT INTO support_tickets(id,user,created,updated,category,relay) VALUES(?,?,?,?,?,?)',target,user.id,now(),now(),categories.includes(body.category)?body.category:'General', relay?1:0);
    }
    const ticket = ticketFor(user,inbox,target);
    if (ticket.status !== 'open') fail(409,'This ticket is closed. Start another ticket for more help.');
    append(target,close?'system':inbox?'admin':'customer',close?(inbox?'Support closed this ticket.':'Customer closed this ticket.'):text,key,null,close);
    if (inbox) audit(user.email,close?'Closed support ticket':'Replied to support ticket',one('SELECT email FROM users WHERE id=?',ticket.user).email,target);
    return target;
  });
}

// Only called by the bot after checking the channel and the staff role.
export function importReply(ticket, channel, message, close) {
  return tx(() => {
    if (!one("SELECT id FROM support_tickets WHERE id=? AND channel=? AND status='open'",ticket,channel)) return;
    if (one('SELECT id FROM support_messages WHERE discord=?',message.id)) return;
    append(ticket,close?'system':'discord',close?'Support closed this ticket.':message.content.trim(),null,message.id,close);
    if (close) audit('Discord ' + message.author.id,'Closed support ticket',ticket);
  });
}
