// Lesson 48: acute coronary syndromes and troponin. The kit (/lab/kit/kit.js) runs the page, pictures.js draws every
// picture, model.js says what follows from a clot hour by hour, and the kit's clinical.js runs the Clinical values tab.
//
// Expected behaviour:
//   - Thirteen steps: three grow a clot, two follow it into the muscle, three read it from outside, and five change it.
//   - Explore freely: how much of the artery the clot fills, how long ago it formed, and whether the artery is reopened.
//     It names the pattern that makes, and says what the two tests would show at that hour. A teaching model's answer.
//   - Every reference number is read from clinical-values.json. If that file does not load, the steps and Explore still
//     work, and the Clinical values tab says what happened.
import { lesson } from '/lab/kit/kit.js';
import { clinicalTab } from '/lab/kit/clinical.js';
import { scenes as drawn, exploreOf, stateOf } from './pictures.js';
import { SHOWS, eventAt, nameOf } from './model.js';

const $ = q => document.querySelector(q);
const scenes = { flow: drawn.flow, plaque: drawn.plaque, clot: drawn.clot, ischemia: drawn.ischemia, injury: drawn.injury, ecg: drawn.ecg, troponin: drawn.troponin, causes: drawn.causes, angina: drawn.angina, nstemi: drawn.nstemi, stemi: drawn.stemi, drugs: drawn.drugs, reperfusion: drawn.reperfusion };

const HOURS = [0.05, 0.5, 1, 2, 3, 6, 12, 24, 48, 72], SAID = ['a few minutes', 'half an hour', '1 hour', '2 hours', '3 hours', '6 hours', '12 hours', '1 day', '2 days', '3 days'];
const NAMES = { none: 'no syndrome', angina: 'unstable angina', nstemi: 'NSTEMI', stemi: 'STEMI' };
// before: the moment the artery was reopened, or now if it never was.
function why(ev, e, hours, before) {
  if (ev.block < 0.05) return 'There is no clot to speak of, and the muscle gets all it needs.';
  if (hours > ev.open && before.short <= SHOWS) return 'Blood is back, and resting muscle had enough all along.';
  if (hours > ev.open) return `Blood is back.${e.dead > 0.02 ? ' The muscle that was still alive is saved. What had died stays dead, and it still sends troponin into the blood.' : ' The muscle recovers, and nothing has died.'}`;
  if (e.short <= SHOWS) return 'The small arteries beyond the clot open wider and make up for it, so resting muscle gets enough.';
  if (e.rose) return e.troponin < 1 ? 'The ST segment is already raised, and troponin is still under its limit. Treatment does not wait for it.' : `The ST segment is raised and troponin is over its limit. ${e.dead > 0.86 ? 'The wall has died right through.' : 'Death is spreading from the inner layer to the outer one.'}`;
  if (e.dead > 0.02) return e.troponin < 1 ? 'Inner cells have begun to die, and troponin does not show it yet. A test now would look normal; one taken later would not.' : 'The inner layers have died, and troponin shows it. The outer ones still get enough blood, so the ST segment is not raised.';
  return 'The inner layers are short of blood, and no cell has died, so troponin stays under its limit. In a person this shortage comes in spells. The model holds the clot still.';
}
function explore() {
  const at = +$('#hours').value, hours = HOURS[at], ev = { block: $('#blockage').value / 100, open: +$('#open').value || Infinity }, e = eventAt(ev, hours);
  // The name is the one the clot earned: reopening the artery does not take it back.
  const before = hours > ev.open ? eventAt({ ...ev, open: Infinity }, ev.open) : e, name = NAMES[nameOf(before)];
  $('#blockage-out').textContent = `${$('#blockage').value}%`;
  $('#hours-out').textContent = SAID[at];
  $('#explore-visual').innerHTML = `<div class="lx-pic">${exploreOf(ev, hours)}</div>`;
  $('#model-results').innerHTML = `<b>The pattern: <span data-out="pattern">${name}</span>.</b> ${why(ev, e, hours, before)}`;
}

let tab = null;
async function load() {
  for (const id of ['#blockage', '#hours', '#open']) $(id).addEventListener('input', explore);
  $('#reset').addEventListener('click', () => { $('#blockage').value = 92; $('#hours').value = 4; $('#open').value = ''; explore(); });
  explore();
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    tab = clinicalTab($('#clinical-body'), await res.json(), { picture: stateOf, healthy: 'A healthy heart' });
  } catch (err) {
    $('#clinical-body').innerHTML = `<p class="load-error">The reference values did not load (${err.message}). Reload the page to try again; the lesson itself still works.</p>`;
  }
}

lesson({ scenes, before: load, onTab: { clinical: () => tab?.show(), explore } });
