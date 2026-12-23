// Illustrative values, not patient predictions.
export const flowFor = obstruction => Math.max(0, 1 - Math.min(1, obstruction));
export const states = {
  baseline: { obstruction: 0 }, angina: { obstruction: .55 },
  infarction: { obstruction: .8, injury: true }, reperfusion: { obstruction: .15, injury: true }
};

// Teaching model: no-injury histories stay at baseline; obstruction modifies the illustrative injury sample.
export const modelFor = (state, obstruction) => ({ troponin: Math.round(Math.max(0, Math.min(60, state.injury ? 45 + 20 * (obstruction - state.obstruction) : 8))) });
