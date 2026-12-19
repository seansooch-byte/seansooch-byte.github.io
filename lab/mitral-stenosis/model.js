// Dimensionless teaching indices, not patient predictions.
export function solve(opening, time) {
  const narrowing = 1 - opening;
  return { filling: Math.max(0.2, 1 - 0.5 * narrowing - 0.25 * (1 - time)), pressure: 1 + 1.2 * narrowing + 0.5 * (1 - time) * narrowing };
}
