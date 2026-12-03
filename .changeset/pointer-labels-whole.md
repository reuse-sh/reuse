---
"@reuse-sh/annotations": minor
---

Pointer labels stay on one line. Each side's margin widens to its longest label, from 150px up to the width of a label above or below the image, and both margins share a 400px cap. While a mark is dragged, the editor holds the margins until a side gains or loses its labels, so the image stays still under the cursor. Server markup now carries the image's width and height, so the page reserves its space before the file loads. The renderer takes an optional `gutters` override, and the pointer layout helpers (`pointerGutters`, `heldPointerGutters`, `pointerDrawing`, `drawingPointers`, `placedPointers`, `annotationMarkup`, `annotationsHtml` and their constants) are exported.
