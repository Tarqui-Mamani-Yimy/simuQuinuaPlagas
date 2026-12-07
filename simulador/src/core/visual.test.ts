import { describe, expect, it } from "vitest";
import { damageColor, particleCount } from "./visual";

describe("damageColor", () => {
  it("returns the healthy green at zero pressure", () => {
    expect(damageColor(0)).toEqual([0.365, 0.612, 0.227]);
  });

  it("returns the dry brown at full pressure", () => {
    expect(damageColor(1)).toEqual([0.541, 0.435, 0.227]);
  });

  it("clamps out-of-range pressures", () => {
    expect(damageColor(-3)).toEqual(damageColor(0));
    expect(damageColor(7)).toEqual(damageColor(1));
  });

  it("interpolates exactly inside each half of the ramp", () => {
    // First half: healthy green -> yellowing at t = 0.5.
    const quarter = damageColor(0.25);
    expect(quarter[0]).toBeCloseTo((0.365 + 0.831) / 2, 12);
    expect(quarter[1]).toBeCloseTo((0.612 + 0.765) / 2, 12);
    // Second half: yellowing -> damaged brown at t = 0.5.
    const threeQuarters = damageColor(0.75);
    expect(threeQuarters[0]).toBeCloseTo((0.831 + 0.541) / 2, 12);
    expect(threeQuarters[2]).toBeCloseTo((0.29 + 0.227) / 2, 12);
  });

  it("keeps the leaf yellowish (not brown) at moderate pressure", () => {
    const [, g] = damageColor(0.5);
    expect(g).toBeGreaterThan(0.6);
  });
});

describe("particleCount", () => {
  it("is 0 for zero, negative or non-finite values", () => {
    expect(particleCount(0, 10, 100)).toBe(0);
    expect(particleCount(-2, 10, 100)).toBe(0);
    expect(particleCount(Number.NaN, 10, 100)).toBe(0);
  });

  it("is proportional to value/scale", () => {
    expect(particleCount(5, 10, 200)).toBe(100);
    expect(particleCount(2.5, 10, 200)).toBe(50);
  });

  it("caps at the cap for large values", () => {
    expect(particleCount(10, 10, 200)).toBe(200);
    expect(particleCount(1000, 10, 200)).toBe(200);
  });

  it("returns 0 for a degenerate scale or cap", () => {
    expect(particleCount(5, 0, 100)).toBe(0);
    expect(particleCount(5, 10, 0)).toBe(0);
  });

  it("never exceeds the cap while growing", () => {
    let prev = 0;
    for (let v = 0; v <= 20; v += 0.5) {
      const n = particleCount(v, 10, 150);
      expect(n).toBeGreaterThanOrEqual(prev);
      expect(n).toBeLessThanOrEqual(150);
      prev = n;
    }
  });
});
