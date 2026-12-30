import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { EXAMPLES } from '../lib/examples.mjs';
import { GUIDE, GUIDE3, toScenes, fromScenes } from '../lib/writer.mjs';
import { cleanProject } from '../lib/project.mjs';
import { linesOf, liveVoice, retime, toRecord } from '../lib/voices.mjs';
import { accentSounds, stageScenes } from '../lib/staging.mjs';
import { duration, exportCost } from '../lib/timing.mjs';
import { priceFor, DEFAULTS } from '../lib/db.mjs';
import { direct } from '../lib/director.mjs';

const B = globalThis.JellyBody;
const sample = guide => JSON.parse(guide.split('\n').find(s => s.startsWith('{"kind":"stage"')));
const scene = seconds => ({ kind: 'stage', seconds });

test('timed actions preserve secondary gestures, overlays, direction and the next cue', () => {
  const p = B.plan([['quickly slides in and waves', 1.5], ['looks down', 1], ['points left and shouts', 2]], 4.5);
  assert.deepEqual(p.beats.map(b => b.v), ['slide', 'wave', 'look', 'point', 'shout']);
  assert.equal(p.beats[2].at, 1.5);
  assert.equal(p.beats[2].to, 'down');
  assert.equal(p.beats[3].to, 'left');
  assert.equal(p.end, 4.5);
  assert.equal(B.plan([['walks while waving', 2]], 2).beats[0].top, 'wave');
  assert.equal(B.read('looks up').beats[0].to, 'up');
  assert.deepEqual(B.plan([['flibbertigibbets', 2]], 2).unknown, ['flibbertigibbets']);
});

test('every timed gesture and existing recording survives playback of all editable examples', () => {
  for (const { project, slug } of EXAMPLES) {
    for (const s of project.scenes) for (const actor of s.cast || []) if (Array.isArray(actor.act)) {
      const parsed = actor.act.flatMap(([a]) => B.read(a, project.moves).beats.map(b => b.v));
      const played = B.plan(actor.act, s.seconds, { own: project.moves });
      assert.deepEqual(played.beats.map(b => b.v), parsed, slug);
      assert.equal(played.unknown.length, 0, slug);
    }
    if (project.voices?.on) assert.equal(liveVoice(project).flat().length, project.scenes.flatMap(s => s.voice || []).length, slug);
  }
});

test('speaker aliases resolve in either dimension and unknown speakers use narration', () => {
  for (const guide of [GUIDE, GUIDE3]) {
    const input = sample(guide);
    input.says[0].who = 'Grandma';
    input.says.push({ who: 'Somebody else', text: 'Off screen', at: 0, until: 1 });
    const r = toScenes({ scenes: [input] }, { d3: guide === GUIDE3 });
    const p = cleanProject(r);
    assert.equal(r.notes.length, 1);
    assert.deepEqual(p.scenes[0].says.map(l => l.by), [1,-1]);
    assert.equal(p.scenes[0].cast[1].quiet, undefined);
    assert.equal(linesOf(p)[0].who, 'narrator');
    assert.equal(fromScenes(p)[0].says[1].who, 'narrator');
    assert.equal(p.scenes[0].things[0].goFor, 0.5);
    assert.equal(p.scenes[0].things[0].arc, 0);
  }
});

test('scene budgets scale movement, camera, dialogue and prop timings together', () => {
  const old = { ...scene(12), cast: [{ act: [['jumps', 1], ['waves', 2]] }],
    shots: [{ at: 9, zoom: 2 }], shakes: [5], says: [{ at: 3, until: 7 }], things: [{ at: 2, goAt: 4, goFor: 2 }] };
  const out = stageScenes([old,old], 12);
  assert.equal(duration(out), 12);
  assert.equal(out[0].shots[0].at, 4.5);
  assert.deepEqual(out[0].shakes, [2.5]);
  assert.deepEqual(out[0].says, [{ at: 1.5, until: 3.5 }]);
  assert.deepEqual(out[0].things, [{at: 1, goAt: 2, goFor: 1}]);
  assert.deepEqual(out[0].cast[0].act, [['jumps', 2], ['waves', 4]]);
  assert.equal(old.seconds, 12);
  assert.equal(duration(stageScenes([scene(0.3),scene(14),scene(15)], 10)), 10);
});

test('local generation uses real 3D sets, fallback camera and sparse editable sound accents', () => {
  const data = direct('Miso jumps in the kitchen. Miso jumps and waves.');
  const scenes = stageScenes(data.scenes, 15, true);
  assert.equal(scenes[0].place, 'kitchen');
  assert.equal(scenes[0].image, undefined);
  assert.ok(scenes[0].shots[0].turn);
  const p = cleanProject({ dim: '3d', scenes, audio: accentSounds({ scenes }) });
  assert.ok(p.audio.length >= 1);
  assert.equal(p.audio[0].src, '/sfx/boing.mp3');
  p.audio.forEach((a,i) => {
    assert.ok(existsSync('public' + a.src));
    if (i) assert.ok(a.at - p.audio[i-1].at >= 2.49);
  });
});

test('scene timing accounts for the duration of speech and refuses overlap', () => {
  const s = { ...scene(2), things: [{ at: 0.5, goAt: 1, goFor: 0.8 }] };
  const q = retime(s, [{ key: 't', want: 0.2, dur: 3.2 }]);
  assert.ok(q.seconds > 3.2);
  assert.equal(q.things[0].goFor, Math.round(40 * q.seconds) / 100);
  assert.throws(() => retime(s, [{ want: 0, dur: 8 }, { want: 2, dur: 8 }]), /15 seconds/);
});

test('changing a voice mutes the stale recording and marks it for regeneration', () => {
  const p = structuredClone(EXAMPLES.find(e => e.slug === 'the-last-slice').project);
  const before = liveVoice(p).flat().length;
  p.voices.cast.narrator.how += ' softly';
  assert.ok(liveVoice(p).flat().length < before);
  assert.ok(toRecord(p).some(l => l.who === 'narrator'));
});

test('preview, duration validation and the ledger agree at 45 and 90 seconds', () => {
  const t = [10.8,10.8,10.8,12.6].map(scene);
  assert.equal(duration(t), 45);
  assert.equal(exportCost(duration(t),10),10);
  assert.equal(priceFor(DEFAULTS, t.reduce((a,s) => a+s.seconds,0), 0),10);
  assert.equal(priceFor(DEFAULTS,45.01,0),11);
  assert.equal(priceFor(DEFAULTS,45,1),2);
  const long = [...Array(7).fill(10.9),13.7].map(scene);
  assert.equal(duration(cleanProject({ scenes: long }).scenes),90);
  long.at(-1).seconds += 0.01;
  assert.throws(() => cleanProject({scenes: long}), /90 seconds/);
});
