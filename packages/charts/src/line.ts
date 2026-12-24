import type { Chart } from "./chart.js";
import { paint } from "./color.js";
import type { Mark } from "./marks.js";
import {
  base,
  chart,
  level,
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
  fade,
  frame,
  hairline,
  isNumber,
  known,
  label,
  lastIndex,
  line,
  nearest,
  niceTicks,
  nowDot,
  type Point,
  runs,
  shape,
  spread,
} from "./scale.js";

export interface LineOptions extends TimeOptions {
  /** Shades the area under a single line. On by default. */
  fill?: boolean;
  /** Steps for values that hold until they change, such as a queue or a price. */
  step?: boolean;
  /** Starts the axis at the data instead of zero. The area is then left out. */
  fit?: boolean;
  /** Index of the current point. Everything after it is a forecast, drawn dotted. */
  now?: number;
  /** The likely range of the forecast, one low and high per label. */
  range?: {
    low: readonly (number | null)[];
    high: readonly (number | null)[];
  };
  /** The band where values should stay. */
  band?: { from: number; to: number; label?: string };
  /** The level to reach. With split, the line is green above it and red below. */
  goal?: { value: number; label?: string; split?: boolean };
  /** Things that happened, marked on the axis and named in the tooltip. */
  events?: readonly { at: number; label: string }[];
  /** Marks the highest point with its value. */
  peak?: boolean;
}

/** A value over time: its trend, its target, and where it is heading. */
export function lineChart(options: LineOptions): Chart {
  const own = base(options);
  const { labels, now, range, step = false } = options;
  const band = level(options.band, options.band?.from, options.band?.to);
  const goal = level(options.goal, options.goal?.value);
  const names = options.ticks ?? labels;
  const series = seriesOf(options);
  const single = series.length === 1 ? series[0] : undefined;
  // Above and below take the colors, so only one line can be split.
  const split = Boolean(goal?.split && single);
  const lows = labels.map((_, index) => known(range?.low[index]));
  const highs = labels.map((_, index) => known(range?.high[index]));
  const data = series.flatMap((entry) => entry.values).filter(isNumber);
  const hasData = data.length > 0;
  const reach = [
    ...data,
    ...lows.filter(isNumber),
    ...highs.filter(isNumber),
    ...(band ? [band.from, band.to] : []),
    ...(goal ? [goal.value] : []),
    ...(options.fit ? [] : [0]),
  ];
  const low = reach.length ? Math.min(...reach) : 0;
  const high = hasData ? Math.max(...reach) : 1;
  const filled =
    (options.fill ?? true) && !options.fit && single !== undefined && !split;
  const events = new Map(
    options.events?.map((event) => [event.at, event.label]),
  );
  const lastKnown = single ? lastIndex(single.values) : -1;
  const current = isNumber(now)
    ? Math.max(0, Math.min(labels.length - 1, Math.round(now)))
    : undefined;

  return chart(options, hasData, {
    height: 160,
    fits: "stretch",
    grows: true,
    legend: series.map((entry) => {
      const value = entry.values[current ?? lastIndex(entry.values)];
      return {
        name: entry.name,
        color: entry.color,
        value: isNumber(value) ? own.format(value) : undefined,
      };
    }),
    count: labels.length,
    start: current ?? (lastKnown < 0 ? undefined : lastKnown),
    read(index) {
      const isAhead = current !== undefined && index > current;
      const rows = series.map((entry) =>
        row(entry.name, entry.values[index], own, entry.color),
      );
      if (highs[index] !== null)
        rows.push(row(own.words.high, highs[index], own));
      if (lows[index] !== null) rows.push(row(own.words.low, lows[index], own));
      if (band)
        rows.push({
          name: band.label ?? own.words.target,
          value: `${own.format(Math.min(band.from, band.to))} – ${own.format(Math.max(band.from, band.to))}`,
        });
      if (goal) rows.push(row(goal.label ?? own.words.target, goal.value, own));
      const event = events.get(index);
      return {
        title: `${labels[index]}${isAhead ? `, ${own.words.forecast}` : ""}${event ? `, ${event}` : ""}`,
        rows,
      };
    },
    draw(width, height, id) {
      const plot = frame(width, height, {
        ticks: niceTicks(low, high, height < 130 ? 2 : 3),
        format: own.tick,
        top: options.peak || current !== undefined ? 18 : 8,
        skip: goal?.value,
        bare: !hasData,
      });
      const { end, bottom, top, y } = plot;
      const cell = end / Math.max(1, labels.length);
      const xs = step
        ? spread(labels.length, cell / 2, end - cell / 2)
        : spread(labels.length, 0, end);
      const floor = Math.min(bottom, Math.max(top, y(0)));
      const grid: Mark[] = [];
      if (band) {
        const from = y(Math.min(band.from, band.to));
        const to = y(Math.max(band.from, band.to));
        const color = single?.color ?? own.color;
        grid.push([
          "rect",
          {
            x: 0,
            y: to,
            width: end,
            height: Math.max(1, from - to),
            fill: color,
            "fill-opacity": 0.1,
          },
        ]);
        if (band.label)
          grid.push(label(6, from - to > 20 ? from - 5 : to - 5, band.label));
      }
      grid.push(...plot.grid);
      if (goal) {
        grid.push([
          "path",
          { d: `M0 ${y(goal.value)}H${end}`, class: "re-chart-goal" },
        ]);
        if (width >= 160)
          grid.push(
            label(
              width,
              y(goal.value) + 4,
              own.tick(goal.value),
              "end",
              "strong",
            ),
          );
      }
      for (const at of events.keys())
        if (xs[at] !== undefined)
          grid.push(
            shape(
              `M${xs[at] - 4} ${bottom}l4 -6l4 6Z`,
              single?.color ?? own.color,
            ),
          );
      grid.push(...axisLabels(xs, names, height - 5, end, current));

      const marks: Mark[] = [];
      if (filled)
        marks.push(["defs", {}, [fade(`${id}-fade`, series[0].color)]]);
      if (goal && split)
        marks.push([
          "defs",
          {},
          (["above", "below"] as const).map((side) => [
            "clipPath",
            { id: `${id}-${side}` },
            [
              [
                "rect",
                side === "above"
                  ? {
                      x: -4,
                      y: -20,
                      width: end + 8,
                      height: y(goal.value) + 20,
                    }
                  : { x: -4, y: y(goal.value), width: end + 8, height: height },
              ],
            ],
          ]),
        ]);
      for (const { items, start } of runs(
        highs.map((value, index) => {
          const under = lows[index];
          return value === null || under === null
            ? null
            : {
                up: [xs[index], y(value)] as Point,
                down: [xs[index], y(under)] as Point,
              };
        }),
      ))
        marks.push(
          shape(
            area(
              items.map((item) => item.up),
              items.map((item) => item.down),
            ),
            series[0]?.color ?? own.color,
            {
              "fill-opacity": 0.12,
              "data-start": start,
            },
          ),
        );
      const points = series.map((entry) =>
        entry.values.map((value, index): Point | null =>
          value === null ? null : [xs[index], y(value)],
        ),
      );
      const outline = (part: readonly Point[]) =>
        step
          ? part.flatMap(([x, value]): Point[] => [
              [x - cell / 2, value],
              [x + cell / 2, value],
            ])
          : part;
      const path = (part: readonly Point[]) =>
        bend(outline(part), step ? 0 : 4);
      series.forEach((entry, order) => {
        const inside: Mark[] = [];
        for (const { items, start } of runs(points[order])) {
          const cut =
            current === undefined
              ? items.length
              : Math.max(0, current - start + 1);
          const past = items.slice(0, cut);
          const ahead = items.slice(Math.max(0, cut - 1));
          if (past.length > 1 || (step && past.length === 1)) {
            if (filled)
              inside.push(
                shape(
                  step
                    ? `${path(past)}L${outline(past).at(-1)?.[0]} ${floor}L${outline(past)[0][0]} ${floor}Z`
                    : area(past, floor),
                  `url(#${id}-fade)`,
                ),
              );
            if (goal && split)
              for (const side of ["above", "below"] as const) {
                const color = paint(side === "above" ? "green" : "red");
                inside.push([
                  "g",
                  { "clip-path": `url(#${id}-${side})` },
                  [
                    shape(area(past, y(goal.value)), color, {
                      "fill-opacity": 0.13,
                    }),
                    line(path(past), color),
                  ],
                ]);
              }
            else inside.push(line(path(past), entry.color));
          } else if (past.length === 1)
            inside.push(circle(past[0][0], past[0][1], 2.5, entry.color));
          if (cut < items.length && ahead.length > 1)
            inside.push(
              line(path(ahead), entry.color, 1.5, { class: "re-chart-ahead" }),
            );
          else if (cut === 0)
            inside.push(
              circle(ahead[0][0], ahead[0][1], 2, "var(--re-chart-surface)", {
                stroke: entry.color,
              }),
            );
          if (!step && labels.length <= 12 && width / labels.length >= 24)
            for (const [x, value] of past)
              inside.push(circle(x, value, 2.5, entry.color));
        }
        marks.push(["g", { "data-name": entry.name }, inside]);
      });

      const rest: Mark[] = [];
      if (single && hasData) {
        const line = points[0];
        const at = current ?? lastKnown;
        const spot = line[at];
        const peak = options.peak
          ? single.values.reduce<number>(
              (best, value, index) =>
                value !== null &&
                (current === undefined || index <= current) &&
                (best < 0 || value > (single.values[best] ?? -Infinity))
                  ? index
                  : best,
              -1,
            )
          : -1;
        const tip = line[peak];
        if (tip && peak !== at)
          rest.push(
            circle(tip[0], tip[1], 3.5, "var(--re-chart-surface)", {
              stroke: single.color,
              "stroke-width": 1.5,
            }),
            label(
              tip[0],
              tip[1] - 9,
              own.format(single.values[peak] ?? 0),
              tip[0] < 20 ? "start" : tip[0] > end - 20 ? "end" : "middle",
              "strong",
            ),
          );
        if (spot && current !== undefined)
          rest.push(
            hairline(spot[0], 4, bottom),
            nowDot(spot[0], spot[1], single.color),
          );
        else if (spot && !split) rest.push(dot(spot[0], spot[1], single.color));
      }
      return {
        grid,
        marks,
        rest,
        quiet: "after",
        find: (x) => nearest(xs, x),
        at: (index) => [xs[index], top],
        live: (index) => [
          hairline(xs[index], top - 4, bottom),
          ...series.flatMap((entry, order) => {
            const spot = points[order][index];
            if (!spot) return [];
            const color =
              goal && split
                ? paint(
                    (entry.values[index] ?? 0) >= goal.value ? "green" : "red",
                  )
                : entry.color;
            return [dot(spot[0], spot[1], color)];
          }),
          axisPill(xs[index], bottom, names[index], width),
        ],
      };
    },
  });
}
