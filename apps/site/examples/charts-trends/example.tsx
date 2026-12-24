"use client";
import { barChart, lineChart, rankChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { ChartCase } from "@/components/chart-case";
import {
  amount,
  days,
  months,
  percent,
  seeded,
  series,
  sum,
} from "@/lib/chart-data";

const walk = (seed: number, count: number, from: number, step: number) => {
  const next = seeded(seed);
  let value = from;
  return series(count, () => {
    value = Math.max(2, value + (next() - 0.42) * step);
    return Math.round(value);
  });
};
const drift = (seed: number, from: number, to: number, swing: number) => {
  const next = seeded(seed);
  return series(23, (index) =>
    Math.round(from + ((to - from) * index) / 22 + (next() - 0.5) * swing),
  );
};

const month = days("2026-11-24", 30);
const visits = walk(99, 30, 520, 150);
const visitors = lineChart({
  label: "Visitors",
  labels: month,
  values: visits,
  peak: true,
  format: amount,
});

const people = walk(4, 30, 24, 16);
const signUps = barChart({
  label: "Sign-ups",
  labels: month,
  values: people,
  form: "dot",
  unit: 3,
  color: "teal",
  highlight: "none",
});

const calls = walk(71, 84, 300, 130);
const requests = barChart({
  label: "Requests",
  labels: days("2026-10-01", 84),
  values: calls,
  form: "stroke",
  color: "violet",
  highlight: "none",
});

const search = drift(8, 330, 470, 70);
const direct = drift(21, 260, 275, 60);
const email = drift(33, 90, 120, 50);
const channels = lineChart({
  label: "Visits by channel",
  labels: days("2026-12-01", 23),
  series: [
    { name: "Search", values: search },
    { name: "Direct", values: direct },
    { name: "Email", values: email },
  ],
});

const team = series(12, (index) => 92 - index * 0.7);
const free = series(12, (index) => 81 - index * 3 + (index % 2) * 2);
const plans = lineChart({
  label: "Retention by plan",
  labels: months,
  series: [
    { name: "Team", values: team, color: "blue" },
    {
      name: "Personal",
      values: series(12, (index) => 88 - index * 2.1 + (index % 3)),
      color: "var(--re-chart-muted)",
    },
    { name: "Free", values: free, color: "quiet" },
  ],
  fit: true,
  format: percent,
  axis: percent,
});

const pages = rankChart({
  label: "Most read articles",
  labels: ["Aug", "Sep", "Oct", "Nov", "Dec"],
  series: [
    { name: "Installation", values: [90, 88, 84, 80, 78] },
    { name: "Billing", values: [40, 52, 66, 82, 91], color: "blue" },
    { name: "Templates", values: [71, 60, 58, 49, 44] },
    { name: "Shortcuts", values: [62, 66, 70, 64, 60] },
    { name: "Exports", values: [30, 31, 45, 55, 63], color: "orange" },
  ],
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-x-4 gap-y-6 sm:grid-cols-2">
      <ChartCase
        className="sm:col-span-2"
        name="Line"
        use="One value over time, with its best day named"
      >
        <ChartCard title="Visitors" value={amount(sum(visits))}>
          <Chart chart={visitors} />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Bars as dots"
        use="People or things, which are counted rather than measured"
      >
        <ChartCard
          color="teal"
          title="Sign-ups"
          context="1 dot is 3 people"
          value={amount(sum(people))}
          unit="in 30 days"
        >
          <Chart chart={signUps} />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Bars as strokes"
        use="Forty amounts or more, where bars would run together"
      >
        <ChartCard
          color="violet"
          title="API requests"
          value={amount(sum(calls))}
        >
          <Chart chart={requests} />
        </ChartCard>
      </ChartCase>
      <ChartCase
        className="sm:col-span-2"
        name="Several lines"
        use="Two to four values to compare over time"
      >
        <ChartCard
          title="Visits by channel"
          value={amount(search[22] + direct[22] + email[22])}
          unit="on Dec 23"
        >
          <Chart chart={channels} legend="inline" />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="One line against the rest"
        use="One value to follow, with the others in grey for scale"
      >
        <ChartCard
          title="Retention by plan"
          value={percent(team[11])}
          unit="of teams stay"
        >
          <Chart chart={plans} legend="inline" />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Places"
        use="Who leads and who overtook whom, when the size of the gap is not the point"
      >
        <ChartCard title="Most read articles">
          <Chart chart={pages} />
        </ChartCard>
      </ChartCase>
    </div>
  );
}
