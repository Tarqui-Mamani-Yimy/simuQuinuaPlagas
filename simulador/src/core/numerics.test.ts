import { describe, expect, it } from "vitest";
import { DEFAULT_LOGISTIC_PARAMS } from "./params";
import { errorVsStep, methodCurves, observedOrder } from "./numerics";
import { logisticExact } from "./analytic";
import { logistic } from "./models";
import { euler, rk4 } from "./solvers";

describe("numerical method comparison", () => {
  it("observes first-order convergence for Euler", () => {
    const rows = errorVsStep(DEFAULT_LOGISTIC_PARAMS, [4, 2, 1, 0.5, 0.25]);
    expect(observedOrder(rows.map((row) => row.h), rows.map((row) => row.eulerError))).toBeGreaterThan(0.9);
    expect(observedOrder(rows.map((row) => row.h), rows.map((row) => row.eulerError))).toBeLessThan(1.1);
  });

  it("observes fourth-order convergence for RK4", () => {
    const rows = errorVsStep(DEFAULT_LOGISTIC_PARAMS, [8, 4, 2, 1]);
    expect(observedOrder(rows.map((row) => row.h), rows.map((row) => row.rk4Error))).toBeGreaterThan(3.8);
    expect(observedOrder(rows.map((row) => row.h), rows.map((row) => row.rk4Error))).toBeLessThan(4.2);
  });

  it("RK4 is more accurate than Euler for every tested step", () => {
    for (const row of errorVsStep(DEFAULT_LOGISTIC_PARAMS, [8, 4, 2, 1, 0.5, 0.25])) {
      expect(row.rk4Error).toBeLessThan(row.eulerError);
    }
  });
});

describe("methodCurves", () => {
  it("returns the Euler and RK4 runs at step h and the exact solution at the same times", () => {
    const params = DEFAULT_LOGISTIC_PARAMS;
    const field = logistic(params);
    const curves = methodCurves(params, 5);
    expect(curves.euler).toEqual(euler(field, [params.B0], 0, 180, 5));
    expect(curves.rk4).toEqual(rk4(field, [params.B0], 0, 180, 5));
    expect(curves.exact).toEqual(curves.rk4.t.map((t) => logisticExact(t, params)));
  });
});
