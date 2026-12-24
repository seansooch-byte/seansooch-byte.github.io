// /antibiotic-coverage/. The grid is in the page already; this marks the chosen organisms, sorts the drugs and lays two together.
// Without drugs.json the grid and the search still work, and the page says that choosing does not.
import { asked, say, esc, mountFind, setCards } from '/toolkit/range.js?v=01ae847882';
import { worst, together, groups, headOf, shortOf, pairs, sayPairs, listOf, answer } from './read.js?v=f00112d649';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
mountFind($('#find'), () => fetch('/toolkit/search.json').then(r => r.json()));
const D = await fetch('/antibiotic-coverage/drugs.json').then(r => { if (!r.ok) throw r; return r.json(); }).catch(() => null);
const word = Object.fromEntries((D?.levels || []).map(l => [l.value, l.label]));
const grid = $('#grid'), both = $('#both'), name = k => D.organisms.find(o => o.key === k).name;
let wanted = [], pair = [];

const gaps = cov => wanted.filter(k => cov[k] === 0).map(name);

function draw() {
  const said = listOf(wanted.map(name));
  $('#answer').textContent = answer(D.drugs, D.organisms, wanted);
  // no single drug does it: what does, from the cells below and nothing else
  const alone = wanted.length < 2 || D.drugs.some(d => worst(d.cov, wanted) === 2), lines = sayPairs(pairs(D.drugs, wanted)), say2 = $('#pairs');
  say2.hidden = alone;
  say2.innerHTML = alone ? '' : (lines.length ? `<p><b>Together:</b> ${lines.map(say).join('.</p><p><b>Or:</b> ')}.</p>` : '<p>No two drugs here cover all of them reliably.</p>')
    + '<p class="pairs-say">Read from the cells below. It says nothing about dose, site, allergy or interaction.</p>';
  $('#clear').hidden = !wanted.length && !pair.length;
  $$('[data-want]').forEach(b => b.setAttribute('aria-pressed', wanted.includes(b.dataset.want)));
  grid.classList.toggle('is-asked', !!wanted.length);
  $$('[data-o]', grid).forEach(c => c.classList.toggle('on', wanted.includes(c.dataset.o)));
  $$('.cells-group', grid).forEach(x => x.remove());
  if (!wanted.length) D.drugs.forEach(d => grid.append(document.getElementById(d.id)));
  else for (const g of groups(D.drugs, wanted)) {
    if (!g.drugs.length) continue;
    grid.insertAdjacentHTML('beforeend', `<tbody role="rowgroup" class="cells-group"><tr role="row"><th role="rowheader" colspan="10" scope="rowgroup">${say(headOf(g, wanted.map(name)))}</th></tr></tbody>`);
    g.drugs.forEach(d => grid.append(document.getElementById(d.id)));
  }
  for (const d of D.drugs) {
    const th = $(`#${CSS.escape(d.id)} th`), gap = wanted.length > 1 ? shortOf(d.cov, wanted, name) : '';
    $('.gap', th)?.remove();
    if (gap) th.insertAdjacentHTML('beforeend', `<em class="gap">${say(gap)}</em>`);
  }
  $$('[data-add]').forEach(b => { const on = pair.includes(b.dataset.add); b.setAttribute('aria-pressed', on); b.firstChild.data = on ? 'Combined' : 'Combine'; });
  both.hidden = !pair.length;
  if (pair.length) {
    const list = pair.map(id => D.drugs.find(d => d.id === id)), cov = together(list), gap = gaps(cov), w = worst(cov, wanted);
    const verdict = list.length < 2 ? 'Choose a second drug' : !wanted.length ? 'Together, the better of them for each organism' : w === 2 ? `Together, reliable for ${said}` : w === 1 ? 'Together, partial or variable for at least one' : `Together, still no ${gap.join(', no ')}`;
    both.innerHTML = `<tr role="row"><th role="rowheader" scope="row">${say(listOf(list.map(d => d.name)))}<span>${say(verdict)}</span></th>${D.organisms.map(o => `<td role="cell" class="cell cell--${cov[o.key]}${wanted.includes(o.key) ? ' on' : ''}" data-o="${o.key}"><i></i><span class="sr">${word[cov[o.key]]}</span></td>`).join('')}<td role="cell" class="add"><button class="link" type="button" data-drop>Remove</button></td></tr>`;
  }
}

/* An address can hold organisms or a drug: #mrsa, #mrsa+pseudo, #vancomycin */
function go() {
  const at = asked(), keys = D ? at.split('+').filter(k => D.organisms.some(o => o.key === k)) : [], rows = $$('.drug');
  if (keys.length) wanted = D.organisms.map(o => o.key).filter(k => keys.includes(k));
  if (D) draw(); else lost();
  if (keys.length) scrollTo(0, 0);                                      // the choice and its answer are at the top; an old place further down is not
  rows.forEach(b => b.classList.toggle('is-here', b.id === at));
  if (!keys.length) rows.find(b => b.id === at)?.scrollIntoView({ block: 'center' });
}
const lost = () => { $('#answer').textContent = 'The grid is here, but choosing did not load. Check the connection and reload the page.'; };
const write = () => history.replaceState(null, '', wanted.length ? `#${wanted.join('+')}` : location.pathname);

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (!D) { if (b.dataset.want || b.dataset.add || b.id === 'print') lost(); return; }
  const flip = (list, x) => (list.includes(x) ? list.filter(y => y !== x) : [...list, x]);
  if (b.dataset.want) { const next = flip(wanted, b.dataset.want); wanted = D.organisms.map(o => o.key).filter(k => next.includes(k)); write(); draw(); }
  else if (b.dataset.add) { pair = flip(pair, b.dataset.add); draw(); }
  else if ('drop' in b.dataset) { pair = []; draw(); }
  else if (b.id === 'clear') { wanted = []; pair = []; write(); draw(); $('[data-want]').focus(); }
  else if (b.id === 'print') print();
});
addEventListener('hashchange', go);

/* Two cards: the whole grid, and the same by organism in words */
const foot = 'seansooch.dev/antibiotic-coverage. Educational reference, not a substitute for clinical judgment.';
const FLAGGED = 'Some cells are under review. Check your local antibiogram and current guidelines.';
function cards() {
  if (!D) return;
  setCards($('#cards'), [{ name: 'Coverage by organism', for: 'Reliable first, then partial or variable', foot, note: D.review.join(' '),
    rows: D.organisms.flatMap(o => [[o.name], ...[2, 1].map(l => [l, D.drugs.filter(d => d.cov[o.key] === l).map(d => d.name)]).filter(x => x[1].length).map(([l, n]) => [`${l === 2 ? 'Reliable' : 'Partial'}: ${n.join(', ')}`, '', true])]) }]);
  $('#cards').insertAdjacentHTML('afterbegin', `<article class="card card--grid"><h3>Antibiotic coverage</h3><p class="card-for">Full block: reliable. Half: partial or variable. Line: none.</p><table><thead><tr><th></th>${D.organisms.map(o => `<th><span>${esc(D.tiny[o.key])}</span></th>`).join('')}</tr></thead><tbody>${
    D.drugs.map(d => `<tr><th>${say(d.name)}</th>${D.organisms.map(o => `<td class="cell cell--${d.cov[o.key]}"><i></i></td>`).join('')}</tr>`).join('')}</tbody></table><div class="card-foot"><p class="card-note">${FLAGGED}</p>${foot}</div></article>`);
}
document.fonts.ready.then(cards); addEventListener('beforeprint', cards);
go();
document.documentElement.dataset.ready = '';
