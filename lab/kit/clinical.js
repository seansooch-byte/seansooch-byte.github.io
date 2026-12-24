// The Lab kit: the Clinical values tab for a lesson whose changes are directions, not modelled numbers.
//
// Expected behaviour:
//   - Everything on the tab comes from the lesson's clinical-values.json: the values with their cited ranges, the
//     states, and an arrow for each thing a state moves. An arrow carries the sentence it rests on; a value the state
//     says nothing about shows no arrow.
//   - Picking a state redraws its picture, lists what moved ("Compared with healthy", or the state's own `against` when it
//     starts from something else, as a drug does), and puts a blue arrow on the bar
//     of each value it moves. "Healthy" clears them.
//   - A bar shows a cited range as a band, a cited threshold as a dashed line and a single cited value as a tick.
//   - If the file did not load, the tab says so and the rest of the lesson goes on.
//
// The file: { disclaimer, sources: { id: citation }, markers: { id: name }, values: [{ id, label, unit, kind: 'range' |
// 'threshold' | 'typical' | 'minimum', side, low, high, typical, display, scale: [from, to], source, where, excerpt, note }],
// states: [{ id, label, summary, against, arrows: { id: { dir: 'up' | 'down' | 'same', words, source, where, excerpt } } }] }
//
//   const tab = clinicalTab(document.querySelector('#clinical-body'), cv, { picture: id => svg('...', '...') });
//   lesson({ scenes, onTab: { clinical: tab.show } });
import { esc, f, clamp, readout } from './draw.js';

const SIGN = { up: '↑', down: '↓', same: '↔' }, WORDS = { up: 'rises', down: 'falls', same: 'stays the same' };
const quote = a => `<p>“${esc(a.excerpt)}” <span>${esc(a.where)} [${esc(a.source)}]</span></p>`;

// One value's bar, 400 x 46. dir draws the arrow, starting from the healthy edge it leaves.
export function gauge(v, dir) {
  const [lo, hi] = v.scale, X = n => 20 + clamp((n - lo) / (hi - lo), 0, 1) * 360, range = v.kind === 'range';
  const line = v.kind === 'threshold' ? (v.side === 'below' ? v.high : v.low) : v.typical;
  const mark = range ? `<rect class="band" x="${f(X(v.low))}" y="12" width="${f(X(v.high) - X(v.low))}" height="22"/><path class="limit" d="M${f(X(v.low))} 6 V40 M${f(X(v.high))} 6 V40"/>`
    : v.kind === 'threshold' ? `<path class="threshold" d="M${f(X(line))} 5 V41"/>` : `<path class="typical" d="M${f(X(line))} 8 V38"/>`;
  let arrow = '';
  if (dir === 'up' || dir === 'down') {
    const sg = dir === 'up' ? 1 : -1, from = range ? X((v.low + v.high) / 2) : X(line) - sg * (v.kind === 'threshold' ? 30 : -8), to = clamp(from + sg * (range ? Math.max(70, (X(v.high) - X(v.low)) / 2 + 40) : 70), 20, 380);
    arrow = `<path class="marker" d="M${f(from)} 23 H${f(to)} M${f(to - sg * 11)} 13 L${f(to)} 23 L${f(to - sg * 11)} 33" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const said = range ? `cited range ${v.display} ${v.unit}, shaded` : v.kind === 'threshold' ? `cited threshold, ${v.display} ${v.unit}, a dashed line` : `cited value ${v.display} ${v.unit}, a tick`;
  return `<svg class="gauge" viewBox="0 0 400 46" role="img" aria-label="${esc(v.label)}: ${esc(said)}${dir ? `, with a blue arrow: it ${WORDS[dir]}` : ''}"><path class="track" d="M20 23 H380"/>${mark}${arrow}</svg>`;
}

export function clinicalTab(host, cv, { picture, healthy = 'Healthy' }) {
  const stateOf = id => cv.states.find(s => s.id === id);
  host.innerHTML = `<p class="disclaimer">${esc(cv.disclaimer)}</p>
    <div class="cv-top">
      <div class="visual" data-cv-picture></div>
      <div class="cv-controls">
        <div><label for="clinical-state">Show a state</label>
        <select id="clinical-state"><option value="">${esc(healthy)}</option>${cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('')}</select></div>
        <div data-cv-moves aria-live="polite"></div>
        <details class="lx-fine" data-cv-why hidden><summary>What each arrow rests on</summary><div></div></details>
      </div>
    </div>
    ${cv.values.map(v => `<div class="value-row" data-cv="${esc(v.id)}"><div><h3>${esc(v.label)}</h3><div class="reading">${esc(v.display)} ${esc(v.unit)}</div><div class="direction"></div></div><div data-cv-bar></div><div class="citation">“${esc(v.excerpt)}” ${esc(v.where)} [${esc(v.source)}]${v.note ? ` · ${esc(v.note)}` : ''}</div></div>`).join('')}
    <h3>Sources</h3><ul id="sources">${Object.entries(cv.sources).map(([id, s]) => `<li>[${esc(id)}] ${esc(s)}</li>`).join('')}</ul>`;
  const $ = q => host.querySelector(q), pick = $('#clinical-state');
  function show(id = pick.value) {
    const s = stateOf(id), arrows = s?.arrows || {}, nameOf = k => cv.markers[k] || cv.values.find(v => v.id === k)?.label;
    pick.value = s ? s.id : '';
    $('[data-cv-picture]').innerHTML = `<div class="lx-pic">${picture(s ? s.id : '')}</div>`;
    $('[data-cv-moves]').innerHTML = s ? `<p class="state-summary">${esc(s.summary)}</p>${readout(Object.entries(arrows).filter(([k]) => cv.markers[k]).map(([k, a]) => [nameOf(k), a.dir, a.words || WORDS[a.dir]]), s.against || 'Compared with healthy')}` : `<p class="state-summary">${esc(cv.healthy || 'Pick a state to see what it moves.')}</p>`;
    const why = $('[data-cv-why]');
    why.hidden = !s;
    if (s) {   // arrows that rest on the same sentence share it
      const said = new Map(); for (const [k, a] of Object.entries(arrows)) { const q = quote(a); said.set(q, [...(said.get(q) || []), `${esc(nameOf(k))} ${SIGN[a.dir]}`]); }
      why.lastElementChild.innerHTML = [...said].map(([q, names]) => `<p><b>${names.join(', ')}</b></p>${q}`).join('');
    }
    for (const v of cv.values) {
      const row = $(`[data-cv="${v.id}"]`), a = arrows[v.id];
      row.querySelector('[data-cv-bar]').innerHTML = gauge(v, a?.dir);
      row.querySelector('.direction').textContent = a ? `${SIGN[a.dir]} ${a.words || WORDS[a.dir]}` : '';
    }
  }
  pick.addEventListener('change', () => show(pick.value));
  show('');
  return { show: () => show(), pick: show };
}
