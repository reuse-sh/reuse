---
"@reuse-sh/avatars": patch
---

Measure all the avatars on a page together. `createAvatar` now cuts its badge just before the first paint instead of laying the page out once per avatar. Call `refresh()` to have the cutout at once.
