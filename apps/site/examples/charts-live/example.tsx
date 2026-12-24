"use client";
import { liveChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { useState } from "react";
import { ChartCase } from "@/components/chart-case";
import { Button } from "@/components/ui/button";
import { amount, percent } from "@/lib/chart-data";
import { signal, useFeed } from "@/lib/live-feed";

const periods = { "30 seconds": 30, "2 minutes": 120, "10 minutes": 600 };
type Period = keyof typeof periods;
const milliseconds = (value: number) => `${amount(value)} ms`;

export function Example() {
  const [period, setPeriod] = useState<Period>("30 seconds");
  const [paused, setPaused] = useState(false);
  /** The places of the feed at which the server fell silent and came back. */
  const [silences, setSilences] = useState<{ from: number; to?: number }[]>([]);
  const points = useFeed(640);
  const time = { seconds: periods[period], paused };
  const times = points.map((point) => point.time);
  const newest = points[points.length - 1].place;
  const isSilent = silences.some(({ to }) => to === undefined);
  const heard = points.filter(
    ({ place }) =>
      !silences.some(({ from, to = Infinity }) => place > from && place <= to),
  );
  const load = heard.map(({ place }) =>
    signal(place, { from: 58, swing: 34, seed: 4 }),
  );

  return (
    <div className="re-example grid w-full min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="m-0 flex min-w-0 rounded-control border-0 bg-secondary p-0.5">
          <legend className="sr-only">Time in view</legend>
          {(Object.keys(periods) as Period[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={period === name}
              className="h-7 rounded-lg px-3 text-label text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-control"
              onClick={() => setPeriod(name)}
            >
              {name}
            </button>
          ))}
        </fieldset>
        <Button size="sm" variant="surface" onClick={() => setPaused(!paused)}>
          {paused ? "Resume" : "Pause"}
        </Button>
      </div>
      <div className="grid min-w-0 gap-x-4 gap-y-6 sm:grid-cols-2">
        <ChartCase
          className="sm:col-span-2"
          name="Live line"
          use="What a value is doing right now"
        >
          <ChartCard title="Requests per second">
            <Chart
              chart={liveChart({
                label: "Requests per second",
                times,
                values: points.map(({ place }) =>
                  signal(place, { from: 164, swing: 96 }),
                ),
                height: 240,
                ...time,
              })}
            />
          </ChartCard>
        </ChartCase>
        <ChartCase
          name="Live lines"
          use="Whether two values move together at this moment"
        >
          <ChartCard title="Response time">
            <Chart
              legend="inline"
              chart={liveChart({
                label: "Response time",
                times,
                series: [
                  {
                    name: "Checkout",
                    values: points.map(({ place }) =>
                      signal(place, { from: 210, swing: 90, seed: 2 }),
                    ),
                  },
                  {
                    name: "Search",
                    values: points.map(({ place }) =>
                      signal(place, { from: 82, swing: 40, seed: 7 }),
                    ),
                  },
                ],
                format: milliseconds,
                axis: amount,
                height: 190,
                ...time,
              })}
            />
          </ChartCard>
        </ChartCase>
        <ChartCase
          name="Live line with a goal"
          use="Whether a value is near its limit, and whether it is still measured at all"
        >
          <ChartCard title="Processor load">
            <Chart
              chart={liveChart({
                label: "Processor load",
                times: heard.map((point) => point.time),
                values: load,
                goal: { value: 80, label: "Alert" },
                gap: 2,
                color: "teal",
                format: percent,
                axis: percent,
                height: 190,
                ...time,
              })}
            />
            <Button
              className="mt-3 self-start"
              size="sm"
              variant="secondary"
              onClick={() =>
                setSilences(
                  isSilent
                    ? silences.map(({ from, to = newest }) => ({ from, to }))
                    : [...silences, { from: newest }],
                )
              }
            >
              {isSilent ? "Connect the server" : "Disconnect the server"}
            </Button>
          </ChartCard>
        </ChartCase>
      </div>
    </div>
  );
}
