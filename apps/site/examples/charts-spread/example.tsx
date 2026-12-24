"use client";
import { radarChart, scatterChart, swarmChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { ChartCase } from "@/components/chart-case";
import { ChartIcon } from "@/components/chart-icons";
import { amount, percent, seeded, series } from "@/lib/chart-data";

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
  fit: true,
  format: percent,
  axis: percent,
  formatX: amount,
  height: 230,
});

const team = seeded(6);
const groups = ["Chat", "Email", "Forum"].map((name, at) => ({
  name,
  values: series(46, () =>
    Math.round(6 + at * 9 + (team() + team() + team()) * (9 + at * 7)),
  ),
}));
const middle = (at: number) => {
  const sorted = [...groups[at].values].sort((a, b) => a - b);
  return (sorted[22] + sorted[23]) / 2;
};
const replies = swarmChart({
  label: "Minutes to reply",
  color: "teal",
  groups,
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
    <div className="re-example grid w-full min-w-0 gap-x-4 gap-y-6 sm:grid-cols-2">
      <ChartCase
        className="sm:col-span-2"
        name="Bubbles"
        use="Whether two values move together, over ten items or more"
      >
        <ChartCard
          icon={<ChartIcon name="book" />}
          title="Do popular articles help?"
          context="Bubble size is votes"
          note="Every article above 3,000 views helped at least three readers in four"
        >
          <Chart chart={articles} legend="inline" />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Swarm"
        use="Every value, where an average would hide some"
      >
        <ChartCard
          icon={<ChartIcon name="clock" />}
          color="teal"
          title="Time to reply"
          context="Minutes"
          value={String(middle(0))}
          unit="min in chat"
          note={`Half the emails wait over ${middle(1)}, forum posts over ${middle(2)}`}
        >
          <Chart chart={replies} />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Profile"
        use="Strong and weak sides over five to eight measures"
      >
        <ChartCard
          icon={<ChartIcon name="target" />}
          color="violet"
          title="Agent and team"
          context="Out of 100"
          note="The agent is faster, the team follows up better"
        >
          <Chart chart={profile} legend="inline" />
        </ChartCard>
      </ChartCase>
    </div>
  );
}
