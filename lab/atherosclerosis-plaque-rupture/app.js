// Lesson 47: atherosclerosis and plaque rupture. The kit (/lab/kit/kit.js) runs the page, pictures.js draws every
// picture, model.js says which plaque the reader's settings make, and the kit's clinical.js runs the Clinical values tab.
//
// Expected behaviour:
//   - Thirteen steps: two show the wall, five grow a plaque in it, one tears it, and five change it.
//   - Explore freely: the plaque's type and size, a torn cap, and one medicine. It answers with the room left for blood as
//     a share of a healthy artery's, and says it is a teaching model's number.
//   - Every reference number is read from clinical-values.json. If that file does not load, the steps and Explore still
//     work, and the Clinical values tab says what happened.
import { lesson } from '/lab/kit/kit.js';
import { clinicalTab } from '/lab/kit/clinical.js';
import { scenes as drawn, exploreOf, stateOf } from './pictures.js';
import { room } from '/lab/kit/plaque.js';
import { plaque } from './model.js';

const $ = q => document.querySelector(q);
const scenes = { artery: drawn.artery, lining: drawn.lining, ldl: drawn.ldl, immune: drawn.immune, foam: drawn.foam, core: drawn.core, cap: drawn.cap, clot: drawn.clot, stable: drawn.stable, vulnerable: drawn.vulnerable, rupture: drawn.rupture, statin: drawn.statin, antiplatelet: drawn.antiplatelet };

const SIZE = n => n < 5 ? 'none to speak of' : n < 35 ? 'small' : n < 70 ? 'medium' : 'large';
function why({ type, size, torn, drug }) {
  if (size < 0.05) return 'There is hardly a plaque here, so there is little to tear.';
  if (torn && drug === 'antiplatelet') return 'The tear is the same, but fewer platelets stick, so the clot stays smaller.';
  if (torn && drug === 'statin') return 'The statin had shrunk the core before the cap tore, so there was less for the clot to build on. It does nothing to the clot itself.';
  if (torn) return type === 'vulnerable' ? 'The tear opened a large core, and the clot fills most of what was left of the lumen.' : 'This cap seldom tears. Here it has, onto a small core, so the clot is smaller.';
  if (drug === 'statin') return 'The core is smaller and the cap thicker. The lumen is hardly wider: the gain is in strength.';
  if (drug === 'antiplatelet') return 'With no tear there is no clot, so the drug changes nothing you can see.';
  return type === 'vulnerable' ? 'A large core under a thin cap. It leaves the same room as a stable plaque of this size, and it is far easier to tear.' : 'A small core under a thick cap. It takes up room, and it holds.';
}
function explore() {
  const drug = $('#treatment').value, now = { type: $('#plaque-type').value, size: $('#size').value / 100, torn: $('#torn').checked, drug: drug === 'baseline' ? 'none' : drug };
  $('#size-out').textContent = SIZE(now.size * 100);
  $('#explore-visual').innerHTML = `<div class="lx-pic">${exploreOf(now)}</div>`;
  $('#model-results').innerHTML = `<b>Room for blood: <span data-out="room">about ${Math.round(room(plaque(now)) * 20) * 5}%</span> of a healthy artery’s.</b> ${why(now)}`;
}

let tab = null;
async function load() {
  for (const id of ['#plaque-type', '#size', '#torn', '#treatment']) $(id).addEventListener('input', explore);
  $('#reset').addEventListener('click', () => { $('#plaque-type').value = 'stable'; $('#size').value = 60; $('#torn').checked = false; $('#treatment').value = 'baseline'; explore(); });
  explore();
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    tab = clinicalTab($('#clinical-body'), await res.json(), { picture: stateOf, healthy: 'A healthy artery' });
  } catch (err) {
    $('#clinical-body').innerHTML = `<p class="load-error">The reference values did not load (${err.message}). Reload the page to try again; the lesson itself still works.</p>`;
  }
}

lesson({ scenes, before: load, onTab: { clinical: () => tab?.show(), explore } });
