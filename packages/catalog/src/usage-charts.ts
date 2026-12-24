import { chartChoices } from "./chart-choices.js";
import type { UsageRecipe, UsageSection } from "./usage-types.js";

const prose = (title: string, text: string): UsageSection => ({
  title,
  blocks: [{ kind: "prose", text }],
});

const stylesText =
  "Import the package stylesheet once. Keep application layout styles scoped to this integration.";

/** One example: the same chart for React and for plain HTML. */
function recipe(
  id: string,
  example: {
    usage: string;
    react: string;
    markup: string;
    css?: string;
    script: string;
    cleanup: string;
    integration: string;
  },
): UsageRecipe {
  const integration = prose("Integration", example.integration);
  return {
    react: [
      {
        title: "Usage",
        blocks: [
          { kind: "prose", text: example.usage },
          {
            kind: "code",
            id: `charts-${id}-react`,
            language: "tsx",
            code: example.react,
            role: "usage",
          },
        ],
      },
      integration,
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          { kind: "prose", text: example.usage },
          {
            kind: "code",
            id: `charts-${id}-markup`,
            language: "html",
            code: example.markup,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          { kind: "prose", text: stylesText },
          {
            kind: "code",
            id: `charts-${id}-css`,
            language: "css",
            code: `@import "@reuse-sh/charts/styles.css";${example.css ? `\n\n${example.css}` : ""}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: `charts-${id}-initialize`,
            language: "javascript",
            code: example.script,
            role: "setup",
          },
        ],
      },
      integration,
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed. It takes out the drawing and gives the element back what it had.",
          },
          {
            kind: "code",
            id: `charts-${id}-cleanup`,
            language: "javascript",
            code: example.cleanup,
            role: "cleanup",
          },
        ],
      },
    ],
  };
}

const start = recipe("getting-started", {
  usage:
    "Describe the chart with a function such as lineChart, then draw it. The card around it carries the answer: a title, one number and its change.",
  react: `"use client";

import { lineChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";

const sales = lineChart({
  label: "Sales",
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  values: [320, 410, 380, 520, 610, 450, 700],
  format: (value) => \`$\${value}\`,
});

export function SalesCard() {
  return (
    <ChartCard layout="side" color="amber" title="Sales" value="$3,390" delta={{ value: "12%", trend: "up" }}>
      <Chart chart={sales} />
    </ChartCard>
  );
}`,
  markup: `<div class="re-chart-card" style="--re-chart-accent: var(--re-chart-amber)">
  <div class="re-chart-card-head">
    <p class="re-chart-card-title">Sales</p>
  </div>
  <div class="re-chart-card-body" data-layout="side">
    <div class="re-chart-card-text">
      <div class="re-chart-card-figure">
        <span class="re-chart-card-value">$3,390</span>
        <span class="re-chart-delta" data-trend="up" data-tone="good"><span class="re-chart-hidden">Up</span> 12%</span>
      </div>
    </div>
    <div class="re-chart-card-plot"><div id="sales"></div></div>
  </div>
</div>`,
  script: `import { createChart, lineChart } from "@reuse-sh/charts";

const sales = createChart(document.querySelector("#sales"), lineChart({
  label: "Sales",
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  values: [320, 410, 380, 520, 610, 450, 700],
  format: (value) => \`$\${value}\`,
}));`,
  cleanup: "sales.destroy();",
  integration:
    "label is what a screen reader hears before the values, so name the measure. Leave out height to use the chart's own, and pass null for a day without data. To show new data, hand over a new chart: the marks travel from the old values to the new ones.",
});

const packageStyles: UsageSection = {
  title: "Package styles",
  blocks: [
    {
      kind: "prose",
      text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
    },
    {
      kind: "code",
      id: "charts-getting-started-package-styles",
      language: "css",
      code: '@import "@reuse-sh/charts/styles.css" layer(components);',
      role: "setup",
    },
  ],
};

const choosing = chartChoices.map(({ title, choices }) =>
  prose(
    title,
    choices
      .map(
        ({ question, name, build, use, avoid }) =>
          `${question} ${name}, ${build}. ${use} ${avoid}`,
      )
      .join("\n\n"),
  ),
);

export const chartsUsage: Readonly<Record<string, UsageRecipe>> = {
  "charts/getting-started": {
    react: [packageStyles, ...start.react],
    html: start.html,
  },
  "charts/guides/choosing": { react: choosing, html: choosing },
  "charts/guides/themes": recipe("themes", {
    usage:
      "Put data-re-theme on the page or on any part of it. Your own colors go into the same variables, on the page for every chart or on one element.",
    react: `"use client";

import { barChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import type { CSSProperties } from "react";

const orders = barChart({
  label: "Orders",
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  values: [32, 41, 38, 52, 47],
});
const brand = { "--re-chart-blue": "#0f766e", "--re-chart-surface": "#fbf8f1" } as CSSProperties;

export function Orders() {
  return (
    <>
      <div data-re-theme="dark">
        <ChartCard title="Orders"><Chart chart={orders} /></ChartCard>
      </div>
      <div style={brand}>
        <ChartCard title="Orders"><Chart chart={orders} /></ChartCard>
      </div>
    </>
  );
}`,
    markup: `<div data-re-theme="dark">
  <div class="re-chart-card"><div id="orders"></div></div>
</div>`,
    css: `.brand {
  --re-chart-blue: #0f766e;
  --re-chart-surface: #fbf8f1;
}`,
    script: `import { barChart, createChart } from "@reuse-sh/charts";

const orders = createChart(document.querySelector("#orders"), barChart({
  label: "Orders",
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  values: [32, 41, 38, 52, 47],
}));`,
    cleanup: "orders.destroy();",
    integration:
      "--re-chart-surface is the color behind the chart. Pale tints and the edges around dots are mixed with it, so set it when the chart sits on another color. --re-chart-accent colors a chart that names no color. Check your own colors against the surface: a line needs a contrast of 3 to 1.",
  }),
  "charts/examples/number-cards": recipe("number-cards", {
    usage:
      "The card says the answer in words, and the chart shows where it came from. layout side puts them next to each other while the card is at least 400px wide.",
    react: `"use client";

import { barChart, lineChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";

const response = lineChart({
  label: "First response",
  labels: ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00"],
  values: [2.6, 3.1, 4.0, 2.9, 2.4, 2.3],
  band: { from: 1.9, to: 3.3, label: "target" },
  events: [{ at: 2, label: "deploy" }],
  height: 116,
  format: (value) => \`\${value} min\`,
});
const solved = barChart({
  label: "Solved by AI",
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  values: [76, 82, 71, 88, 84],
  goal: { value: 80, label: "Target" },
  height: 116,
  format: (value) => \`\${value}%\`,
});

export function SupportCards() {
  return (
    <div className="grid gap-4">
      <ChartCard layout="side" color="teal" title="First response" value="2.3" unit="min" delta={{ value: "0.3", trend: "down", tone: "good" }} note="Within the target since 11:00">
        <Chart chart={response} />
      </ChartCard>
      <ChartCard layout="side" color="violet" title="Solved by AI" value="80%" note="3 of 5 days on target">
        <Chart chart={solved} />
      </ChartCard>
    </div>
  );
}`,
    markup: `<div class="re-chart-card" style="--re-chart-accent: var(--re-chart-violet)">
  <div class="re-chart-card-head">
    <p class="re-chart-card-title">Solved by AI</p>
  </div>
  <div class="re-chart-card-body" data-layout="side">
    <div class="re-chart-card-text">
      <div class="re-chart-card-figure"><span class="re-chart-card-value">80%</span></div>
      <p class="re-chart-card-note">3 of 5 days on target</p>
    </div>
    <div class="re-chart-card-plot"><div id="solved"></div></div>
  </div>
</div>`,
    script: `import { barChart, createChart } from "@reuse-sh/charts";

const solved = createChart(document.querySelector("#solved"), barChart({
  label: "Solved by AI",
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  values: [76, 82, 71, 88, 84],
  goal: { value: 80, label: "Target" },
  height: 116,
  format: (value) => \`\${value}%\`,
}));`,
    cleanup: "solved.destroy();",
    integration:
      'A change is green when it goes up and red when it goes down. When less is better, such as a wait, pass tone: "good" with trend: "down". The note is one sentence a person would say about the number.',
  }),
  "charts/examples/detailed-cards": recipe("detailed-cards", {
    usage:
      "Children of a card stack under its number: a chart, then a legend with your own rows. ChartGroup puts several small cards on one surface.",
    react: `"use client";

import { rangeChart } from "@reuse-sh/charts";
import { Chart, ChartCard, ChartGroup, ChartLegend } from "@reuse-sh/charts/react";

const latency = rangeChart({
  label: "Latency",
  labels: ["09:00", "10:00", "11:00", "12:00", "13:00"],
  ranges: [[62, 84], [58, 90], [66, 121], [71, 156], [60, 88]],
  color: "orange",
  format: (value) => \`\${value} ms\`,
});

export function Overview() {
  return (
    <div className="grid gap-4">
      <ChartGroup>
        <ChartCard title="Revenue" value="$48.3k" delta={{ value: "12.5%", trend: "up" }} />
        <ChartCard title="Refunds" value="0.8%" delta={{ value: "0.2%", trend: "down", tone: "good" }} />
      </ChartGroup>
      <ChartCard title="API latency" value="156" unit="ms at worst">
        <Chart chart={latency} />
        <ChartLegend rows items={[{ name: "Reads", value: "74 ms", note: "4%", trend: "down", tone: "good" }, { name: "Writes", value: "118 ms", note: "9%", trend: "up", tone: "bad" }]} />
      </ChartCard>
    </div>
  );
}`,
    markup: `<div class="re-chart-card">
  <div class="re-chart-card-head"><p class="re-chart-card-title">API latency</p></div>
  <div class="re-chart-card-body">
    <div class="re-chart-card-plot">
      <div id="latency"></div>
      <ul class="re-chart-legend" data-rows>
        <li><span>Reads</span><small data-tone="good" data-trend="down"><span class="re-chart-hidden">Down </span>4%</small><b>74 ms</b></li>
        <li><span>Writes</span><small data-tone="bad" data-trend="up"><span class="re-chart-hidden">Up </span>9%</small><b>118 ms</b></li>
      </ul>
    </div>
  </div>
</div>`,
    script: `import { createChart, rangeChart } from "@reuse-sh/charts";

const latency = createChart(document.querySelector("#latency"), rangeChart({
  label: "Latency",
  labels: ["09:00", "10:00", "11:00", "12:00", "13:00"],
  ranges: [[62, 84], [58, 90], [66, 121], [71, 156], [60, 88]],
  color: "orange",
  format: (value) => \`\${value} ms\`,
}));`,
    cleanup: "latency.destroy();",
    integration:
      "In a row of cards with different heights, a chart with an axis takes the free height, so the cards end on one line. Keep a card to one question. When it needs two charts, it is two cards.",
  }),
  "charts/examples/usage": recipe("usage", {
    usage:
      "Bars show each day, and the area shows the running total against the limit. Both use the same series, so the colors and the rows under the chart stay the same when the view changes.",
    react: `"use client";

import { areaChart, barChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { useMemo, useState } from "react";

const labels = ["Dec 1", "Dec 2", "Dec 3", "Dec 4", "Dec 5", "Dec 6"];
const daily = [
  { name: "Replies", values: [4.1, 5.2, 3.8, 6, null, null] },
  { name: "Email", values: [1.9, 2.4, 2.2, 3.1, null, null] },
];
const money = (value: number) => \`$\${value.toFixed(2)}\`;
const running = (values: (number | null)[]) =>
  values.map((value, index) => value === null ? null : values.slice(0, index + 1).reduce<number>((sum, item) => sum + (item ?? 0), 0));

export function Spending() {
  const [total, setTotal] = useState(false);
  const chart = useMemo(
    () => total
      ? areaChart({ label: "Spending so far", labels, series: daily.map((item) => ({ ...item, values: running(item.values) })), limit: { value: 40, label: "Included" }, forecast: 43, format: money })
      : barChart({ label: "Spending", labels, series: daily, format: money }),
    [total],
  );
  return (
    <ChartCard title="Spending" value="$28.70" note="The included $40 runs out around Dec 6">
      <Chart chart={chart} legend="rows" />
      <button type="button" aria-pressed={total} onClick={() => setTotal(!total)}>Running total</button>
    </ChartCard>
  );
}`,
    markup: `<div class="re-chart-card">
  <div id="spending"></div>
  <ul id="spending-legend" class="re-chart-legend" data-rows></ul>
  <button id="spending-view" type="button" aria-pressed="false">Running total</button>
</div>`,
    script: `import { areaChart, barChart, createChart } from "@reuse-sh/charts";

const labels = ["Dec 1", "Dec 2", "Dec 3", "Dec 4", "Dec 5", "Dec 6"];
const format = (value) => \`$\${value.toFixed(2)}\`;
const daily = barChart({
  label: "Spending",
  labels,
  series: [
    { name: "Replies", values: [4.1, 5.2, 3.8, 6, null, null] },
    { name: "Email", values: [1.9, 2.4, 2.2, 3.1, null, null] },
  ],
  format,
});
const total = areaChart({
  label: "Spending so far",
  labels,
  series: [
    { name: "Replies", values: [4.1, 9.3, 13.1, 19.1, null, null] },
    { name: "Email", values: [1.9, 4.3, 6.5, 9.6, null, null] },
  ],
  limit: { value: 40, label: "Included" },
  forecast: 43,
  format,
});
const spending = createChart(document.querySelector("#spending"), daily, {
  legend: document.querySelector("#spending-legend"),
});
const view = document.querySelector("#spending-view");
view.onclick = () => {
  const isTotal = view.getAttribute("aria-pressed") !== "true";
  view.setAttribute("aria-pressed", String(isTotal));
  spending.update(isTotal ? total : daily);
};`,
    cleanup: "view.onclick = null;\nspending.destroy();",
    integration:
      "Days that have not come yet are null, so the bars stop at today. Give the small trends at the top one group name, and one tooltip lists that day in all of them. sparkline with edge and layout edge lay a trend on the bottom of its card. Work out the forecast in your own code: the chart only draws it.",
  }),
  "charts/examples/dashboard": recipe("dashboard", {
    usage:
      "Keep the filters in your own state and build the chart from them. previous draws the period before as a dashed line on the same axis.",
    react: `"use client";

import { lineChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { useMemo, useState } from "react";

const labels = ["Dec 17", "Dec 18", "Dec 19", "Dec 20", "Dec 21", "Dec 22", "Dec 23"];
const sales = {
  All: { now: [820, 910, 640, 600, 980, 1040, 1120], before: [760, 800, 610, 590, 850, 900, 940] },
  Gallery: { now: [510, 560, 380, 350, 620, 640, 700], before: [440, 470, 350, 340, 500, 520, 560] },
};

export function Dashboard() {
  const [product, setProduct] = useState<keyof typeof sales>("All");
  const [compares, setCompares] = useState(true);
  const { now, before } = sales[product];
  const chart = useMemo(
    () => lineChart({
      label: "Revenue",
      labels,
      values: now,
      previous: compares ? { values: before, label: "Week before" } : undefined,
      format: (value) => \`$\${value}\`,
      height: 240,
    }),
    [now, before, compares],
  );
  return (
    <ChartCard title="Revenue" value={\`$\${now.reduce((sum, value) => sum + value, 0)}\`}>
      <Chart chart={chart} />
      <select aria-label="Product" value={product} onChange={(event) => setProduct(event.target.value as keyof typeof sales)}>
        {Object.keys(sales).map((name) => <option key={name}>{name}</option>)}
      </select>
      <button type="button" aria-pressed={compares} onClick={() => setCompares(!compares)}>Compare</button>
    </ChartCard>
  );
}`,
    markup: `<div class="re-chart-card">
  <div id="revenue"></div>
  <button id="compare" type="button" aria-pressed="true">Compare</button>
</div>`,
    script: `import { createChart, lineChart } from "@reuse-sh/charts";

const chart = (compares) => lineChart({
  label: "Revenue",
  labels: ["Dec 17", "Dec 18", "Dec 19", "Dec 20", "Dec 21", "Dec 22", "Dec 23"],
  values: [820, 910, 640, 600, 980, 1040, 1120],
  previous: compares ? { values: [760, 800, 610, 590, 850, 900, 940], label: "Week before" } : undefined,
  height: 240,
});
const revenue = createChart(document.querySelector("#revenue"), chart(true));
const compare = document.querySelector("#compare");
compare.onclick = () => {
  const compares = compare.getAttribute("aria-pressed") !== "true";
  compare.setAttribute("aria-pressed", String(compares));
  revenue.update(chart(compares));
};`,
    cleanup: "compare.onclick = null;\nrevenue.destroy();",
    integration:
      "Memoize the chart on the filters, so typing elsewhere on the page does not draw it again. When data comes from a server, hand over the last chart with loading: true until the new numbers arrive. Give both periods the same number of days, or the comparison is not fair.",
  }),
  "charts/examples/table": recipe("table", {
    usage:
      "Put a sparkline in its own column beside the number it belongs to. form is line for a trend, bar for amounts, and cell for how busy each day was.",
    react: `"use client";

import { sparkline } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const labels = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const products = [
  { name: "Gallery", total: "$2,140", sales: sparkline({ label: "Gallery sales", labels, values: [380, 420, 400, 460, 480] }) },
  { name: "Forms", total: "$1,220", sales: sparkline({ label: "Forms sales", labels, values: [290, 260, 250, 220, 200] }) },
];

export function Products() {
  return (
    <table className="w-full table-fixed text-left text-sm">
      <thead><tr><th>Product</th><th>Sales</th><th>Total</th></tr></thead>
      <tbody>
        {products.map((product) => (
          <tr key={product.name}>
            <th className="font-normal">{product.name}</th>
            <td><Chart chart={product.sales} /></td>
            <td>{product.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}`,
    markup: `<table class="products">
  <thead><tr><th>Product</th><th>Sales</th><th>Total</th></tr></thead>
  <tbody>
    <tr><td>Gallery</td><td><div data-sales="380,420,400,460,480" data-label="Gallery sales"></div></td><td>$2,140</td></tr>
    <tr><td>Forms</td><td><div data-sales="290,260,250,220,200" data-label="Forms sales"></div></td><td>$1,220</td></tr>
  </tbody>
</table>`,
    css: `.products { width: 100%; table-layout: fixed; text-align: left; }`,
    script: `import { createChart, sparkline } from "@reuse-sh/charts";

const labels = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const trends = Array.from(document.querySelectorAll("[data-sales]"), (cell) =>
  createChart(cell, sparkline({
    label: cell.dataset.label,
    labels,
    values: cell.dataset.sales.split(",").map(Number),
  })));`,
    cleanup: "for (const trend of trends) trend.destroy();",
    integration:
      "Each sparkline has its own scale, so it shows direction, not size. Keep the number in its own cell. table-layout: fixed gives the column a width that does not depend on the chart.",
  }),
  "charts/examples/trends": recipe("trends", {
    usage:
      'One series is shaded down to zero, several are plain lines. To follow one of them, give the others color: "quiet".',
    react: `"use client";

import { barChart, lineChart, rankChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const labels = ["Aug", "Sep", "Oct", "Nov", "Dec"];
const visitors = lineChart({ label: "Visitors", labels, values: [820, 910, 1040, 980, 1210], peak: true });
const channels = lineChart({
  label: "Visits by channel",
  labels,
  series: [
    { name: "Search", values: [420, 450, 510, 490, 600] },
    { name: "Direct", values: [260, 270, 300, 280, 330], color: "quiet" },
  ],
});
const signUps = barChart({ label: "Sign-ups", labels, values: [24, 31, 28, 40, 36], form: "dot", highlight: "none" });
const articles = rankChart({
  label: "Most read articles",
  labels,
  series: [
    { name: "Installation", values: [90, 88, 84, 80, 78] },
    { name: "Billing", values: [40, 52, 86, 87, 91], color: "blue" },
  ],
});

export function Trends() {
  return (
    <div className="grid gap-8">
      <Chart chart={visitors} />
      <Chart chart={channels} legend="inline" />
      <Chart chart={signUps} />
      <Chart chart={articles} />
    </div>
  );
}`,
    markup: `<div id="channels"></div>
<ul id="channels-legend" class="re-chart-legend"></ul>`,
    script: `import { createChart, lineChart } from "@reuse-sh/charts";

const channels = createChart(document.querySelector("#channels"), lineChart({
  label: "Visits by channel",
  labels: ["Aug", "Sep", "Oct", "Nov", "Dec"],
  series: [
    { name: "Search", values: [420, 450, 510, 490, 600] },
    { name: "Direct", values: [260, 270, 300, 280, 330], color: "quiet" },
  ],
}), { legend: document.querySelector("#channels-legend") });`,
    cleanup: "channels.destroy();",
    integration:
      "The axis starts at zero, so a small change looks small. Pass fit: true when only the change matters, such as a rate that stays near 90%. The shade is then left out, because its height would mean nothing.",
  }),
  "charts/examples/live": recipe("live", {
    usage:
      "Keep the last points with the time each was measured, and hand over a new chart when one comes. Between values the chart moves on its own.",
    react: `"use client";

import { liveChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";
import { useEffect, useState } from "react";

export function Requests() {
  const [points, setPoints] = useState<{ time: number; value: number }[]>([]);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const source = new EventSource("/api/requests");
    source.onmessage = (event) => {
      const point = { time: Date.now(), value: Number(event.data) };
      setPoints((points) => [...points.slice(-299), point]);
    };
    return () => source.close();
  }, []);

  return (
    <ChartCard title="Requests per second">
      <Chart
        chart={liveChart({
          label: "Requests per second",
          times: points.map((point) => point.time),
          values: points.map((point) => point.value),
          seconds: 60,
          paused,
          empty: "Waiting for the first value",
        })}
      />
      <button type="button" onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"}</button>
    </ChartCard>
  );
}`,
    markup: `<div id="requests"></div>
<button id="pause" type="button">Pause</button>`,
    script: `import { createChart, liveChart } from "@reuse-sh/charts";

let points = [];
let paused = false;
const chart = () => liveChart({
  label: "Requests per second",
  times: points.map((point) => point.time),
  values: points.map((point) => point.value),
  seconds: 60,
  paused,
  empty: "Waiting for the first value",
});
const requests = createChart(document.querySelector("#requests"), chart());
const source = new EventSource("/api/requests");
source.onmessage = (event) => {
  points = [...points.slice(-299), { time: Date.now(), value: Number(event.data) }];
  requests.update(chart());
};
const pause = document.querySelector("#pause");
pause.onclick = () => {
  paused = !paused;
  pause.textContent = paused ? "Resume" : "Pause";
  requests.update(chart());
};`,
    cleanup: "source.close();\npause.onclick = null;\nrequests.destroy();",
    integration:
      "times are milliseconds, oldest first, and may come from the server's clock. Keep enough points for the time in view and drop the rest. When nothing comes for longer than gap, the line breaks and the wait is dotted, so a dead feed never looks like a steady value. null breaks the line at once.",
  }),
  "charts/examples/forecasts": recipe("forecasts", {
    usage:
      "now is the last real point. The line after it is dotted, and range draws how far the forecast may be off.",
    react: `"use client";

import { areaChart, lineChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const labels = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];
const revenue = lineChart({
  label: "Revenue",
  labels,
  values: [47, 49, 52, 56, 59, 62],
  now: 3,
  range: { low: [null, null, null, 56, 56, 57], high: [null, null, null, 56, 62, 67] },
  format: (value) => \`$\${value}k\`,
});
const solved = lineChart({
  label: "Tickets solved",
  labels,
  values: [92, 104, 97, 110, 116, 101],
  goal: { value: 100, label: "Goal", split: true },
  fit: true,
});
const budget = areaChart({
  label: "Ad spending so far",
  labels,
  values: [400, 900, 1500, 2100, null, null],
  limit: { value: 3000, label: "Budget" },
  forecast: 3300,
});

export function Forecasts() {
  return (
    <div className="grid gap-8">
      <Chart chart={revenue} />
      <Chart chart={solved} />
      <Chart chart={budget} />
    </div>
  );
}`,
    markup: `<div id="revenue"></div>`,
    script: `import { createChart, lineChart } from "@reuse-sh/charts";

const revenue = createChart(document.querySelector("#revenue"), lineChart({
  label: "Revenue",
  labels: ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"],
  values: [47, 49, 52, 56, 59, 62],
  now: 3,
  range: { low: [null, null, null, 56, 56, 57], high: [null, null, null, 56, 62, 67] },
  format: (value) => \`$\${value}k\`,
}));`,
    cleanup: "revenue.destroy();",
    integration:
      "The tooltip says forecast on every point after now, so nobody takes it for a fact. goal with split colors the line green above the goal and red below, which reads right only when more is better.",
  }),
  "charts/examples/stacks": recipe("stacks", {
    usage:
      "Pass the largest or steadiest part first, because the bottom one is the easiest to read. Values below zero hang under the axis.",
    react: `"use client";

import { areaChart, barChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const versions = areaChart({
  label: "Sites by version",
  labels: ["Sep", "Oct", "Nov", "Dec"],
  series: [
    { name: "Version 3", values: [3300, 3700, 4100, 4500] },
    { name: "Version 2", values: [1780, 1530, 1280, 1030] },
    { name: "Older", values: [620, 535, 450, 365], color: "quiet" },
  ],
});
const balance = barChart({
  label: "Money in and out",
  labels: ["Sep", "Oct", "Nov", "Dec"],
  series: [
    { name: "In", values: [57, 61, 64, 68], color: "green" },
    { name: "Out", values: [-44, -42, -43, -45], color: "quiet" },
  ],
  format: (value) => \`\${value < 0 ? "−" : ""}$\${Math.abs(value)}k\`,
});

export function Stacks() {
  return (
    <div className="grid gap-8">
      <Chart chart={versions} legend="inline" />
      <Chart chart={balance} legend="inline" />
    </div>
  );
}`,
    markup: `<div id="versions"></div>
<ul id="versions-legend" class="re-chart-legend"></ul>`,
    script: `import { areaChart, createChart } from "@reuse-sh/charts";

const versions = createChart(document.querySelector("#versions"), areaChart({
  label: "Sites by version",
  labels: ["Sep", "Oct", "Nov", "Dec"],
  series: [
    { name: "Version 3", values: [3300, 3700, 4100, 4500] },
    { name: "Version 2", values: [1780, 1530, 1280, 1030] },
    { name: "Older", values: [620, 535, 450, 365], color: "quiet" },
  ],
}), { legend: document.querySelector("#versions-legend") });`,
    cleanup: "versions.destroy();",
    integration:
      "Name colors when the same parts appear in several charts, so a part keeps its color. Without one, the first six parts take colors in a fixed order and the rest turn grey.",
  }),
  "charts/examples/breakdown": recipe("breakdown", {
    usage:
      "All three take the same items, so you can change the chart without changing the data. List the items from the largest to the smallest.",
    react: `"use client";

import { donutChart, flowChart, shareChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const items = [
  { name: "Search", value: 5120 },
  { name: "Direct", value: 2310 },
  { name: "Social", value: 1180 },
  { name: "Other", value: 350, color: "quiet" },
];
const share = shareChart({ label: "Visits", items });
const ring = donutChart({ label: "Visits", items });
const flow = flowChart({ label: "Visits", items });

export function Sources() {
  return (
    <div className="grid gap-8">
      <Chart chart={share} legend="rows" />
      <Chart chart={ring} legend="inline" />
      <Chart chart={flow} />
    </div>
  );
}`,
    markup: `<div id="sources"></div>
<ul id="sources-legend" class="re-chart-legend" data-rows></ul>`,
    script: `import { createChart, shareChart } from "@reuse-sh/charts";

const sources = createChart(document.querySelector("#sources"), shareChart({
  label: "Visits",
  items: [
    { name: "Search", value: 5120 },
    { name: "Direct", value: 2310 },
    { name: "Social", value: 1180 },
    { name: "Other", value: 350, color: "quiet" },
  ],
}), { legend: document.querySelector("#sources-legend") });`,
    cleanup: "sources.destroy();",
    integration:
      "A share is rounded for reading, so the shares may add up to 99% or 101%. A part above zero is never rounded down to 0%: it reads as <1%.",
  }),
  "charts/examples/goals": recipe("goals", {
    usage:
      "A tick stays open until the goal is met, so 99% never looks done. Give a score its scale and a value its zones, or the number alone says nothing.",
    react: `"use client";

import { compareChart, gaugeChart, goalChart, shareChart, zoneChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const storage = shareChart({
  label: "Storage",
  form: "tick",
  whole: 100,
  items: [{ name: "Media", value: 41 }, { name: "Backups", value: 22 }],
  format: (value) => \`\${value} GB\`,
});
const goals = goalChart({
  label: "Done",
  items: [
    { name: "Help articles", value: 18, goal: 24, color: "teal" },
    { name: "Themes", value: 5, goal: 5, color: "green" },
  ],
});
const speed = gaugeChart({ label: "Page speed", value: 87, note: "of 100", color: "green" });
const reply = zoneChart({
  label: "Median reply time",
  value: 42,
  zones: [
    { name: "Fast", to: 30, color: "green" },
    { name: "Fine", to: 60, color: "amber" },
    { name: "Slow", to: 120, color: "red" },
  ],
});
const plans = compareChart({
  label: "Sales",
  valueName: "This month",
  markName: "Last month",
  items: [{ name: "Personal", value: 612, mark: 540 }, { name: "Business", value: 341, mark: 390 }],
});

export function Goals() {
  return (
    <div className="grid gap-8">
      <Chart chart={storage} legend="rows" />
      <Chart chart={goals} />
      <Chart chart={speed} />
      <Chart chart={reply} />
      <Chart chart={plans} />
    </div>
  );
}`,
    markup: `<div id="goals"></div>
<div id="speed"></div>`,
    script: `import { createChart, gaugeChart, goalChart } from "@reuse-sh/charts";

const goals = createChart(document.querySelector("#goals"), goalChart({
  label: "Done",
  items: [
    { name: "Help articles", value: 18, goal: 24, color: "teal" },
    { name: "Themes", value: 5, goal: 5, color: "green" },
  ],
}));
const speed = createChart(document.querySelector("#speed"), gaugeChart({
  label: "Page speed",
  value: 87,
  note: "of 100",
  color: "green",
}));`,
    cleanup: "goals.destroy();\nspeed.destroy();",
    integration:
      "A dial and a zone scale have no points to read, so a screen reader hears the value and its zone at once and Tab skips them.",
  }),
  "charts/examples/calendar": recipe("calendar", {
    usage:
      "from is the first day and values holds one number for each day after it. Four steps split the active days evenly, so one record day does not wash out the rest.",
    react: `"use client";

import { calendarChart, statusChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const closed = calendarChart({
  label: "Issues closed",
  from: "2026-10-05",
  values: [3, 0, 5, 2, 8, 0, 0, 4, 6, 1, 0, 9, 0, 1, 2, 7, 3, 3, 5, 0, 0],
});
const uptime = statusChart({
  label: "API",
  labels: ["Dec 1", "Dec 2", "Dec 3", "Dec 4"],
  states: ["up", "slow", "down", "up"],
});

export function Activity() {
  return (
    <div className="grid gap-8">
      <Chart chart={closed} legend="inline" />
      <Chart chart={uptime} legend="rows" />
    </div>
  );
}`,
    markup: `<div id="closed"></div>
<ul id="closed-legend" class="re-chart-legend"></ul>`,
    script: `import { calendarChart, createChart } from "@reuse-sh/charts";

const closed = createChart(document.querySelector("#closed"), calendarChart({
  label: "Issues closed",
  from: "2026-10-05",
  values: [3, 0, 5, 2, 8, 0, 0, 4, 6, 1, 0, 9, 0, 1, 2, 7, 3, 3, 5, 0, 0],
}), { legend: document.querySelector("#closed-legend") });`,
    cleanup: "closed.destroy();",
    integration:
      "Days are plain dates, so a visitor's time zone cannot move them. A narrow page shows the newest weeks at a readable size instead of shrinking the year, and names the day they start from. Pass weekStart: 0 for weeks that start on Sunday.",
  }),
  "charts/examples/funnel": recipe("funnel", {
    usage:
      "Every share is counted from the first step. The river suits a wide card with short names. Where a name would be cut, it draws itself as stairs, which keep long names in a narrow card.",
    react: `"use client";

import { funnelChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const steps = [
  { name: "Visited", value: 12400 },
  { name: "Saw pricing", value: 5830 },
  { name: "Started checkout", value: 1920 },
  { name: "Paid", value: 1204 },
];
const river = funnelChart({ label: "Visitors", steps });
const stairs = funnelChart({ label: "Visitors", steps, form: "stairs", color: "teal" });

export function Checkout() {
  return (
    <div className="grid gap-8">
      <Chart chart={river} />
      <Chart chart={stairs} />
    </div>
  );
}`,
    markup: `<div id="checkout"></div>`,
    script: `import { createChart, funnelChart } from "@reuse-sh/charts";

const checkout = createChart(document.querySelector("#checkout"), funnelChart({
  label: "Visitors",
  steps: [
    { name: "Visited", value: 12400 },
    { name: "Saw pricing", value: 5830 },
    { name: "Started checkout", value: 1920 },
    { name: "Paid", value: 1204 },
  ],
}));`,
    cleanup: "checkout.destroy();",
    integration:
      "Count the same people in every step. When a later step can be larger than an earlier one, it is not a funnel, so use bars.",
  }),
  "charts/examples/spread": recipe("spread", {
    usage:
      "Each item is one mark. The size of a bubble is its area, so twice the votes look twice as large.",
    react: `"use client";

import { radarChart, scatterChart, swarmChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";

const articles = scatterChart({
  label: "Articles",
  xName: "Views",
  yName: "Helped",
  sizeName: "Votes",
  points: [
    { name: "Installation", x: 4200, y: 82, size: 310 },
    { name: "Billing", x: 2600, y: 64, size: 140 },
    { name: "Exports", x: 900, y: 71, size: 45 },
  ],
});
const replies = swarmChart({
  label: "Minutes to reply",
  groups: [
    { name: "Chat", values: [6, 8, 9, 9, 12, 14, 21] },
    { name: "Email", values: [18, 22, 25, 25, 31, 44] },
  ],
});
const quality = radarChart({
  label: "Quality",
  axes: ["Speed", "Tone", "Accuracy", "Coverage", "Clarity"],
  series: [
    { name: "AI agent", values: [96, 78, 84, 71, 88], color: "violet" },
    { name: "Team", values: [54, 90, 91, 80, 79] },
  ],
  max: 100,
});

export function Spread() {
  return (
    <div className="grid gap-8">
      <Chart chart={articles} />
      <Chart chart={replies} />
      <Chart chart={quality} legend="inline" />
    </div>
  );
}`,
    markup: `<div id="replies"></div>`,
    script: `import { createChart, swarmChart } from "@reuse-sh/charts";

const replies = createChart(document.querySelector("#replies"), swarmChart({
  label: "Minutes to reply",
  groups: [
    { name: "Chat", values: [6, 8, 9, 9, 12, 14, 21] },
    { name: "Email", values: [18, 22, 25, 25, 31, 44] },
  ],
}));`,
    cleanup: "replies.destroy();",
    integration:
      "Order the measures of a profile so that related ones sit side by side, because the order decides its shape. Two profiles are the most one can read, so a third is left out.",
  }),
  "charts/examples/states": recipe("states", {
    usage:
      "Hand over the same chart with loading: true while you wait, and an empty list when there is nothing. The chart keeps its height, so the page does not jump.",
    react: `"use client";

import { lineChart } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";
import { useMemo } from "react";

export function Visitors({ labels, values, loading }: { labels: string[]; values: (number | null)[]; loading: boolean }) {
  const chart = useMemo(
    () => lineChart({ label: "Visitors", labels, values, loading, empty: "No visitors yet" }),
    [labels, values, loading],
  );
  return <Chart chart={chart} />;
}`,
    markup: `<div id="visitors"></div>`,
    script: `import { createChart, lineChart } from "@reuse-sh/charts";

const labels = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const visitors = createChart(document.querySelector("#visitors"), lineChart({
  label: "Visitors",
  labels,
  values: [],
  loading: true,
}));
visitors.update(lineChart({
  label: "Visitors",
  labels,
  values: [42, 51, null, 58, 64],
  empty: "No visitors yet",
}));`,
    cleanup: "visitors.destroy();",
    integration:
      'null is a day without data and 0 is a day with none, and they look different. Say what is missing in empty, such as "No sales in December", rather than "No data".',
  }),
};
