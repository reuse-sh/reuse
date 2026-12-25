---
"@reuse-sh/lightbox": patch
"@reuse-sh/carousel": patch
---

Releasing the mouse button while the mouse still moves closes the lightbox in Chrome on macOS too, where the browser reports a lost pointer capture before the release or instead of it and the photo went back. Swipes with a mouse do what the hand meant. A vertical swipe closes the lightbox past 50px at any speed, or past 20px while it still moves, also when the hand recoils as it lets go, starts beside the photo or curves. Dragging the photo back still returns it. On a strip of full-width slides, the lightbox included, a sideways drag of 50px moves on to the next slide.
