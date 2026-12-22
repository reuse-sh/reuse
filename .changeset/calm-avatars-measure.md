---
"@reuse-sh/avatars": patch
---

Measure avatars created together in one pass. `createAvatar` cuts its badge right after the current task, before anything paints, instead of laying the page out once per avatar. Call `refresh()` to have the cutout at once.
