// Relative magnitudes are illustrative; pressure anchors are cited estimates.
export function solve(kind, strength, baseline) {
 const s = Math.max(0, Math.min(1, strength));
 return { plasma: baseline.plasma * (1 - (kind === 'oncotic' ? .4 * s : 0)), tissue: 1 + .5 * s, hydro: baseline.hydro * (1 + (kind === 'hydro' ? s : 0)), push: 1 + (kind === 'hydro' ? s : 0), pull: 1 - (kind === 'oncotic' ? .4 * s : 0), drainage: 1 - (kind === 'lymph' ? .8 * s : 0), leak: kind === 'permeability' ? s : 0, tissuePull: 1 + (kind === 'interstitial' ? s : 0), protein: kind === 'interstitial' ? s : 0 };
}
