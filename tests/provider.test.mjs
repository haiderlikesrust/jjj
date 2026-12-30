import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

// Never connect to a provider or the studio database in this suite.
process.env.JELLY_DB = ':memory:';
process.env.OPENROUTER_API_KEY = 'local-fixture';
process.env.OPENROUTER_URL = 'https://fixture.invalid';
const { writeScript, GUIDE, GUIDE3 } = await import('../lib/writer.mjs');
const { scriptView, approveScript } = await import('../lib/review.mjs');
const { addVoices } = await import('../lib/speech.mjs');
const { linesOf, tracksOf } = await import('../lib/voices.mjs');
const { duration } = await import('../lib/timing.mjs');
const message = obj => Response.json({ choices: [{ message: { content: JSON.stringify(obj) } }] });

for (const [styleId, guide] of [['free', GUIDE], ['3d', GUIDE3]]) {
  test('mock script provider to ' + styleId + ' project with synced camera and cast', async t => {
    const example = JSON.parse(guide.split('\n').find(line => line.startsWith('{"kind":"stage"')));
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, 'https://fixture.invalid/chat/completions');
      requests.push(JSON.parse(options.body));
      return message({ title: 'Kitchen', scenes: [example, example, example], drawings: [], moves: [] });
    });
    const opts = { idea:'In the kitchen', styleId, user:'test', seconds:9, maxSeconds:10 };
    const script = await writeScript({ ...opts, planOnly:true });
    assert.equal(requests.length,1);
    assert.equal(script.project,undefined);
    const review = scriptView(script,opts.seconds);
    review.scenes[0].says[0].text = 'Approved dialogue';
    const result = await writeScript({ ...opts, approved:approveScript(script,review) });
    assert.equal(result.project.scenes[0].says[0].text,'Approved dialogue');
    assert.equal(result.starter, false);
    assert.equal(requests.length, 1);
    assert.match(requests[0].messages[1].content, /about 9 seconds/);
    assert.equal(requests[0].response_format.type, 'json_schema');
    assert.equal(result.project.dim === '3d', styleId === '3d');
    assert.equal(duration(result.project.scenes), 9);
    assert.equal(linesOf(result.project).length, 3);
    for (const scene of result.project.scenes) {
      assert.ok(scene.shots[0].at < scene.seconds);
      assert.equal(scene.says[0].by, 1);
      assert.ok(scene.says[0].until <= scene.seconds);
    }
  });
}

test('local PCM fixture exercises recording, timeline retiming and voice reuse', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'jelly-speech-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let speech = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://fixture.invalid/chat/completions') {
      return message({ cast: [{ who: 'narrator', voice: 'Olivia', how: 'calm' }], lines: [] });
    }
    assert.equal(url, 'https://fixture.invalid/audio/speech');
    assert.equal(JSON.parse(options.body).voice, 'Olivia');
    speech++;
    // One second of deterministic test noise at 24 kHz, never played.
    const samples = Buffer.alloc(48000);
    for (let i = 0; i < 24000; i++) samples.writeInt16LE((i * 7919 % 3803) - 1901, i * 2);
    return new Response(samples);
  });
  const project = { scenes: [{ kind: 'stage', text: 'This is a test', seconds: 0.6 },
    { kind: 'stage', seconds: 1 }], layers: [{ start: 0.6, end: 1.6 }], audio: [{ at: 0.6 }] };
  const opts = { dir, user: 'test' };
  const first = await addVoices(project, opts);
  const p = first.project, boundary = p.scenes[0].seconds;
  assert.ok(boundary > 1);
  assert.equal(p.audio[0].at, boundary);
  assert.deepEqual(p.layers[0], { start: boundary, end: duration(p.scenes) });
  assert.equal(tracksOf(p).length, 1);
  const next = await addVoices(p, opts);
  assert.equal(next.recorded, 0);
  assert.equal(speech, 1);
});
