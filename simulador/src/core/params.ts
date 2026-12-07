/**
 * Default parameters for the quinoa models, consolidated from
 * docs/parametros.md (Altiplano Sur y Central de Bolivia).
 *
 * STATUS CONVENTION: every value carries its classification
 * ("reported" = explicit scalar in a verifiable source table/page;
 * "estimated" = derived rate, calibration, or curve fit) and a short
 * source name. Full citations live in docs/parametros.md section 4.
 *
 * UNITS: the coupled system is simulated at PLANT scale so the
 * calibrated attack and damage rates apply directly:
 *   B [g MS/plant]  (docs give kg MS/ha too: 1 g/plant = 30 kg/ha at
 *                    the traditional 30,000 plants/ha density)
 *   P [larvae/plant]
 *   E [parasitoids/plant]
 *   t [days]
 */

/** Optional seasonal rainfall modulation: r(t) = r0 * (1 + eps * sin(2*pi*t/T)). */
export interface Seasonal {
  /** Base (mean) growth rate r0 of the modulation [1/day]. */
  r0: number;
  /** Relative amplitude of the modulation (dimensionless). */
  epsilon: number;
  /** Period of the modulation: the campaign length [days]. */
  T: number;
}

/** Phase 1: logistic crop growth (biomass B). */
export interface LogisticParams {
  /**
   * Intrinsic growth rate used when NO seasonal modulation is given
   * [1/day]. Estimated: curve fit on Geerts et al. 2009 (Fig. 4),
   * sensitivity [0.035, 0.055].
   */
  r: number;
  /**
   * Carrying capacity: maximum crop biomass [g MS/plant]
   * (3000 kg MS/ha at 30,000 plants/ha). Estimated, Geerts et al. 2009,
   * sensitivity [2000, 4500] kg/ha.
   */
  K: number;
  /**
   * Initial biomass at emergence [g MS/plant] (30 kg/ha, ~1 g/plant).
   * Estimated as ~1% of K, sensitivity [15, 60] kg/ha.
   */
  B0: number;
  /**
   * Optional seasonal rainfall forcing r(t) = r0*(1 + eps*sin(2*pi*t/T)).
   * When present, r0 (not r) drives the growth rate.
   */
  seasonal?: Seasonal;
}

/** Phase 2: pest P and natural enemy E (predator-prey with logistic pest growth). */
export interface PestEnemyParams {
  /**
   * Pest intrinsic growth rate [1/day]. Estimated via Euler-Lotka from
   * life-cycle tables, Saravia et al. 2014, sensitivity [0.035, 0.065].
   */
  rp: number;
  /**
   * Pest carrying capacity in the standalone phase-2 model
   * [larvae/plant]. Estimated from observed field maxima,
   * Saravia et al. 2014 / Quispe et al. 2013, sensitivity [25, 60].
   */
  Kp: number;
  /**
   * Attack/search rate of the natural enemy [plant*(ind E)^-1*day^-1].
   * Estimated: calibrated to 19.8-35% natural parasitism,
   * Yabar et al. 2002 / Rasmussen et al. 2003, sensitivity [0.010, 0.045].
   */
  alpha: number;
  /**
   * Conversion efficiency of pest into enemy offspring [emergences/larva].
   * Estimated: solo parasitoid emergence probability,
   * Yabar et al. 2002, sensitivity [0.50, 0.90].
   */
  beta: number;
  /**
   * Natural mortality rate of the enemy [1/day]. Estimated: inverse of
   * the 12.5 d mean adult longevity, Saravia et al. 2014 / Yabar et al.
   * 2002, sensitivity [0.060, 0.120].
   */
  delta: number;
  /**
   * Chemical control: extra pest mortality from fumigation [1/day].
   * Estimated: calibrated to 80-90% mortality in 48-72 h (Spinosad,
   * pyrethroids), Saravia et al. 2014 / Quispe 2011, sensitivity [0.05, 0.40].
   * The climate scenarios run WITHOUT fumigation (u = 0); this value is
   * the documented rate for control-strategy experiments.
   */
  u: number;
  /**
   * Initial pest population [larvae/plant]. Estimated initial condition
   * (not reported in the sources).
   */
  P0: number;
  /**
   * Initial natural-enemy population [parasitoids/plant]. Estimated
   * initial condition (not reported in the sources).
   */
  E0: number;
}

/** Phase 3: bidirectionally coupled crop-pest-enemy system (B, P, E). */
export interface CoupledParams extends LogisticParams, PestEnemyParams {
  /**
   * Crop-to-pest carrying-capacity factor [larvae/g MS]:
   * Kp(B) = c*B (40 larvae/plant at K = 100 g MS/plant).
   * Estimated from the empirical relation Kp/K, sensitivity [0.25, 0.60].
   */
  c: number;
  /**
   * Crop damage: biomass lost per larva per day [(larva*day)^-1].
   * Estimated: calibrated from the economic injury level (4-6
   * larvae/plant) and 20-30% harvest losses, Saravia et al. 2014,
   * sensitivity [0.0004, 0.0025].
   */
  gamma: number;
  /**
   * Numerical regularizer added to Kp = c*B + eps0 so P/(c*B) never
   * divides by zero when B -> 0. Estimated (numerical parameter),
   * alternative cutoff B < Bmin = 1.0 kg/ha.
   */
  eps0: number;
}

// ---------------------------------------------------------------------------
// Documented defaults (docs/parametros.md).
// ---------------------------------------------------------------------------

/** Phase-1 logistic defaults (autonomous, no seasonal forcing). */
export const DEFAULT_LOGISTIC_PARAMS: LogisticParams = {
  r: 0.045, // estimated, Geerts et al. 2009, sensitivity [0.035, 0.055]
  K: 100, // estimated, Geerts et al. 2009 (3000 kg/ha), sensitivity [2000, 4500] kg/ha
  B0: 1, // estimated, ~1% of K (30 kg/ha), sensitivity [15, 60] kg/ha
};

/** Phase-2 pest-enemy defaults. */
export const DEFAULT_PEST_ENEMY_PARAMS: PestEnemyParams = {
  rp: 0.050, // estimated, Euler-Lotka on Saravia et al. 2014, sensitivity [0.035, 0.065]
  Kp: 40, // estimated, field maxima in Saravia et al. 2014, sensitivity [25, 60]
  alpha: 0.025, // estimated, calibrated on Yabar et al. 2002, sensitivity [0.010, 0.045]
  beta: 0.70, // estimated, Yabar et al. 2002, sensitivity [0.50, 0.90]
  delta: 0.080, // estimated, 1/12.5 d longevity, sensitivity [0.060, 0.120]
  u: 0.200, // estimated, Spinosad calibration, sensitivity [0.05, 0.40]
  P0: 0.5, // estimated initial condition (not reported)
  E0: 0.1, // estimated initial condition (not reported)
};

/** Phase-3 coupled defaults (autonomous; scenarios add seasonal forcing). */
export const DEFAULT_COUPLED_PARAMS: CoupledParams = {
  ...DEFAULT_LOGISTIC_PARAMS,
  ...DEFAULT_PEST_ENEMY_PARAMS,
  // Climate scenarios run without chemical control: the documented
  // fumigation rate (0.200) belongs to control-strategy experiments.
  u: 0,
  c: 0.40, // estimated, Kp/K relation, sensitivity [0.25, 0.60]
  gamma: 0.0010, // estimated, Saravia et al. 2014, sensitivity [0.0004, 0.0025]
  eps0: 1e-4, // estimated, numerical regularizer (docs/parametros.md Fase 3)
};

// ---------------------------------------------------------------------------
// Sensitivity ranges (exported so UI sliders can consume them later).
// Stored in the same units as the parameters above; comments give the
// original doc/parametros.md unit when it differs.
// ---------------------------------------------------------------------------

export type ParamKey =
  | "K"
  | "B0"
  | "r"
  | "r0"
  | "epsilon"
  | "rp"
  | "Kp"
  | "alpha"
  | "beta"
  | "delta"
  | "u"
  | "gamma"
  | "c"
  | "E0"
  | "tH"
  | "f";

export interface ParamRange {
  min: number;
  max: number;
}

export const PARAM_RANGES: Record<ParamKey, ParamRange> = {
  // K: [1800, 4500] kg/ha -> per-plant at 30,000 plants/ha. The docs
  // sensitivity range [2000, 4500] is extended down to 1800 kg/ha to
  // cover the documented dry-year scenario (K = 60 g/plant,
  // docs/parametros.md section 2), so every scenario preset fits its
  // slider.
  K: { min: 1800 / 30, max: 4500 / 30 },
  // B0: [15, 60] kg/ha -> per-plant.
  B0: { min: 15 / 30, max: 60 / 30 },
  r: { min: 0.035, max: 0.055 },
  // r0: docs sensitivity [0.030, 0.050] extended down to 0.025 to
  // cover the documented dry-year scenario (r0 = 0.025,
  // docs/parametros.md section 2), so every scenario preset fits its
  // slider.
  r0: { min: 0.025, max: 0.050 },
  epsilon: { min: 0.0, max: 0.8 }, // sensitivity section 3.5 of docs/parametros.md
  rp: { min: 0.035, max: 0.065 },
  Kp: { min: 25, max: 60 },
  alpha: { min: 0.010, max: 0.045 },
  beta: { min: 0.50, max: 0.90 },
  delta: { min: 0.060, max: 0.120 },
  // u: min 0 = no chemical control (the climate-scenario baseline,
  // docs/parametros.md section 2 runs u = 0); the documented
  // calibration sensitivity [0.05, 0.40] applies to ACTIVE fumigation.
  u: { min: 0, max: 0.40 },
  gamma: { min: 0.0004, max: 0.0025 },
  c: { min: 0.25, max: 0.60 },
  // E0: UI range, not from docs/parametros.md. The docs give no
  // sensitivity range for the initial natural-enemy release; 0 (no
  // biological control) to 5 parasitoids/plant spans the estimated
  // baseline E0 = 0.1 up to a large release.
  E0: { min: 0, max: 5 },
  // tH: UI range, not from docs/parametros.md. The docs report
  // radiative frosts on days 115-125 (Winkel et al. 2009); the slider
  // widens it to explore earlier/later frost events within the
  // campaign.
  tH: { min: 60, max: 170 },
  // f: UI range, not from docs/parametros.md. The docs report 30-55%
  // foliar damage (Jacobsen et al. 2005); the slider adds 0 for a
  // damage-free (but still frost-marked) year.
  f: { min: 0, max: 0.55 },
};

/** Slider params of the coupled model, plus the frost pulse controls. */
export const SLIDER_PARAM_KEYS: ParamKey[] = [
  "r0",
  "epsilon",
  "K",
  "rp",
  "alpha",
  "beta",
  "delta",
  "gamma",
  "c",
  "u",
  "E0",
  "tH",
  "f",
];

/** Clamps a value into a parameter range (UI sliders and presets). */
export function clampToRange(value: number, range: ParamRange): number {
  return Math.min(Math.max(value, range.min), range.max);
}

// Frost pulse parameters (docs/parametros.md Fase 4).
/** Day of the critical frost event [days]. Reported, Winkel et al. 2009 (days 115-125). */
export const FROST_DAY = 120;
/** Fraction of biomass destroyed by the frost. Reported, Jacobsen et al. 2005 (30-55%). */
export const FROST_FRACTION = 0.40;
