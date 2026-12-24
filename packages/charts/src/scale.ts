import { type Mark, round } from "./marks.js";

const plain = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const tiny = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });
const exact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumSignificantDigits: 12,
});
const minus = (text: string) => text.replace("-", "−").replace("K", "k");
const isTiny = (value: number) => value !== 0 && Math.abs(value) < 0.01;

export const formatNumber = (value: number) =>
  minus((isTiny(value) ? tiny : plain).format(value));
export const formatCompact = (value: number) =>
  minus((isTiny(value) ? tiny : compact).format(value));
/** A round value of an axis, with every digit that tells it from the next one. */
export const formatTick = (value: number) => minus(exact.format(value));

export const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** A value as given, or null for a gap: null, undefined, NaN and Infinity alike. */
export const known = (value: number | null | undefined) =>
  isNumber(value) ? value : null;

/** The last point with a value, or -1. */
export const lastIndex = (items: readonly unknown[]) => {
  let index = items.length - 1;
  while (index >= 0 && items[index] === null) index -= 1;
  return index;
};

export const total = (values: readonly (number | null)[]) =>
  values.reduce<number>((sum, value) => sum + (value ?? 0), 0);

/** Round values that cover low to high in about `count` steps. */
export function niceTicks(
  low: number,
  high: number,
  count = 3,
  /** Keeps to whole numbers, for things that are counted. */
  whole = false,
) {
  if (!(high > low)) {
    if (low === 0) high = 1;
    else {
      const pad = Math.abs(low) / 2;
      high = low + pad;
      low -= pad;
    }
  }
  const steps = ticksBy(low, high, count, whole);
  const finer = ticksBy(low, high, count + 1, whole);
  const span = (ticks: readonly number[]) => ticks[ticks.length - 1] - ticks[0];
  // One more line is worth it when it saves the data from sitting in the lower half.
  return span(finer) <= span(steps) * 0.8 ? finer : steps;
}

function ticksBy(low: number, high: number, count: number, whole: boolean) {
  const raw = Math.max(whole ? 1 : 0, (high - low) / count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = [1, 2, 2.5, 5, 10].find(
    (step) => step * power >= raw * 0.999 && !(whole && (step * power) % 1),
  );
  const step = (unit ?? 10) * power;
  const first = Math.floor(low / step + 1e-9);
  const last = Math.ceil(high / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, index) =>
    Number(((first + index) * step).toPrecision(12)),
  );
}

/** How wide text will be at a font size, without asking the browser. Errs on the wide side. */
export function textWidth(text: string, size = 11.5) {
  let width = 0;
  for (const character of text)
    width += /[ᄀ-ￜ]|\p{Extended_Pictographic}/u.test(character)
      ? 1
      : /[\s.,:;'|ilIj!]/.test(character)
        ? 0.32
        : /[mwMW@%]/.test(character)
          ? 0.92
          : /[A-ZА-Я]/.test(character)
            ? 0.7
            : 0.6;
  return width * size;
}

/** The text, cut to fit a width with an ellipsis. */
export function fitText(text: string, width: number, size = 11.5) {
  if (textWidth(text, size) <= width) return text;
  const characters = Array.from(text);
  while (
    characters.length > 1 &&
    textWidth(`${characters.join("")}…`, size) > width
  )
    characters.pop();
  return `${characters.join("").trimEnd()}…`;
}

export type Anchor = "start" | "middle" | "end";

export function label(
  x: number,
  y: number,
  text: string,
  anchor: Anchor = "start",
  kind?: "strong" | "value" | "title" | "hero" | "pill",
): Mark {
  return [
    "text",
    {
      x,
      y,
      "text-anchor": anchor,
      class: kind ? `re-chart-text re-chart-text-${kind}` : "re-chart-text",
    },
    text,
  ];
}

/** A name under the plot. An update moves it only while the same names stand there. */
export function axisName(...given: Parameters<typeof label>): Mark {
  const [tag, attributes, text] = label(...given);
  return [tag, { ...attributes, "data-axis": "" }, text];
}

/** The point that carries the name of index: on a long axis a name that repeats stands at its start. */
export function namedAt(names: readonly string[], index: number) {
  let first = index;
  if (names.length > 14)
    while (first > 0 && names[first - 1] === names[index]) first -= 1;
  return first;
}

export const line = (
  d: string,
  stroke: string,
  width = 1.5,
  more: Record<string, string | number | undefined> = {},
): Mark => [
  "path",
  {
    d,
    fill: "none",
    stroke,
    "stroke-width": width,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "vector-effect": "non-scaling-stroke",
    ...more,
  },
];

export const shape = (
  d: string,
  fill: string,
  more: Record<string, string | number | undefined> = {},
): Mark => ["path", { d, fill, ...more }];

export const circle = (
  cx: number,
  cy: number,
  r: number,
  fill: string,
  more: Record<string, string | number | undefined> = {},
): Mark => ["circle", { cx, cy, r, fill, ...more }];

/** The one bar shape of the set: rounded ends, a full pill once it is thin. */
export function bar(
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  more: Record<string, string | number | undefined> = {},
): Mark {
  return [
    "rect",
    {
      x,
      y,
      width: Math.max(0, width),
      height: Math.max(0, height),
      rx: Math.max(0, Math.min(4, width / 2, height / 2)),
      fill,
      ...more,
    },
  ];
}

export type Point = readonly [x: number, y: number];

/** Straight segments with a small bend at each point, the one line shape of the set. */
export function bend(points: readonly Point[], radius = 4) {
  return points
    .map(([x, y], index) => {
      if (index === 0) return `M${round(x)} ${round(y)}`;
      const next = points[index + 1];
      if (!next) return `L${round(x)} ${round(y)}`;
      const toward = ([a, b]: Point) => {
        const length = Math.hypot(a - x, b - y) || 1;
        const part = Math.min(radius, length / 2) / length;
        return `${round(x + (a - x) * part)} ${round(y + (b - y) * part)}`;
      };
      return `L${toward(points[index - 1])}Q${round(x)} ${round(y)} ${toward(next)}`;
    })
    .join("");
}

/** The area between two edges, or between an edge and a level. */
export function area(top: readonly Point[], bottom: readonly Point[] | number) {
  if (top.length === 0) return "";
  const low =
    typeof bottom === "number"
      ? `L${round(top[top.length - 1][0])} ${round(bottom)}L${round(top[0][0])} ${round(bottom)}`
      : bend([...bottom].reverse()).replace("M", "L");
  return `${bend(top)}${low}Z`;
}

/** Runs of neighbouring points without a gap. */
export function runs<Item>(items: readonly (Item | null)[]) {
  const found: { start: number; items: Item[] }[] = [];
  let open: { start: number; items: Item[] } | undefined;
  items.forEach((item, index) => {
    if (item === null) open = undefined;
    else if (open) open.items.push(item);
    else {
      open = { start: index, items: [item] };
      found.push(open);
    }
  });
  return found;
}

/** A vertical fade of a colour, under a single line. */
export function fade(id: string, color: string): Mark {
  return [
    "linearGradient",
    { id, x1: 0, x2: 0, y1: 0, y2: 1 },
    [
      ["stop", { "stop-color": color, "stop-opacity": 0.2 }],
      ["stop", { offset: 1, "stop-color": color, "stop-opacity": 0.02 }],
    ],
  ];
}

/** The ground behind the column being read, as wide as its slot, so a low or thin bar is still found. */
export function slot(
  x: number,
  cell: number,
  top: number,
  bottom: number,
): Mark {
  const radius = Math.min(4, cell / 2);
  const left = round(x - cell / 2);
  const right = round(x + cell / 2);
  return [
    "path",
    {
      d: `M${left} ${bottom}V${top + radius}Q${left} ${top} ${left + radius} ${top}H${right - radius}Q${right} ${top} ${right} ${top + radius}V${bottom}Z`,
      class: "re-chart-column",
    },
  ];
}

/**
 * Shares one length out over parts so that none is shorter than least. Short parts are paid for by the
 * long ones, and the smallest are left out where there is no room for all.
 */
export function portions(lengths: readonly number[], least: number) {
  const whole = Math.max(least, total(lengths));
  const kept = lengths
    .map((_, index) => index)
    .filter((index) => lengths[index] > 0)
    .sort((a, b) => lengths[b] - lengths[a])
    .slice(0, Math.max(1, Math.floor(whole / least + 1e-9)));
  const shares = lengths.map(() => 0);
  let free = whole;
  let rest = total(kept.map((index) => lengths[index]));
  // From the shortest up, so each part knows what the ones before it left over.
  for (const index of kept.reverse()) {
    shares[index] = Math.max(least, (lengths[index] / rest) * free);
    free -= shares[index];
    rest -= lengths[index];
  }
  return shares;
}

export const hairline = (x: number, top: number, bottom: number): Mark => [
  "path",
  { d: `M${round(x)} ${round(top)}V${round(bottom)}`, class: "re-chart-cross" },
];

export const dot = (x: number, y: number, color: string): Mark =>
  circle(x, y, 3.5, color, { class: "re-chart-dot" });

/** Where the data stands now: a dot with a halo in the colour of its line. */
export const nowDot = (x: number, y: number, color: string): Mark => [
  "g",
  {},
  [
    circle(x, y, 8, color, {
      "fill-opacity": 0.14,
      stroke: color,
      "stroke-opacity": 0.4,
    }),
    circle(x, y, 3.5, "var(--re-chart-ink)"),
  ],
];

/** The line of a goal, with its value where there is room for an axis. */
export const goalLine = (
  y: number,
  end: number,
  width: number,
  text: string,
): Mark[] => [
  ["path", { d: `M0 ${y}H${end}`, class: "re-chart-goal" }],
  ...(width >= AXIS_FROM ? [label(width, y + 4, text, "end", "strong")] : []),
];

/** A value on a dark ground that stands out from the axis. */
export const pill = (
  x: number,
  y: number,
  width: number,
  text: string,
  kind = "",
): Mark[] => [
  ["rect", { x, y, width, height: 18, rx: 9, class: `re-chart-pill${kind}` }],
  label(x + width / 2, y + 13, text, "middle", "pill"),
];

/** The label of the point being read, set as a pill over the axis so the eye keeps the place. */
export function axisPill(
  xs: readonly number[],
  names: readonly string[],
  index: number,
  bottom: number,
  end: number,
  grid: readonly Mark[],
): Mark {
  const x = xs[index];
  const text = names[index];
  // On a long axis points in a row with one name, such as the four values of a day, share a label.
  const first = namedAt(names, index);
  let last = index;
  if (xs.length > 14)
    while (last < xs.length - 1 && names[last + 1] === text) last += 1;
  const width = textWidth(text) + 14;
  const left = Math.max(0, Math.min(end - width, x - width / 2));
  // A label half under the pill would leave a scrap, so the ground covers it whole.
  let from = left;
  let to = left + width;
  for (const [tag, { x: at, y, "text-anchor": anchor }, name] of grid) {
    if (tag !== "text" || Math.abs(Number(y) - bottom - 21) > 1) continue;
    const wide = textWidth(String(name));
    const start =
      Number(at) -
      (anchor === "end" ? wide : anchor === "middle" ? wide / 2 : 0);
    const isDouble =
      name === text && start <= xs[last] + 1 && start + wide >= xs[first] - 1;
    if (!isDouble && (start > left + width + 4 || start + wide < left - 4))
      continue;
    from = Math.min(from, start - 1);
    to = Math.max(to, start + wide + 1);
  }
  return [
    "g",
    {},
    [
      [
        "rect",
        {
          x: from,
          y: bottom + 8,
          width: to - from,
          height: 18,
          fill: "var(--re-chart-surface)",
        },
      ],
      ...pill(left, bottom + 8, width, text),
    ],
  ];
}

/** A narrower plot gives its whole width to the data. The tooltip still says every value. */
export const AXIS_FROM = 240;

export interface Frame {
  /** Right edge of the plot, before the value labels. */
  end: number;
  top: number;
  bottom: number;
  y: (value: number) => number;
  grid: Mark[];
}

/** Dotted lines at round values, with the values in a gutter on the right. */
export function frame(
  width: number,
  height: number,
  options: {
    ticks: readonly number[];
    format: (value: number) => string;
    /** Room above the plot for labels drawn on the data. */
    top?: number;
    /** Room between the lowest line and the axis for labels drawn under the data. */
    foot?: number;
    /** Leaves out the values, for a plot that is counted or empty. */
    bare?: boolean;
    /** A value whose line and label are drawn by the chart itself. */
    skip?: number;
    /** A value whose line is drawn by the chart itself, while the axis keeps its label. */
    ruled?: number;
  },
): Frame {
  const { ticks, format, top = 8, foot = 0, bare = false, skip } = options;
  const { ruled = skip } = options;
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const names = ticks.map(format);
  const gutter =
    bare || width < AXIS_FROM
      ? 0
      : Math.ceil(
          Math.max(
            ...[...names, ...(skip === undefined ? [] : [format(skip)])].map(
              (name) => textWidth(name),
            ),
          ) + 10,
        );
  const end = Math.max(1, width - gutter);
  const bottom = Math.max(top + 1, height - 26);
  const y = (value: number) =>
    bottom - foot - ((value - low) / (high - low)) * (bottom - foot - top);
  const grid: Mark[] = ticks
    // A line that the chart draws itself replaces the dotted one under it.
    .filter(
      (tick) =>
        ruled === undefined || !tick || Math.abs(y(tick) - y(ruled)) >= 3,
    )
    .map((tick) => [
      "path",
      {
        d: `M0 ${Math.round(y(tick)) + 0.5}H${round(end)}`,
        class:
          tick === 0 || (low > 0 && tick === low && !foot)
            ? "re-chart-base"
            : "re-chart-grid-line",
      },
    ]);
  if (gutter)
    ticks.forEach((tick, index) => {
      if (skip === undefined || Math.abs(y(tick) - y(skip)) >= 12)
        grid.push(label(width, y(tick) + 4, names[index], "end"));
    });
  return { end, top, bottom, y, grid };
}

/**
 * Labels under the plot: as many as fit without touching, evenly spaced from the first. The strong
 * one takes the place of a neighbour. With keepsLast it gives way where it would touch the last one.
 */
export function axisLabels(
  xs: readonly number[],
  names: readonly string[],
  y: number,
  end: number,
  strong?: number,
  keepsLast = false,
): Mark[] {
  const count = Math.min(xs.length, names.length);
  if (count === 0) return [];
  // On a long axis a name that repeats, such as a day with four values, stands once, at its start.
  const starts = Array.from({ length: count }, (_, index) => index).filter(
    (index) => count <= 14 || index === 0 || names[index] !== names[index - 1],
  );
  const { length } = starts;
  const widest = Math.max(...starts.map((index) => textWidth(names[index])));
  // The first and last labels move inside the plot, so their neighbours need half a label more.
  const room = Math.max(widest + 14, widest * 1.5 + 8);
  const span = xs[starts[length - 1]] - xs[0];
  /** How many points one label takes up. */
  const need = Math.max(1, Math.ceil((room / (span || 1)) * (length - 1)));
  const boxOf = (index: number) => {
    const name = fitText(names[index], end);
    const wide = textWidth(name);
    const from = Math.max(0, Math.min(end - wide, xs[index] - wide / 2));
    return { index, name, wide, from, edge: from + wide + 8 };
  };
  type Box = ReturnType<typeof boxOf>;
  const touch = (a: Box, b: Box) => a.from < b.edge && b.from < a.edge;
  let shown = starts;
  if (need > 1) {
    // Long axes keep a handful of labels: every step costs reading, and the pill names any point.
    const most = length > 14 ? 4 : length;
    if (length <= 14 || names.every((name) => /^\d{1,2}:\d\d$/.test(name))) {
      // Months and hours are counted by the reader, so they keep one step, from the strong label if any.
      const step = Math.max(need, Math.ceil((length - 1) / most));
      const anchor = length > 14 ? 0 : Math.max(0, starts.indexOf(strong ?? 0));
      shown = starts.filter((_, index) => index % step === anchor % step);
    } else {
      const parts = Math.max(
        1,
        Math.min(most, Math.floor((length - 1) / need)),
      );
      shown = Array.from(
        { length: parts + 1 },
        (_, index) => starts[Math.round((index * (length - 1)) / parts)],
      );
      const last = starts[length - 1];
      const meetsLast =
        strong !== undefined &&
        strong !== last &&
        touch(boxOf(strong), boxOf(last));
      if (meetsLast && keepsLast) {
        shown = shown.filter((index) => index !== strong);
        strong = undefined;
      }
      // The label that stands out, such as the current month, takes the place of its neighbour.
      if (strong !== undefined && !shown.includes(strong)) {
        const at =
          1 +
          nearest(
            shown.slice(1).map((index) => xs[index]),
            xs[strong],
          );
        // The last one stays beside it where both fit.
        shown.splice(at, shown[at] === last && !meetsLast ? 0 : 1, strong);
      }
    }
  }
  const boxes = shown.map(boxOf);
  const kept = boxes.filter(
    ({ index }) =>
      index === strong || (keepsLast && index === starts[length - 1]),
  );
  const placed: Mark[] = [];
  let edge = 0;
  for (const box of boxes) {
    const { index, name, wide, from } = box;
    if (from < edge) continue;
    // A label that stays makes the ones it would touch give way.
    if (kept.some((other) => other !== box && touch(box, other))) continue;
    edge = box.edge;
    const isFirst = from > xs[index] - wide / 2;
    const isLast = from < xs[index] - wide / 2;
    placed.push(
      axisName(
        isFirst ? 0 : isLast ? end : xs[index],
        y,
        name,
        isFirst ? "start" : isLast ? "end" : "middle",
        index === strong ? "strong" : undefined,
      ),
    );
  }
  return placed;
}

export function nearest(xs: readonly number[], x: number) {
  let best = -1;
  let distance = Infinity;
  for (let index = 0; index < xs.length; index += 1) {
    const away = Math.abs(xs[index] - x);
    if (away < distance) {
      distance = away;
      best = index;
    }
  }
  return best;
}

export function nearestPoint(
  points: readonly Point[],
  x: number,
  y: number,
  reach: number,
) {
  let best = -1;
  let distance = reach;
  points.forEach((point, index) => {
    const away = Math.hypot(point[0] - x, point[1] - y);
    if (away <= distance) {
      distance = away;
      best = index;
    }
  });
  return best;
}

export const spread = (count: number, from: number, to: number) =>
  Array.from({ length: count }, (_, index) =>
    count === 1 ? to : from + ((to - from) * index) / (count - 1),
  );

/** Centres of equal columns. */
export const columns = (count: number, width: number) =>
  Array.from({ length: count }, (_, index) => ((index + 0.5) * width) / count);
