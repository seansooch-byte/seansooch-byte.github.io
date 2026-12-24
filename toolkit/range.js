// Hospital and Field Toolkit, Edition 3 "Closing Range": the parts every page shares. Served at /toolkit/range.js.
// The source is src/shell/range.js: edit there and run src/shell/build.py. Written up in src/SHELL.md.
//
// It takes the shapes of src/DATA.md as they are: a score from scores.json, and r, what evaluate() returned for it.
// Functions ending in HTML return a string and touch no page, so a builder can call them in Node.
// The ones starting with mount or set work on a live page. No medicine is decided here: no threshold, no point, no verdict.

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Visible text: escaped, with subscript figures set as real subscripts, because neither face has the small glyphs. */
export const say = s => esc(s).replace(/[\u2080-\u2089]/g, c => `<sub>${c.charCodeAt(0) - 0x2080}</sub>`);
export const num = v => String(v).replace('-', '\u2212');                 // a true minus sign
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const leftText = n => (n > 0 ? `${plural(n, 'question')} open` : 'Every question answered');
const span2 = b => (b.from === b.to ? num(b.from) : `${num(b.from)} to ${num(b.to)}`);
/** A name without its own range: "Low (0 to 3)" becomes "Low" where the range is already printed beside it. */
export const short = s => String(s).replace(/ \([^()]*\d[^()]*\)$/, '');
/** A diagnosis or a cause as the last part of an address: #chest-pain/pulmonary-embolism, #metabolic-na/low/siadh. */
export const slug = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** A heading inside a sentence: "GI Bleeding" becomes "GI bleeding". */
export const soft = s => s.split(' ').map(w => (/^[A-Z]{2,}$/.test(w) ? w : w.toLowerCase())).join(' ');

const stepOf = s => s.scale.step || 1;
const cellsOf = s => Math.round((s.scale.max - s.scale.min) / stepOf(s)) + 1;
const tierAt = (s, v) => (s.bands.find(b => v <= b.to) || s.bands[s.bands.length - 1]).tier;
/** A score nobody has touched. For a first paint without the engine; the engine's own answer replaces it. */
export const untouched = s => ({ closed: false, range: [s.scale.min, s.scale.max], value: null, verdict: null, open: s.questions.map(q => q.id), answered: 0, total: s.questions.length });

const MAX_CELLS = 26;
/** Where a cell's left edge falls, 0 to 1. One possible total owns one cell. On a long scale whose last band would take more than
 *  55% of the bar (PSI ends at 405, Caprini at 42) that band is held to half and drawn with a break, so the lower bands can be read. */
export function place(score) {
  const n = cellsOf(score), k = Math.round((score.bands[score.bands.length - 1].from - score.scale.min) / stepOf(score));
  const broken = n > MAX_CELLS && (n - k) / n > 0.55;
  return { n, broken, at: i => (!broken ? i / n : i <= k ? i / k / 2 : 0.5 + (i - k) / (n - k) / 2) };
}
/** The range as fractions of the bar. A closed bar is one cell wide. */
export function span(score, r) {
  const { n, at: edge } = place(score), at = v => Math.min(n - 1, Math.max(0, Math.round((v - score.scale.min) / stepOf(score))));
  return { a: edge(at(r.range[0])), b: edge(at(r.range[1]) + 1) };
}
/** What a strip that already holds this score's total (a GCS of 14) means beside the answers given here. Empty when the strip holds none. */
export function sayGiven(score, r) {
  const g = r.given; if (!g) return '';
  if (g.used) {
    const parts = g.missing.map(id => score.questions.find(q => q.id === id)).map(q => soft(q.ask || q.label).split(' ')[0]), last = parts.pop();
    const list = parts.length ? `${parts.join(', ')} and ${last}` : last;
    return `Total from the strip. ${list[0].toUpperCase()}${list.slice(1)} not recorded.`;
  }
  if (!g.clash) return `These answers make the ${num(g.value)} in the strip.`;
  return `Strip says ${num(g.value)}, these answers make ${r.closed ? num(r.value) : g.value > r.range[1] ? `${num(r.range[1])} at most` : `${num(r.range[0])} at least`}.`;
}
export function sayRange(score, r) {
  if (r.closed) return `${score.name}: ${num(r.value)}. ${r.verdict.label}.${r.given?.clash ? ` ${sayGiven(score, r)}` : ''}`;
  return `${score.name}: between ${num(r.range[0])} and ${num(r.range[1])}. ${leftText(r.open.length)}.`;
}
const closedAttr = r => (r.closed ? ` data-closed="${r.verdict.tier}"` : '');
const setClosed = (el, r) => { if (r.closed) el.dataset.closed = r.verdict.tier; else delete el.dataset.closed; };

/** The closing bar. size 'big' adds the numbers under it. */
export function barHTML(score, r = untouched(score), size = '') {
  const { n, at, broken } = place(score), step = stepOf(score), min = score.scale.min, { a, b } = span(score, r), cells = n <= MAX_CELLS;
  const start = x => Math.round((x.from - min) / step);
  const can = r.totals ? new Set(r.totals) : null;
  const seg = live => (cells
    ? Array.from({ length: n }, (_, i) => `<i class="${tierAt(score, min + i * step)}${live && can && !can.has(min + i * step) ? ' no' : ''}" style="flex:1"></i>`).join('')
    : score.bands.map((x, i) => `<i class="${x.tier}" style="flex:${+(100 * ((score.bands[i + 1] ? at(start(score.bands[i + 1])) : 1) - at(start(x)))).toFixed(3)}"></i>`).join(''));
  const side = size === 'big' ? `--side:${(Math.max(num(min).length, num(score.scale.max).length) * 0.62 + 0.55).toFixed(2)}em;` : '';
  // Under the big bar: every number if each fits under its own cell, otherwise the number each band starts at.
  const marks = n <= 16 ? Array.from({ length: n }, (_, i) => i) : score.bands.slice(1).map(start);
  const cuts = size !== 'big' ? '' : `<span class="bar-cuts" aria-hidden="true">${marks.map(i =>
    `<span style="left:${((cells ? (i + 0.5) / n : at(i)) * 100).toFixed(3)}%">${num(min + i * step)}</span>`).join('')}</span>`;
  return `<span class="bar${cells ? ' bar--cells' : ''}${size ? ' bar--' + size : ''}" role="img" aria-label="${esc(sayRange(score, r))}"${closedAttr(r)} style="${side}--a:${a};--b:${b}">`
    + `<span class="bar-rest">${seg(false)}</span><span class="bar-live">${seg(true)}</span>${broken ? '<span class="bar-break"></span>' : ''}`
    + `<span class="bar-num bar-num--a">${num(r.range[0])}</span><span class="bar-num bar-num--b">${num(r.range[1])}</span>`
    + `<span class="bar-jaw bar-jaw--a"></span><span class="bar-jaw bar-jaw--b"></span><span class="bar-peg"></span>${cuts}</span>`;
}
export function setBar(el, score, r) {
  const { a, b } = span(score, r);
  el.style.setProperty('--a', a); el.style.setProperty('--b', b);
  el.querySelector('.bar-num--a').textContent = num(r.range[0]);
  el.querySelector('.bar-num--b').textContent = num(r.range[1]);
  el.setAttribute('aria-label', sayRange(score, r)); setClosed(el, r);
  if (r.totals && !r.closed && el.classList.contains('bar--cells')) {      // a total no answer can reach is an empty outline
    const can = new Set(r.totals);
    [...el.querySelector('.bar-live').children].forEach((c, i) => c.classList.toggle('no', !can.has(score.scale.min + i * stepOf(score))));
  }
}

/** One line of the wall. SHORT holds the names too long for its narrow column. */
export const SHORT = { nexus: 'NEXUS C-Spine', sfsr: 'San Francisco Syncope', wifi: 'SVS WIfI', nihss: 'NIH Stroke Scale', 'wells-pe': 'Wells (PE)', 'wells-dvt': 'Wells (DVT)' };
const rowOut = r => (r.closed ? `<b>${num(r.value)}</b> <span>${r.given?.clash ? `Strip says ${num(r.given.value)}` : say(short(r.verdict.label))}</span>` : `<span>${r.open.length} open</span>`);
export function rowHTML(score, r = untouched(score), href = `/calculators/#${score.id}`) {
  return `<li><a class="row" href="${esc(href)}" data-id="${esc(score.id)}"${closedAttr(r)}><span class="row-name">${say(SHORT[score.id] || score.name)}</span>`
    + `${barHTML(score, r)}<span class="row-out" aria-hidden="true">${rowOut(r)}</span></a></li>`;
}
export function setRow(el, score, r) {
  setBar(el.querySelector('.bar'), score, r); setClosed(el, r);
  el.querySelector('.row-out').innerHTML = rowOut(r);
}

/** One line of the list beside the sheet. */
export const nameHTML = (score, current = false, href = `#${score.id}`) => `<li><a href="${esc(href)}"${current ? ' aria-current="true"' : ''}><b>${say(score.name)}</b><span>${num(score.scale.min)} to ${num(score.scale.max)}</span></a></li>`;

/** The result line: what is known, the big bar, and the bands. dock: held at the bottom edge on a phone. */
const sayHTML = r => (r.closed
  ? `<span class="result-n">${num(r.value)}</span><span class="result-v">${say(r.verdict.label)}</span>`
  : `<span class="result-v">${leftText(r.open.length)}</span><button class="link result-next" type="button">Go to the next</button>`);
const bandsHTML = (s, r) => s.bands.map((b, i) => {
  const out = r.bands ? !r.bands[i] : b.to < r.range[0] || b.from > r.range[1], at = r.closed && !out;
  return `<li class="${b.tier}${out ? ' out' : ''}${at ? ' at' : ''}"><i></i>${span2(b)}, ${say(short(b.name))}</li>`;
}).join('');
export function resultHTML(score, r = untouched(score), { dock = true } = {}) {
  return `<section class="result${dock ? ' result--dock' : ''}" aria-label="Result"${closedAttr(r)}><div class="result-say" aria-live="polite">${sayHTML(r)}</div>`
    + `${barHTML(score, r, 'big')}<ul class="bands">${bandsHTML(score, r)}</ul></section>`;
}
export function setResult(el, score, r) {
  setBar(el.querySelector('.bar'), score, r); setClosed(el, r);
  const box = el.querySelector('.result-say'), next = sayHTML(r);
  if (box.dataset.now !== next) { box.innerHTML = next; box.dataset.now = next; }
  el.querySelector('.bands').innerHTML = bandsHTML(score, r);
}

/** One question. rq is its entry in r.questions. note: a line under the name, such as "From the strip: HR 112". */
const bare = o => { const t = o.short || o.label, tail = ` (${o.pts})`; return t.endsWith(tail) ? t.slice(0, -tail.length) : t; };
const choicesOf = q => (q.kind === 'yesno' ? [{ id: 'no', label: 'No', pts: 0 }, { id: 'yes', label: 'Yes', pts: q.pts }] : q.options);
const answerId = (q, a) => (a === null || a === undefined ? null : q.kind === 'yesno' ? (a ? 'yes' : 'no') : a);
const ruledOut = (rq, id) => rq.status === 'open' && !!rq.left && !rq.left.includes(id);       // open, but the strip has already excluded this choice
const line = note => `<span class="q-from">${note ? say(note) : ''}</span>`;
export function questionHTML(score, q, rq = {}, note = '') {
  const id = esc(`${score.id}-${q.id}`);
  if (q.kind === 'number') {
    return `<li class="q" data-q="${esc(q.id)}"><label class="q-name" for="${id}">${say(q.label)}${line(note)}</label>`
      + `<span class="q-num"><input id="${id}" type="text" inputmode="decimal" autocomplete="off" value="${esc(rq.answer ?? '')}"><span class="unit">${esc(q.unit === q.label ? '' : q.unit)}</span></span></li>`;
  }
  const now = answerId(q, rq.answer), pts = score.combine === 'sum';
  const opts = choicesOf(q).map(o => `<label class="opt${ruledOut(rq, o.id) ? ' opt--out' : ''}"><input type="radio" name="${id}" value="${esc(o.id)}"${o.id === now ? ' checked' : ''}>`
    + `<span>${say(bare(o))}</span>${pts ? `<b>${q.kind === 'yesno' && o.pts > 0 ? '+' : ''}${num(o.pts)}</b>` : ''}</label>`).join('');
  return `<li><fieldset class="q${q.kind === 'pick' ? ' q--list' : ''}" data-q="${esc(q.id)}"><legend class="q-name">${say(q.ask || q.label)}${line(note)}</legend><div class="q-pick">${opts}</div></fieldset></li>`;
}
/** Brings a drawn question up to date after the strip or another answer changed. Never moves focus or overwrites what is being typed. */
export function setQuestion(el, q, rq, note = '') {
  const from = el.querySelector('.q-from'), next = note ? say(note) : '';
  if (from.innerHTML !== next) from.innerHTML = next;
  if (q.kind === 'number') { const i = el.querySelector('input'); if (i !== document.activeElement) i.value = rq.answer ?? ''; return; }
  const now = answerId(q, rq.answer);
  for (const i of el.querySelectorAll('input')) { i.checked = i.value === now; i.parentElement.classList.toggle('opt--out', ruledOut(rq, i.value)); }
}
/** What the page should hand the engine for a change inside a question: true, false, an option id, a number, or undefined when emptied. */
export function readAnswer(q, input) {
  if (q.kind === 'yesno') return input.value === 'yes';
  if (q.kind === 'pick') return input.value;
  const t = input.value.trim().replace(/^(\d+),(\d{1,2})$/, '$1.$2'), n = /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : NaN;
  return Number.isFinite(n) && (!q.limits || (n >= q.limits[0] && n <= q.limits[1])) ? n : undefined;
}
/** "HR 112, SBP 98": the strip values among these field ids. units: with them, "HR 112/min, SBP 98 mmHg", for the note under a question. */
const unitOf = f => (!f.unit || f.unit === 'years' ? '' : f.unit === 'per min' ? '/min' : f.unit === '%' ? '%' : ` ${f.unit}`);
export const stripWords = (ids, values, fields, units = false) => ids.filter(i => values[i] !== undefined)
  .map(i => { const f = fields.find(x => x.id === i); return f.choices ? f.choices.find(c => c[0] === values[i])[1] : `${f.short || f.label} ${values[i]}${units ? unitOf(f) : ''}`; }).join(', ');

/** The patient strip. strip is strip.json. typed is the raw text of the boxes, by field id. madeUp is one of strip.madeUp, or null. */
const LIMIT = f => String(f.max).length + (f.decimals === 1 || f.group === 'labs' ? 1 : 0);
function fieldHTML(f, v, pair) {
  const name = say(f.id === 'spo2' ? 'SpO\u2082, room air' : f.short || f.label);
  if (f.choices) {
    return `<div class="f f--sex${v[f.id] ? ' f--set' : ''}" data-f="${f.id}" role="radiogroup" aria-label="${esc(f.label)}"><span class="f-name">${name}</span><span class="f-sex">`
      + f.choices.map(([x, w]) => `<label><input type="radio" name="strip-${f.id}" value="${x}"${v[f.id] === x ? ' checked' : ''} aria-label="${esc(w)}">${x}</label>`).join('') + '</span></div>';
  }
  const all = pair ? [f, pair] : [f], unit = unitOf(f).trim();
  const box = x => `<input type="text" inputmode="decimal" autocomplete="off" maxlength="${Math.max(6, LIMIT(x))}" data-v="${x.id}" value="${esc(v[x.id] ?? '')}" aria-label="${esc(x.label)}${x.unit ? ', ' + esc(x.unit) : ''}">`;
  return `<div class="f f--${f.id}${pair ? ' f--pair' : ''}${all.every(x => v[x.id]) ? ' f--set' : ''}" data-f="${f.id}" style="--w:${f.id === 'spo2' ? 96 : (pair ? 92 : 46) + unit.length * 7}">`
    + `<span class="f-name">${pair ? 'BP' : name}${unit ? ` <span class="f-unit">${esc(unit)}</span>` : ''}</span><span class="f-in">${all.map(box).join('<span class="f-slash">/</span>')}</span></div>`;
}
/** What is still invented about a made-up patient, for every page that shows one. own: the ids of the boxes the reader has changed.
 *  { label, rest }: the patient's own label while nothing is changed; after that never again, because the label describes somebody else. */
export function madeSay(madeUp, typed = {}, own = []) {
  if (!own.length) return { label: madeUp.label, rest: '' };
  const left = stillMade(typed, own).length;
  return { label: 'Made up, changed by you', rest: left ? `${plural(left, 'value')} and the history are still made up.` : 'The history is still made up.' };
}
export const madeHTML = m => `<span class="made">${say(m.label)}</span>${m.rest ? ` <span class="made-rest">${say(m.rest)}</span>` : ''}`;
const stillMade = (typed, own) => Object.keys(typed).filter(k => !own.includes(k));
const NOTE = (m, typed, own) => (!m ? 'Stays in this tab. Nothing is sent.' : madeHTML(madeSay(m, typed, own))
  + (own.length ? ` <button type="button" class="link" data-do="mine">Remove ${stillMade(typed, own).length ? 'them' : 'it'}<span class="sr">, and keep what I typed</span></button>` : ''));
export function stripHTML(strip, typed = {}, madeUp = null, own = []) {
  const f = strip.fields, pair = f.find(x => x.id === 'dbp');
  // GCS goes before the pressures: in that order the vitals pack into two rows on a phone
  const first = ['age', 'sex', 'hr', 'rr', 'gcs', 'sbp', 'temp', 'spo2'].map(id => f.find(x => x.id === id));
  const set = list => list.map(x => fieldHTML(x, typed, x.id === 'sbp' ? pair : null)).join('');
  return `<section class="strip ground" aria-label="Patient"><div class="strip-who"><h2>Your patient</h2><p class="strip-note" aria-live="polite">${NOTE(madeUp, typed, own)}</p>`
    + `<div class="strip-do"><button type="button" class="link" data-do="try">${madeUp ? 'Try another' : 'Try a made-up one'}</button><button type="button" class="link" data-do="clear">Clear</button></div></div>`
    + `<div class="strip-boxes"><div class="strip-set">${set(first)}</div>`
    + `<button type="button" class="link strip-fold" data-do="labs" aria-expanded="false">Add labs</button>`
    + `<div class="strip-set strip-labs">${set(f.filter(x => x.group === 'labs'))}<button type="button" class="link f-more" data-do="more" aria-expanded="false">${f.filter(x => x.group === 'more').length} more</button></div>`
    + `<div class="strip-set strip-more">${set(f.filter(x => x.group === 'more'))}</div><p class="strip-say" role="status"></p></div></section>`;
}

/** read is the engine's readStrip. onChange(values, madeUp, changed) runs once at the start and after every edit.
 *  What was typed is kept in sessionStorage under key: it follows the reader from page to page and goes when the tab closes.
 *  A made-up patient stays one until the reader has changed every box of it, or takes out what is invented: then madeUp is null, and the page drops the history. */
export function mountStrip(host, { strip, read, onChange = () => {}, key = 'toolkit_patient' }) {
  let typed = {}, made = null, own = [], values = {}, told = '';
  try {
    const s = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (s && s.typed && typeof s.typed === 'object') {
      typed = s.typed; made = strip.madeUp.find(m => m.id === s.madeUp) || null;
      if (made) own = strip.fields.map(f => f.id).filter(id => (Array.isArray(s.own) && s.own.includes(id)) || String(made.values[id] ?? '') !== (typed[id] ?? ''));
    }
  } catch { /* storage is off or holds something else: start blank */ }
  const $ = s => host.querySelector(s), phone = matchMedia('(max-width: 700px)');
  const bar = document.createElement('button');
  bar.type = 'button'; bar.className = 'strip-mini ground'; bar.hidden = true;
  const fold = (what, open) => {
    const b = $(`[data-do="${what}"]`); b.setAttribute('aria-expanded', open); $(`.strip-${what}`).classList.toggle('is-open', open);
    if (what === 'more') b.textContent = open ? 'Fewer' : `${strip.fields.filter(f => f.group === 'more').length} more`;
  };
  const tell = () => {
    const r = read(strip.fields, typed); values = r.values;
    try { sessionStorage.setItem(key, JSON.stringify({ typed, madeUp: made && made.id, ...(made && own.length && { own }) })); } catch { /* the page still works */ }
    const note = $('.strip-note'), next = told ? `<span class="told">${say(told)}</span>` : NOTE(made, typed, own); if (note.dataset.now !== next) { note.innerHTML = next; note.dataset.now = next; }
    $('[data-do="try"]').textContent = made ? 'Try another' : 'Try a made-up one';
    $('.strip-say').textContent = [r.problems.length && `Not used. ${r.problems.map(p => p.message).join('. ')}.`, ...(r.doubts || []).map(p => p.message)].filter(Boolean).join(' ');
    for (const box of host.querySelectorAll('.f')) {
      const ids = [...box.querySelectorAll('[data-v]')].map(i => i.dataset.v);
      if (!ids.length) { box.classList.toggle('f--set', values[box.dataset.f] !== undefined); continue; }
      box.classList.toggle('f--set', ids.every(i => values[i] !== undefined));
      for (const i of box.querySelectorAll('input')) { const bad = r.problems.some(p => p.field === i.dataset.v); i.classList.toggle('is-bad', bad); if (bad) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
    }
    const labs = strip.fields.filter(f => /labs|more/.test(f.group) && values[f.id] !== undefined).length;
    $('.strip-fold').textContent = labs ? `Labs, ${labs} entered` : 'Add labs';
    const who = [values.age, values.sex].filter(x => x !== undefined).join(' ');
    const rest = stripWords(strip.fields.filter(f => f.group !== 'person' && f.id !== 'dbp').map(f => f.id), values, strip.fields);
    bar.innerHTML = `<span>${made ? (own.length ? 'Partly made up: ' : 'Made up: ') : ''}${say([who, rest].filter(Boolean).join(', ') || 'No patient entered')}</span><span>Edit</span>`;
    onChange({ ...values }, made, own.length > 0);
  };
  const draw = () => {
    const open = w => !!$(`.strip-${w}.is-open`), keep = [open('labs'), open('more')];
    host.innerHTML = stripHTML(strip, typed, made, own); fold('labs', keep[0]);
    fold('more', keep[1] || (!phone.matches && strip.fields.some(f => f.group === 'more' && typed[f.id])));
  };
  draw(); host.after(bar);
  bar.addEventListener('click', () => { host.scrollIntoView({ block: 'start' }); $('input').focus({ preventScroll: true }); });
  new IntersectionObserver(([e]) => { bar.hidden = e.isIntersecting || e.boundingClientRect.top > 0; }).observe(host);
  host.addEventListener('input', e => {
    const id = e.target.type === 'radio' ? e.target.closest('.f').dataset.f : e.target.dataset.v; if (!id) return;
    if (e.target.value.trim() === '') delete typed[id]; else typed[id] = e.target.value;
    if (made && !own.includes(id)) own.push(id);
    // the last invented value is gone, so this is somebody else: the invented story goes with it
    if (made && !stillMade(typed, own).length) { made = null; own = []; told = 'No value here is made up any more, so the made-up history is gone too.'; }
    tell();
  });
  host.addEventListener('click', e => {
    const what = e.target.closest('[data-do]')?.dataset.do; if (!what) return;
    if (what === 'labs' || what === 'more') return fold(what, !$(`.strip-${what}`).classList.contains('is-open'));
    told = '';
    if (what === 'try') {
      made = strip.madeUp[(strip.madeUp.indexOf(made) + 1) % strip.madeUp.length];
      typed = Object.fromEntries(Object.entries(made.values).map(([k, v]) => [k, String(v)]));
    } else {
      if (what === 'mine') told = 'What was made up is gone. What you typed stays.';
      typed = what === 'mine' ? Object.fromEntries(own.filter(id => id in typed).map(id => [id, typed[id]])) : {}; made = null;
    }
    own = [];
    draw(); $(`[data-do="${what === 'mine' ? 'try' : what}"]`).focus({ preventScroll: true }); tell();
  });
  tell();
  return { get values() { return { ...values }; }, get madeUp() { return made; }, get own() { return [...own]; } };
}

/** Search. An entry is { t: title, k: kind, d: one line, u: address, w: other words it should answer to, a: other names for the same thing }.
 *  A complaint also has g, its diagnoses in three tiers, and s, the ids of its scores: typed in full, it opens into them, in the order of its page. */
const flat = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const wordsOf = q => flat(q).split(/[^a-z0-9.+<>]+/).filter(Boolean);
const whole = (t, w) => t.split(/[^a-z0-9.+<>]+/).includes(w);
const TIERS = ['Must not miss', 'Common', 'Also consider'], KIND = { Complaint: 25, Score: 20, Diagnosis: 10, 'Lab cause': -15 };
function fit(t, w) {                                                       // "na" is Sodium (Na) before it is Naloxone
  const i = t.indexOf(w); if (i < 0) return 0;
  return t === w ? 100 : whole(t, w) ? 80 : i === 0 ? 60 : !/[a-z0-9]/.test(t[i - 1]) ? 45 : 18;
}
export function rank(index, query, limit = 40) {
  const typed = wordsOf(query), bare = typed.length > 1 && /^(counts?|levels?)$/.test(typed.at(-1)) ? typed.slice(0, -1) : typed;      // "platelet count" and "sodium level" are the lab itself
  if (!typed.length) return [];
  const hits = [];
  for (const e of index) {
    const words = e.k === 'Lab' ? bare : typed;
    const t = flat(e.t), a = flat(e.a), d = flat(e.d), rest = flat(`${e.k} ${e.d} ${e.w || ''}`);
    let s = 0;
    for (const w of words) {
      const other = fit(a, w), n = Math.max(fit(t, w), other >= (w.length < 3 ? 80 : 45) ? 0.9 * other : 0, e.k === 'Score' && whole(d, w) ? 70 : 0);
      if (n) s += n;
      else { const j = rest.indexOf(w); if (j < 0) { s = -1; break; } s += j === 0 || !/[a-z0-9]/.test(rest[j - 1]) ? 10 : 3; }
    }
    if (s > 0 && a.split('|').includes(words.join(' '))) s += 60;            // typed as people say it: the thing itself before what only mentions it
    if (s > 0) hits.push([s + (KIND[e.k] || 0) - Math.min(t.length, 60) / 100 - (/^(urine|csf)\b/.test(t) ? 1 : 0), e]);      // of two equal fits the blood test is the one meant
  }
  const list = hits.sort((x, y) => y[0] - x[0]).map(h => h[1]);
  // One complaint named in full, by its own name or another: what the page would show, in the page's order, and then the rest.
  const named = list.filter(e => e.g && [flat(e.t), ...flat(e.a).split('|')].some(n => typed.every(w => whole(n, w))));
  const c = named.find(e => flat(e.t) === typed.join(' ')) || (named.length === 1 && named[0]);
  if (!c) return list.slice(0, limit);
  const tier = i => c.g[i].map(x => ({ t: x, k: TIERS[i], d: c.t, u: `${c.u}/${slug(x)}` })), idOf = e => e.u.split('#')[1];
  const own = c.s.map(id => index.find(e => e.k === 'Score' && idOf(e) === id)).filter(Boolean), scores = [...own, ...list.filter(e => e.k === 'Score' && !own.includes(e))];
  const top = [c, ...tier(0), ...scores, ...tier(1), ...tier(2)], seen = new Set(top.map(e => e.u));
  return [...top, ...list.filter(e => !seen.has(e.u))].slice(0, limit);
}
/** Marks the typed words in a title. It works letter by letter so that CHA\u2082DS\u2082 still matches "cha2ds2". */
export function markHTML(title, query) {
  const chars = [...title], map = []; let f = '';
  chars.forEach((c, i) => { for (const x of flat(c)) { f += x; map.push(i); } });
  const on = new Set();
  for (const w of wordsOf(query)) { const i = f.indexOf(w); if (i >= 0) for (let k = i; k < i + w.length; k++) on.add(map[k]); }
  let out = '', open = false;
  chars.forEach((c, i) => { if (on.has(i) !== open) { out += open ? '</mark>' : '<mark>'; open = !open; } out += say(c); });
  return out + (open ? '</mark>' : '');
}

/** What an address asks for after its #. '' for nothing, and for what cannot be read, such as a copied link that lost half of a %C3. */
export const asked = (hash = location.hash) => { try { return decodeURIComponent(hash.slice(1)); } catch { return ''; } };

/** button: the Search control in the frame. load(): resolves to the index, called on first use, and again after a failure when search is
 *  opened again. "/" opens it anywhere. */
export function mountFind(button, load) {
  const d = document.createElement('dialog');
  d.className = 'find'; d.setAttribute('aria-label', 'Search the toolkit');
  d.innerHTML = '<div class="find-bar"><input type="search" role="combobox" aria-expanded="true" aria-controls="find-list" aria-autocomplete="list" aria-label="Search the toolkit" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="A score, a lab, a drug, a cause"><button type="button" class="link">Close</button></div>'
    + '<ul class="find-list" id="find-list" role="listbox" aria-label="Results"></ul><p class="find-say" role="status"></p>';
  document.body.append(d);
  const input = d.querySelector('input'), list = d.querySelector('ul'), status = d.querySelector('.find-say');
  let index = null, lost = false, at = 0;                              // lost: the list did not load, and that stays said until it is asked for again
  const pick = i => {
    const li = [...list.children]; if (!li.length) { input.removeAttribute('aria-activedescendant'); return; }
    at = (i + li.length) % li.length;
    li.forEach((x, k) => x.setAttribute('aria-selected', k === at));
    li[at].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', li[at].id);
  };
  const show = () => {
    const q = input.value.trim(), hits = index ? rank(index, q) : [];
    list.innerHTML = hits.map((e, i) => `<li id="find-${i}" role="option"><a href="${esc(e.u)}" tabindex="-1"><span class="find-kind">${esc(e.k)}</span><span class="find-t">${markHTML(e.t, q)}</span><span class="find-d">${say(e.d)}</span></a></li>`).join('');
    list.scrollTop = 0;
    status.textContent = lost ? 'The search list did not load. Check the connection and open search again.' : !index ? 'Loading the list.' : !q ? `${index.length} entries. Type a name, an abbreviation or a cause.` : hits.length ? '' : `Nothing here matches "${q}".`;
    status.hidden = !status.textContent; pick(0);
  };
  const open = async () => {
    if (d.open) return; lost = false; d.showModal(); input.select(); show();
    if (!index) { try { index = await load(); } catch { lost = true; } show(); }
  };
  button.addEventListener('click', open);
  d.querySelector('button').addEventListener('click', () => d.close());
  d.addEventListener('click', e => {
    const a = e.target.closest('a'); if (e.target === d || a) d.close();
    if (a && a.href === location.href) dispatchEvent(new Event('hashchange'));      // the row this page already stands at: go to it again
  });
  input.addEventListener('input', show);
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); pick(at + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); pick(at - 1); }
    else if (e.key === 'Enter') { const a = list.children[at]?.querySelector('a'); if (a) { e.preventDefault(); a.click(); } }
  });
  addEventListener('keydown', e => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    e.preventDefault(); open();
  });
  return { open };
}

/** The list beside the sheet, as a full-height sheet on a phone. button: .pick-btn, whose text is the current choice.
 *  list: the .names element. Its links are copied in at the moment of opening, so filters and marks stay true. */
export function mountPicker(button, list, title) {
  const d = document.createElement('dialog');
  d.className = 'find find--names ground'; d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="find-bar"><h2>${say(title)}</h2><button type="button" class="link">Close</button></div><ul class="names"></ul>`;
  document.body.append(d);
  const to = d.querySelector('.names');
  button.addEventListener('click', () => { to.innerHTML = list.innerHTML; d.showModal(); (to.querySelector('[aria-current]') || to.querySelector('a'))?.focus(); });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('a, .link')) d.close(); });
}

/** The coverage grid on a phone: a select above the table chooses which column is shown. */
export function mountOneOf(select, table) {
  const set = () => { table.dataset.col = select.value; };
  select.addEventListener('change', set); set();
}

/** The words of a reading without its tags, for paper and for the search list. */
export const plainText = html => html.replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
const finding = html => plainText(html.match(/^<b>.*?<\/b>/)?.[0] || html);
function bandLines(score, words) {
  return score.bands.flatMap(b => {
    const told = Object.entries(b.byScore || {}).filter(([, x]) => x.html);      // a band whose sentence differs from total to total gives one line for each
    if (words && told.length) return [[span2(b), short(b.name)], ...told.sort((x, y) => x[0] - y[0]).map(([v, x]) => [num(v), words === 2 ? plainText(x.html) : finding(x.html)])];
    return [[span2(b), short(b.name), words && b.html ? (words === 2 ? plainText(b.html) : finding(b.html)) : '']];
  });
}
/** Pocket cards, 3 by 5 inches. A card holds a tool, never the patient: nothing typed into the strip is printed.
 *  card { name, for, rows, score, note, foot }   note is for "Under review: ...", so a printed card carries the warning too.
 *  A row is [left, right]; or [text], a heading; or [left, right, true], a line under that heading.
 *  score is optional and draws the scale with its bands. cardOf(score, foot, note) makes the card of any score.
 *  Where the paper has room a band also says its own sentence and the first next steps follow: words 0 (the name), 1 (the finding), 2 (all of it); steps, how many. */
export function cardOf(score, foot, note = '') {
  const pts = v => (score.combine === 'sum' ? num(v) : '');
  const rows = score.questions.flatMap(q => (q.kind === 'pick' ? [[q.ask], ...q.options.map(o => [bare(o), pts(o.pts), true])]
    : [[q.label, q.kind === 'number' ? (q.unit === q.label ? '' : q.unit) : pts(q.pts)]]));
  return { name: score.name, for: score.condition, rows, score, note, foot };
}
export function cardHTML(c, { part = 1, parts = 1, tight = false, words = 0, steps = 0 } = {}) {
  const scale = !c.score ? '' : `<div class="card-scale">${c.score.bands.map(b => `<i class="${b.tier}" style="flex:${Math.round((b.to - b.from) / stepOf(c.score)) + 1}"></i>`).join('')}</div>`
    + `<ul class="card-bands">${bandLines(c.score, words).map(([at, name, more]) => `<li><b>${at}</b><span>${more ? `<b>${say(name)}.</b> ${say(more)}` : say(name)}</span></li>`).join('')}</ul>`
    + (steps ? `<p class="card-next"><b>Next:</b> ${c.score.nextSteps.slice(0, steps).map(say).join(' ')}</p>` : '');
  const row = r => (r.length === 1 ? `<tr class="card-ask"><td colspan="2">${say(r[0])}</td></tr>` : `<tr${r[2] ? ' class="card-opt"' : ''}><td>${say(r[0])}</td><td>${say(r[1])}</td></tr>`);
  return `<article class="card${tight ? ' card--tight' : ''}"><h3>${say(c.name)}</h3><p class="card-for">${say(c.for || '')}${parts > 1 ? ` (${part} of ${parts})` : ''}</p>`
    + `<table>${c.rows.map(row).join('')}</table>${part === parts ? scale : ''}<div class="card-foot">${c.note ? `<p class="card-note">${say(c.note)}</p>` : ''}${say(c.foot || '')}</div></article>`;
}
/** Fills a .cards element. A card that is too full is set tighter, then goes on to another card, breaking between questions
 *  and not inside one unless a single question is longer than a card. It measures, so it needs a page. */
export function setCards(el, cards) {
  const box = document.createElement('div');
  box.className = 'cards cards--fit'; box.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:3in';
  document.body.append(box);
  const fits = (c, o) => { box.innerHTML = cardHTML(c, o); const k = box.firstChild; k.style.setProperty('--u', 1); return k.scrollHeight <= k.clientHeight; };
  // the most the paper holds, in type of the normal size before the tighter one, and then as many next steps as still fit
  const best = (c, o = {}) => {
    const ways = c.score ? [{ words: 2 }, { words: 1 }, { words: 2, tight: true }, { words: 1, tight: true }, {}, { tight: true }] : [{}, { tight: true }];
    const way = ways.map(w => ({ ...w, ...o })).find(w => fits(c, w)); if (!way) return null;
    let steps = 0; while (way.words && steps < c.score.nextSteps.length && fits(c, { ...way, steps: steps + 1 })) steps++;
    return cardHTML(c, { ...way, steps });
  };
  el.innerHTML = cards.map(c => {
    const one = best(c); if (one) return one;
    const groups = [];
    for (const r of c.rows) if (r[2] && groups.length) groups[groups.length - 1].push(r); else groups.push([r]);
    const split = tight => {
      const room = (rows, last) => fits({ ...c, rows }, { part: last ? 9 : 1, parts: 9, tight });
      const pages = [[]], page = () => pages[pages.length - 1];
      groups.forEach((g, i) => {
        const last = i === groups.length - 1;
        if (room([...page(), ...g], last)) return page().push(...g);
        if (page().length) pages.push([]);
        if (room(g, last)) return page().push(...g);
        for (const r of g) {                                                // one question longer than a card
          if (page().length && !room([...page(), r], last)) pages.push([[`${g[0][0]}, continued`]]);
          page().push(r);
        }
      });
      return pages;
    };
    const loose = split(false), close = split(true), tight = close.length < loose.length;
    return (tight ? close : loose).map((rows, i, all) => (i === all.length - 1 && best({ ...c, rows }, { part: i + 1, parts: all.length, tight })) || cardHTML({ ...c, rows }, { part: i + 1, parts: all.length, tight })).join('');
  }).join('');
  box.remove();
}
