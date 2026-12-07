import { describe, expect, it } from "vitest";
import { DEFAULT_PEST_ENEMY_PARAMS } from "./params";
import { bifurcationDiagram, criticalU } from "./bifurcation";

const BASE = { ...DEFAULT_PEST_ENEMY_PARAMS, u: 0 };

describe("phase-2 bifurcation diagram", () => {
  it("computes the coexistence and extinction thresholds", () => {
    const critical = criticalU(BASE);
    expect(critical.uCoexistence).toBeCloseTo(0.05 * (1 - 4.571428571428571 / 40), 9);
    expect(critical.uExtinction).toBeCloseTo(0.05, 9);
  });

  it("has a stable coexistence branch just below its threshold", () => {
    const u = criticalU(BASE).uCoexistence - 1e-4;
    const coexistence = bifurcationDiagram(BASE, [u]).find((point) => point.label === "coexistence");
    expect(coexistence).toBeDefined();
    expect(coexistence!.stable).toBe(true);
  });

  it("has a stable pest-only branch and saddle origin between thresholds", () => {
    const critical = criticalU(BASE);
    const u = (critical.uCoexistence + critical.uExtinction) / 2;
    const points = bifurcationDiagram(BASE, [u]);
    expect(points.find((point) => point.label === "pest only")!.stable).toBe(true);
    expect(points.find((point) => point.label === "origin")!.kind).toBe("saddle");
  });

  it("leaves only a stable origin above extinction threshold", () => {
    const points = bifurcationDiagram(BASE, [criticalU(BASE).uExtinction + 1e-4]);
    expect(points).toHaveLength(1);
    expect(points[0].label).toBe("origin");
    expect(points[0].stable).toBe(true);
  });
});
