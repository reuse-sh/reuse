import type { Chart } from "./chart.js";
import { soft } from "./color.js";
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
  axisLabels,
  axisPill,
  bar,
  circle,
  columns,
  frame,
  goalLine,
  isNumber,
  known,
  label,
  lastIndex,
  line,
  namedAt,
  niceTicks,
  portions,
  slot,
  total,
} from "./scale.js";

export interface BarOptions extends TimeOptions {
  /**
   * How an amount is drawn. bar suits most data, pin a few exact values, stroke forty or more
   * points, dot things people count.
   */
  form?: "bar" | "pin" | "stroke" | "dot";
  /** The bar in full colour while the others step back: the last one by default, "high", an index, or none. */
  highlight?: "last" | "high" | "none" | number;
  /**
   * Index of the current bar. Its name stays on the axis in place of the highlighted one, unless it
   * would touch the last one.
   */
  now?: number;
  /** The level to reach. Bars below it step back further. */
  goal?: { value: number; label?: string };
  /** A track behind each bar up to this value, for progress toward the same goal every day. */
  track?: number;
  /** How much one dot stands for, in the dot form. A round number by default, and more when the dots would not fit. */
  unit?: number;
}

/** Amounts by day, week or category, whole or split into parts. */
export function barChart(options: BarOptions): Chart {
  const own = base(options);
  const { labels, highlight = "last" } = options;
  const goal = level(options.goal, options.goal?.value);
  const track = known(options.track) ?? undefined;
  const now = pointAt(options.now, labels);
  const names = options.ticks ?? labels;
  const series = seriesOf(options);
  const single = series.length === 1 ? series[0] : undefined;
  // Dots and pins stand for one amount, so several series are stacked as bars.
  const form =
    !options.form || (!single && options.form !== "stroke")
      ? "bar"
      : options.form;
  const ups = labels.map((_, at) =>
    total(series.map((entry) => Math.max(0, entry.values[at] ?? 0))),
  );
  const downs = labels.map((_, at) =>
    total(series.map((entry) => Math.min(0, entry.values[at] ?? 0))),
  );
  const sums = labels.map((_, at) =>
    series.every((entry) => entry.values[at] === null)
      ? null
      : total(series.map((entry) => entry.values[at])),
  );
  const last = lastIndex(sums);
  const whole = series.every((entry) =>
    entry.values.every((value) => value === null || Number.isInteger(value)),
  );
  const hasData = last >= 0;
  const high = Math.max(0, ...ups, goal?.value ?? 0, track ?? 0);
  const low = Math.min(0, ...downs, goal?.value ?? 0);
  const bright =
    highlight === "last"
      ? last
      : highlight === "high"
        ? sums.reduce<number>(
            (best, value, at) =>
              value !== null && (best < 0 || value > (sums[best] ?? 0))
                ? at
                : best,
            -1,
          )
        : highlight === "none"
          ? -1
          : highlight;
  const strong = now === undefined ? bright : namedAt(names, now);

  return chart(options, hasData, {
    height: 160,
    fits: "stretch",
    grows: true,
    legend: series.map(({ name, color, values }) =>
      values.some(isNumber)
        ? {
            name,
            color,
            value: own.format(total(values)),
          }
        : { name, color, value: own.words.none },
    ),
    count: labels.length,
    start: hasData ? last : undefined,
    read(index) {
      // Every part has its row on every day, so the tooltip keeps its height along the axis.
      const rows = series
        .filter(() => single || sums[index] !== null)
        .map((entry) => row(entry.name, entry.values[index], own, entry.color));
      if (!single) rows.push(row(own.words.total, sums[index], own));
      if (goal) rows.push(row(goal.label ?? own.words.target, goal.value, own));
      else if (track !== undefined)
        rows.push(row(own.words.target, track, own));
      const brief = [
        row(single?.name ?? options.label, sums[index], own, single?.color),
      ];
      return { title: labels[index], rows, brief };
    },
    draw(width, height) {
      const labelled =
        form === "bar" && single !== undefined && highlight === "high";
      const plot = frame(width, height, {
        ticks: niceTicks(low, high, height < 130 ? 2 : 4, whole),
        format: own.tick,
        top: labelled ? 20 : 8,
        skip: goal?.value,
        bare:
          !hasData ||
          (!goal &&
            (form === "dot" || (track !== undefined && form === "bar"))),
      });
      const { end, bottom, top, y } = plot;
      const xs = columns(labels.length, end);
      const cell = end / Math.max(1, labels.length);
      const zero = y(0);
      const thick =
        form === "stroke"
          ? Math.min(1.5, cell * 0.6)
          : Math.max(
              1,
              // Several colors in one column weigh more, so a stack is slimmer.
              Math.min(single ? 14 : 8, cell * 0.62, Math.max(1, cell - 1.5)),
            );
      const grid: Mark[] = [];
      if (track !== undefined && form === "bar")
        xs.forEach((x) => {
          grid.push(
            bar(
              x - thick / 2,
              y(track),
              thick,
              zero - y(track),
              "var(--re-chart-track)",
            ),
          );
        });
      else grid.push(...plot.grid);
      // Dots: one dot is a round amount, so a column is counted, not measured.
      const size = Math.min(9, Math.max(4, cell));
      const fits = Math.max(1, Math.floor((zero - top) / size));
      const least = Math.max(high, 1e-9) / fits;
      const round = niceTicks(0, least, 1)[1] ?? 1;
      const unit =
        isNumber(options.unit) && options.unit > 0
          ? options.unit * Math.max(1, Math.ceil(least / options.unit - 1e-9))
          : // Half a person is no unit.
            round > 1 && !Number.isInteger(round)
            ? round * 2
            : round;

      if (goal) {
        // Dots stand on their own scale, and the goal has to stand on the same one.
        const at =
          form === "dot" ? zero - (goal.value / unit) * size : y(goal.value);
        grid.push(...goalLine(at, end, width, own.tick(goal.value)));
      }
      grid.push(
        ...axisLabels(
          xs,
          names,
          height - 5,
          end,
          strong < 0 ? undefined : strong,
          true,
        ),
      );

      const tone = (at: number, color: string, full: boolean) => {
        if (full || highlight === "none" || !single) return color;
        const value = sums[at] ?? 0;
        if (goal) return soft(color, value >= goal.value ? 62 : 28);
        return soft(color, 48);
      };
      const column = (at: number, full: boolean): Mark[] => {
        const x = xs[at];
        if (sums[at] === null) return [];
        if (single && form !== "bar") {
          const value = sums[at] ?? 0;
          const color = tone(at, single.color, full);
          if (form === "dot") {
            // Any amount above zero shows at least one dot.
            const dots = Math.min(
              fits,
              value > 0 ? Math.max(1, Math.round(value / unit)) : 0,
            );
            return Array.from({ length: dots }, (_, index) =>
              circle(
                x,
                zero - (index + 0.5) * size,
                size * 0.29,
                index === dots - 1 ? single.color : color,
              ),
            );
          }
          return [
            line(
              `M${x} ${zero}V${y(value)}`,
              form === "pin" ? soft(single.color, full ? 60 : 36) : color,
              form === "pin" ? 1.5 : thick,
              form === "stroke" ? { "stroke-linecap": "butt" } : {},
            ),
            ...(form === "pin"
              ? [circle(x, y(value), 4, single.color)]
              : at === bright && full
                ? [circle(x, y(value), 3, single.color)]
                : []),
          ];
        }
        const gap = single ? 0 : 2;
        // A part is at least as tall as it is wide: a dot can be told from a line of the grid.
        const least = single ? 3 : thick + gap;
        const found: Mark[] = [];
        const shares = (way: 1 | -1) =>
          portions(
            series.map((entry) =>
              Math.max(0, way * (zero - y(entry.values[at] ?? 0))),
            ),
            least,
          );
        const ups = shares(1);
        const downs = shares(-1);
        let high = zero;
        let low = zero;
        series.forEach(({ name, color }, order) => {
          const length = ups[order] || downs[order];
          if (!length) return;
          if (ups[order]) high -= length;
          found.push(
            bar(
              x - thick / 2,
              (ups[order] ? high : low) + gap / 2,
              thick,
              length - gap,
              tone(at, color, full),
              { "data-name": name },
            ),
          );
          if (downs[order]) low += length;
        });
        if (found.length === 0)
          found.push(circle(x, zero - 2, 1.5, "var(--re-chart-rest)"));
        return found;
      };
      const marks: Mark[] = xs.map((_, at) => [
        "g",
        {},
        column(at, at === bright),
      ]);
      if (form === "dot")
        grid.splice(
          0,
          plot.grid.length,
          ...xs.map(
            (x): Mark => [
              "path",
              {
                d: `M${x} ${zero - size / 2}V${zero - (fits - 0.5) * size - 0.01}`,
                class: "re-chart-dots",
                "stroke-width": size * 0.58,
                "stroke-dasharray": `0 ${size}`,
              },
            ],
          ),
        );
      const value = bright >= 0 ? sums[bright] : null;
      const rest: Mark[] =
        labelled && value !== null && value !== undefined
          ? [
              label(
                Math.max(16, Math.min(end - 16, xs[bright])),
                y(value) - 7,
                own.axis(value),
                "middle",
                "strong",
              ),
            ]
          : [];
      return {
        grid,
        marks,
        rest,
        quiet: "others",
        find: (x) =>
          x < 0 || x > width
            ? -1
            : Math.min(labels.length - 1, Math.max(0, Math.floor(x / cell))),
        end,
        at: (index) => [xs[index], top],
        live: (index) => [
          slot(xs[index], cell, top, bottom),
          ["g", {}, column(index, true)],
          axisPill(xs, names, index, bottom, width, grid),
        ],
      };
    },
  });
}
