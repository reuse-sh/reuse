---
"@reuse-sh/lightbox": minor
---

Show content drawn on and beside a photo as one picture. An image item's new `margins` reserve room around the photo, as shares of its width, for content such as pointer labels: the photo and its margins fit, zoom, pan and fly as a whole, and zoom still stops at the photo's own pixels. What `renderContent` draws now flies with the photo from the tile and lands back with it in the close, the resting photo no longer clips it, and it draws once the frame has its resting size. An image origin opens from the photo's crop, any other origin from the whole picture. A footer slot's height joins the room under the photo, and `captionContent` shows a caption with links or bold text, read from a figcaption with elements too. The loading placeholder and the transparent backing sit under the photo only.
