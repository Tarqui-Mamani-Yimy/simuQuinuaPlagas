import { useMemo, useState } from "react";
import { Chart as ChartJS, CategoryScale, LinearScale, LogarithmicScale, LineElement, PointElement, Legend, Tooltip, type ChartOptions } from "chart.js";
import { Line } from "react-chartjs-2";
import { errorVsStep, methodCurves, observedOrder } from "../core/numerics";
import type { LogisticExactParams } from "../core/analytic";

ChartJS.register(CategoryScale, LinearScale, LogarithmicScale, PointElement, LineElement, Legend, Tooltip);

const STEP_OPTIONS = [10, 5, 2, 1];

function series(solution: { t: number[]; y: number[][] }) {
  return solution.t.map((t, index) => ({ x: t, y: solution.y[index][0] }));
}

export function NumericsComparison({ params }: { params: LogisticExactParams }) {
  const [selectedH, setSelectedH] = useState(2);
  const errors = useMemo(() => errorVsStep(params, [8, 4, 2, 1, 0.5, 0.25]), [params]);
  const eulerOrder = useMemo(() => observedOrder(errors.map((row) => row.h), errors.map((row) => row.eulerError)), [errors]);
  const rk4Order = useMemo(() => observedOrder(errors.map((row) => row.h), errors.map((row) => row.rk4Error)), [errors]);
  const curves = useMemo(() => methodCurves(params, selectedH), [params, selectedH]);
  const errorData = useMemo(() => ({
    datasets: [
      { label: `Euler (orden ${eulerOrder.toFixed(2)})`, data: errors.map((row) => ({ x: row.h, y: row.eulerError })), borderColor: "#c0392b", backgroundColor: "#c0392b", showLine: true, pointRadius: 3 },
      { label: `RK4 (orden ${rk4Order.toFixed(2)})`, data: errors.map((row) => ({ x: row.h, y: row.rk4Error })), borderColor: "#2471a3", backgroundColor: "#2471a3", showLine: true, pointRadius: 3 },
    ],
  }), [errors, eulerOrder, rk4Order]);
  const errorOptions: ChartOptions<"line"> = useMemo(() => ({ responsive: true, animation: false, parsing: false, scales: { x: { type: "logarithmic", title: { display: true, text: "Paso h [días]" } }, y: { type: "logarithmic", title: { display: true, text: "Error absoluto máximo" } } }, plugins: { legend: { position: "bottom", labels: { font: { size: 10 } } } } }), []);
  const curveData = useMemo(() => ({
    datasets: [
      { label: "Euler", data: series(curves.euler), borderColor: "#c0392b", pointRadius: 0, borderWidth: 1.5 },
      { label: "RK4", data: series(curves.rk4), borderColor: "#2471a3", pointRadius: 0, borderWidth: 1.5 },
      { label: "Exacta", data: curves.rk4.t.map((t, index) => ({ x: t, y: curves.exact[index] })), borderColor: "#222", borderDash: [4, 3], pointRadius: 0, borderWidth: 1.5 },
    ],
  }), [curves]);
  const curveOptions: ChartOptions<"line"> = useMemo(() => ({ responsive: true, animation: false, parsing: false, scales: { x: { type: "linear", title: { display: true, text: "Día" } }, y: { title: { display: true, text: "B (g/planta)" } } }, plugins: { legend: { position: "bottom", labels: { font: { size: 10 } } } } }), []);

  return <div>
    <Line data={errorData} options={errorOptions} />
    <label style={{ display: "block", margin: "8px 0 4px", fontSize: 12 }}>Paso h superpuesto: {" "}
      <select value={selectedH} onChange={(event) => setSelectedH(Number(event.target.value))}>
        {STEP_OPTIONS.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
    </label>
    <Line data={curveData} options={curveOptions} />
  </div>;
}
