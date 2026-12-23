---
"@reuse-sh/lightbox": patch
---

A short vertical swipe with a mouse or a finger now closes the viewer although the hand slows down before it lets go. Before, only a swipe released at full speed or past 120px did, so most ordinary swipes sent the photo back. A drag taken back before the release now returns the photo, also when it is still far out.
