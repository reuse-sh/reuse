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
  shape,
  textWidth,
} from "./scale.js";

export interface FunnelOptions extends ChartOptions {
  /** The steps in order, each with how many got there. */
  steps: readonly { name: string; value: number }[];
  /** river reads left to right and suits a wide card, stairs reads down and keeps long names. */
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
        ...(steps[index].isMissing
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
      if (form === "stairs") {
        const step = height / count;
        const tall = Math.min(30, step * 0.7);
        const left = Math.min(
          width * 0.44,
          Math.max(...steps.map((item) => textWidth(item.name, 12))) + 16,
        );
        const said = steps.map((item, index) =>
          item.isMissing
            ? own.words.none
            : index
              ? percent(item.value, first)
              : own.format(item.value),
        );
        const right = Math.max(...said.map((text) => textWidth(text, 12))) + 14;
        const long = Math.max(10, width - left - right);
        const middle = left + long / 2;
        const wide = steps.map((item) =>
          item.value > 0 ? Math.max(4, (item.value / most) * long) : 0,
        );
        const y = (index: number) => index * step;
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
            ...(index < count - 1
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
              y(index) + tall / 2 + 4,
              fitText(item.name, left - 12, 12),
              "start",
              "value",
            ),
            label(width, y(index) + tall / 2 + 4, said[index], "end"),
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
      const half = steps.map(
        (item) => (item.value / most) * ((height - top) / 2 - 2),
      );
      const edge = (side: 1 | -1, scale: number) => {
        let d = `M0 ${middle + side * half[0] * scale}`;
        steps.forEach((_, index) => {
          const y = middle + side * half[index] * scale;
          const flat = index * cell + cell * (index === count - 1 ? 1 : 0.62);
          d += `H${flat}`;
          const next = half[index + 1];
          if (next !== undefined) {
            const to = middle + side * next * scale;
            const end = (index + 1) * cell;
            d += `C${(flat + end) / 2} ${y} ${(flat + end) / 2} ${to} ${end} ${to}`;
          }
        });
        return d;
      };
      const back = (scale: number) => {
        let d = `V${middle + half[count - 1] * scale}`;
        for (let index = count - 1; index >= 0; index -= 1) {
          const y = middle + half[index] * scale;
          d += index === count - 1 ? `H${index * cell}` : `H${index * cell}`;
          if (index > 0) {
            const to = middle + half[index - 1] * scale;
            const flat = (index - 1) * cell + cell * 0.62;
            const start = index * cell;
            d += `C${(flat + start) / 2} ${y} ${(flat + start) / 2} ${to} ${flat} ${to}`;
          }
        }
        return `${d}Z`;
      };
      const band = (scale: number) =>
        most > 0 ? edge(-1, scale) + back(scale) : "";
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
            ? [
                shape(band(1), own.color, { "fill-opacity": 0.09 }),
                shape(band(0.64), own.color, { "fill-opacity": 0.2 }),
                line(edge(-1, 0.64), own.color),
                line(edge(1, 0.64), own.color),
              ]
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
