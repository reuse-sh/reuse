import type { Chart } from "./chart.js";
import type { Mark } from "./marks.js";
import { base, chart, row, seriesOf, type TimeOptions } from "./options.js";
import {
  axisLabels,
  axisPill,
  circle,
  fitText,
  hairline,
  label,
  line,
  nearest,
  spread,
  textWidth,
} from "./scale.js";

export interface RankOptions extends Omit<TimeOptions, "values" | "series"> {
  /** The values that decide the order. Name a colour for the ones to follow; the rest stay quiet. */
  series: NonNullable<TimeOptions["series"]>;
}

/** Who leads and who overtook whom, period by period. */
export function rankChart(options: RankOptions): Chart {
  const own = base(options);
  const { labels } = options;
  const names = options.ticks ?? labels;
  const named = options.series.some((entry) => entry.color);
  const series = seriesOf(options).map((entry, index) => ({
    ...entry,
    lit: named
      ? Boolean(
          options.series[index].color &&
            options.series[index].color !== "quiet",
        )
      : index < 2,
  }));
  const places = labels.map((_, at) => {
    const order = series
      .map((entry, index) => ({ index, value: entry.values[at] }))
      .filter((entry) => entry.value !== null)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || a.index - b.index);
    const place = series.map(() => 0);
    order.forEach((entry, index) => {
      place[entry.index] = index + 1;
    });
    return place;
  });
  const hasData = places.some((place) => place.some(Boolean));
  const count = labels.length;
  const last = places.map((place) => place.some(Boolean)).lastIndexOf(true);
  return chart(options, hasData, {
    height: 32 + 38 * Math.max(1, series.length),
    count,
    start: hasData ? last : undefined,
    read: (index) => ({
      title: labels[index],
      rows: places[index].some(Boolean)
        ? series
            .map((entry, order) => ({ entry, place: places[index][order] }))
            .filter(({ place }) => place > 0)
            .sort((a, b) => a.place - b.place)
            .map(({ entry, place }) => ({
              name: `${place}. ${entry.name}`,
              value: own.format(entry.values[index] ?? 0),
              color: entry.lit ? entry.color : "var(--re-chart-rest)",
            }))
        : [row(options.label, null, own)],
    }),
    draw(width, height) {
      const room = Math.min(
        width * 0.42,
        Math.max(...series.map((entry) => textWidth(entry.name))) + 34,
      );
      const end = width - room;
      const bottom = height - 26;
      const xs = spread(count, 8, end);
      const step = series.length > 1 ? (bottom - 28) / (series.length - 1) : 0;
      const y = (place: number) => 12 + (place - 1) * step;
      const drawn = series.map((entry, order): Mark => {
        const color = entry.lit ? entry.color : "var(--re-chart-rest)";
        let d = "";
        const dots: Mark[] = [];
        xs.forEach((x, at) => {
          const place = places[at][order];
          if (!place) return;
          const before = at > 0 ? places[at - 1][order] : 0;
          const middle = before ? (x + xs[at - 1]) / 2 : 0;
          d += before
            ? `C${middle} ${y(before)} ${middle} ${y(place)} ${x} ${y(place)}`
            : `M${x} ${y(place)}`;
          dots.push(
            circle(x, y(place), at === last ? 3.5 : 2.5, color, {
              class: "re-chart-dot-thin",
            }),
          );
        });
        return ["g", { "data-name": entry.name }, [line(d, color), ...dots]];
      });
      const axis = axisLabels(xs, names, height - 5, end + 12, count - 1);
      const tail: Mark[] = series.flatMap((entry, order) => {
        const place = places[last]?.[order];
        const seen = places.map((found) => found[order] > 0).lastIndexOf(true);
        // Who dropped out is named where they were last seen.
        if (!place && seen >= 0)
          return [
            label(
              xs[seen],
              y(places[seen][order]) - 9,
              fitText(entry.name, end - xs[seen] + 12),
              seen ? "middle" : "start",
              entry.lit ? "strong" : undefined,
            ),
          ];
        return place
          ? [
              label(end + 14, y(place) + 4, String(place), "start"),
              label(
                end + 28,
                y(place) + 4,
                fitText(entry.name, room - 28),
                "start",
                entry.lit ? "strong" : undefined,
              ),
            ]
          : [];
      });
      return {
        grid: [...tail, ...axis],
        // Quiet lines go under the ones to follow.
        marks: [
          ...drawn.filter((_, order) => !series[order].lit),
          ...drawn.filter((_, order) => series[order].lit),
        ],
        quiet: "after",
        find: (x) => nearest(xs, x),
        end,
        at: (index) => [xs[index], 4],
        live: (index) => [
          hairline(xs[index], 2, bottom),
          axisPill(xs, names, index, bottom, width, axis),
        ],
      };
    },
  });
}
