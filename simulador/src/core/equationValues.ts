/**
 * Display values for the model equations panel: the current parameters,
 * formatted for substitution into dB/dt, dP/dt and dE/dt. Pure helpers,
 * no React.
 */

import type { FrostEvent } from "./events";
import type { CoupledParams } from "./params";

/** Three significant digits without trailing zeros (0.04, 0.0175, 100). */
export function formatCoefficient(x: number): string {
  if (x === 0) return "0";
  return Number(x.toPrecision(3)).toString();
}

export interface EquationValues {
  r: string;
  seasonal: { r0: string; epsilon: string; T: string } | null;
  K: string;
  gamma: string;
  rp: string;
  c: string;
  alpha: string;
  u: string;
  betaAlpha: string;
  delta: string;
  B0: string;
  P0: string;
  E0: string;
  /** Frost pulse B(tH+) = keep * B(tH-), or null without frost. */
  frost: { tH: string; keep: string } | null;
}

export function equationValues(params: CoupledParams, frost: FrostEvent | null | undefined): EquationValues {
  const f = formatCoefficient;
  return {
    r: f(params.r),
    seasonal: params.seasonal
      ? { r0: f(params.seasonal.r0), epsilon: f(params.seasonal.epsilon), T: f(params.seasonal.T) }
      : null,
    K: f(params.K),
    gamma: f(params.gamma),
    rp: f(params.rp),
    c: f(params.c),
    alpha: f(params.alpha),
    u: f(params.u),
    betaAlpha: f(params.beta * params.alpha),
    delta: f(params.delta),
    B0: f(params.B0),
    P0: f(params.P0),
    E0: f(params.E0),
    frost: frost ? { tH: f(frost.tH), keep: f(1 - frost.f) } : null,
  };
}
