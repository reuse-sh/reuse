"use client";
import {
  compareChart,
  gaugeChart,
  goalChart,
  shareChart,
  zoneChart,
} from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";

const gigabytes = (value: number) => `${value} GB`;
const storage = shareChart({
  label: "Storage",
  form: "tick",
  whole: 100,
  items: [
    { name: "Media", value: 41 },
    { name: "Backups", value: 22 },
    { name: "Mail", value: 9 },
  ],
  format: gigabytes,
});

const goals = goalChart({
  label: "Done",
  items: [
    { name: "Help articles", value: 18, goal: 24, color: "teal" },
    { name: "Translations", value: 7, goal: 12, color: "violet" },
    { name: "Themes", value: 5, goal: 5, color: "green" },
  ],
});

const score = gaugeChart({
  label: "Page speed",
  value: 87,
  note: "of 100, up 6",
  color: "green",
});

const answer = zoneChart({
  label: "Median reply time",
  value: 42,
  zones: [
    { name: "Fast", to: 30, color: "green" },
    { name: "Fine", to: 60, color: "amber" },
    { name: "Slow", to: 120, color: "red" },
  ],
  format: (value) => `${value} min`,
  axis: String,
});

const plan = compareChart({
  label: "Sales",
  valueName: "This month",
  markName: "Last month",
  items: [
    { name: "Personal", value: 612, mark: 540 },
    { name: "Business", value: 341, mark: 390 },
    { name: "Agency", value: 187, mark: 122 },
    { name: "Lifetime", value: 64, mark: 71 },
  ],
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        title="Storage"
        context="72 of 100 GB"
        note="How much of a limit is used, and by what"
      >
        <Chart chart={storage} legend="rows" />
      </ChartCard>
      <ChartCard
        title="This quarter"
        context="3 goals"
        note="Several goals counted in steps"
      >
        <Chart chart={goals} />
      </ChartCard>
      <ChartCard title="Page speed" note="One score out of a hundred">
        <Chart chart={score} />
      </ChartCard>
      <ChartCard
        title="Reply time"
        context="Median"
        value="42"
        unit="min"
        delta={{ value: "5 min", trend: "down", tone: "good" }}
        note="Whether a value is good, fine or bad"
      >
        <Chart chart={answer} />
      </ChartCard>
      <ChartCard
        className="sm:col-span-2"
        title="Sales by plan"
        context="The mark is last month"
        note="Rows to rank, each beside its past or its plan"
      >
        <Chart chart={plan} />
      </ChartCard>
    </div>
  );
}
