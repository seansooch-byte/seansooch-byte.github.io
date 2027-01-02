// An illustrative model of the heart's wiring, beat by beat: how often the SA node fires, how long the AV
// node holds each signal, which signals cross it, how fast the ventricles fire, and which backup pacemaker
// drives the ventricles when no signal arrives in time.
//
// Time runs in normal cycles: one normal SA node cycle is 1. The clinical anchors (the SA node's pace, the
// AV node's hold, the backups' own paces) come from clinical-values.json, modelBaseline; nothing in this file
// is a reference value. Without that file the model runs on the unit-free shape below and gives no numbers
// in clinical units.
//
// Every backup pacemaker keeps its own timer. Each ventricular beat starts the timer again; if no crossing
// signal arrives before the highest working backup's timer runs out, that backup fires an escape beat.
// A signal that reaches the ventricles while they are still recovering from a beat is stopped there.

export const RHYTHMS = {
  normal: 'Normal conduction',
  first: 'First-degree AV block',
  wenck: 'Second-degree AV block, type I',
  mobitz2: 'Second-degree AV block, type II',
  third: 'Third-degree AV block',
  lbbb: 'Left bundle branch block',
  rbbb: 'Right bundle branch block',
  stop: 'SA node silent',
};
// The backup pacemakers, from the highest to the lowest.
export const BACKUPS = { avNode: 'AV node', bundle: 'bundle of His', branches: 'bundle branches', purkinje: 'Purkinje fibres' };
// block: how far a fault has set in (0 none, 1 full); escape: the backup below a third-degree block;
// beta, ccb, vagal: how much of each effect (0 none, 1 full); stopAt: when the SA node falls silent (null: never).
export const NORMAL = { rhythm: 'normal', block: 1, escape: 'bundle', beta: 0, ccb: 0, vagal: 0, stopAt: null };

// Full effects, as multipliers on the SA node's pace and on the AV node's hold (the model's choice). The
// beta-blocker is applied to the SA node's pace only: the lesson shows its cited heart-rate effect alone.
export const EFFECT = { beta: { sinus: 0.8, av: 1 }, ccb: { sinus: 0.85, av: 1.6 }, vagal: { sinus: 0.75, av: 1.4 } };
export const FIRST_AV = 2.4;           // first-degree block: every hold this many times its normal length
export const WENCK = [1.3, 2.1, 2.5];  // type I: the hold grows over three beats, then the fourth signal is stopped
export const AV_CAP = 6;               // the hold never passes six times its normal length
const ESCAPE_AT = 0.95;                // where a backup's first beat falls when none came before it (normal cycles)
const RECOVER = 0.45;                  // after a beat the ventricles cannot fire again for this long (normal cycles)
const RECOVER_ESC = 0.7;               // after an escape beat the wiring it fired through recovers for this long
const LONG = 1200;                     // the stretch, in normal cycles, that the average rates are counted over

// Unit-free shape used only if the data file cannot load: the two parts of the PR interval as shares of a
// normal cycle, and each backup's own pace as a share of the SA node's.
const SHAPE = { prRest: 0.075, av: 0.125, avNode: 2 / 3, bundle: 0.47, branches: 1 / 3, purkinje: 0.24 };

export function anchorsFrom(cv) {
  const b = cv.modelBaseline;
  return { sinus: b.sinusRate, avDelay: b.avDelay, prRest: b.prRest, avNode: b.avNodeRate, bundle: b.bundleRate, branches: b.branchRate, purkinje: b.purkinjeRate };
}
// The anchors as shares of one normal cycle (times) or of the SA node's pace (rates).
export function rel(a) {
  if (!a) return SHAPE;
  const cycle = 60000 / a.sinus;
  return { prRest: a.prRest / cycle, av: a.avDelay / cycle, avNode: a.avNode / a.sinus, bundle: a.bundle / a.sinus, branches: a.branches / a.sinus, purkinje: a.purkinje / a.sinus };
}
const lerp = (x, y, k) => x + (y - x) * k;
const clamp01 = k => Math.min(1, Math.max(0, k));

// The settings turned into a pace, holds, which signals are stopped and which backup stands by.
function core(a, s) {
  const r = rel(a), k = clamp01(s.block);
  let sF = 1, aF = 1;
  for (const d of ['beta', 'ccb', 'vagal']) { const x = clamp01(s[d]); sF *= lerp(1, EFFECT[d].sinus, x); aF *= lerp(1, EFFECT[d].av, x); }
  if (s.rhythm === 'first') aF *= lerp(1, FIRST_AV, k);
  aF = Math.min(aF, AV_CAP);
  const third = s.rhythm === 'third';
  const stopAt = s.rhythm === 'stop' ? 0 : s.stopAt;
  // the highest backup still working: below a block in or under the AV node it is the bundle of His (or the
  // chosen one for a third-degree block); otherwise the AV node itself
  const backup = third ? s.escape : s.rhythm === 'wenck' || s.rhythm === 'mobitz2' ? 'bundle' : 'avNode';
  const holdFor = i => s.rhythm === 'wenck' && i % 4 < 3 ? Math.min(AV_CAP, aF * lerp(1, WENCK[i % 4], k)) : aF;
  const dropped = i => (s.rhythm === 'wenck' && i % 4 === 3) || (s.rhythm === 'mobitz2' && i % 3 === 2);
  const bbb = s.rhythm === 'lbbb' || s.rhythm === 'rbbb' ? k : 0;
  // a beat that starts in the bundle branches or the Purkinje fibres spreads through ordinary muscle: wide
  const wideOf = site => Math.max(bbb, site === 'branches' || site === 'purkinje' ? 1 : 0);
  return { r, k, sF, aF, third, stopAt, backup, holdFor, dropped, wideOf };
}

// The beats in a window [0, T] of normal cycles, the first P wave at t0.
// P: { t, i, cross (0..1: how far its signal gets through the AV node), q (index of its QRS or null) }.
// Q: { t (onset of the QRS complex), amp (0..1: a stopped beat fades out), wide (0 narrow to 1 wide),
//      from (time of the P wave it came from, or null), escape (0..1: a backup's beat), site (the backup) }.
function simulate(a, s, T, t0) {
  const c = core(a, s), { r, k } = c, P = [], Q = [];
  const E = 1 / r[c.backup], gap = 1 / c.sF;
  for (let i = 0, p = t0; p < T + 1; i++, p = t0 + i * gap) {
    if (c.stopAt != null && p >= c.stopAt) break;
    P.push({ t: p, i, cross: 1, q: null });
  }
  const prOf = i => r.prRest + r.av * c.holdFor(i);
  if (c.third) {
    // As the block sets in, each linked QRS complex slides onto the backup's own beat, linked ones left over
    // fade out, and backup beats with no linked QRS to slide from fade in.
    const esc = [];
    for (let j = 0, q = ESCAPE_AT; q < T + 1; j++, q = ESCAPE_AT + j * E) esc.push(q);
    const wide = c.wideOf(c.backup) * k;
    for (let i = 0; i < Math.max(P.length, esc.length); i++) {
      const p = P[i], e = esc[i];
      if (p) p.cross = 1 - k;
      if (p && e != null) Q.push({ t: lerp(p.t + prOf(i), e, k), amp: 1, wide, from: p.t, escape: k, site: c.backup });
      else if (p) Q.push({ t: p.t + prOf(i), amp: 1 - k, wide, from: p.t, escape: 0, site: null });
      else Q.push({ t: e, amp: k, wide, from: null, escape: 1, site: c.backup });
      if (p) p.q = Q.length - 1;
    }
    return { P, Q, c, E };
  }
  // Beat by beat: the backup fires whenever the gap since the last ventricular beat outlasts its own interval.
  let last = P.length ? P[0].t + prOf(0) - gap : ESCAPE_AT - E, escaped = false;
  const escape = t => { Q.push({ t, amp: 1, wide: c.wideOf(c.backup), from: null, escape: 1, site: c.backup }); last = t; escaped = true; };
  for (const p of P) {
    const qt = p.t + prOf(p.i), cross = c.dropped(p.i) ? 1 - k : 1;
    while (qt - last > E + 1e-9) escape(last + E);
    if (qt - last < (escaped ? RECOVER_ESC : RECOVER)) { p.cross = 0; continue; }   // still recovering from the last beat
    p.cross = cross;
    Q.push({ t: qt, amp: cross, wide: c.wideOf(null), from: p.t, escape: 0, site: null });
    p.q = Q.length - 1;
    if (cross >= 0.5) { last = qt; escaped = false; }
  }
  while (last + E < T + 1) escape(last + E);
  return { P, Q, c, E };
}

export function solve(a, s = {}) {
  s = { ...NORMAL, ...s };
  const { P, Q, c } = simulate(a, s, LONG, 0.3);
  const inWin = t => t > 4 && t < LONG - 4, spanLen = LONG - 8;
  const fired = Q.filter(q => q.amp >= 0.5 && inWin(q.t));
  const escapes = fired.filter(q => q.escape >= 0.5).length, conducted = fired.length - escapes;
  const shown = P.filter(p => inWin(p.t)), through = shown.filter(p => p.cross >= 0.5).length;
  const link = !shown.length || conducted === 0 ? 'none' : through < shown.length ? 'some' : 'all';
  const escShare = fired.length ? escapes / fired.length : 0;
  const driver = !fired.length ? null : escShare > 0.999 ? c.backup : escShare > 0 ? 'mixed' : 'sinus';
  const wide = fired.length ? Math.max(...fired.map(q => q.wide)) : 0;
  const holds = s.rhythm === 'wenck' ? [0, 1, 2].map(c.holdFor) : [c.aF];
  const crosses = conducted > 0;
  const out = {
    rhythm: s.rhythm, atrial: shown.length ? c.sF : 0, vent: fired.length / spanLen, link, driver, backup: c.backup,
    escShare, wide, holds: crosses ? holds : [], pr: crosses ? holds.map(m => c.r.prRest + c.r.av * m) : [], values: null,
  };
  if (a) {
    const h = holds.map(m => a.avDelay * m);
    out.values = {
      hr: out.vent * a.sinus,
      atrialRate: out.atrial * a.sinus,
      avDelay: crosses ? Math.max(...h) : null,
      prMin: crosses ? a.prRest + Math.min(...h) : null,
      prMax: crosses ? a.prRest + Math.max(...h) : null,
      avNodeRate: a.avNode, bundleRate: a.bundle, branchRate: a.branches, purkinjeRate: a.purkinje,
    };
  }
  return out;
}

// The beats to draw in a window of T normal cycles, and the model's averages for the same settings.
export function beats(a, s = {}, { T = 4.6, t0 = 0.3 } = {}) {
  s = { ...NORMAL, ...s };
  const { P, Q, c } = simulate(a, s, T, t0);
  return { P, Q, prRest: c.r.prRest, m: solve(a, s) };
}
