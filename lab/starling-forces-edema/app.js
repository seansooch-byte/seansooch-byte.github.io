// Lesson 39: Starling forces and edema. The kit (/lab/kit/kit.js) runs the page; pictures.js draws every
// picture, model.js holds the teaching model, and this file wires the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - No reference number lives in this file or in pictures.js: the anchors come from clinical-values.json. If it
//     cannot load, the pictures say so instead of drawing.
//   - Clinical values and Explore freely share one setting. Picking a cited state in one shows in the other.
//   - An arrow beside a reference value appears only where the cited source states that direction; otherwise the
//     model's own direction is named as the model's.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, esc } from '/lab/kit/draw.js';
import { makeModel, NORMAL } from './model.js';
import { makeScenes } from './pictures.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const errorPic = () => svg('The picture could not be drawn, because the lesson\'s data file did not load.', text(240, 54, 'The lesson data did not load.', 'sm b') + text(240, 84, 'Reload the page to try again.', 'xs muted'), { h: 110 });
// Each is replaced by its picture from pictures.js once the data has loaded.
const scenes = {
  capillary: errorPic, wall: errorPic, hydrostatic: errorPic, plasma: errorPic, tissuepressure: errorPic, tissue: errorPic,
  balance: errorPic, along: errorPic, steady: errorPic, drainage: errorPic, edema: errorPic, pitting: errorPic,
  hydro: errorPic, oncotic: errorPic, lymph: errorPic, permeability: errorPic, interstitial: errorPic,
};
let cv = null, model = null, draw = null, now = { ...NORMAL };

/* ---------- one setting, two tabs ---------- */
const CONTROLS = {   // the slider's own number to the model's setting, and the words beside it
  rise: { of: x => +x, to: x => x, say: s => s.rise ? `${s.rise} mmHg above normal` : 'normal' },
  pull: { of: x => x / 100, to: x => x * 100, say: s => `${Math.round(s.pull * 100)}% of normal` },
  leak: { of: x => x / 100, to: x => x * 100, say: s => s.leak ? `${Math.round(s.leak * 100)}% of the widest` : 'tight' },
  lymph: { of: x => x / 100, to: x => x * 100, say: s => `${Math.round(s.lymph * 100)}% of normal` },
  protein: { of: x => x / 100, to: x => x * 100, say: s => s.protein ? `${Math.round(s.protein * 100)}% of the most` : 'normal' },
};
const same = (a, b) => Object.keys(NORMAL).every(k => Math.abs(a[k] - b[k]) < 1e-6);
const settingsOf = id => ({ ...NORMAL, ...(cv.modelBaseline.scenarios[id]?.settings || {}) });
const stateNow = () => same(now, NORMAL) ? 'normal' : cv.states.find(s => same(now, settingsOf(s.id)))?.id || 'custom';

function update() {
  if (!cv) return;
  const r = model.steady(now), id = stateNow();
  $('#preset').value = $('#clinical-state').value = id;
  for (const [k, c] of Object.entries(CONTROLS)) { $(`#${k}`).value = c.to(now[k]); $(`#${k}-out`).textContent = c.say(now); }
  for (const v of ['#explore-visual', '#clinical-visual']) $(v).innerHTML = draw(now);   // drawn twice: each picture needs its own ids
  const full = r.fluid >= model.MAXV - 0.02;
  $('#model-results').innerHTML = `<b>${r.fluid < 1.02 ? 'No swelling.' : r.fluid < model.FULL ? 'Lymph keeps up.' : 'Edema.'}</b> ` + [
    ['Fluid in the tissue', `${r.fluid.toFixed(2)} times normal${full ? ' (as much as the model draws)' : ''}`], ['Leak at first', `${r.atOnce.toFixed(2)} times normal`], ['Leak once settled', `${r.out.toFixed(2)} times normal`],
    ['Lymph drains', `${r.lymph.toFixed(2)} times normal, of ${r.room.toFixed(2)} at most`], ['Pressure in the tissue', `${r.tissue.toFixed(1).replace('-', '−')} mmHg (model)`],
  ].map(([k, x]) => `${esc(k)}: <span data-out="${esc(k)}">${esc(x)}</span>`).join(' · ') + '.';
  renderClinical(r, id);
}
function set(next) { now = { ...now, ...next }; update(); }

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall' };
const MODEL_DIR = { up: '↑ higher', down: '↓ lower', same: '↔ no change' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0).replace('-', '−').replace(/^−(0(\.0)?)$/, '$1');
const posOf = v => { const [lo, hi] = v.scale; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
const dirOf = (x, x0) => Math.abs(x - x0) < 0.05 ? 'same' : x > x0 ? 'up' : 'down';
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const options = list => '<option value="normal">Normal</option>' + list.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');
  $('#clinical-state').innerHTML = options(cv.states) + '<option value="custom">Custom settings from Explore freely</option>';
  $('#preset').innerHTML = options(cv.states) + '<option value="custom">Custom settings</option>';
  for (const sel of ['#clinical-state', '#preset']) $(sel).addEventListener('change', e => { if (e.target.value !== 'custom') now = settingsOf(e.target.value); update(); });
  for (const b of ['#clinical-reset', '#reset']) $(b).addEventListener('click', () => set(NORMAL));
  for (const [k, c] of Object.entries(CONTROLS)) $(`#${k}`).addEventListener('input', e => set({ [k]: c.of(+e.target.value) }));
  for (const v of cv.values) {
    const pos = posOf(v), row = document.createElement('div'), [lo, hi] = v.scale;
    row.className = 'value-row'; row.dataset.cv = v.id;
    row.innerHTML = `<div><h3>${esc(v.label)}</h3><div class="reading"></div><div class="status"></div><div class="direction"></div></div>
      <div><svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="${esc(v.label)}: the cited typical value as a tick, and a blue marker for the teaching model"><path class="track" d="M20 23 H380"/><path class="typical" d="M${pos(v.typical)} 8 V38"/><line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg>
      <div class="key">Cited typical value ${esc(v.display)} ${esc(v.unit)} (tick; no range given) · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model</div></div>
      <div class="citation">"${esc(v.excerpt)}" ${esc(v.where)} [${esc(v.source)}]${v.note ? ' · ' + esc(v.note) : ''}</div>`;
    $('#value-rows').append(row);
  }
  $('#sources').innerHTML = Object.entries(cv.sources).map(([id, c]) => `<li>[${esc(id)}] ${esc(c)}</li>`).join('');
}
function renderClinical(r, id) {
  const st = cv.states.find(s => s.id === id), n = model.steady(NORMAL);
  $('#state-summary').textContent = id === 'normal' ? 'Normal: the teaching model at its starting settings.' : st ? `${st.label}. ${st.summary}` : 'Custom settings from Explore freely (illustrative). No cited state matches, so no expected directions are shown.';
  $('#state-evidence').innerHTML = st ? `<p>"${esc(st.excerpt)}"</p><p><span>${esc(st.where)} [${esc(st.source)}]</span></p>` : '<p>No cited state is selected.</p>';
  for (const v of cv.values) {
    const row = $(`[data-cv="${v.id}"]`), x = r[v.modelKey], px = posOf(v)(x), mk = row.querySelector('.marker'), dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    const off = x - v.typical;
    row.querySelector('.status').textContent = `Model: ${Math.abs(off) < 0.3 ? 'close to' : off > 0 ? 'above' : 'below'} the typical value`;
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    dir.textContent = id === 'normal' ? '' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : `No direction stated by the cited sources · the model's own direction: ${MODEL_DIR[dirOf(x, n[v.modelKey])]}`;
    dir.classList.toggle('quiet', !d);
  }
}

/* ---------- the data file ---------- */
async function load() {
  const controls = $$('#clinical select, #clinical button, #explore select, #explore input, #explore button');
  controls.forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json(), anchors = {};
    for (const v of data.values) { if (typeof v.typical !== 'number' || !Array.isArray(v.scale)) throw new Error(`no value or bar scale for ${v.id}`); anchors[v.modelKey] = v.typical; }
    for (const k of ['arteriole', 'middle', 'venule', 'plasma', 'tissue']) if (typeof anchors[k] !== 'number') throw new Error(`no anchor ${k}`);
    model = makeModel(anchors);
    const pictures = makeScenes(model, { ...data, anchors });
    Object.assign(scenes, pictures.scenes); draw = pictures.summaryPicture; cv = data;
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
