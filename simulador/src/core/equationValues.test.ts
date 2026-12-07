import { describe, expect, it } from "vitest";
import { equationValues, formatCoefficient } from "./equationValues";
import { SCENARIOS } from "./scenarios";

describe("formatCoefficient", () => {
  it("keeps three significant digits and trims trailing zeros", () => {
    expect(formatCoefficient(0.04)).toBe("0.04");
    expect(formatCoefficient(0.0175)).toBe("0.0175");
    expect(formatCoefficient(100)).toBe("100");
    expect(formatCoefficient(0.123456)).toBe("0.123");
    expect(formatCoefficient(0)).toBe("0");
  });
});

describe("equationValues", () => {
  it("substitutes the current parameters, including beta*alpha and the seasonal rate", () => {
    const { params, frost } = SCENARIOS.normal;
    const v = equationValues(params, frost);
    expect(v.K).toBe(formatCoefficient(params.K));
    expect(v.gamma).toBe(formatCoefficient(params.gamma));
    expect(v.betaAlpha).toBe(formatCoefficient(params.beta * params.alpha));
    expect(v.seasonal).toEqual({
      r0: formatCoefficient(params.seasonal!.r0),
      epsilon: formatCoefficient(params.seasonal!.epsilon),
      T: formatCoefficient(params.seasonal!.T),
    });
    expect(v.frost).toBeNull();
  });

  it("uses the constant rate r when there is no seasonal forcing", () => {
    const params = { ...SCENARIOS.normal.params, seasonal: undefined };
    const v = equationValues(params, null);
    expect(v.seasonal).toBeNull();
    expect(v.r).toBe(formatCoefficient(params.r));
  });

  it("reports the frost pulse when the scenario has one", () => {
    const { params, frost } = SCENARIOS.frost;
    const v = equationValues(params, frost);
    expect(v.frost).toEqual({ tH: formatCoefficient(frost!.tH), keep: formatCoefficient(1 - frost!.f) });
  });
});
