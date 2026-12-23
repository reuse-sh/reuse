import type { Chart } from "./chart.js";
import type { Mark } from "./marks.js";
import {
  base,
  chart,
  percent,
  row,
  seriesOf,
  type TimeOptions,
} from "./options.js";
import {
  area,
  axisLabels,
  axisPill,
  bend,
  circle,
  dot,
  frame,
  hairline,
  isNumber,
  label,
  line,
  nearest,
  niceTicks,
  type Point,
  shape,
  spread,
} from "./scale.js";

export interface AreaOptions extends TimeOptions {
  /** The level the total must not cross, such as a spending limit. */
  limit?: { value: number; label?: string };
  /** Where the total is heading at the last label, drawn as a dotted line. */
  forecast?: number;
}

/** A total over time and the parts it is made of. */
export function areaChart(options: AreaOptions): Chart {
  const own = base(options);
  const { labels, limit, forecast } = options;
  const names = options.ticks ?? labels;
  const series = seriesOf(options).map((entry) => ({
    ...entry,
    values: entry.values.map((value) =>
      value === null ? null : Math.max(0, value),
    ),
  }));
  // A label where no series has a value is not reached yet. One missing part counts as nothing.
  const reached = labels.map((_, index) =>
    series.some((entry) => entry.values[index] !== null),
  );
  const last = reached.lastIndexOf(true);
  const edges: number[][] = [labels.map(() => 0)];
  for (const entry of series) {
    const under = edges[edges.length - 1];
    edges.push(entry.values.map((value, index) => under[index] + (value ?? 0)));
  }
  const totals = edges[edges.length - 1];
  const hasData = last >= 0;
  const high = Math.max(...totals, limit?.value ?? 0, forecast ?? 0);

  return chart(options, hasData, {
    height: 180,
    fits: "stretch",
    grows: true,
    legend: series
      .map((entry) => ({
        name: entry.name,
        color: entry.color,
        value: own.format(entry.values[last] ?? 0),
        note: percent(entry.values[last] ?? 0, totals[last]),
      }))
      .reverse(),
    count: last + 1,
    read(index) {
      const rows = series
        .map((entry) => row(entry.name, entry.values[index], own, entry.color))
        .reverse();
      if (series.length > 1)
        rows.push(
          row(own.words.total, reached[index] ? totals[index] : null, own),
        );
      return { title: labels[index], rows };
    },
    draw(width, height) {
      const plot = frame(width, height, {
        ticks: niceTicks(0, high, height < 130 ? 2 : 3),
        format: own.axis,
      });
      const { end, bottom, top, y } = plot;
      const xs = spread(labels.length, 0, end);
      const grid: Mark[] = [
        ...plot.grid,
        ...axisLabels(xs, names, height - 5, end),
      ];
      const until = last + 1;
      const edge = (values: readonly number[]) =>
        values
          .slice(0, until)
          .map((value, index): Point => [xs[index], y(value)]);
      const marks: Mark[] = series.map((entry, index) => {
        const upper = edge(edges[index + 1]);
        return [
          "g",
          { "data-name": entry.name },
          upper.length === 1
            ? [circle(upper[0][0], upper[0][1], 2.5, entry.color)]
            : [
                shape(area(upper, edge(edges[index])), entry.color, {
                  "fill-opacity": 0.16,
                }),
                line(bend(upper), entry.color),
              ],
        ];
      });
      const rest: Mark[] = [];
      if (limit) {
        const level = y(limit.value);
        grid.push([
          "path",
          { d: `M0 ${level}H${end}`, class: "re-chart-limit" },
        ]);
        if (limit.label)
          rest.push(label(0, level < 20 ? level + 14 : level - 6, limit.label));
      }
      if (hasData) {
        const x = xs[last];
        if (isNumber(forecast) && last < labels.length - 1)
          rest.push(
            line(
              `M${x} ${y(totals[last])}L${end} ${y(forecast)}`,
              "var(--re-chart-muted)",
              1.5,
              {
                class: "re-chart-ahead",
              },
            ),
          );
        rest.push(circle(x, y(totals[last]), 3, "var(--re-chart-ink)"));
      }
      return {
        grid,
        marks,
        rest,
        quiet: "after",
        find: (x) => nearest(xs.slice(0, until), x),
        at: (index) => [xs[index], top],
        live: (index) => [
          hairline(xs[index], top, bottom),
          ...series.flatMap((entry, order) =>
            entry.values[index] === null
              ? []
              : [dot(xs[index], y(edges[order + 1][index]), entry.color)],
          ),
          axisPill(xs[index], bottom, names[index], width),
        ],
      };
    },
  });
}
