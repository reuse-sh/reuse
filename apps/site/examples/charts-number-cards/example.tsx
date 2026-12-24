"use client";
import { barChart, lineChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { ChartIcon } from "@/components/chart-icons";
import {
  percent,
  series,
  sum,
  times,
  week,
  weekLetters,
} from "@/lib/chart-data";

const height = 116;
const minutes = (value: number) => `${value.toFixed(1)} min`;

const deploys = [9, 19, 33];
const response = series(49, (index) =>
  index > 38
    ? null
    : 2.6 +
      0.5 * Math.sin(index / 9 + 0.4) +
      (deploys.includes(index) ? 0.9 : 0),
);
const answered = response.filter((value) => value !== null);
const onTarget = answered.filter((value) => value <= 3.3).length;
const responseChart = lineChart({
  label: "First response",
  labels: times(0, 49, 30),
  values: response,
  now: 38,
  band: { from: 1.9, to: 3.3, label: "target" },
  events: deploys.map((at) => ({ at, label: "deploy" })),
  fill: false,
  fit: true,
  height,
  format: minutes,
  axis: String,
});

const queue = [
  14, 12, 11, 11, 11, 13, 19, 27, 31, 26, 21, 18, 16, 15, 17, 21, 27, 33, 36,
  31, 24, 18, 15, 15,
];
const usual = Math.round(sum(queue) / queue.length);
const queueChart = lineChart({
  label: "Open tickets",
  labels: times(0, 24),
  values: queue,
  step: true,
  now: 17,
  goal: { value: usual, label: "Usual" },
  height,
});

const solved = [76, 82, 71, 88, 84, 79, 86];
const solvedChart = barChart({
  label: "Solved by AI",
  labels: week,
  ticks: weekLetters,
  values: solved,
  goal: { value: 80, label: "Target" },
  height,
  format: percent,
});

const replies = [41, 41, 38, 41, 34, 42, 33];
const repliesChart = barChart({
  label: "Replies",
  labels: week,
  ticks: weekLetters,
  values: replies,
  form: "pin",
  highlight: "none",
  height,
});

const credits = [23, 49, 85, 118, 150, 188, 216];
const creditsChart = lineChart({
  label: "Credits so far",
  labels: week,
  ticks: weekLetters,
  values: credits,
  height,
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4">
      <ChartCard
        layout="side"
        icon={<ChartIcon name="clock" />}
        color="teal"
        title="First response"
        context="Today"
        value={(answered.at(-1) ?? 0).toFixed(1)}
        unit="min"
        delta={{ value: "0.3", trend: "down", tone: "good" }}
        note={`On target ${percent((onTarget / answered.length) * 100)} of the day, slower after each deploy`}
      >
        <Chart chart={responseChart} />
      </ChartCard>
      <ChartCard
        layout="side"
        icon={<ChartIcon name="zap" />}
        color="orange"
        title="Queue"
        context="Today"
        value={String(queue[17])}
        unit="open tickets"
        delta={{
          value: percent((queue[17] / usual - 1) * 100),
          trend: "up",
          tone: "bad",
        }}
        note={`Above the usual ${usual}`}
      >
        <Chart chart={queueChart} />
      </ChartCard>
      <ChartCard
        layout="side"
        icon={<ChartIcon name="target" />}
        color="violet"
        title="Solved by AI"
        context="This week"
        value={percent(sum(solved) / solved.length)}
        delta={{ value: "6 points", trend: "up" }}
        note={`${solved.filter((value) => value >= 80).length} of 7 days on target`}
      >
        <Chart chart={solvedChart} />
      </ChartCard>
      <ChartCard
        layout="side"
        icon={<ChartIcon name="chat" />}
        color="pink"
        title="Support replies"
        context="This week"
        value={String(sum(replies))}
        note={`${Math.round(sum(replies) / 7)} a day on average`}
      >
        <Chart chart={repliesChart} />
      </ChartCard>
      <ChartCard
        layout="side"
        icon={<ChartIcon name="code" />}
        color="blue"
        title="Code review"
        context="This week"
        value={String(credits[6])}
        unit="credits"
        note="82 more than last week"
      >
        <Chart chart={creditsChart} />
      </ChartCard>
    </div>
  );
}
