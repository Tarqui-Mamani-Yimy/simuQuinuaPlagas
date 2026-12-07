import { describe, expect, it } from "vitest";
import {
  computeEquilibria,
  autonomousCoupledField,
  coupledJacobian,
  routhHurwitzStable,
  type Matrix3,
} from "./equilibria";
import { DEFAULT_COUPLED_PARAMS } from "./params";

/** Autonomous analysis params: seasonal off, eps0 = 0, u = 0. */
const BASE = { ...DEFAULT_COUPLED_PARAMS, u: 0, seasonal: undefined, eps0: 0 };

function byLabel(equilibria: ReturnType<typeof computeEquilibria>) {
  return Object.fromEntries(equilibria.map((e) => [e.label, e]));
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

describe("equilibria at default params (u = 0)", () => {
  const eqs = computeEquilibria(BASE);

  it("matches the closed-form values from analisis/ANALISIS.md to 2 decimals", () => {
    const map = byLabel(eqs);
    expect(map.E1?.point).toEqual([0, 0, 0]);
    expect(round2(map.E2?.point[0] ?? NaN)).toBe(100);
    expect(round2(map.E3?.point[0] ?? NaN)).toBe(52.94);
    expect(round2(map.E3?.point[1] ?? NaN)).toBe(21.18);
    expect(round2(map.E4?.point[0] ?? NaN)).toBe(89.84);
    expect(round2(map.E4?.point[1] ?? NaN)).toBe(4.57);
    expect(round2(map.E4?.point[2] ?? NaN)).toBe(1.75);
  });

  it("the vector field vanishes at every equilibrium (1e-9)", () => {
    const f = autonomousCoupledField(BASE);
    for (const eq of eqs) {
      for (const d of f(0, eq.point)) {
        expect(Math.abs(d)).toBeLessThan(1e-9);
      }
    }
  });

  it("classifies E4 stable, E3 and E2 unstable at u = 0", () => {
    const map = byLabel(eqs);
    expect(map.E4?.stable).toBe(true);
    expect(map.E3?.stable).toBe(false);
    expect(map.E2?.stable).toBe(false);
  });
});

describe("chemical control shifts stability (u = 0.2)", () => {
  const eqs = computeEquilibria({ ...BASE, u: 0.2 });

  it("E2 becomes stable once u > rp", () => {
    const map = byLabel(eqs);
    expect(map.E2?.stable).toBe(true);
  });

  it("E3 and E4 are not biologically valid at u = 0.2", () => {
    const map = byLabel(eqs);
    expect(map.E3).toBeUndefined();
    expect(map.E4).toBeUndefined();
  });
});

describe("Routh-Hurwitz criterion", () => {
  it("flags a Jacobian with a positive eigenvalue as unstable", () => {
    // diag(r, rp - u, -delta) with u = 0: r > 0 -> unstable.
    const J: Matrix3 = [
      [0.045, 0, 0],
      [0, 0.05, 0],
      [0, 0, -0.08],
    ];
    expect(routhHurwitzStable(J)).toBe(false);
  });

  it("accepts a Jacobian with all-negative eigenvalues as stable", () => {
    const J: Matrix3 = [
      [-0.045, 0, 0],
      [0, -0.15, 0],
      [0, 0, -0.08],
    ];
    expect(routhHurwitzStable(J)).toBe(true);
  });

  it("the analytic Jacobian matches finite differences of the field", () => {
    const params = BASE;
    const f = autonomousCoupledField(params);
    const jac = coupledJacobian(params);
    const point = [60, 3, 0.5];
    const eps = 1e-6;
    for (let i = 0; i < 3; i++) {
      const base = f(0, point);
      const up = [...point] as typeof point;
      up[i] += eps;
      const fd = f(0, up).map((v, k) => (v - base[k]) / eps);
      const analytic = jac(point as [number, number, number]).map((row) => row[i]);
      for (let k = 0; k < 3; k++) {
        expect(analytic[k]).toBeCloseTo(fd[k], 4);
      }
    }
  });
});
