"use client";
import { areaChart, barChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { months, series, week, wholeMoney } from "@/lib/chart-data";

const versions = areaChart({
  label: "Sites by version",
  labels: months,
  series: [
    {
      name: "Version 3",
      values: [0, 0, 120, 480, 900, 1500, 2100, 2700, 3300, 3700, 4100, 4500],
    },
    {
      name: "Version 2",
      values: series(12, (index) =>
        Math.round(3600 - index * 190 - (index > 3 ? (index - 3) * 60 : 0)),
      ),
    },
    {
      name: "Older",
      values: series(12, (index) => 1300 - index * 85),
      color: "quiet",
    },
  ],
  height: 200,
});

const income = [42, 45, 44, 49, 52, 51, 55, 58, 57, 61, 64, 68];
const costs = [-31, -33, -38, -34, -36, -41, -39, -38, -44, -42, -43, -45];
const flow = barChart({
  label: "Money in and out",
  labels: months,
  series: [
    { name: "In", values: income.map((value) => value * 1000), color: "green" },
    { name: "Out", values: costs.map((value) => value * 1000), color: "quiet" },
  ],
  format: wholeMoney,
});

const requests = barChart({
  label: "Requests by channel",
  labels: week,
  series: [
    { name: "Chat", values: [84, 92, 78, 96, 88, 31, 24] },
    { name: "Email", values: [52, 48, 55, 50, 43, 20, 18] },
    { name: "Forum", values: [18, 14, 22, 12, 16, 9, 7] },
  ],
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        className="sm:col-span-2"
        title="Sites by version"
        context="2026"
        note="A total that grows while its parts change"
      >
        <Chart chart={versions} legend="inline" />
      </ChartCard>
      <ChartCard
        title="Requests by channel"
        context="This week"
        note="Parts of a few separate amounts"
      >
        <Chart chart={requests} legend="inline" />
      </ChartCard>
      <ChartCard
        title="Money in and out"
        context="2026"
        note="Two sides of one balance"
      >
        <Chart chart={flow} legend="inline" />
      </ChartCard>
    </div>
  );
}
