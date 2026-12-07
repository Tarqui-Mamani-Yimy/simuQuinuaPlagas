import { describe, expect, it } from "vitest";
import { logisticExact } from "./analytic";
import { logistic } from "./models";
import { euler, rk4, type Solution } from "./solvers";

const R = 0.08;
const K = 1000;
const B0 = 5;
const T0 = 0;
const T1 = 180; // one cropping campaign, in days

const field = logistic({ r: R, K, B0 });

/** Max abs error of a scalar solution against the exact logistic curve. */
function maxAbsError(solution: Solution): number {
  let max = 0;
  for (let i = 0; i < solution.t.length; i++) {
    const exact = logisticExact(solution.t[i], { r: R, K, B0 });
    max = Math.max(max, Math.abs(solution.y[i][0] - exact));
  }
  return max;
}

/** Absolute error of the final state against the exact curve. */
function finalError(solution: Solution): number {
  const last = solution.t.length - 1;
  const exact = logisticExact(T1, { r: R, K, B0 });
  return Math.abs(solution.y[last][0] - exact);
}

describe("rk4 vs analytic logistic", () => {
  it("stays under 1e-6 * K with h = 0.1 over a full campaign", () => {
    const solution = rk4(field, [B0], T0, T1, 0.1);
    const tolerance = 1e-6 * K;
    expect(maxAbsError(solution)).toBeLessThan(tolerance);
  });

  it("matches the analytic solution exactly at t = 0", () => {
    const solution = rk4(field, [B0], T0, T1, 0.1);
    expect(solution.t[0]).toBe(T0);
    expect(solution.y[0][0]).toBe(B0);
  });
});

describe("convergence order", () => {
  it("euler is first order: halving h roughly halves the error", () => {
    const coarse = finalError(euler(field, [B0], T0, T1, 0.4));
    const fine = finalError(euler(field, [B0], T0, T1, 0.2));
    const ratio = coarse / fine;
    expect(ratio).toBeGreaterThan(1.8);
    expect(ratio).toBeLessThan(2.2);
  });

  it("rk4 is fourth order: halving h roughly divides the error by 16", () => {
    const coarse = finalError(rk4(field, [B0], T0, T1, 1.0));
    const fine = finalError(rk4(field, [B0], T0, T1, 0.5));
    const ratio = coarse / fine;
    expect(ratio).toBeGreaterThan(12);
    expect(ratio).toBeLessThan(20);
  });
});
