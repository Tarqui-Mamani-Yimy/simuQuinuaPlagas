import { describe, expect, it } from "vitest";
import { clampToRange, PARAM_RANGES, SLIDER_PARAM_KEYS, type ParamKey } from "./params";
import { SCENARIO_ORDER, SCENARIOS } from "./scenarios";

describe("clampToRange", () => {
  const range = { min: 0.25, max: 0.6 };

  it("returns the value unchanged when it is inside the range", () => {
    expect(clampToRange(0.4, range)).toBe(0.4);
    expect(clampToRange(range.min, range)).toBe(range.min);
    expect(clampToRange(range.max, range)).toBe(range.max);
  });

  it("clamps values below the minimum to the minimum", () => {
    expect(clampToRange(0.1, range)).toBe(range.min);
    expect(clampToRange(-5, range)).toBe(range.min);
  });

  it("clamps values above the maximum to the maximum", () => {
    expect(clampToRange(0.9, range)).toBe(range.max);
    expect(clampToRange(100, range)).toBe(range.max);
  });
});

describe("slider parameter ranges", () => {
  it("defines a PARAM_RANGES entry for every slider parameter key", () => {
    for (const key of SLIDER_PARAM_KEYS) {
      const range = PARAM_RANGES[key as ParamKey];
      expect(range, `missing PARAM_RANGES entry for ${key}`).toBeDefined();
      expect(range.min).toBeLessThan(range.max);
    }
  });

  it("clamps any value into every slider parameter range", () => {
    for (const key of SLIDER_PARAM_KEYS) {
      const range = PARAM_RANGES[key as ParamKey];
      for (const value of [range.min - 1, range.min, (range.min + range.max) / 2, range.max, range.max + 1]) {
        const clamped = clampToRange(value, range);
        expect(clamped).toBeGreaterThanOrEqual(range.min);
        expect(clamped).toBeLessThanOrEqual(range.max);
      }
    }
  });

  it("keeps every documented scenario slider parameter inside its range", () => {
    for (const name of SCENARIO_ORDER) {
      const params = SCENARIOS[name].params;
      for (const key of SLIDER_PARAM_KEYS) {
        const range = PARAM_RANGES[key as ParamKey];
        const value =
          key === "tH"
            ? SCENARIOS[name].frost?.tH
            : key === "f"
              ? SCENARIOS[name].frost?.f
              : (params[key as keyof typeof params] as number | undefined);
        if (value === undefined) continue; // frost-less scenarios skip tH/f
        const clamped = clampToRange(value, range);
        expect(clamped, `${name}.${key} = ${value} should already be in range`).toBe(value);
      }
    }
  });
});
