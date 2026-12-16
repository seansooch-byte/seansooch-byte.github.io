// Illustrative fixed stroke split. Values are teaching units, not clinical measurements.
export function split(leak) { const back = Math.max(0, Math.min(60, leak)); return { back, forward: 100 - back }; }
