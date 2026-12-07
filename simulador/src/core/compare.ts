/**
 * Pure comparison helpers: sample a Solution at reference times and
 * measure per-variable errors against reference trajectories (e.g. the
 * SciPy solve_ivp exports in analisis/reference).
 *
 * Pure TypeScript: no React imports, no file I/O (loading CSVs is the
 * caller's job, so this stays usable from the UI too).
 */

import type { Solution } from "./solvers";

/** One reference sample: day t with the B, P, E values of the trajectory. */
export interface ReferenceRow {
  t: number;
  B: number;
  P: number;
  E: number;
}

/** Max absolute and relative error for one variable. */
export interface VariableError {
  maxAbsError: number;
  maxRelError: number;
}

/** Per-variable error summary for a whole trajectory. */
export interface ComparisonResult {
  B: VariableError;
  P: VariableError;
  E: VariableError;
}

/** Relative errors use max(|reference|, floor) so near-zero refs stay bounded. */
const RELATIVE_ERROR_FLOOR = 1e-6;

/**
 * Samples the solution at time t with linear interpolation between the
 * surrounding grid points. Times that land on (or negligibly close to)
 * a grid point return that grid point's state exactly.
 */
export function sampleSolutionAt(solution: Solution, t: number): number[] {
  const { t: times, y } = solution;
  const last = times.length - 1;
  if (t <= times[0]) return y[0];
  if (t >= times[last]) return y[last];

  const frac = ((t - times[0]) * last) / (times[last] - times[0]);
  const nearest = Math.round(frac);
  // Guard against float noise in the grid times: snap to the node.
  if (Math.abs(frac - nearest) < 1e-9) return y[nearest];

  const i = Math.min(Math.floor(frac), last - 1);
  const alpha = frac - i;
  return y[i].map((v, k) => v * (1 - alpha) + y[i + 1][k] * alpha);
}

function compareVariable(solution: Solution, rows: ReferenceRow[], index: number): VariableError {
  let maxAbs = 0;
  let maxRel = 0;
  for (const row of rows) {
    const value = sampleSolutionAt(solution, row.t)[index];
    const reference = [row.B, row.P, row.E][index];
    const abs = Math.abs(value - reference);
    const rel = abs / Math.max(Math.abs(reference), RELATIVE_ERROR_FLOOR);
    if (abs > maxAbs) maxAbs = abs;
    if (rel > maxRel) maxRel = rel;
  }
  return { maxAbsError: maxAbs, maxRelError: maxRel };
}

/**
 * Compares a solution against reference rows (usually daily samples of
 * a SciPy solve_ivp trajectory), returning per-variable max absolute
 * and relative errors. Relative error uses max(|ref|, 1e-6) as
 * denominator.
 */
export function compareWithReference(solution: Solution, rows: ReferenceRow[]): ComparisonResult {
  return {
    B: compareVariable(solution, rows, 0),
    P: compareVariable(solution, rows, 1),
    E: compareVariable(solution, rows, 2),
  };
}
