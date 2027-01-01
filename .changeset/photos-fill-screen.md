---
"@reuse-sh/lightbox": minor
---

Photos fill the screen. `theme.css` now sets `--re-lightbox-padding` to 0px, and the controls lie over the photo instead of keeping room around it. A photo is still never enlarged past its file's own pixels, and a player keeps 24px at each side.

Room below a photo is kept only for what is there: the thumbnail strip while it shows, and the photo's own caption or footer slot, 12px under the photo. A photo without a caption uses the whole height, also beside one that has a caption, and a long caption no longer covers the photo. Each photo has its final size before it comes into view, so nothing resizes while paging, and 24px part two photos on the way. Only a swipe to a photo whose `captionContent` or footer slot was not on the screen yet eases it to its size on the way. `captionContent` still runs only for the photo that is shown, now as the photo changes instead of when the caption fades in. The side arrows stay centered above the strip.

The old spacing takes this CSS. A caption longer than one line still pushes its photo up:

```css
.re-lightbox {
  --re-lightbox-padding: 24px;
  --re-lightbox-caption-room: 30px;
}
.re-lightbox[data-thumbnails="bottom"] {
  --re-lightbox-strip-room: 64px;
}
.re-lightbox-footer > .re-lightbox-caption {
  margin-top: -6px;
}
@media (max-width: 559.98px) {
  .re-lightbox {
    --re-lightbox-padding: 12px;
  }
  .re-lightbox[data-thumbnails="bottom"] {
    --re-lightbox-strip-room: 56px;
  }
}
```

If your theme adds a footer slot's height to `--re-lightbox-bottom-room`, remove it, since the viewer now measures the slot, its vertical margins included.
