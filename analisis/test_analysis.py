"""Tests for the analytical and numerical validation of the quinoa model.

One test per rule:
  1. SciPy solve_ivp vs exact logistic solution (max error < 1e-6 * K).
  2. Every Phase-2 equilibrium zeroes the vector field (tolerance 1e-9).
  3. The pest-free equilibrium is stable when u > rp and unstable when u < rp.
  4. Reference CSVs exist, have daily rows to day 180, no NaN and B, P, E >= 0.
"""

from __future__ import annotations

import csv
import math
from pathlib import Path

import numpy as np

from models import (
    DEFAULT_LOGISTIC_PARAMS,
    DEFAULT_PEST_ENEMY_PARAMS,
    SCENARIOS,
    PestEnemyParams,
    pest_enemy_rhs,
)
from stability import phase2_equilibria, phase2_jacobian_eigenvalues
from validate import validate_logistic_accuracy

REF_DIR = Path(__file__).resolve().parent / "reference"


def test_logistic_scipy_vs_exact_error():
    """SciPy solve_ivp must match the exact logistic solution to < 1e-6 * K."""
    max_error = validate_logistic_accuracy()
    assert math.isfinite(max_error)
    assert max_error < 1e-6 * DEFAULT_LOGISTIC_PARAMS.K


def test_phase2_equilibria_vector_field_zero():
    """Every Phase-2 equilibrium makes (dP/dt, dE/dt) vanish (tol 1e-9)."""
    checked = 0
    for u in (0.0, 0.02, 0.2):
        params = PestEnemyParams(**{**DEFAULT_PEST_ENEMY_PARAMS.__dict__, "u": u})
        equilibria = phase2_equilibria(params)
        assert "E1" in equilibria  # extinction always exists
        for name, (P, E) in equilibria.items():
            assert P >= 0.0 and E >= 0.0, f"{name} at u={u} is not biologically valid"
            dP, dE = pest_enemy_rhs(0.0, [P, E], params)
            assert abs(dP) < 1e-9, f"dP/dt != 0 at {name}, u={u}: {dP}"
            assert abs(dE) < 1e-9, f"dE/dt != 0 at {name}, u={u}: {dE}"
            checked += 1
    # u=0: E1,E2,E3 ; u=0.02: E1,E2,E3 ; u=0.2 (> rp): E1 only
    assert checked == 7


def test_pest_free_stability_bifurcation():
    """Pest-free equilibrium (0, 0): stable for u > rp, unstable for u < rp."""
    rp = DEFAULT_PEST_ENEMY_PARAMS.rp
    delta = DEFAULT_PEST_ENEMY_PARAMS.delta
    for u in (rp + 0.001, 0.1, 0.2, 0.5):
        eig = phase2_jacobian_eigenvalues(u, (0.0, 0.0))
        assert max(e.real for e in eig) < 0.0, f"expected stable at u={u}"
    for u in (0.0, 0.02, rp - 0.001):
        eig = phase2_jacobian_eigenvalues(u, (0.0, 0.0))
        assert max(e.real for e in eig) > 0.0, f"expected unstable at u={u}"
    # The eigenvalues at the origin are exactly rp - u and -delta.
    eig = sorted(e.real for e in phase2_jacobian_eigenvalues(0.2, (0.0, 0.0)))
    assert np.allclose(eig, sorted([rp - 0.2, -delta]), atol=1e-12)
    # Transcritical bifurcation: the pest-free branch (Kp(1-u/rp), 0) merges
    # with the origin at u = rp and leaves the biological domain beyond it.
    assert "E2" in phase2_equilibria(PestEnemyParams(**{**DEFAULT_PEST_ENEMY_PARAMS.__dict__, "u": rp - 0.01}))
    assert "E2" not in phase2_equilibria(PestEnemyParams(**{**DEFAULT_PEST_ENEMY_PARAMS.__dict__, "u": rp + 0.01}))


def test_reference_csvs_validity():
    """Reference CSVs: daily rows to day 180, no NaN, B, P, E >= 0."""
    assert set(SCENARIOS) == {"normal", "dry", "frost", "veryRainy"}
    for name in SCENARIOS:
        path = REF_DIR / f"{name}.csv"
        assert path.exists(), f"missing {path}"
        with path.open(newline="") as fh:
            reader = csv.DictReader(fh)
            assert reader.fieldnames == ["t", "B", "P", "E"]
            rows = [{k: float(v) for k, v in row.items()} for row in reader]
        assert len(rows) == 181
        assert [r["t"] for r in rows] == [float(d) for d in range(181)]
        data = np.array([[r["B"], r["P"], r["E"]] for r in rows])
        assert not np.isnan(data).any(), f"NaN in {name}.csv"
        assert (data >= 0.0).all(), f"negative B/P/E in {name}.csv"
