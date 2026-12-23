"use client";
import { funnelChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";

const checkout = funnelChart({
  label: "Visitors",
  steps: [
    { name: "Visited", value: 12400 },
    { name: "Saw pricing", value: 5830 },
    { name: "Started checkout", value: 1920 },
    { name: "Paid", value: 1204 },
  ],
});

const trial = funnelChart({
  label: "People",
  form: "stairs",
  color: "teal",
  steps: [
    { name: "Created an account", value: 2140 },
    { name: "Connected a site", value: 1510 },
    { name: "Published a page", value: 960 },
    { name: "Invited a teammate", value: 412 },
    { name: "Subscribed", value: 287 },
  ],
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4">
      <ChartCard
        title="From visit to payment"
        context="December"
        note="Three to five steps with short names, in a wide card"
      >
        <Chart chart={checkout} />
      </ChartCard>
      <ChartCard
        title="From sign-up to subscription"
        context="December"
        note="Longer names, or a narrow card"
      >
        <Chart chart={trial} />
      </ChartCard>
    </div>
  );
}
