/**
 * 2D time-series charts of the coupled solution: B(t), P(t), E(t) for
 * the selected scenario. Chart.js via react-chartjs-2.
 */

import { useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  type ChartOptions,
} from "chart.js";
import { Line } from "react-chartjs-2";
import type { Solution } from "../core/solvers";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

/** Cap the plotted points; the solver step is much finer than screen resolution. */
const MAX_POINTS = 240;

function decimate(solution: Solution): { t: number[]; B: number[]; P: number[]; E: number[] } {
  const stride = Math.max(1, Math.floor(solution.t.length / MAX_POINTS));
  const t: number[] = [];
  const B: number[] = [];
  const P: number[] = [];
  const E: number[] = [];
  for (let i = 0; i < solution.t.length; i += stride) {
    t.push(solution.t[i]);
    B.push(solution.y[i][0]);
    P.push(solution.y[i][1]);
    E.push(solution.y[i][2]);
  }
  return { t, B, P, E };
}

export function ScenarioCharts({ solution }: { solution: Solution }) {
  const data = useMemo(() => decimate(solution), [solution]);

  const chartData = useMemo(
    () => ({
      labels: data.t.map((d) => d.toFixed(0)),
      datasets: [
        {
          label: "B: biomasa del cultivo (g/planta)",
          data: data.B,
          borderColor: "#3f8f2f",
          backgroundColor: "#3f8f2f",
          yAxisID: "y",
          pointRadius: 0,
          borderWidth: 2,
        },
        {
          label: "P: plaga (larvas/planta)",
          data: data.P,
          borderColor: "#c0392b",
          backgroundColor: "#c0392b",
          yAxisID: "y1",
          pointRadius: 0,
          borderWidth: 2,
        },
        {
          label: "E: enemigo natural (parasitoides/planta)",
          data: data.E,
          borderColor: "#2471a3",
          backgroundColor: "#2471a3",
          yAxisID: "y1",
          pointRadius: 0,
          borderWidth: 2,
        },
      ],
    }),
    [data],
  );

  const options: ChartOptions<"line"> = useMemo(
    () => ({
      responsive: true,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } },
        tooltip: { enabled: true },
      },
      scales: {
        x: {
          title: { display: true, text: "Día" },
          ticks: { maxTicksLimit: 10, font: { size: 10 } },
        },
        y: {
          position: "left",
          title: { display: true, text: "Biomasa B (g/planta)" },
          ticks: { font: { size: 10 } },
        },
        y1: {
          position: "right",
          title: { display: true, text: "P, E (por planta)" },
          grid: { drawOnChartArea: false },
          ticks: { font: { size: 10 } },
        },
      },
    }),
    [],
  );

  return <Line data={chartData} options={options} />;
}
