"use client";
import { areaChart, barChart, sparkline } from "@reuse-sh/charts";
import { Chart, ChartCard, ChartGroup } from "@reuse-sh/charts/react";
import { useMemo, useState } from "react";
import { ChartIcon } from "@/components/chart-icons";
import { Button } from "@/components/ui/button";
import { days, money, seeded, series, sum, wholeMoney } from "@/lib/chart-data";

const today = 22;
const limit = 250;
const labels = days("2026-12-01", 31);
const noise = seeded(8);
const spent = series(today + 1, (index) => [
  3.2 + noise() * 3 + (index % 7 < 5 ? 2 : 0),
  1.6 + noise() * 2.4,
  index % 3 ? 0.9 + noise() * 1.4 : 0,
  index % 4 === 1 ? 1.6 + noise() * 1.5 : 0,
]);
const workloads = [
  { name: "Widget replies", color: "blue" },
  { name: "Email agent", color: "orange" },
  { name: "Auto drafts", color: "teal" },
  { name: "Editor", color: "violet" },
].map((workload, order) => ({
  ...workload,
  daily: labels.map((_, index) => spent[index]?.[order] ?? null),
}));
const total = sum(spent.map(sum));
const pace = total / (today + 1);
const axis = (value: number) => `$${value}`;

const daily = barChart({
  label: "Spending",
  labels,
  series: workloads.map(({ daily: values, ...workload }) => ({
    ...workload,
    values,
  })),
  format: money,
  axis,
  height: 188,
});
const cumulative = areaChart({
  label: "Spending so far",
  labels,
  series: workloads.map(({ daily: values, ...workload }) => ({
    ...workload,
    values: values.map((value, index) =>
      value === null ? null : sum(values.slice(0, index + 1)),
    ),
  })),
  limit: { value: limit, label: "Included" },
  forecast: pace * 31,
  format: money,
  axis,
  height: 188,
});

const month = days("2026-11-24", 30);
const walk = (seed: number, from: number, to: number, swing: number) => {
  const next = seeded(seed);
  return series(30, (index) =>
    Math.round(
      from +
        ((to - from) * index) / 29 +
        (index < 29 ? next() - 0.5 : 0) * swing,
    ),
  );
};
const revenue = walk(90, 1300, 1890, 700);
const licenses = walk(17, 9, 15, 9);
const active = walk(5, 9198, 9412, 60);
const sites = walk(31, 6079, 6038, 40);

export function Example() {
  const [view, setView] = useState<"daily" | "cumulative">("daily");
  const stats = useMemo(
    () =>
      [
        ["Revenue", revenue, wholeMoney(sum(revenue)), "12%", "up"],
        ["New licenses", licenses, String(sum(licenses)), "8%", "up"],
        ["Active licenses", active, "9,412", "214", "up"],
        ["Live sites", sites, "6,038", "41", "down"],
      ] as const,
    [],
  );
  return (
    <div className="re-example grid w-full min-w-0 gap-4">
      <ChartGroup>
        {stats.map(([title, values, value, change, trend]) => (
          <ChartCard
            key={title}
            title={title}
            value={value}
            delta={{ value: change, trend }}
          >
            <Chart
              group="usage-stats"
              chart={sparkline({
                label: title,
                labels: month,
                values,
                height: 36,
                format: title === "Revenue" ? wholeMoney : undefined,
              })}
            />
          </ChartCard>
        ))}
      </ChartGroup>
      <ChartCard
        icon={<ChartIcon name="coin" />}
        title="Spending"
        context="December"
        value={money(total)}
        unit="this cycle"
        note={
          view === "daily" ? (
            <>
              At this pace, <b>{money(pace * 31)}</b> by Jan 1
            </>
          ) : (
            <>
              The included $250 runs out around{" "}
              <b>{labels[Math.round(limit / pace) - 1]}</b>
            </>
          )
        }
      >
        <Chart chart={view === "daily" ? daily : cumulative} legend="rows" />
      </ChartCard>
      <div className="flex gap-2 justify-self-center">
        {(["daily", "cumulative"] as const).map((name) => (
          <Button
            key={name}
            type="button"
            size="sm"
            variant={view === name ? "default" : "secondary"}
            aria-pressed={view === name}
            onClick={() => setView(name)}
          >
            {name === "daily" ? "By day" : "So far"}
          </Button>
        ))}
      </div>
    </div>
  );
}
