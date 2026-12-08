/**
 * Small colored badge for the pest threshold alert. Colors and labels
 * live here (UI presentation); the status logic itself is the pure
 * alertStatus() in core/alert.ts.
 */

import { alertStatus, DAMAGE_THRESHOLD_HIGH, DAMAGE_THRESHOLD_LOW } from "../core/alert";

interface AlertUi {
  label: string;
  color: string;
  background: string;
  border: string;
}

export const ALERT_UI: Record<ReturnType<typeof alertStatus>, AlertUi> = {
  controlled: { label: "Controlada", color: "#1b5e20", background: "#c8e6c9", border: "#66bb6a" },
  warning: { label: "Precaución", color: "#7a5900", background: "#fff3c4", border: "#e6b800" },
  outbreak: { label: "Brote", color: "#b71c1c", background: "#ffcdd2", border: "#e57373" },
  extinct: { label: "Extinta", color: "#424242", background: "#eeeeee", border: "#bdbdbd" },
};

/** Threshold hint shown next to the badge (numbers from core constants). */
export const THRESHOLD_HINT = `Umbral de daño: ${DAMAGE_THRESHOLD_LOW}-${DAMAGE_THRESHOLD_HIGH} larvas/planta (Saravia et al. 2014).`;

export function AlertBadge({ pest }: { pest: number }) {
  const status = alertStatus(pest);
  const ui = ALERT_UI[status];
  return (
    <span
      style={{
        display: "inline-block",
        padding: "3px 10px",
        borderRadius: 12,
        fontWeight: 600,
        fontSize: 13,
        color: ui.color,
        background: ui.background,
        border: `1px solid ${ui.border}`,
      }}
    >
      {ui.label} — P = {pest.toFixed(2)} larvas/planta
    </span>
  );
}
