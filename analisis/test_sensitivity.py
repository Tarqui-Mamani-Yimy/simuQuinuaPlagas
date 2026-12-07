"""Sensitivity analysis tests: one test per rule."""

from __future__ import annotations

import csv
import math

import numpy as np

from validate import solve_scenario_trajectory
from sensitivity import (
    PARAM_RANGES,
    REF_DIR,
    build_coupled_params,
    compute_normalized_local_sensitivity,
    evaluate_biomass_and_loss,
    run_oat_analysis,
)


def test_sensitivity_of_K_is_positive():
    """S of K for B(180) is positive, finite, and K is a central-difference entry."""
    S = compute_normalized_local_sensitivity()
    assert math.isfinite(S["K"]["S"])
    assert S["K"]["S"] > 0.0
    assert S["K"]["derivative"] > 0.0
    assert S["K"]["one_sided"] is False
    assert abs(S["K"]["abs_S"] - abs(S["K"]["S"])) < 1e-12


def test_chemical_control_above_rp_drives_yield_loss_to_zero():
    """Increasing u from 0 to above rp (0.05) drives yield loss below 1%."""
    _, loss_u0 = evaluate_biomass_and_loss({"u": 0.0})
    B_hi, loss_hi = evaluate_biomass_and_loss({"u": 0.40})
    _, loss_rp = evaluate_biomass_and_loss({"u": 0.06})
    assert loss_u0 > 1.0
    assert loss_hi < 1.0
    assert loss_rp < 1.0
    assert loss_hi >= -1e-6
    # With the pest eliminated, biomass approaches the pest-free baseline.
    B_free, _ = evaluate_biomass_and_loss({"u": 0.40, "P0": 0.0})
    assert abs(B_hi - B_free) / B_free < 0.01


def test_every_oat_run_is_finite_and_nonnegative():
    """Every OAT run finishes without NaN, with B,P,E >= 0 and the full grid."""
    oat = run_oat_analysis(num_points=25)
    assert set(oat) == set(PARAM_RANGES)
    assert len(oat) == 11
    for name, res in oat.items():
        lo, hi = PARAM_RANGES[name]
        assert len(res["values"]) == 25
        assert np.isclose(res["values"][0], lo) and np.isclose(res["values"][-1], hi)
        assert not np.any(np.isnan(res["B180"])), name
        assert not np.any(np.isnan(res["yield_loss"])), name
        assert np.all(res["B180"] >= 0.0), name
        for v in res["values"]:
            t, B, P, E = solve_scenario_trajectory(build_coupled_params({name: float(v)}))
            assert not (np.isnan(B).any() or np.isnan(P).any() or np.isnan(E).any())
            assert (B >= -1e-9).all() and (P >= -1e-9).all() and (E >= -1e-9).all()
            assert len(t) == 181


def test_default_point_matches_reference_csv_day_180():
    """Default-point B(180) matches normal.csv day 180 within 1e-6 relative."""
    with open(REF_DIR / "normal.csv", newline="") as fh:
        rows = list(csv.DictReader(fh))
    assert float(rows[-1]["t"]) == 180.0
    B_ref = float(rows[-1]["B"])
    B_def, loss = evaluate_biomass_and_loss({})
    assert abs(B_def - B_ref) / B_ref < 1e-6
    assert abs(B_def - 65.4638) < 5e-5
    assert loss > 0.0
