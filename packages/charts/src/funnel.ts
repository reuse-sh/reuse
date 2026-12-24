import type { Chart } from "./chart.js";
import { soft } from "./color.js";
import type { Mark } from "./marks.js";
import { base, type ChartOptions, chart, percent, row } from "./options.js";
import {
  bar,
  fitText,
  isNumber,
  label,
  line,
  type Point,
  runs,
  shape,
  textWidth,
} from "./scale.js";

export interface FunnelOptions extends ChartOptions {
  /** The steps in order, each with how many got there. */
  steps: readonly { name: string; value: number }[];
  /** river reads left to right, and turns to stairs where a name would be cut. stairs reads down. */
  form?: "river" | "stairs";
}

/** How many people reach each step, and where they leave. */
export function funnelChart(options: FunnelOptions): Chart {
  const own = base(options);
  const steps = options.steps.map((step) => ({
    name: step.name,
    value: isNumber(step.value) ? Math.max(0, step.value) : 0,
    isMissing: !isNumber(step.value),
  }));
  const most = Math.max(0, ...steps.map((step) => step.value));
  const first = steps[0]?.value ?? 0;
  /** Without the first step there is nothing to take a share of. */
  const hasShare = !steps[0]?.isMissing;
  const { form = "river" } = options;
  const count = steps.length;
  return chart(options, most > 0, {
    height: form === "river" ? 180 : Math.max(1, count) * 44,
    grows: form === "river",
    count,
    start: 0,
    read: (index) => ({
      title: steps[index].name,
      rows: [
        row(
          options.label,
          steps[index].isMissing ? null : steps[index].value,
          own,
          own.color,
        ),
        ...(steps[index].isMissing || !hasShare
          ? []
          : [
              {
                name: own.words.share,
                value: percent(steps[index].value, first),
              },
            ]),
      ],
    }),
    draw(width, height) {
      const longest = Math.max(
        ...steps.map((item) => textWidth(item.name, 12)),
      );
      if (form === "stairs" || longest > width / count - 14) {
        const step = height / count;
        // In a narrow card a name stands over its bar instead of beside it.
        const isOver = longest + 16 > width * 0.38 && step >= 34;
        const lift = isOver ? 17 : 0;
        const tall = Math.min(30, isOver ? step - 27 : step * 0.7);
        const left = isOver ? 0 : Math.min(width * 0.44, longest + 16);
        const said = steps.map((item, index) =>
          item.isMissing
            ? own.words.none
            : index && hasShare
              ? percent(item.value, first)
              : own.format(item.value),
        );
        const right = isOver
          ? 0
          : Math.max(...said.map((text) => textWidth(text, 12))) + 14;
        const long = Math.max(10, width - left - right);
        const middle = left + long / 2;
        const wide = steps.map((item) =>
          item.value > 0 ? Math.max(4, (item.value / most) * long) : 0,
        );
        const y = (index: number) => index * step + lift;
        const text = (index: number) =>
          isOver ? index * step + 11 : y(index) + tall / 2 + 4;
        const block = (index: number, full: boolean) =>
          bar(
            middle - wide[index] / 2,
            y(index),
            wide[index],
            tall,
            full || index === count - 1 ? own.color : soft(own.color, 38),
          );
        return {
          grid: steps.flatMap((item, index) => [
            ...(index < count - 1 &&
            !isOver &&
            !item.isMissing &&
            !steps[index + 1].isMissing
              ? [
                  shape(
                    `M${middle - wide[index] / 2 + 4} ${y(index) + tall}H${middle + wide[index] / 2 - 4}L${middle + Math.max(0, wide[index + 1] / 2 - 4)} ${y(index + 1)}H${middle - Math.max(0, wide[index + 1] / 2 - 4)}Z`,
                    own.color,
                    { "fill-opacity": 0.07 },
                  ),
                ]
              : []),
            label(
              0,
              text(index),
              fitText(
                item.name,
                isOver ? width - textWidth(said[index], 12) - 12 : left - 12,
                12,
              ),
              "start",
              "value",
            ),
            label(width, text(index), said[index], "end"),
          ]),
          marks: steps.map((_, index) => block(index, false)),
          quiet: "others",
          row: 1,
          find: (_, at) =>
            at < 0 || at >= height ? -1 : Math.floor(at / step),
          at: (index) => [middle, y(index)],
          live: (index) => [block(index, true)],
        };
      }
      const cell = width / count;
      const top = 48;
      const middle = top + (height - top) / 2;
      // A step without data breaks the river, because a narrow one would read as nobody.
      const parts = runs(
        steps.map((item, index) =>
          item.isMissing
            ? null
            : { index, tall: (item.value / most) * ((height - top) / 2 - 2) },
        ),
      ).map(({ items }) => items);
      type Part = (typeof parts)[number];
      /** One side of the river, flat at each step and curved between, or the same side on the way back. */
      const edge = (
        part: Part,
        side: 1 | -1,
        scale: number,
        isBack = false,
      ) => {
        const spots = part.flatMap(({ index, tall }, at): Point[] => {
          const y = middle + side * tall * scale;
          const from = index * cell;
          return [
            [from, y],
            [from + cell * (at === part.length - 1 ? 1 : 0.62), y],
          ];
        });
        if (isBack) spots.reverse();
        return spots
          .map(([x, y], at) => {
            if (at === 0) return `${isBack ? "L" : "M"}${x} ${y}`;
            if (at % 2) return `H${x}`;
            const [before, from] = spots[at - 1];
            const turn = (before + x) / 2;
            return `C${turn} ${from} ${turn} ${y} ${x} ${y}`;
          })
          .join("");
      };
      const band = (part: Part, scale: number) =>
        `${edge(part, -1, scale)}${edge(part, 1, scale, true)}Z`;
      return {
        grid: steps.flatMap((item, index): Mark[] => [
          ...(index
            ? [
                [
                  "path",
                  {
                    d: `M${Math.round(index * cell) + 0.5} 0V${height}`,
                    class: "re-chart-divide",
                  },
                ] as Mark,
              ]
            : []),
          label(
            index * cell + (index ? 10 : 0),
            11,
            fitText(item.name, cell - 14),
            "start",
          ),
          label(
            index * cell + (index ? 10 : 0),
            31,
            item.isMissing
              ? fitText(own.words.none, cell - 14, 12.5)
              : textWidth(own.format(item.value), 12.5) > cell - 14
                ? own.axis(item.value)
                : own.format(item.value),
            "start",
            "value",
          ),
        ]),
        marks:
          most > 0
            ? parts.flatMap((part) => [
                shape(band(part, 1), own.color, { "fill-opacity": 0.09 }),
                shape(band(part, 0.64), own.color, { "fill-opacity": 0.2 }),
                line(edge(part, -1, 0.64), own.color),
                line(edge(part, 1, 0.64), own.color),
              ])
            : [],
        row: 1,
        find: (x) => (x < 0 || x >= width ? -1 : Math.floor(x / cell)),
        at: (index) => [(index + 0.5) * cell, top],
        live: (index) => [
          [
            "rect",
            {
              x: index * cell + 1,
              y: 0,
              width: cell - 1,
              height,
              rx: 4,
              class: "re-chart-column",
            },
          ],
        ],
      };
    },
  });
}
