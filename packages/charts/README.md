# @reuse-sh/charts

Clean charts for cards, tables and dashboards: trends, bars, shares, goals, calendars, funnels and more. Each one is drawn as SVG at its real size, and reads the same by pointer, key and touch.

<!-- principles:start -->

## Principles

These are the rules the code keeps. An adaptation on any framework keeps them too.

- **Give each chart one job.** Every chart answers one question, such as where a value is heading or what a total is made of. The guide names the question first and the chart second, and says when to pick another.
- **Draw one family.** One line, one bar, one dotted grid and one palette run through every chart, so any two can sit side by side. Color marks what the reader should tell apart, and grey carries the rest.
- **Draw at the real size.** A chart is measured and drawn in CSS pixels, so strokes and text never stretch. Labels are thinned until they fit, the current point keeps its name, and long names end in an ellipsis.
- **Read the nearest point.** The pointer never has to hit a mark. The nearest point is named on the axis and in the tooltip while the rest steps back. The tooltip keeps up with the pointer, holds one width and changes sides only when it runs out of room.
- **Read the same by key and touch.** Each chart is one tab stop. Arrows move by a point, Page Up and Page Down by a tenth, Home and End to the ends, and Escape stops reading. A tap reads a point, and a vertical swipe scrolls the page.
- **Say what it shows.** A screen reader hears the chart's label, then the name and values of each point as it moves. A chart with no points to read, such as a score, says its value.
- **Never invent a value.** A missing value is a gap, never a zero. A part too small to see is drawn as a dot, and a goal looks met only when it is met.
- **Keep the place without data.** An empty chart keeps its height and axis and says there is no data. A loading chart keeps its last drawing, dimmed.
- **Travel to new values.** New data moves the marks from where they are in 320 ms, also from the middle of an earlier move. With reduced motion it swaps at once.
- **Move only while it is watched.** A live chart draws no frame off screen, in a hidden tab or when paused. Under a pointer it goes on, and a key holds it still. With reduced motion it steps once a second.
- **Read a page together.** Charts that share a group show the same point at once, and one tooltip lists the values of all of them.
- **Follow the page.** Fonts come from the page. Colors are CSS variables with a light and a dark set, and system colors take over in high contrast.
- **Restore the markup.** Destroy ends the reading, removes the drawing and listeners, and gives the element back the content and attributes it had.

<!-- principles:end -->

## Install

```sh
npm install @reuse-sh/charts
```

<!-- examples:start -->

## Usage

[Documentation](https://reuse.sh/charts/getting-started)

### React

#### Package styles

Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.

```css
@import "@reuse-sh/charts/styles.css" layer(components);
```

#### Usage

Describe the chart with a function such as lineChart, then draw it. The card around it carries the answer: a title, one number and its change.

```tsx
"use client";

import { lineChart } from "@reuse-sh/charts";
import { Chart, ChartCard } from "@reuse-sh/charts/react";

const sales = lineChart({
  label: "Sales",
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  values: [320, 410, 380, 520, 610, 450, 700],
  format: (value) => `$${value}`,
});

export function SalesCard() {
  return (
    <ChartCard layout="side" color="amber" title="Sales" value="$3,390" delta={{ value: "12%", trend: "up" }}>
      <Chart chart={sales} />
    </ChartCard>
  );
}
```

#### Integration

label is what a screen reader hears before the values, so name the measure. Leave out height to use the chart's own, and pass null for a day without data. To show new data, hand over a new chart: the marks travel from the old values to the new ones.

### HTML + JavaScript

#### Usage

Describe the chart with a function such as lineChart, then draw it. The card around it carries the answer: a title, one number and its change.

```html
<div class="re-chart-card" style="--re-chart-accent: var(--re-chart-amber)">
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
</div>
```

#### Styles

Import the package stylesheet once. Keep application layout styles scoped to this integration.

```css
@import "@reuse-sh/charts/styles.css";
```

#### Initialize

Run this after the markup exists. Keep the returned controller for the lifetime of this content.

```javascript
import { createChart, lineChart } from "@reuse-sh/charts";

const sales = createChart(document.querySelector("#sales"), lineChart({
  label: "Sales",
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  values: [320, 410, 380, 520, 610, 450, 700],
  format: (value) => `$${value}`,
}));
```

#### Integration

label is what a screen reader hears before the values, so name the measure. Leave out height to use the chart's own, and pass null for a day without data. To show new data, hand over a new chart: the marks travel from the old values to the new ones.

#### Cleanup

Run this when the view is removed. It takes out the drawing and gives the element back what it had.

```javascript
sales.destroy();
```

<!-- examples:end -->

## Documentation

- Which chart to pick: https://reuse.sh/charts/guides/choosing
- Examples and API: https://reuse.sh/charts
- Guide for coding agents: https://reuse.sh/charts/guide.md

## License

MIT
