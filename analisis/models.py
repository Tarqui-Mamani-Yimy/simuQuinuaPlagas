"""Mathematical models and default parameters for the quinoa-pest-enemy system.

Mirrors the TypeScript implementations in simulador/src/core/models.ts,
simulador/src/core/params.ts, and simulador/src/core/scenarios.ts.
Units are at plant scale (g MS/plant, larvae/plant, parasitoids/plant, days).
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional, Sequence, Union


@dataclass
class Seasonal:
    """Seasonal rainfall modulation for crop growth rate.

    Formula: r(t) = r0 * (1 + epsilon * sin(2*pi*t / T))
    """
    r0: float = 0.040
    epsilon: float = 0.40
    T: float = 180.0


@dataclass
class LogisticParams:
    """Phase 1: logistic crop growth parameters."""
    r: float = 0.045
    K: float = 100.0
    B0: float = 1.0
    seasonal: Optional[Seasonal] = None


@dataclass
class PestEnemyParams:
    """Phase 2: pest and natural enemy parameters."""
    rp: float = 0.050
    Kp: float = 40.0
    alpha: float = 0.025
    beta: float = 0.70
    delta: float = 0.080
    u: float = 0.200
    P0: float = 0.5
    E0: float = 0.1


@dataclass
class CoupledParams:
    """Phase 3: bidirectionally coupled crop-pest-enemy parameters."""
    r: float = 0.045
    K: float = 100.0
    B0: float = 1.0
    rp: float = 0.050
    Kp: float = 40.0
    alpha: float = 0.025
    beta: float = 0.70
    delta: float = 0.080
    u: float = 0.0  # Default 0 for climate scenarios; control experiments test u > 0
    c: float = 0.40
    gamma: float = 0.0010
    eps0: float = 1e-4
    P0: float = 0.5
    E0: float = 0.1
    seasonal: Optional[Seasonal] = None


# Default parameter dictionaries matching TypeScript exports
DEFAULT_LOGISTIC_PARAMS = LogisticParams(
    r=0.045,
    K=100.0,
    B0=1.0,
    seasonal=None,
)

DEFAULT_PEST_ENEMY_PARAMS = PestEnemyParams(
    rp=0.050,
    Kp=40.0,
    alpha=0.025,
    beta=0.70,
    delta=0.080,
    u=0.200,
    P0=0.5,
    E0=0.1,
)

DEFAULT_COUPLED_PARAMS = CoupledParams(
    r=0.045,
    K=100.0,
    B0=1.0,
    rp=0.050,
    Kp=40.0,
    alpha=0.025,
    beta=0.70,
    delta=0.080,
    u=0.0,
    c=0.40,
    gamma=0.0010,
    eps0=1e-4,
    P0=0.5,
    E0=0.1,
    seasonal=None,
)

CAMPAIGN_DAYS = 180.0
FROST_DAY = 120.0
FROST_FRACTION = 0.40


@dataclass
class FrostEvent:
    tH: float = 120.0
    f: float = 0.40


@dataclass
class Scenario:
    name: str
    label: str
    description: str
    params: CoupledParams
    frost: Optional[FrostEvent] = None


SCENARIOS: Dict[str, Scenario] = {
    "normal": Scenario(
        name="normal",
        label="Normal year",
        description="200-250 mm rainfall. Typical seasonal growth with parasitoid equilibrium.",
        params=CoupledParams(
            r=0.045,
            K=100.0,
            B0=1.0,
            rp=0.050,
            Kp=40.0,
            alpha=0.025,
            beta=0.70,
            delta=0.080,
            u=0.0,
            c=0.40,
            gamma=0.0010,
            eps0=1e-4,
            P0=0.5,
            E0=0.1,
            seasonal=Seasonal(r0=0.040, epsilon=0.40, T=CAMPAIGN_DAYS),
        ),
        frost=None,
    ),
    "dry": Scenario(
        name="dry",
        label="Dry year (drought)",
        description="Below 150 mm rainfall. Crop stressed; pest surges, higher parasitoid mortality.",
        params=CoupledParams(
            r=0.045,
            K=60.0,
            B0=1.0,
            rp=0.065,
            Kp=40.0,
            alpha=0.025,
            beta=0.70,
            delta=0.100,
            u=0.0,
            c=0.40,
            gamma=0.0010,
            eps0=1e-4,
            P0=0.5,
            E0=0.1,
            seasonal=Seasonal(r0=0.025, epsilon=0.20, T=CAMPAIGN_DAYS),
        ),
        frost=None,
    ),
    "frost": Scenario(
        name="frost",
        label="Year with critical frost",
        description="Normal rainfall until day 120 frost pulse (-40% biomass).",
        params=CoupledParams(
            r=0.045,
            K=100.0,
            B0=1.0,
            rp=0.050,
            Kp=40.0,
            alpha=0.025,
            beta=0.70,
            delta=0.080,
            u=0.0,
            c=0.40,
            gamma=0.0010,
            eps0=1e-4,
            P0=0.5,
            E0=0.1,
            seasonal=Seasonal(r0=0.040, epsilon=0.40, T=CAMPAIGN_DAYS),
        ),
        frost=FrostEvent(tH=FROST_DAY, f=FROST_FRACTION),
    ),
    "veryRainy": Scenario(
        name="veryRainy",
        label="Very rainy year (humid)",
        description="Above 350 mm rainfall. High biomass, rain suppresses pest emergence.",
        params=CoupledParams(
            r=0.045,
            K=150.0,
            B0=1.0,
            rp=0.035,
            Kp=40.0,
            alpha=0.025,
            beta=0.70,
            delta=0.080,
            u=0.0,
            c=0.40,
            gamma=0.0010,
            eps0=1e-4,
            P0=0.5,
            E0=0.1,
            seasonal=Seasonal(r0=0.050, epsilon=0.60, T=CAMPAIGN_DAYS),
        ),
        frost=None,
    ),
}


def seasonal_rate(t: float, seasonal: Seasonal) -> float:
    """Calculate seasonal growth rate r(t) = r0 * (1 + epsilon * sin(2*pi*t/T))."""
    return seasonal.r0 * (1.0 + seasonal.epsilon * math.sin(2.0 * math.pi * t / seasonal.T))


def crop_growth_rate(t: float, params: Union[LogisticParams, CoupledParams]) -> float:
    """Return effective crop growth rate at time t (seasonal or autonomous)."""
    if params.seasonal is not None:
        return seasonal_rate(t, params.seasonal)
    return params.r


def exact_logistic_solution(t: float, params: LogisticParams) -> float:
    """Exact analytical solution for the logistic equation.

    Supports both autonomous r and seasonal r(t).
    """
    K = params.K
    B0 = params.B0
    if params.seasonal is not None:
        s = params.seasonal
        # Integral of r0*(1 + eps*sin(2*pi*s/T)) from 0 to t:
        # R(t) = r0*t + r0*eps*(T / (2*pi)) * (1 - cos(2*pi*t/T))
        R_t = s.r0 * t + s.r0 * s.epsilon * (s.T / (2.0 * math.pi)) * (1.0 - math.cos(2.0 * math.pi * t / s.T))
        return K / (1.0 + ((K - B0) / B0) * math.exp(-R_t))
    else:
        return K / (1.0 + ((K - B0) / B0) * math.exp(-params.r * t))


def logistic_rhs(t: float, y: Sequence[float], params: LogisticParams) -> List[float]:
    """Right-hand side of Phase 1: dB/dt = r(t)*B*(1 - B/K)."""
    B = y[0]
    r = crop_growth_rate(t, params)
    return [r * B * (1.0 - B / params.K)]


def pest_enemy_rhs(t: float, y: Sequence[float], params: PestEnemyParams) -> List[float]:
    """Right-hand side of Phase 2:

    dP/dt = rp * P * (1 - P/Kp) - alpha * P * E - u * P
    dE/dt = beta * alpha * P * E - delta * E
    """
    P, E = y[0], y[1]
    dP = params.rp * P * (1.0 - P / params.Kp) - params.alpha * P * E - params.u * P
    dE = params.beta * params.alpha * P * E - params.delta * E
    return [dP, dE]


def coupled_rhs(t: float, y: Sequence[float], params: CoupledParams) -> List[float]:
    """Right-hand side of Phase 3 (3D coupled system):

    dB/dt = r(t) * B * (1 - B/K) - gamma * P * B
    dP/dt = rp * P * (1 - P/(c*B + eps0)) - alpha * P * E - u * P
    dE/dt = beta * alpha * P * E - delta * E
    """
    B = max(float(y[0]), 0.0)
    P = max(float(y[1]), 0.0)
    E = max(float(y[2]), 0.0)

    r = crop_growth_rate(t, params)
    Kp = params.c * B + params.eps0

    dB = r * B * (1.0 - B / params.K) - params.gamma * P * B
    dP = params.rp * P * (1.0 - P / Kp) - params.alpha * P * E - params.u * P
    dE = params.beta * params.alpha * P * E - params.delta * E
    return [dB, dP, dE]
