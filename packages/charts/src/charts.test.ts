import { describe, expect, it } from "vitest";
import type { Moment } from "./chart.js";
import {
  areaChart,
  barChart,
  type Chart,
  calendarChart,
  compareChart,
  donutChart,
  flowChart,
  funnelChart,
  gaugeChart,
  goalChart,
  lineChart,
  liveChart,
  radarChart,
  rangeChart,
  rankChart,
  renderChart,
  renderLegend,
  scatterChart,
  shareChart,
  sparkline,
  statusChart,
  swarmChart,
  zoneChart,
} from "./index.js";
import type { Mark } from "./marks.js";
import type { TimeOptions } from "./options.js";

type Numbers = readonly number[];
const label = "Sales";
const names = (values: Numbers) => values.map((_, index) => `Day ${index + 1}`);
const items = (values: Numbers) =>
  values.map((value, index) => ({ name: `Part ${index + 1}`, value }));
const halves = (values: Numbers) => [
  { name: "A", values },
  { name: "B", values: [...values].reverse() },
];

/** Every chart, drawn from one list of numbers, so odd data reaches all of them. */
const builders: Record<string, (values: Numbers) => Chart> = {
  line: (values) => lineChart({ label, labels: names(values), values }),
  forecast: (values) =>
    lineChart({
      label,
      labels: names(values),
      values,
      now: 1,
      peak: true,
      range: { low: values, high: values },
      band: { from: 1, to: 2, label: "band" },
      events: [{ at: 0, label: "deploy" }],
    }),
  split: (values) =>
    lineChart({
      label,
      labels: names(values),
      values,
      fit: true,
      goal: { value: 3, split: true },
    }),
  step: (values) =>
    lineChart({ label, labels: names(values), values, step: true }),
  live: (values) =>
    liveChart({
      label,
      times: values.map((_, index) => index * 1000),
      values,
      goal: { value: 3 },
    }),
  bars: (values) => barChart({ label, labels: names(values), values }),
  stack: (values) =>
    barChart({ label, labels: names(values), series: halves(values) }),
  pins: (values) =>
    barChart({ label, labels: names(values), values, form: "pin" }),
  strokes: (values) =>
    barChart({ label, labels: names(values), values, form: "stroke" }),
  dots: (values) =>
    barChart({ label, labels: names(values), values, form: "dot" }),
  track: (values) =>
    barChart({ label, labels: names(values), values, track: 10 }),
  area: (values) =>
    areaChart({
      label,
      labels: names(values),
      series: halves(values),
      limit: { value: 5, label: "limit" },
      forecast: 9,
    }),
  range: (values) =>
    rangeChart({
      label,
      labels: names(values),
      ranges: values.map((value) => [value, value + 2] as const),
    }),
  rank: (values) =>
    rankChart({ label, labels: names(values), series: halves(values) }),
  spark: (values) => sparkline({ label, values }),
  sparkBars: (values) => sparkline({ label, values, form: "bar" }),
  sparkCells: (values) => sparkline({ label, values, form: "cell" }),
  flow: (values) => flowChart({ label, items: items(values) }),
  share: (values) => shareChart({ label, items: items(values) }),
  quota: (values) =>
    shareChart({ label, items: items(values), whole: 50, form: "tick" }),
  donut: (values) => donutChart({ label, items: items(values) }),
  goals: (values) =>
    goalChart({
      label,
      items: items(values).map((item) => ({ ...item, goal: 4 })),
    }),
  gauge: (values) => gaugeChart({ label, value: values[0], note: "of 100" }),
  zone: (values) =>
    zoneChart({
      label,
      value: values[0],
      zones: [
        { name: "Good", to: 3 },
        { name: "Bad", to: 9 },
      ],
    }),
  compare: (values) =>
    compareChart({
      label,
      items: items(values).map((item) => ({ ...item, mark: 2 })),
    }),
  calendar: (values) => calendarChart({ label, from: "2026-01-01", values }),
  calendarDots: (values) =>
    calendarChart({ label, from: "2026-01-01", values, form: "dot" }),
  status: (values) =>
    statusChart({
      label,
      labels: names(values),
      states: values.map(() => "up" as const),
    }),
  river: (values) => funnelChart({ label, steps: items(values) }),
  stairs: (values) =>
    funnelChart({ label, steps: items(values), form: "stairs" }),
  scatter: (values) =>
    scatterChart({
      label,
      xName: "X",
      yName: "Y",
      sizeName: "Size",
      points: values.map((value, index) => ({
        name: `P${index}`,
        x: index,
        y: value,
        size: value,
      })),
    }),
  swarm: (values) =>
    swarmChart({
      label,
      groups: [
        { name: "A", values },
        { name: "None", values: [] },
      ],
    }),
  radar: (values) =>
    radarChart({
      label,
      axes: names(values),
      series: [{ name: "A", values }],
    }),
};

const data: Record<string, Numbers> = {
  usual: [3, 5, 2, 8, 4],
  empty: [],
  "one value": [4],
  zeros: [0, 0, 0],
  "the same value": [7, 7, 7],
  "below zero": [-5, 3, -8, 2],
  "not numbers": [Number.NaN, Number.POSITIVE_INFINITY, 2, Number.NaN],
  "no numbers at all": [Number.NaN, Number.NaN],
  huge: [1e15, 4e15, 2.5e15],
  tiny: [1e-9, 4e-9, 2e-9],
  "a year": Array.from({ length: 366 }, (_, index) => (index * 37) % 101),
};

describe("every chart", () => {
  for (const [name, build] of Object.entries(builders))
    it(`${name} draws finite geometry for any data and width`, () => {
      for (const [kind, values] of Object.entries(data)) {
        const chart = build(values);
        for (const width of [40, 120, 320, 1200]) {
          const drawn = renderChart(chart, { width });
          expect(drawn, `${kind} at ${width}`).not.toMatch(
            /NaN|Infinity|undefined|(?:width|height|r)="-/,
          );
          const scene = chart.draw(width, 160, "id");
          for (const index of chart.count ? [0, chart.count - 1] : []) {
            const marks = JSON.stringify(scene.live?.(index) ?? []);
            expect(marks, `${kind}, reading ${index}`).not.toMatch(/NaN|null/);
            const at = scene.at?.(index) ?? [0, 0];
            expect(at.every(Number.isFinite), `${kind}, at ${index}`).toBe(
              true,
            );
            expect(chart.read(index).rows.length).toBeGreaterThan(0);
          }
        }
      }
    });

  it("says there is no data, or says what you tell it", () => {
    expect(lineChart({ label, labels: [], values: [] }).message).toBe(
      "No data",
    );
    expect(
      donutChart({ label, items: [], empty: "No sales yet" }).message,
    ).toBe("No sales yet");
    expect(barChart({ label, labels: ["a"], values: [0] }).message).toBe(
      undefined,
    );
  });

  it("escapes names in the drawing and the legend", () => {
    const name = '<img src=x onerror="alert(1)">';
    const chart = flowChart({ label, items: [{ name, value: 2 }] });
    expect(renderChart(chart, { width: 900 })).not.toContain("<img");
    expect(renderLegend(chart.legend ?? [])).not.toContain("<img");
  });
});

const drawnAt = (chart: Chart, width: number) => renderChart(chart, { width });
const attribute = (source: string, tag: string, name: string) =>
  Array.from(
    source.matchAll(new RegExp(`<${tag}[^>]* ${name}="([^"]*)"`, "g")),
    (match) => Number(match[1]),
  );

describe("values", () => {
  it("leaves a gap for a missing value and draws a real zero", () => {
    const chart = lineChart({
      label,
      labels: ["a", "b", "c", "d", "e"],
      values: [4, 5, null, 0, 3],
      fill: false,
    });
    const lines = chart.draw(300, 160, "id").marks[0][2];
    expect(
      Array.isArray(lines) && lines.filter(([tag]) => tag === "path").length,
    ).toBe(2);
    expect(chart.read(2).rows[0].value).toBe("No data");
    expect(chart.read(3).rows[0].value).toBe("0");
  });

  it("never rounds a part away or a goal up", () => {
    const share = shareChart({
      label,
      items: [
        { name: "Most", value: 9990 },
        { name: "Bit", value: 10 },
      ],
    });
    expect(share.read(0).rows[1].value).toBe("99%");
    expect(share.read(1).rows[1].value).toBe("<1%");
    expect(
      Math.min(...attribute(drawnAt(share, 300), "rect", "width")),
    ).toBeGreaterThan(1.5);

    const filled = (value: number) =>
      (
        goalChart({
          label,
          items: [{ name: "Goal", value, goal: 1000 }],
        }).draw(350, 34, "id").marks[0][2] as readonly unknown[]
      ).length;
    expect(filled(0)).toBe(0);
    expect(filled(1)).toBe(1);
    expect(filled(999)).toBe(49);
    expect(filled(1000)).toBe(50);
  });

  it("leaves a gap in an area where nothing was measured", () => {
    const chart = areaChart({
      label,
      labels: ["a", "b", "c", "d", "e"],
      values: [3, 4, null, 5, 6],
    });
    const layer = chart.draw(300, 160, "id").marks[0][2] as readonly unknown[];
    expect(layer).toHaveLength(4);
  });

  it("keeps the last tick of a quota open until it is used up", () => {
    const track = (value: number) =>
      shareChart({
        label,
        form: "tick",
        whole: 1000,
        items: [{ name: "Used", value }],
      }).draw(300, 34, "id").grid.length;
    expect(track(999)).toBe(1);
    expect(track(1000)).toBe(0);
  });

  it("leaves the rest of a quota open beside many small parts", () => {
    for (const [width, small] of [
      [300, 40],
      [120, 20],
      [60, 8],
    ]) {
      const { grid, marks } = shareChart({
        label,
        whole: 1010,
        items: items([1000, ...Array<number>(small).fill(0.1)]),
      }).draw(width, 8, "id");
      const spans = [...marks, ...grid].map(([, { x, width }]) => ({
        from: Number(x),
        to: Number(x) + Number(width),
      }));
      expect(spans).toHaveLength(small + 2);
      expect(spans.at(-1)?.to).toBeCloseTo(width);
      spans.slice(1).forEach(({ from }, index) => {
        expect(from, `${small} in ${width}`).toBeGreaterThan(spans[index].to);
      });
    }
  });

  it("draws a limit in place of the grid line of the same value", () => {
    const grid = (value: number) =>
      areaChart({
        label,
        labels: names([1, 2, 3]),
        values: [1, 20, 60],
        limit: { value },
      }).draw(360, 180, "id").grid;
    const lines = (value: number) =>
      grid(value).filter(([, mark]) => mark.class === "re-chart-grid-line");
    expect(lines(50)).toHaveLength(3);
    expect(lines(40)).toHaveLength(2);
    // The axis still says its value, because the limit has its own name on the other side.
    expect(grid(40).map(([, , text]) => text)).toContain("40");
  });

  it("gives a bubble an area in proportion to its size", () => {
    const point = { name: "A", x: 1, y: 1 };
    const [large, small] = scatterChart({
      label,
      xName: "X",
      yName: "Y",
      points: [
        { ...point, size: 100 },
        { ...point, size: 25 },
      ],
    }).draw(300, 200, "id").marks;
    expect((Number(large[1].r) / Number(small[1].r)) ** 2).toBeCloseTo(4);
  });

  it("keeps the bars of a sparkline inside when all are below zero", () => {
    const drawn = drawnAt(
      sparkline({ label, values: [-2, -1], form: "bar" }),
      100,
    );
    expect(Math.min(...attribute(drawn, "rect", "y"))).toBeGreaterThanOrEqual(
      0,
    );
    expect(Math.max(...attribute(drawn, "rect", "height"))).toBeLessThan(24);
  });

  it("tells the steps of any axis apart", () => {
    for (const values of [
      [0.001, 0.004],
      [10_000, 10_060],
      [1_000_000, 1_250_000],
    ]) {
      const { grid } = lineChart({
        label,
        labels: ["a", "b"],
        values,
        fit: true,
      }).draw(300, 160, "id");
      const texts = grid
        .filter(([tag]) => tag === "text")
        .map((mark) => mark[2]);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });

  it("draws a forecast that is a single point", () => {
    const chart = lineChart({
      label,
      labels: ["a", "b", "c"],
      values: [4, null, 7],
      now: 0,
    });
    expect(chart.draw(60, 160, "id").marks.at(-1)?.[2]).toHaveLength(2);
  });

  it("shows a short failure among many periods", () => {
    const states = Array.from({ length: 2000 }, (_, index) =>
      index === 777 ? ("down" as const) : ("up" as const),
    );
    const chart = statusChart({ label, labels: states.map(String), states });
    const scene = chart.draw(360, 24, "id");
    expect(scene.marks.length).toBeLessThanOrEqual(120);
    const red = scene.marks.filter(([, { fill }]) =>
      String(fill).includes("red"),
    );
    expect(red).toHaveLength(1);
    const x = Number(red[0][1].x) + 1;
    expect(scene.find?.(x, 5)).toBe(777);
  });

  it("draws a loss to the left of zero and says when a row has no value", () => {
    const chart = compareChart({
      label,
      items: [
        { name: "Loss", value: -500 },
        { name: "Gain", value: 200 },
        { name: "Unknown", value: Number.NaN },
      ],
    });
    expect(chart.read(0).rows[0].value).toBe("−500");
    expect(chart.read(2).rows[0].value).toBe("No data");
    const [loss, gain] = attribute(
      renderChart(chart, { width: 400 }).split("re-chart-marks")[1],
      "rect",
      "x",
    );
    expect(loss).toBeLessThan(gain);
  });

  it("says no data for a missing part, step, goal and measure", () => {
    const value = Number.NaN;
    const rest = { name: "Known", value: 4 };
    for (const chart of [
      donutChart({ label, items: [{ name: "A", value }, rest] }),
      funnelChart({ label, steps: [{ name: "A", value }, rest] }),
      radarChart({
        label,
        axes: ["a", "b", "c"],
        series: [{ name: "A", values: [value, 1, 2] }],
      }),
    ])
      expect(chart.read(0).rows.map((row) => row.value)).toEqual(["No data"]);
    const goal = goalChart({ label, items: [{ name: "A", value, goal: 5 }] });
    expect(goal.read(0).rows).toMatchObject([{ value: "No data / 5" }]);
  });

  it("says no data, and never zero, wherever a missing value is named", () => {
    const value = Number.NaN;
    const items = [
      { name: "Known", value: 8 },
      { name: "Missing", value },
    ];
    const texts = (marks: readonly unknown[] = []) =>
      JSON.stringify(marks).match(/(?<=\},")[^"]+/g) ?? [];
    const flow = flowChart({ label, items }).draw(400, 160, "id");
    expect(texts(flow.grid)).toEqual(
      expect.arrayContaining(["Missing", "No data"]),
    );
    const ring = donutChart({ label, items }).draw(160, 160, "id").live?.(1);
    expect(texts(ring)).toEqual(["No data", "Missing"]);

    const series = [
      { name: "Known", values: [1, 2] },
      { name: "Missing", values: [null, null] },
    ];
    for (const chart of [barChart, areaChart]) {
      const { legend } = chart({ label, labels: ["a", "b"], series });
      expect(legend?.[1]).toMatchObject({ value: "No data" });
      expect(legend?.[1].note).toBeUndefined();
    }

    const steps = [
      { name: "First", value },
      { name: "Second", value: 12 },
    ];
    const funnel = funnelChart({ label, steps, form: "stairs" });
    expect(texts(funnel.draw(400, 90, "id").grid)).toContain("12");
    expect(funnel.read(1).rows).toHaveLength(1);

    const goal = goalChart({
      label,
      items: [{ name: "A", value: 5, goal: value }],
    });
    expect(goal.read(0).rows).toHaveLength(1);
    expect(goal.draw(300, 34, "id").marks[0][2]).toHaveLength(0);
  });

  it("passes by a measure a profile does not have", () => {
    const { marks, live } = radarChart({
      label,
      axes: ["a", "b", "c", "d", "e"],
      series: [{ name: "A", values: [10, 10, Number.NaN, 10, 10] }],
    }).draw(300, 220, "id");
    const outline = marks[0][2]?.[0] as readonly [string, { d: string }];
    expect(outline[1].d.split("L")).toHaveLength(4);
    expect(live?.(2).filter(([tag]) => tag === "circle")).toHaveLength(0);
  });

  it("treats a hole in a list as a missing value", () => {
    const values: number[] = [];
    values[0] = 1;
    values[2] = 3;
    const calendar = calendarChart({ label, from: "2026-01-05", values });
    expect(calendar.read(1)).toMatchObject({
      title: "Tue, Jan 6",
      rows: [{ value: "No data" }],
    });
    expect(sparkline({ label, values }).read(1).rows[0].value).toBe("No data");
  });

  it("says there is no data in the drawing a server sends", () => {
    const empty = "No sales yet";
    const chart = barChart({ label, labels: ["a"], values: [null], empty });
    expect(renderChart(chart)).toContain(empty);
    expect(renderChart(donutChart({ label, items: [], empty }))).toContain(
      empty,
    );
  });

  it("leaves out a goal, limit, band or forecast that is not a number", () => {
    const usual = { label, labels: ["a", "b", "c"], values: [10, 20, null] };
    const value = Number.NaN;
    const plain = drawnAt(areaChart(usual), 300).replace(/re-chart-s\d+/g, "");
    const odd = areaChart({ ...usual, limit: { value }, forecast: value });
    expect(drawnAt(odd, 300).replace(/re-chart-s\d+/g, "")).toBe(plain);
    for (const chart of [
      lineChart({ ...usual, goal: { value }, band: { from: 1, to: value } }),
      barChart({ ...usual, goal: { value }, track: value }),
    ])
      expect(drawnAt(chart, 300)).not.toMatch(/NaN|Infinity/);
  });

  it("stands a goal on the scale of the dots", () => {
    const chart = barChart({
      label,
      labels: ["a", "b"],
      values: [97, 60],
      form: "dot",
      goal: { value: 75 },
    });
    const { grid, marks } = chart.draw(300, 160, "id");
    const line = grid.find(([, { class: name }]) => name === "re-chart-goal");
    const goal = Number(String(line?.[1].d).match(/M0 ([\d.]+)/)?.[1]);
    const top = (at: number) =>
      Math.min(
        ...(marks[at][2] as readonly [string, { cy: number }][]).map(
          (dot) => dot[1].cy,
        ),
      );
    expect(top(0)).toBeLessThan(goal);
    expect(top(1)).toBeGreaterThan(goal);
  });

  it("keeps a sliver for a tiny part and a tick open on an unfinished dial", () => {
    const items = [
      { name: "Most", value: 10_000 },
      { name: "Bit", value: 5 },
      { name: "Bit 2", value: 5 },
    ];
    const arcs = donutChart({ label, items }).draw(160, 160, "id").marks;
    // Round ends make a dot of the shortest dash.
    for (const at of [1, 2]) {
      expect(arcs[at][1]["stroke-linecap"]).toBe("round");
      expect(arcs[at][1]["stroke-dasharray"]).toMatch(/^0\.01 /);
    }
    const ticks = shareChart({ label, items, form: "tick" }).draw(
      300,
      34,
      "id",
    );
    for (const [, , part] of ticks.marks) expect(part).not.toHaveLength(0);
    const dial = gaugeChart({ label, value: 99.4 }).draw(300, 170, "id").marks;
    expect(String(dial.at(-1)?.[1].stroke)).toContain("track");
  });

  it("names everyone in a ranking, also who dropped out", () => {
    const chart = rankChart({
      label,
      labels: ["a", "b", "c"],
      series: [
        { name: "Stays", values: [2, 2, null] },
        { name: "Leaves", values: [1, null, null] },
      ],
    });
    const drawn = drawnAt(chart, 400);
    expect(drawn).toContain(">Stays</text>");
    expect(drawn).toContain(">Leaves</text>");
  });

  it("says that a calendar and a status without data are empty", () => {
    const calendar = calendarChart({
      label,
      from: "2026-01-01",
      values: [null, null],
    });
    expect(calendar.message).toBe("No data");
    const states = ["none", "up", "up"] as const;
    const status = statusChart({ label, labels: ["a"], states });
    expect(status.count).toBe(0);
    expect(status.text).toBe("No data");
  });

  it("reads out what the eye sees beside the values", () => {
    const area = areaChart({
      label,
      labels: ["a", "b", "c"],
      values: [1, 2, null],
      limit: { value: 5, label: "Budget" },
      forecast: 6,
    });
    expect(area.read(1).rows.slice(1)).toMatchObject([
      { name: "Budget", value: "5" },
      { name: "c, forecast", value: "6" },
    ]);
    const line = lineChart({
      label,
      labels: ["a"],
      values: [1],
      band: { from: 1, to: 2 },
    });
    expect(line.read(0).rows[1].value).toBe("1 – 2");
    const scatter = scatterChart({
      label,
      xName: "X",
      yName: "Y",
      groups: [{ name: "Guides" }],
      points: [{ name: "Billing", x: 1, y: 1, group: "Guides" }],
    });
    expect(scatter.read(0).title).toBe("Billing, Guides");
  });

  it("stacks parts up from zero and hangs negative ones below it", () => {
    const chart = barChart({
      label,
      labels: ["a"],
      series: [
        { name: "In", values: [6] },
        { name: "Out", values: [-3] },
        { name: "More", values: [2] },
      ],
    });
    const column = chart.draw(200, 160, "id").marks[0][2];
    const boxes = (column as readonly [string, Record<string, number>][]).map(
      ([, { y, height }]) => [y, y + height],
    );
    const [income, out, more] = boxes;
    expect(more[1]).toBeLessThan(income[0]);
    expect(out[0]).toBeGreaterThan(income[1]);
    expect((income[1] - income[0] + 2) / (out[1] - out[0] + 2)).toBeCloseTo(2);
    expect(chart.read(0).rows.at(-1)).toMatchObject({
      name: "Total",
      value: "5",
    });
  });

  it("keeps a small part of a stack as tall as it is wide, and the column as tall as its total", () => {
    const heights = (values: number[]) => {
      const column = barChart({
        label,
        labels: ["a", "b"],
        series: values.map((value, index) => ({
          name: `Part ${index}`,
          values: [value, 1000],
        })),
      }).draw(200, 160, "id").marks[0][2];
      return (column as readonly [string, Record<string, number>][]).map(
        ([, { width, height }]) => ({ width, height }),
      );
    };
    const parts = heights([900, 90, 10]);
    expect(parts).toHaveLength(3);
    for (const { width, height } of parts)
      expect(height).toBeGreaterThanOrEqual(width);
    const sum = (list: { height: number }[]) =>
      list.reduce((all, { height }) => all + height + 2, 0);
    // The other column holds 3,000 and fills the 126px of the plot.
    expect(sum(parts)).toBeCloseTo(42);
    // No room for three parts: the smallest are left to the tooltip.
    expect(heights([60, 20, 10])).toHaveLength(1);
  });

  it("draws the period before on one scale with the data and names it", () => {
    const chart = lineChart({
      label: "Sales",
      labels: ["a", "b", "c"],
      values: [1, 2, 3],
      previous: { values: [40, null, 2], label: "Last week" },
    });
    expect(chart.read(0).rows).toMatchObject([
      { name: "Sales", value: "1" },
      { name: "Last week", value: "40" },
    ]);
    expect(chart.read(1).rows[1].value).toBe("No data");
    expect(chart.legend?.map((item) => item.name)).toEqual([
      "Sales",
      "Last week",
    ]);
    expect(drawnAt(chart, 400)).toContain(">40</text>");
  });

  it("draws the period before while the current one has no data yet", () => {
    const chart = lineChart({
      label,
      labels: ["a", "b"],
      values: [null, null],
      previous: { values: [120, 180] },
    });
    expect(chart.count).toBe(2);
    expect(chart.message).toBeUndefined();
    expect(drawnAt(chart, 400)).not.toMatch(/ -\d{3,}/);
  });

  it("counts whole things on whole steps", () => {
    const ticks = (values: number[]) =>
      [
        ...drawnAt(
          lineChart({ label, labels: ["a", "b"], values }),
          400,
        ).matchAll(/text-anchor="end"[^>]*>([\d.]+)</g),
      ].map(([, text]) => text);
    expect(ticks([0, 1])).toEqual(["0", "1"]);
    expect(ticks([0, 0.9])).toContain("0.5");
  });

  it("runs a sparkline from edge to edge, with its dots whole", () => {
    const scene = sparkline({ label, values: [1, 3, 2], edge: true }).draw(
      200,
      60,
      "id",
    );
    const drawn = String(scene.marks.at(-1)?.[1].d);
    expect(drawn.startsWith("M0 ")).toBe(true);
    expect(drawn).toContain("L200 ");
    for (const index of [0, 2]) {
      const dot = scene.live?.(index).at(-1)?.[1] as { cx: number; r: number };
      expect(dot.cx - dot.r).toBeGreaterThanOrEqual(0);
      expect(dot.cx + dot.r).toBeLessThanOrEqual(200);
    }
  });

  it("stands a goal on the scale that is drawn", () => {
    const goal = (options: object) => {
      const { grid } = barChart({
        label,
        labels: ["a"],
        form: "dot",
        ...options,
      }).draw(300, 160, "id");
      return String(
        grid.find(([, { class: name }]) => name === "re-chart-goal")?.[1].d,
      );
    };
    expect(goal({ values: [0], unit: 1, goal: { value: 0 } })).not.toContain(
      "NaN",
    );
    const series = [
      { name: "A", values: [7] },
      { name: "B", values: [5] },
    ];
    // Several series are drawn as stacked bars, whose axis ends at 15.
    const top = goal({ series, goal: { value: 15 } });
    expect(top).toMatch(/^M0 8H/);
  });

  it("counts whole things with a dot, in multiples of the unit it is given", () => {
    const dots = (values: number[], unit?: number) =>
      barChart({
        label,
        labels: names(values),
        values,
        form: "dot",
        unit,
      })
        .draw(120, 124, "id")
        .marks.map(([, , content]) => content?.length);
    // Ten dots fit. Twenty-five people at 2.5 each would fill them, but nobody is half a person.
    expect(dots([25, 5])).toEqual([5, 1]);
    expect(dots([25, 6], 3)).toEqual([8, 2]);
    expect(dots([60, 12], 3)).toEqual([10, 2]);
  });

  it("turns a river into stairs where a name would be cut", () => {
    const chart = funnelChart({
      label,
      steps: [
        { name: "Visited", value: 100 },
        { name: "Started checkout", value: 40 },
        { name: "Paid", value: 20 },
      ],
    });
    for (const width of [230, 300, 340, 700]) {
      const { grid } = chart.draw(width, 180, "id");
      const text = grid.map(([, , content]) => content);
      expect(text, `at ${width}`).toContain("Started checkout");
    }
    expect(chart.draw(700, 180, "id").marks).toHaveLength(4);
    expect(chart.draw(300, 180, "id").marks).toHaveLength(3);
  });

  it("reads a line split by its goal in the color of the side it is on", () => {
    const chart = lineChart({
      label,
      labels: ["a", "b", "c"],
      values: [9, 10, 11],
      goal: { value: 10, split: true },
    });
    const colors = [0, 1, 2].map((index) => chart.read(index).rows[0].color);
    expect(colors).toEqual([
      "var(--re-chart-red)",
      "var(--re-chart-green)",
      "var(--re-chart-green)",
    ]);
  });

  it("says where a calendar starts when its oldest weeks do not fit", () => {
    const chart = calendarChart({
      label,
      from: "2026-01-01",
      values: Array.from({ length: 357 }, () => 1),
    });
    const texts = (width: number) =>
      chart.draw(width, 120, "id").grid.map(([, , content]) => String(content));
    expect(texts(900).slice(0, 4)).toEqual(["Mon", "Wed", "Fri", "Jan"]);
    const { first = 0, find, marks } = chart.draw(300, 120, "id");
    const [, month, day] = chart.read(first).title.split(/\W+/);
    expect(texts(300)[3]).toBe(`${month} ${day}`);
    const short = calendarChart({
      label,
      from: "2026-01-07",
      values: [1, 2, 3],
    });
    expect(short.draw(360, 132, "id").grid.at(-1)?.[2]).toBe("Jan 7");
    // The first day drawn is the one a pointer finds on it.
    const { x, y } = marks[0][1];
    expect(find?.(Number(x) + 2, Number(y) + 2)).toBe(first);
    expect(find?.(5, 5)).toBe(-1);
  });

  it("names every month after a start inside one, where there is room", () => {
    const names = (from: string, width: number) =>
      calendarChart({
        label,
        from,
        values: Array.from({ length: 120 }, () => 1),
      })
        .draw(width, 120, "id")
        .grid.slice(3)
        .map(([, , text]) => text);
    expect(names("2026-07-06", 460)).toEqual([
      "Jul 6",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
    ]);
    expect(names("2026-07-06", 230)).toEqual([
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
    ]);
    // Four days before August there is no room for either name.
    expect(names("2026-07-27", 230)[0]).toBe("Jul 27");
  });

  it("splits a calendar into steps that one record day cannot wash out", () => {
    const chart = calendarChart({
      label,
      from: "2026-01-05",
      values: [1, 2, 3, 4, 5, 6, 7, 1000],
    });
    const fills = chart
      .draw(400, 132, "id")
      .marks.map(([, { fill }]) => String(fill));
    expect(new Set(fills).size).toBe(4);
    const steep = calendarChart({
      label,
      from: "2026-01-05",
      values: [1, 1000, 1000, 1000],
    }).draw(400, 132, "id").marks;
    expect(steep[0][1].fill).not.toBe(steep[1][1].fill);
    expect(fills[0]).not.toBe(fills[6]);
  });

  it("puts a calendar's days under the right weekday in any time zone", () => {
    const place = (weekStart?: 0 | 1) =>
      Number(
        calendarChart({
          label,
          from: "2026-03-01",
          values: [1],
          weekStart,
        }).draw(300, 132, "id").marks[0][1].y,
      );
    // 1 March 2026 is a Sunday.
    expect(place()).toBeGreaterThan(90);
    expect(place(0)).toBe(0);
    expect(
      calendarChart({ label, from: "2026-03-01", values: [1] }).read(0).title,
    ).toBe("Sun, Mar 1");
  });

  it("orders places by value and leaves out who has none", () => {
    const chart = rankChart({
      label,
      labels: ["a", "b"],
      series: [
        { name: "One", values: [1, 9] },
        { name: "Two", values: [5, 4] },
        { name: "New", values: [null, 6] },
      ],
    });
    expect(chart.read(0).rows.map((row) => row.name)).toEqual([
      "1. Two",
      "2. One",
    ]);
    expect(chart.read(1).rows.map((row) => row.name)).toEqual([
      "1. One",
      "2. New",
      "3. Two",
    ]);
  });
});

describe("reading", () => {
  it("finds the point under the pointer at both ends and between points", () => {
    const line = lineChart({
      label,
      labels: ["a", "b", "c"],
      values: [1, 2, 3],
    }).draw(300, 160, "id");
    expect(line.find?.(-20, 5)).toBe(0);
    expect(line.find?.(299, 5)).toBe(2);
    const bars = barChart({
      label,
      labels: ["a", "b", "c"],
      values: [1, 2, 3],
    }).draw(300, 160, "id");
    expect(bars.find?.(1, 5)).toBe(0);
    expect(bars.find?.(301, 5)).toBe(-1);
  });

  it("marks a forecast and an event in words", () => {
    const chart = lineChart({
      label,
      labels: ["Mon", "Tue", "Wed"],
      values: [1, 2, 3],
      now: 1,
      events: [{ at: 0, label: "deploy" }],
    });
    expect(chart.read(0).title).toBe("Mon, deploy");
    expect(chart.read(1).title).toBe("Tue");
    expect(chart.read(2).title).toBe("Wed, forecast");
  });

  it("follows a branch along its curve and reads the bubble on top", () => {
    const flow = flowChart({
      label,
      items: [
        { name: "Most", value: 1840 },
        { name: "Some", value: 920 },
        { name: "Few", value: 260 },
      ],
    }).draw(700, 160, "id");
    const branch = String(
      (flow.marks[0][2] as readonly (readonly [string, { d: string }])[])[0][1]
        .d,
    ).match(/[\d.]+/g) as string[];
    const top = Number(branch[1]);
    const end = Number(branch[7]);
    expect(flow.find?.(8, top + 2)).toBe(0);
    expect(flow.find?.(Number(branch[2]), (top + end) / 2 + 2)).toBe(0);

    const scatter = scatterChart({
      label,
      xName: "X",
      yName: "Y",
      points: [
        { name: "Large", x: 50, y: 50, size: 100 },
        { name: "Small", x: 51, y: 50, size: 20 },
        { name: "Far", x: 100, y: 100, size: 20 },
      ],
    }).draw(400, 200, "id");
    const { cx, cy } = scatter.marks[1][1];
    expect(scatter.find?.(Number(cx), Number(cy))).toBe(1);
    expect(scatter.find?.(Number(cx) - 12, Number(cy))).toBe(0);
  });

  it("turns a donut's point into the slice under it", () => {
    const scene = donutChart({
      label,
      items: [
        { name: "Quarter", value: 1 },
        { name: "None", value: 0 },
        { name: "Rest", value: 3 },
      ],
    }).draw(160, 160, "id");
    expect(scene.find?.(135, 25)).toBe(0);
    expect(scene.find?.(135, 135)).toBe(2);
    expect(scene.find?.(80, 80)).toBe(-1);
  });
});

describe("a missing value beside others", () => {
  const words = (marks: readonly unknown[]) => JSON.stringify(marks);

  it("is named in the legend of a line, and takes no side of a split goal", () => {
    const labels = ["a", "b", "c"];
    const lines = lineChart({
      label,
      labels,
      series: [
        { name: "A", values: [1, 2, 3] },
        { name: "B", values: [null, null, null] },
      ],
    });
    expect(lines.legend?.map((entry) => entry.value)).toEqual(["3", "No data"]);
    for (const value of [10, -10]) {
      const split = lineChart({
        label,
        labels,
        values: [5, null, 15],
        color: "blue",
        goal: { value, split: true },
      });
      expect(split.read(1).rows[0]).toMatchObject({
        value: "No data",
        color: "var(--re-chart-blue)",
      });
    }
  });

  it("never stands as 0% in a narrow goal", () => {
    for (const [value, goal] of [
      [Number.NaN, 1250000],
      [1250000, Number.NaN],
    ]) {
      const scene = goalChart({
        label,
        items: [{ name: "Revenue", value, goal }],
      }).draw(160, 34, "id");
      expect(words(scene.grid)).toContain("No data");
      expect(words(scene.grid)).not.toContain("0%");
    }
  });

  it("breaks a funnel, where a zero narrows it to a line", () => {
    const draw = (form: "river" | "stairs", value: number) =>
      funnelChart({
        label,
        form,
        steps: [
          { name: "Visit", value: 100 },
          { name: "Cart", value },
          { name: "Pay", value: 40 },
        ],
      }).draw(600, 180, "id");
    const spans = (value: number) =>
      draw("river", value).marks.map(([, { d }]) => {
        const xs = [...String(d).matchAll(/[MLH ]?([\d.]+) [\d.]+|H([\d.]+)/g)];
        const at = xs.map(([, x, across]) => Number(x ?? across));
        return [Math.min(...at), Math.max(...at)];
      });
    expect(spans(0)).toEqual(Array(4).fill([0, 600]));
    // Steps are 200 wide, so nothing is drawn from 200 to 400.
    expect(spans(Number.NaN)).toEqual([
      ...Array(4).fill([0, 200]),
      ...Array(4).fill([400, 600]),
    ]);
    const slopes = (value: number) =>
      draw("stairs", value).grid.filter(([tag]) => tag === "path").length;
    expect([slopes(0), slopes(Number.NaN)]).toEqual([2, 0]);
  });
});

describe("axis labels", () => {
  it("keep the label that stands out, and hide its double under the pill", () => {
    const months = "JFMAMJJASONDJFMA"
      .split("")
      .map((name, at) => `${name}${at}`);
    for (const width of [180, 232, 300, 640]) {
      const { grid } = lineChart({
        label,
        labels: months,
        values: months.map(() => 1),
        now: 11,
      }).draw(width, 160, "id");
      expect(
        grid.map(([, , text]) => text),
        `at ${width}`,
      ).toContain("D11");
    }
    const days = ["Mon", "Tue", "Wed", "Thu"].flatMap((day) => [
      day,
      day,
      day,
      day,
    ]);
    const scene = lineChart({
      label,
      labels: days,
      values: days.map((_, index) => index),
    }).draw(600, 160, "id");
    const name = scene.grid.find(([, , text]) => text === "Tue");
    const pill = scene.live?.(7).at(-1)?.[2] as readonly [
      string,
      { x: number },
    ][];
    expect(pill[0][1].x).toBeLessThan(Number(name?.[1].x) - 8);
  });

  it("hide under the pill only its own double, not the same day a week later", () => {
    const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const labels = [...week, ...week];
    const scene = lineChart({
      label,
      labels,
      values: labels.map((_, index) => index),
    }).draw(360, 160, "id");
    for (const index of [7, 13]) {
      const pill = scene.live?.(index).at(-1)?.[2] as readonly [
        string,
        { x: number; width: number },
      ][];
      // The pill is about 38 wide, and a label it cuts adds one more on each side.
      expect(pill[0][1].width, `at ${index}`).toBeLessThan(110);
    }
    // Saturday and Sunday share a letter and are still two days.
    const letters = barChart({
      label,
      labels: week,
      ticks: week.map((name) => name[0]),
      values: week.map((_, index) => index + 1),
    }).draw(300, 160, "id");
    const sunday = letters.grid.filter(([, , text]) => text === "S").at(-1);
    const pill = letters.live?.(5).at(-1)?.[2] as readonly [
      string,
      { x: number; width: number },
    ][];
    expect(pill[0][1].x + pill[0][1].width).toBeLessThan(
      Number(sunday?.[1].x) - 4,
    );
  });

  it("keep the current point on a long axis at any place and width", () => {
    const labels = Array.from(
      { length: 100 },
      (_, index) => `Day ${index + 1}`,
    );
    for (const width of [180, 240, 360, 640, 1200])
      for (let now = 0; now < 100; now += 1) {
        const boxes = lineChart({
          label,
          labels,
          values: labels.map(() => 1),
          now,
        })
          .draw(width, 160, "id")
          .grid.filter(([tag, { y }]) => tag === "text" && y === 155)
          .map(([, { x, "text-anchor": anchor }, text]) => {
            const wide = String(text).length * 5.5;
            const from =
              Number(x) -
              (anchor === "end" ? wide : anchor === "middle" ? wide / 2 : 0);
            return { from, to: from + wide, text };
          });
        const at = `${now} at ${width}`;
        expect(
          boxes.map(({ text }) => text),
          at,
        ).toContain(labels[now]);
        boxes.slice(1).forEach(({ from }, index) => {
          expect(from, at).toBeGreaterThan(boxes[index].to);
        });
      }
  });

  it("keep the named point and always the last one, in an area and in bars", () => {
    const labels = Array.from({ length: 30 }, (_, index) => `Sep ${index + 1}`);
    for (const [name, build] of [
      ["area", areaChart],
      ["bar", barChart],
      [
        "quiet bar",
        (own: TimeOptions) => barChart({ ...own, highlight: "none" }),
      ],
    ] as const)
      for (const width of [180, 240, 300, 360, 640, 1200])
        for (let now = 0; now < 29; now += 1) {
          const boxes = build({
            label,
            labels,
            ticks: labels.map((day, index) =>
              index === 29 ? "Resets Sep 30" : index === now ? "Today" : day,
            ),
            values: labels.map((_, index) => (index <= now ? 1 : null)),
            now,
          })
            .draw(width, 160, "id")
            .grid.filter(([tag, { y }]) => tag === "text" && y === 155)
            .map(([, { x, "text-anchor": anchor }, text]) => {
              const wide = String(text).length * 5.5;
              const from =
                Number(x) -
                (anchor === "end" ? wide : anchor === "middle" ? wide / 2 : 0);
              return { from, to: from + wide, text };
            });
          const at = `${name}, day ${now + 1} at ${width}`;
          expect(boxes.at(-1)?.text, at).toBe("Resets Sep 30");
          // Today gives way only next to the last label.
          if (now * (width / 30) < width - 180)
            expect(
              boxes.map(({ text }) => text),
              at,
            ).toContain("Today");
          boxes.slice(1).forEach(({ from }, index) => {
            expect(from, at).toBeGreaterThan(boxes[index].to);
          });
        }
  });

  it("keep a named point whose name repeats, and the last one, on any axis", () => {
    const shown = (labels: string[], width: number, now?: number) =>
      [areaChart, barChart].map((build) =>
        build({ label, labels, values: labels.map(() => 1), now })
          .draw(width, 160, "id")
          .grid.filter(([tag, { y }]) => tag === "text" && y === 155)
          .map(([, , text]) => text),
      );
    const days = (count: number, each: number) =>
      Array.from(
        { length: count * each },
        (_, index) => `Sep ${Math.floor(index / each) + 1}`,
      );
    // Three values a day, and the current one is the last of its day.
    for (const names of shown(days(10, 3), 180, 5))
      expect(names).toContain("Sep 2");
    for (const names of shown(days(30, 4), 640, 47))
      expect(names.filter((name) => name === "Sep 12")).toHaveLength(1);
    // The first day holds many more points than the others.
    const uneven = [...Array<string>(10).fill("Sep 1"), ...days(15, 1)];
    for (const names of shown(uneven, 280, 1))
      expect(names.at(-1)).toBe("Sep 15");
  });

  it("stand at even steps, with the days of long names counted once", () => {
    const shown = (labels: string[], width: number, now?: number) =>
      lineChart({ label, labels, values: labels.map(() => 1), now })
        .draw(width, 160, "id")
        .grid.filter(([tag, { y }]) => tag === "text" && y === 155)
        .map(([, , text]) => String(text));
    const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
    expect(shown(months, 260)).toEqual(["Jan", "Apr", "Jul", "Oct"]);
    expect(shown(months, 260, 11)).toEqual(["Mar", "Jun", "Sep", "Dec"]);
    const steps = shown(
      Array.from({ length: 30 }, (_, index) => `Nov ${index + 1}`),
      640,
    ).map((name) => Number(name.slice(4)));
    expect([steps[0], steps.at(-1)]).toEqual([1, 30]);
    const gaps = steps.slice(1).map((day, index) => day - steps[index]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
    const quarters = ["Mon", "Tue", "Wed", "Thu"].flatMap((day) =>
      Array.from({ length: 6 }, () => day),
    );
    expect(shown(quarters, 640)).toEqual(["Mon", "Tue", "Wed", "Thu"]);
  });

  it("never touch, and name both ends when there is room", () => {
    const days = Array.from({ length: 31 }, (_, index) => `Dec ${index + 1}`);
    for (const width of [160, 240, 330, 640, 1200]) {
      const { grid } = lineChart({
        label,
        labels: days,
        values: days.map((_, index) => index),
      }).draw(width, 160, "id");
      const texts = grid
        .filter(([tag, , text]) => tag === "text" && /^Dec/.test(String(text)))
        .map(([, { x, "text-anchor": anchor }, text]) => {
          const wide = String(text).length * 6;
          const from =
            Number(x) -
            (anchor === "end" ? wide : anchor === "middle" ? wide / 2 : 0);
          return { from, to: from + wide, text };
        });
      expect(texts[0].text).toBe("Dec 1");
      if (width >= 240) expect(texts.at(-1)?.text).toBe("Dec 31");
      texts.slice(1).forEach(({ from }, index) => {
        expect(from, `at ${width}`).toBeGreaterThan(texts[index].to);
      });
    }
  });
});

describe("a live line", () => {
  type Frame = Moment & {
    edge: number;
    end: number;
    heads: readonly (number | null)[];
  };
  const paths = (moment: Moment) => {
    const found: { d: string; className: unknown }[] = [];
    const walk = (marks: readonly Mark[]) => {
      for (const [, { d, class: className }, content] of marks) {
        if (d) found.push({ d: String(d), className });
        if (Array.isArray(content)) walk(content);
      }
    };
    walk(moment.scene.marks);
    return found;
  };
  const lines = (moment: Moment) =>
    paths(moment).filter(({ d, className }) => !/Z$/.test(d) && !className);
  /** Draws a chart frame by frame from one time to another. */
  const roll = (
    chart: ReturnType<typeof liveChart>,
    from: number,
    to: number,
    before?: Moment,
  ) => {
    let moment = before;
    for (let now = from; now <= to; now += 16)
      moment = chart.play?.(moment, now, 400, 160, "live", false);
    return moment as Frame;
  };
  const start = 1_800_000_000_000;

  it("keeps the line inside its plot through any feed", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      let state = seed * 7919;
      const next = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
      };
      const times: number[] = [];
      const values: (number | null)[] = [];
      let now = 0;
      let seconds = 10;
      let paused = false;
      let moment: Moment | undefined;
      let shown: Chart | undefined;
      for (let frame = 0; frame < 200; frame += 1) {
        now += next() < 0.02 ? next() * 20_000 : 16;
        if (next() < 0.1) {
          times.push(Math.max(times.at(-1) ?? 0, start + now - next() * 40));
          values.push(next() < 0.1 ? null : (next() - 0.3) * 10 ** (seed % 5));
        }
        if (next() < 0.02) paused = !paused;
        if (next() < 0.02) seconds = seconds === 10 ? 120 : 10;
        const chart = liveChart({
          label: "Feed",
          times: [...times],
          values: [...values],
          seconds,
          paused,
          fit: seed % 2 === 0,
        });
        shown = shown ? (chart.after?.(shown) ?? chart) : chart;
        moment = shown.play?.(moment, now, 400, 160, "live", false);
        const { end } = moment as Frame;
        const outside = paths(moment as Moment).filter(({ d }) => {
          const numbers = d.match(/-?[\d.]+|NaN|Infinity/g)?.map(Number) ?? [];
          return (
            !d.includes("H") &&
            !numbers.every((value, at) =>
              at % 2
                ? value > 13.9 && value < 134.1
                : value > -0.1 && value < end + 0.1,
            )
          );
        });
        if (outside.length)
          expect(outside, `seed ${seed}, frame ${frame}`).toEqual([]);
      }
    }
  });

  it("eases a new value in from where the line ends, also when it comes early", () => {
    for (const early of [-30, 0, 400]) {
      const feed = (values: number[]) =>
        liveChart({
          label: "Feed",
          times: values.map((_, index) =>
            index === 2 ? start + 2000 + early : start + index * 1000,
          ),
          values,
          seconds: 10,
          gap: 5,
        });
      const before = roll(feed([10, 20]), 1000, 2000);
      const after = roll(feed([10, 20, 80]), 2001, 2001, before);
      expect(after.heads[0]).toBeCloseTo(20, 0);
      expect(roll(feed([10, 20, 80]), 2017, 4500, after).heads[0]).toBeCloseTo(
        80,
        5,
      );
    }
  });

  it("breaks after a silence and never draws one as a value", () => {
    const chart = liveChart({
      label: "Feed",
      times: [0, 1, 2, 7, 8].map((second) => start + second * 1000),
      values: [1, 2, 3, 4, 5],
      seconds: 20,
      gap: 3,
    });
    expect(lines(roll(chart, 0, 0))).toHaveLength(2);
    // Without a gap the usual pause of the feed decides, however much time is in view.
    const usual = liveChart({
      label: "Feed",
      times: [0, 1, 2, 3, 12, 13].map((second) => start + second * 1000),
      values: [1, 2, 3, 4, 5, 6],
      seconds: 600,
    });
    expect(lines(roll(usual, 0, 0))).toHaveLength(2);
    const held = roll(chart, 0, 2900);
    expect(paths(held).some(({ className }) => className)).toBe(false);
    const silent = roll(chart, 2916, 4000, held);
    expect(
      paths(silent).filter(({ className }) => className === "re-chart-ahead"),
    ).toHaveLength(1);
    const missing = liveChart({
      label: "Feed",
      times: [0, 1, 2].map((second) => start + second * 1000),
      values: [1, 2, null],
    });
    expect(roll(missing, 0, 0).heads).toEqual([null]);
  });

  it("shows a value that is taken back at once, however little time passed", () => {
    const feed = (values: (number | null)[]) =>
      liveChart({
        label: "Feed",
        times: values.map((_, index) => start + index * 1000),
        values,
        seconds: 600,
      });
    const before = roll(feed([10, 20, 40]), 0, 3200);
    const after = roll(feed([10, null, 40]), 3203, 3203, before);
    expect(lines(after)).not.toEqual(lines(before));
  });

  it("brings a new goal in with the axis, never over the edge", () => {
    const feed = (goal: number) =>
      liveChart({
        label: "Feed",
        times: [start, start + 1000],
        values: [10, 20],
        goal: { value: goal },
      });
    const goalAt = (moment: Moment) =>
      moment.scene.grid
        .filter(([, attributes]) => attributes.class === "re-chart-goal")
        .map(([, { d }]) => Number(/^M0 (-?[\d.]+)/.exec(String(d))?.[1]));
    let moment: Moment = roll(feed(20), 0, 1600);
    for (let now = 1616; now < 4000; now += 16) {
      moment = roll(feed(200), now, now, moment);
      for (const y of goalAt(moment)) expect(y).toBeGreaterThan(12.9);
    }
    expect(goalAt(moment)).toHaveLength(1);
  });

  it("names its goal when read, and leaves the empty pill out of a guessed drawing", () => {
    const chart = liveChart({
      label: "Load",
      times: [start, start + 1000],
      values: [10, 20],
      goal: { value: 80, label: "Alert" },
    });
    expect(chart.read(0).rows).toContainEqual(
      expect.objectContaining({ name: "Alert", value: "80" }),
    );
    expect(renderChart(chart)).toContain("re-chart-pill");
    expect(renderChart(chart, { fluid: true })).not.toContain("re-chart-pill");
  });

  it("holds a paused picture whatever comes, and rests", () => {
    const feed = (values: number[], paused: boolean) =>
      liveChart({
        label: "Feed",
        times: values.map((_, index) => start + index * 1000),
        values,
        paused,
      });
    const before = roll(feed([1, 2, 3], false), 0, 480);
    const held = roll(feed([1, 2, 3], true), 496, 3000, before);
    expect(held.rests).toBe(true);
    // By then the feed has dropped every point of the picture.
    const later = liveChart({
      label: "Feed",
      times: [60, 61].map((second) => start + second * 1000),
      values: [9, 9],
      paused: true,
    });
    const shown = later.after?.(feed([1, 2, 3], true)) as Chart;
    const more = roll(shown, 3016, 5000, held);
    expect(paths(more)).toEqual(paths(held));
    expect(shown.count).toBe(3);
    expect(roll(feed([1, 2, 3, 9, 9], false), 5016, 9000, more).heads[0]).toBe(
      9,
    );
  });
});
