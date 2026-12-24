// One score at a time, fed by the strip. Served at /calculators/page.js.
import { asked, say, num, sayGiven, setResult, setQuestion, readAnswer, mountPicker, mountFind, setCards, cardOf, short } from '../toolkit/range.js?v=01ae847882';
import { evaluate, evaluateAll } from '../toolkit/engine.js?v=a62f35cba2';
import { scores, strip, reviews, sources, notice, foot } from '../toolkit/scores.js?v=52d92f99a8';
import { answers, mountPatient } from '../toolkit/patient.js?v=a20f339191';
import { scoreHTML, noteFor } from './score.js?v=fa0fb0c03c';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const one = $('#one'), names = $('#names'), host = $('#strip'), pick = $('#pick');
const phone = matchMedia('(max-width: 700px)');
let score = null, patient = {}, madeUp = null, changed = false, result = null, rotation = 'All', undo = null;

/* The list: every score, with the range that is left */
const stateOf = r => (r.closed ? `<b>${num(r.value)}</b>` : `${num(r.range[0])} to ${num(r.range[1])}`);
function drawNames() {
  const results = evaluateAll(scores, patient, answers.all());
  names.innerHTML = scores.map((s, i) => (rotation !== 'All' && !s.rotations.includes(rotation) ? ''
    : `<li><a href="#${s.id}"${s === score ? ' aria-current="true"' : ''}><b>${say(s.name)}<small>${say(s.condition)}</small></b><span>${stateOf(results[i])}</span></a></li>`)).join('');
  for (const list of $$('.find--names .names')) list.innerHTML = names.innerHTML;
}

/* The sheet */
function work() {
  const mine = answers.of(score.id), told = madeUp?.answers[score.id] || {};
  result = evaluate(score, patient, mine);
  setResult($('.result', one), score, result);
  score.questions.forEach((q, i) => {
    const el = $(`[data-q="${q.id}"]`, one), box = q.kind === 'number' && $('input', el), typed = box ? box.value : '';
    const bad = typed.trim() !== '' && readAnswer(q, box) === undefined;
    setQuestion(el, q, result.questions[i], noteFor(q, result.questions[i], patient, strip.fields, bad, told[q.id] !== undefined && told[q.id] === mine[q.id]));
    if (bad) box.value = typed;                                             // what cannot be used stays in sight, beside the reason
  });

  // beside the number: the whole reading if it is short, its first sentence if it is long or the screen is narrow (score.css)
  const reading = result.closed ? result.verdict.html : '', lead = reading.match(/^<b>.*?<\/b>/)?.[0] || reading;
  const fed = result.questions.filter(q => q.by === 'strip' && q.status === 'answered').length;
  $('.result-text', one).classList.toggle('long', reading.length > 160);
  $('.lead', one).innerHTML = result.closed ? lead : fed ? `${fed} of ${result.total} answered from the strip.` : result.answered ? ''
    : Object.keys(patient).length && !score.fedBy.length ? 'The strip holds none of these answers. They are all yours.' : 'Nothing is answered yet, so every result is still possible.';
  $('.rest', one).innerHTML = reading.slice(lead.length);
  $('.means', one).innerHTML = result.closed ? `<span class="means-n">${named(result)}.</span> ${reading}` : `Nothing yet. A score has no verdict until every question is answered, and ${result.open.length} ${result.open.length === 1 ? 'is' : 'are'} open.`;

  const made = $('.result-made', one); made.hidden = !madeUp; made.textContent = changed ? 'Partly made up' : 'Made-up patient';

  const noes = canBeNo().length, act = name => $(`[data-do="${name}"]`, one);
  act('no').hidden = noes < 2; act('no').textContent = `No to the ${noes} still open`;
  act('undo').hidden = !undo; act('wipe').hidden = !Object.keys(mine).length;
  // a total the strip already holds: where it came from stands above the questions, a disagreement beside the button that settles it
  const said = sayGiven(score, result), clash = !!result.given?.clash;
  for (const [sel, on] of [['.given', said && !clash], ['.clash', clash]]) { const el = $(sel, one); el.hidden = !on; if (el.textContent !== said) el.textContent = said; }
  const gcs = act('gcs'); gcs.hidden = !(score.id === 'gcs' && result.closed && patient.gcs !== result.value);
  if (!gcs.hidden) gcs.textContent = `Put GCS ${result.value} in the strip`;
  drawNames();
}
// "3, High mortality", but "Stage 3: moderate risk" as it is
const named = r => { const l = short(r.verdict.label); return say(/\d/.test(l) && l.includes(r.value) ? l : `${num(r.value)}, ${l}`); };
const canBeNo = () => score.questions.filter((q, i) => q.kind === 'yesno' && result.questions[i].status === 'open' && result.questions[i].left.includes('no'));

function show(id, move) {
  const next = scores.find(s => s.id === id) || scores[0];
  undo = null;
  if (next !== score) {
    score = next;
    one.innerHTML = scoreHTML(score, { scores, reviews, sources, notice });
    score.questions.forEach(q => { const v = answers.of(score.id)[q.id]; if (q.kind === 'number' && v !== undefined) $(`[data-q="${q.id}"] input`, one).value = v; });
    $('#back').textContent = `Back to ${score.name}`;
    document.title = `${score.name} | Calculators | Sean Sooch`;
    light();
    clearTimeout(cards.timer); cards.timer = setTimeout(cards, 250);
  }
  work();
  document.documentElement.classList.remove('wait');
  if (move) toSheet();
}
/* the boxes of the strip that this score reads */
function light() {
  const uses = id => score.fedBy.includes(id) || (id === 'sbp' && score.fedBy.includes('dbp'));
  for (const f of $$('.f', host)) f.classList.toggle('f--used', uses(f.dataset.f));
  $('.f-more', host).classList.toggle('more--used', strip.fields.some(f => f.group === 'more' && uses(f.id)));
}
function toSheet() {
  tuck();
  const top = one.getBoundingClientRect().top + scrollY - (phone.matches ? 48 : 0);
  if (phone.matches || scrollY > top) scrollTo(0, top);
  $('#name').focus({ preventScroll: true });
}
const cards = () => document.fonts.ready.then(() => setCards($('#cards'), [cardOf(score, foot, (reviews[score.id] || []).map(i => `Under review: ${i.note}`).join(' '))]));

/* Answers */
const questionOf = el => score.questions.find(q => q.id === el.closest('[data-q]')?.dataset.q);
one.addEventListener('input', e => { const q = questionOf(e.target); if (!q) return; undo = null; answers.set(score.id, q.id, readAnswer(q, e.target)); work(); });
one.addEventListener('click', e => {
  if (e.target.type === 'radio') {                                          // pressing your own answer again takes it back
    const q = questionOf(e.target), given = answers.of(score.id)[q.id];
    // after the click has finished: unchecking a radio inside its own click makes the browser report a new answer
    if (given !== undefined && given === readAnswer(q, e.target)) setTimeout(() => { undo = null; answers.set(score.id, q.id, undefined); work(); });
    return;
  }
  if (e.target.closest('.result-next')) return goTo(result.open[0]);
  const fold = e.target.closest('.note-open'); if (fold) { const on = fold.getAttribute('aria-expanded') !== 'true'; fold.setAttribute('aria-expanded', on); fold.lastChild.textContent = on ? 'Close' : 'Read'; return; }
  if (e.target.closest('.result-read')) { const m = $('#means'); m.scrollIntoView({ block: 'start' }); m.focus({ preventScroll: true }); return; }
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (what === 'no') { undo = answers.of(score.id); const mine = { ...undo }; canBeNo().forEach(q => { mine[q.id] = false; }); answers.put(score.id, mine); work(); (result.closed ? $('[data-do="undo"]', one) : $('.result-next', one))?.focus({ preventScroll: true }); }
  if (what === 'undo') { answers.put(score.id, undo); undo = null; work(); $('[data-do="no"]', one).focus({ preventScroll: true }); }
  if (what === 'wipe') { undo = answers.of(score.id); answers.put(score.id, {}); $$('.q-num input', one).forEach(i => { i.value = ''; }); work(); $('[data-do="undo"]', one).focus({ preventScroll: true }); }
  if (what === 'gcs') { const box = $('[data-v="gcs"]', host); box.value = result.value; box.dispatchEvent(new Event('input', { bubbles: true })); }
  if (what === 'print') print();
});
function goTo(id) {
  const q = $(`[data-q="${id}"]`, one);
  q.scrollIntoView({ block: 'center' }); $('input', q).focus({ preventScroll: true });
}

/* The list by rotation, beside the sheet and in the phone's picker */
mountPicker(pick, names, 'All 29 scores');
const rot = $('#rot'), inPicker = rot.cloneNode(true);
inPicker.id = ''; $('.find--names .find-bar').after(inPicker);
for (const group of [rot, inPicker]) {
  group.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    rotation = b.textContent;
    for (const x of $$('button', rot).concat($$('button', inPicker))) x.setAttribute('aria-pressed', x.textContent === rotation);
    drawNames(); $('.find--names .names').scrollTop = 0;
  });
}

/* On a phone the strip is one line until it is wanted */
const tuck = () => host.classList.remove('is-out');
document.addEventListener('click', e => { if (e.target.closest('.strip-mini')) host.classList.add('is-out'); }, true);
$('#back').addEventListener('click', () => { tuck(); toSheet(); });

addEventListener('hashchange', () => { const id = asked(); if (!id || !document.getElementById(id)) show(id, true); });
mountFind($('#find'), () => fetch('/toolkit/search.json').then(r => r.json()));
mountPatient(host, strip, (values, made, edited) => {
  patient = values; madeUp = made; changed = edited; undo = null;                             // what Undo holds may be another patient's
  if (score) { light(); work(); } else show(asked());
});
