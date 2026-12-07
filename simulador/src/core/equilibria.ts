/**
 * Equilibria and local stability of the AUTONOMOUS coupled model
 * (seasonal forcing off, eps0 = 0):
 *
 *   dB/dt = r*B*(1 - B/K) - gamma*P*B
 *   dP/dt = rp*P*(1 - P/(c*B)) - alpha*P*E - u*P
 *   dE/dt = beta*alpha*P*E - delta*E
 *
 * Pure TypeScript: no React, no three.js. The equilibria come from
 * analisis/ANALISIS.md section 4.3 (closed form) and only biologically
 * valid ones (all coordinates >= 0) are returned.
 */

import type { CoupledParams } from "./params";
import type { VectorField } from "./solvers";

export type Vec3 = [number, number, number];
export type Matrix3 = [Vec3, Vec3, Vec3];

export interface Equilibrium {
  /** Conventional label (E1..E4) used in ANALISIS.md. */
  label: string;
  /** Equilibrium coordinates (B, P, E). */
  point: Vec3;
  /** Local asymptotic stability via Routh-Hurwitz on the Jacobian. */
  stable: boolean;
}

/**
 * Pure autonomous field (eps0 = 0). At B = 0 the pest logistic term
 * degenerates (P/(c*B)); the eps0 -> 0 limit is 0 there, which the
 * guard below implements.
 */
export function autonomousCoupledField(params: CoupledParams): VectorField {
  const { r, K, rp, alpha, beta, delta, u, c, gamma } = params;
  return (_t: number, y: number[]): number[] => {
    const B = Math.max(y[0], 0);
    const P = Math.max(y[1], 0);
    const E = Math.max(y[2], 0);
    const dB = r * B * (1 - B / K) - gamma * P * B;
    const dP = c * B > 0 ? rp * P * (1 - P / (c * B)) - alpha * P * E - u * P : 0;
    const dE = beta * alpha * P * E - delta * E;
    return [dB, dP, dE];
  };
}

/**
 * Analytic Jacobian of the autonomous coupled model (eps0 = 0):
 *
 *   d(dB)/dB = r - 2rB/K - gamma*P        d(dB)/dP = -gamma*B
 *   d(dP)/dB = rp*P^2/(c*B^2)             d(dP)/dP = rp - 2rp*P/(c*B) - alpha*E - u
 *   d(dP)/dE = -alpha*P                   d(dE)/dP = beta*alpha*E
 *   d(dE)/dE = beta*alpha*P - delta
 *
 * At B = 0 the degenerate pest terms take their eps0 -> 0 limits
 * (d(dP)/dB = 0, d(dP)/dP = rp - alpha*E - u).
 */
export function coupledJacobian(
  params: Pick<CoupledParams, "r" | "K" | "rp" | "alpha" | "beta" | "delta" | "u" | "c" | "gamma">,
): (y: Vec3) => Matrix3 {
  const { r, K, rp, alpha, beta, delta, u, c, gamma } = params;
  return ([B, P, E]) => {
    const dBdB = r - (2 * r * B) / K - gamma * P;
    const dBdP = -gamma * B;
    const dPdB = B > 0 ? (rp * P * P) / (c * B * B) : 0;
    const dPdP = B > 0 ? rp - (2 * rp * P) / (c * B) - alpha * E - u : rp - alpha * E - u;
    const dPdE = -alpha * P;
    const dEdP = beta * alpha * E;
    const dEdE = beta * alpha * P - delta;
    return [
      [dBdB, dBdP, 0],
      [dPdB, dPdP, dPdE],
      [0, dEdP, dEdE],
    ];
  };
}

/**
 * Routh-Hurwitz stability for a 3x3 Jacobian: with the characteristic
 * polynomial lambda^3 + a1*lambda^2 + a2*lambda + a3 (a1 = -trace,
 * a2 = sum of principal 2x2 minors, a3 = -determinant), all roots have
 * negative real part iff a1 > 0, a3 > 0 and a1*a2 > a3.
 */
export function routhHurwitzStable(J: Matrix3): boolean {
  const a1 = -(J[0][0] + J[1][1] + J[2][2]);
  const minor12 = J[0][0] * J[1][1] - J[0][1] * J[1][0];
  const minor13 = J[0][0] * J[2][2] - J[0][2] * J[2][0];
  const minor23 = J[1][1] * J[2][2] - J[1][2] * J[2][1];
  const a2 = minor12 + minor13 + minor23;
  const a3 = -(
    J[0][0] * (J[1][1] * J[2][2] - J[1][2] * J[2][1]) -
    J[0][1] * (J[1][0] * J[2][2] - J[1][2] * J[2][0]) +
    J[0][2] * (J[1][0] * J[2][1] - J[1][1] * J[2][0])
  );
  return a1 > 0 && a3 > 0 && a1 * a2 > a3;
}

/** "stable" | "unstable" verdict from the Routh-Hurwitz criterion. */
export function stabilityLabel(J: Matrix3): "stable" | "unstable" {
  return routhHurwitzStable(J) ? "stable" : "unstable";
}

/**
 * All biologically valid equilibria of the autonomous coupled model
 * (seasonal off, eps0 = 0) with their stability:
 *
 * - E1 = (0, 0, 0): total extinction.
 * - E2 = (K, 0, 0): crop at carrying capacity, no pest, no enemy.
 * - E3: crop-pest without enemy: P = c*B*(1 - u/rp) and r*(1 - B/K) = gamma*P.
 * - E4 coexistence: P* = delta/(beta*alpha), B* = K*(1 - gamma*P-star/r),
 *   E* from dP/dt = 0.
 *
 * Equilibria with any negative coordinate are excluded.
 */
export function computeEquilibria(params: CoupledParams): Equilibrium[] {
  const p: CoupledParams = { ...params, seasonal: undefined, eps0: 0 };
  const jacobian = coupledJacobian(p);
  const equilibria: Equilibrium[] = [];

  const push = (label: string, point: Vec3) => {
    if (point.every((v) => Number.isFinite(v) && v >= 0)) {
      equilibria.push({ label, point, stable: routhHurwitzStable(jacobian(point)) });
    }
  };

  push("E1", [0, 0, 0]);
  push("E2", [p.K, 0, 0]);

  // E3 (no enemy): P = c*B*(1 - u/rp) with r*(1 - B/K) = gamma*P.
  const usable = 1 - p.u / p.rp; // fraction of pest capacity left after control
  if (usable > 0) {
    const B3 = (p.r * p.K) / (p.r + p.K * p.gamma * p.c * usable);
    const P3 = p.c * B3 * usable;
    push("E3", [B3, P3, 0]);
  }

  // E4 (coexistence): P* = delta/(beta*alpha), B* = K*(1 - gamma*P*/r),
  // E* from dP/dt = 0 => rp*(1 - P*/(c*B*)) - alpha*E* - u = 0.
  const P4 = p.delta / (p.beta * p.alpha);
  const B4 = p.K * (1 - (p.gamma * P4) / p.r);
  if (B4 > 0) {
    const E4 = (p.rp - p.u - (p.rp * P4) / (p.c * B4)) / p.alpha;
    if (E4 > 0) push("E4", [B4, P4, E4]);
  }

  return equilibria;
}
