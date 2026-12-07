/**
 * Phase-2 (pest P, natural enemy E) phase plane: closed-form equilibria,
 * Jacobian, eigenvalues, classification, direction field and
 * trajectories. Pure TypeScript: the 2D phase-plane view only draws
 * what this module precomputes.
 */

import { pestEnemy } from "./models";
import type { PestEnemyParams } from "./params";
import { rk4 } from "./solvers";

export type Point2 = [number, number];

export interface Complex {
  re: number;
  im: number;
}

export type EquilibriumKind =
  | "saddle"
  | "stable node"
  | "unstable node"
  | "stable focus"
  | "unstable focus"
  | "center";

export interface Phase2Equilibrium {
  label: "origin" | "pest only" | "coexistence";
  point: Point2;
  eigenvalues: [Complex, Complex];
  kind: EquilibriumKind;
  stable: boolean;
}

/** Tolerance used to treat a trace as zero (center) or a discriminant as zero. */
const EPS = 1e-12;

/**
 * Analytic Jacobian of
 *   dP/dt = rp*P*(1 - P/Kp) - alpha*P*E - u*P
 *   dE/dt = beta*alpha*P*E - delta*E
 */
export function phase2Jacobian(params: PestEnemyParams, [P, E]: Point2): [[number, number], [number, number]] {
  const { rp, Kp, alpha, beta, delta, u } = params;
  return [
    [rp - (2 * rp * P) / Kp - alpha * E - u, -alpha * P],
    [beta * alpha * E, beta * alpha * P - delta],
  ];
}

/** Eigenvalues of a 2x2 matrix from its trace and determinant. */
export function eigenvalues2(trace: number, det: number): [Complex, Complex] {
  const disc = trace * trace - 4 * det;
  if (disc >= 0) {
    const s = Math.sqrt(disc);
    return [
      { re: (trace + s) / 2, im: 0 },
      { re: (trace - s) / 2, im: 0 },
    ];
  }
  const s = Math.sqrt(-disc);
  return [
    { re: trace / 2, im: s / 2 },
    { re: trace / 2, im: -s / 2 },
  ];
}

/** Classifies a 2x2 linearization from its trace and determinant. */
export function classify(trace: number, det: number): EquilibriumKind {
  if (det < 0) return "saddle";
  if (Math.abs(trace) < EPS) return "center";
  const disc = trace * trace - 4 * det;
  if (disc >= 0) return trace < 0 ? "stable node" : "unstable node";
  return trace < 0 ? "stable focus" : "unstable focus";
}

function analyse(params: PestEnemyParams, label: Phase2Equilibrium["label"], point: Point2): Phase2Equilibrium {
  const [[a, b], [c, d]] = phase2Jacobian(params, point);
  const trace = a + d;
  const det = a * d - b * c;
  const kind = classify(trace, det);
  return {
    label,
    point,
    eigenvalues: eigenvalues2(trace, det),
    kind,
    stable: kind === "stable node" || kind === "stable focus",
  };
}

/**
 * Biologically valid equilibria (all coordinates >= 0):
 *   origin       (0, 0)
 *   pest only    (Kp*(1 - u/rp), 0)                       when u < rp
 *   coexistence  pStar = delta/(beta*alpha),
 *                eStar = (rp*(1 - pStar/Kp) - u)/alpha    when eStar > 0
 */
export function phase2Equilibria(params: PestEnemyParams): Phase2Equilibrium[] {
  const { rp, Kp, alpha, beta, delta, u } = params;
  const result: Phase2Equilibrium[] = [analyse(params, "origin", [0, 0])];

  const pestOnly = Kp * (1 - u / rp);
  if (pestOnly > 0) result.push(analyse(params, "pest only", [pestOnly, 0]));

  const pStar = delta / (beta * alpha);
  const eStar = (rp * (1 - pStar / Kp) - u) / alpha;
  if (pStar > 0 && eStar > 0) result.push(analyse(params, "coexistence", [pStar, eStar]));

  return result;
}

export interface Window2 {
  pMin: number;
  pMax: number;
  eMin: number;
  eMax: number;
  /** Arrows per axis (n x n grid). */
  n: number;
}

export interface Arrow {
  P: number;
  E: number;
  /** Unit direction (or zero at an equilibrium). */
  dP: number;
  dE: number;
}

/** Normalized direction field on an n x n grid over the window. */
export function directionField(params: PestEnemyParams, w: Window2): Arrow[] {
  const f = pestEnemy(params);
  const arrows: Arrow[] = [];
  for (let i = 0; i < w.n; i++) {
    for (let j = 0; j < w.n; j++) {
      const P = w.pMin + ((i + 0.5) / w.n) * (w.pMax - w.pMin);
      const E = w.eMin + ((j + 0.5) / w.n) * (w.eMax - w.eMin);
      const [dP, dE] = f(0, [P, E]);
      const len = Math.hypot(dP, dE);
      arrows.push(len === 0 ? { P, E, dP: 0, dE: 0 } : { P, E, dP: dP / len, dE: dE / len });
    }
  }
  return arrows;
}

/** RK4 trajectories of the pest-enemy system from each initial point. */
export function trajectories(params: PestEnemyParams, starts: Point2[], h: number, tEnd: number): Point2[][] {
  const f = pestEnemy(params);
  return starts.map((start) => rk4(f, [...start], 0, tEnd, h).y.map(([P, E]) => [P, E] as Point2));
}
