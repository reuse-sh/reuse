import type { Chart } from "./chart.js";
import { paint, soft } from "./color.js";
import type { Mark } from "./marks.js";
import { base, type ChartOptions, chart, percent, row } from "./options.js";
import {
  axisName,
  bar,
  circle,
  columns,
  isNumber,
  known,
  label,
  textWidth,
} from "./scale.js";

const DAY = 86_400_000;
const names = (options: Intl.DateTimeFormatOptions) => {
  const text = new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: "UTC",
  });
  return (date: Date) => text.format(date);
};
const monthName = names({ month: "short" });
const weekdayName = names({ weekday: "short" });
const dayName = names({ weekday: "short", month: "short", day: "numeric" });

export interface CalendarOptions extends ChartOptions {
  /** The first day, as "2026-01-05". Days are plain dates, so no time zone can shift them. */
  from: string;
  /** One value per day from there on. Null marks a day without data. */
  values: readonly (number | null)[];
  /** cell shows how much in four steps, dot whether a day counted at all. */
  form?: "cell" | "dot";
  /** The first day of the week: 1 for Monday, the default, or 0 for Sunday. */
  weekStart?: 0 | 1;
  /** Names for months and days, to translate them. */
  month?: (date: Date) => string;
  day?: (date: Date) => string;
  weekday?: (date: Date) => string;
}

/** The four steps of a calendar, split so that each holds about a quarter of the active days. */
export function calendarSteps(values: readonly (number | null)[]) {
  const active = values
    .filter((value): value is number => isNumber(value) && value > 0)
    .sort((a, b) => a - b);
  return [0.25, 0.5, 0.75].map(
    (part) => active[Math.floor(active.length * part)] ?? 0,
  );
}

/** Which days were busy, over months. */
export function calendarChart(options: CalendarOptions): Chart {
  const own = base({ ...options, color: options.color ?? "green" });
  const { form = "cell", weekStart = 1 } = options;
  // Array.from, because map skips the holes of a sparse list.
  const values = Array.from(options.values, known);
  const first = Date.parse(`${options.from}T00:00:00Z`);
  if (Number.isNaN(first))
    throw new RangeError("Calendar from must be a date such as 2026-01-05.");
  const dates = values.map((_, index) => new Date(first + index * DAY));
  const lead = values.length ? (dates[0].getUTCDay() - weekStart + 7) % 7 : 0;
  const weeks = Math.max(1, Math.ceil((values.length + lead) / 7));
  const steps = calendarSteps(values);
  const level = (value: number | null) =>
    !isNumber(value) || value <= 0
      ? 0
      : 1 + steps.filter((step) => value >= step).length;
  const shades = [
    "var(--re-chart-track)",
    ...[28, 52, 76, 100].map((share) => soft(own.color, share)),
  ];
  const {
    month: monthText = monthName,
    day: dayText = dayName,
    weekday: weekdayText = weekdayName,
  } = options;
  // Every other day is named, beside its row. 2026-01-04 is a Sunday.
  const rows = [0, 2, 4].map((at) =>
    weekdayText(new Date(Date.UTC(2026, 0, 4 + weekStart + at))),
  );
  const beside =
    Math.ceil(Math.max(...rows.map((name) => textWidth(name)))) + 8;
  const layout = (width: number) => {
    const left = width < 160 ? 0 : beside;
    // Narrow plots keep the newest weeks at a readable size instead of shrinking a year.
    const count = Math.max(1, Math.min(weeks, Math.floor((width - left) / 10)));
    const cell = Math.min(16, (width - left) / count);
    return { left, count, cell, skip: weeks - count };
  };
  return chart(options, values.some(isNumber), {
    height: (width) => Math.ceil(layout(width).cell * 7) + 20,
    legend:
      form === "dot"
        ? undefined
        : [
            { name: own.words.less },
            ...shades.map((color) => ({ color })),
            { name: own.words.more },
          ],
    count: values.length,
    read: (index) => ({
      title: dayText(dates[index]),
      rows: [
        row(
          options.label,
          isNumber(values[index]) ? values[index] : null,
          own,
          level(values[index]) ? own.color : undefined,
        ),
      ],
    }),
    draw(width) {
      const { left, cell, skip, count } = layout(width);
      const end = left + count * cell;
      const spot = (index: number) => {
        const at = index + lead;
        return [
          left + (Math.floor(at / 7) - skip) * cell,
          (at % 7) * cell,
        ] as const;
      };
      const mark = (index: number): Mark | null => {
        const [x, y] = spot(index);
        if (x < left) return null;
        const step = level(values[index]);
        const missing = isNumber(values[index]) ? {} : { "fill-opacity": 0.45 };
        if (form === "dot")
          return circle(
            x + cell / 2,
            y + cell / 2,
            cell * 0.32,
            step ? own.color : "var(--re-chart-track)",
            missing,
          );
        const gap = cell > 12 ? 3 : 2;
        return [
          "rect",
          {
            x,
            y,
            width: cell - gap,
            height: cell - gap,
            rx: 2.5,
            fill: shades[step],
            ...missing,
          },
        ];
      };
      const first = Math.max(0, skip * 7 - lead);
      const months: Mark[] = left
        ? rows.map((name, index) =>
            label(0, (index * 2 + 0.5) * cell + 3, name),
          )
        : [];
      let edge = -Infinity;
      dates.forEach((date, index) => {
        // A calendar that starts inside a month, or lost its first weeks, says where it starts.
        const isInside = date.getUTCDate() !== 1;
        if (isInside && index !== first) return;
        const [x] = spot(index);
        const month = monthText(date);
        const day = `${month} ${date.getUTCDate()}`;
        const next = dates.findIndex(
          (other, at) => at > index && other.getUTCDate() === 1,
        );
        const room = next < 0 ? Infinity : spot(next)[0] - x - 6;
        // The day gives way where it would push out the name of the next month.
        const name =
          isInside && (textWidth(day) <= room || textWidth(month) > room)
            ? day
            : month;
        const wide = textWidth(name);
        if (x < edge || x < left || x + wide > width) return;
        months.push(axisName(x, cell * 7 + 14, name));
        edge = x + wide + 6;
      });
      return {
        grid: months,
        marks: values.flatMap((_, index) => {
          const found = mark(index);
          return found ? [found] : [];
        }),
        row: 7,
        first,
        find(x, y) {
          if (x < left || y < 0 || y >= cell * 7 || x >= end) return -1;
          const index =
            (Math.floor((x - left) / cell) + skip) * 7 +
            Math.floor(y / cell) -
            lead;
          return index >= 0 && index < values.length ? index : -1;
        },
        at(index) {
          const [x, y] = spot(index);
          return [Math.max(left, x) + cell / 2, y];
        },
        live(index) {
          const [x, y] = spot(index);
          if (x < left) return [];
          const gap = form === "dot" ? 0 : cell > 12 ? 3 : 2;
          return [
            [
              "rect",
              {
                x: x - 1,
                y: y - 1,
                width: cell - gap + 2,
                height: cell - gap + 2,
                rx: form === "dot" ? cell : 3.5,
                class: "re-chart-ring",
              },
            ],
          ];
        },
      };
    },
  });
}

export type StatusState = "up" | "slow" | "down" | "none";

export interface StatusOptions extends ChartOptions {
  labels: readonly string[];
  states: readonly StatusState[];
  /** What each state is called. */
  names?: Partial<Record<StatusState, string>>;
}

/** Whether a service held up, period by period. */
export function statusChart(options: StatusOptions): Chart {
  const { labels } = options;
  const states = labels.map((_, index) => options.states[index] ?? "none");
  const names = {
    up: "Working",
    slow: "Slow",
    down: "Down",
    none: base(options).words.none,
    ...options.names,
  };
  const colors: Record<StatusState, string> = {
    up: paint("green"),
    slow: paint("amber"),
    down: paint("red"),
    none: "var(--re-chart-track)",
  };
  const hasData = states.some((state) => state !== "none");
  return chart({ ...options, empty: options.empty ?? "" }, hasData, {
    height: 24,
    fits: "stretch",
    legend: (["up", "slow", "down", "none"] as const)
      .map((state) => ({
        name: names[state],
        color: colors[state],
        value: percent(
          states.filter((found) => found === state).length,
          states.length,
        ),
      }))
      .filter(({ value }) => value !== "0%"),
    count: states.length,
    name: (index) => names[states[index]],
    read: (index) => ({
      title: labels[index] ?? "",
      rows: [
        {
          name: options.label,
          value: names[states[index]],
          color: colors[states[index]],
        },
      ],
    }),
    draw(width, height) {
      // Bars closer than three pixels would merge and hide a short failure under its neighbours,
      // so each then stands for a few periods and shows the worst of them.
      const count = Math.min(states.length, Math.max(1, Math.floor(width / 3)));
      const cell = width / Math.max(1, count);
      const xs = columns(count, width);
      const slot = (index: number) =>
        Math.floor((index * count) / states.length);
      const rank = { none: 0, up: 1, slow: 2, down: 3 };
      const worst: number[] = [];
      states.forEach((state, index) => {
        const at = slot(index);
        const best = worst[at];
        if (best === undefined || rank[state] > rank[states[best]])
          worst[at] = index;
      });
      const thick = Math.max(1, Math.min(4, cell * 0.6));
      // Trouble is shorter as well as coloured, so it shows without seeing the colour.
      const tall = { up: 1, slow: 0.72, down: 0.44, none: 1 };
      const item = (at: number): Mark => {
        const state = states[worst[at]];
        const size = height * tall[state];
        return bar(
          xs[at] - thick / 2,
          height - size,
          thick,
          size,
          colors[state],
          { "data-name": names[state] },
        );
      };
      return {
        grid: [],
        marks: xs.map((_, at) => item(at)),
        quiet: "others",
        find: (x) =>
          x < 0 || x >= width
            ? -1
            : (worst[Math.min(count - 1, Math.floor(x / cell))] ?? -1),
        at: (index) => [xs[slot(index)], 0],
        live: (index) => [item(slot(index))],
      };
    },
  });
}
