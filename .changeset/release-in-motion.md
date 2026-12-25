---
"@reuse-sh/lightbox": patch
---

A vertical mouse swipe released in motion closes the viewer in Chrome on macOS, where the browser reports a lost pointer capture instead of the release and the photo went back. The photo now moves straight up or down, a swipe closes past 50px instead of 120px, and a mouse swipe can start beside the photo.
