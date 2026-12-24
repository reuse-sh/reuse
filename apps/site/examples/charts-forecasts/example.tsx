"use client";
import { areaChart, lineChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { ChartCase } from "@/components/chart-case";
import { ChartIcon } from "@/components/chart-icons";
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
  axis: (value) => (value ? `$${value}k` : "$0"),
  height: 200,
});

const noise = seeded(64);
const balance = series(30, (index) =>
  Math.round(100 + 34 * Math.sin(index / 4.2) + (noise() - 0.5) * 22),
);
const month = days("2026-11-24", 30);
const short = balance.findIndex((value, index) => index > 0 && value < 100);
const split = lineChart({
  label: "Tickets solved",
  labels: month,
  values: balance,
  goal: { value: 100, label: "Goal", split: true },
  fit: true,
});

const december = days("2026-12-01", 31);
const allowed = 3600;
const byNewYear = 3930;
const spent = 90 + 19 * 128;
// The forecast is a straight line from today to the end of the month.
const passes = 19 + Math.ceil((11 * (allowed - spent)) / (byNewYear - spent));
const budget = areaChart({
  label: "Ad spending so far",
  labels: december,
  values: series(31, (index) => (index > 19 ? null : 90 + index * 128)),
  limit: { value: allowed, label: "Budget" },
  forecast: byNewYear,
  color: "orange",
  format: wholeMoney,
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-x-4 gap-y-6 sm:grid-cols-2">
      <ChartCase
        className="sm:col-span-2"
        name="Line with a forecast"
        use="Where a value is heading, and how far that may be off"
      >
        <ChartCard
          icon={<ChartIcon name="coin" />}
          title="Revenue"
          context="Forecast to April"
          value="$56k"
          unit="in December"
          note="$68k by April, give or take $10k"
        >
          <Chart chart={fan} />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Line split by a goal"
        use="Which days were above the goal and which below"
      >
        <ChartCard
          icon={<ChartIcon name="target" />}
          color="green"
          title="Tickets solved"
          context="30 days"
          value={String(balance.filter((value) => value >= 100).length)}
          unit="of 30 days at the goal"
          note={`Below it from ${month[short]} to ${month[balance.findIndex((value, index) => index > short && value >= 100) - 1]}`}
        >
          <Chart chart={split} />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Limit"
        use="Whether spending stays within its budget until the period ends"
      >
        <ChartCard
          icon={<ChartIcon name="bars" />}
          color="orange"
          title="Ad spending"
          context="December"
          value={wholeMoney(spent)}
          unit={`of ${wholeMoney(allowed)}`}
          note={`On course to pass the budget on ${december[passes]}`}
        >
          <Chart chart={budget} />
        </ChartCard>
      </ChartCase>
    </div>
  );
}
