"use client";
import {
  barChart,
  calendarChart,
  donutChart,
  goalChart,
  lineChart,
  sparkline,
} from "@reuse-sh/charts";
import { Chart, ChartCard, ChartGroup } from "@reuse-sh/charts/react";
import { days, seeded, series, sum, times, wholeMoney } from "@/lib/chart-data";

const sales = series(31, (index) =>
  Math.round(3100 * Math.max(0, Math.sin((index / 30) * Math.PI)) ** 1.35),
);
const clock = times(6, 31, 30);
const _peak = Math.max(...sales);
const salesChart = lineChart({
  label: "Sales",
  labels: clock,
  values: sales,
  now: 23,
  peak: true,
  height: 180,
  format: wholeMoney,
});

const channel = (seed: number, busy: number, quiet: number) => {
  const next = seeded(seed);
  // December 10 is a Thursday, so days 2 and 3 of each seven are the weekend.
  return series(14, (index) =>
    Math.round(
      ([2, 3].includes(index % 7) ? quiet : busy) * (0.8 + next() * 0.4),
    ),
  );
};
const requests = [
  { name: "Chat", values: channel(3, 88, 30) },
  { name: "Email", values: channel(8, 50, 20) },
  { name: "Forum", values: channel(21, 16, 8) },
];
const requestsChart = barChart({
  label: "Requests",
  labels: days("2026-12-10", 14),
  series: requests,
  height: 168,
});

const plans = [
  { name: "Personal", value: 612 },
  { name: "Business", value: 341 },
  { name: "Agency", value: 187 },
];
const plansChart = donutChart({ label: "Licenses", items: plans });

const goalsChart = goalChart({
  label: "Done",
  items: [
    { name: "Help articles", value: 18, goal: 24, color: "teal" },
    { name: "Translations", value: 7, goal: 12, color: "violet" },
    { name: "Themes", value: 5, goal: 5, color: "green" },
  ],
});

const noise = seeded(12);
// September 1 is a Tuesday, so days 4 and 5 of each seven are the weekend.
const closed = series(114, (index) =>
  noise() < ([4, 5].includes(index % 7) ? 0.25 : 0.72)
    ? Math.ceil(noise() ** 2 * (5 + index / 14))
    : 0,
);
const closedChart = calendarChart({
  label: "Issues closed",
  from: "2026-09-01",
  values: closed,
});

const month = days("2026-11-24", 30);
const trend = (seed: number, from: number, to: number) => {
  const next = seeded(seed);
  return series(
    30,
    (index) => from + ((to - from) * index) / 29 + (next() - 0.5) * from * 0.3,
  ).map((value) => Math.round(value));
};
const visitors = trend(9, 640, 910);
const replies = trend(14, 88, 71);
const signUps = trend(27, 22, 34);

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        className="sm:col-span-2"
        color="amber"
        title="Sales today"
        value={wholeMoney(sum(sales.slice(0, 24)))}
        delta={{ value: "12%", trend: "up" }}
      >
        <Chart chart={salesChart} />
      </ChartCard>
      <ChartCard
        title="Requests"
        value={sum(requests.map((item) => sum(item.values))).toLocaleString(
          "en-US",
        )}
        delta={{ value: "6%", trend: "down", tone: "good" }}
      >
        <Chart chart={requestsChart} legend="inline" />
      </ChartCard>
      <ChartCard title="Licenses">
        <Chart chart={plansChart} legend="rows" />
      </ChartCard>
      <ChartGroup className="sm:col-span-2">
        {(
          [
            ["Visitors", visitors, "blue", "18%", "up"],
            ["Replies", replies, "orange", "9%", "down"],
            ["Sign-ups", signUps, "teal", "24%", "up"],
          ] as const
        ).map(([title, values, color, change, way]) => (
          <ChartCard
            key={title}
            layout="edge"
            title={title}
            color={color}
            value={sum(values).toLocaleString("en-US")}
            delta={{ value: change, trend: way }}
          >
            <Chart
              group="overview"
              chart={sparkline({
                label: title,
                labels: month,
                values,
                color,
                edge: true,
              })}
            />
          </ChartCard>
        ))}
      </ChartGroup>
      <ChartCard color="teal" title="This quarter">
        <Chart chart={goalsChart} />
      </ChartCard>
      <ChartCard
        color="green"
        title="Issues closed"
        value={String(sum(closed))}
      >
        <Chart chart={closedChart} />
      </ChartCard>
    </div>
  );
}
