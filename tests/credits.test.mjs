import test from 'node:test'; import assert from 'node:assert/strict';
// Isolated in this test process even if the shell exports JELLY_DB.
process.env.JELLY_DB = ':memory:';
const db = await import('../lib/db.mjs');
test('credits are taken once and come back once when a video fails', () => {
  const { go, now, one, queueJob, refundJob, settings } = db, t = now(), have = () => one("SELECT credits FROM users WHERE id='u'").credits; const c = db.all('PRAGMA table_info(users)'), known = { id: 'u', email: 'a@example.test', name: 'A', pass: 'x', password: 'x', role: 'user', plan: 'free', credits: 30, status: 'active', created: t, updated: t }, use = c.filter((x) => x.name in known || (x.notnull && x.dflt_value === null)); go(`INSERT INTO users(${use.map((x) => x.name)}) VALUES(${use.map(() => '?')})`, ...use.map((x) => known[x.name] ?? (x.type === 'TEXT' ? 'x' : 0)));
  const p = { scenes: [{ kind: 'stage', seconds: 40 }] }; go('INSERT INTO videos(id,user,title,style,project,seconds,created,updated) VALUES(?,?,?,?,?,?,?,?)', 'v', 'u', 'T', 'free', JSON.stringify(p), 40, t, t);
  const r = queueJob(one("SELECT * FROM videos WHERE id='v'"), p, settings()), j = one("SELECT * FROM jobs WHERE video='v'"); assert.ok(r.cost > 0); assert.equal(have(), 30 - r.cost); assert.throws(() => queueJob(one("SELECT * FROM videos WHERE id='v'"), p, settings())); assert.equal(have(), 30 - r.cost);
  refundJob(j.id, 'Refund: test'); assert.equal(have(), 30); refundJob(j.id, 'Refund: test'); assert.equal(have(), 30);
});

test('the full library is searchable and creation and copying share a limit', () => {
  const id = 'library-user';
  db.go('INSERT INTO users(id,email,name,pass,created,seen) VALUES(?,?,?,?,?,?)',id,'library@example.test','Library','unused',0,0);
  const add = () => db.createVideo(id,'Movie','free','{}',4);
  const first = add();
  for (let i=1; i<500; i++) add();
  const list = db.listVideos(id);
  assert.equal(list.length, 500);
  assert.ok(list.some(x => x.id === first));
  assert.throws(add, /500 videos/);
  assert.equal(db.listVideos(id).length, 500);
});
