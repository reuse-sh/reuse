# Charts interface

This contract is shared by everyone who builds on the charts: the site and the products that adopt them. Keep these names and shapes stable. Browser imports are safe before a DOM exists.

## Two steps

A function such as lineChart(options) returns a Chart, a plain description that touches no DOM. createChart(root, chart, options?) draws it, and update(chart) draws another in its place. renderChart(chart, { width?, id? }) returns the same drawing as an HTML string. A Chart may be created on the server, kept in a module or built in render.

Chart: { label, height, count, start?, text?, name?, read(index), draw(width, height, id), message?, loading?, legend?, grows?, fits? }. Products read label, count, read and legend. The rest belongs to the package.

createChart options:
- group?: string. Charts on the page with the same group read the same index together. One shows the tooltip, the others only the mark. An index another chart does not have ends its reading.
- legend?: HTMLElement, a list with the class re-chart-legend. createChart fills it from chart.legend and gives back its content on destroy. A mouse over a row lights the marks with that name, and reading a named point lights its row.
- onRead?: (index: number | null) => void, on every change of the point being read, also one that comes from the group.
- id?: string, the prefix of ids inside the drawing. Unique per page.

It returns { update(chart), read(index | null), focus(name | null), destroy() }. Calls after destroy do nothing.

## Options every chart takes

label is required and is read out before the values. height is in pixels. format is for values in the tooltip and on the marks, axis for the axis, compact by default. color is one of blue, amber, teal, violet, pink, green, orange, red, accent, quiet, or any CSS color. empty is the text without data. loading dims the chart and stops reading. words replaces the few English words a chart adds.

## Values

- null, undefined, NaN and Infinity are missing values: a gap in a line, no bar, "No data" when read. Zero is a value.
- Parts of a whole count values below zero as zero. Bars draw them under the axis.
- A series with fewer values than labels has no data at the end. Values beyond the labels are ignored.
- The axis starts at zero unless fit is set. Its steps are 1, 2, 2.5 or 5 times a power of ten.
- Shares are rounded, except that a part above zero reads <1% and a part below the whole reads 99% at most.
- A series without a color takes the first six colors in order and then quiet.
- radarChart draws two series and rankChart names the first two when none has a color.

## Drawing

- root gets the class re-chart, three svg layers (grid, marks, live) and a message. The first drawing waits for a width above zero, so a chart in a hidden tab draws when it is shown. Until then root keeps its own content.
- One CSS pixel is one unit. A change of width redraws at once. A root taller than the chart's height gives a taller plot to charts with an axis, sparklines and the river funnel.
- update travels from the marks on screen to the new ones over 320 ms, ease-out. A mark whose shape differs, such as a line with another number of points, swaps at once, and so does everything under prefers-reduced-motion: reduce. The same drawing again starts no travel.
- Under 160 px of width the value axis is left out. Axis labels never touch: the first stays, then the last, then as many as fit.

## Reading

- root is a slider with aria-valuetext for the point, or an image with its value in the label when there is nothing to read: count is 0, there is no data, or it is loading.
- ArrowLeft and ArrowRight move one point, or one week in a calendar, where ArrowUp and ArrowDown move a day. In a list, such as goals or parts, ArrowDown moves to the next row and ArrowUp back. Along an axis ArrowUp moves forward and ArrowDown back. PageUp and PageDown move by a tenth, Home and End to the ends. Escape ends the reading and stops there only when there was one. Keys with Alt, Ctrl or Meta stay with the page.
- A mouse reads the nearest point and ends when it leaves. A touch reads where it lands, stays after the finger lifts, and ends with a press elsewhere. touch-action is pan-y, so a vertical swipe scrolls.
- A scroll ends a reading by pointer. A reading by key follows the page, because focus itself can scroll.
- The tooltip is a popover in the top layer inside root, hidden from assistive technology, and stays 8 px inside the window.

## Styles

styles.css holds every rule under .re-chart, .re-chart-legend, .re-chart-card, .re-chart-group and .re-chart-delta. Colors are --re-chart-* properties on :root, with the dark set on [data-re-theme="dark"]. --re-chart-surface must be the color behind the chart. --re-chart-accent, blue by default, colors a chart that names no color. The font is the page's. Under forced colors the grid, the text and the cards take system colors and the data keeps its own.

A card is plain markup: .re-chart-card holds .re-chart-card-head (icon, title, context) and .re-chart-card-body, whose data-layout="side" puts .re-chart-card-text and .re-chart-card-plot side by side from 400 px of card width. .re-chart-delta takes data-trend up, down or flat and data-tone good or bad.

## React

Chart takes chart, group, onRead, focus, legend ("inline" or "rows") and width. The server draws charts that stretch without their text, centers rings, scores and profiles, and leaves the rest empty until they are measured, unless width says how wide they will be. A chart created in render is compared by its drawing, so an equal one costs a draw and no travel.
