import { describe, expect, it } from "vitest";
import { alertStatus, PEST_EXTINCTION_LEVEL } from "./alert";
import { SCENARIO_ORDER, SCENARIOS, runScenario } from "./scenarios";
import { finalBiomass, runSimulation } from "./simulation";
import { BIOLOGICAL_E0, CHEMICAL_U, compareScenarios, compareStrategies } from "./strategies";

describe("control strategy comparisons", () => {
  it("chemical strategy drives normal-scenario pest below extinction", () => {
    const row = compareStrategies(SCENARIOS.normal.params).find((item) => item.name === "chemical");
    expect(row).toBeDefined();
    expect(row!.solution.y[row!.solution.y.length - 1][1]).toBeLessThan(PEST_EXTINCTION_LEVEL);
    expect(row!.alert).toBe(alertStatus(row!.solution.y[row!.solution.y.length - 1][1]));
  });

  it("biological strategy has a lower peak pest population than no control", () => {
    const rows = compareStrategies(SCENARIOS.normal.params);
    const none = rows.find((item) => item.name === "none")!;
    const biological = rows.find((item) => item.name === "biological")!;
    expect(biological.peakPest).toBeLessThan(none.peakPest);
  });

  it("none equals the direct u=0 simulation", () => {
    const params = SCENARIOS.normal.params;
    const row = compareStrategies(params).find((item) => item.name === "none")!;
    const direct = runSimulation({ ...params, u: 0 });
    expect(row.solution).toEqual(direct);
    expect(row.finalBiomass).toBe(finalBiomass(direct));
    expect(CHEMICAL_U).toBeGreaterThan(0);
    expect(BIOLOGICAL_E0).toBeGreaterThanOrEqual(params.E0);
  });
});

describe("climate scenario comparison", () => {
  it("returns the scenario order and direct final biomass values", () => {
    const rows = compareScenarios();
    expect(rows.map((row) => row.name)).toEqual(SCENARIO_ORDER);
    rows.forEach((row, index) => {
      const name = SCENARIO_ORDER[index];
      expect(row.finalBiomass).toBe(finalBiomass(runScenario(name)));
    });
  });
});
