// ADH and Water Balance: lesson 22. The kit (/lab/kit/kit.js) runs the lesson; scenes.js draws its steps,
// pictures.js holds the drawings, model.js the small loop behind Explore, and the kit's clinical.js the Clinical values tab.
//
// Expected behaviour:
//   - Sixteen steps build the loop once (sensor, hormone, channels, water, urine, brake), then break it in six ways.
//     Their order and kinds are the ones this address has always had, so a saved place still opens the right step.
//   - Every reference number is read from clinical-values.json. If that file does not load, the steps still draw, without
//     the healthy band, and the Clinical values tab says what happened.
//   - Explore freely: one slider for water and one menu for the break. It shows directions in words, never a number,
//     because the model behind it is for teaching.
import { lesson } from '/lab/kit/kit.js';
import { clinicalTab } from '/lab/kit/clinical.js';
import { scenes, setBands, loopPicture } from './scenes.js';
import { solve } from './model.js';

const $ = q => document.querySelector(q);
// What each state on the Clinical values tab is, in the model's terms.
const STATE = { '': {}, deficit: { water: -90 }, excess: { water: 100 }, avpd: { mode: 'avpd' }, avpr: { mode: 'avpr' }, siadh: { mode: 'siadh' }, pp: { water: 150 } };
const scene = { osmo: scenes.osmo, sensor: scenes.sensor, release: scenes.release, duct: scenes.duct, channels: scenes.channels, water: scenes.water, output: scenes.output, feedback: scenes.feedback, sodium: scenes.sodium, whole: scenes.whole, deficit: scenes.deficit, excess: scenes.excess, avpd: scenes.avpd, avpr: scenes.avpr, siadh: scenes.siadh, pp: scenes.pp };

const WATER = w => w <= -60 ? 'a lot lost' : w <= -15 ? 'some lost' : w < 15 ? 'a usual day' : w < 60 ? 'some extra drunk' : w <= 100 ? 'a lot drunk' : 'more than the kidneys can pass';
const WHY = {
  healthy: r => r.water < -14 ? 'The sensor finds the blood too concentrated, so ADH rises, channels go in and the kidney keeps water.' : r.water > 100 ? 'ADH is already off and the kidneys are passing all the water they can. The rest stays and dilutes the sodium.' : r.water > 14 ? 'The sensor finds the blood dilute, so ADH falls, channels come out and the extra water leaves.' : 'Some ADH, some channels: water in and water out are level.',
  avpd: r => `Little ADH is made whatever the blood asks for, so few channels go in and urine floods out. ${r.water < -14 ? 'With water lost and none drunk, nothing holds sodium down.' : 'Drinking is what keeps sodium in range.'}`,
  avpr: r => `ADH is there and docks, but the cell does not answer, so the channels stay inside. ${r.water < -14 ? 'More ADH changes nothing, and sodium climbs.' : 'Drinking is what keeps sodium in range.'}`,
  siadh: r => `ADH keeps coming although the blood is dilute, so every channel stays in the wall. ${r.water > 14 ? 'Drinking more only dilutes the sodium further.' : r.water < -14 ? 'Taking in less water lets sodium drift back up.' : 'Water that should leave is held back.'}`,
};
function explore() {
  const water = +$('#water').value, mode = $('#break').value, r = solve({ water, mode });
  $('#water-out').textContent = WATER(water);
  $('#explore-visual').innerHTML = `<div class="lx-pic">${loopPicture(r)}</div>`;
  $('#explore-result').textContent = WHY[mode](r);
}

let tab = null;
async function load() {
  for (const id of ['#water', '#break']) $(id).addEventListener('input', explore);
  $('#reset').addEventListener('click', () => { $('#water').value = 0; $('#break').value = 'healthy'; explore(); });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const cv = await res.json();
    setBands(cv);
    tab = clinicalTab($('#clinical-body'), cv, { picture: id => loopPicture(solve(STATE[id])), healthy: 'Healthy, on a usual day' });
  } catch (err) {
    $('#clinical-body').innerHTML = `<p class="load-error">The reference values did not load (${err.message}). Reload the page to try again; the lesson itself still works.</p>`;
  }
  explore();
}

lesson({ scenes: scene, before: load, onTab: { clinical: () => tab?.show(), explore } });
