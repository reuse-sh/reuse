import type { Chart, Moment } from "./chart.js";
import { type Mark, round } from "./marks.js";
import {
  base,
  type ChartOptions,
  type ChartSeries,
  chart,
  level,
  type ResolvedSeries,
  row,
  seriesOf,
} from "./options.js";
import {
  AXIS_FROM,
  area,
  axisPill,
  bend,
  circle,
  dot,
  fade,
  goalLine,
  hairline,
  isNumber,
  label,
  lastIndex,
  line,
  nearest,
  niceTicks,
  nowDot,
  type Point,
  pill,
  shape,
  textWidth,
} from "./scale.js";

export interface LiveOptions extends ChartOptions {
  /** When each value was measured, in milliseconds as Date.now() gives them, oldest first. */
  times: readonly number[];
  /** The values of a chart with one series, which takes the chart's label as its name. */
  values?: readonly (number | null)[];
  series?: readonly ChartSeries[];
  /** How much time is in view. 30 by default. */
  seconds?: number;
  /** Seconds of silence after which the line breaks. Five times the usual pause between points by default. */
  gap?: number;
  /** Shades the area under a single line. On by default. */
  fill?: boolean;
  /** Starts the axis at the data instead of zero. The area is then left out. */
  fit?: boolean;
  /** A level to compare with. */
  goal?: { value: number; label?: string };
  /** Holds the picture still. Data that comes meanwhile shows when it goes on. */
  paused?: boolean;
  /** The time of a point, on the axis and in the tooltip. 14:03:27 by default. */
  clock?: (time: number) => string;
}

/** What one frame hands to the next. */
interface LiveMoment extends Moment {
  width: number;
  height: number;
  /** The clock of the page. */
  now: number;
  /** The time at the right end of the plot. */
  edge: number;
  /** How far the clock that stamps the points is ahead of the page's. */
  ahead: number;
  /** The newest point taken in. */
  last: number;
  /** The edge the scene was drawn for. */
  drawn: number;
  /** The data the scene was drawn from. */
  of: unknown;
  /** When the marker began to pulse. */
  beat: number;
  span: number;
  low: number;
  high: number;
  end: number;
  /** How visible each axis value is. */
  ticks: ReadonlyMap<number, number>;
  /** By series, how far each new point still is from its place. */
  shifts: readonly ReadonlyMap<number, number>[];
  /** By series, the value at the right end. */
  heads: readonly (number | null)[];
}

/** A live chart carries its data, for the one that pauses it. */
interface LiveChart extends Chart {
  times: readonly number[];
  series: readonly ResolvedSeries[];
}

/** Milliseconds in which about two thirds of any change are made. */
const EASE = 140;
const BEAT = 1000;
const STEPS = [
  1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 21600, 86400,
].map((seconds) => seconds * 1000);

/** 14:03:27 */
const clockOf = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
}).format;

/** The first place in times at or after a time, sought from the end, where the time in view is. */
function placeOf(times: readonly number[], time: number) {
  let place = times.length;
  while (times[place - 1] >= time) place -= 1;
  return place;
}

/** The usual pause between the points of a feed. */
function pauseOf(times: readonly number[]) {
  const latest = times.slice(-60);
  const pauses = latest
    .slice(1)
    .map((time, index) => time - latest[index])
    .sort((a, b) => a - b);
  return pauses[pauses.length >> 1] ?? 1000;
}

/** A value as it happens: the line moves with the clock and new points ease in. */
export function liveChart(options: LiveOptions): Chart {
  const own = base(options);
  const { paused = false } = options;
  // A copy, because a feed is often one array that grows while the chart is shown.
  const times = options.times.slice();
  const series = seriesOf({ ...options, labels: times });
  const single = series.length === 1 ? series[0] : undefined;
  const goal = level(options.goal, options.goal?.value);
  const span = Math.max(1, options.seconds ?? 30) * 1000;
  const pause = pauseOf(times);
  const gap =
    options.gap === undefined ? Math.max(1500, 5 * pause) : options.gap * 1000;
  const clock = options.clock ?? clockOf;
  const isFilled = (options.fill ?? true) && !options.fit && Boolean(single);
  const hasData = series.some((entry) => lastIndex(entry.values) >= 0);
  const newest = times[times.length - 1] ?? 0;

  /** What a line says at a time: between two points as it is drawn, and after the last one while it holds. */
  function valueAt(
    of: (index: number) => number | null | undefined,
    index: number,
    time = times[index],
  ) {
    let next = index;
    while (times[next] < time) next += 1;
    const from = of(next - 1);
    const to = of(next);
    const start = times[next - 1];
    if (time !== times[index] && isNumber(from)) {
      if (next === times.length && time - start <= gap) return from;
      const pause = times[next] - start;
      if (isNumber(to) && pause <= gap)
        return from + ((to - from) * (time - start)) / pause;
    }
    // Off the line only a point right under the pointer is read.
    return Math.abs(times[index] - time) <= span / 100
      ? (of(index) ?? null)
      : null;
  }

  function play(
    given: Moment | undefined,
    now: number,
    width: number,
    height: number,
    id: string,
    calm: boolean,
  ): LiveMoment {
    let before = given as LiveMoment | undefined;
    // Older points than before are another feed. While paused any other points are, and it starts at its own time.
    if (before && (paused ? newest !== before.last : newest < before.last))
      before = undefined;
    const rest = before ? Math.max(0, now - before.now) : 0;
    // After a stop, such as a reading, the time that passed is made up for instead of skipped.
    const step = rest > 250 ? 16 : rest;
    const left = calm ? 0 : Math.exp(-step / EASE);
    const isNew = before !== undefined && !paused && newest > before.last;

    // The edge is the page's clock, set by the points: their clock may be another one, and late.
    let ahead = before?.ahead ?? newest - now;
    if (isNew) {
      const seen = newest - now;
      ahead = seen > ahead ? seen : ahead + (seen - ahead) * 0.05;
    }
    let edge = now + ahead;
    if (before) {
      const behind = before.edge + step - edge;
      if (paused) edge = before.edge;
      else if (Math.abs(behind) > span) before = undefined;
      else edge += behind * left;
    }

    /** From where it was toward where it belongs. All go by one factor, so the line stays in its range. */
    let isEasing = false;
    const ease = (from: number | undefined, to: number, tiny: number) => {
      if (!before || from === undefined) return to;
      isEasing ||= from !== to;
      const away = (from - to) * left;
      return Math.abs(away) < tiny ? to : to + away;
    };
    const view = ease(before?.span, span, 1);
    const start = edge - view;
    const from = Math.max(0, placeOf(times, start) - 1);
    // Half a millisecond for the rounding of the clocks.
    const to = placeOf(times, edge + 0.5);

    let least = Infinity;
    let most = -Infinity;
    const reach = (value: number) => {
      least = Math.min(least, value);
      most = Math.max(most, value);
    };
    if (goal) reach(goal.value);
    if (!options.fit) reach(0);
    let isWhole = true;
    // With the points the line is on its way to.
    for (const { values } of series)
      for (let index = from; index < times.length; index += 1) {
        const value = values[index];
        if (!isNumber(value)) continue;
        reach(value);
        isWhole &&= Number.isInteger(value);
      }
    const levels = niceTicks(
      most < least ? 0 : least,
      most < least ? 1 : most,
      height < 130 ? 2 : 3,
      isWhole,
    );
    const floor = levels[0];
    const ceiling = levels[levels.length - 1];
    const tiny = (ceiling - floor) / 2000;
    const shifts = series.map(({ values }, order) => {
      const kept = new Map<number, number>();
      for (const [time, away] of before?.shifts[order] ?? [])
        if (Math.abs(away * left) > tiny) kept.set(time, away * left);
      const head = before?.heads[order];
      if (before && isNew && !calm && isNumber(head))
        for (
          let index = times.length - 1;
          times[index] > before.last;
          index -= 1
        ) {
          const value = values[index];
          if (value !== null) kept.set(times[index], head - value);
        }
      return kept;
    });

    let lowest = Infinity;
    let highest = -Infinity;
    /** By series, the runs of its line as times and values, cut at both sides of the time in view. */
    const paths = series.map(({ values }, order) => {
      const runs: Point[][] = [];
      let open: Point[] | undefined;
      let time = 0;
      let value = 0;
      const put = (at: number, value: number) => {
        open?.push([at, value]);
        lowest = Math.min(lowest, value);
        highest = Math.max(highest, value);
      };
      const add = (at: number, to: number) => {
        if (open && at - time > gap) open = undefined;
        const isOpen = open !== undefined;
        if (!open) {
          open = [];
          runs.push(open);
        }
        if (at >= start) {
          if (isOpen && time < start)
            put(start, value + ((to - value) * (start - time)) / (at - time));
          put(at, to);
        }
        time = at;
        value = to;
      };
      const shown = (index: number) =>
        (values[index] ?? 0) + (shifts[order].get(times[index]) ?? 0);
      for (let index = from; index < to; index += 1)
        if (values[index] === null) open = undefined;
        else add(times[index], shown(index));
      if (!open) return { runs, head: null };
      const coming = times[to];
      // Either the next point is known already and the line is on its way there, or the last one holds.
      if (isNumber(values[to]) && coming - time <= gap)
        add(
          edge,
          value + ((shown(to) - value) * (edge - time)) / (coming - time),
        );
      else if (edge - time <= gap) add(edge, value);
      else {
        put(edge, value);
        open.pop();
        return { runs, head: value, silent: Math.max(start, time) };
      }
      return { runs, head: value };
    });
    // Older points that come into view as the time widens are inside at once.
    const low = Math.min(ease(before?.low, floor, tiny), lowest);
    const high = Math.max(ease(before?.high, ceiling, tiny), highest);

    // The newest value at once, also while the line is still on its way there after a stop.
    const latest = single?.values[times.length - 1] ?? null;
    const hasAxis = hasData && width >= AXIS_FROM;
    const said = latest === null || !hasAxis ? "" : own.format(latest);
    const names = levels.concat(goal ? [goal.value] : []).map(own.tick);
    const gutter = hasAxis
      ? Math.max(
          ...names.map((name) => textWidth(name) + 12),
          said ? textWidth(said) + 24 : 0,
        )
      : 9;
    const end = ease(
      before?.width === width ? before.end : undefined,
      Math.max(1, width - gutter),
      0.2,
    );

    const ticks = new Map<number, number>();
    for (const value of new Set([...(before?.ticks.keys() ?? []), ...levels])) {
      const shown = ease(
        before ? (before.ticks.get(value) ?? 0) : undefined,
        levels.includes(value) ? 1 : 0,
        0.02,
      );
      if (shown > 0) ticks.set(value, shown);
    }

    const last = before?.beat ?? -Infinity;
    const beat = isNew && !calm && now - last >= BEAT ? now : last;
    const isSettled =
      before !== undefined &&
      !isNew &&
      now - beat >= BEAT &&
      !isEasing &&
      shifts.every((shift) => shift.size === 0);
    const next = {
      width,
      height,
      now,
      edge,
      ahead,
      last: newest,
      of: series,
      beat,
      span: view,
      low,
      high,
      end,
      ticks,
      shifts,
      rests: (paused || !hasData) && isSettled,
    };
    // A quarter of a pixel is the least a reader could see move.
    if (
      before &&
      isSettled &&
      before.of === series &&
      width === before.width &&
      height === before.height &&
      Math.abs(edge - before.drawn) * (end / view) < 0.25
    )
      return { ...before, ...next };

    const top = 14;
    const bottom = Math.max(top + 1, height - 26);
    const x = (time: number) => end - ((edge - time) / view) * end;
    const y = (value: number) =>
      bottom - ((value - low) / (high - low)) * (bottom - top);

    const marks: Mark[] = isFilled
      ? [["defs", {}, [fade(`${id}-fade`, series[0].color)]]]
      : [];
    const heads = paths.map((path) => path.head);
    series.forEach(({ name, color }, order) => {
      const { runs, head, silent } = paths[order];
      const inside: Mark[] = [];
      for (const run of runs) {
        const points = run.map(([time, value]): Point => [x(time), y(value)]);
        if (points.length === 1)
          inside.push(circle(points[0][0], points[0][1], 2, color));
        if (points.length < 2) continue;
        if (isFilled)
          inside.push(
            shape(
              area(points, Math.min(bottom, Math.max(top, y(0)))),
              `url(#${id}-fade)`,
            ),
          );
        inside.push(line(bend(points), color));
      }
      if (silent !== undefined && head !== null)
        inside.push(
          line(
            `M${round(x(silent))} ${round(y(head))}H${round(end)}`,
            color,
            1.5,
            {
              class: "re-chart-ahead",
            },
          ),
        );
      marks.push(["g", { "data-name": name }, inside]);
    });

    const head = said && isNumber(heads[0]) ? y(heads[0]) : undefined;
    const grid: Mark[] = [];
    const add = (mark: Mark, opacity: number) => {
      const [tag, attributes, content] = mark;
      if (opacity > 0)
        grid.push(
          opacity < 1 ? [tag, { ...attributes, opacity }, content] : mark,
        );
    };
    // The value at the head and the goal stand on the axis, so a label under them steps back.
    const addName = (at: number, mark: Mark, opacity: number) =>
      add(
        mark,
        head === undefined
          ? opacity
          : Math.min(opacity, (Math.abs(at - head) - 13) / 6),
      );
    const away = (at: number) => (goal ? Math.abs(at - y(goal.value)) : 100);
    for (const [value, opacity] of ticks) {
      const at = y(value);
      if (at < top - 1 || at > bottom + 1) continue;
      add(
        [
          "path",
          {
            d: `M0 ${Math.round(at) + 0.5}H${round(end)}`,
            class: value === 0 ? "re-chart-base" : "re-chart-grid-line",
          },
        ],
        // The line of the goal takes the place of the one under it.
        value === 0 ? opacity : Math.min(opacity, away(at) - 2),
      );
      if (hasAxis)
        addName(
          at,
          label(width, at + 4, own.tick(value), "end"),
          Math.min(opacity, (away(at) - 10) / 6),
        );
    }
    // A new goal comes into view with the axis that makes room for it.
    if (goal && y(goal.value) > top - 1 && y(goal.value) < bottom + 1)
      for (const mark of goalLine(
        y(goal.value),
        end,
        width,
        own.tick(goal.value),
      ))
        if (mark[0] === "text") addName(y(goal.value), mark, 1);
        else add(mark, 1);
    if (hasData) {
      const name = (stride: number, time: number) =>
        options.clock?.(time) ??
        clockOf(time).slice(0, stride < 60_000 ? 8 : 5);
      const stride =
        STEPS.find(
          (each) => (each / view) * end >= textWidth(name(each, edge)) + 28,
        ) ?? 86_400_000;
      const wide = textWidth(name(stride, edge));
      const first = Math.ceil(start / stride) * stride;
      for (let time = first; time <= edge; time += stride) {
        const at = x(time);
        add(
          label(at, height - 5, name(stride, time), "middle"),
          // Labels come and go at the sides instead of being cut.
          Math.min(at - wide / 2 + 6, end - at, width - at - wide / 2 + 6) / 14,
        );
      }
    }

    const live: Mark[] = [];
    series.forEach((entry, order) => {
      const value = heads[order];
      if (value === null) return;
      const at = y(value);
      const isSilent = paths[order].silent !== undefined;
      if (isSilent || !single) {
        live.push(
          dot(end, at, isSilent ? "var(--re-chart-quiet)" : entry.color),
        );
        return;
      }
      const part = (now - beat) / BEAT;
      if (part < 1)
        live.push(
          circle(end, at, 8 + 8 * (1 - (1 - part) ** 3), entry.color, {
            "fill-opacity": 0.2 * (1 - part),
          }),
        );
      live.push(nowDot(end, at, entry.color));
    });
    if (head !== undefined) {
      const wide = textWidth(said) + 12;
      live.push(
        ...pill(
          width - wide,
          head - 9,
          wide,
          said,
          paths[0].silent ? " re-chart-pill-quiet" : "",
        ),
      );
    }

    const first = Math.max(
      0,
      Math.min(times.length - 1, placeOf(times, start)),
    );
    const seen = times.slice(first, Math.max(to, first + 1));
    const spot = (time: number) => Math.min(end, Math.max(0, x(time)));
    return {
      ...next,
      heads,
      drawn: edge,
      scene: {
        grid,
        marks,
        rest: live,
        quiet: "after",
        first,
        end,
        find: (at) => first + nearest(seen.map(x), at),
        at: (index, time = times[index]) => [spot(time), top],
        // From the first point or the left end to the present.
        time: (at) =>
          Math.min(
            edge,
            Math.max(start, times[0], edge - (1 - at / end) * view),
          ),
        live: (index, time = times[index]) => [
          ...live,
          hairline(spot(time), top - 4, bottom),
          ...series.flatMap(({ values, color }, order) => {
            const value = valueAt(
              (index) =>
                isNumber(values[index])
                  ? values[index] + (shifts[order].get(times[index]) ?? 0)
                  : null,
              index,
              time,
            );
            return value === null ? [] : [dot(spot(time), y(value), color)];
          }),
          axisPill([spot(time)], [clock(time)], 0, bottom, width, grid),
        ],
      },
    };
  }

  const drawn = chart(options, hasData, {
    height: 160,
    fits: "stretch",
    grows: true,
    count: times.length,
    start: times.length - 1,
    legend: series.map(({ name, color, values }) => {
      const value = values[values.length - 1] ?? null;
      return { name, color, value: row(name, value, own).value };
    }),
    read(index, time = times[index]) {
      const brief = series.map(({ name, color, values }) => {
        const value = valueAt((at) => values[at], index, time);
        // What is counted in whole numbers has no half between two points.
        const isWhole = !values.some((each) => (each ?? 0) % 1);
        return row(
          name,
          value !== null && isWhole ? Math.round(value) : value,
          own,
          color,
        );
      });
      const target = goal
        ? [row(goal.label ?? own.words.target, goal.value, own)]
        : [];
      return { title: clock(time), rows: [...brief, ...target], brief };
    },
    play,
    time: (index) => times[index],
    seek(time) {
      const index = nearest(times, time);
      // Further from every point there is no line to read.
      return Math.abs(times[index] - time) <= gap / 2 ? index : -1;
    },
    view: [
      span,
      paused,
      goal?.value,
      options.fit,
      ...series.map(({ color }) => color),
    ].join(),
    after(shown) {
      const { times, series: held } = shown as Partial<LiveChart>;
      if (
        paused &&
        shown.count > 0 &&
        !shown.loading &&
        times &&
        // Other names are other data, which a pause has nothing to keep of.
        held?.length === series.length &&
        held.every(({ name }, order) => name === series[order].name)
      )
        return liveChart({
          ...options,
          times,
          series: series.map((entry, order) => ({
            ...entry,
            values: held[order].values,
          })),
        });
      return drawing;
    },
    draw: (width, height, id) =>
      play(undefined, newest, width, height, id, true).scene,
  });
  const drawing: LiveChart = { ...drawn, times, series };
  return drawing;
}
