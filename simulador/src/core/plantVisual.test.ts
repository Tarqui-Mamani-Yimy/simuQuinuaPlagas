import { describe, expect, it } from "vitest";
import {
  frostLevel,
  leafRetention,
  panicleColor,
  plantStage,
  rainIntensity,
  QUINOA_PANICLE_COLORS,
} from "./plantVisual";
import { damageColor } from "./visual";

describe("plantStage", () => {
  it("has no panicle before flowering, whatever the biomass", () => {
    expect(plantStage(1, 0.3).panicleScale).toBe(0);
  });

  it("has a full panicle at maturity with full biomass and a smaller one with low biomass", () => {
    expect(plantStage(1, 1).panicleScale).toBe(1);
    const low = plantStage(0.3, 1).panicleScale;
    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(1);
  });

  it("grows leaves monotonically with biomass", () => {
    const sizes = [0, 0.2, 0.4, 0.6, 1].map((g) => plantStage(g, 0.5).leafScale);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThanOrEqual(sizes[i - 1]);
    expect(sizes[0]).toBeGreaterThan(0);
    expect(sizes[sizes.length - 1]).toBe(1);
  });

  it("clamps growth and campaign fraction outside [0, 1]", () => {
    expect(plantStage(-1, -1)).toEqual(plantStage(0, 0));
    expect(plantStage(2, 2)).toEqual(plantStage(1, 1));
  });
});

describe("leafRetention", () => {
  it("keeps every leaf without pest pressure and loses leaves as pressure grows", () => {
    expect(leafRetention(0)).toBe(1);
    expect(leafRetention(0.5)).toBeLessThan(1);
    expect(leafRetention(1)).toBeLessThan(leafRetention(0.5));
    expect(leafRetention(5)).toBe(leafRetention(1));
    expect(leafRetention(1)).toBeGreaterThan(0);
  });
});

describe("rainIntensity", () => {
  const seasonal = { r0: 0.04, epsilon: 0.4, T: 180 };

  it("is zero without seasonal forcing or with epsilon = 0", () => {
    expect(rainIntensity(45, undefined)).toBe(0);
    expect(rainIntensity(45, { ...seasonal, epsilon: 0 })).toBe(0);
  });

  it("peaks when r(t) peaks (t = T/4) and is zero at its minimum (t = 3T/4)", () => {
    expect(rainIntensity(45, seasonal)).toBeCloseTo(1, 12);
    expect(rainIntensity(135, seasonal)).toBeCloseTo(0, 12);
  });

  it("scales with the rainfall amplitude epsilon", () => {
    expect(rainIntensity(45, { ...seasonal, epsilon: 0.2 })).toBeCloseTo(0.5, 12);
  });
});

describe("frostLevel", () => {
  const frost = { tH: 120, f: 0.4 };

  it("is zero before the frost and without a frost event", () => {
    expect(frostLevel(119.9, frost)).toBe(0);
    expect(frostLevel(150, null)).toBe(0);
  });

  it("is full on the frost day and fades afterwards", () => {
    expect(frostLevel(120, frost)).toBe(1);
    expect(frostLevel(125, frost)).toBeLessThan(1);
    expect(frostLevel(125, frost)).toBeGreaterThan(frostLevel(135, frost));
    expect(frostLevel(180, frost)).toBeLessThan(0.01);
  });
});

describe("panicleColor", () => {
  it("uses the quinoa real palette when healthy", () => {
    const colors = [0, 0.3, 0.6, 0.9].map((seed) => panicleColor(seed, 0));
    for (const c of colors) expect(QUINOA_PANICLE_COLORS).toContainEqual(c);
  });

  it("turns into the dry damage brown at full damage", () => {
    expect(panicleColor(0.5, 1)).toEqual(damageColor(1));
  });
});
