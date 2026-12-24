---
"@reuse-sh/charts": patch
---

`areaChart` and `barChart` take `now`, the index of the current point, and keep its name on the axis. The last name stays too, also beside a highlighted bar on a narrow screen. A limit no longer shows the dotted grid line under it, many small parts of a `shareChart` leave the rest of a quota in view, and dates on the axis no longer slide over each other when the data changes.
