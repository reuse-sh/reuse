import type { Chart } from "./chart.js";
import { type ChartColor, colorAt, paint, soft } from "./color.js";
import type { Mark } from "./marks.js";
import { base, type ChartOptions, chart, percent, row } from "./options.js";
import { bar, fitText, isNumber, known, label, textWidth } from "./scale.js";

const clamp = (value: number, low = 0, high = 1) =>
  Math.max(low, Math.min(high, value));
const safe = (value: number) => (isNumber(value) ? value : 0);

export interface GoalOptions extends ChartOptions {
  /** One row per goal: how much is done and how much is needed. */
  items: readonly {
    name: string;
    value: number;
    goal: number;
    color?: ChartColor;
    text?: string;
  }[];
}

/** Several goals at once, each filling its own row of marks. */
export function goalChart(options: GoalOptions): Chart {
  const own = base(options);
  const items = options.items.map((item) => ({
    ...item,
    value: safe(item.value),
    isMissing: !isNumber(item.value),
    paint: paint(item.color ?? options.color),
    said:
      item.text ??
      `${isNumber(item.value) ? own.format(item.value) : own.words.none} / ${isNumber(item.goal) ? own.format(item.goal) : own.words.none}`,
    share: item.goal > 0 ? clamp(safe(item.value) / item.goal) : 0,
  }));
  const each = 48;
  return chart(options, items.length > 0, {
    height: Math.max(1, items.length) * each - 14,
    count: items.length,
    start: 0,
    name: (index) => items[index]?.name,
    read: (index) => ({
      title: items[index].name,
      rows: [
        {
          name: options.label,
          value: items[index].said,
          color: items[index].paint,
        },
        ...(items[index].isMissing || !isNumber(items[index].goal)
          ? []
          : [
              {
                name: own.words.share,
                value: percent(items[index].value, items[index].goal),
              },
            ]),
      ],
    }),
    draw(width, height) {
      const step = items.length > 1 ? (height - 34) / (items.length - 1) : each;
      const count = Math.max(4, Math.floor(width / 7));
      const cell = width / count;
      const y = (index: number) => index * step;
      const ticks = (
        index: number,
        from: number,
        to: number,
        color: string,
      ): Mark[] =>
        Array.from({ length: Math.max(0, to - from) }, (_, at) =>
          bar((from + at) * cell + cell / 2 - 1.5, y(index) + 22, 3, 12, color),
        );
      const filled = items.map((item) => {
        const full = Math.floor(item.share * count + 1e-9);
        // The last tick stays open until the goal is met, and any progress shows at least one.
        return item.share >= 1
          ? count
          : item.value > 0 && isNumber(item.goal)
            ? Math.max(1, Math.min(count - 1, full))
            : 0;
      });
      return {
        grid: items.flatMap((item, index) => {
          const long = textWidth(item.said, 12);
          // Two long amounts leave no room for the name in a narrow card, so the share stands in.
          const text =
            long <= width * 0.7
              ? item.said
              : item.isMissing || !isNumber(item.goal)
                ? own.words.none
                : percent(item.value, item.goal);
          const said = textWidth(text, 12);
          return [
            label(
              0,
              y(index) + 11,
              fitText(item.name, width - said - 12, 12),
              "start",
              "value",
            ),
            label(width, y(index) + 11, text, "end"),
            ...ticks(index, filled[index], count, "var(--re-chart-track)"),
          ];
        }),
        marks: items.map((item, index) => [
          "g",
          { "data-name": item.name },
          ticks(index, 0, filled[index], item.paint),
        ]),
        quiet: "others",
        row: 1,
        find: (_, at) =>
          at < -6 || at > height + 6
            ? -1
            : clamp(Math.floor((at + 7) / step), 0, items.length - 1),
        at: (index) => [clamp(filled[index] / count) * width, y(index) + 20],
        live: (index) => ticks(index, 0, filled[index], items[index].paint),
      };
    },
  });
}

export interface GaugeOptions extends ChartOptions {
  value: number;
  /** The top of the scale. 100 by default. */
  max?: number;
  /** A short line under the number, such as "of 100, up 6". */
  note?: string;
}

/** One score on a dial. */
export function gaugeChart(options: GaugeOptions): Chart {
  const own = base(options);
  const { max = 100, note } = options;
  const has = isNumber(options.value);
  const value = safe(options.value);
  return chart(options, has, {
    height: 170,
    fits: "center",
    count: 0,
    text: [own.format(value), note].filter(Boolean).join(", "),
    read: () => ({ title: "", rows: [] }),
    draw(width, height) {
      const x = width / 2;
      const outer = Math.max(20, Math.min(width / 2, height / 1.62) - 2);
      const y = outer + 2;
      const count = 57;
      const share = max > 0 ? clamp(value / max) : 0;
      const said = own.format(value);
      // The last tick stays open until the score is full.
      const lit =
        share <= 0
          ? 0
          : share >= 1
            ? count
            : Math.max(1, Math.min(count - 1, Math.round(share * count)));
      const tick = (index: number): Mark => {
        const turn = (-0.32 + (0.64 * index) / (count - 1)) * 2 * Math.PI;
        const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
        const inner = outer - Math.min(12, outer * 0.14);
        return [
          "path",
          {
            d: `M${(x + inner * sin).toFixed(2)} ${(y - inner * cos).toFixed(2)}L${(x + outer * sin).toFixed(2)} ${(y - outer * cos).toFixed(2)}`,
            stroke: has && index < lit ? own.color : "var(--re-chart-track)",
            "stroke-width": 2,
            "stroke-linecap": "round",
          },
        ];
      };
      return {
        grid: [],
        marks: Array.from({ length: count }, (_, index) => tick(index)),
        rest: has
          ? [
              label(
                x,
                y + 12,
                said,
                "middle",
                textWidth(said, 42) > (outer - 16) * 2 ? "title" : "hero",
              ),
              ...(note
                ? [label(x, y + 34, fitText(note, outer * 1.7, 12), "middle")]
                : []),
            ]
          : [],
      };
    },
  });
}

export interface ZoneOptions extends ChartOptions {
  value: number;
  /** The start of the scale. Zero by default. */
  from?: number;
  /** The zones in order, each up to its own value. */
  zones: readonly { name: string; to: number; color?: ChartColor }[];
}

/** Where one value lands between good and bad. */
export function zoneChart(options: ZoneOptions): Chart {
  const own = base(options);
  const { from = 0, zones } = options;
  const end = zones.at(-1)?.to ?? from + 1;
  const has = isNumber(options.value) && zones.length > 0 && end > from;
  const value = clamp(safe(options.value), from, end);
  const starts = zones.map((_, index) => (index ? zones[index - 1].to : from));
  const found = zones.findIndex((zone) => value <= zone.to);
  const colors = zones.map((zone, index) =>
    zone.color ? paint(zone.color) : colorAt(index),
  );
  return chart(options, has, {
    height: 68,
    count: 0,
    text: `${own.format(safe(options.value))}, ${zones[found]?.name ?? ""}`,
    read: () => ({ title: "", rows: [] }),
    draw(width) {
      const x = (at: number) => clamp((at - from) / (end - from || 1)) * width;
      const at = x(value);
      const said = own.format(safe(options.value));
      const half = textWidth(said, 12) / 2;
      return {
        grid: zones.flatMap((zone, index) => {
          const left = x(starts[index]);
          const room = x(zone.to) - left - 6;
          return [
            ...(textWidth(zone.name) <= room || room > 30
              ? [
                  label(
                    left + 1,
                    48,
                    fitText(zone.name, room),
                    "start",
                    index === found ? "strong" : undefined,
                  ),
                ]
              : []),
            ...(textWidth(own.axis(starts[index])) <= room
              ? [label(left + 1, 63, own.axis(starts[index]))]
              : []),
          ];
        }),
        marks: zones.map((zone, index) =>
          bar(
            x(starts[index]) + (index ? 1 : 0),
            22,
            x(zone.to) -
              x(starts[index]) -
              (index ? 1 : 0) -
              (index < zones.length - 1 ? 1 : 0),
            6,
            index === found ? colors[index] : soft(colors[index], 40),
          ),
        ),
        rest: has
          ? [
              bar(at - 3.5, 14, 7, 22, "var(--re-chart-surface)"),
              bar(at - 1.5, 15, 3, 20, "var(--re-chart-ink)"),
              label(
                clamp(at, half, width - half),
                11,
                said,
                "middle",
                "strong",
              ),
            ]
          : [],
      };
    },
  });
}

export interface CompareOptions extends ChartOptions {
  /** One row per measure. mark is what it is compared with, drawn as a line across the row. */
  items: readonly { name: string; value: number; mark?: number }[];
  /** The top of the scale. The largest value by default. */
  max?: number;
  /** The name of the value and of the mark in the tooltip. */
  valueName?: string;
  markName?: string;
}

/** Rows to rank or compare by length, with a mark for the other side, the plan or the past. */
export function compareChart(options: CompareOptions): Chart {
  const own = base(options);
  const items = options.items.map((item) => ({
    ...item,
    value: known(item.value),
  }));
  const ends = items.flatMap((item) => [item.value ?? 0, item.mark ?? 0]);
  const low = Math.min(0, ...ends.filter(isNumber));
  const high =
    Math.max(0, known(options.max) ?? 0, ...ends.filter(isNumber)) ||
    (low < 0 ? 0 : 1);
  const each = 36;
  return chart(options, items.length > 0, {
    height: Math.max(1, items.length) * each,
    count: items.length,
    start: 0,
    name: (index) => items[index]?.name,
    read: (index) => ({
      title: items[index].name,
      rows: [
        row(
          options.valueName ?? options.label,
          items[index].value,
          own,
          own.color,
        ),
        ...(isNumber(items[index].mark)
          ? [
              row(
                options.markName ?? own.words.target,
                items[index].mark,
                own,
                "var(--re-chart-ink)",
              ),
            ]
          : []),
      ],
    }),
    draw(width, height) {
      const step = height / Math.max(1, items.length);
      const said = items.map((item) =>
        item.value === null ? own.words.none : own.format(item.value),
      );
      const right = Math.max(...said.map((text) => textWidth(text, 12))) + 14;
      const left = Math.min(
        width * 0.36,
        Math.max(...items.map((item) => textWidth(item.name, 12))) + 16,
      );
      const long = Math.max(10, width - left - right);
      const x = (value: number) => left + ((value - low) / (high - low)) * long;
      const zero = x(0);
      const y = (index: number) => (index + 0.5) * step;
      const fill = (index: number): Mark[] => {
        const { value, mark } = items[index];
        return [
          ...(value
            ? [
                bar(
                  value > 0 ? zero : Math.min(x(value), zero - 3),
                  y(index) - 3,
                  Math.max(3, Math.abs(x(value) - zero)),
                  6,
                  own.color,
                ),
              ]
            : []),
          ...(isNumber(mark)
            ? [
                bar(
                  x(mark) - 2.5,
                  y(index) - 8,
                  5,
                  16,
                  "var(--re-chart-surface)",
                ),
                bar(x(mark) - 1, y(index) - 7, 2, 14, "var(--re-chart-ink)"),
              ]
            : []),
        ];
      };
      return {
        grid: items.flatMap((item, index) => [
          label(
            0,
            y(index) + 4,
            fitText(item.name, left - 12, 12),
            "start",
            "value",
          ),
          bar(left, y(index) - 3, long, 6, "var(--re-chart-track)"),
          label(width, y(index) + 4, said[index], "end"),
        ]),
        marks: items.map((item, index) => [
          "g",
          { "data-name": item.name },
          fill(index),
        ]),
        quiet: "others",
        row: 1,
        find: (_, at) => (at < 0 || at >= height ? -1 : Math.floor(at / step)),
        at: (index) => [x(items[index].value ?? 0), y(index) - 4],
        live: (index) => fill(index),
      };
    },
  });
}
