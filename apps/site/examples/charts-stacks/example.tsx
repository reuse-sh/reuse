"use client";
import { areaChart, barChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { ChartCase } from "@/components/chart-case";
import { ChartIcon } from "@/components/chart-icons";
import {
  amount,
  longDays,
  months,
  peakOf,
  percent,
  series,
  sum,
  week,
  wholeMoney,
} from "@/lib/chart-data";

const newest = [0, 0, 120, 480, 900, 1500, 2100, 2700, 3300, 3700, 4100, 4500];
const second = series(12, (index) =>
  Math.round(3600 - index * 190 - (index > 3 ? (index - 3) * 60 : 0)),
);
const older = series(12, (index) => 1300 - index * 85);
const versions = areaChart({
  label: "Sites by version",
  labels: months,
  series: [
    { name: "Version 3", values: newest },
    { name: "Version 2", values: second },
    { name: "Older", values: older, color: "quiet" },
  ],
  height: 200,
});
const sites = newest[11] + second[11] + older[11];

const income = [42, 45, 44, 49, 52, 51, 55, 58, 57, 61, 64, 68].map(
  (value) => value * 1000,
);
const costs = [31, 33, 38, 34, 36, 41, 39, 38, 44, 42, 43, 45].map(
  (value) => value * -1000,
);
const flow = barChart({
  label: "Money in and out",
  labels: months,
  series: [
    { name: "In", values: income, color: "green" },
    { name: "Out", values: costs, color: "quiet" },
  ],
  format: wholeMoney,
});

const channels = [
  { name: "Chat", values: [84, 92, 78, 96, 88, 31, 24] },
  { name: "Email", values: [52, 48, 55, 50, 43, 20, 18] },
  { name: "Forum", values: [18, 14, 22, 12, 16, 9, 7] },
];
const requests = barChart({
  label: "Requests by channel",
  labels: week,
  series: channels,
});
const daily = week.map((_, day) =>
  sum(channels.map((item) => item.values[day])),
);

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-x-4 gap-y-6 sm:grid-cols-2">
      <ChartCase
        className="sm:col-span-2"
        name="Stacked area"
        use="A total that grows while its parts change places"
      >
        <ChartCard
          icon={<ChartIcon name="code" />}
          title="Sites by version"
          context="2026"
          value={percent((newest[11] / sites) * 100)}
          unit="run version 3"
          note={`${amount(newest[11])} of ${amount(sites)} sites, nine months after its release`}
        >
          <Chart chart={versions} legend="inline" />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Stacked bars"
        use="Separate amounts, each with its parts"
      >
        <ChartCard
          icon={<ChartIcon name="chat" />}
          title="Requests"
          context="This week"
          value={amount(sum(daily))}
          note={`Busiest on ${longDays[peakOf(daily)]}, with ${Math.max(...daily)}`}
        >
          <Chart chart={requests} legend="inline" />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Bars on both sides of zero"
        use="Money or people coming in and going out"
      >
        <ChartCard
          icon={<ChartIcon name="coin" />}
          color="green"
          title="Money in and out"
          context="2026"
          value={wholeMoney(sum(income) + sum(costs))}
          unit="kept"
          note={`${wholeMoney(sum(income))} in, ${wholeMoney(-sum(costs))} out`}
        >
          <Chart chart={flow} legend="inline" />
        </ChartCard>
      </ChartCase>
    </div>
  );
}
