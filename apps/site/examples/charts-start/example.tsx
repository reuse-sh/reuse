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
import { ChartIcon } from "@/components/chart-icons";
import {
  days,
  seeded,
  series,
  sum,
  times,
  week,
  wholeMoney,
} from "@/lib/chart-data";

const sales = series(31, (index) =>
  Math.round(3100 * Math.max(0, Math.sin((index / 30) * Math.PI)) ** 1.35),
);
const clock = times(6, 31, 30);
const peak = Math.max(...sales);
const salesChart = lineChart({
  label: "Sales",
  labels: clock,
  values: sales,
  now: 23,
  peak: true,
  height: 128,
  format: wholeMoney,
});

const requests = [
  { name: "Chat", values: [84, 92, 78, 96, 88, 31, 24] },
  { name: "Email", values: [52, 48, 55, 50, 43, 20, 18] },
  { name: "Forum", values: [18, 14, 22, 12, 16, 9, 7] },
];
const requestsChart = barChart({
  label: "Requests",
  labels: week,
  series: requests,
  height: 150,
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
        layout="side"
        icon={<ChartIcon name="coin" />}
        color="amber"
        title="Sales today"
        context="Per half hour"
        value={wholeMoney(sum(sales.slice(0, 24)))}
        delta={{ value: "12%", trend: "up" }}
        note={`Best half hour: ${clock[sales.indexOf(peak)]}, with ${wholeMoney(peak)}`}
      >
        <Chart chart={salesChart} />
      </ChartCard>
      <ChartCard
        icon={<ChartIcon name="chat" />}
        title="Requests"
        context="This week"
        value={String(sum(requests.map((item) => sum(item.values))))}
        note="Quieter on the weekend, as usual"
      >
        <Chart chart={requestsChart} legend="inline" />
      </ChartCard>
      <ChartCard
        icon={<ChartIcon name="bars" />}
        title="Licenses by plan"
        context="Active"
      >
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
                height: 36,
              })}
            />
          </ChartCard>
        ))}
      </ChartGroup>
      <ChartCard
        icon={<ChartIcon name="target" />}
        color="teal"
        title="This quarter"
        value="1"
        unit="of 3 goals met"
        note="Six more help articles close the next one"
      >
        <Chart chart={goalsChart} />
      </ChartCard>
      <ChartCard
        icon={<ChartIcon name="code" />}
        color="green"
        title="Issues closed"
        value={String(sum(closed))}
        unit="since September"
      >
        <Chart chart={closedChart} legend="inline" />
      </ChartCard>
    </div>
  );
}
