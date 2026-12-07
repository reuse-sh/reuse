---
"@reuse-sh/gallery": patch
---

Keep the page's scroll position when masonry starts on a page that is already scrolled. A masonry created again over a long list, as a gallery does after loading more items, measured its container after stacking the items, so the page shrank for a moment and threw the reader back to the top.
