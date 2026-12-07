"""Symbolic (SymPy) equilibrium and stability analysis of the three phases.

Phase 1  dB/dt = r B (1 - B/K)                          (phase line)
Phase 2  dP/dt = rp P (1 - P/Kp) - alpha P E - u P
         dE/dt = beta alpha P E - delta E
Phase 3  dB/dt = r B (1 - B/K) - gamma P B
         dP/dt = rp P (1 - P/(c B + eps0)) - alpha P E - u P
         dE/dt = beta alpha P E - delta E

Phase 3 uses the autonomous system (no seasonal forcing) with eps0 = 0. The
regularisation eps0 = 1e-4 in models.py only keeps the numerical solver away
from the 0/0 singularity of P/(c B) at B = 0; it changes the equilibria by
O(eps0) and makes closed forms impractical. With eps0 = 0 every non-trivial
equilibrium has a closed form (E1..E4), obtained here by solving the
nullclines symbolically; at B = 0 the degenerate terms take their
eps0 -> 0 limits (d(dP)/dB = 0, d(dP)/dP = rp - alpha E - u), which is exactly
what simulador/src/core/equilibria.ts does. Eigenvalues of the 3x3 Jacobians
are evaluated numerically with the default parameters.

Default parameters are taken from models.py (never duplicated here).
"""

from __future__ import annotations

from dataclasses import asdict, replace
from typing import Dict, List, Tuple

import numpy as np
import sympy as sp

from models import (
    DEFAULT_COUPLED_PARAMS,
    DEFAULT_LOGISTIC_PARAMS,
    DEFAULT_PEST_ENEMY_PARAMS,
    CoupledParams,
    PestEnemyParams,
)

# Symbols (all parameters positive).
B, P, E = sp.symbols("B P E", nonnegative=True)
r, K, rp, Kp, alpha, beta, delta, u, c, gamma = sp.symbols(
    "r K r_p K_p alpha beta delta u c gamma", positive=True
)

TOL = 1e-9


# --------------------------------------------------------------------------
# Phase 1
# --------------------------------------------------------------------------
def phase1_analysis() -> List[dict]:
    """Equilibria of dB/dt = r B (1 - B/K) with slope f'(B*) (phase line)."""
    f = r * B * (1 - B / K)
    df = sp.diff(f, B)
    values = {r: DEFAULT_LOGISTIC_PARAMS.r, K: DEFAULT_LOGISTIC_PARAMS.K}
    out = []
    for name, root in (("B1", sp.Integer(0)), ("B2", K)):
        slope = sp.simplify(df.subs(B, root))
        lam = float(slope.subs(values))
        out.append(
            {
                "name": name,
                "symbolic": root,
                "point": (float(sp.sympify(root).subs(values)),),
                "slope_symbolic": slope,  # +r at 0, -r at K
                "eigenvalues": [lam],
                "classification": "stable node" if lam < 0 else "unstable node",
            }
        )
    return out


# --------------------------------------------------------------------------
# Phase 2
# --------------------------------------------------------------------------
_F2 = (
    rp * P * (1 - P / Kp) - alpha * P * E - u * P,
    beta * alpha * P * E - delta * E,
)
J2 = sp.Matrix(_F2).jacobian([P, E])

# Closed-form equilibria (symbolic).
PHASE2_SYMBOLIC: Dict[str, Tuple[sp.Expr, sp.Expr]] = {
    "E1": (sp.Integer(0), sp.Integer(0)),
    "E2": (Kp * (1 - u / rp), sp.Integer(0)),  # exists iff u < rp
    "E3": (delta / (beta * alpha), (rp * (1 - delta / (beta * alpha * Kp)) - u) / alpha),
}


def pest_extinction_condition() -> sp.Basic:
    """Chemical control extinguishes the pest iff u >= rp.

    The pest-free eigenvalue at the origin is rp - u (transcritical
    bifurcation at u = rp); the E2 branch Kp(1 - u/rp) reaches 0 there.
    """
    return sp.Ge(u, rp)


def enemy_persistence_condition() -> sp.Basic:
    """The natural enemy persists iff E3* > 0, i.e. delta/(beta alpha) < Kp (1 - u/rp)."""
    return sp.Lt(delta / (beta * alpha), Kp * (1 - u / rp))


def _p2_values(params: PestEnemyParams) -> dict:
    return {
        rp: params.rp,
        Kp: params.Kp,
        alpha: params.alpha,
        beta: params.beta,
        delta: params.delta,
        u: params.u,
    }


def phase2_equilibria(params: PestEnemyParams) -> Dict[str, Tuple[float, float]]:
    """Biologically valid (P, E >= 0) Phase-2 equilibria for the given params."""
    vals = _p2_values(params)
    out: Dict[str, Tuple[float, float]] = {}
    for name, (p_expr, e_expr) in PHASE2_SYMBOLIC.items():
        p_val = float(sp.sympify(p_expr).subs(vals))
        e_val = float(sp.sympify(e_expr).subs(vals))
        if p_val >= -TOL and e_val >= -TOL and (name != "E2" or params.u < params.rp):
            out[name] = (max(p_val, 0.0), max(e_val, 0.0))
    return out


def phase2_jacobian_eigenvalues(u_value: float, point: Tuple[float, float]) -> List[complex]:
    """Eigenvalues of the Phase-2 Jacobian at `point` for a given control u."""
    params = replace(DEFAULT_PEST_ENEMY_PARAMS, u=u_value)
    vals = _p2_values(params)
    J = np.array(J2.subs(vals).subs({P: point[0], E: point[1]}).evalf().tolist(), dtype=float)
    return list(np.linalg.eigvals(J))


# --------------------------------------------------------------------------
# Phase 3 (eps0 = 0)
# --------------------------------------------------------------------------
_F3 = (
    r * B * (1 - B / K) - gamma * P * B,
    rp * P * (1 - P / (c * B)) - alpha * P * E - u * P,
    beta * alpha * P * E - delta * E,
)
J3 = sp.Matrix(_F3).jacobian([B, P, E])

# E3 (no enemy): P = c B (1 - u/rp) and r (1 - B/K) = gamma P.
_usable = 1 - u / rp
_B3 = r * K / (r + K * gamma * c * _usable)
# E4 (coexistence): P = delta/(beta alpha), B = K (1 - gamma P / r), E from dP/dt = 0.
_P4 = delta / (beta * alpha)
_B4 = K * (1 - gamma * _P4 / r)
PHASE3_SYMBOLIC: Dict[str, Tuple[sp.Expr, sp.Expr, sp.Expr]] = {
    "E1": (sp.Integer(0), sp.Integer(0), sp.Integer(0)),
    "E2": (K, sp.Integer(0), sp.Integer(0)),
    "E3": (_B3, c * _B3 * _usable, sp.Integer(0)),
    "E4": (_B4, _P4, (rp - u - rp * _P4 / (c * _B4)) / alpha),
}


def _p3_values(params: CoupledParams) -> dict:
    return {
        r: params.r, K: params.K, rp: params.rp, Kp: params.Kp, alpha: params.alpha,
        beta: params.beta, delta: params.delta, u: params.u, c: params.c, gamma: params.gamma,
    }


def phase3_equilibria(params: CoupledParams) -> Dict[str, Tuple[float, float, float]]:
    """Valid (all coordinates >= 0) Phase-3 equilibria with eps0 = 0."""
    vals = _p3_values(params)
    out = {}
    for name, expr in PHASE3_SYMBOLIC.items():
        pt = tuple(float(sp.sympify(e).subs(vals)) for e in expr)
        if all(np.isfinite(x) and x >= -TOL for x in pt):
            if name == "E3" and not params.u < params.rp:
                continue
            if name == "E4" and pt[2] <= TOL:
                continue
            out[name] = tuple(max(x, 0.0) for x in pt)
    return out


def phase3_jacobian(params: CoupledParams, point: Tuple[float, float, float]) -> np.ndarray:
    """Numeric Phase-3 Jacobian; at B = 0 uses the eps0 -> 0 limits."""
    vals = _p3_values(params)
    b, p_, e_ = point
    if b > 0:
        J = J3.subs(vals).subs({B: b, P: p_, E: e_})
    else:
        J = sp.Matrix(
            [
                [r - gamma * P, 0, 0],
                [0, rp - alpha * E - u, -alpha * P],
                [0, beta * alpha * E, beta * alpha * P - delta],
            ]
        ).subs(vals).subs({P: p_, E: e_})
    return np.array(J.evalf().tolist(), dtype=float)


# --------------------------------------------------------------------------
# Classification
# --------------------------------------------------------------------------
def classify(eigs: List[complex], tol: float = 1e-12) -> str:
    """Classify an equilibrium from its eigenvalues (2D or 3D)."""
    eigs = list(eigs)
    re = np.array([e.real for e in eigs])
    complex_pair = any(abs(e.imag) > 1e-9 for e in eigs)
    n_pos = int((re > tol).sum())
    n_neg = int((re < -tol).sum())
    n = len(eigs)
    if n_pos == 0 and n_neg == 0:
        return "center" if complex_pair else "non-hyperbolic"
    if n == 1:
        return "stable node" if n_neg else "unstable node"
    if n_pos == 0:
        if n == 2:
            return "stable focus" if complex_pair else "stable node"
        return "stable focus-node" if complex_pair else "stable node"
    if n_neg == 0:
        if n == 2:
            return "unstable focus" if complex_pair else "unstable node"
        return "unstable focus-node" if complex_pair else "unstable node"
    return "spiral saddle" if complex_pair else "saddle"


def _fmt_eigs(eigs: List[complex]) -> str:
    """Format as in the report: real values, or 're +- im i' for a pair."""
    eigs = sorted(eigs, key=lambda z: (abs(z.imag) > 1e-9, -z.real))  # reals first, then the pair
    parts, done_pair = [], False
    for e in eigs:
        if abs(e.imag) > 1e-9:
            if not done_pair:
                parts.append(f"{e.real:+.4f} +- {abs(e.imag):.4f}i")
                done_pair = True
        else:
            parts.append(f"{e.real:+.4f}")
    return ", ".join(parts)


def classification_rows() -> List[dict]:
    """All rows of the classification table (phase, u, equilibrium, eigenvalues)."""
    rows = []
    for item in phase1_analysis():
        rows.append(
            {
                "phase": 1,
                "u": None,
                "name": item["name"],
                "point": item["point"],
                "eigs": item["eigenvalues"],
                "classification": item["classification"],
            }
        )
    for u_value in (0.0, 0.2):
        p2 = replace(DEFAULT_PEST_ENEMY_PARAMS, u=u_value)
        for name, pt in phase2_equilibria(p2).items():
            eigs = phase2_jacobian_eigenvalues(u_value, pt)
            rows.append(
                {"phase": 2, "u": u_value, "name": name, "point": pt, "eigs": eigs,
                 "classification": classify(eigs)}
            )
    for u_value in (0.0, 0.2):
        p3 = replace(DEFAULT_COUPLED_PARAMS, u=u_value, eps0=0.0, seasonal=None)
        for name, pt in phase3_equilibria(p3).items():
            eigs = list(np.linalg.eigvals(phase3_jacobian(p3, pt)))
            rows.append(
                {"phase": 3, "u": u_value, "name": name, "point": pt, "eigs": eigs,
                 "classification": classify(eigs)}
            )
    return rows


def main() -> None:
    """Print symbolic results and the classification table."""
    print("Phase 1 Jacobian (phase line): f'(B) =", sp.simplify(sp.diff(r * B * (1 - B / K), B)))
    print("\nPhase 2 closed-form equilibria (P*, E*):")
    for name, (pe, ee) in PHASE2_SYMBOLIC.items():
        print(f"  {name}: P* = {sp.simplify(pe)},  E* = {sp.simplify(ee)}")
    print("Phase 2 Jacobian:", J2)
    print("Pest extinction condition:", pest_extinction_condition())
    print("Natural-enemy persistence condition:", enemy_persistence_condition())
    print("\nPhase 3 equilibria (eps0 = 0):")
    for name, expr in PHASE3_SYMBOLIC.items():
        print(f"  {name}: {tuple(sp.simplify(e) for e in expr)}")
    print("Phase 3 Jacobian:", J3)
    print("\nClassification table")
    print(f"{'Phase':<6}{'u':<6}{'Eq':<4}{'Point':<28}{'Eigenvalues':<44}Classification")
    for row in classification_rows():
        pt = "(" + ", ".join(f"{x:.4f}" for x in row["point"]) + ")"
        eig = _fmt_eigs([complex(e) for e in row["eigs"]])
        u_txt = "-" if row["u"] is None else f"{row['u']}"
        print(f"{row['phase']:<6}{u_txt:<6}{row['name']:<4}{pt:<28}{eig:<44}{row['classification']}")


if __name__ == "__main__":
    main()
