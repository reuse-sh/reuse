# Charts interface

This contract is shared by everyone who builds on the charts: the site and the products that adopt them. Keep these names and shapes stable. Browser imports are safe before a DOM exists.

## Two steps

A function such as lineChart(options) returns a Chart, a plain description that touches no DOM. createChart(root, chart, options?) draws it, and update(chart) draws another in its place. renderChart(chart, { width?, id? }) returns the same drawing as an HTML string, with its message when there is no data. A Chart may be created on the server, kept in a module or built in render.

Chart: { label, height, count, start?, text?, name?, read(index), draw(width, height, id), message?, loading?, legend?, grows?, fits?, play?, view?, after? }. Products read label, count, read and legend. The rest belongs to the package.

createChart options:
- group?: string. Charts on the page with the same group read the same index together. The chart being read shows one tooltip for all of them, in the order of the page: its own rows in full, and one row for each other chart, its total or its series. A chart that mounts or loads during a reading joins it. Colors are left out when every row has the same one. The others show only the mark, and read(null) on one of the others does nothing to the group. An index another chart does not have ends its reading, and so does an update that leaves it out. Only the chart where the reading started ends it for the group.
- legend?: HTMLElement, a list with the class re-chart-legend. createChart fills it from chart.legend and gives back its nodes on destroy. A mouse over a row lights the marks with that name, and reading a named point lights its row.
- onRead?: (index: number | null) => void, on every change of the point being read, also one that comes from the group.
- id?: string, the prefix of ids inside the drawing. Unique per page. renderChart counts up when it gets none, so pass one where the same chart must give the same string.

It returns { update(chart), read(index | null), focus(name | null), destroy() }. Calls after destroy do nothing.

## Options every chart takes

label is required and is read out before the values. height is in pixels. format is for values in the tooltip and on the marks, axis for the axis, compact by default. color is one of blue, orange, teal, violet, pink, green, amber, red, accent, quiet, or any CSS color. empty is the text without data. loading dims the chart and stops reading. words replaces the few English words a chart adds.

## Values

- null, undefined, NaN and Infinity are missing values: a gap in a line, no bar, a break in an area where no series has a value, a side a profile passes by, a break in a funnel, "No data" when read or listed. A hole in a list counts as missing. Zero is a value.
- A goal, limit, band, track or forecast that is not a number is left out.
- Parts of a whole count values below zero as zero. compareChart draws them to the left of zero. Bars draw them under the axis, except the dot form, which counts things.
- A series with fewer values than labels has no data at the end. Values beyond the labels are ignored.
- In a legend a line or an area gives its latest value, and bars give their sum. A legend in a line shows only names, and rows add the values. Shares are in the tooltip.
- previous on lineChart draws the same labels one period earlier, dashed and quiet, on the same axis. It is named Before unless label says otherwise.
- The axis starts at zero unless fit is set. rangeChart starts near its lowest value, because its bars show a swing and not an amount. Its steps are 1, 2, 2.5 or 5 times a power of ten, and whole numbers for lines, bars and areas whose values all are.
- In a stack the tooltip names every part and the total, on every label with data, so it keeps its height. A part is drawn at least as tall as it is wide, paid for by the taller ones, so the column keeps the height of its total unless that is lower than one part. Where there is no room for all, the smallest are left to the tooltip.
- A ring draws a part no shorter than the ring is thick, in the same way.
- What the parts of a shareChart leave of its whole keeps at least 4 px of track, and an update to or from a used up whole moves the track with the parts. With another number of parts both swap at once.
- A limit, like a goal, is drawn in place of the grid line within 3 px of it.
- statusChart draws bars no closer than 3 px. Where periods outnumber them, a bar shows the worst of its periods.
- In the dot form of barChart one dot is a round amount, and a whole one once it is above one. unit sets it, and grows by whole multiples when a column would not fit.
- A line split by a goal reads in the color of its side, green at the goal or above it and red below.
- scatterChart starts both axes at zero unless fit is set, which lets y start near its lowest value.
- Shares are rounded, except that a part above zero reads <1% and a part below the whole reads 99% at most.
- A series without a color takes the first six colors in order and then quiet.
- liveChart takes times in milliseconds, oldest first, instead of labels. The clock of the points may differ from the page's: the newest point sets how far. Silence longer than gap seconds breaks the line, five usual pauses and at least 1.5 s by default. While the feed is silent the last value is held as a dotted line with a grey marker, and null breaks the line at once.
- radarChart draws two series and rankChart names the first two when none has a color.

## Drawing

- root gets the class re-chart, three svg layers (grid, marks, live) and a message. The first drawing waits for a width above zero, so a chart in a hidden tab draws when it is shown. Until then root keeps its own content.
- One CSS pixel is one unit. A change of width redraws at once. A root taller than the chart's height gives a taller plot to charts with an axis, sparklines and the river funnel.
- calendarChart names every other weekday beside its rows from 160 px of width. When the first day drawn is inside a month, also because its oldest weeks do not fit, the first label is that date, or the month alone where the date would push out the next month.
- Text is fitted by an estimate made for a proportional sans serif, so a monospace page font can cut or cross names.
- The river form of funnelChart turns into stairs where a name would be cut, and in a narrow card the names of the stairs stand over the bars.
- update travels from the marks on screen to the new ones over 320 ms, ease-out. A mark whose shape differs, such as a line with another number of points, swaps at once, and so does everything under prefers-reduced-motion: reduce. The names under the plot move only when the same ones stand there. Other names take their places at once. The same drawing again starts no travel.
- liveChart moves with the clock, at most once per animation frame, and skips frames that would move less than a quarter of a pixel. It draws nothing more while it is off screen, in a hidden tab, loading, held by a reading, or paused and settled. Data that comes meanwhile shows in place, without a glide, when it is seen again. A new value eases in from the end of the line, and the range, the time in view and the gutter follow by the same factor, about two thirds in 140 ms, with the line always inside the plot. The pill says the latest value as given, also while the line catches up after a stop. Under reduced motion it steps once a second however often values come, and everything arrives at once. A feed that jumps by more than the time in view starts over.
- sparkline with edge runs its line from 0 to the full width, without the dot of the last value.
- Under 240 px of width the value axis is left out. Axis labels never touch and stand at even steps from the first. Up to fourteen names, and clock times, keep one step, so the last one may be left out. A longer axis names its first and last point and about three between them, and a name that repeats stands once, at its start. The current point, named by now, and the bar in full color keep their label and take the place of a neighbour, except on an axis of more than fourteen clock times, where the even step comes first. barChart keeps the label of now when it has both. On a longer axis the last label stays too where both fit. Where they would touch, lineChart leaves out the last one, and areaChart and barChart leave out the current one. The label of the point being read covers the ones it would cut and on an axis of more than fourteen points, the label its run of equal names shares.

## Reading

- root is a slider with aria-valuetext for the point, or an image with its value in the label when there is nothing to read: count is 0, or there is no data. A chart with data keeps its tab stop while it loads, with aria-busy, and its keys do nothing.
- ArrowLeft and ArrowRight move one point, or one week in a calendar, where ArrowUp and ArrowDown move a day. In a list, such as goals or parts, ArrowDown moves to the next row and ArrowUp back. Along an axis ArrowUp moves forward and ArrowDown back. PageUp and PageDown move by a tenth. In a list PageDown goes the way ArrowDown does, and in a calendar both move by whole weeks. Home and End to the ends. A narrow calendar draws its newest weeks, and only those days can be read. Escape ends the reading and stops there only when there was one, so a dialog around the chart stays open. It does the same for a reading by mouse while the focus is elsewhere. The next arrow goes on from the point last read by key. Keys with Alt, Ctrl or Meta stay with the page.
- A mouse reads the nearest point and ends when it leaves. A touch reads when the finger lifts or moves sideways, stays, and ends with a press elsewhere. A swipe that is more down than sideways reads nothing. touch-action is pan-y, so a vertical swipe scrolls and reads nothing. In a table cell it is auto, so the table scrolls sideways too.
- A scroll of the page or of a parent ends a reading by pointer. A reading by key follows the page, because focus itself can scroll.
- The tooltip is a popover in the top layer inside root, hidden from assistive technology, and stays 8 px inside the window. With a mouse it follows the pointer exactly, and by key, touch or a call it stands at the point. Along an axis it moves sideways only, beside the pointer and off the values of the axis, and changes sides only when it runs out of room. For a strip without an axis, such as a sparkline, and any chart lower than 60 px, it stands below. Where its widest text leaves no room to spare at both sides of the plot, such as on a phone or in half a page, it stands under the chart for all of them, no further to the sides than its card, off the number above. It may cover what stands below the chart while a point is read. Under a finger it stands above the chart, clear of the hand. Either way it takes the other side when the window ends there. In a list, a calendar or a map of points it follows the pointer both ways. A step by key travels for 160 ms and a change of sides for 240 ms, and both are at once under reduced motion. A touch and a call place it at once. It is as wide for every point as its widest text by estimate, and hides while the chart is out of the window.
- A live chart goes on under a mouse or a finger. The crosshair stays at the pointer, between two points as well, and the tooltip says the time there and the value of the line, rounded to a whole number for a series of whole numbers. A value that still eases in is said as given. Where no line is drawn, only a point within a hundredth of the time in view is read, and the rest says No data. onRead still names the nearest point. The marker and the pill of the present stay.
- A reading by key or call holds a live chart still, and so does every reading under prefers-reduced-motion: reduce. update then keeps the new chart and shows it when the reading ends, so points that leave the feed do not shift under the reader. A chart that follows one of another kind in its group is held too.
- A paused chart keeps the data on screen, also when the feed drops those points, and takes a change of its other options, such as seconds or a color, at once. Series with other names are another feed, which shows at once. In a group, live charts meet by time instead of index, and each says what its own line says then. A chart that has no point within half its gap of that time shows none. A focused live chart announces values by key only, not after Escape or under a mouse.
- Reading a column of bars or a range lays a faint ground behind its whole slot.

## Styles

styles.css holds every rule under .re-chart, .re-chart-legend, .re-chart-card, .re-chart-group and .re-chart-delta. Colors are --re-chart-* properties on :root, with the dark set on [data-re-theme="dark"]. --re-chart-surface must be the color behind the chart. --re-chart-accent, blue by default, colors a chart that names no color. The font is the page's. Under forced colors the grid, the text and the cards take system colors and the data keeps its own.

A card is plain markup: .re-chart-card holds .re-chart-card-head (icon, title, context) and .re-chart-card-body, whose data-layout="side" puts .re-chart-card-text and .re-chart-card-plot side by side from 400 px of card width. data-layout="edge" lays the plot on the bottom of the card from edge to edge. .re-chart-delta takes data-trend up, down or flat and data-tone good or bad, and draws the matching trend icon.

## React

Chart takes chart, group, onRead, focus, legend ("inline" or "rows") and width. The server draws charts that stretch without their text and dots, centers rings, scores and profiles, and leaves the rest empty until they are measured, unless width says how wide they will be. A chart created in render is compared by its drawing, so an equal one costs a draw and no travel.
