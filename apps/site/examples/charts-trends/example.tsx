"use client";
import { barChart, lineChart, rankChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { days, months, percent, seeded, series } from "@/lib/chart-data";

const walk = (seed: number, count: number, from: number, step: number) => {
  const next = seeded(seed);
  let value = from;
  return series(count, () => {
    value = Math.max(2, value + (next() - 0.42) * step);
    return Math.round(value);
  });
};

const visitors = lineChart({
  label: "Visitors",
  labels: days("2026-11-24", 30),
  values: walk(12, 30, 820, 260),
  peak: true,
});

const dotted = barChart({
  label: "Sign-ups",
  labels: days("2026-11-24", 30),
  values: walk(4, 30, 24, 16),
  form: "dot",
  color: "teal",
  highlight: "none",
});

const strokes = barChart({
  label: "Requests",
  labels: days("2026-10-01", 84),
  values: walk(71, 84, 300, 130),
  form: "stroke",
  color: "violet",
  highlight: "none",
});

const channels = lineChart({
  label: "Visits by channel",
  labels: days("2026-12-01", 23),
  series: [
    { name: "Search", values: walk(8, 23, 420, 90) },
    { name: "Direct", values: walk(21, 23, 260, 60) },
    { name: "Email", values: walk(33, 23, 90, 50) },
  ],
});

const plans = lineChart({
  label: "Retention by plan",
  labels: months,
  series: [
    { name: "Team", values: series(12, (i) => 92 - i * 0.7), color: "blue" },
    {
      name: "Other plans",
      values: series(12, (i) => 88 - i * 2.1 + (i % 3)),
      color: "quiet",
    },
    {
      name: "Free",
      values: series(12, (i) => 81 - i * 3 + (i % 2) * 2),
      color: "quiet",
    },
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
    { name: "Exports", values: [30, 31, 45, 55, 63], color: "amber" },
  ],
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        className="sm:col-span-2"
        title="Visitors"
        context="30 days"
        note="One value that changes over time"
      >
        <Chart chart={visitors} />
      </ChartCard>
      <ChartCard
        title="Sign-ups"
        context="One dot, a few people"
        note="Amounts of people or things"
      >
        <Chart chart={dotted} />
      </ChartCard>
      <ChartCard
        title="Requests"
        context="12 weeks"
        note="More points than bars have room for"
      >
        <Chart chart={strokes} />
      </ChartCard>
      <ChartCard
        className="sm:col-span-2"
        title="Visits by channel"
        context="December"
        note="Two to four series to compare"
      >
        <Chart chart={channels} legend="inline" />
      </ChartCard>
      <ChartCard
        title="Retention by plan"
        context="2026"
        note="One series against quiet context"
      >
        <Chart chart={plans} legend="inline" />
      </ChartCard>
      <ChartCard
        title="Most read articles"
        context="5 months"
        note="Places, when the order is the story"
      >
        <Chart chart={pages} />
      </ChartCard>
    </div>
  );
}
