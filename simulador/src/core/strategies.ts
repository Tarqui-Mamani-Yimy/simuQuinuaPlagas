import { alertStatus, type AlertStatus } from "./alert";
import { PARAM_RANGES, DEFAULT_PEST_ENEMY_PARAMS, type CoupledParams } from "./params";
import { SCENARIO_ORDER, SCENARIOS, runScenario, type ScenarioName } from "./scenarios";
import { CAMPAIGN_DAYS, finalBiomass, runSimulation, yieldLossPercent } from "./simulation";
import type { FrostEvent } from "./events";
import type { Solution } from "./solvers";

export type StrategyName = "none" | "chemical" | "biological";

export interface ComparisonSummary {
  name: string;
  solution: Solution;
  finalBiomass: number;
  yieldLossPercent: number;
  alert: AlertStatus;
  peakPest: number;
}

export const CHEMICAL_U = DEFAULT_PEST_ENEMY_PARAMS.u;
export const BIOLOGICAL_E0 = PARAM_RANGES.E0.max;

function peakPest(solution: Solution): number {
  return Math.max(...solution.y.map(([, P]) => P));
}

function summary(name: string, params: CoupledParams, frost: FrostEvent | null, solution: Solution): ComparisonSummary {
  const finalP = solution.y[solution.y.length - 1][1];
  return {
    name,
    solution,
    finalBiomass: finalBiomass(solution),
    yieldLossPercent: yieldLossPercent(params, { frost }),
    alert: alertStatus(finalP),
    peakPest: peakPest(solution),
  };
}

function strategyParams(params: CoupledParams, strategy: StrategyName): CoupledParams {
  if (strategy === "chemical") return { ...params, u: CHEMICAL_U };
  if (strategy === "biological") return { ...params, u: 0, E0: BIOLOGICAL_E0 };
  return { ...params, u: 0 };
}

export function compareStrategies(params: CoupledParams, frost: FrostEvent | null = null): ComparisonSummary[] {
  return (["none", "chemical", "biological"] as StrategyName[]).map((strategy) => {
    const controlledParams = strategyParams(params, strategy);
    const solution = runSimulation(controlledParams, { frost });
    return summary(strategy, controlledParams, frost, solution);
  });
}

export function compareScenarios(): ComparisonSummary[] {
  return SCENARIO_ORDER.map((name: ScenarioName) => {
    const scenario = SCENARIOS[name];
    const solution = runScenario(name);
    return summary(name, scenario.params, scenario.frost, solution);
  });
}

export { CAMPAIGN_DAYS };
