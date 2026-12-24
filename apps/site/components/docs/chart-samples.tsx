"use client";
import {
  areaChart,
  barChart,
  calendarChart,
  compareChart,
  donutChart,
  flowChart,
  funnelChart,
  gaugeChart,
  goalChart,
  lineChart,
  liveChart,
  radarChart,
  rangeChart,
  rankChart,
  type StatusState,
  scatterChart,
  shareChart,
  sparkline,
  statusChart,
  swarmChart,
  zoneChart,
} from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";
import {
  days,
  months,
  percent,
  seeded,
  series,
  week,
  wholeMoney,
} from "@/lib/chart-data";

const next = seeded(311);
const wave = (count: number, from: number, to: number, swing: number) =>
  series(count, (index) =>
    Math.round(from + ((to - from) * index) / count + (next() - 0.5) * swing),
  );
const parts = [
  { name: "Search", value: 512 },
  { name: "Direct", value: 231 },
  { name: "Social", value: 118 },
  { name: "Email", value: 64 },
];
const height = 132;
const liveFrom = Date.UTC(2026, 11, 24, 14, 3);

const samples: Record<string, Parameters<typeof Chart>[0]["chart"]> = {
  Line: lineChart({
    label: "Visitors",
    labels: days("2026-12-01", 23),
    values: wave(23, 300, 620, 160),
    height,
  }),
  "Live line": liveChart({
    label: "Requests per second",
    times: series(60, (index) => liveFrom + index * 1000),
    values: wave(60, 90, 150, 70),
    seconds: 45,
    paused: true,
    height,
  }),
  Bars: barChart({
    label: "Orders",
    labels: days("2026-12-10", 14),
    values: wave(14, 24, 44, 22),
    height,
  }),
  Calendar: calendarChart({
    label: "Issues closed",
    from: "2026-07-06",
    values: series(171, (index) =>
      next() > (index % 7 > 4 ? 0.8 : 0.35) ? Math.ceil(next() * 8) : 0,
    ),
  }),
  Range: rangeChart({
    label: "Latency",
    labels: days("2026-12-10", 14),
    ranges: series(14, () => {
      const low = Math.round(50 + next() * 30);
      return [low, Math.round(low + 20 + next() * 60)] as const;
    }),
    color: "orange",
    format: (value) => `${value} ms`,
    axis: String,
    height,
  }),
  Places: rankChart({
    label: "Most read articles",
    labels: ["Sep", "Oct", "Nov", "Dec"],
    series: [
      { name: "Installation", values: [90, 88, 80, 78] },
      { name: "Billing", values: [40, 62, 86, 91], color: "blue" },
      { name: "Templates", values: [71, 60, 49, 44] },
      { name: "Exports", values: [30, 65, 55, 63], color: "orange" },
    ],
    height,
  }),
  Status: statusChart({
    label: "API",
    labels: days("2026-11-10", 44),
    states: series(
      44,
      (index): StatusState =>
        index === 17 ? "down" : index === 18 || index === 33 ? "slow" : "up",
    ),
  }),
  "Share line": shareChart({ label: "Visits", items: parts }),
  Ring: donutChart({ label: "Visits", items: parts, height: 144 }),
  Flow: flowChart({ label: "Visits", items: parts, height: 144 }),
  "Stacked area": areaChart({
    label: "Sites by version",
    labels: months,
    series: [
      { name: "Version 3", values: wave(12, 10, 420, 20).map(Math.abs) },
      { name: "Version 2", values: wave(12, 330, 150, 20) },
    ],
    height,
  }),
  Limit: areaChart({
    label: "Spending so far",
    labels: days("2026-12-01", 31),
    values: series(31, (index) => (index > 19 ? null : 120 + index * 120)),
    limit: { value: 3600, label: "Budget" },
    forecast: 3950,
    color: "orange",
    format: wholeMoney,
    height,
  }),
  "Quota ticks": shareChart({
    label: "Storage",
    form: "tick",
    whole: 100,
    items: [
      { name: "Media", value: 41 },
      { name: "Backups", value: 22 },
    ],
    format: (value) => `${value} GB`,
  }),
  Goals: goalChart({
    label: "Done",
    items: [
      { name: "Help articles", value: 18, goal: 24, color: "teal" },
      { name: "Translations", value: 7, goal: 12, color: "violet" },
    ],
  }),
  Dial: gaugeChart({
    label: "Page speed",
    value: 87,
    note: "of 100",
    color: "green",
    height: 150,
  }),
  Zones: zoneChart({
    label: "Median reply time",
    value: 42,
    zones: [
      { name: "Fast", to: 30, color: "green" },
      { name: "Fine", to: 60, color: "amber" },
      { name: "Slow", to: 120, color: "red" },
    ],
    format: (value) => `${value} min`,
    axis: String,
  }),
  Rows: compareChart({
    label: "Sales",
    valueName: "This month",
    markName: "Last month",
    items: [
      { name: "Personal", value: 612, mark: 540 },
      { name: "Business", value: 341, mark: 390 },
      { name: "Agency", value: 187, mark: 122 },
    ],
  }),
  Funnel: funnelChart({
    label: "Visitors",
    steps: [
      { name: "Visited", value: 12400 },
      { name: "Pricing", value: 5830 },
      { name: "Paid", value: 1204 },
    ],
    height: 144,
  }),
  Bubbles: scatterChart({
    label: "Articles",
    xName: "Views",
    yName: "Helped",
    points: series(14, (index) => ({
      name: `Article ${index + 1}`,
      x: 300 + index * 260,
      y: Math.round(46 + index * 2.4 + next() * 20),
      size: Math.round(10 + next() * 200),
    })),
    fit: true,
    format: percent,
    formatX: (value) => value.toLocaleString("en-US"),
    height: 150,
  }),
  Swarm: swarmChart({
    label: "Minutes to reply",
    groups: ["Chat", "Email", "Forum"].map((name, at) => ({
      name,
      values: series(26, () =>
        Math.round(5 + at * 8 + (next() + next()) * (9 + at * 8)),
      ),
    })),
    color: "teal",
    height: 150,
  }),
  Profile: radarChart({
    label: "Quality",
    axes: ["Speed", "Tone", "Accuracy", "Coverage", "Clarity"],
    series: [{ name: "AI agent", values: [96, 78, 84, 60, 88] }],
    color: "violet",
    max: 100,
    height: 176,
  }),
  Sparkline: sparkline({
    label: "Sales",
    labels: week.concat(week),
    values: wave(14, 40, 80, 24),
  }),
};

export function ChartSample({ name }: { name: string }) {
  return (
    <div className="min-w-0">
      <Chart chart={samples[name]} />
    </div>
  );
}
