// /differentials/. Every complaint is in the page already; this shows the one in the address and closes its scores with the patient.
// Addresses: #fever, and #fever/sepsis for one diagnosis under it.
import { asked, mountFind, mountPicker, setCards, setRow, madeSay, madeHTML } from '/toolkit/range.js?v=01ae847882';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const all = $$('.ddx'), names = $('#names');

function show() {
  const [id, dx] = asked().split('/'), now = all.find(a => a.id === id) || all[0];
  all.forEach(a => a.classList.toggle('is-on', a === now));
  $$('a', names).forEach(a => { if (a.hash === `#${now.id}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  $('#pick').textContent = $('h2', now).textContent;
  document.title = `${$('h2', now).textContent} | Differentials | Sean Sooch`;
  $$('.is-here').forEach(x => x.classList.remove('is-here'));
  const li = dx && document.getElementById(`${now.id}/${dx}`);
  if (id === now.id) scrollTo(0, 0);
  if (li) { li.classList.add('is-here'); if (li.getBoundingClientRect().bottom > innerHeight - 60) li.scrollIntoView({ block: 'center' }); }
}
addEventListener('hashchange', show); show();
mountPicker($('#pick'), names, `${all.length} complaints`);
mountFind($('#find'), () => fetch('/toolkit/search.json').then(r => r.json()));

/* Cards: this complaint, or all of them */
let D = null, every = false;
const load = fetch('/differentials/cards.json').then(r => r.json()).then(x => { D = x; }).catch(() => {});
const cards = () => { if (D) setCards($('#cards'), D.cards.filter(c => every || c.id === $('.ddx.is-on').id).map(c => ({ ...c, foot: 'seansooch.dev/differentials. Educational reference, not a substitute for clinical judgment.' }))); };
addEventListener('beforeprint', cards); addEventListener('afterprint', () => { every = false; });
document.addEventListener('click', async e => { const b = e.target.closest('[data-print]'); if (b) { every = b.dataset.print === 'all'; await load; print(); } });
document.documentElement.dataset.ready = '';

/* A patient entered on the score pages closes the bars here too. Without one nothing more is loaded. */
const stored = k => { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { return null; } };
async function patient() {
  const s = stored('toolkit_patient'), answers = stored('toolkit_answers') || {};
  if (!Object.keys(s?.typed || {}).length && !Object.keys(answers).length) return;
  const [{ evaluate, readStrip }, { scores, strip }] = await Promise.all([import('/toolkit/engine.js?v=a62f35cba2'), import('/toolkit/scores.js?v=52d92f99a8')]);
  const { values } = readStrip(strip.fields, s?.typed || {}), made = strip.madeUp.find(m => m.id === s?.madeUp);
  for (const row of $$('.wall .row')) { const x = scores.find(y => y.id === row.dataset.id); setRow(row, x, evaluate(x, values, answers[x.id] || {})); }
  $$('.ddx-who').forEach(p => { p.hidden = false; p.innerHTML = made ? madeHTML(madeSay(made, s.typed, s.own)) : 'With the patient you entered. <a href="/toolkit/">Change it</a>'; });
}
patient().catch(() => { /* the bars stay as they are: every result still possible */ });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
