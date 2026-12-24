#!/usr/bin/env node
// Node tests for lab/kit/progress.js: when a lesson counts as read. Never shipped (tools/ is export-ignore).
//   node --test tools/lab-progress-test.mjs
//
// A lesson opens on its first step without writing anything down, so opening one never moves the reader's place. The kit
// writes that step down when the reader turns from it. Records kept before it did (every edition up to December 2026)
// lack step 1 however often the lesson was read, so a record that has the second step is taken to have the first.
// The turning itself needs a browser: tools/lab-walk.mjs reads every lesson through with Next and looks at the course page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seenSteps, standing } from '../lab/kit/progress.js';

const upTo = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

test('a lesson read from its first step to its last is finished', () => {
  const st = standing({ seen: upTo(0, 17) }, 18, 11);
  assert.ok(st.finished && st.started); assert.equal(st.seen, 18);
});
test('a record kept before the opening step was written down is finished too', () => {
  const st = standing({ step: 17, seen: upTo(1, 17) }, 18, 11);
  assert.ok(st.finished); assert.equal(st.seen, 18);
});
test('a missing step anywhere else leaves the lesson unfinished', () => {
  assert.equal(standing({ seen: upTo(0, 16) }, 18, 11).finished, false);
  assert.equal(standing({ seen: [0, 1, 2, ...upTo(4, 17)] }, 18, 11).finished, false);
});
test('a lesson opened at a later step by a link has not been read from the start', () => {
  assert.deepEqual([...seenSteps({ seen: [4] })], [4]);
  assert.equal(standing({ seen: upTo(4, 17) }, 18, 11).seen, 14);
});
test('nothing read is nothing started, and an empty record is safe', () => {
  assert.equal(standing({}, 18, 11).started, false); assert.equal(seenSteps({}).size, 0); assert.equal(seenSteps(undefined).size, 0);
});
