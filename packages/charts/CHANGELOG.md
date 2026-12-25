# @reuse-sh/charts

## 0.1.2

### Patch Changes

- cffc43a: When a `shareChart` of a quota changes to or from full, what is left now grows or shrinks beside the parts. Before, it stood under the parts at once or vanished at once and left a hole.

## 0.1.1

### Patch Changes

- a525feb: `areaChart` and `barChart` take `now`, the index of the current point, and keep its name on the axis. The last name stays too, also beside a highlighted bar on a narrow screen. A limit no longer shows the dotted grid line under it, many small parts of a `shareChart` leave the rest of a quota in view, and dates on the axis no longer slide over each other when the data changes.

## 0.1.0

### Minor Changes

- 0e4c2cf: New package: Charts. Twenty charts for cards, tables and dashboards share one look: lines with forecasts and goals, live lines, bars, stacked areas, ranges, places, shares, rings, flows, goals, scores, calendars, status, funnels, bubbles, swarms, profiles and sparklines. Each reads by pointer, touch and arrow keys, travels to new data, keeps its place when it is empty or loading, shares one tooltip with its group, and works as a plain browser module or as React components with a card around them.
