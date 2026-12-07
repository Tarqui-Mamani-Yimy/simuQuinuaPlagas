/**
 * Pure visual mappings for the detailed 3D quinoa field: growth stages,
 * leaf loss, rain and frost intensity, and panicle colors. No React, no
 * three.js: the scenes sample the precomputed solution and feed these.
 */

import type { FrostEvent } from "./events";
import type { Seasonal } from "./params";
import { damageColor, type RGB } from "./visual";

function clamp01(x: number): number {
  return Math.min(Math.max(x, 0), 1);
}

/** Cubic smoothstep between edge0 and edge1, clamped to [0, 1]. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export interface PlantStage {
  /** Stem height as a fraction of the maximum plant height. */
  stemScale: number;
  /** Leaf size factor in (0, 1]. */
  leafScale: number;
  /** Panicle size factor in [0, 1]; 0 before flowering. */
  panicleScale: number;
}

/**
 * Maps the relative biomass g = B/K and the campaign fraction d = t/T to
 * a phenological look. Leaves and stem follow biomass. Flowering follows
 * the calendar (panicles emerge from d ~ 0.4 and are complete by
 * d ~ 0.75, as in a quinoa campaign), and their size scales with biomass
 * so a weak crop shows small panicles.
 */
export function plantStage(growth: number, campaignFraction: number): PlantStage {
  const g = clamp01(growth);
  const d = clamp01(campaignFraction);
  return {
    stemScale: g,
    leafScale: 1 - 0.7 * (1 - smoothstep(0, 0.6, g)),
    panicleScale: smoothstep(0.4, 0.75, d) * (1 - 0.55 * (1 - smoothstep(0, 0.8, g))),
  };
}

/**
 * Fraction of leaves still on the plant for a pest pressure P/(c*B):
 * 1 without pressure, down to 0.35 at full pressure.
 */
export function leafRetention(pestPressure: number): number {
  return 1 - 0.65 * clamp01(pestPressure);
}

/** Rain amplitude that maps to the strongest visible rain. */
const FULL_RAIN_EPSILON = 0.4;

/**
 * Visible rain intensity in [0, 1] from the seasonal forcing
 * r(t) = r0 * (1 + epsilon * sin(2*pi*t/T)): it follows the sine term
 * (wettest when r(t) peaks) and scales with epsilon.
 */
export function rainIntensity(t: number, seasonal: Seasonal | undefined): number {
  if (!seasonal || seasonal.epsilon <= 0) return 0;
  const phase = (1 + Math.sin((2 * Math.PI * t) / seasonal.T)) / 2;
  return phase * Math.min(1, seasonal.epsilon / FULL_RAIN_EPSILON);
}

/** Days for the visible frost to fade by a factor e. */
const FROST_FADE_DAYS = 8;

/** Visible frost level in [0, 1]: 0 before t_h, 1 on the frost day, then fading. */
export function frostLevel(t: number, frost: FrostEvent | null | undefined): number {
  if (!frost || t < frost.tH) return 0;
  return Math.exp(-(t - frost.tH) / FROST_FADE_DAYS);
}

/** Healthy panicle colors of quinoa real ecotypes: red, orange, yellow, purple. */
export const QUINOA_PANICLE_COLORS: RGB[] = [
  [0.698, 0.165, 0.165],
  [0.851, 0.467, 0.169],
  [0.89, 0.725, 0.235],
  [0.627, 0.227, 0.416],
];

/** Panicle color for a plant (seed in [0, 1)) blended toward dry brown by damage. */
export function panicleColor(seed: number, damage: number): RGB {
  const index = Math.min(Math.floor(clamp01(seed) * QUINOA_PANICLE_COLORS.length), QUINOA_PANICLE_COLORS.length - 1);
  const base = QUINOA_PANICLE_COLORS[index];
  const dry = damageColor(1);
  const t = clamp01(damage);
  return [base[0] * (1 - t) + dry[0] * t, base[1] * (1 - t) + dry[1] * t, base[2] * (1 - t) + dry[2] * t];
}
