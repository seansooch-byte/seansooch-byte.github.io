// Closing Range: a score is a range until every question is answered.
//
//   const strip = readStrip(stripData.fields, { age: '71', hr: '112' }).values
//   const r = evaluate(score, strip, { confusion: true })
//   r.range    [lowest, highest] total that the open questions still allow, exactly
//   r.value    the total, and r.verdict its band: both null until r.closed
//
// No page code, no dates, no network. Shapes are in ../DATA.md.

const YES = 1, MAYBE = 0, NO = -1
const COMPARE = {
  '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '=': (a, b) => a === b,
}

// A rule against a strip that may be half empty: yes, no, or not known yet.
export function truth(rule, strip, unasked = MAYBE) {
  const [op, a, b] = rule
  if (op === 'and') return Math.min(...rule.slice(1).map(r => truth(r, strip, unasked)))
  if (op === 'or') return Math.max(...rule.slice(1).map(r => truth(r, strip, unasked)))
  if (op === 'not') return 0 - truth(a, strip, unasked)
  if (op === 'ask') return unasked
  const v = strip[op]
  return v === undefined || v === null ? MAYBE : COMPARE[a](v, b) ? YES : NO
}

const parts = rule => !rule ? [] : rule[0] === 'not' ? parts(rule[1])
  : rule[0] === 'and' || rule[0] === 'or' ? rule.slice(1).flatMap(parts) : [rule]
const unique = list => [...new Set(list)]
const step = n => Math.round(n * 1000) / 1000
const known = v => v !== undefined && v !== null

export function optionsOf(q) {
  if (q.kind !== 'yesno') return q.options || []
  return [
    { id: 'yes', label: 'Yes', pts: q.pts, ...(q.when && { when: q.when }) },
    { id: 'no', label: 'No', pts: 0, ...(q.when && { when: ['not', q.when] }) },
  ]
}

// Strip fields that can bear on a question.
export function fieldsOf(q) {
  if (q.kind === 'number') return q.less ? [q.field, q.less[0]] : [q.field]
  return unique(optionsOf(q).flatMap(o => parts(o.when)).map(r => r[0]).filter(f => f !== 'ask'))
}

// Strip fields that can bear on a score: on one of its questions, or on its total (a GCS is charted as one number).
export const feeds = score => unique([...(score.total ? [score.total] : []), ...score.questions.flatMap(fieldsOf)])

// Which choices the strip still allows.
function narrow(q, strip) {
  const options = optionsOf(q)
  const all = { left: options.map(o => o.id), note: null }
  if (!options.some(o => o.when)) return all
  const verdicts = options.map(o => o.when ? truth(o.when, strip) : MAYBE)
  const may = new Set(options.filter((o, i) => verdicts[i] !== NO).map(o => o.id))
  let note = null
  if (options.every(o => o.when && truth(o.when, strip, NO) === NO)) {
    // The value sits on no printed row: 40 when the rows say "<40" and "41–50". Both neighbours stay possible.
    const sides = neighbours(options, strip)
    if (!sides) return { ...all, note: 'outside' }
    sides.forEach(id => may.add(id))
    note = 'between'
  } else if (!q.worst && verdicts.filter(v => v === YES).length > 1) note = 'two rows'
  let left = options.filter(o => may.has(o.id))
  if (q.worst) {
    const sure = options.filter((o, i) => verdicts[i] === YES).map(o => o.pts)
    if (sure.length) left = left.filter(o => o.pts >= Math.max(...sure))
  }
  return left.length ? { left: left.map(o => o.id), note } : all
}

function neighbours(options, strip) {
  const marks = options.flatMap(o => parts(o.when)).filter(r => typeof r[2] === 'number' && known(strip[r[0]]))
  const field = marks.length && marks[0][0]
  if (!field) return null
  const v = strip[field], edges = unique(marks.map(r => r[2])).sort((a, b) => a - b)
  const at = x => options.filter(o => truth(o.when, { ...strip, [field]: x }, NO) === YES).map(o => o.id)
  const below = edges.filter(e => e <= v).pop(), above = edges.find(e => e > v)
  if (below === undefined || above === undefined) return null
  const lower = at(below - 1e-6), upper = at(above + 1e-6)
  return lower.length && upper.length ? [...lower, ...upper] : null
}

const inside = (n, [lo, hi]) => typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi

function numberState(q, strip, given) {
  let values = null, by = null
  if (inside(given, q.limits)) { values = [given]; by = 'hand' }
  const v = strip[q.field]
  let fromStrip = null
  if (known(v)) {
    fromStrip = [v]
    if (q.less) {
      const [field, is, n] = q.less, other = strip[field]
      fromStrip = !known(other) ? [v - n, v] : other === is ? [v - n] : [v]
    }
    fromStrip = fromStrip.every(x => inside(x, q.limits)) ? fromStrip : null
  }
  const conflict = Boolean(values && fromStrip && !fromStrip.includes(values[0]))
  if (!values && fromStrip) { values = fromStrip; by = 'strip' }
  let points = null, left = optionsOf(q).map(o => o.id), note = null
  if (q.points === 'value') points = values || wholeNumbers(q.limits)
  else if (q.options) {
    if (values) ({ left, note } = narrow(q, { [q.field]: values[0] }))
    points = q.options.filter(o => left.includes(o.id)).map(o => o.pts)
  }
  const answered = Boolean(values) && (q.options ? left.length === 1 : values.length === 1)
  return { answered, by, answer: answered ? values[0] : null, values, left, points, note, conflict }
}
const wholeNumbers = ([lo, hi]) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)

// One question: what is known, who said so, and what is still possible.
function stateOf(q, strip, given) {
  const fields = fieldsOf(q)
  let s
  if (q.kind === 'number') s = numberState(q, strip, given)
  else {
    const options = optionsOf(q)
    const hand = q.kind === 'yesno' ? (given === true ? 'yes' : given === false ? 'no' : null)
      : options.some(o => o.id === given) ? given : null
    const fed = narrow(q, strip)
    const left = hand ? [hand] : fed.left
    const answered = left.length === 1
    s = {
      answered, by: hand ? 'hand' : fed.left.length < options.length ? 'strip' : null,
      answer: !answered ? null : q.kind === 'yesno' ? left[0] === 'yes' : left[0],
      left, points: options.filter(o => left.includes(o.id)).map(o => o.pts),
      note: hand ? null : fed.note, conflict: Boolean(hand && !fed.left.includes(hand)),
    }
  }
  return {
    id: q.id, status: s.answered ? 'answered' : 'open', by: s.by, answer: s.answer, left: s.left,
    range: s.points && [Math.min(...s.points), Math.max(...s.points)],
    note: s.note, conflict: s.conflict,
    needs: s.answered ? [] : fields.filter(f => !known(strip[f])),
    asks: s.answered ? [] : unique(optionsOf(q).flatMap(o => parts(o.when)).filter(r => r[0] === 'ask').map(r => r[1])),
    points: s.points, values: s.values,
  }
}

// Every total the open questions still allow. Exact, because the questions of a score do not depend on each other.
const TOTALS = {
  sum: (score, states) => {
    let totals = [0]
    for (const s of states) totals = unique(totals.flatMap(t => unique(s.points).map(p => step(t + p))))
    return totals
  },
  // Rises with each of its inputs, so the ends come from the ends.
  meld: (score, states) => {
    const at = Object.fromEntries(score.questions.map((q, i) => [q.id, { q, s: states[i] }]))
    const end = (id, i) => at[id].s.values ? at[id].s.values[0] : at[id].q.limits[i]
    const dialysis = at.dialysis.s.left
    const lo = meld(end('bili', 0), end('inr', 0), end('cr', 0), !dialysis.includes('no'))
    const hi = meld(end('bili', 1), end('inr', 1), end('cr', 1), dialysis.includes('yes'))
    return wholeNumbers([lo, hi])
  },
  grid: (score, states) => {
    let cells = [score.grid]
    score.questions.forEach((q, i) => {
      const rows = q.options.map((o, n) => n).filter(n => states[i].left.includes(q.options[n].id))
      cells = cells.flatMap(c => rows.map(n => c[n]))
    })
    return unique(cells)
  },
}

// Carried over from the old page line for line.
export function meld(bili, inr, cr, dialysis) {
  bili = Math.max(bili || 1, 1); inr = Math.max(inr || 1, 1); cr = Math.max(cr || 1, 1)
  if (dialysis || cr > 4) cr = 4
  const m = Math.round(3.78 * Math.log(bili) + 11.2 * Math.log(inr) + 9.57 * Math.log(cr) + 6.43)
  return Math.max(6, Math.min(40, m))
}

export function bandAt(score, value) {
  const band = score.bands.find(b => value >= b.from && value <= b.to)
  if (!band) return null
  const { byScore, ...rest } = band
  return { ...rest, ...(byScore && byScore[value]) }
}

export function evaluate(score, strip = {}, answers = {}) {
  const states = score.questions.map(q => stateOf(q, strip, answers[q.id]))
  let totals = TOTALS[score.combine](score, states).sort((a, b) => a - b)
  let open = states.filter(s => s.status === 'open').map(s => s.id)
  // The strip may hold this very total. It closes the score for as long as the answers can still add up to it.
  // Once they cannot, the answers count and the clash is reported, as it is for a single question.
  let given = null
  if (score.total && known(strip[score.total])) {
    const value = strip[score.total], fits = totals.includes(value)
    given = { value, used: fits && open.length > 0, clash: !fits, missing: open }
    if (given.used) { totals = [value]; open = [] }
  }
  const closed = open.length === 0
  const value = closed ? totals[0] : null
  return {
    id: score.id, closed, range: [totals[0], totals[totals.length - 1]], value,
    verdict: closed ? bandAt(score, value) : null,
    open, answered: states.filter(s => s.status === 'answered').length, total: states.length,
    ...(given && { given }),
    questions: states.map(({ points, values, ...s }) => s),
    totals,
    bands: score.bands.map(b => totals.some(t => t >= b.from && t <= b.to)),
  }
}

export const evaluateAll = (scores, strip = {}, answers = {}) =>
  scores.map(s => evaluate(s, strip, answers[s.id]))

// Turns what was typed into numbers. Anything that cannot be a real reading is left out and named, never guessed at.
// doubts: readings that are used as typed, but are more often seen in another unit.
export function readStrip(fields, typed) {
  const values = {}, problems = [], doubts = []
  for (const f of fields) {
    const raw = typed[f.id]
    if (raw === undefined || raw === null || String(raw).trim() === '') continue
    if (f.choices) {
      if (f.choices.some(c => c[0] === raw)) values[f.id] = raw
      else problems.push({ field: f.id, message: `${f.label}: not a choice` })
      continue
    }
    const text = String(raw).trim().replace(/^(\d+),(\d{1,2})$/, '$1.$2')
    const n = /^\d*\.?\d+$|^\d+\.$/.test(text) ? Number(text) : NaN
    if (!Number.isFinite(n)) problems.push({ field: f.id, message: `${f.label}: a number, please` })
    else if (n < f.min || n > f.max) problems.push({ field: f.id, message: `${f.label}: ${text} is outside ${f.min} to ${f.max}${f.unit ? ` ${f.unit}` : ''}${n > 0 && n < f.min && f.looks ? ` and looks like ${f.looks}` : ''}` })
    else {
      values[f.id] = f.decimals === undefined ? n : Number(n.toFixed(f.decimals))
      if (f.doubt && n > f.doubt.over) doubts.push({ field: f.id, message: `${f.label} ${text} ${f.unit} is very high. Was it in ${f.doubt.unit}?` })
    }
  }
  return { values, problems, doubts }
}

// 100.4 °F is 38.0 °C, not 38.00000000000001: the printed cut-offs carry one decimal, so the conversion does too.
export const celsius = f => Math.round((f - 32) * 50 / 9) / 10
