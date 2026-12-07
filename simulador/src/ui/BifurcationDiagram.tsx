import { useMemo } from "react";
import { Chart as ChartJS, LinearScale, LineElement, PointElement, Legend, Tooltip, type ChartOptions } from "chart.js";
import { Line } from "react-chartjs-2";
import { bifurcationDiagram, criticalU } from "../core/bifurcation";
import type { PestEnemyParams } from "../core/params";

ChartJS.register(LinearScale, PointElement, LineElement, Legend, Tooltip);

const GRID = Array.from({ length: 81 }, (_, index) => index * 0.005);
const BRANCHES = ["origin", "pest only", "coexistence"] as const;

export function BifurcationDiagram({ params, currentU }: { params: PestEnemyParams; currentU: number }) {
  const result = useMemo(() => {
    const points = bifurcationDiagram(params, GRID);
    const critical = criticalU(params);
    const branchDatasets = BRANCHES.flatMap((label) => [true, false].map((stable) => ({
      label: `${label} (${stable ? "stable" : "unstable"})`,
      data: points.filter((point) => point.label === label && point.stable === stable).map((point) => ({ x: point.u, y: point.P })),
      borderColor: label === "origin" ? "#566573" : label === "pest only" ? "#c0392b" : "#2471a3",
      backgroundColor: label === "origin" ? "#566573" : label === "pest only" ? "#c0392b" : "#2471a3",
      borderDash: stable ? [] : [6, 4],
      showLine: true,
      pointRadius: 0,
      borderWidth: 2,
    })));
    const maxP = Math.max(params.Kp, ...points.map((point) => point.P));
    return { critical, maxP, datasets: [
      ...branchDatasets,
      { label: "Coexistence threshold", data: [{ x: critical.uCoexistence, y: 0 }, { x: critical.uCoexistence, y: maxP }], borderColor: "#8e44ad", borderDash: [3, 3], pointRadius: 0, borderWidth: 1 },
      { label: "Extinction threshold", data: [{ x: critical.uExtinction, y: 0 }, { x: critical.uExtinction, y: maxP }], borderColor: "#d35400", borderDash: [3, 3], pointRadius: 0, borderWidth: 1 },
      { label: "Current u", data: [{ x: currentU, y: 0 }, { x: currentU, y: maxP }], borderColor: "#111", borderDash: [2, 2], pointRadius: 0, borderWidth: 1 },
    ] };
  }, [params, currentU]);
  const options: ChartOptions<"line"> = useMemo(() => ({ responsive: true, animation: false, parsing: false, scales: { x: { type: "linear", min: 0, max: 0.4, title: { display: true, text: "Chemical control u [1/day]" } }, y: { min: 0, title: { display: true, text: "P* [larvae/plant]" } } }, plugins: { legend: { position: "bottom", labels: { font: { size: 9 }, filter: (item) => !item.text.includes("unstable") || item.text.startsWith("origin") } }, tooltip: { callbacks: { label: (context) => `${context.dataset.label}: (${Number(context.parsed.x).toFixed(3)}, ${Number(context.parsed.y).toFixed(2)})` } } } }), []);
  return <div>
    <Line data={{ datasets: result.datasets }} options={options} />
    <p style={{ fontSize: 11, color: "#555", margin: "4px 0" }}>Coexistence threshold u = {result.critical.uCoexistence.toFixed(4)}; extinction threshold u = {result.critical.uExtinction.toFixed(4)}.</p>
  </div>;
}
