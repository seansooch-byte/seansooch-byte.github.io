// Lesson 48: one clot in one coronary artery, and what follows from it, hour by hour.
//
// An event is { block, open, spells, eased, plaque }: how much of the artery the clot fills (0 to 1), and the hour it is
// reopened, if it ever is. If the shortage comes in spells, they are [from, to] in hours, and between them the clot fills only
// eased. plaque: false is an artery that never had one.
// eventAt(event, hours) answers with everything the pictures and Explore show of it: the flow that is left, how short of
// blood the inner layer is, how deep the dead muscle reaches from there (0 to 1), where the ST segment stands (above 0 is
// raised) and troponin in the blood, counted in its own upper limit (1 is the limit). shortAt(that, depth) is the shortage at
// any depth of the wall, from 0, the inner layer, to 1, the outer one.
//
// Expected behaviour (tests: tools/lab-troponin-test.mjs): the three syndromes come out as the cited sources define them.
// Resting muscle does not miss the first two thirds of its artery, because the small arteries beyond open wider. Past that the
// wall runs short from the inside out: the outer layers are served first, and only a closed artery starves them too. The ST
// segment reads that and nothing else: it sinks while the inner layers are short, and rises when the outermost one is. Badly
// short, a layer dies, the inner one first. A shortage that is mild and passes kills nothing: that is unstable angina.
// Dead cells give up their troponin over hours and the blood clears it over days, so the test follows the damage, late.
// Reopening ends the dying, brings nothing back, and washes the troponin out sooner. Directions and order are the cited ones;
// the amounts are illustrative and predict no patient's result.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, span = (x, a, b) => clamp((x - a) / (b - a));

export const EVENTS = {
  none: { block: 0 }, healthy: { block: 0, plaque: false }, mild: { block: 0.5 }, angina: { block: 0.8, eased: 0.5, spells: [[0, 0.5], [71.5, 73]] },
  nstemi: { block: 0.92 }, stemi: { block: 1 }, treated: { block: 0.86 }, reopened: { block: 1, open: 3 },
};
export const SPAN = 72;                                    // how long an event is followed, in hours
const SPARE = 0.35, BEARS = 0.5, DYING = 4;                // the flow rest needs; the shortage a layer can bear; hours for most of the dying
export const SHOWS = 0.1;                                  // a shortage smaller than this has no name, no sign on the ECG and no words in a picture
const LAST = 0.1, RIM = 0.9, BEND = 1.2;                   // the outermost tenth of the wall runs short only when under a tenth of that flow is left
const USUAL = 0.57, AMOUNT = 9, LEAK = 5, WASH = 1.5, CLEAR = 40, LEFT = 0.12;   // troponin before the event and from a whole wall; hours to leave dead cells, blocked and reopened; hours to clear; what a reopened artery keeps of its clot

// Supply is the share of what rest needs that gets past the clot. Each layer has enough while supply is above its own needAt.
const supplyOf = block => clamp((1 - block) / SPARE);
const needAt = depth => LAST + (1 - LAST) * Math.max(0, 1 - depth / RIM) ** BEND;
const depthOf = need => need >= 1 ? 0 : need <= LAST ? 1 : RIM * (1 - ((need - LAST) / (1 - LAST)) ** (1 / BEND));
export const shortAt = ({ supply }, depth) => 1 - clamp(supply / needAt(depth));
/** How far out from the inner layer the wall is at least this short, 0 to 1. */
export const reachOf = ({ supply }, least = 0) => depthOf(supply / (1 - least));
function stOf(supply) {
  const outer = 1 - clamp(supply / LAST), short = 1 - supply;
  return outer > 0 ? outer : -0.35 * span(short, SHOWS, 0.4) * (1 - span(short, 0.86, 1 - LAST));
}
const deadAt = (block, hours) => reachOf({ supply: supplyOf(block) }, BEARS) * (1 - Math.exp(-hours / DYING));

/** How much of the artery is filled at this hour. */
export function blockAt({ block, open = Infinity, spells, eased = block }, hours) {
  if (hours > open) return block * LEFT;
  return spells ? lerp(eased, block, Math.max(...spells.map(([a, b]) => Math.min(a > 0 ? span(hours, a - 0.2, a) : 1, 1 - span(hours, b, b + 0.4))))) : block;
}
// Troponin: from living muscle to dead cells, from dead cells to the blood, and out of it. Kept, since a curve asks for every hour.
const STEP = 0.1, kept = new Map();
function troponinOf(block, open) {
  const key = `${block}/${open}`;
  if (!kept.has(key)) {
    const curve = [0]; let cells = 0, blood = 0, was = 0;
    for (let i = 1; i <= SPAN / STEP; i++) { const h = i * STEP, dead = deadAt(block, Math.min(h, open)), out = cells * STEP / (h > open ? WASH : LEAK); cells += AMOUNT * (dead - was) - out; blood += out - blood * STEP / CLEAR; was = dead; curve.push(blood); }
    if (kept.size > 300) kept.clear();
    kept.set(key, curve);
  }
  return kept.get(key);
}
function troponinAt(block, open, hours) {
  if (hours <= 0) return USUAL;
  const curve = troponinOf(block, open), i = clamp(hours, 0, SPAN) / STEP, j = Math.min(curve.length - 1, Math.floor(i));
  return USUAL + lerp(curve[j], curve[Math.min(curve.length - 1, j + 1)], i - j);
}
export function eventAt(event, hours) {
  const { block, open = Infinity, plaque = true } = event, now = blockAt(event, hours), supply = supplyOf(now);
  return { block: now, plaque, flow: 1 - now, supply, short: 1 - supply, dead: deadAt(block, Math.min(hours, open)), st: stOf(supply), rose: stOf(supplyOf(block)) > 0.3, troponin: troponinAt(block, open, hours) };
}
/** What the event is called: 'none', 'angina' (unstable), 'nstemi' or 'stemi'. */
export const nameOf = e => e.rose ? 'stemi' : e.dead > 0.02 ? 'nstemi' : e.short > SHOWS ? 'angina' : 'none';
