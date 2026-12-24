"use client";

import {
  barChart,
  calendarChart,
  flowChart,
  gaugeChart,
  goalChart,
  lineChart,
  liveChart,
  sparkline,
} from "@reuse-sh/charts";
import {
  Chart,
  ChartCard,
  ChartGroup,
  ChartLegend,
} from "@reuse-sh/charts/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  amount,
  days,
  months,
  percent,
  seeded,
  series,
  sum,
} from "@/lib/chart-data";
import { signal, useFeed } from "@/lib/live-feed";
import { Icon } from "../icons";

const month = days("2026-11-25", 30);

const speed = gaugeChart({
  label: "Page speed",
  value: 87,
  note: "of 100",
  color: "green",
});

const trend = (seed: number, from: number, to: number) => {
  const next = seeded(seed);
  return series(30, (index) =>
    Math.round(from + ((to - from) * index) / 29 + (next() - 0.5) * from * 0.3),
  );
};
const trends = (
  [
    ["Visitors", trend(9, 640, 910), "blue", "18%", "up"],
    ["Orders", trend(27, 22, 34), "teal", "24%", "up"],
    ["Reviews", trend(14, 9, 13), "violet", "12%", "up"],
    ["Refunds", trend(33, 7, 4), "pink", "9%", "down"],
  ] as const
).map(([title, values, color, change, way]) => ({
  title,
  color,
  value: amount(sum(values)),
  delta: { value: change, trend: way, tone: "good" as const },
  chart: sparkline({ label: title, labels: month, values, color, edge: true }),
}));

const chance = seeded(77);
const posts = series(109, () =>
  chance() > 0.62 ? 1 + Math.floor(chance() * 2) : 0,
);
const publishing = calendarChart({
  label: "Posts",
  from: "2026-09-07",
  values: posts,
  form: "dot",
  color: "violet",
});

const step = seeded(4);
let level = 24;
const people = series(30, () => {
  level = Math.max(2, level + (step() - 0.42) * 16);
  return Math.round(level);
});
const signUps = barChart({
  label: "Sign-ups",
  labels: month,
  values: people,
  form: "dot",
  unit: 3,
  color: "teal",
  highlight: "none",
});

const team = series(12, (index) => 92 - index * 0.7);
const retention = lineChart({
  label: "Retention by plan",
  labels: months,
  series: [
    { name: "Team", values: team, color: "blue" },
    {
      name: "Personal",
      values: series(12, (index) => 88 - index * 2.1 + (index % 3)),
      color: "var(--re-chart-muted)",
    },
    {
      name: "Free",
      values: series(12, (index) => 81 - index * 3 + (index % 2) * 2),
      color: "quiet",
    },
  ],
  fit: true,
  format: percent,
  axis: percent,
});

const outcomes = flowChart({
  label: "Conversations",
  items: [
    { name: "Solved by AI", value: 1840, color: "blue" },
    { name: "Solved by the team", value: 920, color: "teal" },
    { name: "Waiting for a reply", value: 260, color: "violet" },
    { name: "Closed without one", value: 118, color: "quiet" },
  ],
});

const goals = goalChart({
  label: "Done",
  items: [
    { name: "Help articles", value: 18, goal: 24, color: "teal" },
    { name: "Translations", value: 7, goal: 12, color: "violet" },
    { name: "Themes", value: 5, goal: 5, color: "green" },
    { name: "Integrations", value: 3, goal: 8, color: "blue" },
  ],
});

function LiveCard() {
  const [paused, setPaused] = useState(false);
  const points = useFeed(60);
  return (
    <div className="relative grid min-w-0 sm:col-span-2 md:col-span-4">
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
            height: 176,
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
    <div className="mt-7 grid gap-3 sm:grid-cols-2 md:grid-cols-6">
      <LiveCard />
      <ChartCard
        className="max-sm:hidden md:col-span-2"
        color="violet"
        title="Posts published"
        value={String(sum(posts))}
      >
        <Chart chart={publishing} />
      </ChartCard>
      <ChartCard
        className="max-sm:hidden md:col-span-2"
        color="green"
        title="Page speed"
      >
        <Chart chart={speed} />
        <ChartLegend
          className="sm:max-md:hidden"
          rows
          items={[
            { name: "First paint", value: "1.2 s" },
            { name: "Largest paint", value: "2.1 s" },
          ]}
        />
      </ChartCard>
      <ChartGroup className="sm:col-span-2 md:col-span-4">
        {trends.map(({ chart, ...card }) => (
          <ChartCard key={card.title} layout="edge" {...card}>
            <Chart group="home" chart={chart} />
          </ChartCard>
        ))}
      </ChartGroup>
      <ChartCard
        className="md:col-span-3"
        color="teal"
        title="Sign-ups"
        value={amount(sum(people))}
        unit="in 30 days"
      >
        <Chart chart={signUps} />
      </ChartCard>
      <ChartCard
        className="md:col-span-3"
        title="Retention by plan"
        value={percent(team[11])}
        unit="of teams stay"
      >
        <Chart chart={retention} legend="inline" />
      </ChartCard>
      <ChartCard
        className="sm:col-span-2 md:col-span-4"
        title="How conversations end"
        value="59%"
        unit="solved by AI"
      >
        <Chart chart={outcomes} />
      </ChartCard>
      <ChartCard className="sm:col-span-2" color="teal" title="This quarter">
        <Chart chart={goals} />
      </ChartCard>
    </div>
  );
}
