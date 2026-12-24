// Lesson 46: coronary flow and oxygen demand. The kit (/lab/kit/kit.js) runs the page; pictures.js draws every
// picture, model.js holds the teaching model, and this file wires the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - No reference number lives in this file or in pictures.js: the cited values come from clinical-values.json. If it
//     cannot load, the pictures say so instead of drawing.
//   - Clinical values and Explore freely share one setting. Picking a cited state in one shows in the other.
//   - A drug starts from the narrowed artery with effort; a fast heart and thin blood start from it at rest.
//   - An arrow beside a reference value appears only where the cited source states that direction.
//   - A rate during effort is never called a resting rate: the row takes the name its state calls for (labels, during), and
//     the band beside it is named as the resting range, for comparison.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, esc } from '/lab/kit/draw.js';
import { makeModel } from './model.js';
import { makeScenes } from './pictures.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const errorPic = () => svg('The picture could not be drawn, because the lesson\'s data file did not load.', text(240, 54, 'The lesson data did not load.', 'sm b') + text(240, 84, 'Reload the page to try again.', 'xs muted'), { h: 110 });
// Each is replaced by its picture from pictures.js once the data has loaded.
const scenes = {
  supply: errorPic, cycle: errorPic, wall: errorPic, compression: errorPic, diastole: errorPic, trace: errorPic,
  delivery: errorPic, demand: errorPic, rate: errorPic, tension: errorPic, strength: errorPic, balance: errorPic,
  nitrates: errorPic, beta: errorPic, dhp: errorPic, nondhp: errorPic, fast: errorPic, oxygen: errorPic,
};
let cv = null, model = null, draw = null, NORMAL = null, now = null;

/* ---------- one setting, two tabs ---------- */
const pct = k => ({ of: x => x / 100, to: x => x * 100, say: s => Math.abs(s[k] - 1) < 0.005 ? 'normal' : `${Math.round(s[k] * 100)}% of normal` });
const CONTROLS = {   // the slider's own number to the model's setting, and the words beside it
  rate: { of: x => x, to: x => x, say: s => `${Math.round(s.rate)} beats a minute` },
  fill: pct('fill'), grip: pct('grip'), load: pct('load'),
  narrow: { of: x => x / 100, to: x => x * 100, say: s => s.narrow ? `${Math.round(s.narrow * 100)}% of its width${s.widen ? ', eased by the drug' : ''}` : 'none' },
  oxygen: pct('oxygen'),
};
const same = (a, b) => Object.keys(NORMAL).every(k => Math.abs(a[k] - b[k]) < 1e-6);
const settingsOf = id => { const s = cv.modelBaseline.scenarios[id]; return s ? { ...(s.from ? settingsOf(s.from) : NORMAL), ...s.settings } : { ...NORMAL }; };
const stateNow = () => same(now, NORMAL) ? 'normal' : cv.states.find(s => same(now, settingsOf(s.id)))?.id || 'custom';

function update() {
  if (!cv) return;
  const r = model.beat(now), id = stateNow();
  $('#preset').value = $('#clinical-state').value = id;
  for (const [k, c] of Object.entries(CONTROLS)) { $(`#${k}`).value = c.to(now[k]); $(`#${k}-out`).textContent = c.say(now); }
  for (const v of ['#explore-visual', '#clinical-visual']) $(v).innerHTML = draw(now);   // drawn twice: each picture needs its own ids
  $('#model-results').innerHTML = `<b>${r.short > 0.02 ? 'The muscle runs short of oxygen.' : r.reach < r.need * 1.25 ? 'Enough, with little to spare.' : 'Enough oxygen.'}</b> ` + [
    ['Oxygen needed', `${r.need.toFixed(2)} times rest`], ['Most that can be delivered', `${r.reach.toFixed(2)} times rest`],
    ['Relaxed part of each beat', `${Math.round(r.dia * 1000)} ms of ${Math.round(r.T * 1000)}`], ['In diastole', `${Math.round(r.diaPerMin)} seconds of each minute`],
  ].map(([k, x]) => `${esc(k)}: <span data-out="${esc(k)}">${esc(x)}</span>`).join(' · ') + '.';
  renderClinical(r, id);
}
function set(next) { now = { ...now, ...next }; update(); }

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall' };
const posOf = v => { const [lo, hi] = v.scale; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
const readingOf = (v, r) => v.modelKey === 'rate' ? r.beats : v.modelKey === 'most' ? r.most : null;   // null: the model holds this one still
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const options = '<option value="normal">Normal, at rest</option>' + cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');
  $('#clinical-state').innerHTML = options + '<option value="custom">Custom settings from Explore freely</option>';
  $('#preset').innerHTML = options + '<option value="custom">Custom settings</option>';
  for (const sel of ['#clinical-state', '#preset']) $(sel).addEventListener('change', e => { if (e.target.value !== 'custom') now = settingsOf(e.target.value); update(); });
  for (const b of ['#clinical-reset', '#reset']) $(b).addEventListener('click', () => set(NORMAL));
  for (const [k, c] of Object.entries(CONTROLS)) $(`#${k}`).addEventListener('input', e => set({ [k]: c.of(+e.target.value) }));
  for (const v of cv.values) {
    const pos = posOf(v), row = document.createElement('div'), [lo, hi] = v.scale, ranged = typeof v.low === 'number', held = !v.modelKey;
    const mark = ranged ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 8 V38 M${pos(v.high)} 8 V38"/>` : `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
    row.className = 'value-row'; row.dataset.cv = v.id;
    row.innerHTML = `<div><h3>${esc(v.label)}</h3><div class="reading"></div><div class="status"></div><div class="direction"></div></div>
      <div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="${esc(v.label)}: cited ${esc(v.display)} ${esc(v.unit)}${held ? '' : ', with a blue marker for the teaching model'}"><path class="track" d="M20 23 H380"/>${mark}${held ? '' : '<line class="marker" x1="20" x2="20" y1="4" y2="42"/>'}</svg>
      <div class="key">Cited${v.bandName ? ` ${esc(v.bandName)}` : ''}: ${esc(v.display)} ${esc(v.unit)} (${ranged ? 'band' : 'tick'}) · bar runs ${lo} to ${hi}${held ? '' : ' · blue line: model'}</div></div>
      <div class="citation">"${esc(v.excerpt)}" ${esc(v.where)} [${esc(v.source)}]${v.note ? ' · ' + esc(v.note) : ''}</div>`;
    $('#value-rows').append(row);
  }
  $('#sources').innerHTML = Object.entries(cv.sources).map(([id, c]) => `<li>[${esc(id)}] ${esc(c)}</li>`).join('');
}
function renderClinical(r, id) {
  const st = cv.states.find(s => s.id === id);
  $('#state-summary').textContent = id === 'normal' ? 'Normal, at rest: the teaching model at its starting settings.' : st ? `${st.label}. ${st.summary}` : 'Custom settings from Explore freely (illustrative). No cited state matches, so no expected directions are shown.';
  $('#state-evidence').innerHTML = st ? [st, ...(st.also || [])].map(e => `<p>"${esc(e.excerpt)}" <span>${esc(e.where)} [${esc(e.source)}]</span></p>`).join('') : '<p>No cited state is selected.</p>';
  for (const v of cv.values) {
    const row = $(`[data-cv="${v.id}"]`), x = readingOf(v, r), dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = id === 'normal' ? '' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : 'No direction stated by the cited sources';
    dir.classList.toggle('quiet', !d);
    const other = v.labels?.[id === 'custom' ? 'custom' : st?.during];   // this reading is not at rest, or need not be
    row.querySelector('h3').textContent = other || v.label;
    if (x === null) { row.querySelector('.reading').textContent = `${v.display} ${v.unit}`; row.querySelector('.status').textContent = 'Cited value; the model holds it steady'; continue; }
    const px = posOf(v)(x), mk = row.querySelector('.marker'), dp = v.decimals ?? 0;
    row.querySelector('.reading').textContent = `${x.toFixed(dp)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${x < v.low ? 'below' : x > v.high ? 'above' : 'within'} the cited ${v.bandName || 'range'}${other ? ', shown for comparison' : ''}`;
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
  }
}

/* ---------- the data file ---------- */
async function load() {
  const controls = $$('#clinical select, #clinical button, #explore select, #explore input, #explore button');
  controls.forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json(), value = id => data.values.find(v => v.id === id);
    for (const v of data.values) if (!Array.isArray(v.scale) || (typeof v.typical !== 'number' && typeof v.low !== 'number')) throw new Error(`no value or bar scale for ${v.id}`);
    const reserve = value('reserve');
    model = makeModel({ ...data.modelBaseline.beat, reserve: (reserve.low + reserve.high) / 2 });
    cv = data; NORMAL = model.fillIn({}); now = { ...NORMAL };
    const pictures = makeScenes(model, { settingsOf, most: model.reach({}), extraction: value('extraction').typical / 100 });
    Object.assign(scenes, pictures.scenes); draw = pictures.summaryPicture;
    buildClinical();
    controls.forEach(el => { el.disabled = false; });
    update();
  } catch (err) {
    cv = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the pictures and Explore freely need its values.`;
  }
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
