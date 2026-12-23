export const CHART_COLORS = [
  "blue",
  "amber",
  "teal",
  "violet",
  "pink",
  "green",
  "orange",
  "red",
] as const;

/** A colour of the set, "accent" for the card's own, "quiet" for grey context, or any CSS colour. */
export type ChartColor =
  (typeof CHART_COLORS)[number] | "accent" | "quiet" | (string & {});

const names = new Set<string>([...CHART_COLORS, "quiet"]);

export function paint(color: ChartColor = "accent") {
  if (color === "accent") return "var(--re-chart-accent, var(--re-chart-blue))";
  return names.has(color) ? `var(--re-chart-${color})` : color;
}

/** The colour for the item at index when it names none. */
export function colorAt(index: number, color?: ChartColor) {
  return paint(color ?? (index < 6 ? CHART_COLORS[index] : "quiet"));
}

/** A colour let down into the surface under the chart. */
export function soft(color: string, share: number) {
  return `color-mix(in oklab, ${color} ${Math.round(share)}%, var(--re-chart-surface))`;
}
