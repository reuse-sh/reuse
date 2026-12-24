import type { Chart, ReadingRow } from "./chart.js";
import { type ChartColor, colorAt, paint } from "./color.js";
import {
  formatCompact,
  formatNumber,
  formatTick,
  isNumber,
  known,
} from "./scale.js";

/** The words a chart adds on its own. Pass your own to translate them. */
export interface ChartWords {
  none: string;
  total: string;
  low: string;
  high: string;
  share: string;
  place: string;
  forecast: string;
  previous: string;
  target: string;
  limit: string;
  less: string;
  more: string;
}

const words: ChartWords = {
  none: "No data",
  total: "Total",
  low: "Lowest",
  high: "Highest",
  share: "Share",
  place: "Place",
  forecast: "forecast",
  previous: "Before",
  target: "Target",
  limit: "Limit",
  less: "Less",
  more: "More",
};

export interface ChartOptions {
  /** What the chart shows, read out before its values. */
  label: string;
  /** Height in pixels. A taller container stretches the chart. */
  height?: number;
  /** Values in the tooltip and on the plot. */
  format?: (value: number) => string;
  /** Values on the axis. Compact by default, such as 1.2k. */
  axis?: (value: number) => string;
  /** The colour of a single series. */
  color?: ChartColor;
  /** Shown over the plot when there is nothing to draw. */
  empty?: string;
  /** Quiets the chart while new data is on its way. */
  loading?: boolean;
  words?: Partial<ChartWords>;
}

export interface ChartSeries {
  name: string;
  /** One value per label. Null leaves a gap. */
  values: readonly (number | null)[];
  color?: ChartColor;
}

export interface TimeOptions extends ChartOptions {
  /** The name of each point, such as "Dec 14". */
  labels: readonly string[];
  /** Shorter names for the axis, one per label. */
  ticks?: readonly string[];
  /** The values of a chart with one series, which takes the chart's label as its name. */
  values?: readonly (number | null)[];
  series?: readonly ChartSeries[];
}

export interface ChartItem {
  name: string;
  value: number;
  color?: ChartColor;
}

export interface ResolvedSeries {
  name: string;
  values: (number | null)[];
  color: string;
}

export function base(options: ChartOptions) {
  const format = options.format ?? formatNumber;
  return {
    format,
    axis: options.axis ?? formatCompact,
    tick: options.axis ?? formatTick,
    words: { ...words, ...options.words },
    color: paint(options.color),
  };
}

export function seriesOf(
  options: Omit<TimeOptions, "labels"> & { labels: readonly unknown[] },
): ResolvedSeries[] {
  const { labels, values, series } = options;
  const single = !series || series.length === 1;
  return (series ?? [{ name: options.label, values: values ?? [] }]).map(
    (entry: ChartSeries, index) => ({
      name: entry.name,
      color: single
        ? paint(entry.color ?? options.color)
        : colorAt(index, entry.color),
      values: labels.map((_, at) => known(entry.values[at])),
    }),
  );
}

/** Items with a usable value. A part of a whole cannot be negative. */
export function itemsOf(items: readonly ChartItem[]) {
  return items.map((item, index) => ({
    name: item.name,
    value: isNumber(item.value) ? Math.max(0, item.value) : 0,
    isMissing: !isNumber(item.value),
    color: colorAt(index, item.color),
  }));
}

/** A goal, limit or band, or nothing when a number in it is not one. */
export function level<Level extends object>(
  given: Level | undefined,
  ...values: (number | undefined)[]
) {
  return given && values.every(isNumber) ? given : undefined;
}

/** The index of a point inside the labels, or nothing when it is not a number. */
export const pointAt = (index: unknown, labels: readonly string[]) =>
  isNumber(index)
    ? Math.max(0, Math.min(labels.length - 1, Math.round(index)))
    : undefined;

export function percent(value: number, whole: number) {
  if (!(whole > 0)) return "0%";
  const share = (value / whole) * 100;
  if (share > 0 && share < 1) return "<1%";
  return `${share < 100 && share > 99 ? 99 : Math.round(share)}%`;
}

export function row(
  name: string,
  value: number | null,
  { format, words }: ReturnType<typeof base>,
  color?: string,
): ReadingRow {
  return { name, value: value === null ? words.none : format(value), color };
}

/** The parts every chart shares, with its message when there is nothing to draw. */
export function chart(
  options: ChartOptions,
  hasData: boolean,
  rest: Omit<Chart, "label" | "height" | "message" | "loading"> & {
    height: Chart["height"];
  },
): Chart {
  const none = options.empty || { ...words, ...options.words }.none;
  return {
    ...rest,
    text: hasData ? rest.text : none,
    count: hasData ? rest.count : 0,
    label: options.label,
    height: options.height ?? rest.height,
    message: hasData ? undefined : (options.empty ?? none),
    loading: options.loading,
  };
}
