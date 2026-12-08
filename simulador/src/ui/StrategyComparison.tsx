import { useMemo } from "react";
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Line } from "react-chartjs-2";
import type { CoupledParams } from "../core/params";
import { compareStrategies, type ComparisonSummary } from "../core/strategies";
import type { FrostEvent } from "../core/events";
import { ALERT_UI } from "./AlertBadge";
import { STRATEGY_LABEL_ES } from "./labels";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

const COLORS = ["#566573", "#c0392b", "#2471a3"];

function decimate(summary: ComparisonSummary): { t: number[]; B: number[]; P: number[] } {
  const stride = Math.max(1, Math.floor(summary.solution.t.length / 180));
  const t: number[] = [];
  const B: number[] = [];
  const P: number[] = [];
  for (let i = 0; i < summary.solution.t.length; i += stride) {
    t.push(summary.solution.t[i]);
    B.push(summary.solution.y[i][0]);
    P.push(summary.solution.y[i][1]);
  }
  return { t, B, P };
}

function format(value: number): string {
  return value.toFixed(value >= 10 ? 1 : 2);
}

export function StrategyComparison({ params, frost }: { params: CoupledParams; frost: FrostEvent | null }) {
  const rows = useMemo(() => compareStrategies(params, frost), [params, frost]);
  const chart = useMemo(() => rows.map(decimate), [rows]);
  const data = useMemo(
    () => ({
      labels: chart[0]?.t.map((day) => day.toFixed(0)) ?? [],
      datasets: rows.flatMap((row, index) => [
        {
          label: `${STRATEGY_LABEL_ES[row.name]} — B`,
          data: chart[index].B,
          borderColor: COLORS[index],
          backgroundColor: COLORS[index],
          borderWidth: 2,
          pointRadius: 0,
          yAxisID: "y",
        },
        {
          label: `${STRATEGY_LABEL_ES[row.name]} — P`,
          data: chart[index].P,
          borderColor: COLORS[index],
          backgroundColor: COLORS[index],
          borderWidth: 1,
          borderDash: [4, 3],
          pointRadius: 0,
          yAxisID: "y1",
        },
      ]),
    }),
    [chart, rows],
  );
  const options: ChartOptions<"line"> = useMemo(
    () => ({
      responsive: true,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 9 } } } },
      scales: {
        x: { title: { display: true, text: "Día" }, ticks: { maxTicksLimit: 7, font: { size: 9 } } },
        y: { title: { display: true, text: "B (g/planta)" }, ticks: { font: { size: 9 } } },
        y1: { position: "right", title: { display: true, text: "P (larvas/planta)" }, grid: { drawOnChartArea: false }, ticks: { font: { size: 9 } } },
      },
    }),
    [],
  );

  return (
    <div>
      <Line data={data} options={options} />
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead><tr><th align="left">Estrategia</th><th>B(180)</th><th>Pérdida</th><th>P máx.</th><th>Alerta</th></tr></thead>
        <tbody>{rows.map((row) => {
          const ui = ALERT_UI[row.alert];
          return <tr key={row.name}>
            <td>{STRATEGY_LABEL_ES[row.name]}</td><td align="right">{format(row.finalBiomass)}</td><td align="right">{format(row.yieldLossPercent)}%</td><td align="right">{format(row.peakPest)}</td>
            <td align="right"><span style={{ color: ui.color, background: ui.background, border: `1px solid ${ui.border}`, borderRadius: 8, padding: "2px 5px" }}>{ui.label}</span></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  );
}
