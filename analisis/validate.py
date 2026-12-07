"""Validation and numerical simulation module using SciPy and Matplotlib.

Solves the logistic equation against the exact solution, integrates the coupled
model across the 4 Altiplano climate scenarios, exports reference daily CSVs
for TypeScript solver testing, and generates analytical figures.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Dict, Tuple

import matplotlib.pyplot as plt
import numpy as np
from scipy.integrate import solve_ivp

from models import (
    CAMPAIGN_DAYS,
    DEFAULT_COUPLED_PARAMS,
    DEFAULT_LOGISTIC_PARAMS,
    DEFAULT_PEST_ENEMY_PARAMS,
    FROST_DAY,
    FROST_FRACTION,
    SCENARIOS,
    CoupledParams,
    LogisticParams,
    PestEnemyParams,
    coupled_rhs,
    exact_logistic_solution,
    logistic_rhs,
    pest_enemy_rhs,
)

BASE_DIR = Path(__file__).resolve().parent
REF_DIR = BASE_DIR / "reference"
FIG_DIR = BASE_DIR / "figures"


def validate_logistic_accuracy() -> float:
    """Compare SciPy solve_ivp against exact analytical logistic solution.

    Returns the maximum absolute error across t in [0, 180] days.
    """
    params = DEFAULT_LOGISTIC_PARAMS
    t_eval = np.linspace(0.0, CAMPAIGN_DAYS, 181)

    sol = solve_ivp(
        fun=lambda t, y: logistic_rhs(t, y, params),
        t_span=(0.0, CAMPAIGN_DAYS),
        y0=[params.B0],
        t_eval=t_eval,
        method="RK45",
        rtol=1e-10,
        atol=1e-12,
    )

    B_num = sol.y[0]
    B_exact = np.array([exact_logistic_solution(t, params) for t in t_eval])
    max_error = float(np.max(np.abs(B_num - B_exact)))
    return max_error


def solve_scenario_trajectory(
    params: CoupledParams,
    has_frost: bool = False,
    tH: float = FROST_DAY,
    f: float = FROST_FRACTION,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Solve the coupled (B, P, E) model for one campaign using solve_ivp.

    Returns (t, B, P, E) sampled daily at t = 0, 1, ..., 180.
    """
    y0 = [params.B0, params.P0, params.E0]

    if not has_frost:
        t_eval = np.linspace(0.0, CAMPAIGN_DAYS, 181)
        sol = solve_ivp(
            fun=lambda t, y: coupled_rhs(t, y, params),
            t_span=(0.0, CAMPAIGN_DAYS),
            y0=y0,
            t_eval=t_eval,
            method="RK45",
            rtol=1e-10,
            atol=1e-12,
        )
        return sol.t, sol.y[0], sol.y[1], sol.y[2]
    else:
        # Segment 1: t in [0, tH]
        t_eval_1 = np.arange(0.0, tH + 1.0, 1.0)
        sol1 = solve_ivp(
            fun=lambda t, y: coupled_rhs(t, y, params),
            t_span=(0.0, tH),
            y0=y0,
            t_eval=t_eval_1,
            method="RK45",
            rtol=1e-10,
            atol=1e-12,
        )

        # Apply frost pulse to crop biomass only: B(tH+) = (1 - f) * B(tH-)
        B_end = sol1.y[0, -1] * (1.0 - f)
        P_end = sol1.y[1, -1]
        E_end = sol1.y[2, -1]
        y0_2 = [B_end, P_end, E_end]

        # Segment 2: t in [tH, CAMPAIGN_DAYS]
        t_eval_2 = np.arange(tH, CAMPAIGN_DAYS + 1.0, 1.0)
        sol2 = solve_ivp(
            fun=lambda t, y: coupled_rhs(t, y, params),
            t_span=(tH, CAMPAIGN_DAYS),
            y0=y0_2,
            t_eval=t_eval_2,
            method="RK45",
            rtol=1e-10,
            atol=1e-12,
        )

        # Merge segments: drop the duplicated tH from the first segment
        # as done in simulador/src/core/events.ts
        t_merged = np.concatenate([sol1.t[:-1], sol2.t])
        B_merged = np.concatenate([sol1.y[0, :-1], sol2.y[0]])
        P_merged = np.concatenate([sol1.y[1, :-1], sol2.y[1]])
        E_merged = np.concatenate([sol1.y[2, :-1], sol2.y[2]])
        return t_merged, B_merged, P_merged, E_merged


def generate_reference_csvs() -> Dict[str, Path]:
    """Generate reference trajectory CSVs for all 4 climate scenarios."""
    REF_DIR.mkdir(parents=True, exist_ok=True)
    generated = {}

    for name, sc in SCENARIOS.items():
        has_frost = sc.frost is not None
        tH = sc.frost.tH if sc.frost else FROST_DAY
        f = sc.frost.f if sc.frost else FROST_FRACTION

        t, B, P, E = solve_scenario_trajectory(sc.params, has_frost=has_frost, tH=tH, f=f)

        csv_path = REF_DIR / f"{name}.csv"
        header = "t,B,P,E\n"
        with open(csv_path, "w", encoding="utf-8") as f_out:
            f_out.write(header)
            for i in range(len(t)):
                f_out.write(f"{int(round(t[i]))},{B[i]:.8f},{P[i]:.8f},{E[i]:.8f}\n")

        generated[name] = csv_path

    return generated


def plot_phase_plane_pe() -> Path:
    """Generate Phase 2 P-E phase plane with vector field and marked equilibria."""
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    params = DEFAULT_PEST_ENEMY_PARAMS

    fig, ax = plt.subplots(figsize=(8, 6), dpi=300)

    # Grid for direction field
    P_max = 50.0
    E_max = 3.5
    P_grid, E_grid = np.meshgrid(np.linspace(0.1, P_max, 25), np.linspace(0.01, E_max, 25))

    # Vector field (u = 0 to show natural predator-prey dynamics)
    dP = params.rp * P_grid * (1.0 - P_grid / params.Kp) - params.alpha * P_grid * E_grid
    dE = params.beta * params.alpha * P_grid * E_grid - params.delta * E_grid

    # Normalize vectors for clear direction arrows
    norm = np.hypot(dP, dE)
    norm[norm == 0] = 1.0
    ax.quiver(P_grid, E_grid, dP / norm, dE / norm, color="slategray", alpha=0.5, angles="xy")

    # Nullclines
    # dP/dt = 0 => P=0 or E = (rp/alpha)*(1 - P/Kp)
    P_line = np.linspace(0, params.Kp, 200)
    E_null_P = (params.rp / params.alpha) * (1.0 - P_line / params.Kp)
    ax.plot(P_line, E_null_P, "b--", linewidth=1.8, label=r"Isoclina $\dot{P}=0$ ($E = \frac{r_p}{\alpha}(1 - \frac{P}{K_p})$)")

    # dE/dt = 0 => E=0 or P = delta / (beta*alpha)
    P_star_co = params.delta / (params.beta * params.alpha)
    ax.axvline(P_star_co, color="g", linestyle="--", linewidth=1.8, label=r"Isoclina $\dot{E}=0$ ($P = \frac{\delta}{\beta\alpha}$)")

    # Trajectory spiraling into stable focus
    t_eval = np.linspace(0, 300, 3000)
    sol = solve_ivp(
        fun=lambda t, y: [params.rp * y[0] * (1 - y[0] / params.Kp) - params.alpha * y[0] * y[1],
                          params.beta * params.alpha * y[0] * y[1] - params.delta * y[1]],
        t_span=(0, 300),
        y0=[params.P0, params.E0],
        t_eval=t_eval,
        method="RK45",
    )
    ax.plot(sol.y[0], sol.y[1], color="darkviolet", linewidth=2.0, label="Trayectoria temporal (P0=0.5, E0=0.1)")

    # Marked Equilibria
    # E1: (0, 0) - Saddle (Unstable, empty circle)
    ax.scatter([0], [0], facecolors="none", edgecolors="red", s=120, linewidth=2.5, zorder=5, label="E1: (0, 0) Inestable (silla)")
    # E2: (Kp, 0) - Saddle (Unstable, empty circle)
    ax.scatter([params.Kp], [0], facecolors="none", edgecolors="orange", s=120, linewidth=2.5, zorder=5, label=f"E2: ({params.Kp}, 0) Inestable (silla)")
    # E3: Coexistence - Stable Focus (Filled circle)
    E_star_co = (params.rp / params.alpha) * (1.0 - P_star_co / params.Kp)
    ax.scatter([P_star_co], [E_star_co], facecolors="forestgreen", edgecolors="black", s=140, linewidth=2, zorder=5, label=f"E3: ({P_star_co:.2f}, {E_star_co:.2f}) Estable (foco)")

    ax.set_xlim(-1, P_max)
    ax.set_ylim(-0.1, E_max)
    ax.set_xlabel("Población de la plaga $P$ [larvas/planta]", fontsize=11)
    ax.set_ylabel("Población del enemigo natural $E$ [parasitoides/planta]", fontsize=11)
    ax.set_title("Plano de Fase P-E con Campo Direccional y Puntos de Equilibrio", fontsize=12, fontweight="bold")
    ax.grid(True, linestyle=":", alpha=0.6)
    ax.legend(loc="upper right", fontsize=8.5)

    out_path = FIG_DIR / "phase_plane_pe.png"
    plt.tight_layout()
    plt.savefig(out_path, dpi=300)
    plt.close(fig)
    return out_path


def plot_scenarios_trajectories() -> Path:
    """Generate 4-panel trajectory plots B(t), P(t), E(t) for all climate scenarios."""
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    fig, axes = plt.subplots(2, 2, figsize=(14, 10), dpi=300, sharex=True)
    axes = axes.flatten()

    scenario_keys = ["normal", "dry", "frost", "veryRainy"]
    colors = {"B": "navy", "P": "firebrick", "E": "forestgreen"}

    for idx, key in enumerate(scenario_keys):
        sc = SCENARIOS[key]
        has_frost = sc.frost is not None
        tH = sc.frost.tH if sc.frost else FROST_DAY
        f = sc.frost.f if sc.frost else FROST_FRACTION

        t, B, P, E = solve_scenario_trajectory(sc.params, has_frost=has_frost, tH=tH, f=f)
        ax = axes[idx]

        # Primary axis for Biomass
        line1 = ax.plot(t, B, color=colors["B"], linewidth=2.0, label=r"Biomasa $B(t)$ [g MS/planta]")
        ax.set_ylabel("Biomasa $B$ [g MS/planta]", color=colors["B"], fontsize=10)
        ax.tick_params(axis="y", labelcolor=colors["B"])
        ax.set_ylim(0, max(160, sc.params.K * 1.15))

        # Secondary axis for Pest and Enemy
        ax2 = ax.twinx()
        line2 = ax2.plot(t, P, color=colors["P"], linewidth=1.8, linestyle="-", label=r"Plaga $P(t)$ [larvas/planta]")
        line3 = ax2.plot(t, E, color=colors["E"], linewidth=1.8, linestyle="--", label=r"Enemigo $E(t)$ [parasitoides/planta]")
        ax2.set_ylabel("Plaga $P$ y Enemigo $E$ [ind/planta]", color="black", fontsize=10)
        ax2.set_ylim(0, max(25, np.max(P) * 1.3))

        if has_frost:
            ax.axvline(tH, color="dodgerblue", linestyle=":", linewidth=2.0, label=f"Helada crítica (día {int(tH)}, -{int(f*100)}%)")

        lines = line1 + line2 + line3
        labels = [l.get_label() for l in lines]
        ax.legend(lines, labels, loc="upper left", fontsize=8)

        ax.set_title(f"{sc.label} ({sc.description[:45]}...)", fontsize=11, fontweight="bold")
        ax.grid(True, linestyle=":", alpha=0.5)
        if idx in (2, 3):
            ax.set_xlabel("Tiempo $t$ [días de campaña]", fontsize=10)

    fig.suptitle("Dinámica Agroecológica de la Quinua Real en los 4 Escenarios Climáticos", fontsize=14, fontweight="bold")
    plt.tight_layout()
    out_path = FIG_DIR / "scenarios_trajectories.png"
    plt.savefig(out_path, dpi=300)
    plt.close(fig)
    return out_path


def plot_bifurcation_u() -> Path:
    """Generate bifurcation diagram of pest equilibrium P* vs chemical control u in [0, 0.4]."""
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    params = DEFAULT_PEST_ENEMY_PARAMS
    u_vals = np.linspace(0.0, 0.40, 500)

    # In Phase 2:
    # Coexistence branch: P_co* = delta / (beta * alpha) = constant = 4.5714
    # Valid only if E_co* > 0 <=> u < rp*(1 - delta/(beta*alpha*Kp)) = u_crit
    P_crit = params.delta / (params.beta * params.alpha)
    u_crit = params.rp * (1.0 - P_crit / params.Kp)  # ~0.0443

    # Enemy-free branch: P_ef* = Kp * (1 - u / rp)
    # Valid for u in [u_crit, rp]
    # For u >= rp: P* = 0 is stable

    fig, ax = plt.subplots(figsize=(9, 5.5), dpi=300)

    # Coexistence branch (stable focus) for u in [0, u_crit]
    u_co = u_vals[u_vals <= u_crit]
    P_co = np.full_like(u_co, P_crit)
    ax.plot(u_co, P_co, "forestgreen", linewidth=2.8, label=r"Equilibrio de coexistencia $P_3^*$ (Estable, foco)")

    # Enemy-free pest branch
    # Stable for u in [u_crit, rp]
    u_ef_stable = u_vals[(u_vals >= u_crit) & (u_vals <= params.rp)]
    P_ef_stable = params.Kp * (1.0 - u_ef_stable / params.rp)
    ax.plot(u_ef_stable, P_ef_stable, "firebrick", linewidth=2.8, label=r"Equilibrio libre de enemigo $P_2^*$ (Estable, plaga sola)")

    # Enemy-free pest branch when u < u_crit is UNSTABLE (dashed)
    u_ef_unstable = u_vals[u_vals < u_crit]
    P_ef_unstable = params.Kp * (1.0 - u_ef_unstable / params.rp)
    ax.plot(u_ef_unstable, P_ef_unstable, "firebrick", linestyle="--", linewidth=1.8, label=r"$P_2^*$ inestable ($E$ invade)")

    # Extinction branch P* = 0
    # Unstable for u < rp
    u_ext_unstable = u_vals[u_vals < params.rp]
    ax.plot(u_ext_unstable, np.zeros_like(u_ext_unstable), "gray", linestyle="--", linewidth=1.8, label=r"$P^*=0$ inestable ($u < r_p$)")
    # Stable for u >= rp
    u_ext_stable = u_vals[u_vals >= params.rp]
    ax.plot(u_ext_stable, np.zeros_like(u_ext_stable), "navy", linewidth=2.8, label=r"$P^*=0$ Extinción de plaga (Estable, $u \geq r_p$)")

    # Mark bifurcation points
    ax.axvline(u_crit, color="forestgreen", linestyle=":", linewidth=1.5, alpha=0.8)
    ax.scatter([u_crit], [P_crit], color="forestgreen", s=100, zorder=5)
    ax.annotate(f"Bifurcación transcrítica (Enemigo)\n$u_{{crit}} = {u_crit:.4f}$",
                xy=(u_crit, P_crit), xytext=(u_crit + 0.015, P_crit + 7),
                arrowprops=dict(arrowstyle="->", color="black"), fontsize=9)

    ax.axvline(params.rp, color="navy", linestyle=":", linewidth=1.5, alpha=0.8)
    ax.scatter([params.rp], [0], color="navy", s=100, zorder=5)
    ax.annotate(f"Bifurcación transcrítica (Plaga)\n$u = r_p = {params.rp:.3f}$",
                xy=(params.rp, 0), xytext=(params.rp + 0.03, 12),
                arrowprops=dict(arrowstyle="->", color="black"), fontsize=9)

    # Reference value u = 0.200 (fumigation default)
    ax.axvline(0.200, color="purple", linestyle="-.", linewidth=1.5, alpha=0.7)
    ax.text(0.205, 30, "Dosis de control\nquímico $u = 0.200$\n(extinción garantizada)", color="purple", fontsize=8.5)

    ax.set_xlim(-0.01, 0.40)
    ax.set_ylim(-2, 45)
    ax.set_xlabel("Tasa de control químico $u$ [1/día]", fontsize=11)
    ax.set_ylabel("Equilibrio poblacional de la plaga $P^*$ [larvas/planta]", fontsize=11)
    ax.set_title("Diagrama de Bifurcación de la Plaga $P^*$ vs Dosis de Fumigación $u$", fontsize=12, fontweight="bold")
    ax.grid(True, linestyle=":", alpha=0.6)
    ax.legend(loc="upper right", fontsize=8.5)

    out_path = FIG_DIR / "bifurcation_u.png"
    plt.tight_layout()
    plt.savefig(out_path, dpi=300)
    plt.close(fig)
    return out_path


def run_all_validations() -> None:
    """Run all validation tasks, export reference CSVs, and generate figures."""
    print("=" * 80)
    print("VALIDACIÓN DE MÉTODOS NUMÉRICOS Y GENERACIÓN DE REFERENCIAS")
    print("=" * 80)

    # 1. Logistic error
    err = validate_logistic_accuracy()
    print(f"Error máximo solve_ivp vs solución analítica logística: {err:.3e} g MS/planta")
    tolerance = 1e-6 * DEFAULT_LOGISTIC_PARAMS.K
    print(f"Criterio de tolerancia (1e-6 * K = {tolerance:.3e}): {'PASÓ' if err < tolerance else 'FALLÓ'}\n")

    # 2. Reference CSVs
    csvs = generate_reference_csvs()
    print(f"CSVs de referencia generados ({len(csvs)} archivos en analisis/reference/):")
    for name, path in csvs.items():
        print(f"  - {name}: {path.name} ({path.stat().st_size} bytes)")
    print()

    # 3. Figures
    p_fig1 = plot_phase_plane_pe()
    print(f"Figura 1 generada: {p_fig1.name}")
    p_fig2 = plot_scenarios_trajectories()
    print(f"Figura 2 generada: {p_fig2.name}")
    p_fig3 = plot_bifurcation_u()
    print(f"Figura 3 generada: {p_fig3.name}")
    print()


if __name__ == "__main__":
    run_all_validations()
