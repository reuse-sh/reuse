import type { Chart } from "./chart.js";
import { soft } from "./color.js";
import type { Mark } from "./marks.js";
import { base, type ChartOptions, chart, row } from "./options.js";
import {
  area,
  bar,
  bend,
  circle,
  columns,
  hairline,
  isNumber,
  known,
  lastIndex,
  line,
  nearest,
  type Point,
  runs,
  shape,
  spread,
} from "./scale.js";

export interface SparkOptions extends ChartOptions {
  values: readonly (number | null)[];
  labels?: readonly string[];
  /** line for a trend, bar for amounts, cell for how busy each period was. */
  form?: "line" | "bar" | "cell";
}

/** A trend the size of a word, for table rows and stat cards. No axis, no grid. */
export function sparkline(options: SparkOptions): Chart {
  const own = base(options);
  const { form = "line", labels = [] } = options;
  // Array.from, because map skips the holes of a sparse list.
  const values = Array.from(options.values, known);
  const data = values.filter(isNumber);
  const hasData = data.length > 0;
  const high = form === "line" ? Math.max(...data) : Math.max(0, ...data);
  const low = form === "line" ? Math.min(...data) : Math.min(0, ...data);
  const share = (value: number) =>
    high === low ? 0.5 : (value - low) / (high - low);
  const last = lastIndex(values);
  return chart({ ...options, empty: options.empty ?? "" }, hasData, {
    height: 24,
    fits: "stretch",
    grows: true,
    count: values.length,
    start: hasData ? last : undefined,
    read: (index) => ({
      title: labels[index] ?? "",
      rows: [row(options.label, values[index], own, own.color)],
    }),
    draw(width, height) {
      if (form === "line") {
        const xs = spread(values.length, 3, width - 3);
        const points = values.map((value, index): Point | null =>
          value === null
            ? null
            : [xs[index], height - 4 - share(value) * (height - 8)],
        );
        const parts = runs(points);
        const at = (index: number): Mark[] => {
          const spot = points[index];
          return spot ? [circle(spot[0], spot[1], 2.5, own.color)] : [];
        };
        return {
          grid: [],
          marks: parts.flatMap(({ items }) =>
            items.length === 1
              ? [circle(items[0][0], items[0][1], 1.5, own.color)]
              : [
                  shape(area(items, height), own.color, {
                    "fill-opacity": 0.1,
                  }),
                  line(bend(items, 2), own.color),
                ],
          ),
          rest: at(last),
          quiet: "after",
          find: (x) => nearest(xs, x),
          at: (index) => [xs[index], 0],
          live: (index) => [hairline(xs[index], 0, height), ...at(index)],
        };
      }
      const cell = width / Math.max(1, values.length);
      const xs = columns(values.length, width);
      const item = (index: number, full: boolean): Mark[] => {
        const value = values[index];
        if (form === "cell") {
          // Zero is an empty cell and a missing value is a fainter one.
          const side = Math.min(height, Math.max(1, cell - 2));
          return [
            bar(
              xs[index] - Math.max(1, cell - 2) / 2,
              (height - Math.min(side, 12)) / 2,
              Math.max(1, cell - 2),
              Math.min(side, 12),
              value === null || value === 0
                ? "var(--re-chart-track)"
                : soft(own.color, 20 + share(value) * 80),
              {
                ...(full ? { class: "re-chart-picked" } : {}),
                ...(value === null ? { "fill-opacity": 0.45 } : {}),
              },
            ),
          ];
        }
        if (value === null) return [];
        const zero =
          height - 1 - ((0 - low) / (high - low || 1)) * (height - 3);
        const y =
          height - 1 - ((value - low) / (high - low || 1)) * (height - 3);
        const thick = Math.max(1, Math.min(5, cell * 0.6));
        return [
          bar(
            xs[index] - thick / 2,
            Math.min(y, zero - 1),
            thick,
            Math.max(1.5, Math.abs(zero - y)),
            full ? own.color : soft(own.color, 48),
          ),
        ];
      };
      return {
        grid: [],
        marks: xs.map((_, index) => [
          "g",
          {},
          item(index, form === "bar" && index === last),
        ]),
        quiet: "others",
        find: (x) => nearest(xs, x),
        at: (index) => [xs[index], 0],
        live: (index) => item(index, true),
      };
    },
  });
}
