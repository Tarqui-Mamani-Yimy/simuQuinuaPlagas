/**
 * Pure mapping functions shared by the 3D scenes: plant damage color
 * and instanced-particle counts. No React, no three.js — scenes feed
 * these with values sampled from the precomputed solutions.
 */

export type RGB = [number, number, number];

const HEALTHY: RGB = [0.365, 0.612, 0.227]; // leaf green  (#5d9c3a)
const YELLOWING: RGB = [0.831, 0.765, 0.29]; // yellowing  (#d4c34a)
const DAMAGED: RGB = [0.541, 0.435, 0.227]; // dry brown   (#8a6f3a)

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Maps a pest pressure in [0, 1] (P / (c*B), i.e. how close the pest
 * is to the crop-dependent carrying capacity) to a plant damage color:
 * healthy green -> yellowing -> dry brown. Out-of-range pressures are
 * clamped. Returns an RGB triple with components in [0, 1].
 */
export function damageColor(pestPressure: number): RGB {
  const p = Math.min(Math.max(pestPressure, 0), 1);
  const [from, to, t] =
    p <= 0.5 ? [HEALTHY, YELLOWING, p * 2] : [YELLOWING, DAMAGED, (p - 0.5) * 2];
  return [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)];
}

/**
 * Maps a population value to a visible particle count: proportional to
 * value/scale, capped at `cap`. Non-finite values, non-positive scales
 * and negative values all map to 0.
 */
export function particleCount(value: number, scale: number, cap: number): number {
  if (!Number.isFinite(value) || !(scale > 0) || !(cap > 0)) return 0;
  const clamped = Math.max(value, 0);
  return Math.min(cap, Math.floor((clamped / scale) * cap));
}
