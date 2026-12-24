// What one tab knows about one patient. The strip keeps its own boxes (range.js, "toolkit_patient"); this keeps the answers given
// on the score page, so the wall on the hub shows them too. Served at /toolkit/patient.js. Nothing here leaves the browser.
import { mountStrip } from './range.js?v=01ae847882';
import { readStrip } from './engine.js?v=a62f35cba2';

const KEY = 'toolkit_answers';
let all = {};
try { const x = JSON.parse(sessionStorage.getItem(KEY)); if (x && typeof x === 'object' && !Array.isArray(x)) all = x; } catch { /* off or not ours: start blank */ }
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(all)); } catch { /* the page still works */ } };

export const answers = {
  /** every answer; with a value, all of them at once */
  all(value) { if (value) { all = { ...value }; keep(); } return all; },
  of: id => all[id] || {},
  /** value undefined takes the answer back */
  set(id, question, value) { const mine = { ...all[id] }; if (value === undefined) delete mine[question]; else mine[question] = value; this.put(id, mine); },
  put(id, mine) { all = { ...all }; if (Object.keys(mine).length) all[id] = mine; else delete all[id]; keep(); },
};

/** The strip, and one rule about it: another patient ("Clear", "Try another") never inherits the last one's answers.
 *  A made-up patient brings a made-up history of its own, in the same shape as answers given by hand. When the strip stops being that patient, because the
 *  reader changed every box or took out what was made up, the invented answers go and the reader's own stay. */
export function mountPatient(host, strip, onChange) {
  let next = false, last = null;
  // before the strip's own listener, so that its redraw already finds the answers of the next patient
  host.addEventListener('click', e => { next = /^(try|clear)$/.test(e.target.closest('[data-do]')?.dataset.do); });
  mountStrip(host, { strip, read: readStrip, onChange(values, made, changed) {
    if (next) answers.all(made?.answers || {}); else if (last && !made) answers.all(without(all, last.answers));
    next = false; last = made; onChange(values, made, changed);
  } });
  // Back from a score: the browser may show the old page from memory, with bars from before
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
}
/** Answers less the invented ones. An answer the reader gave in place of an invented one differs from it, and stays. */
export function without(given, invented) {
  const mine = Object.entries(given).map(([id, a]) => [id, Object.fromEntries(Object.entries(a).filter(([q, v]) => invented[id]?.[q] !== v))]);
  return Object.fromEntries(mine.filter(([, a]) => Object.keys(a).length));
}
