/**
 * Models of the quinoa-pest-enemy system, phase by phase.
 *
 * Each factory takes a typed params object and returns a VectorField
 * (the right-hand side of y' = f(t, y)) ready to feed into euler/rk4.
 * Pure TypeScript: no React imports.
 */

import type { CoupledParams, LogisticParams, PestEnemyParams, Seasonal } from "./params";
import type { VectorField } from "./solvers";

/**
 * Shared seasonal rainfall rate, used by BOTH the logistic and the
 * coupled models so the formula lives in exactly one place:
 *
 *   r(t) = r0 * (1 + epsilon * sin(2*pi*t / T))
 */
export function seasonalRate(t: number, seasonal: Seasonal): number {
  return seasonal.r0 * (1 + seasonal.epsilon * Math.sin((2 * Math.PI * t) / seasonal.T));
}

/** Growth rate of a phase-1/coupled param set at time t (autonomous or seasonal). */
function cropGrowthRate(t: number, params: LogisticParams): number {
  return params.seasonal ? seasonalRate(t, params.seasonal) : params.r;
}

/**
 * Phase 1: logistic crop growth.
 *
 * dB/dt = r(t) * B * (1 - B/K)
 * with optional seasonal rainfall r(t) = r0 * (1 + eps * sin(2*pi*t/T)).
 */
export function logistic(params: LogisticParams): VectorField {
  return (t: number, y: number[]): number[] => {
    const B = y[0];
    const r = cropGrowthRate(t, params);
    return [r * B * (1 - B / params.K)];
  };
}

/**
 * Phase 2: pest P and natural enemy E (predator-prey with logistic pest growth).
 *
 * dP/dt = rp * P * (1 - P/Kp) - alpha * P * E - u * P
 * dE/dt = beta * alpha * P * E - delta * E
 *
 * u is the chemical-control (fumigation) mortality; the pest goes
 * extinct when u >= rp.
 */
export function pestEnemy(params: PestEnemyParams): VectorField {
  const { rp, Kp, alpha, beta, delta, u } = params;
  return (_t: number, y: number[]): number[] => {
    const P = y[0];
    const E = y[1];
    const dP = rp * P * (1 - P / Kp) - alpha * P * E - u * P;
    const dE = beta * alpha * P * E - delta * E;
    return [dP, dE];
  };
}

/**
 * Phase 3: bidirectionally coupled crop-pest-enemy system, with the
 * same optional seasonal rainfall forcing as the logistic model.
 *
 * dB/dt = r(t) * B * (1 - B/K) - gamma * P * B
 * dP/dt = rp * P * (1 - P/(c*B + eps0)) - alpha * P * E - u * P
 * dE/dt = beta * alpha * P * E - delta * E
 *
 * The pest damages the crop (-gamma*P*B) and depends on it: its
 * carrying capacity is Kp = c*B. When B -> 0 the term P/(c*B) would
 * diverge, so we use Kp = c*B + eps0 with a small eps0, and the field
 * clamps negative state values (a numerical cutoff for solver
 * overshoot near zero, as allowed by the model notes) so the system
 * never produces NaN/Infinity.
 */
export function coupled(params: CoupledParams): VectorField {
  const { K, rp, alpha, beta, delta, u, c, gamma, eps0 } = params;
  return (t: number, y: number[]): number[] => {
    // Numerical cutoff: states are physically non-negative; solvers
    // can undershoot slightly below 0, which would otherwise blow up
    // the logistic pest term.
    const B = Math.max(y[0], 0);
    const P = Math.max(y[1], 0);
    const E = Math.max(y[2], 0);

    const r = cropGrowthRate(t, params);
    const Kp = c * B + eps0; // avoids division by zero when B = 0
    const dB = r * B * (1 - B / K) - gamma * P * B;
    const dP = rp * P * (1 - P / Kp) - alpha * P * E - u * P;
    const dE = beta * alpha * P * E - delta * E;
    return [dB, dP, dE];
  };
}
