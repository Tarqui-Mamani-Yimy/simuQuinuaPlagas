import { describe, expect, it } from "vitest";
import { coupled, logistic, pestEnemy, seasonalRate } from "./models";
import { DEFAULT_COUPLED_PARAMS } from "./params";
import { rk4 } from "./solvers";

describe("seasonalRate", () => {
  it("reproduces r0*(1 + eps*sin(2*pi*t/T))", () => {
    const seasonal = { r0: 0.04, epsilon: 0.4, T: 180 };
    const expected = 0.04 * (1 + 0.4 * Math.sin((2 * Math.PI * 45) / 180));
    expect(seasonalRate(45, seasonal)).toBeCloseTo(expected, 15);
  });

  it("equals r0 at the peak (t = T/4) and trough (t = 3T/4)", () => {
    const seasonal = { r0: 0.04, epsilon: 0.4, T: 180 };
    expect(seasonalRate(45, seasonal)).toBeCloseTo(0.04 * 1.4, 12);
    expect(seasonalRate(135, seasonal)).toBeCloseTo(0.04 * 0.6, 12);
  });
});

describe("logistic", () => {
  it("has zero growth at B = 0 and at B = K", () => {
    const f = logistic({ r: 0.1, K: 100, B0: 1 });
    expect(f(0, [0])[0]).toBe(0);
    expect(f(0, [100])[0]).toBeCloseTo(0, 12);
  });

  it("applies the optional seasonal modulation to r", () => {
    const f = logistic({
      r: 0.1,
      K: 100,
      B0: 1,
      seasonal: { r0: 0.1, epsilon: 0.5, T: 10 },
    });
    // At t = T/4 the sine peaks, so r(t) = r0 * 1.5.
    const peak = f(2.5, [50])[0];
    const expected = 0.1 * 1.5 * 50 * (1 - 50 / 100);
    expect(peak).toBeCloseTo(expected, 12);
    // Without the season the growth would be smaller at the peak.
    const flat = logistic({ r: 0.1, K: 100, B0: 1 });
    expect(peak).toBeGreaterThan(flat(2.5, [50])[0]);
  });

  it("without seasonal forcing it uses the autonomous r", () => {
    const f = logistic({ r: 0.1, K: 100, B0: 1 });
    expect(f(2.5, [50])[0]).toBeCloseTo(0.1 * 50 * 0.5, 12);
  });
});

describe("coupled with/without seasonal forcing", () => {
  it("epsilon = 0 gives exactly the same solution as no seasonal r(t)", () => {
    const base = { ...DEFAULT_COUPLED_PARAMS, r: 0.04, K: 100, B0: 1 };
    const seasonal = { r0: 0.04, epsilon: 0, T: 180 };
    const withZero = rk4(coupled({ ...base, seasonal }), [base.B0, base.P0, base.E0], 0, 180, 0.1);
    const without = rk4(coupled(base), [base.B0, base.P0, base.E0], 0, 180, 0.1);
    expect(withZero.t).toEqual(without.t);
    for (let i = 0; i < without.y.length; i++) {
      expect(withZero.y[i]).toEqual(without.y[i]);
    }
  });
});

describe("pestEnemy", () => {
  it("chemical control u > rp drives the pest down", () => {
    const base = { Kp: 40, alpha: 0.025, beta: 0.7, delta: 0.08, P0: 20, E0: 1 };
    // u = 0.5 > rp = 0.3: the net per-capita rate is negative, so P
    // decays exponentially toward extinction.
    const treated = rk4(pestEnemy({ ...base, rp: 0.3, u: 0.5 }), [20, 1], 0, 120, 0.1);
    const last = treated.y[treated.y.length - 1][0];
    expect(last).toBeLessThan(1e-3);
  });
});

describe("coupled", () => {
  it("never produces NaN or Infinity when B crashes toward 0", () => {
    // Aggressive placeholder scenario: heavy pest pressure (large
    // gamma, pest sized to the crop-dependent Kp = c*B) drives the
    // crop biomass near zero, the regime where P/(c*B) would divide
    // by zero without the eps0 guard.
    const params = {
      ...DEFAULT_COUPLED_PARAMS,
      gamma: 0.5,
      rp: 0.5,
      P0: 0.5,
      E0: 0.1,
      c: 0.4,
      eps0: 1e-4,
    };
    const solution = rk4(coupled(params), [params.B0, params.P0, params.E0], 0, 180, 0.1);

    let minB = Number.POSITIVE_INFINITY;
    for (const [B, P, E] of solution.y) {
      expect(Number.isFinite(B)).toBe(true);
      expect(Number.isFinite(P)).toBe(true);
      expect(Number.isFinite(E)).toBe(true);
      minB = Math.min(minB, B);
    }
    // The scenario really pushed B near the dangerous regime.
    expect(minB).toBeLessThan(1);
  });

  it("keeps every state finite with the B = 0 degenerate point", () => {
    const f = coupled(DEFAULT_COUPLED_PARAMS);
    // Force the field straight into the B = 0 degenerate point.
    expect(f(0, [0, 10, 1]).every(Number.isFinite)).toBe(true);
    expect(f(0, [0, 0, 0]).every(Number.isFinite)).toBe(true);
  });
});
