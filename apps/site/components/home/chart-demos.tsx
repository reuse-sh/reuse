"use client";

import {
  barChart,
  calendarChart,
  donutChart,
  liveChart,
} from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  amount,
  seeded,
  series,
  shortMoney,
  sum,
  week,
  wholeMoney,
} from "@/lib/chart-data";
import { signal, useFeed } from "@/lib/live-feed";
import { Icon } from "../icons";

const visits = donutChart({
  label: "Visits by source",
  items: [
    { name: "Search", value: 5120 },
    { name: "Direct", value: 2310 },
    { name: "Social", value: 1180 },
  ],
  height: 200,
});

const sales = [3120, 4080, 3760, 5240, 6130, 4480, 7020];
const revenue = barChart({
  label: "Revenue",
  labels: week,
  values: sales,
  color: "orange",
  format: wholeMoney,
  axis: shortMoney,
  height: 122,
});

const noise = seeded(12);
// 26 weeks from a Monday to today, a Thursday.
const closed = series(179, (index) => {
  const isWeekend = index % 7 > 4;
  return noise() < (isWeekend ? 0.25 : 0.72)
    ? Math.ceil(noise() ** 2 * (7 + index / 26) + (isWeekend ? 0 : 1))
    : 0;
});
const issues = calendarChart({
  label: "Issues closed",
  from: "2026-06-29",
  values: closed,
  color: "green",
});

function LiveCard() {
  const [paused, setPaused] = useState(false);
  const points = useFeed(60);
  return (
    <div className="relative grid min-w-0 sm:col-span-2 md:col-span-3">
      <ChartCard title="Visitors right now">
        <Chart
          chart={liveChart({
            label: "Visitors",
            times: points.map((point) => point.time),
            values: points.map(({ place }) =>
              signal(place, { from: 164, swing: 96, seed: 4 }),
            ),
            seconds: 40,
            paused,
            height: 232,
          })}
        />
      </ChartCard>
      <Button
        className="absolute top-2.5 right-2 sm:top-3 sm:right-3 text-muted-foreground hover:text-foreground"
        variant="ghost"
        size="icon"
        aria-label={paused ? "Resume" : "Pause"}
        data-re-tooltip={paused ? "Resume" : "Pause"}
        onClick={() => setPaused(!paused)}
      >
        <Icon name={paused ? "play" : "pause"} size={16} />
      </Button>
    </div>
  );
}

export function ChartDemos() {
  return (
    <div className="mt-7 grid gap-3 sm:grid-cols-2 md:grid-cols-5">
      <LiveCard />
      <ChartCard className="md:col-span-2" title="Visits by source">
        <Chart chart={visits} legend="inline" width={286} />
      </ChartCard>
      <ChartCard
        className="md:col-span-2"
        title="Revenue"
        value={wholeMoney(sum(sales))}
        delta={{ value: "12%", trend: "up" }}
      >
        <Chart chart={revenue} />
      </ChartCard>
      <ChartCard
        className="sm:col-span-2 md:col-span-3"
        title="Issues closed"
        value={amount(sum(closed))}
        unit="in 26 weeks"
      >
        <Chart chart={issues} legend="inline" width={456} />
      </ChartCard>
    </div>
  );
}
