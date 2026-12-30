// One SQLite file holds everything. Used by the website, the render worker and the scripts.
import { DatabaseSync } from 'node:sqlite'; import { mkdirSync } from 'node:fs'; import path from 'node:path'; import { randomUUID } from 'node:crypto';
import { exportCost } from './timing.mjs';
// Resolve the writable database at runtime. It is never a Next.js build asset.
const file = process.env.JELLY_DB || 'data/jelly.db';
const g = globalThis;
function open() {
  mkdirSync(path.dirname(file), { recursive: true }); const d = new DatabaseSync(file);
  d.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE COLLATE NOCASE NOT NULL,name TEXT NOT NULL,pass TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user',plan TEXT NOT NULL DEFAULT 'free',credits INTEGER NOT NULL DEFAULT 0 CHECK(credits>=0),status TEXT NOT NULL DEFAULT 'active',note TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL,seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS characters(id TEXT PRIMARY KEY,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,name TEXT NOT NULL,base TEXT,hue INTEGER NOT NULL DEFAULT 0,src TEXT,about TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS videos(id TEXT PRIMARY KEY,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,title TEXT NOT NULL,style TEXT NOT NULL,project TEXT NOT NULL,seconds REAL NOT NULL,status TEXT NOT NULL DEFAULT 'draft',exports INTEGER NOT NULL DEFAULT 0,exported INTEGER,created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,video TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,user TEXT NOT NULL,project TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'queued',progress INTEGER NOT NULL DEFAULT 0,credits INTEGER NOT NULL DEFAULT 0,refunded INTEGER NOT NULL DEFAULT 0,tries INTEGER NOT NULL DEFAULT 0,error TEXT,took REAL,priority INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL,started INTEGER,finished INTEGER,beat INTEGER);
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,delta INTEGER NOT NULL,reason TEXT NOT NULL,ref TEXT,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,kind TEXT NOT NULL,item TEXT NOT NULL,amount REAL NOT NULL,credits INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending',created INTEGER NOT NULL,decided INTEGER);
CREATE TABLE IF NOT EXISTS whop_checkouts(
  ref TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  variant TEXT NOT NULL, checkout TEXT UNIQUE, url TEXT, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS whop_checkout_user ON whop_checkouts(user,created);
CREATE TABLE IF NOT EXISTS whop_memberships(
  id TEXT PRIMARY KEY, ref TEXT NOT NULL REFERENCES whop_checkouts(ref) ON DELETE CASCADE,
  status TEXT NOT NULL, canceling INTEGER NOT NULL, period_start INTEGER NOT NULL,
  period_end INTEGER NOT NULL, updated INTEGER NOT NULL, checked INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS whop_member_ref ON whop_memberships(ref);
CREATE TABLE IF NOT EXISTS whop_payments(
  id TEXT PRIMARY KEY, membership TEXT NOT NULL REFERENCES whop_memberships(id) ON DELETE CASCADE,
  paid INTEGER NOT NULL, updated INTEGER NOT NULL, reversed INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS whop_member_payments ON whop_payments(membership,paid);
CREATE TABLE IF NOT EXISTS whop_pack_payments(
  id TEXT PRIMARY KEY, ref TEXT NOT NULL REFERENCES whop_checkouts(ref) ON DELETE CASCADE,
  paid INTEGER NOT NULL, updated INTEGER NOT NULL, reversed INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS whop_pack_ref ON whop_pack_payments(ref);
CREATE TABLE IF NOT EXISTS whop_access(user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ai_calls(id INTEGER PRIMARY KEY,user TEXT,model TEXT NOT NULL,input INTEGER NOT NULL,output INTEGER NOT NULL,cost REAL NOT NULL,ok INTEGER NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS support_tickets(
  id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL, updated INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0, channel TEXT UNIQUE, cursor TEXT, retry INTEGER NOT NULL DEFAULT 0,
  issue TEXT, lease INTEGER NOT NULL DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS support_one_open ON support_tickets(user) WHERE status='open';
CREATE INDEX IF NOT EXISTS support_recent ON support_tickets(user,updated);
CREATE INDEX IF NOT EXISTS support_due ON support_tickets(status,retry);
CREATE TABLE IF NOT EXISTS support_notes(
  id INTEGER PRIMARY KEY, ticket TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  admin TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, request TEXT UNIQUE);
CREATE INDEX IF NOT EXISTS support_notes_thread ON support_notes(ticket,id);
CREATE TABLE IF NOT EXISTS support_messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT, ticket TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL,
  request TEXT UNIQUE, discord TEXT UNIQUE);
CREATE INDEX IF NOT EXISTS support_thread ON support_messages(ticket,id);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,admin TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL DEFAULT '',detail TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tries(key TEXT NOT NULL,at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS scripts(id TEXT PRIMARY KEY,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,request TEXT NOT NULL,script TEXT NOT NULL,created INTEGER NOT NULL,claimed INTEGER);
CREATE INDEX IF NOT EXISTS scripts_user ON scripts(user,created);
CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY AUTOINCREMENT,video TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,title TEXT NOT NULL,project BLOB NOT NULL,seconds REAL NOT NULL,label TEXT NOT NULL,created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS versions_video ON versions(video,id);
CREATE INDEX IF NOT EXISTS j_video ON jobs(video,created); CREATE INDEX IF NOT EXISTS v_user ON videos(user,updated); CREATE INDEX IF NOT EXISTS j_status ON jobs(status,priority,created); CREATE INDEX IF NOT EXISTS l_user ON ledger(user,created); CREATE INDEX IF NOT EXISTS t_key ON tries(key,at);`);
  for (const [t, c] of [['support_tickets','relay INTEGER NOT NULL DEFAULT 0'], ['support_tickets', "category TEXT NOT NULL DEFAULT 'General'"], ['support_tickets','assigned TEXT'], ['support_tickets','priority INTEGER NOT NULL DEFAULT 0'], ['videos', 'revision INTEGER NOT NULL DEFAULT 0'], ['videos', 'pinned INTEGER NOT NULL DEFAULT 0'], ['users', "prefs TEXT NOT NULL DEFAULT '{}'"], ['sessions', "agent TEXT NOT NULL DEFAULT ''"], ['sessions', 'created INTEGER NOT NULL DEFAULT 0'], ['characters', 'poses TEXT'], ['characters', 'moves TEXT'], ['characters', 'drawing TEXT'], ['characters', 'rig TEXT'], ['characters', 'spec TEXT'], ['characters', 'original TEXT'], ['characters', 'before TEXT'], ['characters', 'ready INTEGER NOT NULL DEFAULT 1']]) if (!d.prepare(`SELECT 1 FROM pragma_table_info('${t}') WHERE name=?`).get(c.split(' ')[0])) d.exec(`ALTER TABLE ${t} ADD COLUMN ${c}`);
  return d;
}
// Raise this number whenever open() changes the tables, so a running dev server picks it up.
const VERSION = 14, cache = (g.__jellyq ||= new Map());
export const db = () => { if (g.__jellyv !== VERSION) { g.__jellydb = open(); cache.clear(); g.__jellyv = VERSION; } return g.__jellydb; };
const q = (sql) => { db(); let s = cache.get(sql); if (!s) cache.set(sql, (s = db().prepare(sql))); return s; };
const plain = (r) => (r ? { ...r } : undefined);
export const all = (sql, ...a) => q(sql).all(...a).map(plain);
export const one = (sql, ...a) => plain(q(sql).get(...a));
export const go = (sql, ...a) => q(sql).run(...a).changes;
export const now = () => Date.now();
export const newId = () => randomUUID().replace(/-/g, '').slice(0, 20);
export function tx(fn) { const d = db(); d.exec('BEGIN IMMEDIATE'); try { const r = fn(); d.exec('COMMIT'); return r; } catch (e) { d.exec('ROLLBACK'); throw e; } }

export const DEFAULTS = {
  signups: true, making: true, maintenance: '', announcement: '', signupCredits: 10, creditsPer45: 10, reExport: 2, maxSeconds: 90, maxQueued: 3, scriptsFree: 5, scriptsPaid: 40,
  watermark: 'made with jellycut', renderCost: 0.06, paymentsNote: 'Card payments are not connected yet. Send a request and we will switch your plan on by hand.',
  writer: 'anthropic/claude-opus-5.6', spicyWriter: 'x-ai/grok-4.7', artist: 'anthropic/claude-sonnet-5.6', changesFree: 10, changesPaid: 100, voicesFree: 10, voicesPaid: 100, spicy: true, styles: {}, characterMaker: true, characterCredits: 3, moveCredits: 2,
  plans: [
    { id: 'free', name: 'Free', price: 0, credits: 0, characters: 1, watermark: true, priority: 0, perks: ['One free video to start', 'Every style', 'Small watermark'] },
    { id: 'starter', name: 'Starter', price: 19, credits: 90, characters: 3, watermark: false, priority: 1, perks: ['No watermark', 'Every style'] },
    { id: 'creator', name: 'Creator', price: 39, credits: 200, characters: 15, watermark: false, spicy: true, priority: 2, perks: ['No watermark', 'Spicy scripts (18+)', 'Faster queue'] },
    { id: 'pro', name: 'Pro', price: 89, credits: 500, characters: 50, watermark: false, spicy: true, priority: 3, perks: ['No watermark', 'Spicy scripts (18+)', 'Front of the queue'] }],
  packs: [{ id: 'pack100', name: '100 credits', price: 22, credits: 100 }]
};
export function settings() { const s = structuredClone(DEFAULTS); for (const r of all('SELECT key,value FROM settings')) if (r.key in s) s[r.key] = JSON.parse(r.value); return s; }
export function setSetting(key, value) { if (!(key in DEFAULTS)) throw new Error('Unknown setting'); go('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, JSON.stringify(value)); }
export const planOf = (s, id) => s.plans.find((p) => p.id === id) || s.plans[0];

// Recheck inside the write transaction in case another creation finished during generation.
export function checkCapacity(user) {
  if (one('SELECT count(*) n FROM videos WHERE user=?', user).n >= 500) throw new Error('You have 500 videos. Delete a few first.');
}
export function createVideo(user, title, style, project, seconds) {
  return tx(() => {
    checkCapacity(user);
    const id = newId(), t = now();
    go('INSERT INTO videos(id,user,title,style,project,seconds,created,updated) VALUES(?,?,?,?,?,?,?,?)', id, user, title, style, project, seconds, t, t);
    return id;
  });
}
// Library organisation is independent of editor revisions and export freshness.
export const setPinned = (user, id, pinned) => go('UPDATE videos SET pinned=? WHERE id=? AND user=?', pinned ? 1 : 0, id, user);
export const listVideos = user => all(`SELECT v.id,v.pinned,v.title,v.style,v.seconds,v.status,v.exports,v.exported,v.created,v.updated,
  (SELECT progress FROM jobs j WHERE j.video=v.id ORDER BY j.created DESC LIMIT 1) progress
  FROM videos v WHERE v.user=? ORDER BY v.updated DESC`, user);

/* Credits: the balance and its history always change together. */
export function moveCredits(user, delta, reason, ref = null) {
  if (!Number.isInteger(delta) || !delta) return;
  if (!go('UPDATE users SET credits=credits+? WHERE id=? AND credits+?>=0', delta, user, delta)) throw new Error('Not enough credits');
  go('INSERT INTO ledger(user,delta,reason,ref,created) VALUES(?,?,?,?,?)', user, delta, reason, ref, now());
}
export const priceFor = (s, seconds, exportsSoFar) => (exportsSoFar > 0 ? s.reExport : exportCost(seconds, s.creditsPer45));
export function refundJob(id, reason) { return tx(() => { const j = one('SELECT * FROM jobs WHERE id=?', id); if (!j || j.refunded || !j.credits) return false; go('UPDATE jobs SET refunded=1 WHERE id=?', id); moveCredits(j.user, j.credits, reason, id); return true; }); }
export function queueJob(video, project, s) {
  return tx(() => {
    const u = one('SELECT * FROM users WHERE id=?', video.user), busy = one("SELECT COUNT(*) n FROM jobs WHERE user=? AND status IN('queued','rendering')", u.id).n;
    if (u.status !== 'active') throw new Error('This account is paused'); if (one("SELECT 1 x FROM jobs WHERE video=? AND status IN('queued','rendering')", video.id)) throw new Error('This video is already being made');
    if (busy >= s.maxQueued) throw new Error(`You can have ${s.maxQueued} videos in the queue at once`);
    const cost = u.role === 'admin' ? 0 : priceFor(s, video.seconds, video.exports), id = newId(); if (cost) moveCredits(u.id, -cost, 'Video made', id);
    go('INSERT INTO jobs(id,video,user,project,credits,priority,created) VALUES(?,?,?,?,?,?,?)', id, video.id, u.id, JSON.stringify(project), cost, u.role === 'admin' ? 9 : planOf(s, u.plan).priority, now());
    go("UPDATE videos SET status='queued',updated=? WHERE id=?", now(), video.id); return { id, cost };
  });
}
export const audit = (admin, action, target = '', detail = '') => go('INSERT INTO audit(admin,action,target,detail,created) VALUES(?,?,?,?,?)', admin, action, String(target), String(detail), now());
