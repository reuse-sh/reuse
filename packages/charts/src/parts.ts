import type { Chart } from "./chart.js";
import type { Mark } from "./marks.js";
import {
  base,
  type ChartItem,
  type ChartOptions,
  chart,
  itemsOf,
  percent,
  row,
} from "./options.js";
import {
  bar,
  circle,
  fitText,
  isNumber,
  label,
  portions,
  shape,
  textWidth,
  total,
} from "./scale.js";

export interface PartsOptions extends ChartOptions {
  /** The parts, largest first. Use the quiet colour for what is left over. */
  items: readonly ChartItem[];
}

function partsOf(options: PartsOptions, whole?: number) {
  const own = base(options);
  const items = itemsOf(options.items);
  const sum = total(items.map((item) => item.value));
  const all = isNumber(whole) ? Math.max(whole, sum) : sum;
  const read = (index: number) => ({
    title: items[index].name,
    rows: [
      row(
        options.label,
        items[index].isMissing ? null : items[index].value,
        own,
        items[index].color,
      ),
      ...(items[index].isMissing
        ? []
        : [{ name: own.words.share, value: percent(items[index].value, all) }]),
    ],
  });
  return {
    own,
    items,
    sum,
    all,
    read,
    name: (index: number) => items[index]?.name,
    legend: items.map((item) => ({
      name: item.name,
      color: item.color,
      value: item.isMissing ? own.words.none : own.format(item.value),
    })),
  };
}

/** One amount splitting into the places it goes. */
export function flowChart(options: PartsOptions): Chart {
  const { own, items, sum, read, name, legend } = partsOf(options);
  return chart(options, sum > 0, {
    height: Math.max(120, items.length * 38),
    count: items.length,
    start: 0,
    read,
    name,
    legend,
    draw(width, height) {
      if (sum <= 0) return { grid: [], marks: [] };
      const values = legend.map((item) => item.value);
      const valueRoom = Math.max(...values.map((value) => textWidth(value)));
      const names = Math.max(...items.map((item) => textWidth(item.name)));
      const room = Math.min(
        width - Math.max(64, width * 0.25),
        names + valueRoom + 40,
      );
      const end = width - room;
      const gap = Math.min(14, (height / items.length) * 0.4);
      const least = 14;
      // Every branch keeps room for its label, and the rest of the height is shared by value.
      const free = Math.max(
        0,
        height - gap * (items.length - 1) - least * items.length,
      );
      const thick = items.map((item) => (item.value / sum) * free);
      const stem = total(thick);
      let left = (height - stem) / 2;
      let right = 0;
      const boxes = items.map((_, index) => {
        const from = left;
        left += thick[index];
        const slot = least + thick[index];
        const to = right + (slot - thick[index]) / 2;
        const box = { from, to, slot: right, tall: slot };
        right += slot + gap;
        return box;
      });
      const middle = end / 2;
      const branch = (index: number, isLive: boolean): Mark => {
        const { from, to } = boxes[index];
        const size = Math.max(thick[index], items[index].value > 0 ? 1 : 0);
        const { color } = items[index];
        return [
          "g",
          { "data-name": items[index].name },
          size
            ? [
                shape(
                  `M6 ${from}C${middle} ${from} ${middle} ${to} ${end - 6} ${to}V${to + size}C${middle} ${to + size} ${middle} ${from + size} 6 ${from + size}Z`,
                  color,
                  { "fill-opacity": isLive ? 0.32 : 0.16 },
                ),
                bar(0, from + 0.5, 3, Math.max(1, size - 1), color),
                bar(end - 3, to, 3, size, color),
              ]
            : [],
        ];
      };
      const above = (height - stem) / 2 - 8;
      return {
        grid: items.flatMap((item, index) => {
          const y = boxes[index].to + thick[index] / 2 + 4;
          return [
            label(
              end + 10,
              y,
              fitText(item.name, room - valueRoom - 24),
              "start",
              "strong",
            ),
            label(width, y, values[index], "end"),
            // The amount that splits stands over its stem.
            ...(index === 0 && above >= 12
              ? [label(0, above, own.format(sum), "start", "strong")]
              : []),
          ];
        }),
        marks: items.map((_, index) => branch(index, false)),
        quiet: "others",
        row: 1,
        find(x, y) {
          if (x >= end - 6)
            return boxes.findIndex(
              (box) =>
                y >= box.slot - gap / 2 && y < box.slot + box.tall + gap / 2,
            );
          // How far along its curve a branch is at x: one step of Newton's method lands within a pixel.
          const near = Math.max(0, x / end);
          const at =
            near -
            (near * (0.5 - 1.5 * near + near * near)) /
              (1.5 - 3 * near + 3 * near * near);
          const part = at * at * (3 - 2 * at);
          let best = -1;
          let distance = 12;
          boxes.forEach(({ from, to }, index) => {
            const top = from + (to - from) * part;
            const away = Math.max(top - y, y - top - thick[index], 0);
            if (away < distance) {
              distance = away;
              best = index;
            }
          });
          return best;
        },
        at: (index) => [width / 2, boxes[index].to],
        live: (index) => [branch(index, true)],
      };
    },
  });
}

export interface ShareOptions extends PartsOptions {
  /** The full amount when the parts do not fill it, such as a quota. The rest shows as track. */
  whole?: number;
  /** bar for shares of a total, tick for how full something is. */
  form?: "bar" | "tick";
}

/** What a total is made of, in one line. */
export function shareChart(options: ShareOptions): Chart {
  const { items, sum, all, read, name, legend } = partsOf(
    options,
    options.whole,
  );
  const { form = "bar" } = options;
  return chart(
    { ...options, empty: options.empty ?? "" },
    sum > 0 || isNumber(options.whole),
    {
      height: form === "tick" ? 34 : 8,
      fits: "stretch",
      count: items.length,
      start: 0,
      read,
      name,
      legend,
      draw(width, height) {
        const seen = items.filter((item) => item.value > 0);
        const ends: number[] = [];
        if (form === "tick") {
          const count = Math.max(1, Math.floor(width / 6));
          const cell = width / count;
          // The last tick stays open until the whole is used.
          const most = sum < all ? Math.max(1, count - 1) : count;
          let sumSoFar = 0;
          let used = 0;
          // Every part keeps a tick, so the ones before it leave room.
          let after = seen.length;
          for (const item of items) {
            if (item.value > 0) after -= 1;
            sumSoFar += item.value;
            const at = all > 0 ? Math.round((sumSoFar / all) * count) : 0;
            used =
              item.value > 0
                ? Math.max(
                    Math.min(most, used + 1),
                    Math.min(most - after, Math.max(used + 1, at)),
                  )
                : used;
            ends.push(used);
          }
          const ticks = (from: number, to: number, color: string): Mark[] =>
            Array.from({ length: Math.max(0, to - from) }, (_, index) =>
              bar((from + index) * cell + cell / 2 - 1, 0, 2, height, color),
            );
          const part = (index: number): Mark => [
            "g",
            { "data-name": items[index].name },
            ticks(index ? ends[index - 1] : 0, ends[index], items[index].color),
          ];
          return {
            grid: ticks(ends.at(-1) ?? 0, count, "var(--re-chart-track)"),
            marks: items.map((_, index) => part(index)),
            quiet: "others",
            row: 1,
            find: (x) => ends.findIndex((end) => x >= 0 && x < end * cell),
            at: (index) => [
              (((index ? ends[index - 1] : 0) + ends[index]) / 2) * cell,
              0,
            ],
            live: (index) => [part(index)],
          };
        }
        const gap = 2;
        const isFull = sum >= all;
        const free = width - gap * (seen.length - (isFull ? 1 : 0));
        let x = 0;
        const boxes = items.map((item) => {
          const wide =
            item.value > 0 && all > 0
              ? Math.max(2, (item.value / all) * free)
              : 0;
          const box = { x, wide };
          x += wide ? wide + gap : 0;
          return box;
        });
        const long = isFull ? x - gap : x;
        // What is left over keeps at least 4 px, however many small parts there are.
        const room = isFull ? width : Math.max(0, width - 4);
        const scale = long > room ? room / long : 1;
        for (const box of boxes) {
          box.x *= scale;
          box.wide *= scale;
        }
        const part = (index: number): Mark =>
          bar(
            boxes[index].x,
            0,
            boxes[index].wide,
            height,
            items[index].color,
            { "data-name": items[index].name },
          );
        const rest = x * scale;
        return {
          // A used up quota has a track without width, so what is left moves beside the parts, and
          // keeps its round ends on the way.
          grid: isNumber(options.whole)
            ? [
                bar(
                  isFull ? width : Math.min(rest, width - 4),
                  0,
                  isFull ? 0 : Math.max(4, width - rest),
                  height,
                  "var(--re-chart-track)",
                  isFull ? { rx: Math.min(4, height / 2) } : {},
                ),
              ]
            : [],
          marks: items.map((_, index) => part(index)),
          fills: true,
          quiet: "others",
          row: 1,
          find: (at) =>
            boxes.findIndex(
              (box) =>
                box.wide > 0 && at >= box.x - 1 && at < box.x + box.wide + 1,
            ),
          at: (index) => [boxes[index].x + boxes[index].wide / 2, 0],
          live: (index) => [part(index)],
        };
      },
    },
  );
}

export interface DonutOptions extends PartsOptions {
  /** The text in the middle: the total and its name by default. */
  center?: { value: string; label?: string };
}

/** Shares of a total with the total itself in the middle. */
export function donutChart(options: DonutOptions): Chart {
  const { own, items, sum, read, name, legend } = partsOf(options);
  const thick = 10;
  return chart(options, sum > 0, {
    height: 160,
    fits: "center",
    count: items.length,
    start: 0,
    read,
    name,
    legend,
    draw(width, height) {
      const x = width / 2;
      const y = height / 2;
      const radius = Math.max(10, Math.min(width, height) / 2 - thick / 2 - 1);
      if (sum <= 0)
        return {
          grid: [
            circle(x, y, radius, "none", {
              stroke: "var(--re-chart-track)",
              "stroke-width": thick,
            }),
          ],
          marks: [],
        };
      const around = 2 * Math.PI * radius;
      const seen = items.filter((item) => item.value > 0).length;
      // The round ends of two parts need more air between them than straight ones.
      const gap = seen > 1 ? 4 : 0;
      const free = around - gap * seen;
      let from = gap / 2;
      // The smallest part is a dot, as long as the ring is thick.
      const arcs = portions(
        items.map((item) => (item.value / sum) * free),
        thick,
      ).map((long) => {
        const arc = { from, long };
        if (long) from += long + gap;
        return arc;
      });
      const ring = (index: number, wide: number): Mark => {
        const { from: start, long } = arcs[index];
        const { name, color } = items[index];
        if (!long) return ["g", { "data-name": name }];
        // Round ends reach past the dash by half its width. A whole ring has none.
        const end = gap ? thick / 2 : 0;
        const dash = Math.max(0.01, long - end * 2);
        return circle(x, y, radius, "none", {
          "data-name": name,
          stroke: color,
          "stroke-width": wide,
          "stroke-linecap": gap ? "round" : undefined,
          "stroke-dasharray": `${dash} ${around - dash}`,
          "stroke-dashoffset": -start - end,
          transform: `rotate(-90 ${x} ${y})`,
        });
      };
      const center = options.center ?? {
        value: own.format(sum),
        label: own.words.total,
      };
      const middle = (value: string, under?: string): Mark[] => [
        label(
          x,
          y + (under ? 2 : 7),
          value,
          "middle",
          textWidth(value, 19) > (radius - thick) * 2 ? "value" : "title",
        ),
        ...(under
          ? [label(x, y + 20, fitText(under, radius * 1.7), "middle")]
          : []),
      ];
      return {
        grid: [],
        marks: items.map((_, index) => ring(index, thick)),
        rest: middle(center.value, center.label),
        quiet: "others",
        row: 1,
        find(px, py) {
          const away = Math.hypot(px - x, py - y);
          if (away > radius + 14 || away < radius - 24) return -1;
          const turn =
            (Math.atan2(px - x, y - py) + 2 * Math.PI) % (2 * Math.PI);
          const at = turn * radius;
          return arcs.findIndex(
            (arc) =>
              arc.long > 0 &&
              at >= arc.from - gap / 2 &&
              at < arc.from + arc.long + gap / 2,
          );
        },
        live: (index) => [
          ring(index, thick + 2),
          ...middle(
            legend[index].value,
            items[index].isMissing
              ? items[index].name
              : `${items[index].name}, ${percent(items[index].value, sum)}`,
          ),
        ],
      };
    },
  });
}
