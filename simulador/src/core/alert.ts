/**
 * Economic damage threshold alert for the kcona kcona pest (P).
 *
 * The economic damage threshold is 4-6 larvae per plant (Saravia et
 * al. 2014, via docs/parametros.md — the same source the gamma damage
 * rate was calibrated against). Pure TypeScript: no React.
 */

export type AlertStatus = "controlled" | "warning" | "outbreak" | "extinct";

/** Lower bound of the economic damage threshold [larvae/plant]. Reported, Saravia et al. 2014. */
export const DAMAGE_THRESHOLD_LOW = 4;
/** Upper bound of the economic damage threshold [larvae/plant]. Reported, Saravia et al. 2014. */
export const DAMAGE_THRESHOLD_HIGH = 6;
/** Below this pest population the pest counts as extinct [larvae/plant]. Estimated numerical cutoff. */
export const PEST_EXTINCTION_LEVEL = 0.01;

/**
 * Alert status for a pest population P [larvae/plant]:
 *
 * - "extinct"    (gray)  when P < 0.01
 * - "controlled" (green) when P < 4
 * - "warning"    (yellow) when 4 <= P <= 6
 * - "outbreak"   (red)   when P > 6
 *
 * Extinction is checked first so near-zero populations report
 * "extinct" instead of "controlled".
 */
export function alertStatus(P: number): AlertStatus {
  if (P < PEST_EXTINCTION_LEVEL) return "extinct";
  if (P > DAMAGE_THRESHOLD_HIGH) return "outbreak";
  if (P >= DAMAGE_THRESHOLD_LOW) return "warning";
  return "controlled";
}
