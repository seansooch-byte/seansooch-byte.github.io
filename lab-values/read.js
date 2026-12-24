// Reads typed lab results ("na 128, k 5.9, hgb 8.2 f") and says where each falls against the range printed on the page.
// Used by the builder and the tests in Node, and by the page, where it is served as /lab-values/read.js.
// It holds no reference range of its own: every range is read from the text of labs.json.

const flat = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u2080-\u2089]/g, c => c.charCodeAt(0) - 0x2080);
const n = s => Number(s.replace(/,/g, ''));

/** "135–145", "<0.04", ">0.6", "M 13.5–17.5 / F 12–16", "0" become [{ who, lo, hi, text }]. A missing end is null and its limit is strict:
 *  "<14" does not hold 14. Words ("Negative", "None") and "<1% pre-renal", which is a reading and not a normal range, give null. */
export function readRange(text) {
  const out = [];
  for (const part of text.replace(/\/hpf$/, '').split(' / ')) {
    const m = /^(?:([MF]) )?(?:([<>])\s*([\d.,]+)|([\d.,]+)\s*[\u2013-]\s*([\d.,]+)|(0))$/.exec(part.replace(/\s*\([^)]*\)$/, ''));
    if (!m) return null;
    const [, who = null, sign, edge, lo, hi, zero] = m;
    const [a, b] = zero ? [0, 0] : sign === '<' ? [null, n(edge)] : sign === '>' ? [n(edge), null] : [n(lo), n(hi)];
    out.push({ who, lo: a, hi: b, text: part.replace(/^[MF] /, '') });
  }
  return out;
}

export const sideOf = ({ lo, hi }, v) => (lo === null ? (v < hi ? 'in' : 'high') : hi === null ? (v > lo ? 'in' : 'low') : v < lo ? 'low' : v > hi ? 'high' : 'in');

/** Where the mark stands on a ruler whose middle, 0.3 to 0.7, is the reference range. Further out is always further from the range;
 *  the distance is squeezed so that nothing falls off the end. */
export const BAND = [0.3, 0.7];
export function placeOf(r, v) {
  const side = sideOf(r, v), [a, b] = BAND, wide = (r.lo === null ? r.hi : r.hi === null ? r.lo : r.hi - r.lo) || 1;
  const out = d => 0.28 * d / (d + 1.5);
  if (side === 'low') return a - out((r.lo - v) / wide);
  if (side === 'high') return b + out((v - r.hi) / wide);
  const t = r.lo === null ? v / r.hi : r.hi === null ? 1 - r.lo / v : r.hi === r.lo ? 0.5 : (v - r.lo) / wide;
  return a + (b - a) * t;
}

/** Typing guards, not clinical limits: outside them a number is more likely in another unit, or another test ("ca 125"), than real, so it is not placed at all.
 *  The strip has its own for the labs it asks for; these are the rest. */
const GUARD = { 'coags-d-d': [20], 'coags-fib': [20], 'metabolic-ca': [4, 25], 'metabolic-k': [1, 15], 'hematology-anc': [0, 20], 'urine-sg': [1, 1.1], tp: [1, 20], lymph: [0, 100], eos: [0, 100], 'hematology-rdw': [0, 100], 'hematology-retic': [0, 100], 'csf-neut': [0, 100], 'csf-lymph': [0, 100] };
const LOOKS = { 'coags-d-d': '\u00b5g/mL', 'coags-fib': 'g/L', 'metabolic-ca': 'mmol/L' };
/** Other names of the same test, as US laboratories print them and as people say them. A name that could be another test is not here.
 *  "total", "absolute" and "direct" also answer to their short forms, the rows in percent to "% lymphs" and "lymphs percent", and a plural to its singular. */
const WHITE = 'wbcs|wbc count|white cells|white count|white cell count|white blood cells|white blood cell count|white blood count', PERCENT = ['lymph', 'eos', 'hematology-retic', 'csf-neut', 'csf-lymph'];
const MORE = Object.fromEntries(Object.entries({
  'metabolic-na': 'na+', 'metabolic-k': 'k+', 'metabolic-cl': 'cl-', 'metabolic-hco3': 'bicarb|hco3-|co2|tco2|total co2|co2 content|carbon dioxide|total carbon dioxide|carbon dioxide content', 'metabolic-bun': 'urea nitrogen|blood urea nitrogen', 'metabolic-cr': 'creat|scr',
  'metabolic-glu': 'gluc|sugar|sugars|fingerstick glucose|fingerstick|fsbg|fsbs|accucheck|bgl', 'metabolic-ca': 'ca++|ca2+|total calcium|total ca', 'metabolic-mg': 'mag|mg++|mg2+', 'metabolic-po4': 'phos|phosphorus|po4|inorganic phosphorus|inorganic phosphate', 'metabolic-lac': 'lactic acid|lactic', 'metabolic-ag': 'gap|anion gap calc|anion gap calculated|calculated anion gap',
  'hematology-wbc': `${WHITE}|total wbc|leukocytes|leukocyte count|leucocytes`, 'hematology-hgb': 'hb|haemoglobin|total hemoglobin|total hgb', 'hematology-hct': 'crit|haematocrit|packed cell volume', 'hematology-plt': 'plts|platelet count|plt count|thrombocytes', 'hematology-mcv': 'mean corpuscular volume|mean cell volume',
  'hematology-rdw': 'rdw-cv|rdw cv|red cell distribution width|red blood cell distribution width', 'hematology-retic': 'retics|retic count|reticulocyte count', 'hematology-anc': 'absolute neutrophils|absolute neutrophil count|absolute neut|absolute neuts|neutrophil count|neut count',
  'hematology-esr': 'sed rate|sedimentation rate|erythrocyte sedimentation rate|sed rate by modified westergren', 'hematology-crp': 'c reactive protein', 'coags-pt': 'protime|pro time|pro-time', 'coags-inr': 'international normalized ratio', 'coags-ptt': 'aptt|partial thromboplastin time|activated partial thromboplastin time|activated ptt', 'coags-fib': 'fibrinogen activity', 'coags-d-d': 'ddimer|dimer|d dimer',
  'lfts-ast': 'sgot|aspartate transaminase', 'lfts-alt': 'sgpt|alanine transaminase', 'lfts-alp': 'alk phos|alk-phos|alkphos|alkp|alkaline phos|alkaline phosphatase|alk phosph|alkaline phosph', 'lfts-t-bili': 'bili|tbili|t bili|total bili|bilirubin', 'lfts-d-bili': 'dbili|d bili|direct bili|conjugated bili|conjugated bilirubin',
  'lfts-ggt': 'ggtp|gamma gt|gamma-gt|gamma glutamyl transferase|gamma-glutamyl transferase|gamma glutamyl transpeptidase|gamma-glutamyl transpeptidase', 'cardiac-trop-i': 'trop|trops|troponin|tni|ctni|cardiac troponin|cardiac troponin i', 'cardiac-hs-ctnt': 'hs trop t|hs troponin t|hstnt|hs-tnt|hs tnt|hs ctnt|high sensitivity troponin t|high-sensitivity troponin t|high sensitivity trop t',
  'cardiac-ck': 'cpk|total ck|total cpk|total creatine kinase|creatine phosphokinase', 'cardiac-ck-mb': 'ckmb|ck mb|cpk-mb|cpk mb|creatine kinase mb|creatine kinase-mb', 'cardiac-bnp': 'b-type natriuretic peptide|b type natriuretic peptide|brain natriuretic peptide', 'cardiac-nt-pbnp': 'ntprobnp|probnp|pro bnp|pro-bnp|nt probnp|nt pro bnp|nt-pro bnp|nt-pro-bnp|n-terminal probnp|n-terminal pro bnp|n-terminal pro-bnp',
  'cardiac-ldh': 'ld|lactate dehydrogenase|lactic dehydrogenase|lactic acid dehydrogenase', lymph: 'lymphs|lymph%|lymphocytes relative', eos: 'eos%|eosinophils relative', tp: 't protein|t prot|t.protein|tprot',
  'urine-sg': 'spec grav|spec gravity|sp gr', 'urine-le': 'leuk esterase', 'urine-wbc': WHITE, 'urine-rbc': 'rbcs|rbc count|red cells|red count|red cell count|red blood cells|red blood cell count', 'urine-fena': 'fractional excretion of sodium',
  'csf-op': 'lp opening pressure', 'csf-wbc': `${WHITE}|leukocytes`, 'csf-neut': 'neuts|pmns|polys|segs', 'csf-lymph': 'lymphs', 'csf-glu': 'sugar', 'csf-ratio': 'glucose ratio|csf/serum glucose ratio|csf/blood glucose ratio', 'csf-lac': 'lactic acid',
}).map(([id, list]) => [id, list.split('|')]));
const SHORT = [[/\btotal\b/, 'tot'], [/\babsolute\b/, 'abs'], [/\bdirect\b/, 'dir']];
const alike = (x, id) => [x, ...(/\w{4}s$/.test(x) && !/[uois]s$/.test(x) ? [x.slice(0, -1)] : [])].flatMap(y => [y, ...SHORT.filter(([re]) => re.test(y)).map(([re, to]) => y.replace(re, to)), ...(PERCENT.includes(id) && !/%|count/.test(y) ? [`${y} %`, `% ${y}`, `${y} percent`] : [])]);
const FLUID = { urine: ['urine', 'ua', 'urinary'], csf: ['csf'] }, WHERE = { urine: 'for urine', csf: 'for spinal fluid' }, SAID = { urine: 'Urine', csf: 'CSF' };
/** The name of a row with its fluid in it, for every place where the row stands without its table: "Urine WBC", "CSF Glucose". */
export const titleOf = l => (SAID[l.sys] && !/urine|csf/i.test(l.lab) ? `${SAID[l.sys]} ${l.lab}` : l.lab);
const PLAIN = ['urine-fena', 'csf-op', 'csf-ratio'];                       // their names leave no doubt about the fluid
const BODY = new Set([...Object.values(FLUID).flat(), ...'ascites ascitic pleural peritoneal pericardial synovial joint fluid stool fecal sweat saliva drain'.split(' ')]);
const BLOOD = ['serum', 'plasma', 'blood', 'venous'];
/** Which of two numbers of one lab is the later one, as people write it: "4.0 now 6.8", "6.8, was 4.0". These words speak of the number behind them. */
const LATER = '\u2192 now then to repeat repeated rpt recheck rechecked later current currently latest'.split(' '), EARLIER = '<- was from previous prev'.split(' ');
/** These can also speak of the number before them ("4.0 baseline 6.8"), so they count only after a comma, or right before a name: "baseline cr 1.0". */
const PAST = 'baseline prior initial admission'.split(' ');
/** And these stand after a comma, "today 6.8", or behind their number: "4.0 yesterday, 6.8 today". */
const DAY = { __proto__: null, today: 'later', yesterday: 'earlier', previously: 'earlier', initially: 'earlier', arrival: 'earlier' }, BEHIND = { ...DAY, now: 'later', currently: 'later', before: 'earlier', earlier: 'earlier', ago: 'earlier', __proto__: null };
/** Words that change nothing, before a name and after it. Any other word in front of a name may make it another test: "ionized ca", "urine k". */
const BOTH = [...BLOOD, ...LATER, ...EARLIER, ...PAST, ...Object.keys(BEHIND), ...'ser plas poc poct quant quantitative qn level levels result results value values is of at up down on monday tuesday wednesday thursday friday saturday sunday overnight - \u2191 \u2193'.split(' ')];
const BEFORE = new Set([...BOTH, ...'a an the my his her their our this it he she patient sex gender with has had and but are labs lab cbc bmp cmp lft lfts coags panel stat am pm morning fasting age aged old y yo y/o yr yrs year years h l hh ll high low critical normal abnormal elevated raised increased decreased feu + * & / < >  \u2022'.split(' ')]);
const AFTER = new Set([...BOTH, ...'high low h l westergren'.split(' ')]);
const OTHER = [                                                             // what the page has in place of the test that was typed
  ['metabolic-ca', /^(ionized|ionised|free|i)$/, () => 'this page has total calcium only'],
  ['lfts-t-bili', /^(indirect|unconjugated|unconj)$/, () => 'this page has total and direct bilirubin only'],
  ...['lymph', 'eos'].map(id => [id, /^(count|absolute|abs)$/, () => 'this page has the share in percent, not the count']),
  ['hematology-hgb', /^(glycated|glycosylated|a1c)$/, () => 'this page has the hemoglobin itself, not the glycated part of it'],
  ['cardiac-trop-i', /^(hs|high-sensitivity|sensitivity|high-sens)$/, n => `the high-sensitivity row on this page is troponin T. For that one type "hs-ctnt ${n}"`],
];
/** "co2" is bicarbonate in a metabolic panel and a pressure in a blood gas. Beside a gas, or with its unit, the bare name is asked about. */
const CO2 = /^(co2|carbon dioxide)$/, GAS = /^(ph|p[av]?o2|p[av]?co2|[av]bg|gas|hco3-?|bicarb(onate)?)$/, DRAWN = /^(venous|arterial|capillary)$/;

/** labs: the rows of labs.json, 66 and the decoder's three. fields: strip.json's fields, for their guards. Returns every name a reader may type, with the row it means.
 *  Urine and CSF rows only answer to a name with the fluid in it: "ph 7.2" is blood, and there is no blood pH on this page. */
export function namesOf(labs, fields = []) {
  const names = new Map(), fluid = new Map(), rows = new Map(), add = (x, id) => { if (!names.has(x)) names.set(x, id); };
  for (const l of labs) {
    const field = fields.find(f => f.lab === l.id), in_ = FLUID[l.sys], own = [...new Set([l.abbr, l.lab, l.abbr.replace(/[.\-%]/g, ''), ...(MORE[l.id] || [])].map(flat).flatMap(x => alike(x, l.id)))];
    rows.set(l.id, { id: l.id, sys: l.sys, name: titleOf(l), abbr: l.abbr, units: l.units === '/hpf' ? 'per hpf' : l.units, ranges: readRange(l.range), guard: GUARD[l.id] || (field ? [field.min, field.max] : [0]), looks: field?.looks || LOOKS[l.id], against: l.against || [] });
    for (const x of own) {
      for (const f of in_ || []) add(`${f} ${x}`, l.id);
      if (!in_ || (PLAIN.includes(l.id) && x !== 'ratio')) add(x, l.id);                  // "BUN/creatinine ratio" is no CSF result
      else if (!fluid.get(x)?.some(y => y.id === l.id)) fluid.set(x, [...(fluid.get(x) || []), { id: l.id, sys: l.sys, typed: `${l.sys} ${x}` }]);
    }
  }
  for (const l of labs) for (const x of l.also || []) if (!fluid.has(flat(x))) add(flat(x), l.id);      // the decoder's longer names: "aspartate aminotransferase"
  if (names.has('total protein')) for (const x of ['protein', 'prot']) fluid.get(x)?.unshift({ id: names.get('total protein'), typed: 'total protein' });
  return { names, fluid, rows };
}

/** One unit, however it is written. Units that give the same figure count as one: mEq/L and mmol/L (every row in mEq/L is an ion with one charge), ng/mL and \u00b5g/L. */
const UNITS = [[/^(meq|mmol)\/l$/, 'mmol/l'], [/^(mg\/dl|mg%)$/, 'mg/dl'], [/^(gm?\/dl|g%)$/, 'g/dl'], [/^gm?\/l$/, 'g/l'], [/^mg\/l$/, 'mg/l'], [/^ug\/dl$/, 'ug/dl'], [/^(ng\/ml|ug\/l)$/, 'ng/ml'], [/^(pg\/ml|ng\/l)$/, 'pg/ml'], [/^ug\/ml$/, 'ug/ml'],
  [/^[unp]mol\/l$/, 'other'], [/^(i?u|units?)\/l$/, 'u/l'], [/^(%|percent)$/, '%'], [/^(([x\u00d7*]?10[\^e*]*3|k|thou|thous|thousands?)\/(ul|mm3|cumm)|[x\u00d7*]?10[\^e*]*9\/l)$/, '103/ul'], [/^(cells?)?\/(ul|mm3|cumm)$/, '/ul'], [/^(sec|secs|seconds)$/, 'sec'], [/^fl$/, 'fl'], [/^mm\/hr?$/, 'mm/hr'], [/^\/?hpf$/, '/hpf'], [/^cmh2o$/, 'cmh2o'], [/^mmhg$/, 'mmhg'],
  // units of tests that have no row here, so that they do not stand in front of the next name: "MCH 29.1 pg MCHC", "4.1 Million/uL HEMOGLOBIN", "45 mL/min/1.73m2 BUN"
  [/^(pg|kg|cm|lbs?|bpm|ug)$/, 'other'], [/^([x\u00d7*]?10[\^e*]*\d+|[munpfk]?g|[munpfk]?mol|[mu]?i?u|units?|m?osm|meq|cells?|m|mill?ions?|copies|m?l)?\/(d?l|ml|ul|fl|mm3|cumm|hpf|lpf|hr?|min|kg|m?g)(\/173m2?)?$/, 'other']];
const unitOf = s => { const t = flat(s).replace(/[\u00b5\u03bc]|mc(?=[gl])/g, 'u').replace(/[\s.]/g, ''); return UNITS.find(([re]) => re.test(t))?.[1] || ''; };
/** "5.9", "<0.04", "8.2h", "150k", "40%", "128meq/l" as { sign, text, v, unit, wrote }, or null when the word is no number. */
function numberOf(w) {
  const m = /^([<>]?)=?(\d*\.?\d+)(.*)$/.exec(w); if (!m) return null;
  const [, sign, text, tail] = m, unit = tail === 'k' ? '103/ul' : unitOf(tail);
  return /^[hl*+\u2191\u2193]*$/.test(tail) || unit ? { sign, text, v: Number(text), unit, wrote: tail } : null;
}

/** A comma inside a number, before the words are cut at commas: "5,9" is 5.9 and "0,045" is 0.045, "150,000" is 150000. "128,k" and "128, 5" end the number. */
const commas = s => s.replace(/(?<![\d.,])0,(?=\d)/g, '0.').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(?<![\d.,])(\d{1,3}),(\d{1,2})(?=[hl*fm]?(?:$|[^a-z0-9.]|\.(?!\d))|[a-z\u03bc]{1,4}\/)/g, '$1.$2');

/** "4.0 -> 6.8", "128\u2192132", "1.6 => 2.4": the same lab again. */
const ARROW = /\s*(?:[-=~\u2013\u2014]+>+|>{2,}|[\u2192\u21d2\u27f6\u27f9\u2794\u279c\u279e\u27a1\u2b95]\ufe0f?)\s*/g, BACK = /\s*(?:<[-\u2013\u2014]+|[\u2190\u21d0\u27f5\u27f8])\s*/g;

/** The patient. "72 yo", "72-year-old", "72f", "f", "woman" say who it is and are never a result; a number in years is an age whatever word stands before it. "pt" is a patient when no number follows.
 *  One letter is a sex behind a lab, behind a bare age, or standing alone. Behind any other number it is that number's unit: "temp 101 f", "height 1.8 m". */
const SEX = { __proto__: null, f: 'F', female: 'F', woman: 'F', lady: 'F', m: 'M', male: 'M', man: 'M', gentleman: 'M' };
const YEARS = /^(?:y|yo|y\/o|y\.?o|yrs?|years?)(?:-?old)?$/, AGED = /^(\d{1,3})-?(y|yo|y\/o|y\.?o|yrs?|years?)?-?(?:old)?-?(f|m|female|male|woman|man)?$/;
const SPAN = /^(mins?|minutes?|hrs|hours?|days?|wks?|weeks?|mos?|months?)$/;                           // "2 days ago", "5 days later". "hr" is a heart rate
const TEMP = /^(t|temps?|temperature|tmax|tm|fever|febrile)$/, VITAL = /^(t|temps?|temperature|tmax|tm|fever|febrile|hr|heart|pulse|rr|resps?|bp|sbp|dbp|map|spo2|sao2|o2|sats?|wt|weight|ht|height|bmi|gcs|afib)$/;
const ofPatient = (w, i, all) => w === 'pt' && (/^(has|had|with|on|who|presents|presented|came|c\/o)$/.test(all[i + 1]) || (/^(is|was)$/.test(all[i + 1]) && /^an?$/.test(all[i + 2])) || (/^[a-z]/.test(all[i + 1] || '') && !/^(is|was|of|at)$/.test(all[i + 1]) && (/^(my|our|this|old)$/.test(all[i - 1]) || YEARS.test(all[i - 1]) || !!SEX[all[i - 1]])));

/** The text as words, "|" where a new thing starts. */
function wordsOf(text, { names, fluid }) {
  const known = x => names.has(x) || fluid.has(x);
  const cut = w => {
    if (known(w)) return [w];
    const who = AGED.exec(w), unit = /^(\d*\.\d+)([fm])$/.exec(w), m = /^([a-z][a-z.%+-]*?)([<>]?\d*\.?\d+.*)$/.exec(w);
    if (who && (who[2] || who[3])) return [who[1], who[2] && 'yo', who[3]].filter(Boolean);                          // "72yo", "72-year-old", "8f"
    if (unit) return [unit[1], unit[2]];                                                                             // "8.2f"
    const rest = m && names.has(m[1]) ? cut(m[2]) : []; return rest.length && numberOf(rest[0]) ? [m[1], ...rest] : [w];      // "k5.9"
  };
  /** "pt/inr 14/1.1", "bun/cr 40/2.1": as many numbers as names. "ast/sgot" is one name said twice. */
  const pair = (w, next = '') => {
    const labs = w.replace(/^h[/&]h$/, 'hgb/hct').split('/'), values = next.split('/').map(cut); if (labs.length < 2 || !labs.every(x => names.has(x))) return null;
    return values.length === labs.length && values.every(v => numberOf(v[0])) ? labs.flatMap((x, i) => ['|', x, ...values[i]]) : new Set(labs.map(x => names.get(x))).size === 1 ? [labs[0], ...cut(next)] : null;
  };
  const raw = commas(flat(text).replace(BACK, ' <- ').replace(ARROW, ' \u2192 ').replace(/\b(cerebro)?spinal fluid\b/g, 'csf').replace(/\ba fib\b/g, 'afib').replace(/\bhigh[- ]sens(itivity|itive)?\b/g, 'hs').replace(/([<>])=/g, (_, x) => (x === '<' ? '\u2264' : '\u2265')).replace(/([<>])\s+(?=[\d.])/g, '$1')
    .replace(/\s*(?:\u00b0|\bdeg(?:rees?)?\b\.?)\s*(?=[fc]\b)/g, ' \u00b0').replace(/\((?=\s*(?:was|from|now|baseline|prior|initial|admission|yesterday|today|previously|initially)\b)/g, ' | ').replace(/\(\s*(\d*\.?\d+)\s*(?:-|\u2013|to)\s*(\d*\.?\d+)\s*\)/g, ' $1-$2 '))      // the laboratory's own range: "(3.5 to 5.0)"
    .replace(/[,;|\n]+/g, ' | ').split(/[\s:=]+/).map(w => w.replace(/^[([~\u2248\u2191\u2193]+(?=.)|[)\].?!]+$/g, '')).filter(Boolean), words = [];
  for (let i = 0; i < raw.length; i++) { const two = pair(raw[i], raw[i + 1]); words.push(...(two || cut(raw[i]))); if (two) i++; }
  return words.map((w, i, all) => (ofPatient(w, i, all) ? '|' : w)).filter((w, i, all) => !(w === 'from' && [2, 3].some(k => LATER.includes(all[i + k]))));      // "down from 12 to 8" is "12 to 8"
}

/** tail: the words between the last comma and the number. behind: the words that follow it. Gives 'later', 'earlier', or nothing when the words do not say. */
function orderOf(tail, comma, bare, behind) {
  const [next, after] = /^(on|at)$/.test(behind[0]) ? behind.slice(1) : behind;
  if (BEHIND[next] && !numberOf(after || '')) return BEHIND[next];
  if (PAST.includes(next) && (!after || after === '|')) return 'earlier';
  if (tail.includes('then')) return 'later';
  const word = tail.findLast(x => LATER.includes(x) || (EARLIER.includes(x) && (bare || x !== 'was')) || (PAST.includes(x) && (comma || !bare)) || (DAY[x] && comma));      // "sodium was 128, sodium was 132" is in the order it is written
  return word && (LATER.includes(word) ? 'later' : DAY[word] || 'earlier');
}

/** What was typed, as results. found is empty when the words hold no lab with a number behind it: then they are a search. both: f and m are both typed.
 *  problems: { text, ids, placed }, with the rows that were meant, if they are known; placed when the number is shown all the same; bare when it has no name, vital when it is a temperature or the like. A number is never dropped in
 *  silence, wherever it stands, and neither is a word in front of a name: it may make the name another test. */
export function readResults(text, book) {
  const { names, fluid, rows } = book, words = wordsOf(text, book);
  const found = new Map(), times = new Map(), problems = [], front = [], sexes = new Set(), no = (text, ...ids) => problems.push({ text, ids });
  const ends = (list, map) => list.findIndex((_, i) => map.has(list.slice(i).join(' ')));          // where the longest name begins that these words end in
  const is = list => names.has(list.join(' ')) || fluid.has(list.join(' '));
  const trim = list => { let a = 0, b = list.length; while (a < b && BEFORE.has(list[a])) a++; while (b > a && AFTER.has(list[b - 1]) && ends(list.slice(a, b), names) < 0) b--; return list.slice(a, b); };
  const once = list => { const at = is(list) ? -1 : list.findIndex((_, i) => i && names.has(list.slice(0, i).join(' ')) && names.get(list.slice(0, i).join(' ')) === names.get(list.slice(i).join(' '))); return at > 0 ? list.slice(0, at) : list; };      // "AST (SGOT)" says one name twice
  const runsOf = list => list.join(' ').split('|').map(r => once(trim(r.split(' ').filter(Boolean)))).filter(r => r.length);
  const unknown = (what, words, v = 0) => { const vital = words.some(x => VITAL.test(x) && (x !== 't' || v >= 30)); problems.push({ text: vital ? `"${what}" is not a lab, so it is not placed` : `"${what}" is not placed. No lab on this page goes by that name`, ids: [], ...(vital && { vital }) }); };      // "t 38" is a temperature, "t 0.02" may be half a troponin T
  /** Words that led to no result. One that holds a digit is said: "4.0-6.8", "128x". A name that still waits for its number is not. */
  const left = runs => { for (const r of runs) if (!is(r)) r.forEach((x, i) => {
    if (!/\d/.test(x) || is([x])) return;
    const lab = r.slice(0, i), at = Math.max(ends(lab, names), ends(lab, fluid)), called = at < 0 ? '' : lab.slice(at).join(' '), number = /^[^a-z]*\d/.test(x);
    if (called && number) no(`${called} ${x} is not placed, because "${x}" is not one number`, ...(names.has(called) ? [names.get(called)] : fluid.get(called).map(y => y.id)));
    else if (named && number) problems.push({ text: `"${x}" has no lab name in front of it`, ids: [], ...(lab.some(y => VITAL.test(y)) ? { vital: true } : { bare: true }) });
    else if (named) unknown(x, lab);
  }); };
  // years: the age is known, and there is one. alone: where a sex stood by itself, "f 72". prior: the words of the number before this one. last: its row, if it was placed. near: the fluid the results before this one were of
  let held = [], prior = null, start = 0, named = false, years = false, alone = null, near = '', last = null;
  for (let i = 0; i < words.length; i++) {
    const w = words[i], num = numberOf(w), whole = /^\d{1,3}$/.test(w) && num.v <= 120;
    if (SEX[w] && !(w.length === 1 && TEMP.test(held.at(-1)))) { sexes.add(SEX[w]); alone = i; continue; }
    if (whole && YEARS.test(words[i + 1])) { i++; years = true; held = [...held.filter(x => /\d/.test(x)), '|']; continue; }      // the word before an age was no lab: it does not wait for a number any more
    if (!num) { held.push(w); continue; }
    const beside = words.slice(0, i).findLastIndex(x => x !== '|') === alone || !!SEX[words.slice(i + 1).find(x => x !== '|')];
    let { unit, wrote } = num;
    for (; i + 1 < words.length; i++) {                                     // what may stand behind a number: its unit, a flag, the laboratory's own range
      const next = words[i + 1], two = words[i + 2] ? next + words[i + 2] : '';
      if (!unit && !names.has(next) && unitOf(two.replace(/^per/, ''))) { wrote = two; unit = unitOf(two.replace(/^per/, '')); i++; }      // "cm H2O", "x 10^3/uL"
      else if (!unit && !names.has(next) && unitOf(next)) { wrote = next; unit = unitOf(next); }
      else if (!unit && next === 'k' && words[i + 2] && !numberOf(words[i + 2]) && !AFTER.has(words[i + 2])) { wrote = 'k'; unit = '103/ul'; }      // "plt 150 k hgb 13", but "wbc 14 k 5.9"
      else if (next === 'ddu') { wrote = 'DDU'; unit = 'other'; }                    // the other way to count D-dimer: half the figure
      else if (!/^([hl*\u2191\u2193]{1,2}|high|low|normal|final|calc|calculated|\d*\.?\d+[-\u2013]\d*\.?\d+)$/.test(next)) break;
    }
    // a comma starts a new thing: "vomiting, k 2.9". But "Potassium, Serum 5.9", "Bilirubin, Direct 1.0" and "calcium ionized 4.8" are one name each, turned round
    let runs = runsOf(held); const tail = held.slice(held.lastIndexOf('|') + 1), aged = tail.some(x => /^aged?$/.test(x));
    const done = runs.length > 0 && !runsOf(tail).length && !is(runs.at(-1)) && runs.at(-1).some(x => /\d/.test(x)), nameless = !runs.length || done;      // "bp 90/60, 71 m": what stands before the comma has its number
    // "4.0 now 6.8", "4.0 on dialysis, now 6.8": no other name, and the words say which is later. In "hr now 110" the word may be another name
    const stray = !done && !runsOf(tail).length && !runs.some(r => is(r) || ends(r, names) >= 0 || ends(r, fluid) >= 0 || r.some(x => VITAL.test(x) || /\d/.test(x)));
    const when = orderOf(tail, held.includes('|'), nameless || stray, words.slice(i + 1, i + 4)), same = stray && !aged && prior && when;
    if (same) { held = prior; runs = runsOf(held); } else if (!nameless) prior = held;
    const said = held.join(' ').replace(/ ?\| ?/g, ', ').replace(/^(, )+|(, )+$/g, ''), blood = held.some(x => BLOOD.includes(x)), drawn = held.some(x => DRAWN.test(x));
    const end = runs.at(-1) || [], prev = runs.at(-2) || [], at_ = end.findLastIndex((_, i) => is(end.slice(0, i + 1))) + 1;
    const complete = ends(end, names) >= 0 || ends(end, fluid) >= 0, turned = !complete && !at_ && !end.some(x => VITAL.test(x)) && (is(prev) || is([...end, ...prev]));
    const name = turned ? (is([...prev, ...end]) ? [...prev, ...end] : [...end, ...prev]) : complete || !at_ ? end : is(end) ? end : [...end.slice(at_), ...end.slice(0, at_)];
    const body = name.find(x => BODY.has(x)) || runs.find(r => r.every(x => BODY.has(x)))?.[0], lab = ends(name, names) >= 0 || fluid.has(name.join(' '));
    // f or m right behind the number: the patient, or a unit
    const next = words[i + 1], warm = next === 'f' && !name.length && !aged && num.v >= 90 && num.v <= 110; let mark = '', age = nameless && whole && !years && (aged || (!named && !unit && beside && !warm));
    if (/^\u00b0[fc]$/.test(next) || (next === 'c' && TEMP.test(name.at(-1)))) { mark = ` ${next}`; i++; }
    else if (SEX[next]) {
      const bare = nameless && whole && !years && !unit && !/^(ago|old|later)$/.test(words[i + 2]);
      if (lab || aged || next.length > 1 || (bare && !warm)) { sexes.add(SEX[next]); age ||= bare; } else mark = ` ${next}`;
      i++;
    }
    const from = start, { sign, v } = num, shown = sign + num.text; held = done ? [...held, '|'] : []; start = i + 1;
    if (nameless && !same) {
      if (age) { years = true; continue; }                                  // "71 m", "f 72", "age 72"
      if (whole && SPAN.test(next)) { i++; continue; }
      const fits = last && !mark && (!unit || unit === unitOf(last.units)) && v >= last.guard[0] && v <= (last.guard[1] ?? Infinity);
      const text = warm ? `${w} f could be a temperature, so it is not read as a woman of ${w}. For her age type "${w} yo f"` : `${w}${mark} has no lab name in front of it${fits ? `. For a later ${last.name} type "now ${shown}"` : ''}`;
      if (named) problems.push({ text, ids: [], bare: true }); else front.push(text);      // alone at the front, a number is said once a lab follows
      prior = last = null; continue;
    }
    if (!named) front.forEach(x => no(x));
    named = true; last = null; if (!same) left(runs.slice(0, turned ? -2 : -1));
    if (name.join(' ') === 'pt' && whole && !unit && SEX[next] && ![...found.keys()].some(id => id.startsWith('coags'))) { no(`${said} ${shown} ${next} may be the age of a patient. For a prothrombin time type "pt ${shown} sec"`, 'coags-pt'); continue; }
    const other = fluid.get(name.join(' ')) || [], inBlood = blood && other.find(o => !o.sys), known = inBlood ? [inBlood.typed] : name;      // "serum protein"
    const at = ends(known, names), as = known.slice(at).join(' '), extra = at < 0 ? [] : known.slice(0, at), row = at < 0 ? null : rows.get(names.get(as));
    if (body) near = Object.keys(FLUID).find(f => FLUID[f].includes(body)) || body; else if (blood) near = '';
    if (!row) {
      if (other.some(o => o.id === 'csf-neut')) no(`${said} ${shown}: the blood row on this page is the absolute count. For that type "anc", for spinal fluid "${other[0].typed} ${shown}"`, 'hematology-anc', other[0].id);
      else if (other.length === 1) no(`${said} ${shown}: the only ${rows.get(other[0].id).name.replace(/^(Urine|CSF) /, '')} row on this page is ${WHERE[other[0].sys]}. For that row type "${other[0].typed} ${shown}"`, other[0].id);
      else if (other.length) no(`${said} ${shown}: which one? Type ${other.map(o => `"${o.typed} ${shown}"`).join(', ').replace(/, (?=[^,]*$)/, ' or ')}`, ...other.map(o => o.id));
      else unknown(`${name.join(' ')} ${shown}${mark}`, name, v);
      continue;
    }
    const own = FLUID[row.sys], [least, most = Infinity] = row.guard, in_ = near && [as, flat(row.abbr)].map(x => `${near} ${x}`).find(x => names.has(x));      // the row of the same name for the fluid
    const gas = CO2.test(as) && (drawn || unit === 'mmhg' || words.some((x, j) => (j < from || j > i) && GAS.test(x) && !(x === 'ph' && FLUID.urine.includes(words[j - 1]))));
    if (extra.length) {
      const why = OTHER.find(([id, re]) => id === row.id && extra.some(x => re.test(x)));
      if (extra.some(x => BODY.has(x)) && !own) { if (in_) no(`${said} ${shown} is not placed. For that row type "${in_} ${shown}"`, names.get(in_)); else no(`${said} ${shown}: the ${row.name} row on this page is for blood`, row.id); }
      else if (why) no(`${said} ${shown}: ${why[2](shown)}`, row.id);
      else if (names.has(extra.join(' '))) no(`${said} ${shown} has two lab names before one number, so it is not placed`, names.get(extra.join(' ')), row.id);
      else no(`${said} ${shown} is not placed. This page has ${row.name}, and "${extra.join(' ')}" may make it another test. If not, type "${as} ${shown}"`, row.id);
    } else if (gas) no(`${said} ${shown} may be the pressure in a blood gas, and this page has no range for that. If it is the one in a metabolic panel, type "bicarb ${shown}"`, row.id);
    else if (near && !own && (row.sys === 'metabolic' || row.id === 'cardiac-ldh' || in_) && !blood) {
      no(`${said} ${shown} comes after ${near === 'csf' ? 'CSF' : near} results. Type ${in_ ? `"${in_} ${shown}" or ` : ''}"serum ${as} ${shown}"${in_ ? '' : ' if it is from blood'}`, ...(in_ ? [names.get(in_)] : []), row.id);
    } else if (!row.ranges) no(`${row.name} has no number range to place ${shown} on`, row.id);
    else if (unit && unit !== unitOf(row.units.replace('per ', '/'))) no(`${row.name} ${shown}${wrote === '%' ? '%' : wrote === 'k' ? ' thousand' : ` ${wrote}`} is not placed. This row ${row.units ? `is in ${row.units}` : 'has no unit'}`, row.id);
    else if (v < least || v > most) no(`${row.name} ${shown} is not placed. ${!row.units ? `It is outside ${least} to ${most}` : `This row is in ${row.units}${v > most && /10³/.test(row.units) ? `, so ${v} cells is ${v / 1000}` : v < least && row.looks ? `, and ${shown} looks like ${row.looks}` : ''}`}`, row.id);
    else if (sign && !row.ranges.every(r => sureOf(r, sign, v))) no(`${row.name} ${shown} could be on either side of the range, so it is not placed`, row.id);
    else {
      const t = times.get(row.id) || { n: 0 }, is = sign + v, differs = t.n > 0 && t.was !== is; t.n++; times.set(row.id, t); last = row;
      if (t.n === 1 || when !== 'earlier') { t.was = is; t.shown = shown; found.delete(row.id); found.set(row.id, { v, sign }); }
      if (differs && !t.said) problems.push(t.said = { ids: [], placed: true });
      if (t.said) t.said.text = `${row.name} is here ${t.n === 2 ? 'twice' : `${t.n} times`}. The last one, ${t.shown}, is shown`;
      if (!own && row.sys !== 'metabolic') near = '';
    }
  }
  left(runsOf(held));
  const both = sexes.size > 1 && [...found.keys()].some(id => rows.get(id).ranges.length > 1), sex = sexes.size === 1 ? [...sexes][0] : null;
  if (both) problems.push({ text: `Both ${[...sexes].join(' and ').toLowerCase()} are typed, so both ranges are shown`, ids: [], placed: true });
  return { found: [...found].flatMap(([id, { v, sign }]) => resultOf(rows.get(id), v, sex, sign)), sex, both, problems };
}

/** "<0.04" is a result too, when every number it can stand for falls on one side. Gives that side, or nothing. */
const sureOf = ({ lo, hi }, sign, v) => (sign === '<' ? (lo === null ? v <= hi && 'in' : v <= lo && 'low') : hi === null ? v >= lo && 'in' : v >= hi && 'high');

/** One lab and one number. Two lines when the range depends on sex and none is known. doubt: the range is under review, and with one of the others in question the answer would be another. */
export function resultOf(row, v, sex = null, sign = '') {
  const ranges = row.ranges.length > 1 && sex ? row.ranges.filter(r => r.who === sex) : row.ranges, on = r => (sign ? sureOf(r, sign, v) : sideOf(r, v));
  return ranges.map(r => ({ id: row.id, name: row.name, abbr: row.abbr, units: row.units, value: sign + v, who: r.who, text: r.text, side: on(r), at: placeOf(r, sign ? v * (sign === '<' ? 0.999 : 1.001) : v),
    doubt: row.against.some(a => (!a.who || !r.who || a.who === r.who) && on(a) !== on(r)) }));
}

/** The heading over the results. It never says "in range" without saying what was left out, or that the range itself is in question. When a number was left out that may be a later one of the same lab
 *  ("k 4.0, 6.8"), it does not say "in range" at all; a temperature is no such number. */
export function sayResults({ found, problems }) {
  const ids = [...new Set(found.map(f => f.id))], of = id => found.filter(f => f.id === id), n = ids.length, [one] = found, left = problems.filter(p => !p.placed);
  const varies = (id, by) => new Set(of(id).map(by)).size > 1, doubt = ids.filter(id => of(id).some(f => f.doubt)), out = ids.filter(id => !doubt.includes(id) && of(id).every(f => f.side !== 'in')).length;
  const tail = left.length ? `, ${left.length} not placed` : '', open = left.some(p => p.bare || p.ids.some(id => ids.includes(id)) || (n === 1 && !p.ids.length && !p.vital));
  if (n === 1) return `${one.name} ${one.value}${varies(one.id, f => `${f.side} ${f.doubt}`) ? ': depends on sex' : open && one.side === 'in' ? '' : one.doubt ? `: ${{ low: 'below', in: 'inside', high: 'above' }[one.side]} a range that is under review` : { low: ': below the range', in: ': in range', high: ': above the range' }[one.side]}${tail}`;
  const head = out ? `${out} of ${n} outside the range` : open || doubt.length === n || ids.some(id => varies(id, f => f.side)) ? `${n} results` : left.length || doubt.length ? `${n - doubt.length} in range` : n === 2 ? 'Both in range' : `All ${n} in range`;
  return `${head}${doubt.length ? `, ${doubt.length} ${doubt.length === 1 ? 'range' : 'ranges'} under review` : ''}${tail}`;
}

const LOW = /^(Low\b|Micro|Acidic|<0\.4|<500)/, HIGH = /^(High\b|Very high|Macro|Alkaline|Positive|Hematuria|>1000$)/;
/** Sentences without "Low:" or "High:" that still speak of one side only. Word for word as in labs.json: a sentence whose words change is a note again. */
export const SIDED = {
  low: ['Correct slowly to avoid CPM.', 'Replete before K.', 'Causes refractory hypoK and torsades.', 'Spontaneous bleeding risk &lt;20.', 'Pair with high LDH and low Hgb.', 'Cryo if &lt;100 + bleeding.', '<b>&lt;1%:</b> pre-renal AKI.'],
  high: ['ECG changes &gt;6.0.', '&gt;4 = severe.', 'Risk of AKI when very high.', 'AST&gt;ALT (&gt;2:1) suggests EtOH.', 'Confirm hepatic origin with GGT.', 'Confirms hepatic origin of high ALP.',
    '<b>Unconjugated:</b> hemolysis, Gilbert.', '<b>Conjugated:</b> obstruction, hepatocellular.', '<b>&gt;2%:</b> ATN.', 'Therapeutic LP for IIH.', '<b>&gt;1000 PMN:</b> bacterial.', '<b>Lymph:</b> viral, TB, fungal.', 'Early viral may also be neut-predominant.'],
};
/** Treatment. It belongs to a diagnosis and a decision, never to a number that is a little high: always a note in the row, and never beside a typed result. */
export const TREATS = ['Reverse with vit K or PCC.', 'Treat with lactulose +/- rifaximin.'];
/** The flag of a row, as low, high and the rest. The words stay as they are; only their place changes. Each part: { head, html }, and treats: true on a TREATS sentence.
 *  A sentence without a side of its own ("Tracks Na.") goes to rest, never to the side printed before it. */
export function splitFlag(html) {
  const parts = html.split(/(?<=[.)])\s+(?=[A-Z<~&0-9])/), out = { low: [], high: [], rest: [] };
  for (const p of parts) {
    const m = /^<b>(.+?):<\/b> /.exec(p), head = m ? m[1].replace(/&gt;/g, '>').replace(/&lt;/g, '<') : p.replace(/&lt;/g, '<');
    out[SIDED.low.includes(p) ? 'low' : SIDED.high.includes(p) ? 'high' : LOW.test(head) ? 'low' : m && HIGH.test(head) ? 'high' : 'rest'].push({ head: m ? head : '', html: m ? p.slice(m[0].length) : p, ...(TREATS.includes(p) && { treats: true }) });
  }
  for (const side of ['low', 'high']) out[side].sort((a, b) => !a.head - !b.head);              // "High: EtOH, drugs" before the sentence without a label
  return out;
}
