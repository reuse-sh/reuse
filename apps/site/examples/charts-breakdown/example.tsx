"use client";
import { donutChart, flowChart, shareChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";

const outcomes = flowChart({
  label: "Conversations",
  items: [
    { name: "Solved by AI", value: 1840, color: "blue" },
    { name: "Solved by the team", value: 920, color: "teal" },
    { name: "Waiting for a reply", value: 260, color: "amber" },
    { name: "Closed without one", value: 118, color: "quiet" },
  ],
});

const sources = shareChart({
  label: "Visits",
  items: [
    { name: "Search", value: 5120 },
    { name: "Direct", value: 2310 },
    { name: "Social", value: 1180 },
    { name: "Email", value: 640 },
    { name: "Other", value: 350, color: "quiet" },
  ],
});

const plans = donutChart({
  label: "Licenses",
  items: [
    { name: "Personal", value: 612 },
    { name: "Business", value: 341 },
    { name: "Agency", value: 187 },
    { name: "Lifetime", value: 64 },
  ],
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        className="sm:col-span-2"
        title="How conversations end"
        context="December"
        note="One amount and the places it goes"
      >
        <Chart chart={outcomes} />
      </ChartCard>
      <ChartCard
        title="Traffic sources"
        context="December"
        note="Shares with their exact values"
      >
        <Chart chart={sources} legend="rows" />
      </ChartCard>
      <ChartCard
        title="Licenses by plan"
        context="Active"
        note="A total made of two to five parts"
      >
        <Chart chart={plans} legend="inline" />
      </ChartCard>
    </div>
  );
}
