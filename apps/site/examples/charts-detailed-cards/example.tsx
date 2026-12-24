"use client";
import { barChart, lineChart, rangeChart, shareChart } from "@reuse-sh/charts";
import {
  Chart,
  ChartCard,
  ChartGroup,
  ChartLegend,
} from "@reuse-sh/charts/react";
import { ChartIcon } from "@/components/chart-icons";
import {
  amount,
  seeded,
  series,
  sum,
  times,
  week,
  weekLetters,
  wholeMoney,
} from "@/lib/chart-data";

const noise = seeded(23);
const latency = series(24, (index) => {
  const isBusy = index > 11 && index < 16;
  const low = 62 + noise() * 12 + (isBusy ? 12 : 0);
  const swing = index === 13 ? 58 : isBusy ? 46 : index > 15 ? 14 : 8;
  return [
    index === 5 ? 56 : Math.round(low),
    Math.round(low + 14 + noise() * 10 + swing),
  ] as const;
});
const hours = times(6, 24, 30);
const latencyChart = rangeChart({
  label: "Latency",
  labels: hours,
  ranges: latency,
  height: 172,
  format: (value) => `${value} ms`,
  axis: String,
});

const events = [
  0, 0, 0, 0, 620, 1240, 580, 1010, 1010, 0, 590, 1000, 2050, 1720, 610, 1230,
  0, 1020, 600, 600, 0,
];
const activityChart = barChart({
  label: "Events",
  labels: times(6, 21, 30),
  values: events,
  highlight: "none",
  height: 140,
});

const worst = Math.max(...latency.map(([, high]) => high));

const swing = seeded(40);
const sales = series(28, () => Math.round(260 + swing() * 400));
const sold = sum(sales);
const online = Math.round(sold * 0.41);
const market = Math.round(sold * 0.3);
const salesChart = lineChart({
  label: "Sales",
  labels: series(
    28,
    (index) =>
      `${week[Math.floor(index / 4)]} ${["00", "06", "12", "18"][index % 4]}:00`,
  ),
  ticks: series(28, (index) => week[Math.floor(index / 4)]),
  values: sales,
  fill: false,
  height: 128,
  format: wholeMoney,
});

const uses = [
  { name: "Support", value: 702, color: "pink" },
  { name: "Code review", value: 389, color: "blue" },
  { name: "Research", value: 230, color: "orange" },
];
const used = sum(uses.map((item) => item.value));
const creditsChart = shareChart({
  label: "Credits",
  items: uses,
  whole: 2000,
});

const daysGone = 23;
const pace = Math.round(used / daysGone);
const byEnd = Math.round((used / daysGone) * 31);
const read = [62, 74, 88, null, null, null, null];
const readChart = barChart({
  label: "Read",
  labels: week,
  ticks: weekLetters,
  values: read,
  track: 100,
  height: 130,
});

export function Example() {
  return (
    <div className="re-example grid w-full min-w-0 gap-4 sm:grid-cols-2">
      <ChartGroup className="sm:col-span-2">
        <ChartCard
          title="Revenue"
          value="$48.3k"
          delta={{ value: "12.5%", trend: "up" }}
        />
        <ChartCard
          title="Orders"
          value="1,204"
          delta={{ value: "8.1%", trend: "up" }}
        />
        <ChartCard
          title="Refunds"
          value="0.8%"
          delta={{ value: "0.2%", trend: "down", tone: "good" }}
        />
        <ChartCard
          title="New sites"
          value="386"
          delta={{ value: "3.4%", trend: "down" }}
        />
      </ChartGroup>
      <ChartCard
        icon={<ChartIcon name="pulse" />}
        color="orange"
        title="API latency"
        context="Today"
        value={String(worst)}
        unit="ms at worst"
        note={`Slowest at ${hours[latency.findIndex(([, high]) => high === worst)]}, during the import`}
      >
        <Chart chart={latencyChart} />
      </ChartCard>
      <ChartCard
        icon={<ChartIcon name="coin" />}
        color="amber"
        title="Total sales"
        context="This week"
        value={wholeMoney(sold)}
        delta={{ value: "2%", trend: "up" }}
      >
        <Chart chart={salesChart} />
        <ChartLegend
          rows
          items={[
            {
              name: "Online store",
              value: wholeMoney(online),
              note: "+4.5%",
              tone: "good",
            },
            {
              name: "Marketplace",
              value: wholeMoney(market),
              note: "−2.8%",
              tone: "bad",
            },
            {
              name: "Partners",
              value: wholeMoney(sold - online - market),
              note: "+3.2%",
              tone: "good",
            },
          ]}
        />
      </ChartCard>
      <ChartCard
        icon={<ChartIcon name="bars" />}
        color="green"
        title="Activity"
        context="Today"
        value={sum(events).toLocaleString("en-US")}
        unit="events"
        delta={{ value: "7%", trend: "up" }}
        note="Online for 7h 18m, 83% answered"
      >
        <Chart chart={activityChart} />
      </ChartCard>
      <ChartCard
        icon={<ChartIcon name="book" />}
        color="teal"
        title="Articles read"
        context="This week"
        value={String(sum(read))}
        unit="so far"
        note="Three days in, closer to 100 each day"
      >
        <Chart chart={readChart} />
      </ChartCard>
      <ChartCard
        className="sm:col-span-2"
        icon={<ChartIcon name="zap" />}
        color="violet"
        title="Credits"
        context="December"
        value={amount(used)}
        unit="used"
        note={
          <>
            Agents use <b>{pace} credits a day</b>. At that pace the month ends
            with <b>{amount(2000 - byEnd)}</b> of 2,000 left.
          </>
        }
      >
        <Chart chart={creditsChart} legend="inline" />
      </ChartCard>
    </div>
  );
}
