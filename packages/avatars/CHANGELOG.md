# @reuse-sh/avatars

## 0.0.8

### Patch Changes

- d5589eb: An avatar that moved from one group to another gets its own styles back when both groups are destroyed, instead of keeping a cutout.
- 855b268: Measure avatars and groups together when a list is shown, resized or enhanced, instead of laying the page out once per avatar. `enhanceAvatar` and `createAvatarGroup` cut right after the current task, before anything paints, as `createAvatar` does. Call `refresh()` to have the cutouts at once.

## 0.0.7

### Patch Changes

- 03b7fa6: Measure avatars created together in one pass. `createAvatar` cuts its badge right after the current task, before anything paints, instead of laying the page out once per avatar. Call `refresh()` to have the cutout at once.

## 0.0.6

### Patch Changes

- 14a4233: Batch DOM measurements and updates in galleries, avatar groups, the annotation editor, and the Lightbox thumbnail ring. Cut repeated work in carousel paging, cursor previews, pointer-tracked tooltips, moving highlights, ThinkingDots, and scripted stage motion.
- ee6c8e3: Keep badge and overlap cutouts aligned when avatars appear in a scaled or tilted container.

## 0.0.5

### Patch Changes

- 19f0180: Show avatar photos before enhancement and render static loader dots until the animated canvas is ready. Preserve visible content on server-rendered and scriptless pages.

## 0.0.4

### Patch Changes

- b118549: Icon badges are now a circle of the badge size instead of a wider pill.
- d2eaadb: Badge and group cutouts are now vector clip paths instead of SVG mask images, so their edges stay sharp in Safari and on iOS when the page is zoomed. In a group, an avatar's badge is now cut around the next avatar together with its face.

## 0.0.3

### Patch Changes

- ed02d8a: Breaking: class names, custom properties and data attributes now start with `re-` instead of `reuse-` (for example `.re-carousel`, `--re-shadow-color`, `data-re-row`). Rename them in your markup and CSS when you upgrade.

## 0.0.2

### Patch Changes

- c3d63ba: Document the library's principles in its README.
