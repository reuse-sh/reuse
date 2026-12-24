import type { Chart } from "./chart.js";
import type { Mark } from "./marks.js";
import { base, type ChartOptions, chart, row } from "./options.js";
import {
  axisLabels,
  axisPill,
  bar,
  columns,
  frame,
  isNumber,
  label,
  lastIndex,
  niceTicks,
  slot,
} from "./scale.js";

export interface RangeOptions extends ChartOptions {
  labels: readonly string[];
  ticks?: readonly string[];
  /** The lowest and highest value of each interval. Null leaves a gap. */
  ranges: readonly (readonly [low: number, high: number] | null)[];
}

/** How far a value swung within each interval, with the two extremes named. */
export function rangeChart(options: RangeOptions): Chart {
  const own = base(options);
  const { labels } = options;
  const names = options.ticks ?? labels;
  const ranges = labels.map((_, index) => {
    const pair = options.ranges[index];
    return pair && isNumber(pair[0]) && isNumber(pair[1])
      ? { low: Math.min(...pair), high: Math.max(...pair) }
      : null;
  });
  const known = ranges.filter((range) => range !== null);
  const low = Math.min(...known.map((range) => range.low));
  const high = Math.max(...known.map((range) => range.high));
  const hasData = known.length > 0;
  const lowest = ranges.findIndex((range) => range?.low === low);
  const highest = ranges.findIndex((range) => range?.high === high);
  return chart(options, hasData, {
    height: 180,
    fits: "stretch",
    grows: true,
    count: labels.length,
    start: hasData ? lastIndex(ranges) : undefined,
    read: (index) => ({
      title: labels[index],
      rows: ranges[index]
        ? [
            row(own.words.high, ranges[index]?.high ?? null, own, own.color),
            row(own.words.low, ranges[index]?.low ?? null, own),
          ]
        : [row(options.label, null, own)],
    }),
    draw(width, height) {
      const plot = frame(width, height, {
        ticks: hasData ? niceTicks(low, high, height < 130 ? 2 : 3) : [0, 1],
        format: own.tick,
        top: 20,
        foot: 16,
        bare: !hasData,
      });
      const { end, bottom, top, y } = plot;
      const xs = columns(labels.length, end);
      const cell = end / Math.max(1, labels.length);
      const thick = Math.max(1.5, Math.min(6, cell * 0.4));
      const column = (index: number): Mark[] => {
        const range = ranges[index];
        if (!range) return [];
        const tall = Math.max(thick, y(range.low) - y(range.high));
        return [
          bar(xs[index] - thick / 2, y(range.high), thick, tall, own.color),
        ];
      };
      const inside = (index: number, text: string) => {
        const half = Math.min(end / 2, text.length * 3.4);
        return Math.max(half, Math.min(end - half, xs[index]));
      };
      const grid = [...plot.grid, ...axisLabels(xs, names, height - 5, end)];
      const rest: Mark[] = [];
      if (hasData) {
        const top = own.format(high);
        const under = own.format(low);
        rest.push(
          label(inside(highest, top), y(high) - 6, top, "middle", "strong"),
        );
        if (high > low)
          rest.push(
            label(
              inside(lowest, under),
              y(low) + 14,
              under,
              "middle",
              "strong",
            ),
          );
      }
      return {
        grid,
        marks: xs.map((_, index) => ["g", {}, column(index)]),
        rest,
        quiet: "others",
        find: (x) =>
          x < 0 || x > width
            ? -1
            : Math.min(labels.length - 1, Math.max(0, Math.floor(x / cell))),
        end,
        at: (index) => [xs[index], top],
        live: (index) => [
          slot(xs[index], cell, 0, bottom),
          ...column(index),
          axisPill(xs, names, index, bottom, width, grid),
        ],
      };
    },
  });
}
