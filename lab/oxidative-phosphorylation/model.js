// An illustrative steady-state model of oxidative phosphorylation. The chain pumps protons out of the
// matrix as fast as electrons can reach oxygen, but the gradient it builds pushes back, so the pumping
// slows as the gradient rises. Protons return two ways: through ATP synthase, which makes ATP but only
// turns once the gradient is above a threshold, and through a small leak, whose energy is released as heat.
// At steady state the protons pumped out equal the protons coming back. Every number here is a teaching
// choice, not a reference value; the only clinical anchor (the arterial saturation baseline) comes from
// clinical-values.json.

export const K = {
  chain: 12,       // how hard the chain can push when it has all the oxygen it needs
  synthase: 4,     // how freely protons flow back through ATP synthase
  threshold: 0.5,  // the gradient below which ATP synthase cannot make ATP (gradient runs 0 to 1)
  leak: 0.1,       // the normal small leak of protons across the inner membrane
  uncoupler: 12,   // extra leak at full uncoupler strength
  coIV: 0.6,       // how much of complex IV carbon monoxide blocks at full strength (a partial block)
  coHb: 0.3,       // share of hemoglobin's oxygen seats carbon monoxide takes, for the saturation value
};

// oxygen: 0..1 of normal oxygen reaching the mitochondria (blood flow); cyanide, co, uncoupler, synthase:
// 0..1 strengths. Cyanide blocks complex IV almost completely. Carbon monoxide is assumed to block it in
// part (an illustrative assumption; the lesson's quoted sources do not state it). CO also takes oxygen's
// seats on hemoglobin, which only sets the saturation value (sat): it is not fed into the chain.
// Returns absolute flows and the same flows relative to normal.
function raw({ oxygen = 1, cyanide = 0, co = 0, uncoupler = 0, synthase = 0 } = {}) {
  const sat = 1 - K.coHb * co;
  const c = K.chain * (1 - cyanide) * (1 - K.coIV * co) * oxygen;
  const ks = K.synthase * (1 - synthase), kl = K.leak + K.uncoupler * uncoupler;
  let g = 0;
  if (c > 0) {
    g = (c + ks * K.threshold) / (c + ks + kl);
    if (g < K.threshold) g = c / (c + kl);   // too weak to turn ATP synthase: only the leak returns protons
  }
  const flow = c * (1 - g);                  // electrons passed to oxygen (= oxygen use = protons pumped)
  const atp = ks * Math.max(0, g - K.threshold);
  const leak = kl * g;                       // protons leaking back: their energy is released as heat
  return { sat, g, flow, atp, leak };
}

const N = raw();
export const NORMAL = N;

// baseline: clinical-values.json modelBaseline (null if it could not load: no saturation is shown then).
export function solve(settings = {}, baseline = null) {
  const r = raw(settings);
  return {
    ...r,
    rel: { flow: r.flow / N.flow, gradient: r.g / N.g, atp: r.atp / N.atp, heat: r.leak / N.leak },
    // heat in the same units as normal electron flow, for the pictures' bars
    heatOfFlow: r.leak / N.flow,
    values: { sao2: baseline ? baseline.sao2 * r.sat : null },
  };
}

// The five changes the lesson animates, at full strength.
export const CHANGES = {
  cyanide: { cyanide: 1 },
  carbonmonoxide: { co: 1 },
  uncoupler: { uncoupler: 1 },
  synthaseblock: { synthase: 1 },
  nooxygen: { oxygen: 0 },
};
