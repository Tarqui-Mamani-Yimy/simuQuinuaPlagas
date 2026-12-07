/**
 * Helpers shared by the field scene modules. Playback only: these read
 * the precomputed solution, they never integrate an ODE.
 */

import type { Solution } from "../../core/solvers";

/** Half-width of the planted parcel, in scene units. */
export const FIELD_RADIUS = 9;

/** Plants per row and number of rows of the square planting grid. */
export const PLANT_ROWS = 25;

/** Total plants in the parcel (PLANT_ROWS x PLANT_ROWS, at least 400). */
export const PLANT_COUNT = PLANT_ROWS * PLANT_ROWS;

/** Deterministic pseudo-random generator so layouts are stable across renders. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Linear interpolation of one solution component at time t (uniform step). */
export function sampleSolution(solution: Solution, t: number, component: number): number {
  const { t: times, y } = solution;
  const last = times.length - 1;
  if (t <= times[0]) return y[0][component];
  if (t >= times[last]) return y[last][component];
  const frac = ((t - times[0]) * last) / (times[last] - times[0]);
  const i = Math.min(Math.floor(frac), last - 1);
  const alpha = frac - i;
  return y[i][component] * (1 - alpha) + y[i + 1][component] * alpha;
}

/** Maximum of one solution component across the whole trajectory. */
export function maxOf(solution: Solution, component: number): number {
  let max = 0;
  for (const state of solution.y) {
    if (state[component] > max) max = state[component];
  }
  return max;
}
