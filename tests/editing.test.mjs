import test from 'node:test';
import assert from 'node:assert/strict';
import { begins, sceneAt, follow, duplicateScene, pasteAt, fitZoom } from '../lib/editing.mjs';
import { cleanProject } from '../lib/project.mjs';

const scenes = [1.15, 1.1, 3].map(seconds => ({ kind: 'hook', seconds }));
const project = {
  scenes,
  layers: [
    { id: 'global', type: 'text', text: 'Title', start: 0, end: 5.25 },
    { id: 'local', type: 'text', text: 'Second', start: 1.15, end: 2.25, hidden: true }
  ],
  audio: [{ id:'sound', at:1.3 }, { id:'next', at:2.25 }]
};

test('scrubbing changes scene on the exact frame of a cut', () => {
  const starts = begins(scenes);
  assert.deepEqual(starts, [0, 1.15, 2.25]);
  assert.deepEqual([0, 1.14, 1.15, 2.25, 5.25].map(t => sceneAt(starts,t)), [0,0,1,2,2]);
});

test('duplicate copies only local overlays and effects, leaving the source unchanged', () => {
  let id = 0;
  const copy = duplicateScene(project, 1, () => 'copy' + ++id);
  assert.equal(copy.layers[0].end, 6.35);
  assert.equal(copy.layers.length, 3);
  assert.deepEqual(copy.layers[2], { ...project.layers[1], id:'copy1', start:2.25, end:3.35 });
  assert.deepEqual(copy.audio, [{ id:'sound', at:1.3 }, { id:'next', at:3.35 }, { id:'copy2', at:2.4 }]);
  assert.notEqual(copy.scenes[1],copy.scenes[2]);
  assert.equal(project.layers[0].end, 5.25);
});

test('duplicate a single scene without overlapping two full-length captions', () => {
  const copy = duplicateScene({ scenes:scenes.slice(0,1), layers:[{ start:0, end:1.15 }], audio:[] },0,()=>'new');
  assert.deepEqual(copy.layers.map(l => [l.start,l.end]), [[0,1.15],[1.15,2.3]]);
  assert.throws(() => duplicateScene({ ...project, audio:Array(40).fill(project.audio[0]) },1,()=>'new'), /40 sounds/);
});

test('removing a scene keeps global content and moves later sounds to the cut', () => {
  const cut = follow(project, [scenes[0],scenes[2]], (i,o) => i === 1 ? null : { i:i > 1 ? i-1 : i, o });
  assert.deepEqual(cut.layers, [{ ...project.layers[0], end:4.15 }]);
  assert.deepEqual(cut.audio, [{ id:'next', at:1.15 }]);
});

test('paste respects the minimum layer length and fit includes the end of a long video', () => {
  assert.deepEqual(pasteAt({ start:1,end:2 },5.25,5.25), { start:5.05,end:5.25 });
  assert.ok(fitZoom(390,90)*90 <= 280);
});

test('only explicit boolean visibility changes survive saving a project', () => {
  const layers = cleanProject({ ...project, audio:[], layers:[{ ...project.layers[0], hidden:'true' },project.layers[1]] }).layers;
  assert.equal(layers[0].hidden,undefined);
  assert.equal(layers[1].hidden,true);
});
