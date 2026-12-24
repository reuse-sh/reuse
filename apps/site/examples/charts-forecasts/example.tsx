"use client";
import { areaChart, lineChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { days, months, seeded, series, wholeMoney } from "@/lib/chart-data";

const revenue = [
  31, 33, 32, 36, 38, 41, 40, 44, 47, 49, 52, 56, 59, 62, 65, 68,
];
const revenueLabels = [
  ...months.map((month) => `${month} 2026`),
  ...months.slice(0, 4).map((month) => `${month} 2027`),
];
const now = 11;
const spread = (side: 1 | -1) =>
  revenue.map((value, index) =>
    index < now ? null : value + side * (index - now) * 2.4,
  );
const fan = lineChart({
  label: "Revenue",
  labels: revenueLabels,
  ticks: [...months, ...months.slice(0, 4)],
  values: revenue,
  now,
  range: { low: spread(-1), high: spread(1) },
  format: (value) => `$${Math.round(value)}k`,
  axis: (value) => `$${value}k`,
  height: 200,
});

const noise = seeded(64);
const balance = series(30, (index) =>
  Math.round(100 + 34 * Math.sin(index / 4.2) + (noise() - 0.5) * 22),
);
const split = lineChart({
  label: "Tickets solved",
  labels: days("2026-11-24", 30),
  values: balance,
  goal: { value: 100, label: "Goal", split: true },
  fit: true,
});

const budget = areaChart({
  label: "Ad spending so far",
  labels: days("2026-12-01", 31),
  values: series(31, (index) => (index > 19 ? null : 90 + index * 128)),
  limit: { value: 3600, label: "Budget" },
  forecast: 3930,
  color: "orange",
  format: wholeMoney,
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        className="sm:col-span-2"
        title="Revenue"
        context="Forecast to April"
        value="$56k"
        unit="in December"
        note="$68k by April, give or take $10k"
      >
        <Chart chart={fan} />
      </ChartCard>
      <ChartCard
        title="Tickets solved"
        context="30 days"
        note={`${balance.filter((value) => value >= 100).length} of 30 days at the goal of 100`}
      >
        <Chart chart={split} />
      </ChartCard>
      <ChartCard
        title="Ad spending"
        context="December"
        note="On course to pass the budget on Dec 29"
      >
        <Chart chart={budget} />
      </ChartCard>
    </div>
  );
}
