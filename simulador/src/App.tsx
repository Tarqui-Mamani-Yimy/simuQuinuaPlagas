import { useEffect, useMemo, useState } from "react";
import { LevaPanel, useControls, useCreateStore } from "leva";
import { FieldScene } from "./scenes/FieldScene";
import { PhaseSpaceScene } from "./scenes/PhaseSpaceScene";
import { playback } from "./scenes/playback";
import { runSimulation, yieldLossPercent, finalBiomass, CAMPAIGN_DAYS } from "./core/simulation";
import {
  clampToRange,
  FROST_DAY,
  FROST_FRACTION,
  PARAM_RANGES,
  type CoupledParams,
} from "./core/params";
import { computeEquilibria } from "./core/equilibria";
import { sampleSolutionAt } from "./core/compare";
import { DAMAGE_THRESHOLD_HIGH, DAMAGE_THRESHOLD_LOW } from "./core/alert";
import { SCENARIO_ORDER, SCENARIOS, type Scenario, type ScenarioName } from "./core/scenarios";
import { ScenarioCharts } from "./ui/ScenarioCharts";
import { AlertBadge, THRESHOLD_HINT } from "./ui/AlertBadge";
import { PhasePlane2D } from "./ui/PhasePlane2D";
import { ModelEquations } from "./ui/ModelEquations";
import { StrategyComparison } from "./ui/StrategyComparison";
import { ScenarioComparison } from "./ui/ScenarioComparison";
import { NumericsComparison } from "./ui/NumericsComparison";
import { BifurcationDiagram } from "./ui/BifurcationDiagram";
import type { FrostEvent } from "./core/events";

type View = "field" | "phase";
type LevaStore = ReturnType<typeof useCreateStore>;

/** Slider state shape, as returned by useControls for the schema below. */
interface SliderValues {
  r0: number;
  epsilon: number;
  K: number;
  rp: number;
  alpha: number;
  beta: number;
  delta: number;
  gamma: number;
  c: number;
  u: number;
  E0: number;
  frostEnabled: boolean;
  tH: number;
  f: number;
}

/**
 * Couples slider values with the scenario's non-slider parameters
 * (B0, P0, r, Kp, eps0 stay documented; r0/epsilon drive the seasonal
 * rate). The result is the full CoupledParams handed to runSimulation.
 */
function buildParams(values: SliderValues, scenario: Scenario): CoupledParams {
  return {
    ...scenario.params,
    seasonal: { r0: values.r0, epsilon: values.epsilon, T: CAMPAIGN_DAYS },
    K: values.K,
    rp: values.rp,
    alpha: values.alpha,
    beta: values.beta,
    delta: values.delta,
    gamma: values.gamma,
    c: values.c,
    u: values.u,
    E0: values.E0,
  };
}

function buildFrost(values: SliderValues): FrostEvent | null {
  return values.frostEnabled ? { tH: values.tH, f: values.f } : null;
}

/**
 * Loads a scenario preset into the slider store. Every value is
 * clamped into its PARAM_RANGES entry (the documented ranges cover
 * all scenario presets, so this is an identity operation for them).
 */
function applyScenario(store: LevaStore, name: ScenarioName): void {
  const scenario = SCENARIOS[name];
  const seasonal = scenario.params.seasonal;
  const set = (path: string, value: number | boolean) => store.setValueAtPath(path, value, false);
  if (seasonal) {
    set("r0", clampToRange(seasonal.r0, PARAM_RANGES.r0));
    set("epsilon", clampToRange(seasonal.epsilon, PARAM_RANGES.epsilon));
  }
  set("K", clampToRange(scenario.params.K, PARAM_RANGES.K));
  set("rp", clampToRange(scenario.params.rp, PARAM_RANGES.rp));
  set("alpha", clampToRange(scenario.params.alpha, PARAM_RANGES.alpha));
  set("beta", clampToRange(scenario.params.beta, PARAM_RANGES.beta));
  set("delta", clampToRange(scenario.params.delta, PARAM_RANGES.delta));
  set("gamma", clampToRange(scenario.params.gamma, PARAM_RANGES.gamma));
  set("c", clampToRange(scenario.params.c, PARAM_RANGES.c));
  set("u", clampToRange(scenario.params.u, PARAM_RANGES.u));
  set("E0", clampToRange(scenario.params.E0, PARAM_RANGES.E0));
  set("frostEnabled", scenario.frost !== null);
  set("tH", clampToRange(scenario.frost?.tH ?? FROST_DAY, PARAM_RANGES.tH));
  set("f", clampToRange(scenario.frost?.f ?? FROST_FRACTION, PARAM_RANGES.f));
}

/** Debounce window for recomputing the solution while dragging [ms]. */
const RECOMPUTE_DEBOUNCE_MS = 150;

export default function App() {
  const [scenarioName, setScenarioName] = useState<ScenarioName>("normal");
  const [view, setView] = useState<View>("field");
  const scenario = SCENARIOS[scenarioName];

  // Parameter sliders (leva). Ranges and initial defaults come from
  // PARAM_RANGES / the scenario params — no numbers hardcoded here.
  const store = useCreateStore();
  const values = useControls(
    {
    r0: {
      value: SCENARIOS.normal.params.seasonal?.r0 ?? 0,
      min: PARAM_RANGES.r0.min,
      max: PARAM_RANGES.r0.max,
      step: 0.001,
      label: "r0 — crecimiento base [1/día]",
    },
    epsilon: {
      value: SCENARIOS.normal.params.seasonal?.epsilon ?? 0,
      min: PARAM_RANGES.epsilon.min,
      max: PARAM_RANGES.epsilon.max,
      step: 0.01,
      label: "epsilon — amplitud de lluvia",
    },
    K: {
      value: SCENARIOS.normal.params.K,
      min: PARAM_RANGES.K.min,
      max: PARAM_RANGES.K.max,
      step: 1,
      label: "K — capacidad de carga [g/planta]",
    },
    rp: {
      value: SCENARIOS.normal.params.rp,
      min: PARAM_RANGES.rp.min,
      max: PARAM_RANGES.rp.max,
      step: 0.001,
      label: "rp — crecimiento plaga [1/día]",
    },
    alpha: {
      value: SCENARIOS.normal.params.alpha,
      min: PARAM_RANGES.alpha.min,
      max: PARAM_RANGES.alpha.max,
      step: 0.001,
      label: "alpha — tasa de ataque",
    },
    beta: {
      value: SCENARIOS.normal.params.beta,
      min: PARAM_RANGES.beta.min,
      max: PARAM_RANGES.beta.max,
      step: 0.01,
      label: "beta — eficiencia de conversión",
    },
    delta: {
      value: SCENARIOS.normal.params.delta,
      min: PARAM_RANGES.delta.min,
      max: PARAM_RANGES.delta.max,
      step: 0.001,
      label: "delta — mortalidad enemigo [1/día]",
    },
    gamma: {
      value: SCENARIOS.normal.params.gamma,
      min: PARAM_RANGES.gamma.min,
      max: PARAM_RANGES.gamma.max,
      step: 0.0001,
      label: "gamma — daño por larva",
    },
    c: {
      value: SCENARIOS.normal.params.c,
      min: PARAM_RANGES.c.min,
      max: PARAM_RANGES.c.max,
      step: 0.01,
      label: "c — capacidad plaga [larvas/g]",
    },
    u: {
      value: SCENARIOS.normal.params.u,
      min: PARAM_RANGES.u.min,
      max: PARAM_RANGES.u.max,
      step: 0.01,
      label: "u — control químico [1/día]",
    },
    E0: {
      value: SCENARIOS.normal.params.E0,
      min: PARAM_RANGES.E0.min,
      max: PARAM_RANGES.E0.max,
      step: 0.1,
      label: "E0 — parasitoides liberados/planta",
    },
    frostEnabled: { value: false, label: "Helada (activar/desactivar)" },
    tH: {
      value: FROST_DAY,
      min: PARAM_RANGES.tH.min,
      max: PARAM_RANGES.tH.max,
      step: 1,
      label: "t_h — día de la helada",
    },
    f: {
      value: FROST_FRACTION,
      min: PARAM_RANGES.f.min,
      max: PARAM_RANGES.f.max,
      step: 0.05,
      label: "f — fracción de daño por helada",
    },
    },
    { store },
  ) as unknown as SliderValues;

  // Loading a scenario preset pushes its values into the sliders.
  useEffect(() => {
    applyScenario(store, scenarioName);
  }, [scenarioName, store]);

  const sliderValues = values as SliderValues;

  // Derived full parameter set and frost pulse, keyed on primitives so
  // the 10 Hz day-poll re-renders never restart the debounce timer.
  const params = useMemo(
    () => buildParams(sliderValues, scenario),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      sliderValues.r0,
      sliderValues.epsilon,
      sliderValues.K,
      sliderValues.rp,
      sliderValues.alpha,
      sliderValues.beta,
      sliderValues.delta,
      sliderValues.gamma,
      sliderValues.c,
      sliderValues.u,
      sliderValues.E0,
      scenario,
    ],
  );
  const frost = useMemo(
    () => buildFrost(sliderValues),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sliderValues.frostEnabled, sliderValues.tH, sliderValues.f],
  );

  // Debounced commit: the solution is recomputed ~150 ms after the
  // last slider change, never per drag event.
  const [committed, setCommitted] = useState(() => ({ params, frost }));
  useEffect(() => {
    const id = window.setTimeout(() => setCommitted({ params, frost }), RECOMPUTE_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [params, frost]);

  // The coupled B-P-E solution is computed ONLY in core (RK4 + frost);
  // the 3D scenes, charts and badge just replay these arrays.
  const solution = useMemo(
    () => runSimulation(committed.params, { frost: committed.frost }),
    [committed],
  );
  const equilibria = useMemo(() => computeEquilibria(committed.params), [committed.params]);
  const loss = useMemo(
    () => yieldLossPercent(committed.params, { frost: committed.frost }),
    [committed],
  );
  const finalB = finalBiomass(solution);

  const [playing, setPlaying] = useState(playback.playing);
  const [day, setDay] = useState(0);

  // Reset the playback clock whenever a new solution is committed
  // (slider change, scenario preset load or frost toggle).
  useEffect(() => {
    playback.time = 0;
    playback.duration = CAMPAIGN_DAYS;
    setDay(0);
  }, [solution]);

  // The label is HTML outside the canvas; a 10 Hz poll keeps it in
  // sync with the frame-driven clock without re-rendering per frame.
  useEffect(() => {
    const id = window.setInterval(() => setDay(playback.time), 100);
    return () => window.clearInterval(id);
  }, []);

  const handleToggle = () => {
    playback.playing = !playback.playing;
    setPlaying(playback.playing);
  };

  const handleReset = () => {
    playback.time = 0;
    setDay(0);
  };

  // Pest at the current playback time drives the threshold alert.
  const pestNow = sampleSolutionAt(solution, day)[1];

  return (
    <div style={{ display: "flex", width: "100vw", height: "100vh" }}>
      {/* 3D area: field or phase space, sharing the same playback clock. */}
      <div style={{ flex: 1, position: "relative", minWidth: 0 }}>
        {view === "field" ? (
          <FieldScene
            solution={solution}
            K={committed.params.K}
            c={committed.params.c}
            seasonal={committed.params.seasonal}
            frost={committed.frost}
          />
        ) : (
          <PhaseSpaceScene solution={solution} equilibria={equilibria} />
        )}
        <div
          style={{
            position: "absolute",
            top: 16,
            left: 16,
            display: "flex",
            gap: 12,
            alignItems: "center",
            flexWrap: "wrap",
            background: "rgba(255, 255, 255, 0.85)",
            padding: "8px 12px",
            borderRadius: 8,
            fontFamily: "system-ui, sans-serif",
            fontSize: 14,
          }}
        >
          <button onClick={handleToggle}>{playing ? "Pausar" : "Reproducir"}</button>
          <button onClick={handleReset}>Reiniciar</button>
          <button
            onClick={() => setView(view === "field" ? "phase" : "field")}
            style={{ fontWeight: 600 }}
          >
            {view === "field" ? "Espacio de fases" : "Campo"}
          </button>
          <span>
            Día {day.toFixed(1)} / {CAMPAIGN_DAYS} — {scenario.label}
          </span>
          <AlertBadge pest={pestNow} />
        </div>
      </div>

      {/* 2D panel: scenario presets, parameter sliders, harvest panel and charts. */}
      <div
        style={{
          width: 460,
          padding: 16,
          boxSizing: "border-box",
          overflowY: "auto",
          fontFamily: "system-ui, sans-serif",
          borderLeft: "1px solid #ddd",
          background: "#fafafa",
        }}
      >
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Escenario climático</h2>
        <select
          value={scenarioName}
          onChange={(e) => setScenarioName(e.target.value as ScenarioName)}
          style={{ width: "100%", padding: "6px 8px", fontSize: 14 }}
        >
          {SCENARIO_ORDER.map((name) => (
            <option key={name} value={name}>
              {SCENARIOS[name].label}
            </option>
          ))}
        </select>
        <p style={{ fontSize: 13, color: "#444" }}>{scenario.description}</p>

        <h3 style={{ fontSize: 15 }}>Modelo (ecuaciones diferenciales)</h3>
        <ModelEquations params={committed.params} frost={committed.frost} />

        <h3 style={{ fontSize: 15 }}>Parámetros</h3>
        <LevaPanel store={store} fill flat titleBar={false} theme={{ sizes: { controlWidth: "120px" } }} />
        <button
          onClick={() => applyScenario(store, scenarioName)}
          style={{ marginTop: 8, width: "100%", padding: "6px 8px", fontSize: 14 }}
        >
          Restablecer valores del escenario
        </button>

        <h3 style={{ fontSize: 15 }}>Cosecha y alerta</h3>
        <p style={{ fontSize: 13, margin: "4px 0" }}>
          Biomasa final B(180) = <strong>{finalB.toFixed(2)} g/planta</strong>
        </p>
        <p style={{ fontSize: 13, margin: "4px 0" }}>
          Pérdida de rendimiento frente al cultivo sin plaga (P0 = 0): <strong>{loss.toFixed(1)}%</strong>
        </p>
        <p style={{ fontSize: 12, color: "#444", margin: "4px 0" }}>
          {THRESHOLD_HINT} Precaución entre {DAMAGE_THRESHOLD_LOW} y {DAMAGE_THRESHOLD_HIGH}{" "}
          larvas/planta; brote por encima de {DAMAGE_THRESHOLD_HIGH}; extinta por debajo de 0.01.
        </p>

        <h3 style={{ fontSize: 15 }}>Plano de fases P-E</h3>
        <PhasePlane2D params={committed.params} />

        <h3 style={{ fontSize: 15 }}>Estrategias de control</h3>
        <StrategyComparison params={committed.params} frost={committed.frost} />

        <h3 style={{ fontSize: 15 }}>Comparación de escenarios climáticos</h3>
        <ScenarioComparison />

        <h3 style={{ fontSize: 15 }}>Métodos numéricos</h3>
        <NumericsComparison params={{ r: committed.params.r, K: committed.params.K, B0: committed.params.B0 }} />

        <h3 style={{ fontSize: 15 }}>Bifurcación (control químico u)</h3>
        <BifurcationDiagram
          params={{ rp: committed.params.rp, Kp: committed.params.c * committed.params.K, alpha: committed.params.alpha, beta: committed.params.beta, delta: committed.params.delta, u: committed.params.u, P0: committed.params.P0, E0: committed.params.E0 }}
          currentU={committed.params.u}
        />

        <h3 style={{ fontSize: 15 }}>Series de tiempo (B, P, E)</h3>
        <ScenarioCharts solution={solution} />
      </div>
    </div>
  );
}
