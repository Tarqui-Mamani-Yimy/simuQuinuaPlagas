import { describe, expect, it } from "vitest";
import {
  alertStatus,
  DAMAGE_THRESHOLD_HIGH,
  DAMAGE_THRESHOLD_LOW,
  PEST_EXTINCTION_LEVEL,
} from "./alert";

describe("alert status thresholds", () => {
  it('is "extinct" below the extinction level (P = 0.009)', () => {
    expect(alertStatus(0.009)).toBe("extinct");
    expect(0.009).toBeLessThan(PEST_EXTINCTION_LEVEL);
  });

  it('is "controlled" just below the 4-larvae threshold (P = 3.99)', () => {
    expect(alertStatus(3.99)).toBe("controlled");
  });

  it('is "warning" at the lower threshold boundary (P = 4)', () => {
    expect(alertStatus(4)).toBe("warning");
    expect(DAMAGE_THRESHOLD_LOW).toBe(4);
  });

  it('is "warning" at the upper threshold boundary (P = 6)', () => {
    expect(alertStatus(6)).toBe("warning");
    expect(DAMAGE_THRESHOLD_HIGH).toBe(6);
  });

  it('is "outbreak" just above the 6-larvae threshold (P = 6.01)', () => {
    expect(alertStatus(6.01)).toBe("outbreak");
  });
});
