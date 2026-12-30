import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JELLY_DB = ':memory:';
const { go, createVideo } = await import('../lib/db.mjs');
const { records, trends, rangeDays } = await import('../lib/reports.mjs');
const day = 86400000, now = Date.UTC(2026, 2, 9, 12);
const customer = (id, at) => go('INSERT INTO users(id,name,email,pass,created,seen) VALUES(?,?,?,?,?,?)', id,id,id+'@example.test','-',at,at);

test('daily summaries compare equal partial UTC days and count settled orders only', () => {
  customer('a_%', now);
  customer('staff', now);
  go("UPDATE users SET role='admin' WHERE id='staff'");
  customer('earlier', now-7*day);
  customer('later', now-7*day+1);
  for (const [id,status,amount] of [['whop:demo','paid',39],['local','pending',19],['cancel','refunded',19]]) {
    go("INSERT INTO orders(id,user,kind,item,amount,credits,status,created,decided) VALUES(?,?,?,?,?,?,?,?,?)",id,'a_%','plan','creator',amount,100,status,now,now);
  }
  const video = createVideo('a_%','Demo','facts','{}',3);
  for (const status of ['done','failed','cancelled']) {
    go('INSERT INTO jobs(id,video,user,project,status,created,finished) VALUES(?,?,?,?,?,?,?)',status,video,'a_%','{}',status,now-day,now);
  }
  const result = trends('7', now);
  assert.equal(result.data.length, 7);
  assert.equal(result.data[6].day, now - day/2);
  assert.equal(result.prior.signups, 1);
  assert.deepEqual(result.current,{ signups:1, exports:1, failed:1, revenue:39, payments:1, ai:0 });
  assert.equal(rangeDays(365),14);
});

test('filters match literal wildcards and restrict results to the requested source and status', () => {
  assert.equal(records('users',{ q:'_%' }).total,1);
  assert.equal(records('users',{ role:'admin' }).total,1);
  assert.equal(records('orders',{ source:'manual', status:'paid' }).total,0);
  assert.equal(records('orders',{ source:'whop' }).rows[0].amount,39);
  assert.equal(records('videos',{ status:'failed', q:'demo' }).total,1);
  assert.equal(records('orders').rows[0].status,'pending');
});

test('page bounds and sort options are safe with invalid URL parameters', () => {
  for (let i = 0; i < 31; i++) customer('other'+i, now);
  const page = records('users',{ q:'other', p:'300', sort:'invalid' });
  assert.equal(page.page,2);
  assert.equal(page.rows.length,1);
  assert.deepEqual(page.params,{ q:'other' });
  assert.equal(records('users',{ sort:'paid' }).rows[0].paid,39);
});
