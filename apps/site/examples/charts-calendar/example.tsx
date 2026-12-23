"use client";
import { calendarChart, type StatusState, statusChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { days, seeded, series } from "@/lib/chart-data";

const noise = seeded(12);
const issues = series(357, (index) => {
  const isWeekend = index % 7 > 4;
  const chance = isWeekend ? 0.25 : 0.72;
  return noise() < chance
    ? Math.ceil(noise() ** 2 * (4 + index / 34) + (isWeekend ? 0 : 1))
    : 0;
});
const year = calendarChart({
  label: "Issues closed",
  from: "2026-01-01",
  values: issues,
});

const chance = seeded(77);
const publishing = calendarChart({
  label: "Posts",
  from: "2026-09-01",
  values: series(114, () =>
    chance() > 0.62 ? 1 + Math.floor(chance() * 2) : 0,
  ),
  form: "dot",
  color: "violet",
});

const states = series(
  90,
  (index): StatusState =>
    index === 31 ? "down" : [30, 32, 67].includes(index) ? "slow" : "up",
);
const uptime = statusChart({
  label: "API",
  labels: days("2026-09-25", 90),
  states,
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        className="sm:col-span-2"
        title="Issues closed"
        context="2026"
        note="Which days were busy, over months"
      >
        <Chart chart={year} legend="inline" width={640} />
      </ChartCard>
      <ChartCard
        title="Posts published"
        context="Since September"
        note="Whether something happened each day"
      >
        <Chart chart={publishing} />
      </ChartCard>
      <ChartCard
        title="API status"
        context="90 days"
        note="Whether a service held up, day by day"
      >
        <Chart chart={uptime} legend="rows" />
      </ChartCard>
    </div>
  );
}
