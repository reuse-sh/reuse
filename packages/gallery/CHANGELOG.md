# @reuse-sh/gallery

## 0.0.13

### Patch Changes

- 130b18a: Masonry makes room for the alt text of a picture that failed to load in the first frame after the failure, not one frame later, so it rarely shows over the next item.

## 0.0.12

### Patch Changes

- 03b7fa6: Masonry no longer places every item again when a picture loads into the room its width and height already keep. When a load also adds a stylesheet that moves items without resizing them, call `refresh()`.

## 0.0.11

### Patch Changes

- 16b0ab5: Justified gallery: items appended after the last ones are broken into rows from the last row on, and a layout at an unchanged width keeps its rows. A page loaded under the reader no longer reshuffles the photos they are looking at. An item in a hidden row that the page hides as well now stays out of the rows after `refresh()`.

## 0.0.10

### Patch Changes

- b891ea8: Keep the page's scroll position when masonry starts on a page that is already scrolled. A masonry created again over a long list, as a gallery does after loading more items, measured its container after stacking the items, so the page shrank for a moment and threw the reader back to the top.

## 0.0.9

### Patch Changes

- 1239968: Keep the page's scroll position while masonry places its items again. Measuring used to shrink the container to its tallest item for a moment, so every picture that loaded while the reader scrolled down a long gallery threw the page back up.

## 0.0.8

### Patch Changes

- 14a4233: Batch DOM measurements and updates in galleries, avatar groups, the annotation editor, and the Lightbox thumbnail ring. Cut repeated work in carousel paging, cursor previews, pointer-tracked tooltips, moving highlights, ThinkingDots, and scripted stage motion.

## 0.0.7

### Patch Changes

- f63bcde: A window resize lays out the justified gallery and masonry in the same frame, before it paints. Both laid out on the next frame, so every resize showed one frame of the previous width's layout: masonry items off by a few pixels, and at a column or row break items in the wrong place.

## 0.0.6

### Patch Changes

- f0db196: The masonry fallback keeps the empty lanes of `repeat(auto-fit, ...)` when there are fewer items than lanes, as native grid lanes do, and measures lanes that differ only by layout rounding once instead of once per lane.

## 0.0.5

### Patch Changes

- 5e76f8c: The masonry fallback keeps every lane holding an item while it measures lanes of different widths, so `repeat(auto-fit, ...)` columns whose tracks round to fractional widths no longer collapse and leave gaps.

## 0.0.4

### Patch Changes

- d77de64: The masonry fallback measures items in their own lane under `repeat(auto-fit, ...)` columns instead of across the whole width, and reads a percentage row gap as no gap, as native grid lanes do.

## 0.0.3

### Patch Changes

- 8ce6da0: Children taken out of the flow, such as an absolutely positioned spinner, no longer take a place in a justified row or a masonry lane. The React components run on React 18 as well as 19.

## 0.0.2

### Patch Changes

- 4203e9f: Add the gallery package: `createJustifiedGallery` lays pictures out in rows that keep their proportions and fill the width, and `createMasonry` stacks items into columns with native `display: grid-lanes` where the browser has it and a matching fallback elsewhere. The React entry adds `JustifiedGallery`, `Masonry`, `useJustifiedGallery` and `useMasonry`.
