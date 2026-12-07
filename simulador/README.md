# Simulador — quinoa + pest ODE web simulator

Web simulator for the quinoa crop / quinoa moth (kcona kcona) / natural
enemy system modeled with ordinary differential equations.

- **`src/core/`** — pure TypeScript (no React):
  - `solvers.ts` — generic fixed-step ODE solvers (`euler`, `rk4`) for
    vector systems y' = f(t, y).
  - `models.ts` — models: `logistic` (phase 1), `pestEnemy` (phase 2),
    `coupled` B-P-E (phase 3), all with the shared optional seasonal
    rainfall rate `seasonalRate` (r(t) = r0·(1 + ε·sin(2πt/T))).
  - `events.ts` — discontinuous events on top of the solvers:
    `integrateWithFrost` / `rk4WithFrost` / `eulerWithFrost` apply the
    frost pulse B(tH+) = (1 − f)·B(tH−) and return one merged solution
    with strictly increasing times.
  - `scenarios.ts` — the four climate scenarios (normal, dry, frost,
    very rainy) and `runScenario(name)`, which integrates the coupled
    system over the 180-day campaign.
  - `equilibria.ts` — closed-form equilibria of the AUTONOMOUS coupled
    model (seasonal off, eps0 = 0: E1 extinction, E2 crop-only, E3
    crop-pest without enemy, E4 coexistence), the analytic Jacobian,
    and local stability via the Routh-Hurwitz criterion on the
    characteristic polynomial (a1 > 0, a3 > 0, a1·a2 > a3). Only
    biologically valid equilibria (all coordinates >= 0) are returned.
  - `visual.ts` — pure mapping functions used by the scenes:
    `damageColor` (pest pressure P/(c·B) clamped to [0,1] -> healthy
    green → yellowing → dry brown RGB) and `particleCount` (population
    -> visible instanced-particle count with a cap).
  - `compare.ts` — pure helpers to sample a solution at reference
    times and measure per-variable max absolute/relative error against
    reference trajectories (used by the validation tests and by the
    future UI method comparison).
  - `analytic.ts` — exact logistic solution used to validate the solvers.
  - `params.ts` — documented defaults from `docs/parametros.md`, each
    with its status (reported/estimated) and source, plus exported
    sensitivity ranges (`PARAM_RANGES`) for future UI sliders.
- **`src/scenes/`** — React Three Fiber scenes. They **never solve
  ODEs**; they replay precomputed solutions with `useFrame`:
  - `FieldScene.tsx` — instanced quinoa parcel (600 plants) whose
    height grows with B(t)/K and whose color follows the pest damage
    (`damageColor(P/(c·B))`), plus two instanced particle swarms over
    the plants — moths (pest, driven by P(t)) and parasitoids (enemy,
    driven by E(t)) — whose visible count follows `particleCount`.
    OrbitControls, simple lighting and ground.
  - `PhaseSpaceScene.tsx` — the (B, P, E) trajectory as a line in a
    normalized box (real scales shown on the axis labels), a moving
    marker at the current playback time, and the autonomous-model
    equilibria as spheres (filled = stable, wireframe = unstable).
    OrbitControls.
  - `playback.ts` — the shared playback clock; both scenes and the
    day label read from it.
- **`src/ui/`** — 2D charts (`ScenarioCharts.tsx`, Chart.js via
  react-chartjs-2): B(t), P(t), E(t) time series for the selected
  scenario, next to the 3D area. `PhasePlane2D.tsx` draws an SVG P-E
  phase plane with the core direction field, sample trajectories and
  closed-form equilibria; it recomputes only from committed slider
  parameters. `StrategyComparison.tsx` compares no control, chemical
  fumigation and biological release; `ScenarioComparison.tsx` compares
  the four climate presets. Both reuse pure core summaries and render
  Chart.js overlays plus summary tables. App.tsx offers a Field / Phase
  space view toggle; both views share the same playback clock and scenario.
  `NumericsComparison.tsx` compares Euler and RK4 with the exact logistic
  solution, while `BifurcationDiagram.tsx` shows the phase-2 pest branches
  as chemical control `u` changes, including both transcritical thresholds.

### Solver validation (`src/core/reference.test.ts` + `src/core/compare.ts`)

`analisis/validate.py` (in the repo root, not part of the web app)
integrates all 4 scenarios with SciPy `solve_ivp` (rtol 1e-10, atol
1e-12) and exports daily reference CSVs to `analisis/reference/*.csv`
(columns `t,B,P,E`, t = 0..180, values with 8 decimals; in the frost
CSV the day-120 row holds the POST-pulse value, matching
`events.ts`). The Vitest suite loads those CSVs with node `fs`,
integrates each scenario with the project's own `runScenario`
(RK4, h = 0.1), samples the TS solution at the reference days using
`compare.ts` (`compareWithReference` + `sampleSolutionAt`), and asserts
the max relative error of B, P and E is below 1e-4, using
max(|ref|, 1e-6) as denominator.

Precision note: because the CSVs are exported with 8 decimals, every
reference value carries up to 5e-9 of round-off. B and P pass the
relative criterion outright (~1e-8). For E in the dry scenario, which
decays to 1.7e-5 around day 136, relative errors below |E| ≈ 5e-5 are
bounded by the file's own precision, so there the test requires
absolute agreement within the CSV round-off bound (5e-9) instead —
numerically stricter than any relative bound at that magnitude.

A second test integrates the same scenarios with Euler (h = 0.1) and
asserts its error is over 10x larger than RK4's, showing the method
order gap. `compare.ts` is pure (no I/O) so the UI method-comparison
feature can reuse it later.

> Parameters and their sources/status live in `docs/parametros.md`; the
> coupled system is simulated at plant scale (B in g MS/plant,
> P in larvae/plant) so the calibrated rates apply directly. Initial
> pest/enemy populations are the only estimated initial conditions not
> reported in the sources.

### Parameter controls and threshold alert

- **Sliders** (leva panel in the right column): r0, epsilon, K, rp, alpha,
  beta, delta, gamma, c, u (chemical control), E0 (biological control,
  initial natural enemy release), frost on/off, t_h and f. Ranges come
  from `PARAM_RANGES` in `params.ts`; selecting a climate scenario loads
  its values, and "Reset to scenario" restores them.
- **`core/simulation.ts`**: `runSimulation(params, { h, frost })` is the
  single code path for both scenario presets (`runScenario` delegates to
  it) and slider-driven runs. The UI recomputes the solution 150 ms after
  the last slider change and restarts the playback clock.
  `yieldLossPercent` compares B(180) against the same parameters with no
  pest (P0 = 0).
- **`core/alert.ts`**: economic damage threshold of 4-6 larvae/plant
  (Saravia et al. 2014): `controlled` (P < 4), `warning` (4 <= P <= 6),
  `outbreak` (P > 6) and `extinct` (P < 0.01), shown as a badge over the
  3D view at the current playback time.

### Model equations panel (`src/ui/ModelEquations.tsx`)

Shows dB/dt, dP/dt, dE/dt, r(t) and the frost pulse with native MathML
(no extra dependency, works offline): first symbolically, then with the
current slider values substituted (`core/equationValues.ts`), so every
slider can be traced to its term in the equations.

### Detailed 3D field (`src/scenes/field/`)

All geometry is procedural (no downloaded models), so the scene works
offline. Every visual is driven by the precomputed solution through the
playback clock; nothing in the scene integrates an ODE.

- **`QuinoaPlants.tsx`**: 625 plants drawn with three instanced meshes
  (stems, goosefoot leaves, panicles). Height and leaf size follow
  B(t)/K; panicles emerge from day ~0.4 T and reach full size by ~0.75 T,
  scaled by biomass, in quinoa real colors (red, orange, yellow, purple).
  Pest pressure P/(c B) yellows and dries leaves and drops them to the
  soil (`leafRetention`); frost whitens the plants.
- **`Insects.tsx`**: kcona kcona moths (count from P(t)) and parasitoid
  wasps (count from E(t)) with flapping wings.
- **`Rain.tsx`**: rain amount follows r(t) through `rainIntensity`.
- **`Landscape.tsx`**: furrowed parcel aligned with the plant rows, puna
  terrain with ichu grass, snow-capped peaks, sky, fog, shadows; frost
  whitens the ground and rain dims the sun.
- **`core/plantVisual.ts`**: the pure, unit-tested mappings behind the
  scene (`plantStage`, `leafRetention`, `rainIntensity`, `frostLevel`,
  `panicleColor`).

## Requirements

Node.js 20.19+ (developed with Node 24) and npm.

## Run

```bash
npm install      # first time only
npm run dev      # dev server with hot reload
```

## Test

```bash
npm test         # run the solver/model/scenario tests once (Vitest)
npm run test:watch
```

Covered: RK4 vs the analytic logistic solution (max abs error < 1e-6·K
with h = 0.1), Euler is first order (error ratio ≈ 2 when halving h),
RK4 is fourth order (ratio ≈ 16), the coupled model never produces NaN
when B → 0 (Kp = c·B + ε₀ guard), coupled with ε = 0 equals the
autonomous model, the frost pulse scales B by (1 − f) leaving P and E
untouched with strictly increasing merged times, every scenario runs to
day 180 with finite non-negative states, parameters match
docs/parametros.md (T = 180, tH = 120, f = 0.40), all 4 scenario
trajectories match the SciPy reference CSVs (max relative error < 1e-4
for RK4; Euler's error is > 10x larger, showing the method order), the
closed-form equilibria match analisis/ANALISIS.md (E4 = (89.84, 4.57,
1.75) stable; E3 = (52.94, 21.18, 0) and E2 unstable at u = 0; E2 turns
stable at u = 0.2), and the Jacobian matches finite differences.

## Build

```bash
npm run build    # type-checks (tsc -b) and bundles with Vite
npm run preview  # serve the production build locally
```
