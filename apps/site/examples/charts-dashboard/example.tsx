"use client";
import { lineChart, sparkline } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  amount,
  days,
  seeded,
  series,
  shortMoney,
  sum,
  wholeMoney,
} from "@/lib/chart-data";
import { cn } from "@/lib/utils";

const products = [
  { name: "Gallery Pro", share: 0.46, price: 59, drift: 0.5 },
  { name: "Forms", share: 0.32, price: 39, drift: 0.1 },
  { name: "Blocks", share: 0.22, price: 29, drift: -0.25 },
];
const sources = [
  { name: "Search", share: 0.5, rate: 0.031 },
  { name: "Direct", share: 0.24, rate: 0.044 },
  { name: "Social", share: 0.16, rate: 0.014 },
  { name: "Email", share: 0.1, rate: 0.062 },
];
// Whole weeks, so a comparison sets a Monday against a Monday.
const spans = { "7 days": 7, "4 weeks": 28, "12 weeks": 84 };
type Span = keyof typeof spans;
const length = 168;
const dates = days("2026-07-09", length);

/** One day of one product from one source. The numbers are invented. */
interface Day {
  visitors: number;
  orders: number;
  revenue: number;
}
const facts = products.flatMap((product, row) =>
  sources.map((source, column) => {
    const next = seeded(101 + row * 37 + column * 11);
    return {
      product: product.name,
      source: source.name,
      days: series(length, (index): Day => {
        // July 9 is a Thursday.
        const week = [2, 3].includes(index % 7) ? 0.62 : 1;
        const trend = 1 + (product.drift * index) / length;
        const visitors = Math.round(
          1500 *
            product.share *
            source.share *
            week *
            trend *
            (0.8 + next() * 0.4),
        );
        const orders = Math.round(
          visitors * source.rate * (0.7 + next() * 0.9),
        );
        return { visitors, orders, revenue: orders * product.price };
      }),
    };
  }),
);

const measures: Record<
  "Revenue" | "Orders" | "Visitors" | "Average order",
  // Null where there is nothing to measure, such as the average of no orders.
  { of: (day: Day) => number | null; format: (value: number) => string }
> = {
  Revenue: { of: (day) => day.revenue, format: wholeMoney },
  Orders: { of: (day) => day.orders, format: amount },
  Visitors: { of: (day) => day.visitors, format: amount },
  "Average order": {
    of: (day) => (day.orders ? day.revenue / day.orders : null),
    format: wholeMoney,
  },
};
type Measure = keyof typeof measures;
const names = Object.keys(measures) as Measure[];

type Filter = { product: string | null; source: string | null };

/** Every day of the facts a filter lets through, added up. */
const pick = ({ product, source }: Filter) => {
  const found = facts.filter(
    (fact) =>
      (!product || fact.product === product) &&
      (!source || fact.source === source),
  );
  return series(length, (index) => add(found.map((fact) => fact.days[index])));
};
const add = (list: readonly Day[]): Day => ({
  visitors: sum(list.map((day) => day.visitors)),
  orders: sum(list.map((day) => day.orders)),
  revenue: sum(list.map((day) => day.revenue)),
});

/** The change against the period before, or nothing when there is none to compare with. */
function change(now: number | null, before: number | null) {
  if (now === null || !before) return null;
  const part = Math.round((now / before - 1) * 100);
  return {
    value: `${Math.abs(part)}%`,
    trend: part > 0 ? "up" : part < 0 ? "down" : "flat",
    tone: part > 0 ? "good" : part < 0 ? "bad" : "none",
  } as const;
}

export function Example() {
  const [span, setSpan] = useState<Span>("4 weeks");
  const [measure, setMeasure] = useState<Measure>("Revenue");
  const [compares, setCompares] = useState(true);
  const [filter, setFilter] = useState<Filter>({ product: null, source: null });

  const { of, format } = measures[measure];
  const count = spans[span];
  const { now, before } = useMemo(() => {
    const all = pick(filter);
    return { now: all.slice(-count), before: all.slice(-count * 2, -count) };
  }, [filter, count]);
  const main = useMemo(
    () =>
      lineChart({
        label: measure,
        labels: dates.slice(-count),
        values: now.map(of),
        previous: compares
          ? { values: before.map(of), label: `Previous ${span}` }
          : undefined,
        format,
        axis: format === wholeMoney ? shortMoney : undefined,
        height: 240,
      }),
    [measure, span, count, now, before, compares, of, format],
  );
  // A list keeps its own names while one of them is chosen, so the choice can be changed.
  const list = (kind: "product" | "source") =>
    (kind === "product" ? products : sources)
      .map(({ name }) => {
        const days = pick({ ...filter, [kind]: name }).slice(-count);
        return { name, days: days.map(of), value: of(add(days)) };
      })
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const toggle = (kind: "product" | "source", name: string) =>
    setFilter((current) => ({
      ...current,
      [kind]: current[kind] === name ? null : name,
    }));
  const chosen = (["product", "source"] as const).filter(
    (kind) => filter[kind],
  );

  return (
    <div className="re-example grid w-full min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="m-0 flex min-w-0 rounded-control border-0 bg-secondary p-0.5">
          <legend className="sr-only">Period</legend>
          {(Object.keys(spans) as Span[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={span === name}
              className="h-7 rounded-lg px-3 text-label text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-control"
              onClick={() => setSpan(name)}
            >
              {name}
            </button>
          ))}
        </fieldset>
        <Button
          size="sm"
          variant={compares ? "surface" : "secondary"}
          aria-pressed={compares}
          className="aria-[pressed=false]:text-muted-foreground"
          onClick={() => setCompares(!compares)}
        >
          <svg width="14" height="2" aria-hidden="true">
            <path
              d="M0 1H14"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="3 2.5"
            />
          </svg>
          Compare
        </Button>
        {chosen.map((kind) => (
          <Button
            key={kind}
            size="sm"
            variant="outline"
            aria-label={`Remove the filter ${filter[kind]}`}
            onClick={() => toggle(kind, filter[kind] ?? "")}
          >
            {filter[kind]} <span aria-hidden="true">×</span>
          </Button>
        ))}
      </div>

      <div className="re-chart-card overflow-clip p-0">
        <fieldset className="m-0 grid min-w-0 grid-cols-2 border-0 border-border border-b border-solid p-0 sm:grid-cols-4">
          <legend className="sr-only">Measure</legend>
          {names.map((name) => {
            const { of: read, format: say } = measures[name];
            const value = read(add(now));
            const delta = compares ? change(value, read(add(before))) : null;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={measure === name}
                className="group relative grid content-start justify-items-start px-4.5 pt-4 pb-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                onClick={() => setMeasure(name)}
              >
                <span className="text-label text-muted-foreground transition-colors group-hover:text-foreground group-aria-pressed:text-foreground">
                  {name}
                </span>
                <span className="re-chart-card-figure max-sm:flex-col">
                  <span className="re-chart-card-value text-section">
                    {value === null ? "None" : say(value)}
                  </span>
                  {delta && (
                    <span
                      className="re-chart-delta max-sm:self-start"
                      data-trend={delta.trend}
                      data-tone={delta.tone}
                    >
                      {delta.trend !== "flat" && (
                        <span className="re-chart-hidden">
                          {delta.trend === "up" ? "Up" : "Down"}{" "}
                        </span>
                      )}
                      {delta.value}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4.5 -bottom-px h-0.5 rounded-full bg-foreground opacity-0 transition-opacity group-aria-pressed:opacity-100 motion-reduce:transition-none"
                />
              </button>
            );
          })}
        </fieldset>
        <div className="p-4.5">
          <Chart chart={main} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {(["source", "product"] as const).map((kind) => {
          const rows = list(kind);
          const most = Math.max(...rows.map((row) => row.value ?? 0), 1);
          return (
            <ChartCard key={kind} title={`${measure} by ${kind}`}>
              <ul className="-mx-2 m-0 grid list-none gap-1 p-0">
                {rows.map((row) => (
                  <li
                    key={row.name}
                    className={cn(
                      "relative flex h-9 items-center gap-3 rounded-control px-2 text-label transition-opacity motion-reduce:transition-none",
                      filter[kind] && filter[kind] !== row.name && "opacity-45",
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={filter[kind] === row.name}
                      className="absolute inset-0 rounded-control outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => toggle(kind, row.name)}
                    >
                      <span className="sr-only">Only {row.name}</span>
                    </button>
                    {kind === "source" && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0.5 left-0 rounded-control transition-all duration-300 motion-reduce:transition-none"
                        style={{
                          width: `${((row.value ?? 0) / most) * 100}%`,
                          background:
                            "color-mix(in oklab, var(--re-chart-blue) 12%, transparent)",
                        }}
                      />
                    )}
                    <span className="pointer-events-none relative flex-auto shrink-0">
                      {row.name}
                    </span>
                    {kind === "product" && (
                      // The row is one button, so its trend is a picture on it.
                      <span className="w-24 min-w-0 sm:w-28" inert>
                        <Chart
                          chart={sparkline({
                            label: `${row.name}, ${measure.toLowerCase()}`,
                            values: row.days,
                          })}
                        />
                      </span>
                    )}
                    <span className="pointer-events-none relative min-w-16 text-right tabular-nums">
                      {row.value === null ? "None" : format(row.value)}
                    </span>
                  </li>
                ))}
              </ul>
            </ChartCard>
          );
        })}
      </div>
    </div>
  );
}
