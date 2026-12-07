import { describe, expect, it } from "vitest";
import { CAMPAIGN_DAYS, runScenario, SCENARIO_ORDER, SCENARIOS } from "./scenarios";
import { FROST_DAY, FROST_FRACTION, PARAM_RANGES } from "./params";

describe("climate scenarios", () => {
  it("runs every scenario to the end of the campaign without NaN and with B, P, E >= 0", () => {
    for (const name of SCENARIO_ORDER) {
      const solution = runScenario(name);
      const last = solution.t.length - 1;
      expect(solution.t[last]).toBeCloseTo(CAMPAIGN_DAYS, 6);
      for (const [B, P, E] of solution.y) {
        expect(Number.isFinite(B)).toBe(true);
        expect(Number.isFinite(P)).toBe(true);
        expect(Number.isFinite(E)).toBe(true);
        // >= 0 with a tiny tolerance for solver float noise at zero.
        expect(B).toBeGreaterThanOrEqual(-1e-9);
        expect(P).toBeGreaterThanOrEqual(-1e-9);
        expect(E).toBeGreaterThanOrEqual(-1e-9);
      }
    }
  });

  it("the frost scenario actually drops the crop biomass at tH", () => {
    const solution = runScenario("frost");
    // The sample AT tH is the post-pulse state B(tH+); the previous
    // sample (tH - h) is the closest pre-pulse one in the merged array.
    const idx = solution.t.findIndex((t) => t >= FROST_DAY);
    const before = solution.y[idx - 1][0];
    const after = solution.y[idx][0];
    expect(after).toBeLessThan(before); // a real drop happened
    expect(after).toBeGreaterThan(before * 0.59); // pulse is exactly 0.40
    expect(after).toBeLessThan(before * 0.61);
  });

  it("covers exactly the four documented scenarios", () => {
    expect(SCENARIO_ORDER).toEqual(["normal", "dry", "frost", "veryRainy"]);
  });
});

describe("params match docs/parametros.md", () => {
  it("uses T = 180 for every scenario season", () => {
    for (const name of SCENARIO_ORDER) {
      expect(SCENARIOS[name].params.seasonal?.T).toBe(180);
    }
  });

  it("uses t_h = 120 and f = 0.40 for the frost scenario", () => {
    expect(SCENARIOS.frost.frost).toEqual({ tH: FROST_DAY, f: FROST_FRACTION });
    expect(FROST_DAY).toBe(120);
    expect(FROST_FRACTION).toBe(0.40);
  });

  it("keeps the documented per-scenario rates", () => {
    expect(SCENARIOS.normal.params.seasonal?.r0).toBe(0.040);
    expect(SCENARIOS.normal.params.seasonal?.epsilon).toBe(0.40);
    expect(SCENARIOS.dry.params.seasonal?.r0).toBe(0.025);
    expect(SCENARIOS.dry.params.seasonal?.epsilon).toBe(0.20);
    expect(SCENARIOS.dry.params.rp).toBe(0.065);
    expect(SCENARIOS.dry.params.delta).toBe(0.100);
    expect(SCENARIOS.veryRainy.params.seasonal?.r0).toBe(0.050);
    expect(SCENARIOS.veryRainy.params.seasonal?.epsilon).toBe(0.60);
    expect(SCENARIOS.veryRainy.params.rp).toBe(0.035);
  });

  it("keeps the documented shared parameters", () => {
    expect(SCENARIOS.normal.params.r).toBe(0.045); // estimated, Geerts et al. 2009
    expect(SCENARIOS.normal.params.K).toBe(100); // g/plant = 3000 kg/ha
    expect(SCENARIOS.normal.params.B0).toBe(1); // g/plant = 30 kg/ha
    expect(SCENARIOS.normal.params.rp).toBe(0.050);
    expect(SCENARIOS.normal.params.alpha).toBe(0.025);
    expect(SCENARIOS.normal.params.beta).toBe(0.70);
    expect(SCENARIOS.normal.params.delta).toBe(0.080);
    expect(SCENARIOS.normal.params.gamma).toBe(0.0010);
    expect(SCENARIOS.normal.params.c).toBe(0.40);
    expect(SCENARIOS.normal.params.eps0).toBe(1e-4);
  });

  it("exposes sensitivity ranges for sliders", () => {
    // K min extended to 1800/30 so the dry-year scenario (K = 60 g/plant) fits its slider.
    expect(PARAM_RANGES.K).toEqual({ min: 1800 / 30, max: 4500 / 30 });
    expect(PARAM_RANGES.epsilon).toEqual({ min: 0.0, max: 0.8 });
    expect(PARAM_RANGES.gamma).toEqual({ min: 0.0004, max: 0.0025 });
  });
});
