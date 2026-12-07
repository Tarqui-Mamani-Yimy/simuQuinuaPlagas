"""Sensitivity analysis of the coupled quinoa-pest-enemy model.

Output of interest: final crop biomass B(180) [g MS/plant] and the yield loss
[%] versus the same parameters with P0 = 0, for the "normal" scenario.

* One-at-a-time (OAT) sweeps over every PARAM_RANGES range.
* Normalized local sensitivity index S = (dY/Y) / (dp/p) at the default point.
* Tornado chart, OAT curves and sensitivity-index bar chart.

Reuses models.py (parameters, scenarios) and validate.py (scenario solver).
Every range mirrors PARAM_RANGES of simulador/src/core/params.ts, which in
turn comes from docs/parametros.md.
"""

from __future__ import annotations

import csv
from dataclasses import replace
from pathlib import Path
from typing import Dict, Optional, Tuple

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402

from models import SCENARIOS, CoupledParams, Seasonal  # noqa: E402
from validate import solve_scenario_trajectory  # noqa: E402

BASE_DIR = Path(__file__).resolve().parent
REF_DIR = BASE_DIR / "reference"
FIG_DIR = BASE_DIR / "figures"
DPI = 300

# Sensitivity ranges [min, max] per plant; same as PARAM_RANGES in
# simulador/src/core/params.ts (docs/parametros.md, section 3.5).
PARAM_RANGES: Dict[str, Tuple[float, float]] = {
    "r0": (0.025, 0.050),
    "epsilon": (0.0, 0.8),
    "K": (60.0, 150.0),
    "rp": (0.035, 0.065),
    "alpha": (0.010, 0.045),
    "beta": (0.50, 0.90),
    "delta": (0.060, 0.120),
    "gamma": (0.0004, 0.0025),
    "c": (0.25, 0.60),
    "u": (0.0, 0.40),
    "E0": (0.0, 5.0),
}

SEASONAL_KEYS = ("r0", "epsilon")
DEFAULT_PARAMS: CoupledParams = SCENARIOS["normal"].params
DEFAULT_VALUES: Dict[str, float] = {
    "r0": DEFAULT_PARAMS.seasonal.r0,
    "epsilon": DEFAULT_PARAMS.seasonal.epsilon,
    "K": DEFAULT_PARAMS.K,
    "rp": DEFAULT_PARAMS.rp,
    "alpha": DEFAULT_PARAMS.alpha,
    "beta": DEFAULT_PARAMS.beta,
    "delta": DEFAULT_PARAMS.delta,
    "gamma": DEFAULT_PARAMS.gamma,
    "c": DEFAULT_PARAMS.c,
    "u": DEFAULT_PARAMS.u,
    "E0": DEFAULT_PARAMS.E0,
}

# Central-difference relative step, and the absolute forward step used when
# the base value is zero (u = 0 makes dp/p undefined).
REL_STEP = 0.01
ABS_STEP_ZERO = 1e-3

LABELS: Dict[str, str] = {
    "r0": r"$r_0$",
    "epsilon": r"$\epsilon$",
    "K": r"$K$",
    "rp": r"$r_p$",
    "alpha": r"$\alpha$",
    "beta": r"$\beta$",
    "delta": r"$\delta$",
    "gamma": r"$\gamma$",
    "c": r"$c$",
    "u": r"$u$",
    "E0": r"$E_0$",
}


def build_coupled_params(param_overrides: Dict[str, float]) -> CoupledParams:
    """Return the normal-scenario parameters with the given overrides.

    r0 and epsilon override the seasonal modulation; every other key is a
    CoupledParams field (K, rp, alpha, beta, delta, gamma, c, u, E0, P0...).
    E0 is accepted as an alias of the E0 field name.
    """
    overrides = dict(param_overrides)
    seasonal = DEFAULT_PARAMS.seasonal
    new_seasonal = Seasonal(
        r0=overrides.pop("r0", seasonal.r0),
        epsilon=overrides.pop("epsilon", seasonal.epsilon),
        T=seasonal.T,
    )
    return replace(DEFAULT_PARAMS, seasonal=new_seasonal, **overrides)


def evaluate_biomass_and_loss(param_overrides: Dict[str, float]) -> Tuple[float, float]:
    """Return (B(180), yield loss %) for the overridden normal scenario.

    Yield loss = (B_free - B) / B_free * 100, where B_free uses the same
    parameters with P0 = 0 (as in simulador/src/core/simulation.ts).
    """
    params = build_coupled_params(param_overrides)
    _, B, _, _ = solve_scenario_trajectory(params)
    b_final = float(B[-1])
    _, B_free, _, _ = solve_scenario_trajectory(replace(params, P0=0.0))
    b_free = float(B_free[-1])
    loss = (b_free - b_final) / b_free * 100.0 if b_free > 0.0 else 0.0
    return b_final, float(loss)


def run_oat_analysis(num_points: int = 25) -> Dict[str, Dict[str, np.ndarray]]:
    """One-at-a-time sweep of every parameter across its PARAM_RANGES range."""
    results: Dict[str, Dict[str, np.ndarray]] = {}
    for name, (lo, hi) in PARAM_RANGES.items():
        values = np.linspace(lo, hi, num_points)
        b180 = np.empty(num_points)
        loss = np.empty(num_points)
        for i, v in enumerate(values):
            b180[i], loss[i] = evaluate_biomass_and_loss({name: float(v)})
        results[name] = {"values": values, "B180": b180, "yield_loss": loss}
    return results


def compute_normalized_local_sensitivity(
    rel_step: float = REL_STEP,
    abs_step_zero: float = ABS_STEP_ZERO,
) -> Dict[str, Dict[str, float]]:
    """Normalized local sensitivity S = (dY/Y) / (dp/p) at the default point.

    Central differences with a relative step for p != 0. For p = 0 (u) the
    ratio dp/p is undefined: a one-sided forward difference with an absolute
    step is reported for the derivative (marked one_sided) and S is set to 0.
    """
    base, _ = evaluate_biomass_and_loss({})
    out: Dict[str, Dict[str, float]] = {}
    for name, p in DEFAULT_VALUES.items():
        if p != 0.0:
            h = rel_step * abs(p)
            b_hi, _ = evaluate_biomass_and_loss({name: p + h})
            b_lo, _ = evaluate_biomass_and_loss({name: p - h})
            deriv = (b_hi - b_lo) / (2.0 * h)
            S = deriv * p / base
            one_sided = False
        else:
            b_hi, _ = evaluate_biomass_and_loss({name: p + abs_step_zero})
            deriv = (b_hi - base) / abs_step_zero
            S = 0.0
            one_sided = True
        out[name] = {
            "base_value": float(p),
            "derivative": float(deriv),
            "S": float(S),
            "abs_S": abs(float(S)),
            "one_sided": one_sided,
            "B180_base": float(base),
        }
    return out


def export_sensitivity_csv(
    oat: Dict[str, Dict[str, np.ndarray]],
    out_path: Optional[Path] = None,
) -> Path:
    """Write the OAT evaluations as parameter,value,B180,yield_loss."""
    out_path = Path(out_path) if out_path else REF_DIR / "sensitivity.csv"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["parameter", "value", "B180", "yield_loss"])
        for name, res in oat.items():
            for v, b, l in zip(res["values"], res["B180"], res["yield_loss"]):
                writer.writerow([name, f"{v:.8g}", f"{b:.8f}", f"{l:.6f}"])
    return out_path


def plot_tornado_chart(out_path: Optional[Path] = None) -> Path:
    """Tornado chart of B(180) with each parameter at its range min and max."""
    out_path = Path(out_path) if out_path else FIG_DIR / "tornado_B180.png"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    base, _ = evaluate_biomass_and_loss({})
    rows = []
    for name, (lo, hi) in PARAM_RANGES.items():
        b_lo, _ = evaluate_biomass_and_loss({name: lo})
        b_hi, _ = evaluate_biomass_and_loss({name: hi})
        rows.append((name, b_lo, b_hi, abs(b_hi - b_lo)))
    rows.sort(key=lambda r: r[3])  # widest swing ends up on top

    fig, ax = plt.subplots(figsize=(9, 6))
    for i, (name, b_lo, b_hi, _) in enumerate(rows):
        lo, hi = PARAM_RANGES[name]
        # When both extremes fall on the same side of the base (e.g. epsilon),
        # split the row so neither bar nor label hides the other.
        same_side = (b_lo - base) * (b_hi - base) > 0
        height = 0.3 if same_side else 0.6
        offsets = (-0.15, 0.15) if same_side else (0.0, 0.0)
        for b, dy, color, label in (
            (b_lo, offsets[0], "#c0504d", "Range minimum"),
            (b_hi, offsets[1], "#4f81bd", "Range maximum"),
        ):
            ax.barh(i + dy, b - base, left=base, color=color, height=height,
                    label=label if i == 0 else None)
            ax.text(b + (0.6 if b >= base else -0.6), i + dy, f"{b:.1f}",
                    va="center", ha="left" if b >= base else "right", fontsize=7)
    ax.axvline(base, color="black", lw=1.0)
    ax.set_yticks(range(len(rows)))
    ax.set_yticklabels(
        [f"{LABELS[n]} [{PARAM_RANGES[n][0]:g}, {PARAM_RANGES[n][1]:g}]"
         for n, *_ in rows]
    )
    ax.set_xlabel("B(180) [g DM/plant]")
    ax.set_title(f"Tornado chart of B(180), normal scenario (base = {base:.2f})")
    ax.legend(loc="lower right")
    ax.grid(axis="x", alpha=0.3)
    fig.tight_layout()
    fig.savefig(out_path, dpi=DPI)
    plt.close(fig)
    return out_path


def plot_oat_curves(
    oat: Dict[str, Dict[str, np.ndarray]],
    out_path: Optional[Path] = None,
) -> Path:
    """3 x 4 grid of OAT curves: B(180) (left axis) and yield loss % (right)."""
    out_path = Path(out_path) if out_path else FIG_DIR / "oat_curves.png"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig, axes = plt.subplots(3, 4, figsize=(16, 10))
    flat = axes.ravel()
    for ax, (name, res) in zip(flat, oat.items()):
        ax.plot(res["values"], res["B180"], color="#1f77b4", lw=1.8)
        ax.axvline(DEFAULT_VALUES[name], color="gray", ls="--", lw=0.9)
        ax.set_xlabel(LABELS[name])
        ax.set_ylabel("B(180) [g DM/plant]", color="#1f77b4", fontsize=8)
        ax.tick_params(axis="y", labelcolor="#1f77b4", labelsize=8)
        ax.grid(alpha=0.3)
        ax2 = ax.twinx()
        ax2.plot(res["values"], res["yield_loss"], color="#d62728", lw=1.4, ls="-.")
        ax2.set_ylabel("Yield loss [%]", color="#d62728", fontsize=8)
        ax2.tick_params(axis="y", labelcolor="#d62728", labelsize=8)
    for ax in flat[len(oat):]:
        ax.axis("off")
    fig.suptitle("OAT curves: B(180) and yield loss across each range (dashed = default)")
    fig.tight_layout()
    fig.savefig(out_path, dpi=DPI)
    plt.close(fig)
    return out_path


def plot_sensitivity_index(
    sens: Dict[str, Dict[str, float]],
    out_path: Optional[Path] = None,
) -> Path:
    """Bar chart of the normalized local sensitivity index S per parameter."""
    out_path = Path(out_path) if out_path else FIG_DIR / "sensitivity_index.png"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    order = sorted(sens, key=lambda n: sens[n]["abs_S"])
    vals = [sens[n]["S"] for n in order]
    colors = ["#4f81bd" if v >= 0 else "#c0504d" for v in vals]
    fig, ax = plt.subplots(figsize=(8, 6))
    ax.barh(range(len(order)), vals, color=colors)
    for i, n in enumerate(order):
        v = sens[n]["S"]
        ax.text(v + (0.03 if v >= 0 else -0.03), i, f"{v:+.4f}",
                va="center", ha="left" if v >= 0 else "right", fontsize=8)
    ax.axvline(0.0, color="black", lw=1.0)
    ax.set_yticks(range(len(order)))
    ax.set_yticklabels([LABELS[n] for n in order])
    ax.set_xlabel(r"$S = (\Delta B/B)/(\Delta p/p)$")
    ax.set_title("Normalized local sensitivity index of B(180)")
    ax.grid(axis="x", alpha=0.3)
    ax.set_xlim(min(vals) - 0.4, max(vals) + 0.4)
    fig.tight_layout()
    fig.savefig(out_path, dpi=DPI)
    plt.close(fig)
    return out_path


def run_all_sensitivity() -> Tuple[Dict[str, Dict[str, float]], Path, Path, Path, Path]:
    """Run OAT + local indices; write CSV and the three figures."""
    oat = run_oat_analysis(num_points=25)
    sens = compute_normalized_local_sensitivity()
    csv_path = export_sensitivity_csv(oat)
    tornado = plot_tornado_chart()
    curves = plot_oat_curves(oat)
    index = plot_sensitivity_index(sens)
    return sens, csv_path, tornado, curves, index


if __name__ == "__main__":
    sens_all, csv_p, tornado_p, curves_p, index_p = run_all_sensitivity()
    first = next(iter(sens_all.values()))
    print(f"Base B(180) = {first['B180_base']:.4f} g DM/plant")
    print("Ranking by |S|:")
    ranked = sorted(sens_all.items(), key=lambda kv: -kv[1]["abs_S"])
    for rank, (name, d) in enumerate(ranked, 1):
        mark = "*" if d["one_sided"] else ""
        print(f"{rank:2d}. {name:8s} S = {d['S']:+.4f}  dB/dp = {d['derivative']:+.2f}{mark}")
    for p in (csv_p, tornado_p, curves_p, index_p):
        print(f"wrote {p}")
