#!/usr/bin/env node
// Node tests for lab/kit/quiz.js: what a saved answer shows when the lesson has been rewritten since. Never shipped.
//   node --test tools/lab-quiz-test.mjs
//
// The record keeps whether an answer was right, and which choice it was as an index. Rewriting a question can move its
// choices, so the index alone would mark a wrong choice red beside the word "Right." The right or wrong outranks it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chosen } from '../lab/kit/quiz.js';

test('no answer yet: nothing is chosen', () => assert.equal(chosen(undefined, undefined, 2), undefined));
test('a right answer is today\'s right choice, wherever it now stands', () => { assert.equal(chosen(true, 0, 2), 2); assert.equal(chosen(true, 2, 2), 2); assert.equal(chosen(true, undefined, 1), 1); });
test('a wrong answer keeps its choice', () => assert.equal(chosen(false, 1, 2), 1));
test('a wrong answer whose place the right one has since taken marks only the right one', () => assert.equal(chosen(false, 2, 2), -1));
test('a wrong or skipped answer with no choice on record marks only the right one', () => { assert.equal(chosen(false, undefined, 0), -1); assert.equal(chosen('skip', undefined, 0), -1); assert.equal(chosen('skip', 1, 0), -1); });
