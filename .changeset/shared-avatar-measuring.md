---
"@reuse-sh/avatars": patch
---

Measure avatars and groups together when a list is shown, resized or enhanced, instead of laying the page out once per avatar. `enhanceAvatar` and `createAvatarGroup` cut right after the current task, before anything paints, as `createAvatar` does. Call `refresh()` to have the cutouts at once.
