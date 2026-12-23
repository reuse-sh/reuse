"use client";
import { radarChart, scatterChart, swarmChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { percent, seeded, series } from "@/lib/chart-data";

const names =
  "Installation,Billing,Templates,Shortcuts,Exports,Webhooks,Themes,Search,Roles,Imports,Domains,Backups,Invoices,Widgets".split(
    ",",
  );
const noise = seeded(19);
const articles = scatterChart({
  label: "Articles",
  xName: "Views",
  yName: "Helped",
  sizeName: "Votes",
  groups: [{ name: "Guides" }, { name: "Reference" }],
  points: names.map((name, index) => {
    const views = Math.round(300 + noise() * 4200);
    return {
      name,
      x: views,
      y: Math.round(48 + views / 130 + noise() * 16),
      size: Math.round(20 + noise() ** 2 * 400),
      group: index % 3 ? "Guides" : "Reference",
    };
  }),
  axis: percent,
  format: (value) => value.toLocaleString("en-US"),
  height: 230,
});

const team = seeded(6);
const replies = swarmChart({
  label: "Minutes to reply",
  color: "teal",
  groups: ["Chat", "Email", "Forum"].map((name, at) => ({
    name,
    values: series(46, () =>
      Math.round(6 + at * 9 + (team() + team() + team()) * (9 + at * 7)),
    ),
  })),
});

const profile = radarChart({
  label: "Quality",
  axes: ["Speed", "Tone", "Accuracy", "Coverage", "Follow-up", "Clarity"],
  series: [
    { name: "AI agent", values: [96, 78, 84, 71, 58, 88], color: "violet" },
    { name: "Team", values: [54, 90, 91, 80, 82, 79] },
  ],
  max: 100,
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartCard
        className="sm:col-span-2"
        title="Do popular articles help?"
        context="Helped, by views"
        note="Whether two values move together"
      >
        <Chart chart={articles} legend="inline" />
      </ChartCard>
      <ChartCard
        title="Time to reply"
        context="Minutes"
        note="Every value, where an average would hide some"
      >
        <Chart chart={replies} />
      </ChartCard>
      <ChartCard
        title="Agent and team"
        context="Out of 100"
        note="Strong and weak sides over five to eight measures"
      >
        <Chart chart={profile} legend="inline" />
      </ChartCard>
    </div>
  );
}
