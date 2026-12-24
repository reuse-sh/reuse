"use client";
import {
  compareChart,
  gaugeChart,
  goalChart,
  shareChart,
  zoneChart,
} from "@reuse-sh/charts";
import { Chart, ChartCard, ChartLegend } from "@reuse-sh/charts/react";
import { ChartCase } from "@/components/chart-case";
import { ChartIcon } from "@/components/chart-icons";

const gigabytes = (value: number) => `${value} GB`;
const storage = shareChart({
  label: "Storage",
  form: "tick",
  whole: 100,
  items: [
    { name: "Media", value: 41 },
    { name: "Backups", value: 22 },
    { name: "Mail", value: 9 },
  ],
  format: gigabytes,
});

const goals = goalChart({
  label: "Done",
  items: [
    { name: "Help articles", value: 18, goal: 24, color: "teal" },
    { name: "Translations", value: 7, goal: 12, color: "violet" },
    { name: "Themes", value: 5, goal: 5, color: "green" },
  ],
});

const score = gaugeChart({
  label: "Page speed",
  value: 87,
  note: "of 100, up 6",
  color: "green",
});

const answer = zoneChart({
  label: "Median reply time",
  value: 42,
  zones: [
    { name: "Fast", to: 30, color: "green" },
    { name: "Fine", to: 60, color: "amber" },
    { name: "Slow", to: 120, color: "red" },
  ],
  format: (value) => `${value} min`,
  axis: String,
});

const plan = compareChart({
  label: "Sales",
  valueName: "This month",
  markName: "Last month",
  items: [
    { name: "Personal", value: 612, mark: 540 },
    { name: "Business", value: 341, mark: 390 },
    { name: "Agency", value: 187, mark: 122 },
    { name: "Lifetime", value: 64, mark: 71 },
  ],
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-x-4 gap-y-6 sm:grid-cols-2">
      <ChartCase
        name="Quota ticks"
        use="How much of a limit is used, and by what"
      >
        <ChartCard
          icon={<ChartIcon name="bars" />}
          title="Storage"
          value="72"
          unit="of 100 GB"
          note="Media takes more than half of what is used"
        >
          <Chart chart={storage} legend="rows" />
        </ChartCard>
      </ChartCase>
      <ChartCase name="Goals" use="Two to six goals, each with its own target">
        <ChartCard
          icon={<ChartIcon name="target" />}
          color="teal"
          title="This quarter"
          value="1"
          unit="of 3 goals met"
          note="Six more help articles close the next one"
        >
          <Chart chart={goals} />
        </ChartCard>
      </ChartCase>
      <ChartCase name="Dial" use="One score out of a known maximum">
        <ChartCard
          icon={<ChartIcon name="pulse" />}
          color="green"
          title="Page speed"
          context="Phone"
          note="Three points short of the best grade"
        >
          <Chart chart={score} />
          <ChartLegend
            rows
            items={[
              { name: "First paint", value: "1.2 s" },
              { name: "Largest paint", value: "2.1 s" },
            ]}
          />
        </ChartCard>
      </ChartCase>
      <ChartCase
        name="Zones"
        use="Whether a value is good, fine or bad, when each has agreed limits"
      >
        <ChartCard
          icon={<ChartIcon name="clock" />}
          color="orange"
          title="Reply time"
          context="Median"
          value="42"
          unit="min"
          delta={{ value: "5 min", trend: "down", tone: "good" }}
          note="12 minutes away from fast"
        >
          <Chart chart={answer} />
          <ChartLegend
            rows
            items={[
              { name: "Chat", value: "19 min", note: "Fast" },
              { name: "Email", value: "42 min", note: "Fine" },
              { name: "Forum", value: "62 min", note: "Slow" },
            ]}
          />
        </ChartCard>
      </ChartCase>
      <ChartCase
        className="sm:col-span-2"
        name="Rows"
        use="Names to rank, each beside its past or its plan"
      >
        <ChartCard
          icon={<ChartIcon name="coin" />}
          title="Licenses sold"
          context="The mark is last month"
          value="1,204"
          delta={{ value: "7%", trend: "up" }}
          note="Agency grew by half, Business lost 49"
        >
          <Chart chart={plan} />
        </ChartCard>
      </ChartCase>
    </div>
  );
}
