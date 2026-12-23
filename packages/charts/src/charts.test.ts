import { describe, expect, it } from "vitest";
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

describe("axis labels", () => {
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
