import { describe, expect, it } from "vitest";
import { Chart } from "chart.js";
import "./NumericsComparison";
import "./BifurcationDiagram";
import "./ScenarioCharts";
import "./StrategyComparison";
import "./ScenarioComparison";

describe("Chart.js registrations", () => {
  // An unregistered scale throws at render time and blanks the whole app.
  it.each(["linear", "logarithmic", "category"])("registers the %s scale", (scale) => {
    expect(() => Chart.registry.getScale(scale)).not.toThrow();
  });
});
