// /tccc/. Every phase is in the page already; this shows the chosen one and prints the cards.
import { asked, mountFind, setCards } from '/toolkit/range.js?v=01ae847882';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const phases = $$('.tc-phase');

/* Addresses: #cuf, #tfc-m, #ketamine */
function show(id, jump) {
  const at = id && document.getElementById(id), phase = at && (phases.includes(at) ? at : at.closest('.tc-phase'));
  if (phase) {
    phases.forEach(p => p.classList.toggle('is-on', p === phase));
    $$('.phase').forEach(a => { if (a.hash === `#${phase.id}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  $$('.is-here').forEach(x => x.classList.remove('is-here'));
  if (at && at !== phase) at.classList.add('is-here');
  if (at && at !== phase && jump) at.scrollIntoView({ block: 'start' });
}
$('.phases').addEventListener('click', e => {                          // the phases change in place, without a jump
  const a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); history.pushState(null, '', a.hash); show(a.hash.slice(1), false);
});
addEventListener('hashchange', () => show(asked() || 'tfc', true));       // Back, Forward, and a row chosen in search, even the one already here
show(asked(), true);

let D = null, want = null;
const load = fetch('/tccc/cards.json').then(r => r.json()).then(x => { D = x; }).catch(() => {});
const cards = () => { if (D) setCards($('#cards'), D.cards.filter(c => want === 'all' || c.id === (want || $('.tc-phase.is-on').id) || (!want && c.id === 'doses')).map(c => ({ ...c, foot: 'seansooch.dev/tccc. Educational reference, not a substitute for clinical judgment.' }))); };
addEventListener('beforeprint', cards); addEventListener('afterprint', () => { want = null; });
document.addEventListener('click', async e => { const b = e.target.closest('[data-print]'); if (b) { want = b.dataset.print; await load; print(); } });
mountFind($('#find'), () => fetch('/toolkit/search.json').then(r => r.json()));
document.documentElement.dataset.ready = '';
