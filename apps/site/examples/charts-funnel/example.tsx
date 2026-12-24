"use client";
import { funnelChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { ChartCase } from "@/components/chart-case";
import { ChartIcon } from "@/components/chart-icons";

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
    <div className="re-example grid w-full min-w-0 gap-6">
      <ChartCase
        name="River"
        use="Three to five steps with short names, in a wide card. It turns to stairs where a name would be cut."
      >
        <ChartCard
          icon={<ChartIcon name="coin" />}
          title="Visit to payment"
          context="December"
          value="9.7%"
          unit="paid"
          note="More than half leave before they see the prices"
        >
          <Chart chart={checkout} />
        </ChartCard>
      </ChartCase>
      <ChartCase name="Stairs" use="Longer names, more steps, or a narrow card">
        <ChartCard
          icon={<ChartIcon name="zap" />}
          color="teal"
          title="Sign-up to subscription"
          context="December"
          value="13%"
          unit="subscribed"
          note="Most people stop before they invite a teammate"
        >
          <Chart chart={trial} />
        </ChartCard>
      </ChartCase>
    </div>
  );
}
