"use client";
import { barChart, donutChart, lineChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { days, seeded, series, wholeMoney } from "@/lib/chart-data";

const labels = days("2026-12-10", 14);
const none = series(14, () => null);

export function Example() {
  const [seed, setSeed] = useState(7);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => {
      setSeed((value) => value + 11);
      setLoading(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [loading]);
  const sales = useMemo(() => {
    const next = seeded(seed);
    return lineChart({
      label: "Sales",
      labels,
      values: series(14, () => Math.round(200 + next() * 700)),
      format: wholeMoney,
      loading,
    });
  }, [seed, loading]);
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        title="Loading"
        note="The last drawing stays, dimmed, until new data arrives"
      >
        <Chart chart={sales} />
        <div className="mt-4">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => setLoading(true)}
          >
            {loading ? "Loading" : "Load again"}
          </Button>
        </div>
      </ChartCard>
      <ChartCard title="Gaps" note="A missing day is a gap, never a zero">
        <Chart
          chart={lineChart({
            label: "Visitors",
            labels,
            values: [
              42,
              51,
              47,
              null,
              null,
              58,
              64,
              61,
              70,
              null,
              66,
              72,
              78,
              74,
            ],
            color: "teal",
          })}
        />
      </ChartCard>
      <ChartCard
        title="No data"
        note="The axis stays, so the page does not jump"
      >
        <Chart
          chart={barChart({
            label: "Sales",
            labels,
            values: none,
            empty: "No sales in these two weeks",
          })}
        />
      </ChartCard>
      <ChartCard title="First day" note="One point is drawn as a point">
        <Chart
          chart={lineChart({
            label: "Visitors",
            labels,
            values: [12, ...none.slice(1)],
            color: "teal",
          })}
        />
      </ChartCard>
      <ChartCard title="Nothing to split" note="An empty ring keeps its place">
        <Chart
          chart={donutChart({
            label: "Licenses",
            items: [{ name: "Personal", value: 0 }],
            empty: "No licenses yet",
          })}
        />
      </ChartCard>
      <ChartCard title="Below zero" note="The axis covers both sides of zero">
        <Chart
          chart={barChart({
            label: "Balance",
            labels,
            values: [
              320, 180, -90, -240, 60, 210, 400, 130, -60, 90, 240, 310, -120,
              260,
            ],
            format: wholeMoney,
            highlight: "none",
          })}
        />
      </ChartCard>
    </div>
  );
}
