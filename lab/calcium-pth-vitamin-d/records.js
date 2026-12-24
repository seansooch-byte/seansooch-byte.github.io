// Lesson 23 kept its own record before it joined the kit. This reads it once, so nobody loses an answer.
//
// Expected behaviour:
//   - The old key, lab:calcium-pth-vitamin-d:v1, held { predictions: { kind: { pick } | 'skip' }, quiz: { id: pick } }. Each
//     answer to a question that is still asked goes into the reader's record as the kit writes it: right or wrong against
//     today's plan, and the choice itself, so the question reopens as it was left. Those questions keep their choices in order.
//   - The compare step asks a new question, so the answer to its old one is left behind.
//   - An answer already in the kit's record wins. Anything unreadable is skipped. The old key is left where it is.
import { lessonRecord, updateLesson } from '/lab/kit/progress.js';
const OLD = 'lab:calcium-pth-vitamin-d:v1', SLUG = 'calcium-pth-vitamin-d', ASKED_ANEW = ['compare'];
const isMap = x => !!x && typeof x === 'object' && !Array.isArray(x);

export function fromOldRecord(old, plan, l) {
  if (!isMap(old)) return l;
  l.picks = { ...(l.picks || {}) }; l.checks = { ...(l.checks || {}) }; l.quiz = { ...(l.quiz || {}) };
  const right = (q, i) => Number.isInteger(i) && i >= 0 && i < q.choices.length;
  for (const [kind, p] of Object.entries(isMap(old.predictions) ? old.predictions : {})) {
    const c = plan.checks[kind];
    if (!c || ASKED_ANEW.includes(kind) || l.checks[kind] !== undefined) continue;
    if (p === 'skip') l.checks[kind] = 'skip';
    else if (right(c, p?.pick)) { l.checks[kind] = p.pick === c.answer; l.picks[`check:${kind}`] = p.pick; }
  }
  for (const [id, i] of Object.entries(isMap(old.quiz) ? old.quiz : {})) {
    const q = plan.quiz.find(x => x.id === id);
    if (!q || l.quiz[id] !== undefined || !right(q, i)) continue;
    l.quiz[id] = i === q.answer; l.picks[`quiz:${id}`] = i;
  }
  return l;
}

export async function carryOver() {
  let raw = null;
  try { raw = localStorage.getItem(OLD); } catch { return; }
  if (!raw || lessonRecord(SLUG).carried) return;
  try {
    const old = JSON.parse(raw), plan = await (await fetch('./plan.json')).json();
    updateLesson(SLUG, l => { fromOldRecord(old, plan, l); l.carried = true; });
  } catch { /* unreadable, or the plan did not load: try again next visit */ }
}
