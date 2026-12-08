import { useMemo } from "react";
import type { CoupledParams, PestEnemyParams } from "../core/params";
import {
  directionField,
  phase2Equilibria,
  trajectories,
  type Point2,
  type Window2,
} from "../core/phasePlane";
import { EQUILIBRIUM_KIND_ES, EQUILIBRIUM_LABEL_ES } from "./labels";

interface PhasePlane2DProps {
  params: CoupledParams;
}

const SVG_WIDTH = 428;
const SVG_HEIGHT = 300;
const PLOT = { left: 52, right: 416, top: 16, bottom: 244 };

function formatNumber(value: number): string {
  if (Math.abs(value) < 0.005) return "0";
  if (Math.abs(value) >= 100) return value.toFixed(0);
  if (Math.abs(value) >= 10) return value.toFixed(1);
  return value.toFixed(2);
}

function formatEigenvalue(re: number, im: number): string {
  if (Math.abs(im) < 1e-9) return formatNumber(re);
  const sign = im >= 0 ? "+" : "−";
  return `${formatNumber(re)} ${sign} ${formatNumber(Math.abs(im))}i`;
}

function niceTicks(min: number, max: number, count = 5): number[] {
  const step = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(step));
  const scaled = step / power;
  const niceStep = (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10) * power;
  const first = Math.ceil(min / niceStep) * niceStep;
  const ticks: number[] = [];
  for (let value = first; value <= max + niceStep * 0.1; value += niceStep) {
    ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

export function PhasePlane2D({ params }: PhasePlane2DProps) {
  const phase = useMemo(() => {
    const Kp = params.c * params.K;
    const pMax = Math.max(1, 1.1 * Kp);
    const coexistence = params.delta / (params.beta * params.alpha);
    const eStar = (params.rp * (1 - coexistence / Kp) - params.u) / params.alpha;
    const equilibriumE = [params.E0, Number.isFinite(eStar) ? eStar : 0];
    const eMax = Math.max(1, 1.5 * Math.max(params.E0, ...equilibriumE));

    const window: Window2 = { pMin: 0, pMax, eMin: 0, eMax, n: 12 };
    const phaseParams: PestEnemyParams = {
      rp: params.rp,
      Kp,
      alpha: params.alpha,
      beta: params.beta,
      delta: params.delta,
      u: params.u,
      P0: params.P0,
      E0: params.E0,
    };

    const arrows = directionField(phaseParams, window);
    const equilibria = phase2Equilibria(phaseParams);

    const starts: Point2[] = [
      [P0Fraction(pMax, 0.08), E0Fraction(eMax, 0.08)],
      [P0Fraction(pMax, 0.25), E0Fraction(eMax, 0.35)],
      [P0Fraction(pMax, 0.55), E0Fraction(eMax, 0.12)],
      [P0Fraction(pMax, 0.75), E0Fraction(eMax, 0.55)],
      [P0Fraction(pMax, 0.38), E0Fraction(eMax, 0.75)],
      [P0Fraction(pMax, 0.92), E0Fraction(eMax, 0.25)],
    ];
    const paths = trajectories(phaseParams, starts, 0.5, 400);

    return { window, arrows, equilibria, paths };
  }, [params]);

  const { window, arrows, equilibria, paths } = phase;
  const pRange = window.pMax - window.pMin;
  const eRange = window.eMax - window.eMin;
  const plotWidth = PLOT.right - PLOT.left;
  const plotHeight = PLOT.bottom - PLOT.top;
  const sx = (P: number) => PLOT.left + ((P - window.pMin) / pRange) * plotWidth;
  const sy = (E: number) => PLOT.bottom - ((E - window.eMin) / eRange) * plotHeight;

  const pTicks = niceTicks(window.pMin, window.pMax);
  const eTicks = niceTicks(window.eMin, window.eMax);

  return (
    <div>
      <svg
        width="100%"
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        role="img"
        aria-label="Plano de fases plaga-enemigo natural"
        style={{ display: "block", background: "#fff", border: "1px solid #ddd", borderRadius: 6 }}
      >
        <rect x={PLOT.left} y={PLOT.top} width={plotWidth} height={plotHeight} fill="#fff" />

        {pTicks.map((tick) => (
          <g key={`p-${tick}`}>
            <line
              x1={sx(tick)} y1={PLOT.top} x2={sx(tick)} y2={PLOT.bottom}
              stroke="#eee" strokeWidth="1"
            />
            <line x1={sx(tick)} y1={PLOT.bottom} x2={sx(tick)} y2={PLOT.bottom + 5} stroke="#777" />
            <text x={sx(tick)} y={PLOT.bottom + 17} textAnchor="middle" fontSize="9" fill="#555">
              {formatNumber(tick)}
            </text>
          </g>
        ))}
        {eTicks.map((tick) => (
          <g key={`e-${tick}`}>
            <line
              x1={PLOT.left} y1={sy(tick)} x2={PLOT.right} y2={sy(tick)}
              stroke="#eee" strokeWidth="1"
            />
            <line x1={PLOT.left - 5} y1={sy(tick)} x2={PLOT.left} y2={sy(tick)} stroke="#777" />
            <text x={PLOT.left - 8} y={sy(tick) + 3} textAnchor="end" fontSize="9" fill="#555">
              {formatNumber(tick)}
            </text>
          </g>
        ))}

        <line x1={PLOT.left} y1={PLOT.bottom} x2={PLOT.right} y2={PLOT.bottom} stroke="#777" />
        <line x1={PLOT.left} y1={PLOT.top} x2={PLOT.left} y2={PLOT.bottom} stroke="#777" />

        {arrows.map((arrow, index) => {
          const x = sx(arrow.P);
          const y = sy(arrow.E);
          const scale = 7;
          const dx = arrow.dP * scale;
          const dy = -arrow.dE * scale;
          const length = Math.hypot(dx, dy);
          if (length < 0.01) return null;
          const angle = Math.atan2(dy, dx);
          const head = 2.8;
          return (
            <g key={index} stroke="#9aa3ad" strokeWidth="1" opacity="0.72">
              <line x1={x - dx / 2} y1={y - dy / 2} x2={x + dx / 2} y2={y + dy / 2} />
              <line
                x1={x + dx / 2}
                y1={y + dy / 2}
                x2={x + dx / 2 - head * Math.cos(angle - Math.PI / 6)}
                y2={y + dy / 2 - head * Math.sin(angle - Math.PI / 6)}
              />
              <line
                x1={x + dx / 2}
                y1={y + dy / 2}
                x2={x + dx / 2 - head * Math.cos(angle + Math.PI / 6)}
                y2={y + dy / 2 - head * Math.sin(angle + Math.PI / 6)}
              />
            </g>
          );
        })}

        {paths.map((path, index) => {
          const points = path
            .filter(([, E]) => E >= window.eMin && E <= window.eMax)
            .filter(([P]) => P >= window.pMin && P <= window.pMax)
            .map(([P, E]) => `${sx(P).toFixed(2)},${sy(E).toFixed(2)}`)
            .join(" ");
          return (
            <polyline
              key={index}
              points={points}
              fill="none"
              stroke="#7d5ba6"
              strokeWidth="1.35"
              opacity="0.78"
            />
          );
        })}

        {equilibria.map((equilibrium) => {
          const [P, E] = equilibrium.point;
          return (
            <g key={equilibrium.label}>
              <circle
                cx={sx(P)}
                cy={sy(E)}
                r="5"
                fill={equilibrium.stable ? "#176b3a" : "#fff"}
                stroke="#176b3a"
                strokeWidth="2"
              />
            </g>
          );
        })}

        <text x={(PLOT.left + PLOT.right) / 2} y="276" textAnchor="middle" fontSize="11" fill="#222">
          P [larvas/planta]
        </text>
        <text
          x="13"
          y={(PLOT.top + PLOT.bottom) / 2}
          textAnchor="middle"
          fontSize="11"
          fill="#222"
          transform={`rotate(-90 13 ${(PLOT.top + PLOT.bottom) / 2})`}
        >
          E [parasitoides/planta]
        </text>
      </svg>

      <div style={{ display: "grid", gap: 5, marginTop: 8, fontSize: 12 }}>
        {equilibria.map((equilibrium) => (
          <div key={equilibrium.label} style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span
              aria-hidden="true"
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                border: "2px solid #176b3a",
                background: equilibrium.stable ? "#176b3a" : "#fff",
                flex: "0 0 auto",
              }}
            />
            <span>
              <strong>{EQUILIBRIUM_LABEL_ES[equilibrium.label]}</strong> ({formatNumber(equilibrium.point[0])}, {formatNumber(equilibrium.point[1])}) — {EQUILIBRIUM_KIND_ES[equilibrium.kind]}; λ = {formatEigenvalue(equilibrium.eigenvalues[0].re, equilibrium.eigenvalues[0].im)}, {formatEigenvalue(equilibrium.eigenvalues[1].re, equilibrium.eigenvalues[1].im)}
            </span>
          </div>
        ))}
        <div style={{ color: "#555", fontSize: 11 }}>
          Relleno = estable · vacío = inestable
        </div>
      </div>
    </div>
  );
}

function P0Fraction(max: number, fraction: number): number {
  return max * fraction;
}

function E0Fraction(max: number, fraction: number): number {
  return max * fraction;
}
