import type { Chart } from "./chart.js";
import type { Mark } from "./marks.js";
import {
  base,
  chart,
  level,
  pointAt,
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
  fitText,
  frame,
  hairline,
  known,
  label,
  line,
  namedAt,
  nearest,
  niceTicks,
  type Point,
  runs,
  shape,
  spread,
  textWidth,
} from "./scale.js";

export interface AreaOptions extends TimeOptions {
  /** The level the total must not cross, drawn with its name and value. */
  limit?: { value: number; label?: string };
  /** Where the total is heading at the last label, drawn as a dotted line. */
  forecast?: number;
  /** Index of the current point. Its name stays on the axis unless it would touch the last one. */
  now?: number;
}

/** A total over time and the parts it is made of. */
export function areaChart(options: AreaOptions): Chart {
  const own = base(options);
  const { labels } = options;
  const limit = level(options.limit, options.limit?.value);
  const forecast = known(options.forecast);
  const now = pointAt(options.now, labels);
  const names = options.ticks ?? labels;
  const series = seriesOf(options).map((entry) => ({
    ...entry,
    values: entry.values.map((value) =>
      value === null ? null : Math.max(0, value),
    ),
  }));
  // A label where no series has a value is a gap, or not reached yet. One missing part counts as nothing.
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
  const whole = totals.every(Number.isInteger);
  const high = Math.max(...totals, limit?.value ?? 0, forecast ?? 0);

  return chart(options, hasData, {
    height: 180,
    fits: "stretch",
    grows: true,
    legend: series.map((entry) => {
      const { name, color } = entry;
      const value = known(entry.values[last]);
      return value === null
        ? { name, color, value: own.words.none }
        : {
            name,
            color,
            value: own.format(value),
          };
    }),
    count: last + 1,
    read(index) {
      const rows = series.map((entry) =>
        row(entry.name, entry.values[index], own, entry.color),
      );
      if (series.length > 1)
        rows.push(
          row(own.words.total, reached[index] ? totals[index] : null, own),
        );
      if (limit)
        rows.push(row(limit.label ?? own.words.limit, limit.value, own));
      if (forecast !== null && index === last && last < labels.length - 1)
        rows.push(
          row(`${labels.at(-1)}, ${own.words.forecast}`, forecast, own),
        );
      const brief = [
        series.length > 1
          ? row(options.label, reached[index] ? totals[index] : null, own)
          : rows[0],
      ];
      return { title: labels[index], rows, brief };
    },
    draw(width, height) {
      const plot = frame(width, height, {
        ticks: niceTicks(0, high, height < 130 ? 2 : 3, whole),
        format: own.tick,
        bare: !hasData,
        ruled: limit?.value,
      });
      const { end, bottom, top, y } = plot;
      const xs = spread(labels.length, 0, end);
      const grid: Mark[] = [
        ...plot.grid,
        ...axisLabels(
          xs,
          names,
          height - 5,
          end,
          now === undefined ? now : namedAt(names, now),
          true,
        ),
      ];
      const until = last + 1;
      const parts = runs(
        reached.map((isReached, index) => (isReached ? index : null)),
      );
      const marks: Mark[] = series.map((entry, order) => {
        const edge = (values: readonly number[], items: readonly number[]) =>
          items.map((index): Point => [xs[index], y(values[index])]);
        return [
          "g",
          { "data-name": entry.name },
          parts.flatMap(({ items }): Mark[] => {
            const upper = edge(edges[order + 1], items);
            return upper.length === 1
              ? [circle(upper[0][0], upper[0][1], 2.5, entry.color)]
              : [
                  shape(area(upper, edge(edges[order], items)), entry.color, {
                    "fill-opacity": 0.16,
                  }),
                  line(bend(upper), entry.color),
                ];
          }),
        ];
      });
      const rest: Mark[] = [];
      if (limit) {
        const at = y(limit.value);
        const base = at < 20 ? at + 14 : at - 6;
        const name = fitText(
          `${limit.label ?? own.words.limit} ${own.format(limit.value)}`,
          end,
        );
        grid.push(
          ["path", { d: `M0 ${at}H${end}`, class: "re-chart-limit" }],
          // The ground behind the name keeps the grid out of its letters.
          shape(
            `M0 ${base - 11}H${textWidth(name)}V${base + 3}H0Z`,
            "var(--re-chart-surface)",
          ),
          label(0, base, name),
        );
      }
      if (hasData) {
        const x = xs[last];
        if (forecast !== null && last < labels.length - 1)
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
        end,
        at: (index) => [xs[index], top],
        live: (index) => [
          hairline(xs[index], top, bottom),
          ...series.flatMap((entry, order) =>
            entry.values[index] === null
              ? []
              : [dot(xs[index], y(edges[order + 1][index]), entry.color)],
          ),
          axisPill(xs, names, index, bottom, width, grid),
        ],
      };
    },
  });
}
