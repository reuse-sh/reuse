---
"@reuse-sh/lightbox": minor
---

Photos fill the screen. `theme.css` now sets `--re-lightbox-padding` to 0px, and the controls lie over the photo instead of keeping room around it. A photo is still never enlarged past its file's own pixels, and a player keeps 24px at each side.

Room below a photo is kept only for what is there: the thumbnail strip while it shows, and the photo's own caption or footer slot, 12px under the photo. A photo without a caption uses the whole height, also beside one that has a caption, and a long caption no longer covers the photo. Each photo has its final size before it comes into view, so nothing resizes while paging, and 24px part two photos on the way. The side arrows stay centered above the strip.

To keep the old spacing, set `--re-lightbox-padding: 24px` and `--re-lightbox-caption-room: 30px` on `.re-lightbox`. If your theme adds a footer slot's height to `--re-lightbox-bottom-room`, remove it, since the viewer now measures from the bottom of the screen to the top of the slot.
