// What one drug, or two or more laid together, does against the organisms a reader chose. Served as /antibiotic-coverage/read.js.
// It only compares the levels printed in the grid: 2 reliable, 1 partial or variable, 0 none. It recommends nothing.

/** The weakest level over the chosen organisms: a drug is only as good as its worst gap. null when nothing is chosen. */
export const worst = (cov, wanted) => (wanted.length ? Math.min(...wanted.map(k => cov[k])) : null);
/** Several drugs together: for each organism the better of them. */
export const together = drugs => Object.fromEntries(Object.keys(drugs[0].cov).map(k => [k, Math.max(...drugs.map(d => d.cov[k]))]));
const count = (cov, wanted, least) => wanted.filter(k => cov[k] >= least).length;
/** The drugs in groups, best first: reliable for all, partial for at least one, and then, where a gap is left, by how many of the chosen
 *  organisms are covered at all (some). Inside a group the more reliable stands first; equals keep the order of the grid. */
export function groups(drugs, wanted) {
  const at = level => drugs.filter(d => worst(d.cov, wanted) === level), gap = at(0).sort((a, b) => count(b.cov, wanted, 2) - count(a.cov, wanted, 2));
  const split = wanted.map((_, i) => wanted.length - 1 - i).map(some => ({ level: 0, some, drugs: gap.filter(d => count(d.cov, wanted, 1) === some) }));
  return [{ level: 2, drugs: at(2) }, { level: 1, drugs: at(1) }, ...split];
}
export const listOf = (names, word = 'and') => (names.length < 3 ? names.join(` ${word} `) : `${names.slice(0, -1).join(', ')} ${word} ${names.at(-1)}`);
const WORD = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
/** What a group has in common. names: the chosen organisms. */
export function headOf({ level, some }, names) {
  const n = names.length, said = listOf(names);
  if (level === 2) return `Reliable against ${said}`;
  if (level === 1) return n > 1 ? 'Partial or variable for at least one of them' : `Partial or variable against ${said}`;
  return n === 1 ? `No meaningful coverage of ${said}` : n === 2 && !some ? 'Covers neither' : `Covers ${WORD[some]} of the ${WORD[n]}`;
}
/** Where one drug falls short of the choice: "Partial MRSA, no Pseudomonas". Empty when it does not. */
export function shortOf(cov, wanted, name) {
  const at = level => wanted.filter(k => cov[k] === level).map(name), some = at(1), none = at(0);
  const said = [some.length && `partial ${listOf(some)}`, none.length && `no ${none.join(', no ')}`].filter(Boolean).join(', ');
  return said && said[0].toUpperCase() + said.slice(1);
}
/** When no single drug is reliable for every chosen organism: every two that are, by the same cells, as [these, with any of those]. */
export function pairs(drugs, wanted) {
  if (!wanted.length || drugs.some(d => worst(d.cov, wanted) === 2)) return [];
  const mates = new Map(drugs.map(a => [a, drugs.filter(b => b !== a && worst(together([a, b]), wanted) === 2)])), key = a => mates.get(a).map(d => d.id).join(), done = new Set(), out = [];
  for (const a of drugs) {
    if (done.has(a) || !mates.get(a).length) continue;
    const like = drugs.filter(b => key(b) === key(a)), with_ = mates.get(a).filter(b => !done.has(b));
    like.forEach(b => done.add(b));
    if (with_.length) out.push(like.length <= with_.length ? [like, with_] : [with_, like]);
  }
  return out;
}
export const sayPairs = list => list.map(p => p.map(side => listOf(side.map(d => d.name), 'or')).join(' with '));
const COUNT = [, , , , 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen'];

/** One sentence that answers the question asked by the choice. */
export function answer(drugs, organisms, wanted) {
  if (!wanted.length) return `${drugs.length} antibiotics, ${organisms.length} kinds of organism`;
  const names = listOf(organisms.filter(o => wanted.includes(o.key)).map(o => o.name)), good = groups(drugs, wanted)[0].drugs.map(d => d.name), n = good.length;
  if (!n) return `No single drug here reliably covers ${names}`;
  return n < 4 ? `${listOf(good)} reliably cover${n === 1 ? 's' : ''} ${names}` : `${COUNT[n] || n} drugs here reliably cover ${names}`;
}
