/**
 * Analytic solutions used to validate the numerical solvers.
 * Pure TypeScript: no React imports.
 */

/** Parameters of the (autonomous) logistic equation. */
export interface LogisticExactParams {
  /** Intrinsic growth rate [1/day]. */
  r: number;
  /** Carrying capacity. */
  K: number;
  /** Initial biomass B(0). */
  B0: number;
}

/**
 * Exact solution of dB/dt = r*B*(1 - B/K):
 *
 *   B(t) = K / (1 + ((K - B0)/B0) * exp(-r*t))
 */
export function logisticExact(t: number, params: LogisticExactParams): number {
  const { r, K, B0 } = params;
  return K / (1 + ((K - B0) / B0) * Math.exp(-r * t));
}
