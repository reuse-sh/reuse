"use client";
import { calendarChart, type StatusState, statusChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { ChartCase } from "@/components/chart-case";
import { ChartIcon } from "@/components/chart-icons";
import { amount, days, seeded, series, sum } from "@/lib/chart-data";

const noise = seeded(12);
const issues = series(357, (index) => {
  // January 1 is a Thursday, so days 2 and 3 of each seven are the weekend.
  const isWeekend = [2, 3].includes(index % 7);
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
const posts = series(114, () =>
  chance() > 0.62 ? 1 + Math.floor(chance() * 2) : 0,
);
const publishing = calendarChart({
  label: "Posts",
  from: "2026-09-01",
  values: posts,
  form: "dot",
  color: "violet",
});

const states = series(
  90,
  (index): StatusState =>
    index === 31 ? "down" : [30, 32, 67].includes(index) ? "slow" : "up",
);
const autumn = days("2026-09-25", 90);
const uptime = statusChart({
  label: "API",
  labels: autumn,
  states,
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-x-4 gap-y-6 sm:grid-cols-2">
      <ChartCase
        className="sm:col-span-2"
        name="Calendar"
        use="Which days were busy, over months. A narrow card keeps the newest weeks."
      >
        <ChartCard
          icon={<ChartIcon name="code" />}
          color="green"
          title="Issues closed"
          value={amount(sum(issues))}
          unit="in 2026"
          note="Weekends stay quiet"
        >
          <Chart chart={year} legend="inline" width={640} />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Calendar as dots"
        use="Whether something happened each day, when the amount does not matter"
      >
        <ChartCard
          icon={<ChartIcon name="book" />}
          color="violet"
          title="Posts published"
          value={String(sum(posts))}
          unit="since September"
          note={`On ${posts.filter(Boolean).length} of ${posts.length} days`}
        >
          <Chart chart={publishing} />
        </ChartCard>
      </ChartCase>
      <ChartCase name="Status" use="Whether a service held up, day by day">
        <ChartCard
          icon={<ChartIcon name="pulse" />}
          color="green"
          title="API status"
          context="90 days"
          value={String(states.filter((state) => state !== "down").length)}
          unit="days without an outage"
          note={`Down once, on ${autumn[states.indexOf("down")]}`}
        >
          <Chart chart={uptime} legend="rows" />
        </ChartCard>
      </ChartCase>
    </div>
  );
}
