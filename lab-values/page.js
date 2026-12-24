// /lab-values/ and /lab-values/cbc-cmp/. The table is in the page already; this finds, filters, reads typed results and opens causes.
import { asked, say, esc, slug, markHTML, setCards, mountFind, madeSay, madeHTML } from '/toolkit/range.js?v=01ae847882';
import { namesOf, readResults, sayResults, splitFlag, BAND } from './read.js?v=550ec73f99';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const flat = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const box = $('#ask'), tell = $('#ask-say'), results = $('#results'), none = $('#none'), rows = $$('tr.lab');
const wide = matchMedia('(min-width: 1001px)');
const rowOf = id => document.getElementById(id);
let D = null, names = null, only = $('.only [aria-pressed="true"]').dataset.only, made = null;

const KEY = 'toolkit_labs';
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ text: box.value, made: made && made.label })); } catch { /* the page still works */ } };

/* The causes, drawn where they were asked for */
const WORD = { low: 'Low', high: 'High' };
const sideHTML = (d, side, q) => `<section class="cz cz--${side}"><h3>${say(d[side].heading)}</h3><p class="cz-note">${say(d[side].note)}</p>${d[side].groups.map(g =>
  `<h4 class="causes-of">${say(g.label)}</h4><dl class="causes">${g.causes.map(c => `<div><dt>${q ? markHTML(c.dx, q) : say(c.dx)}</dt><dd>${say(c.hook)}</dd></div>`).join('')}</dl>`).join('')}</section>`;
const causesHTML = (d, show, q, review = '') => `<div class="cz-box" data-show="${show}"><div class="cz-top"><div class="only" role="group" aria-label="${esc(d.name)}, which side">${
  ['both', 'low', 'high'].map(s => `<button type="button" data-side="${s}" aria-pressed="${s === show}">${s === 'both' ? 'Both sides' : WORD[s]}</button>`).join('')}</div>`
  + `<p>Range used here: ${say(d.normalRange)}</p><button class="link" type="button" data-print="${d.id}">Print as pocket cards</button></div>${review}`
  + `<div class="cz-cols">${sideHTML(d, 'low', q)}${sideHTML(d, 'high', q)}</div>`
  + `<h3 class="cz-pearls">Pattern pearls</h3><ul class="pearls">${d.pearls.map(p => `<li>${say(p)}</li>`).join('')}</ul></div>`;

function open(btn, side) {
  const tr = btn.closest('tr'), d = D.causes.find(x => x.id === btn.dataset.causes), was = tr.nextElementSibling?.classList.contains('lab-open');
  if (was) tr.nextElementSibling.remove();
  btn.setAttribute('aria-expanded', !(was && !side));
  btn.firstChild.data = was && !side ? 'Causes' : 'Close';
  if (was && !side) return;
  const show = side || (wide.matches ? 'both' : 'low');
  tr.insertAdjacentHTML('afterend', `<tr role="row" class="lab-open"><td role="cell" colspan="4">${causesHTML(d, show, searching ? box.value : '')}</td></tr>`);
}
let searching = false;

/* Words: which rows, and why */
const text = new Map(rows.map(r => [r.id, flat(r.textContent)]));
const called = new Map(rows.map(r => { const abbr = flat($('.abbr', r)?.textContent || '').trim(); return [r.id, [abbr, flat($('th', r).textContent).slice(0, -abbr.length || undefined).trim()].filter(Boolean)]; }));      // its abbreviation and its name
function find(q) {
  const words = flat(q).split(/[\s,;]+/).filter(Boolean), all = s => words.every(w => (w.length < 3 ? new RegExp(`(^|[^a-z0-9])${w.replace(/[^a-z0-9]/g, '\\$&')}([^a-z0-9]|$)`).test(s) : s.includes(w)));
  const typed = words.join(' '), short = typed.replace(/ (counts?|levels?)$/, ''), id = names?.names.get(typed) || names?.names.get(short), exact = rows.filter(r => r.id === id || called.get(r.id).includes(typed) || called.get(r.id).includes(short));      // "platelet count", "sodium level"
  if (exact.length) return new Map(exact.map(r => [r.id, []]));
  const hit = new Map(rows.filter(r => all(text.get(r.id))).map(r => [r.id, []]));
  for (const d of D?.causes || []) for (const side of ['low', 'high']) {
    const at = d.row || d.id, dx = d[side].groups.flatMap(g => g.causes).filter(c => all(flat(c.dx))).map(c => c.dx);
    if (all(flat(d[side].heading)) || dx.length) hit.set(at, [...(hit.get(at) || []), ...dx.map(x => [x, side])]);
  }
  if (hit.size) return hit;
  for (const d of D?.causes || []) if (all(flat(JSON.stringify([d.low, d.high, d.pearls])))) hit.set(d.row || d.id, []);
  return hit;
}
/* the Note column of a row, made if it had nothing to say */
const noteOf = r => $('.pt--rest', r) || $('.pts', r).appendChild(Object.assign(document.createElement('div'), { className: 'pt pt--rest' }));
function filter(hits) {
  let shown = 0;
  $$('.hit').forEach(x => x.remove());
  for (const r of rows) {
    const on = hits ? hits.has(r.id) : only === 'all' || (only === 'causes' ? !!r.dataset.dec : r.dataset.sys === only);
    r.hidden = !on; shown += on;
    if (r.nextElementSibling?.classList.contains('lab-open')) r.nextElementSibling.hidden = !on;
    const why = on && hits?.get(r.id);
    if (why?.length) noteOf(r).insertAdjacentHTML('beforeend', `<p class="hit">Among its causes: ${why.slice(0, 4).map(([x, side]) => `${markHTML(x, box.value)} (${side})`).join(', ')}${why.length > 4 ? ` and ${why.length - 4} more` : ''}</p>`);
  }
  $$('tbody[data-sys]').forEach(b => { b.hidden = !$('tr.lab:not([hidden])', b); });
  $$('.only [data-only]').forEach(b => b.setAttribute('aria-pressed', !hits && b.dataset.only === only));
  none.hidden = !!shown;
  if (!shown) none.textContent = `Nothing here matches "${box.value.trim()}". The search at the top of the page also covers scores, drugs and complaints.`;
  return shown;
}

/* Numbers: where each falls */
const SAY = { low: 'Below', in: 'In range', high: 'Above' };
function resHTML(f) {
  const l = D.labs.find(x => x.id === f.id), flag = l.lead ? { low: [{ head: '', html: esc(l.lead.low) }], high: [{ head: '', html: esc(l.lead.high) }], rest: [] } : splitFlag(l.html), dec = D.causes.find(x => (x.row || x.id) === f.id);
  const parts = ps => ps.map(p => `${/^(Low|High)$/.test(p.head) || !p.head ? '' : `<b>${esc(p.head)}:</b> `}${p.html}`).join(' ');
  const words = f.side === 'in' ? '' : parts(flag[f.side]), note = f.side === 'in' ? '' : parts(flag.rest.filter(p => !p.treats));      // never the other side's words, and never a treatment: the row below has both
  const [a, b] = BAND, from = f.side === 'high' ? b : f.at, to = f.side === 'low' ? a : f.at;
  return `<li class="res-row res-row--${f.side}${f.doubt ? ' res-row--doubt' : ''}" data-id="${f.id}"><span class="res-name">${say(f.name)}${f.who ? `, ${f.who === 'M' ? 'men' : 'women'}` : ''}</span>`
    + `<span class="res-val"><b>${esc(f.value)}</b> <small>${say(f.units)}</small></span><span class="res-range">${say(f.text)}</span>`
    + `<span class="res-rule" aria-hidden="true"><i style="left:${(from * 100).toFixed(1)}%;width:${((to - from) * 100).toFixed(1)}%"></i><b style="left:${(f.at * 100).toFixed(1)}%"></b></span>`
    + `<div class="res-say"><b>${SAY[f.side]}${words ? ':' : f.doubt ? ' here.' : note ? ' the range.' : ''}</b> <span>${words}</span>${note ? ` <span class="res-note">Note: ${note}</span>` : ''}${f.side !== 'in' && dec ? ` <button class="link" type="button" aria-expanded="false" data-res="${dec.id}" data-at="${f.side}">All causes<span class="sr"> of ${esc(dec[f.side].heading)}</span></button>` : ''}${f.doubt ? l.review : ''}</div></li>`;
}
function showResults(r, who, from) {                                      // who: { label, rest } of a made-up patient, or null
  results.hidden = !r.found.length;
  if (!r.found.length) { results.innerHTML = ''; return; }
  results.innerHTML = `<h2 id="results-h">${say(sayResults(r))}</h2>${who ? `<p class="res-made">${madeHTML(who)}</p>` : ''}${from ? `<p class="res-from">${from}</p>` : ''}`
    + `<div class="res-head" aria-hidden="true"><span>Below</span><span>Reference range</span><span>Above</span></div><ol class="res">${r.found.map(resHTML).join('')}</ol>`
    + `<p class="res-foot">Each number is read in the unit printed beside it.${!r.both && r.found.some((f, i) => r.found.findIndex(x => x.id === f.id) !== i) ? ' Add f or m to use one range for women or men.' : ''}</p>`;
}

/* One box, two uses */
const start = t => (/^ph\b/.test(t) ? `pH${t.slice(2)}` : /^co2\b/.test(t) ? `CO2${t.slice(3)}` : t[0].toUpperCase() + t.slice(1));
function read() {
  const q = box.value.trim(), r = names ? readResults(q, names) : { found: [], problems: [] };
  const who = panel(r); if (!who) made = null;
  $('#clear').hidden = !q;
  $('#try').textContent = made ? 'Try another' : 'Try a made-up panel';
  const refused = r.problems.filter(p => p.ids.length);                     // a lab this page knows, with a number it cannot place
  searching = !!q && !r.found.length;
  const strip = q ? null : fromStrip();
  showResults(strip ? strip.r : r, strip ? strip.made : who, strip ? 'From the patient you entered in the scores. <a href="/toolkit/">Change it there</a>, or type other results above.' : '');
  const shown = filter(!searching ? null : refused.length ? new Map(refused.flatMap(p => p.ids.map(id => [id, []]))) : find(q));
  tell.classList.toggle('ask-say--not', r.problems.length > 0);
  tell.textContent = r.problems.length && (r.found.length || refused.length || !shown) ? `${r.problems.map(p => start(p.text)).join('. ')}.` : q ? (searching && shown ? `${shown} of ${rows.length} labs${r.problems.length ? ' match these words. No number was placed.' : ''}` : '') : 'What you type stays in this tab. Nothing is sent.';
  keep();
}
/** What is still made up of the panel in the box: its label, then how many of its results are left, then nothing. */
function panel(r) {
  if (!made || box.value === made.text) return made && { label: made.label, rest: '' };
  const was = new Map(readResults(made.text, names).found.map(f => [f.id, f.value])), left = new Set(r.found.filter(f => was.get(f.id) === f.value).map(f => f.id)).size;
  return left ? { label: 'Made up, changed by you', rest: `${left} of these results ${left === 1 ? 'is' : 'are'} still made up.` } : null;
}
/** The patient of the score pages, if this tab has one: the strip keeps it under toolkit_patient. */
function fromStrip() {
  try {
    const s = JSON.parse(sessionStorage.getItem('toolkit_patient') || 'null'), v = D.fields.filter(f => s?.typed?.[f.id]);
    if (!v.length) return null;
    const line = [...v.map(f => `${D.labs.find(l => l.id === f.lab).abbr} ${s.typed[f.id]}`), (s.typed.sex || '').toLowerCase()].join(', ');
    const r = readResults(line, names), label = s.madeUp && D.madeUp.find(m => m.id === s.madeUp);
    return r.found.length ? { r, made: label ? madeSay(label, s.typed, s.own) : null } : null;
  } catch { return null; }
}

/* Cards: the systems on the screen, or one lab's causes */
const cards = $('#cards'), FOOT = 'seansooch.dev/lab-values. Educational reference, not a substitute for clinical judgment.';
const labCards = () => setCards(cards, D.cards.filter(c => $(`tbody[data-sys="${c.id}"]:not([hidden])`)).map(c => ({ ...c, foot: FOOT })));
const causeCards = d => setCards(cards, ['low', 'high'].map(side => ({ name: `${d.name}, ${side}`, for: `${d[side].heading}. Range: ${d.normalRange}`, foot: FOOT, note: d.review.join(' '),
  rows: d[side].groups.flatMap(g => [[g.label], ...g.causes.map(c => [`${c.dx}: ${c.hook}`, '', true])]) })));
let ready = false;                                                    // true while a button has already chosen the cards
addEventListener('beforeprint', () => { if (D && !ready) labCards(); }); addEventListener('afterprint', () => { ready = false; });

/* An address of a row opens it: #metabolic-na, #metabolic-na/low, #lymph. A third part marks one cause: #metabolic-na/low/siadh */
function go() {
  const [id, side, dx] = asked().split('/'), tr = id ? rowOf(id) : null;
  if (!tr?.classList.contains('lab')) return;
  if (tr.hidden || searching) { if (searching) box.value = ''; only = 'all'; read(); }      // typed results stay: only a search in words gives way
  const btn = $('[data-causes]', tr);
  if (btn && D) { if (btn.getAttribute('aria-expanded') !== 'true' || side) open(btn, WORD[side] && side); }
  rows.forEach(r => r.classList.toggle('is-here', r === tr));
  tr.scrollIntoView({ block: 'start' });
  $$('.causes .is-here').forEach(x => x.classList.remove('is-here'));
  const cause = dx && WORD[side] && $$(`.cz--${side} dt`, tr.nextElementSibling || tr).find(t => slug(t.textContent) === dx)?.parentElement;
  if (cause) { cause.classList.add('is-here'); if (cause.getBoundingClientRect().bottom > innerHeight - 20) cause.scrollIntoView({ block: 'center' }); }
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.only) { only = b.dataset.only; if (searching) box.value = ''; read(); const top = $('.bar-top'); if (top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' }); }
  else if (!D && (b.dataset.causes || b.id === 'try' || b.id === 'print')) tell.textContent = 'The causes and the cards did not load. Check the connection and reload the page.';
  else if (b.dataset.causes) open(b);
  else if (b.dataset.res) {
    const li = b.closest('li'), was = li.nextElementSibling?.classList.contains('res-open');
    if (was) li.nextElementSibling.remove(); else li.insertAdjacentHTML('afterend', `<li class="res-open">${causesHTML(D.causes.find(x => x.id === b.dataset.res), b.dataset.at, '', D.labs.find(l => l.id === li.dataset.id).review)}</li>`);
    b.setAttribute('aria-expanded', !was); b.firstChild.data = was ? 'All causes' : 'Close';
  } else if (b.dataset.side) {
    const at = b.closest('.cz-box'); at.dataset.show = b.dataset.side;
    $$('[data-side]', at).forEach(x => x.setAttribute('aria-pressed', x === b));
  } else if (b.dataset.print) { causeCards(D.causes.find(x => x.id === b.dataset.print)); ready = true; print(); }
  else if (b.id === 'print') print();
  else if (b.id === 'try') { made = D.madeUp[(D.madeUp.indexOf(made) + 1) % D.madeUp.length]; box.value = made.text; read(); }
  else if (b.id === 'clear') { box.value = ''; made = null; read(); box.focus(); }
});
box.addEventListener('input', read);
addEventListener('hashchange', go);
mountFind($('#find'), () => fetch('/toolkit/search.json').then(r => r.json()));

try {
  D = await fetch('/lab-values/labs.json').then(r => { if (!r.ok) throw r; return r.json(); });
  names = namesOf(D.labs, D.fields);
} catch { tell.textContent = 'The ranges are here, but the causes did not load. Check the connection and reload the page.'; }
if (D) {
  try { const s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (s && typeof s.text === 'string' && !box.value) { box.value = s.text; made = D.madeUp.find(m => m.label === s.made) || null; } } catch { /* start blank */ }
  read(); go();
}
document.documentElement.dataset.ready = '';
