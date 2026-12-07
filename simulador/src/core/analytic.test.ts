import { describe, expect, it } from "vitest";
import { logisticExact } from "./analytic";

describe("logisticExact", () => {
  it("starts at B0", () => {
    expect(logisticExact(0, { r: 0.1, K: 100, B0: 5 })).toBeCloseTo(5, 12);
  });

  it("approaches K as t grows", () => {
    const late = logisticExact(500, { r: 0.1, K: 100, B0: 5 });
    expect(late).toBeGreaterThan(99.9);
  });

  it("matches the closed form at a known point", () => {
    // r = 0.1, K = 100, B0 = 5, t = 10:
    // B(10) = 100 / (1 + 19 * e^-1)
    const expected = 100 / (1 + 19 * Math.exp(-1));
    expect(logisticExact(10, { r: 0.1, K: 100, B0: 5 })).toBeCloseTo(expected, 12);
  });
});
