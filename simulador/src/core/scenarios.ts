/**
 * The four Altiplano climate scenarios from docs/parametros.md section 2,
 * and a runner that integrates the coupled (B, P, E) system for each.
 *
 * All scenarios share the documented campaign length T = 180 days
 * (reported, Bonifacio et al. 2012, p. 12) and run WITHOUT chemical
 * control (u = 0); fumigation belongs to the control-strategy stage.
 *
 * Pure TypeScript: no React imports.
 */

import type { FrostEvent } from "./events";
import { CAMPAIGN_DAYS, runSimulation } from "./simulation";
import { DEFAULT_COUPLED_PARAMS, type CoupledParams } from "./params";
import type { Solution } from "./solvers";

/** Campaign length in days; defined in simulation.ts and re-exported here. */
export { CAMPAIGN_DAYS };

export type ScenarioName = "normal" | "dry" | "frost" | "veryRainy";

export interface Scenario {
  name: ScenarioName;
  /** English UI label. */
  label: string;
  /** Short agronomical description shown in the UI. */
  description: string;
  /** Coupled-model parameters for the scenario. */
  params: CoupledParams;
  /** Frost pulse, or null when the year has no frost event. */
  frost: FrostEvent | null;
}

function scenarioParams(overrides: Partial<CoupledParams>): CoupledParams {
  return { ...DEFAULT_COUPLED_PARAMS, ...overrides };
}

/**
 * The scenario matrix (docs/parametros.md section 2). Units are plant
 * scale: K and B0 in g MS/plant (30 kg/ha = 1 g/plant at 30,000
 * plants/ha), P in larvae/plant.
 */
export const SCENARIOS: Record<ScenarioName, Scenario> = {
  normal: {
    name: "normal",
    label: "Año normal",
    description:
      "200-250 mm de lluvia. Crecimiento estacional típico con equilibrio de parasitoides.",
    params: scenarioParams({
      seasonal: { r0: 0.040, epsilon: 0.40, T: CAMPAIGN_DAYS }, // r0 estimated, sensitivity [0.030, 0.050]; epsilon estimated (SENAMHI), sensitivity [0.0, 0.8]
      K: 100, // estimated, Geerts et al. 2009 (3000 kg/ha)
    }),
    frost: null,
  },
  dry: {
    name: "dry",
    label: "Año seco (sequía)",
    description:
      "Menos de 150 mm de lluvia. Cultivo estresado; la lluvia ya no lava los huevos ni ahoga a las larvas, por lo que la plaga se dispara y los parasitoides sufren mayor mortalidad.",
    params: scenarioParams({
      seasonal: { r0: 0.025, epsilon: 0.20, T: CAMPAIGN_DAYS }, // estimated, dry-year values from docs/parametros.md
      K: 60, // estimated, Geerts et al. 2009 (1800 kg/ha)
      rp: 0.065, // estimated, drought boosts pest success, sensitivity [0.035, 0.065]
      delta: 0.100, // estimated, higher environmental parasitoid mortality, sensitivity [0.060, 0.120]
    }),
    frost: null,
  },
  frost: {
    name: "frost",
    label: "Año con helada crítica",
    description:
      "Lluvia normal hasta el día 120, cuando una noche despejada y sin viento baja de -4 °C durante más de 4 horas. B cae un 40 % y la plaga colapsa porque su capacidad de carga Kp = c*B desaparece con el cultivo.",
    params: scenarioParams({
      seasonal: { r0: 0.040, epsilon: 0.40, T: CAMPAIGN_DAYS }, // same rainfall regime as the normal year
      K: 100, // estimated, Geerts et al. 2009 (3000 kg/ha)
    }),
    frost: {
      tH: 120, // reported, Winkel et al. 2009 (radiative frosts on days 115-125)
      f: 0.40, // reported, Jacobsen et al. 2005 (30-55% foliar damage)
    },
  },
  veryRainy: {
    name: "veryRainy",
    label: "Año muy lluvioso (húmedo)",
    description:
      "Más de 350 mm, bien distribuidos. Biomasa máxima; la lluvia lava huevos y larvas y reduce la tasa efectiva de la plaga (el riesgo de mildiu no se modela).",
    params: scenarioParams({
      seasonal: { r0: 0.050, epsilon: 0.60, T: CAMPAIGN_DAYS }, // estimated, humid-year values from docs/parametros.md
      K: 150, // estimated, Geerts et al. 2009 (4500 kg/ha)
      rp: 0.035, // estimated, rain washes eggs/larvae, sensitivity [0.035, 0.065]
    }),
    frost: null,
  },
};

/** Display order of the scenarios. */
export const SCENARIO_ORDER: ScenarioName[] = ["normal", "dry", "frost", "veryRainy"];

/**
 * Runs the coupled B-P-E system for a scenario over one campaign,
 * applying its frost pulse (if any), with RK4 at step h.
 * Delegates to runSimulation (same coupled field, same frost
 * integration, same solver), so scenario presets and the slider-driven
 * simulation share one code path. The scenes and charts only replay
 * the returned arrays.
 */
export function runScenario(name: ScenarioName, h = 0.1): Solution {
  const scenario = SCENARIOS[name];
  return runSimulation(scenario.params, { h, frost: scenario.frost });
}
