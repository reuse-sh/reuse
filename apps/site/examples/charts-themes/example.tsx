"use client";
import { barChart, donutChart, sparkline } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import type { CSSProperties } from "react";
import {
  amount,
  days,
  seeded,
  series,
  sum,
  week,
  weekLetters,
} from "@/lib/chart-data";

const next = seeded(29);
const visits = series(23, (index) =>
  Math.round(300 + index * 14 + next() * 220),
);
const visitors = sparkline({
  label: "Visitors",
  labels: days("2026-12-01", 23),
  values: visits,
  edge: true,
  height: 84,
});
const orders = barChart({
  label: "Orders",
  labels: week,
  ticks: weekLetters,
  values: [32, 41, 38, 52, 47, 29, 44],
});
const plans = donutChart({
  label: "Licenses",
  height: 132,
  items: [
    { name: "Personal", value: 612 },
    { name: "Business", value: 341 },
    { name: "Agency", value: 187 },
  ],
});
const brand = {
  "--re-chart-blue": "#0f766e",
  "--re-chart-orange": "#b45309",
  "--re-chart-teal": "#7c8b2f",
  "--re-chart-surface": "#fbf8f1",
  "--re-chart-edge": "#ebe4d5",
  "--re-chart-track": "#efe9dc",
} as CSSProperties;

const themes = [
  { name: "Light", theme: undefined, style: undefined },
  { name: "Dark", theme: "dark", style: undefined },
  { name: "Your colors", theme: undefined, style: brand },
];

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-3">
      {themes.map(({ name, theme, style }) => (
        <div
          key={name}
          className="grid min-w-0 content-start gap-4"
          data-re-theme={theme}
          style={style}
        >
          <ChartCard
            layout="edge"
            title={name}
            value={amount(sum(visits))}
            delta={{ value: "9%", trend: "up" }}
          >
            <Chart chart={visitors} />
          </ChartCard>
          <ChartCard title="Orders">
            <Chart chart={orders} />
          </ChartCard>
          <ChartCard title="Licenses">
            <Chart chart={plans} legend="inline" />
          </ChartCard>
        </div>
      ))}
    </div>
  );
}
