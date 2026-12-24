#!/usr/bin/env node
// Everything a lesson's deploy writes for itself: run this after a lesson is added or changed, and after any change to
// lab/kit. Never shipped (tools/ is export-ignore). Usage: node tools/lab-index.mjs   (from the repo root)
//
// In order, each from the script that owns it:
//   1. tools/lab-atlas.mjs   the course page's figure, from the art library (lab/kit/atlas/)
//   2. tools/lab-shell.mjs   every lesson's <head>: the kit it asks for, stamped with what the kit is now
//   3. tools/build.py --lab  the course page (/lab/) and the lab lines of sitemap.xml
// A second run changes nothing. A lesson's pictures for the course page need a browser and a served site, so they are
// taken by hand: node tools/lab-plates.mjs <base> <slug>, then this.
//
// The course page is one of the edition's pages, written by tools/build.py from the ledger (lab/syllabus.json,
// lab/apps.json, each lesson's plan.json and steps); this asks for that page and the sitemap and nothing else, so a lab
// change still touches only lab/ and the sitemap. The page keeps everything lab/kit/course.js reads: a row per lesson
// with its steps and quiz counts, a number per lesson on the body, the resume card, the mixed review and the table of
// step numbers. A shipped lesson the syllabus does not place is listed after the units, never dropped.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = name => fileURLToPath(new URL(`./${name}`, import.meta.url));
const steps = [
  [process.execPath, [here('lab-atlas.mjs')]],
  [process.execPath, [here('lab-shell.mjs')]],
  // -I: Python does not put tools/ on its import path, so nothing a pull request leaves beside the builder is run.
  ['python3', ['-I', here('build.py'), '--lab']],
];
for (const [command, args] of steps) {
  const run = spawnSync(command, args, { stdio: 'inherit' });
  if (run.error) console.error(`lab index: could not run ${command} (${run.error.message})`);
  if (run.status !== 0) process.exit(run.status ?? 1);
}
