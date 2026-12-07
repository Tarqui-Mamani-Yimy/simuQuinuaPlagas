/**
 * Generic fixed-step ODE solvers for vector systems y' = f(t, y).
 *
 * Pure TypeScript: no React, no three.js, no DOM. The scenes never
 * call these; they only play back precomputed solutions.
 */

/** Result of a solver run: sample times and the state at each sample. */
export interface Solution {
  /** Sample times, length n + 1, from t0 to t1. */
  t: number[];
  /** States; y[k] is the state vector at t[k]. */
  y: number[][];
}

/** Right-hand side of the system y' = f(t, y). */
export type VectorField = (t: number, y: number[]) => number[];

function stepCount(t0: number, t1: number, h: number): number {
  if (h <= 0) throw new Error(`Step h must be positive, got ${h}`);
  if (t1 <= t0) throw new Error(`t1 (${t1}) must be greater than t0 (${t0})`);
  return Math.max(1, Math.round((t1 - t0) / h));
}

/**
 * Explicit Euler method (first order): y[i+1] = y[i] + h * f(t[i], y[i]).
 */
export function euler(
  f: VectorField,
  y0: number[],
  t0: number,
  t1: number,
  h: number,
): Solution {
  const steps = stepCount(t0, t1, h);
  const t: number[] = new Array(steps + 1);
  const y: number[][] = new Array(steps + 1);
  t[0] = t0;
  y[0] = [...y0];
  for (let i = 0; i < steps; i++) {
    const dy = f(t[i], y[i]);
    const yNext = new Array<number>(y0.length);
    for (let k = 0; k < y0.length; k++) {
      yNext[k] = y[i][k] + h * dy[k];
    }
    t[i + 1] = t0 + (i + 1) * h;
    y[i + 1] = yNext;
  }
  return { t, y };
}

/**
 * Classic Runge-Kutta 4 method (fourth order).
 */
export function rk4(
  f: VectorField,
  y0: number[],
  t0: number,
  t1: number,
  h: number,
): Solution {
  const steps = stepCount(t0, t1, h);
  const n = y0.length;
  const t: number[] = new Array(steps + 1);
  const y: number[][] = new Array(steps + 1);
  t[0] = t0;
  y[0] = [...y0];

  const k1 = new Array<number>(n);
  const k2 = new Array<number>(n);
  const k3 = new Array<number>(n);
  const k4 = new Array<number>(n);
  const tmp = new Array<number>(n);
  const yNext = new Array<number>(n);

  for (let i = 0; i < steps; i++) {
    const ti = t[i];
    const yi = y[i];

    f(ti, yi).forEach((v, k) => (k1[k] = v));
    for (let k = 0; k < n; k++) tmp[k] = yi[k] + (h / 2) * k1[k];
    f(ti + h / 2, tmp).forEach((v, k) => (k2[k] = v));
    for (let k = 0; k < n; k++) tmp[k] = yi[k] + (h / 2) * k2[k];
    f(ti + h / 2, tmp).forEach((v, k) => (k3[k] = v));
    for (let k = 0; k < n; k++) tmp[k] = yi[k] + h * k3[k];
    f(ti + h, tmp).forEach((v, k) => (k4[k] = v));

    for (let k = 0; k < n; k++) {
      yNext[k] = yi[k] + (h / 6) * (k1[k] + 2 * k2[k] + 2 * k3[k] + k4[k]);
    }
    t[i + 1] = t0 + (i + 1) * h;
    y[i + 1] = [...yNext];
  }
  return { t, y };
}
