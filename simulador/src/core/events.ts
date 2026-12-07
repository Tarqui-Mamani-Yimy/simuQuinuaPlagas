/**
 * Discontinuous events layered on top of the generic solvers.
 *
 * The solvers in solvers.ts stay generic: frost logic lives here.
 * Pure TypeScript: no React imports.
 */

import { euler, rk4, type Solution, type VectorField } from "./solvers";

/** A radiative frost pulse at day tH that destroys a fraction f of the crop biomass. */
export interface FrostEvent {
  /** Day of the frost event [days]. Reported: Winkel et al. 2009 (days 115-125). */
  tH: number;
  /** Fraction of biomass destroyed, in [0, 1]. Reported: Jacobsen et al. 2005. */
  f: number;
}

/** A generic fixed-step solver (euler or rk4) with the core signature. */
export type StepSolver = (
  f: VectorField,
  y0: number[],
  t0: number,
  t1: number,
  h: number,
) => Solution;

/**
 * Integrates y' = f(t, y) with an optional frost pulse applied to the
 * crop biomass: B(tH+) = (1 - f) * B(tH-). P and E are unchanged.
 *
 * Runs the solver from t0 to tH, applies the pulse to the final state,
 * then continues from tH to t1, returning ONE merged solution with no
 * duplicated time samples (the first sample of the second segment is
 * dropped). Without a frost event (or when tH falls outside (t0, t1))
 * this is just a single plain solver run.
 */
export function integrateWithFrost(
  solver: StepSolver,
  f: VectorField,
  y0: number[],
  t0: number,
  t1: number,
  h: number,
  frost?: FrostEvent | null,
): Solution {
  if (!frost || frost.tH <= t0 || frost.tH >= t1) {
    return solver(f, y0, t0, t1, h);
  }

  const before = solver(f, y0, t0, frost.tH, h);
  const lastState = before.y[before.y.length - 1];
  const afterState = [...lastState];
  afterState[0] = (1 - frost.f) * afterState[0]; // only B is damaged
  const after = solver(f, afterState, frost.tH, t1, h);

  return {
    // Both segments have a sample at tH (pre- and post-pulse). Keep the
    // POST-pulse one — B(tH+) = (1-f)*B(tH-) — and drop the pre-pulse
    // sample so times stay strictly increasing with no duplicates.
    t: [...before.t.slice(0, -1), ...after.t],
    y: [...before.y.slice(0, -1), ...after.y],
  };
}

/** rk4 with an optional frost pulse. */
export function rk4WithFrost(
  f: VectorField,
  y0: number[],
  t0: number,
  t1: number,
  h: number,
  frost?: FrostEvent | null,
): Solution {
  return integrateWithFrost(rk4, f, y0, t0, t1, h, frost);
}

/** euler with an optional frost pulse. */
export function eulerWithFrost(
  f: VectorField,
  y0: number[],
  t0: number,
  t1: number,
  h: number,
  frost?: FrostEvent | null,
): Solution {
  return integrateWithFrost(euler, f, y0, t0, t1, h, frost);
}
