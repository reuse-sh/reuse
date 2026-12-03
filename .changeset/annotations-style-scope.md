---
"@reuse-sh/annotations": patch
---

Keep the styles for a standalone annotated image on its own figure. The container, block display, full width and zero margin now apply to `figure[data-re-annotations]` only, so a page that marks a wider element with `data-re-annotations` keeps its own layout, and the stage and image rules also apply inside `[data-annot-lightbox]`, so a drawing in a viewer keeps its margins and image size.
