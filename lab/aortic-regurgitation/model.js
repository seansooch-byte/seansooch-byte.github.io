// A dimensionless teaching model; it does not calculate clinical severity.
export function solve(leak, time, baseline) {
  const backward = leak * time / 100;
  return { backward, pulse: baseline + backward * 0.5 };
}
