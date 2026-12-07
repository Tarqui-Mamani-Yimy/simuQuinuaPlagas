import { describe, expect, it } from "vitest";
import { runScenario, SCENARIO_ORDER, SCENARIOS } from "./scenarios";
import { finalBiomass, runSimulation, yieldLossPercent } from "./simulation";

describe("runSimulation vs runScenario", () => {
  for (const name of SCENARIO_ORDER) {
    it(`runSimulation with the ${name} scenario's params equals runScenario("${name}") exactly`, () => {
      const scenario = SCENARIOS[name];
      const viaScenario = runScenario(name);
      const direct = runSimulation(scenario.params, { frost: scenario.frost });
      expect(direct.t).toEqual(viaScenario.t);
      expect(direct.y).toEqual(viaScenario.y);
    });
  }
});

describe("yield loss versus the pest-free baseline", () => {
  it("is 0 when the pest starts at zero (P0 = 0)", () => {
    const params = { ...SCENARIOS.normal.params, P0: 0 };
    expect(yieldLossPercent(params)).toBe(0);
    // The pest stays exactly at 0 for the whole campaign.
    const solution = runSimulation(params);
    expect(solution.y.every(([, P]) => P === 0)).toBe(true);
  });

  it("is positive for the default (normal) scenario parameters", () => {
    const loss = yieldLossPercent(SCENARIOS.normal.params);
    expect(loss).toBeGreaterThan(0);
    // Sanity: the pest-free baseline harvests the full logistic yield.
    expect(finalBiomass(runSimulation({ ...SCENARIOS.normal.params, P0: 0 }))).toBeGreaterThan(
      finalBiomass(runSimulation(SCENARIOS.normal.params)),
    );
  });
});
