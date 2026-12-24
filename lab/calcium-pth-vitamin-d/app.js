// Calcium, PTH and Vitamin D: lesson 23. The kit (/lab/kit/kit.js) runs the lesson; scenes.js draws its steps, pictures.js
// and map.js hold the drawings, model.js is the small loop behind Explore, records.js carries over answers saved by the
// older page, and the kit's clinical.js runs the Clinical values tab.
//
// Expected behaviour:
//   - Fifteen steps: ten build the system, four break one part each, and the last sets the four side by side.
//   - Every reference number is read from clinical-values.json. If that file does not load, the steps still draw, without
//     the healthy band, and the Clinical values tab says what happened.
//   - Explore freely: calcium in food, vitamin D, the glands and the kidneys. It answers in directions, never a number.
//   - The older page's #sources address opens the Clinical values tab, where the sources now are.
import { lesson } from '/lab/kit/kit.js';
import { clinicalTab } from '/lab/kit/clinical.js';
import { scenes, setBands } from './scenes.js';
import { mapOf } from './map.js';
import { solve } from './model.js';
import { carryOver } from './records.js';

const $ = q => document.querySelector(q);
if (location.hash === '#sources') history.replaceState(null, '', '#clinical');

const scene = { blood: scenes.blood, glands: scenes.glands, sense: scenes.sense, bone: scenes.bone, kidney: scenes.kidney, activate: scenes.activate, gut: scenes.gut, feedback: scenes.feedback, calcitonin: scenes.calcitonin, phosphate: scenes.phosphate, phpt: scenes.phpt, hypopara: scenes.hypopara, vitd: scenes.vitd, ckd: scenes.ckd, compare: scenes.compare };
// What each state on the Clinical values tab is, in the model's terms.
const STATE = { '': {}, phpt: { gland: 'runs' }, hypopara: { gland: 'gone' }, vitd: { vitd: 0.1 }, ckd: { kidney: 0.25 } };

const AMOUNT = n => n < 0.05 ? 'none' : n <= 0.6 ? 'little' : n < 1 ? 'a bit less' : n === 1 ? 'usual' : n < 1.5 ? 'a bit more' : 'plenty';
const PART = n => n >= 1 ? 'all of it' : n > 0.65 ? 'most of it' : n > 0.4 ? 'about half' : n > 0.25 ? 'a third or so' : 'very little';
function why(r) {
  const low = r.ca < -1 / 3, high = r.ca > 1 / 3;
  if (r.gland === 'gone') return `With no glands there is nothing to answer calcium. ${low ? 'It falls, and phosphate is kept.' : 'It holds only because so much is coming in.'}`;
  if (r.gland === 'runs') return `The gland does not listen, so PTH stays high. ${high ? 'Bone, kidney and gut push calcium above its band.' : 'Calcium would climb, but too little is coming in.'}`;
  if (r.kidney < 0.7) return `The kidneys shed less phosphate and make less calcitriol. ${low ? 'Calcium drops although PTH is high.' : 'PTH rises and, for now, holds calcium in its band.'}`;
  if (r.vitd < 0.7 || r.diet < 0.7) return low ? 'Too little calcium reaches the blood. PTH is high and drawing on bone, and it is still not enough.' : 'Less calcium comes in, so PTH rises, more is kept and bone gives some up. Calcium holds in its band.';
  if (high) return 'So much comes in that turning PTH down is not enough.';
  if (r.diet > 1.2 || r.vitd > 1.2) return 'More calcium comes in, so the glands turn PTH down and the kidneys let more go. Calcium holds in its band.';
  return 'A little PTH, a little calcitriol: what comes in and what goes out are level.';
}
function explore() {
  const diet = $('#diet').value / 100, vitd = $('#vitd').value / 100, kidney = $('#kidneys').value / 100, r = solve({ diet, vitd, kidney, gland: $('#gland').value });
  $('#diet-out').textContent = AMOUNT(diet); $('#vitd-out').textContent = AMOUNT(vitd); $('#kidney-out').textContent = PART(kidney);
  $('#explore-visual').innerHTML = `<div class="lx-pic">${mapOf(r, { key: 'explore' })}</div>`;
  $('#explore-result').textContent = why(r);
}

let tab = null;
async function load() {
  for (const id of ['#diet', '#vitd', '#gland', '#kidneys']) $(id).addEventListener('input', explore);
  $('#reset').addEventListener('click', () => { for (const id of ['#diet', '#vitd', '#kidneys']) $(id).value = 100; $('#gland').value = 'healthy'; explore(); });
  await carryOver();
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const cv = await res.json();
    setBands(cv);
    tab = clinicalTab($('#clinical-body'), cv, { picture: id => mapOf(solve(STATE[id]), { key: 'clinical' }), healthy: 'Healthy' });
  } catch (err) {
    $('#clinical-body').innerHTML = `<p class="load-error">The reference values did not load (${err.message}). Reload the page to try again; the lesson itself still works.</p>`;
  }
  explore();
}

lesson({ scenes: scene, before: load, onTab: { clinical: () => tab?.show(), explore } });
