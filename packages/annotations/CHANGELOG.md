# @reuse-sh/annotations

## 0.2.1

### Patch Changes

- c396ff3: Keep the styles for a standalone annotated image on its own figure. The container, block display, full width and zero margin now apply to `figure[data-re-annotations]` only, so a page that marks a wider element with `data-re-annotations` keeps its own layout, and the stage and image rules also apply inside `[data-annot-lightbox]`, so a drawing in a viewer keeps its margins and image size.

## 0.2.0

### Minor Changes

- caedf28: Pointer labels stay on one line. Each side's margin widens to its longest label, from 150px up to the width of a label above or below the image, and both margins share a 400px cap. While a mark is dragged, the editor holds the margins until a side gains or loses its labels, so the image stays still under the cursor. Server markup now carries the image's width and height, so the page reserves its space before the file loads. The renderer takes an optional `gutters` override, and the pointer layout helpers (`pointerGutters`, `heldPointerGutters`, `pointerDrawing`, `drawingPointers`, `placedPointers` and their constants) are exported.

## 0.1.2

### Patch Changes

- 14a4233: Batch DOM measurements and updates in galleries, avatar groups, the annotation editor, and the Lightbox thumbnail ring. Cut repeated work in carousel paging, cursor previews, pointer-tracked tooltips, moving highlights, ThinkingDots, and scripted stage motion.

## 0.1.1

### Patch Changes

- dcb8566: Below 560px of width, where pointer labels turn into numbered markers, the image takes the full width. The space kept beside it for the hidden labels no longer shrinks it.

## 0.1.0

### Minor Changes

- 98c181c: The editor draws one frame: a selected area or line keeps its own outline with handles on its corners and ends, instead of a second frame around it. A new `onPreview` option reports the marks while a drag reshapes them, and the React `AnnotationEditor` uses it, so the mark itself follows the drag.

## 0.0.3

### Patch Changes

- ed02d8a: Breaking: class names, custom properties and data attributes now start with `re-` instead of `reuse-` (for example `.re-carousel`, `--re-shadow-color`, `data-re-row`). Rename them in your markup and CSS when you upgrade.

## 0.0.2

### Patch Changes

- c3d63ba: Document the library's principles in its README.
