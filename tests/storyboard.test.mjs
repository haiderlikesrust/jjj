import test from 'node:test';
import assert from 'node:assert/strict';
import { storyboard, subtitles, scriptText } from '../lib/storyboard.mjs';

test('subtitle export follows recorded timing through a split and a later scene', () => {
  const scene = { kind: 'stage', seconds: 1.5, text: 'Hi!',
    voice: [{ who: 'narrator', text: 'Hi!', by: -1, key: 't', at: 0.75, dur: 1.4 }] };
  const board = storyboard({ voices: { on: true }, scenes: [
    { ...scene, clip: { from: 0, of: 3 } },
    { ...scene, clip: { from: 1.5, of: 3 } },
    { kind: 'stage', seconds: 3.14, cast: [{ name: 'Miso', act: 'Then Miso jumps twice.' }],
      says: [{ text: 'Over here!', by: 0, at: 1, until: 2 }] },
  ] });
  assert.equal(board[1].lines[0].recorded, true);
  assert.equal(board[2].lines[0].recorded, false);
  assert.equal(subtitles(board), [
    '1\n00:00:00,750 --> 00:00:01,500\nHi!',
    '2\n00:00:01,500 --> 00:00:02,150\nHi!',
    '3\n00:00:04,000 --> 00:00:05,000\nOver here!',
  ].join('\n\n'));
  assert.match(scriptText(board, 'A test'), /3\.14s\nThen Miso jumps twice\.\nmiso — Over here!/);
});

test('silent action scenes have a script but do not invent subtitles', () => {
  const board = storyboard({ scenes: [{ kind: 'stage', seconds: 2, cast: [{ name: 'Sam', act: [['walks', 1], ['jumps', 1]] }] }] });
  assert.match(scriptText(board, 'Silent'), /Sam walks, jumps/);
  assert.equal(subtitles(board), '');
});

test('simultaneous dialogue uses one cue without losing either speaker', () => {
  const board = storyboard({ scenes: [
    { kind: 'stage', seconds: 2, says: [{ text: 'Yes', at: 0, until: 1 }, { text: 'No', at: 0, until: 1.5 }] },
    { kind: 'chat', seconds: 3, lines: 'me: Hi\nthem: Hey' }
  ] });
  assert.equal(board[0].lines.length, 2);
  assert.match(subtitles(board), /01,500\nYes\nNo\n\n2\n00:00:02,000 --> 00:00:03,500\nHi/);
});
