import { describe, expect, it } from "vitest";
import { eulerWithFrost, integrateWithFrost, rk4WithFrost } from "./events";
import { euler, rk4, type Solution, type VectorField } from "./solvers";

const T0 = 0;
const T1 = 180;
const H = 0.1;
const FROST = { tH: 120, f: 0.4 };

/** A frozen field: dynamics do nothing, so the pulse is the only change. */
const frozenField: VectorField = () => [0, 0];

/** Simple 2D field (crop growth + pest decay) for structural checks. */
const cropPestField: VectorField = (_t, y) => [0.05 * y[0] * (1 - y[0] / 100), -0.08 * y[1]];

describe("frost pulse", () => {
  it("sets B right after tH to (1 - f) * B right before tH, leaving P and E unchanged", () => {
    // With zero dynamics the sample just before tH is still the initial
    // state, so the exact pulse relation is directly observable in the
    // merged solution.
    const solution = rk4WithFrost(frozenField, [50, 3, 7], T0, T1, H, FROST);
    const idx = solution.t.findIndex((t) => t >= FROST.tH);
    const before = solution.y[idx - 1];
    const after = solution.y[idx];
    expect(after[0]).toBeCloseTo((1 - FROST.f) * before[0], 9);
    expect(after[1]).toBe(before[1]);
    expect(after[2]).toBe(before[2]);
  });

  it("keeps the pulse exact for the real crop-pest dynamics too", () => {
    const solution = rk4WithFrost(cropPestField, [50, 3], T0, T1, H, FROST);
    const idx = solution.t.findIndex((t) => t >= FROST.tH);
    // The uninterrupted run to tH gives B(tH-): identical dynamics up to
    // the pulse, so it is exactly the pre-pulse state.
    const plain = rk4(cropPestField, [50, 3], T0, FROST.tH, H);
    const pre = plain.y[plain.y.length - 1];
    const at = solution.y[idx];
    expect(at[0]).toBeCloseTo((1 - FROST.f) * pre[0], 9);
    expect(at[1]).toBe(pre[1]);
  });

  it("works through the generic integrateWithFrost with euler as well", () => {
    const solution = eulerWithFrost(cropPestField, [50, 3], T0, T1, H, FROST);
    const idx = solution.t.findIndex((t) => t >= FROST.tH);
    const plain = euler(cropPestField, [50, 3], T0, FROST.tH, H);
    const pre = plain.y[plain.y.length - 1];
    expect(solution.y[idx][0]).toBeCloseTo((1 - FROST.f) * pre[0], 9);
    expect(solution.y[idx][1]).toBe(pre[1]);
  });

  it("matches a manually split run of the plain solver", () => {
    const merged = rk4WithFrost(cropPestField, [50, 3], T0, T1, H, FROST);
    const first = rk4(cropPestField, [50, 3], T0, FROST.tH, H);
    const lastState = first.y[first.y.length - 1];
    const pulsed = [...lastState];
    pulsed[0] = (1 - FROST.f) * pulsed[0];
    const second = rk4(cropPestField, pulsed, FROST.tH, T1, H);
    expect(merged.t).toEqual([...first.t.slice(0, -1), ...second.t]);
    expect(merged.y).toEqual([...first.y.slice(0, -1), ...second.y]);
  });

  it("does not disturb the trajectory before the frost", () => {
    const merged = rk4WithFrost(cropPestField, [50, 3], T0, T1, H, FROST);
    const plain = rk4(cropPestField, [50, 3], T0, T1, H);
    // All samples strictly before tH come from the same plain run.
    const idx = merged.t.findIndex((t) => t >= FROST.tH);
    for (let i = 0; i < idx; i++) {
      expect(merged.t[i]).toBe(plain.t[i]);
      expect(merged.y[i]).toEqual(plain.y[i]);
    }
  });
});

describe("merged solution", () => {
  it("has strictly increasing times with no duplicated samples", () => {
    const solution = rk4WithFrost(cropPestField, [50, 3], T0, T1, H, FROST);
    for (let i = 1; i < solution.t.length; i++) {
      expect(solution.t[i]).toBeGreaterThan(solution.t[i - 1]);
    }
    expect(solution.t.length).toBe(solution.y.length);
  });

  it("returns a single plain run when there is no frost event", () => {
    const plain = rk4(cropPestField, [50, 3], T0, T1, H);
    const merged: Solution = integrateWithFrost(rk4, cropPestField, [50, 3], T0, T1, H, null);
    expect(merged.t).toEqual(plain.t);
    expect(merged.y).toEqual(plain.y);
  });

  it("ignores a frost event outside the integration window", () => {
    const plain = euler(cropPestField, [50, 3], T0, T1, H);
    const outside = eulerWithFrost(cropPestField, [50, 3], T0, T1, H, { tH: 300, f: 0.4 });
    expect(outside.t).toEqual(plain.t);
    expect(outside.y).toEqual(plain.y);
  });
});
