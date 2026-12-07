import { phase2Equilibria, type EquilibriumKind } from "./phasePlane";
import type { PestEnemyParams } from "./params";

export interface BifurcationPoint {
  u: number;
  label: "origin" | "pest only" | "coexistence";
  P: number;
  stable: boolean;
  kind: EquilibriumKind;
}

export interface CriticalU {
  uCoexistence: number;
  uExtinction: number;
}

export function bifurcationDiagram(params: PestEnemyParams, uValues: number[]): BifurcationPoint[] {
  return uValues.flatMap((u) => phase2Equilibria({ ...params, u }).map((equilibrium) => ({
    u,
    label: equilibrium.label,
    P: equilibrium.point[0],
    stable: equilibrium.stable,
    kind: equilibrium.kind,
  })));
}

export function criticalU(params: PestEnemyParams): CriticalU {
  return {
    uCoexistence: params.rp * (1 - params.delta / (params.beta * params.alpha * params.Kp)),
    uExtinction: params.rp,
  };
}
