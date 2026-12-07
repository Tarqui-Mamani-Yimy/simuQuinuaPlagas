/**
 * One-shot coupled simulation runner for the UI.
 *
 * Reuses the exact building blocks of runScenario (the `coupled`
 * vector field from models.ts — which owns `seasonalRate` —,
 * `integrateWithFrost` and `rk4`) so the sliders and the scenario
 * presets always integrate the SAME system. Pure TypeScript: no React.
 */

import { integrateWithFrost, type FrostEvent } from "./events";
import { coupled } from "./models";
import type { CoupledParams } from "./params";
import { rk4, type Solution } from "./solvers";

/** Campaign length in days; must equal the seasonal period T. Reported, Bonifacio et al. 2012. */
export const CAMPAIGN_DAYS = 180;

export interface SimulationOptions {
  /** Integration step [days]. Defaults to 0.1, as in runScenario. */
  h?: number;
  /** Frost pulse applied to the crop biomass, or null for a frost-free year. */
  frost?: FrostEvent | null;
}

/**
 * Integrates the coupled (B, P, E) system over one campaign with RK4,
 * applying the optional frost pulse. The scenes and charts only replay
 * the returned arrays.
 */
export function runSimulation(params: CoupledParams, options: SimulationOptions = {}): Solution {
  const h = options.h ?? 0.1;
  const field = coupled(params);
  return integrateWithFrost(
    rk4,
    field,
    [params.B0, params.P0, params.E0],
    0,
    CAMPAIGN_DAYS,
    h,
    options.frost ?? null,
  );
}

/** Final biomass B(180): the crop-yield proxy at harvest [g MS/plant]. */
export function finalBiomass(solution: Solution): number {
  return solution.y[solution.y.length - 1][0];
}

/**
 * Harvest yield loss [%] versus the same parameters (and the same
 * frost pulse) with a pest-free baseline (P0 = 0):
 *
 *   loss = (B_baseline(180) - B(180)) / B_baseline(180) * 100
 */
export function yieldLossPercent(params: CoupledParams, options: SimulationOptions = {}): number {
  const withPest = finalBiomass(runSimulation(params, options));
  const withoutPest = finalBiomass(runSimulation({ ...params, P0: 0 }, options));
  if (withoutPest <= 0) return 0;
  return ((withoutPest - withPest) / withoutPest) * 100;
}
