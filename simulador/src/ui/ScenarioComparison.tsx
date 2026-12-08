import { useMemo } from "react";
import { Line } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";
import { compareScenarios } from "../core/strategies";
import { SCENARIOS, type ScenarioName } from "../core/scenarios";
import { ALERT_UI } from "./AlertBadge";

const COLORS = ["#3f8f2f", "#c0392b", "#2471a3", "#8e44ad"];

function format(value: number): string {
  return value.toFixed(value >= 10 ? 1 : 2);
}

export function ScenarioComparison() {
  const rows = useMemo(() => compareScenarios(), []);
  const chart = useMemo(() => rows.map((row) => {
    const stride = Math.max(1, Math.floor(row.solution.t.length / 180));
    return { t: row.solution.t.filter((_, i) => i % stride === 0), B: row.solution.y.filter((_, i) => i % stride === 0).map(([B]) => B) };
  }), [rows]);
  const data = useMemo(() => ({
    labels: chart[0]?.t.map((day) => day.toFixed(0)) ?? [],
    datasets: rows.map((row, index) => ({ label: SCENARIOS[row.name as ScenarioName].label, data: chart[index].B, borderColor: COLORS[index], backgroundColor: COLORS[index], borderWidth: 2, pointRadius: 0 })),
  }), [chart, rows]);
  const options: ChartOptions<"line"> = useMemo(() => ({
    responsive: true,
    animation: false,
    interaction: { mode: "index", intersect: false },
    plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 9 } } } },
    scales: { x: { title: { display: true, text: "Día" }, ticks: { maxTicksLimit: 7, font: { size: 9 } } }, y: { title: { display: true, text: "B (g/planta)" }, ticks: { font: { size: 9 } } } },
  }), []);

  return <div>
    <Line data={data} options={options} />
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
      <thead><tr><th align="left">Escenario</th><th>B(180)</th><th>Pérdida</th><th>P máx.</th><th>Alerta</th></tr></thead>
      <tbody>{rows.map((row) => { const ui = ALERT_UI[row.alert]; return <tr key={row.name}>
        <td>{SCENARIOS[row.name as ScenarioName].label}</td><td align="right">{format(row.finalBiomass)}</td><td align="right">{format(row.yieldLossPercent)}%</td><td align="right">{format(row.peakPest)}</td>
        <td align="right"><span style={{ color: ui.color, background: ui.background, border: `1px solid ${ui.border}`, borderRadius: 8, padding: "2px 5px" }}>{ui.label}</span></td>
      </tr>; })}</tbody>
    </table>
  </div>;
}
