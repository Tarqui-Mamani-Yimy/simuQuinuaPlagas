import { describe, expect, it } from "vitest";
import { DEFAULT_PEST_ENEMY_PARAMS } from "./params";
import { pestEnemy } from "./models";
import {
  classify,
  directionField,
  phase2Equilibria,
  trajectories,
} from "./phasePlane";

const BASE = { ...DEFAULT_PEST_ENEMY_PARAMS, u: 0 };

function byLabel(params: typeof BASE) {
  return Object.fromEntries(phase2Equilibria(params).map((e) => [e.label, e]));
}

describe("phase-2 equilibria (P, E)", () => {
  it("coexistence is a stable focus at (4.5714, 1.7714) with eigenvalues -0.002857 +/- 0.059453i", () => {
    const eq = byLabel(BASE).coexistence;
    expect(eq).toBeDefined();
    expect(eq!.point[0]).toBeCloseTo(4.5714, 4);
    expect(eq!.point[1]).toBeCloseTo(1.7714, 4);
    expect(eq!.eigenvalues[0].re).toBeCloseTo(-0.002857, 6);
    expect(Math.abs(eq!.eigenvalues[0].im)).toBeCloseTo(0.059453, 6);
    expect(eq!.kind).toBe("stable focus");
  });

  it("origin is a saddle at u = 0 and a stable node at u = 0.2", () => {
    expect(byLabel(BASE).origin!.kind).toBe("saddle");
    expect(byLabel({ ...BASE, u: 0.2 }).origin!.kind).toBe("stable node");
  });

  it("only the origin is valid once u > rp", () => {
    const labels = phase2Equilibria({ ...BASE, u: 0.2 }).map((e) => e.label);
    expect(labels).toEqual(["origin"]);
  });

  it("the vector field vanishes at every equilibrium (1e-9)", () => {
    for (const u of [0, 0.02, 0.2]) {
      const params = { ...BASE, u };
      const f = pestEnemy(params);
      for (const eq of phase2Equilibria(params)) {
        for (const d of f(0, eq.point)) expect(Math.abs(d)).toBeLessThan(1e-9);
      }
    }
  });
});

describe("classify (trace / determinant)", () => {
  it("covers every case", () => {
    expect(classify(-1, -1)).toBe("saddle");
    expect(classify(-3, 1)).toBe("stable node");
    expect(classify(3, 1)).toBe("unstable node");
    expect(classify(-0.1, 1)).toBe("stable focus");
    expect(classify(0.1, 1)).toBe("unstable focus");
    expect(classify(0, 1)).toBe("center");
  });
});

describe("directionField", () => {
  it("every arrow has unit length or is zero", () => {
    const arrows = directionField(BASE, { pMin: 0, pMax: 45, eMin: 0, eMax: 6, n: 12 });
    expect(arrows).toHaveLength(144);
    for (const a of arrows) {
      const len = Math.hypot(a.dP, a.dE);
      expect(len === 0 || Math.abs(len - 1) < 1e-12).toBe(true);
    }
  });
});

describe("trajectories", () => {
  it("returns one non-negative path per initial point, starting at that point", () => {
    const starts: [number, number][] = [
      [1, 0.5],
      [30, 3],
    ];
    const paths = trajectories(BASE, starts, 0.5, 200);
    expect(paths).toHaveLength(2);
    paths.forEach((path, i) => {
      expect(path[0]).toEqual(starts[i]);
      for (const [P, E] of path) {
        expect(Number.isFinite(P) && Number.isFinite(E)).toBe(true);
        expect(P).toBeGreaterThanOrEqual(0);
        expect(E).toBeGreaterThanOrEqual(0);
      }
    });
  });
});
