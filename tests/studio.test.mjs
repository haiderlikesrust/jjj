import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanProject } from '../lib/project.mjs';
import { scaleStage } from '../lib/timing.mjs';

process.env.JELLY_DB = ':memory:';
process.env.OPENROUTER_API_KEY = '';
const { go, one, createVideo, listVideos, setPinned } = await import('../lib/db.mjs');
const { nameVersion, readVersion, restoreVersion, saveProject, listVersions } = await import('../lib/versions.mjs');
const { approveScript, keepScript, claimScript, finishReview, scriptView } = await import('../lib/review.mjs');
const { writeScript } = await import('../lib/writer.mjs');

for (const id of ['one','two']) go('INSERT INTO users(id,name,email,pass,created,seen) VALUES(?,?,?,?,?,?)',id,id,id+'@example.test','test',1,1);
const project = JSON.stringify({scenes:[{ kind:'stage', seconds:2 }]});
const make = () => createVideo('one','First','free',project,2);

test('review is owner-only, retryable on failure, and spent once on success',async () => {
  const request = { idea:'Miso waves and says "Hi". Then Miso jumps.', seconds:10, user:'one', styleId:'free' };
  const script = await writeScript({ ...request, planOnly:true });
  const { draft,review } = keepScript('one',request,script);
  assert.doesNotMatch(review.scenes[0].cast[0].actions[0], /\s[,.!?]/);
  assert.equal(one('SELECT count(*) n FROM videos').n,0);
  assert.throws(() => claimScript('two',draft,review), /expired/);
  assert.throws(() => claimScript('one',draft,{ scenes:[] }), /changed/);
  assert.throws(() => approveScript(script,{ scenes:[review.scenes[0],review.scenes[0]] }), /changed/);
  review.scenes[0].says[0] = { who:'Narrator', text:'Hello!' };
  review.scenes[0].cast[0].actions[0] = 'waves';
  review.scenes[0].image = '/uploads/other/example.webp';
  review.scenes.reverse();
  claimScript('one',draft,review);
  assert.throws(() => claimScript('one',draft,review), /already/);
  finishReview('one',draft,false);
  const { approved } = claimScript('one',draft,review);
  const result = await writeScript({ ...request, approved });
  const scene = result.project.scenes.at(-1);
  assert.equal(scene.says[0].text,'Hello!');
  assert.equal(scene.says[0].by,-1);
  assert.equal(scene.cast[0].act,'waves');
  assert.equal(scene.image,undefined);
  finishReview('one',draft,true);
  assert.throws(() => claimScript('one',draft,review), /expired/);
});

test('approval preserves timed actions, speaker edits and the approved order only',() => {
  const source = { title:'T', scenes:[{ kind:'stage', seconds:2, cast:[{who:'Miso', acts:[{do:'jumps', for:2}]}],
    says:[{who:'Miso',text:'Hi',at:1,until:1.9}] },{kind:'chat',seconds:2,lines:'me: ok'}] };
  const view = scriptView(source,10);
  view.scenes.pop();
  view.scenes[0].cast[0].actions[0] = 'waves';
  view.scenes[0].says[0].who = 'Narrator';
  const result = approveScript(source,view);
  assert.equal(result.scenes.length,1);
  assert.deepEqual(result.scenes[0].cast[0].acts,[{do:'waves',for:2}]);
  assert.equal(result.scenes[0].says[0].who,'Narrator');
  assert.equal(source.scenes[0].says[0].who,'Miso');
});

test('history keeps the old draft, detects stale saves, scopes snapshots and backs up a restore',() => {
  const id=make(), next = { title:'Second', project:JSON.stringify({scenes:[{kind:'stage', seconds:3}]}), seconds:3 };
  const current = saveProject('one',id,0,next);
  assert.equal(current.revision,1);
  assert.equal(saveProject('one',id,1,next).revision,1);
  const prior = listVersions('one',id)[0];
  assert.equal(readVersion('one',id,prior.id).project,project);
  assert.throws(() => readVersion('two',id,prior.id), /not found/);
  assert.throws(() => restoreVersion('two',id,1,prior.id), /not found/);
  assert.throws(() => saveProject('one',id,0,next), /another tab/);
  assert.throws(() => nameVersion('one',id,0,'Test'), /another tab/);
  go("UPDATE videos SET status='rendering' WHERE id=?",id);
  assert.throws(() => restoreVersion('one',id,1,prior.id), /export/);
  go("UPDATE videos SET status='ready',exports=1,exported=123 WHERE id=?",id);
  const restored = restoreVersion('one',id,1,prior.id);
  assert.equal(restored.title,'First');
  assert.equal(restored.project,project);
  assert.equal(restored.seconds,2);
  assert.equal(restored.exported,123);
  assert.equal(restored.revision,2);
  const backup = listVersions('one',id)[0];
  assert.equal(backup.label,'Before restore');
  assert.equal(readVersion('one',id,backup.id).project,next.project);
  assert.throws(() => saveProject('one',id,1,next), /another tab/);
});

test('version limits and cascade deletion are isolated to one video',() => {
  const id=make(), other=make();
  const [v] = nameVersion('one',other,0,'Keep me');
  for (let i=0;i<32;i++) nameVersion('one',id,0,'Save '+i);
  assert.equal(listVersions('one',id).length,30);
  assert.throws(() => readVersion('one',id,v.id), /not found/);
  go('DELETE FROM videos WHERE id=?',id);
  assert.equal(one('SELECT count(*) n FROM versions WHERE video=?',id).n,0);
  assert.equal(listVersions('one',other)[0].label,'Keep me');
});

test('smooth, linear and cut keys survive cleaning, scaling and deterministic seeking',() => {
  const B=globalThis.JellyBody;
  const keyed = { kind:'stage', seconds:4, cast:[{base:'cat'}], follow:0, shots:[
    {at:4,x:810,y:500,zoom:3,turn:30,tilt:12,ease:'linear'},
    {at:0,x:540,y:960,zoom:1}
  ] };
  const s = cleanProject({ scenes:[keyed] }).scenes[0];
  assert.equal(s.follow,0);
  assert.equal(B.cameraAt(s.shots,2).zoom,2);
  assert.equal(B.cameraAt(s.shots,2).turn,15);
  assert.equal(B.cameraAt(s.shots,2).tilt,6);
  assert.equal(B.cameraAt(scaleStage(s,2).shots,1).zoom,2);
  s.shots[1].ease='smooth';
  assert.ok(B.cameraAt(s.shots,1).zoom<1.5);
  s.shots[1].ease='cut';
  assert.equal(B.cameraAt(s.shots,4).zoom,3);
  assert.equal(B.cameraAt(s.shots,3.99).zoom,1);
  const bad = cleanProject({ scenes:[{ ...keyed, follow:99, shots:[{ease:'unknown', zoom:42}] }] }).scenes[0];
  assert.equal(bad.follow,undefined);
  assert.equal(bad.shots[0].ease,undefined);
  assert.equal(bad.shots[0].zoom,6);
});

test('tracking follows the actor path while leaving keyframes intact',() => {
  const B = globalThis.JellyBody, plan = B.plan('walks in and waves',4,{ home:680 });
  const keys = [{ at:0, x:540, y:960, zoom:1.6 }];
  assert.ok(B.cameraAt(keys,0,plan).x > B.cameraAt(keys,2.8,plan).x);
  const left = B.plan('walks in and waves',4,{ home:400 });
  assert.ok(B.cameraAt(keys,0,left).x < B.cameraAt(keys,2.8,left).x);
  assert.equal(B.cameraAt(keys,3.99,plan).x,680);
  assert.equal(keys[0].x,540);
  assert.equal(B.cameraAt(keys,3.99).x,540);
});

test('pins belong to the video owner and leave the edit date, revision and exports intact', () => {
  const id = make();
  const read = () => listVideos('one').find(v => v.id === id);
  const revision = () => one('SELECT revision FROM videos WHERE id=?', id).revision;
  const before = read(), original = revision();
  assert.equal(before.pinned, 0);
  assert.equal(setPinned('two', id, true), 0);
  assert.deepEqual(read(), before);
  assert.equal(setPinned('one', id, true), 1);
  assert.deepEqual({ ...read() }, { ...before, pinned: 1 });
  assert.ok(!listVideos('two').some(v => v.id === id));
  setPinned('one', id, false);
  assert.deepEqual(read(), before);
  assert.equal(revision(), original);
});
