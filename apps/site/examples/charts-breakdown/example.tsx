"use client";
import { donutChart, flowChart, shareChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { ChartCase } from "@/components/chart-case";
import { amount } from "@/lib/chart-data";

const outcomes = flowChart({
  label: "Conversations",
  items: [
    { name: "Solved by AI", value: 1840, color: "blue" },
    { name: "Solved by the team", value: 920, color: "teal" },
    { name: "Waiting for a reply", value: 260, color: "orange" },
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
    <div className="re-example grid w-full min-w-0 gap-x-4 gap-y-6 sm:grid-cols-2">
      <ChartCase
        className="sm:col-span-2"
        name="Flow"
        use="One amount and the places it goes"
      >
        <ChartCard
          title="How conversations end"
          value="59%"
          unit="solved by AI"
        >
          <Chart chart={outcomes} />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Share line"
        use="Shares in one line, with exact values in the list"
      >
        <ChartCard title="Traffic sources" value={amount(9600)} unit="visits">
          <Chart chart={sources} legend="rows" />
        </ChartCard>
      </ChartCase>
      <ChartCase name="Ring" use="A total made of two to five parts">
        <ChartCard title="Licenses by plan">
          <Chart chart={plans} legend="inline" />
        </ChartCard>
      </ChartCase>
    </div>
  );
}
