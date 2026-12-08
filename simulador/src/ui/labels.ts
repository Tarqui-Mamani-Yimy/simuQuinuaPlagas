/**
 * Spanish display labels for identifiers that the core keeps in English
 * (equilibrium branches, stability kinds, control strategies). The core
 * values stay unchanged because tests and logic compare against them.
 */

import type { EquilibriumKind } from "../core/phasePlane";

export const EQUILIBRIUM_LABEL_ES: Record<string, string> = {
  origin: "Origen",
  "pest only": "Solo plaga",
  coexistence: "Coexistencia",
};

export const EQUILIBRIUM_KIND_ES: Record<EquilibriumKind, string> = {
  saddle: "punto silla",
  "stable node": "nodo estable",
  "unstable node": "nodo inestable",
  "stable focus": "foco estable",
  "unstable focus": "foco inestable",
  center: "centro",
};

export const STRATEGY_LABEL_ES: Record<string, string> = {
  none: "Sin control",
  chemical: "Químico",
  biological: "Biológico",
};
