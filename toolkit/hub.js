// The wall: one patient, every score. Served at /toolkit/hub.js.
import { setRow, sayGiven, mountFind, say } from './range.js?v=01ae847882';
import { evaluateAll } from './engine.js?v=a62f35cba2';
import { scores, strip } from './scores.js?v=52d92f99a8';
import { answers, mountPatient } from './patient.js?v=a20f339191';

const $ = s => document.querySelector(s);
const rows = [...$('#wall').children].map(li => li.firstElementChild);
const lead = $('#lead'), first = lead.innerHTML;
const link = s => `<a href="/calculators/#${s.id}">${say(s.name)}</a>`;
let timer;

/** What the wall shows, in one sentence: what is settled, and what one more answer would settle. */
function sayWall(results) {
  const closed = results.filter(r => r.closed).length;
  const moved = results.filter((r, i) => !r.closed && r.totals.length < full[i]).length;
  if (!closed && !moved) return first;
  const clash = scores.filter((s, i) => results[i].given?.clash).map(s => `${link(s)}: ${sayGiven(s, results[scores.indexOf(s)])} `.replace(': Strip', ': strip')).join('');
  if (closed === scores.length) return `${clash}All ${closed} closed.`;
  const near = scores.filter((s, i) => results[i].open.length === 1);
  const shown = near.slice(0, 5).map(link), more = near.length - shown.length;
  return `${clash}${closed} closed, ${moved} narrowed. ${near.length ? `One answer away: ${shown.join(', ')}${more ? ` and ${more} more` : ''}.` : 'Open any score to answer the rest.'}`;
}
const full = evaluateAll(scores).map(r => r.totals.length);

mountPatient($('#strip'), strip, values => {
  const results = evaluateAll(scores, values, answers.all());
  rows.forEach((row, i) => setRow(row, scores[i], results[i]));
  clearTimeout(timer);                                                      // the sentence waits for a pause in the typing
  timer = setTimeout(() => { const next = sayWall(results); if (lead.innerHTML !== next) lead.innerHTML = next; }, 350);
});
mountFind($('#find'), () => fetch('/toolkit/search.json').then(r => r.json()));
