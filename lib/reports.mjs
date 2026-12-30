import { all, one, settings } from './db.mjs';

const DAY = 86400000;
export const ranges = [7, 14, 30];
export const rangeDays = n => ranges.includes(Number(n)) ? Number(n) : 14;

// Calendar days use UTC on both server and client. Compare today's partial day
// against the same time of day in the preceding interval.
export function trends(range, now = Date.now()) {
  const days = rangeDays(range);
  const start = Math.floor(now / DAY) * DAY - (days - 1) * DAY;
  const previous = start - days * DAY;
  const series = Array.from({ length: 2 * days }, (_, i) =>
    ({ day: previous + i * DAY, signups: 0, exports: 0, failed: 0, payments: 0, revenue: 0, ai: 0 }));
  const buckets = (table, column, fields, where) => {
    const rows = all(`SELECT CAST(${column} / 86400000 AS INTEGER) * 86400000 AS day, ${fields}
      FROM ${table} WHERE (${where}) AND ${column} BETWEEN ? AND ?
        AND (${column} >= ? OR ${column} <= ?) GROUP BY day`,
      previous, now, start, now - days * DAY);
    for (const r of rows) Object.assign(series[(r.day - previous) / DAY], r);
  };
  buckets('users', 'created', 'COUNT(*) signups', "role='user'");
  buckets('jobs', 'finished', "SUM(status='done') exports, SUM(status='failed') failed", "status IN ('done','failed')");
  buckets('orders', 'decided', 'COUNT(*) payments, SUM(amount) revenue', "status='paid'");
  buckets('ai_calls', 'created', 'SUM(cost) ai', '1');
  const sum = data => Object.fromEntries(['signups','exports','failed','payments','revenue','ai']
    .map(key => [key, data.reduce((total, d) => total + d[key], 0)]));
  const data = series.slice(days);
  return { days, start, data, current: sum(data), prior: sum(series.slice(0, days)) };
}

const paging = 30;
const text = value => typeof value === 'string' ? value.trim().slice(0, 120) : '';
const options = (value, allowed) => allowed.includes(value) ? value : '';
const contains = value => '%' + value.replace(/[\\_%]/g, '\\$&') + '%';

export function records(section, query = {}) {
  const q = text(query.q), clauses = [], values = [], filters = [], params = {};
  const filter = (key, label, choices, sql) => {
    const value = options(text(query[key]), Object.keys(choices));
    filters.push({ key, label, choices, value });
    if (value) { clauses.push(sql + '=?'); values.push(value); params[key] = value; }
  };
  const search = fields => {
    if (!q) return;
    params.q = q;
    clauses.push('(' + fields.map(field => field + " LIKE ? ESCAPE '\\'").join(' OR ') + ')');
    values.push(...fields.map(() => contains(q)));
  };
  let from, columns, order, placeholder;
  if (section === 'users') {
    from = 'users u';
    columns = `u.id,u.name,u.email,u.role,u.plan,u.credits,u.status,u.seen,
      (SELECT COUNT(*) FROM videos v WHERE v.user=u.id) videos,
      (SELECT SUM(amount) FROM orders o WHERE o.user=u.id AND o.status='paid') paid`;
    placeholder = 'Name or email';
    search(['u.name','u.email']);
    filter('plan','All plans',Object.fromEntries(settings().plans.map(p => [p.id,p.name])), 'u.plan');
    filter('status','Any status',{ active:'Active', blocked:'Paused' }, 'u.status');
    filter('role','All roles',{ user:'Customer', admin:'Admin' }, 'u.role');
    const sort = options(query.sort, ['seen','credits','paid','videos']);
    filters.push({ key:'sort', label:'Newest first', choices:{ seen:'Last active',credits:'Most credits',paid:'Highest spend',videos:'Most videos' }, value:sort });
    if (sort) params.sort = sort;
    order = (sort ? sort + ' DESC, ' : '') + 'u.created DESC, u.id';
  } else if (section === 'videos') {
    from = 'jobs j JOIN videos v ON v.id=j.video JOIN users u ON u.id=j.user';
    columns = 'j.id,j.video,j.status,j.progress,j.credits,j.refunded,j.error,j.took,j.created,v.title,u.email';
    placeholder = 'Video, email or job ID';
    search(['v.title','u.email','j.id']);
    filter('status','All exports',{ queued:'Queued',rendering:'Rendering',done:'Completed',failed:'Failed',cancelled:'Cancelled' },'j.status');
    order = 'j.created DESC,j.id';
  } else if (section === 'orders') {
    from = 'orders o JOIN users u ON u.id=o.user';
    columns = 'o.*,u.name,u.email';
    placeholder = 'Name, email, item or order ID';
    search(['u.name','u.email','o.item','o.id']);
    filter('status','All orders',{ pending:'Pending',paid:'Paid',declined:'Declined',refunded:'Refunded',disputed:'Disputed',superseded:'Superseded' },'o.status');
    filter('source','All sources',{ whop:'Whop',manual:'Manual' }, "CASE WHEN o.id LIKE 'whop:%' THEN 'whop' ELSE 'manual' END");
    filter('kind','All items',{ plan:'Plan',pack:'Credit pack' },'o.kind');
    order = "(o.status='pending') DESC, o.created DESC,o.id";
  } else if (section === 'log') {
    from = 'audit';
    columns = 'id,admin,action,target,detail,created';
    placeholder = 'Admin, target or details';
    search(['admin','target','detail','action']);
    filter('action','All actions', Object.fromEntries(all('SELECT DISTINCT action FROM audit ORDER BY action').map(r => [r.action,r.action])), 'action');
    order = 'id DESC';
  } else throw new Error('Unknown report');

  const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
  const total = one('SELECT COUNT(*) AS n FROM ' + from + where, ...values).n;
  const pages = Math.max(1, Math.ceil(total / paging));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(text(query.p))) || 1));
  const rows = all(`SELECT ${columns} FROM ${from}${where} ORDER BY ${order} LIMIT ? OFFSET ?`, ...values, paging, (page - 1) * paging);
  return { rows, total, pages, page, filters, params, q, placeholder, path:'/admin/' + section };
}
