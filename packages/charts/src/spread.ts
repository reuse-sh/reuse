import type { Chart } from "./chart.js";
import { type ChartColor, colorAt, soft } from "./color.js";
import type { Mark } from "./marks.js";
import { base, type ChartOptions, chart, row } from "./options.js";
import {
  axisLabels,
  bar,
  circle,
  columns,
  fitText,
  frame,
  isNumber,
  known,
  label,
  nearestPoint,
  niceTicks,
  type Point,
  shape,
  textWidth,
} from "./scale.js";

export interface ScatterOptions extends ChartOptions {
  points: readonly {
    name: string;
    x: number;
    y: number;
    size?: number;
    group?: string;
  }[];
  /** The groups, to give each its own colour. */
  groups?: readonly { name: string; color?: ChartColor }[];
  xName: string;
  yName: string;
  sizeName?: string;
  /** Starts the axis of y near its lowest value instead of zero. */
  fit?: boolean;
  /** Formats x. format and axis are for y. */
  formatX?: (value: number) => string;
}

/** Whether two values move together, one bubble per item. */
export function scatterChart(options: ScatterOptions): Chart {
  const own = base(options);
  const formatX = options.formatX ?? own.format;
  const points = options.points
    .filter((point) => isNumber(point.x) && isNumber(point.y))
    .sort((a, b) => a.x - b.x);
  const colors = new Map(
    options.groups?.map((group, index) => [
      group.name,
      colorAt(index, group.color),
    ]),
  );
  const color = (group?: string) => (group && colors.get(group)) || own.color;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const sizes = points.map((point) =>
    isNumber(point.size) ? Math.max(0, point.size) : 0,
  );
  const largest = Math.max(0, ...sizes);
  const hasData = points.length > 0;
  return chart(options, hasData, {
    height: 210,
    grows: true,
    legend: options.groups?.map(({ name }) => ({ name, color: color(name) })),
    count: points.length,
    start: 0,
    name: (index) => points[index]?.group,
    read: (index) => {
      const point = points[index];
      return {
        title:
          point.group && colors.has(point.group)
            ? `${point.name}, ${point.group}`
            : point.name,
        rows: [
          { name: options.xName, value: formatX(point.x) },
          row(options.yName, point.y, own, color(point.group)),
          ...(options.sizeName && isNumber(point.size)
            ? [
                row(options.sizeName, point.size, {
                  ...own,
                  format: (value) => value.toLocaleString("en-US"),
                }),
              ]
            : []),
        ],
      };
    },
    draw(width, height) {
      const across = hasData
        ? niceTicks(Math.min(0, ...xs), Math.max(...xs), width < 320 ? 2 : 4)
        : [0, 1];
      const plot = frame(width, height, {
        ticks: hasData
          ? niceTicks(
              Math.min(options.fit ? Infinity : 0, ...ys),
              Math.max(...ys),
            )
          : [0, 1],
        format: own.tick,
        top: 12,
        bare: !hasData,
      });
      const { end, y } = plot;
      const low = across[0];
      const high = across[across.length - 1];
      const inset = 12;
      const x = (value: number) =>
        inset + ((value - low) / (high - low)) * (end - inset * 2);
      const spots = points.map((point): Point => [x(point.x), y(point.y)]);
      // Area, not radius, carries the size.
      const radius = (index: number) =>
        largest > 0 ? Math.max(2.5, Math.sqrt(sizes[index] / largest) * 12) : 4;
      const bubble = (index: number, isLive: boolean): Mark => {
        const tint = color(points[index].group);
        return circle(spots[index][0], spots[index][1], radius(index), tint, {
          "data-name": points[index].group,
          "fill-opacity": isLive ? 0.6 : 0.2,
          stroke: tint,
          "stroke-width": 1.25,
        });
      };
      const order = points
        .map((_, index) => index)
        .sort((a, b) => sizes[b] - sizes[a]);
      return {
        grid: [
          ...plot.grid,
          ...(hasData
            ? axisLabels(across.map(x), across.map(formatX), height - 5, end)
            : []),
        ],
        // Large bubbles go under small ones, so none is hidden.
        marks: order.map((index) => bubble(index, false)),
        quiet: "others",
        row: 1,
        find: (px, py) => {
          let best = -1;
          let distance = Infinity;
          // Inside several bubbles the one on top is read, and outside all of them the closest edge.
          for (const index of order) {
            const [x, y] = spots[index];
            const away = Math.max(
              0,
              Math.hypot(x - px, y - py) - radius(index),
            );
            if (away <= distance) {
              distance = away;
              best = index;
            }
          }
          return distance <= 14 ? best : -1;
        },
        at: (index) => [spots[index][0], spots[index][1] - radius(index) + 6],
        live: (index) => [bubble(index, true)],
      };
    },
  });
}

export interface SwarmOptions extends ChartOptions {
  groups: readonly { name: string; values: readonly number[] }[];
}

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return sorted.length % 2
    ? sorted[Math.floor(half)]
    : (sorted[half - 1] + sorted[half]) / 2;
};

/** Every value in each group, so an average cannot hide a split. A line marks the median. */
export function swarmChart(
  options: SwarmOptions & { medianName?: string },
): Chart {
  const own = base(options);
  const groups = options.groups.map((group) => ({
    name: group.name,
    values: group.values.filter(isNumber).sort((a, b) => a - b),
  }));
  const all = groups.flatMap((group, at) =>
    group.values.map((value) => ({ value, at })),
  );
  const hasData = all.length > 0;
  const medians = groups.map((group) =>
    group.values.length ? median(group.values) : 0,
  );
  const low = Math.min(0, ...all.map((item) => item.value));
  const high = Math.max(0, ...all.map((item) => item.value));
  return chart(options, hasData, {
    height: 200,
    grows: true,
    count: all.length,
    start: 0,
    read: (index) => {
      const { value, at } = all[index];
      const before = all.findIndex((item) => item.at === at);
      return {
        // The place in the group tells equal values apart for a reader who hears them.
        title: `${groups[at].name}, ${index - before + 1} / ${groups[at].values.length}`,
        rows: [
          row(options.label, value, own, own.color),
          row(options.medianName ?? "Median", medians[at], own),
        ],
      };
    },
    draw(width, height) {
      const plot = frame(width, height, {
        ticks: niceTicks(low, high),
        format: own.tick,
        top: 12,
        bare: !hasData,
      });
      const { end, y } = plot;
      const centers = columns(groups.length, end);
      const room = Math.max(2, end / Math.max(1, groups.length) / 2 - 6);
      // Dots shrink before they spill into the next group.
      const crowd = Math.max(1, ...groups.map((group) => group.values.length));
      const radius = Math.max(
        1.4,
        Math.min(3, Math.sqrt((room * (height - 40)) / crowd) * 0.42),
      );
      const spots: Point[] = [];
      groups.forEach((group, at) => {
        const put: Point[] = [];
        for (const value of group.values) {
          const top = y(value);
          // Values are in order, so only the last few can touch this one.
          let from = put.length;
          while (from > 0 && Math.abs(put[from - 1][1] - top) < radius * 2.2)
            from -= 1;
          const near = put.slice(from);
          let x = centers[at];
          for (let turn = 0; turn < 400; turn += 1) {
            const away = Math.ceil(turn / 2) * 1.5;
            x = centers[at] + (turn % 2 ? away : -away);
            if (away > room) {
              x = centers[at] + (((put.length * 7919) % 200) / 100 - 1) * room;
              break;
            }
            if (
              near.every(
                (spot) =>
                  Math.hypot(spot[0] - x, spot[1] - top) >= radius * 2.2,
              )
            )
              break;
          }
          put.push([x, top]);
        }
        spots.push(...put);
      });
      const bridge = groups.flatMap((group, at) =>
        group.values.length
          ? [
              bar(
                centers[at] - 18,
                y(medians[at]) - 1,
                36,
                2,
                "var(--re-chart-ink)",
              ),
            ]
          : [],
      );
      return {
        grid: [
          ...plot.grid,
          ...groups.map((group, at) =>
            label(
              centers[at],
              height - 5,
              fitText(group.name, end / groups.length - 6),
              "middle",
            ),
          ),
        ],
        marks: spots.map(([x, top]) =>
          circle(x, top, radius, soft(own.color, 78)),
        ),
        rest: bridge,
        quiet: "others",
        row: 1,
        find: (x, top) => nearestPoint(spots, x, top, 16),
        at: (index) => spots[index],
        live: (index) => [
          ...bridge,
          circle(spots[index][0], spots[index][1], radius + 1.5, own.color),
        ],
      };
    },
  });
}

export interface RadarOptions extends ChartOptions {
  axes: readonly string[];
  /** One or two profiles. The second is drawn dashed. */
  series: readonly {
    name: string;
    values: readonly number[];
    color?: ChartColor;
  }[];
  max?: number;
}

/** The shape of strengths and weaknesses across five to eight measures. */
export function radarChart(options: RadarOptions): Chart {
  const own = base(options);
  const { axes } = options;
  const series = options.series.slice(0, 2).map((entry, index) => ({
    name: entry.name,
    values: axes.map((_, at) =>
      isNumber(entry.values[at]) ? Math.max(0, entry.values[at]) : null,
    ),
    color:
      index === 0
        ? colorAt(0, entry.color ?? options.color ?? "accent")
        : "var(--re-chart-muted)",
  }));
  const max =
    (known(options.max) ??
      Math.max(
        0,
        ...series.flatMap((entry) => entry.values.filter(isNumber)),
      )) ||
    1;
  const hasData =
    axes.length > 2 &&
    series.some((entry) => entry.values.some((value) => value !== null));
  return chart(options, hasData, {
    height: 220,
    fits: "center",
    legend: series.map(({ name, color }) => ({ name, color })),
    count: axes.length,
    start: 0,
    read: (index) => ({
      title: axes[index],
      rows: series.map((entry) =>
        row(entry.name, entry.values[index], own, entry.color),
      ),
    }),
    draw(width, height) {
      const x = width / 2;
      const y = height / 2;
      const names = Math.max(0, ...axes.map((name) => textWidth(name)));
      const side = Math.min(width * 0.3, Math.max(40, names + 16));
      const radius = Math.max(20, Math.min(width / 2 - side, height / 2 - 26));
      const at = (index: number, share: number): Point => {
        const turn = (index / Math.max(1, axes.length)) * 2 * Math.PI;
        return [
          x + radius * share * Math.sin(turn),
          y - radius * share * Math.cos(turn),
        ];
      };
      /** A closed line through the axes with a share. One without a measure is passed by. */
      const ring = (share: (index: number) => number | null) =>
        `M${axes
          .flatMap((_, index) => {
            const found = share(index);
            return found === null
              ? []
              : [
                  at(index, found)
                    .map((value) => value.toFixed(2))
                    .join(" "),
                ];
          })
          .join("L")}Z`;
      const clamp = (value: number) => Math.max(0, Math.min(1, value / max));
      const spots = axes.map((_, index) =>
        at(index, clamp(series[0]?.values[index] ?? 0)),
      );
      return {
        grid: [
          ...[1, 2 / 3, 1 / 3].map(
            (share): Mark => [
              "path",
              {
                d: ring(() => share),
                class: share === 1 ? "re-chart-web" : "re-chart-grid-line",
              },
            ],
          ),
          ...axes.flatMap((name, index): Mark[] => {
            const [ex, ey] = at(index, 1);
            const [lx, ly] = at(index, 1 + 14 / radius);
            const anchor =
              Math.abs(lx - x) < 6 ? "middle" : lx > x ? "start" : "end";
            const room =
              anchor === "middle"
                ? width
                : anchor === "start"
                  ? width - lx
                  : lx;
            return [
              [
                "path",
                {
                  d: `M${x} ${y}L${ex.toFixed(2)} ${ey.toFixed(2)}`,
                  class: "re-chart-web",
                },
              ],
              label(lx, ly + 4, fitText(name, room), anchor),
            ];
          }),
        ],
        marks: hasData
          ? [...series].reverse().map((entry): Mark => {
              const isFirst = entry === series[0];
              const d = ring((index) => {
                const value = entry.values[index];
                return value === null ? null : clamp(value);
              });
              return [
                "g",
                { "data-name": entry.name },
                [
                  shape(d, isFirst ? entry.color : "none", {
                    "fill-opacity": 0.14,
                    stroke: entry.color,
                    "stroke-width": 1.5,
                    "stroke-linejoin": "round",
                    class: isFirst ? undefined : "re-chart-dash",
                  }),
                  ...(isFirst
                    ? spots
                        .filter((_, index) => entry.values[index] !== null)
                        .map((spot) =>
                          circle(spot[0], spot[1], 2.5, entry.color),
                        )
                    : []),
                ],
              ];
            })
          : [],
        row: 1,
        find(px, py) {
          if (Math.hypot(px - x, py - y) > radius + 40) return -1;
          const turn =
            (Math.atan2(px - x, y - py) + 2 * Math.PI) % (2 * Math.PI);
          return Math.round((turn / (2 * Math.PI)) * axes.length) % axes.length;
        },
        at: (index) => spots[index],
        live: (index) => [
          [
            "path",
            {
              d: `M${x} ${y}L${at(index, 1).join(" ")}`,
              class: "re-chart-cross",
            },
          ],
          ...[...series].reverse().flatMap((entry) => {
            const value = entry.values[index];
            if (value === null) return [];
            const spot = at(index, clamp(value));
            return [
              circle(spot[0], spot[1], 3.5, entry.color, {
                class: "re-chart-dot",
              }),
            ];
          }),
        ],
      };
    },
  });
}
