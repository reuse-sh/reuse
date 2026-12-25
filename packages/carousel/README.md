# @reuse-sh/carousel

A carousel that keeps native touch and trackpad scrolling with CSS snap. It adds mouse dragging, grouping, RTL, synchronized carousels, optional repeat, and autoplay.

<!-- principles:start -->

## Principles

These are the rules the code keeps. An adaptation on any framework keeps them too.

- **Let the browser scroll.** Touch and trackpads scroll natively with CSS scroll snap, and every move from code is a scroll too.
- **Never let a drag click.** A mouse drag, or the mouse press that stops a moving strip, never opens the link under it. A thumbnail strip from connectThumbnails lets that press click its thumbnail, like a pagination button. An ordinary click still works, and touch stays native.
- **Drag like a trackpad.** A released mouse drag goes to the slide nearest where its speed would carry it, never past a slide that asks to stop, and a flick on a snapped strip settles there as fast as next(). A strip of full-width slides moves on once a drag is 50px past a slide, the way the hand was last heading, so neither a long way to the middle nor a recoil brings it back. A strip that does not snap there, with scroll-snap-type none or proximity away from a snap point, glides on with the drag's own momentum to the stop itself. Past either end it stretches and springs back.
- **Keep the slide it was sent to.** When the last slides share one scroll position, the active index stays the slide that goTo, a dot or a lightbox chose.
- **Repeat without clones.** The loop moves the original slides through a CSS variable, so ids, links, buttons and each slide's own transform stay as they are, and it turns on only when every slide has a width and the slides can cover the viewport.
- **Let autoplay wait for people.** Autoplay pauses for hover, keyboard focus, dragging, hidden pages, strips less than half in view and reduced motion, keeps the rest of its wait, and stays paused after the visitor pauses it. Focus from a mouse click, or returned by a lightbox closed with a pointer, does not pause it.
- **Keep keys local.** The viewport is one Tab stop for arrow keys, Home and End. Tab keeps the document order of links and other slide controls and reveals them when focused. Keys respect right-to-left layouts and leave nested widgets and fields in charge of their own keys.
- **Keep pagination in the Tab order.** Previous and Next keep focus when they reach an end. Each dot row uses one Tab stop. Arrow keys, Home and End move focus to usable dots and scroll the focused dot into view. Enter or Space selects the focused page.
- **Put back what it moved.** Destroy cancels timers and restores the styles, transforms and listeners it added.
- **Move the same way every time.** Next, dots, goTo and a released drag use one motion, so browsers do not differ.
- **Hold hover while the strip moves.** Slides ignore hover during a mouse drag until the release, and during a fast swipe or wheel scroll until it slows down.
- **Land the slider with the strip.** A click on the progress slider moves its handle with the strip, never to the pointer and back. A released drag eases the handle from the pointer to where the strip comes to rest, and under reduced motion it lands there at once.
- **Publish one state.** Index, pages, visible slides and autoplay progress come from one source that every control reads, and every label and announcement from the carousel's strings.
- **Swipe by the group the buttons use.** With group set, only the first slide of each group and the slide a move was sent to snap, so a swipe and a released drag move a group like next() does.
- **Give the strip back to the visitor.** A drag or a touch takes the position from a driver such as a marquee, and the strip snaps again once the driver lets go.
- **Let the markup carry the options.** Options printed in data-carousel-options apply under the options from code, key by key, and an attribute that is not a JSON object, or a key whose JSON type does not match its option, stops with the element's name and the key before the DOM changes instead of a strip with defaults.
- **Re-render only what reads the change.** A React component re-renders for the part of the state it selects, so autoplay progress and scrolling leave a counter that shows the index alone, and a changed option reaches the same carousel instead of a new one.

<!-- principles:end -->

## Install

```sh
npm install @reuse-sh/carousel
```

## Browser build

For a page without a bundler or an import map, such as a theme or a plugin, copy `dist/browser/` and `dist/styles.css` from the package into your assets. `carousel.js` is one minified ES module with a source map and no imports. `controls.js` beside it holds `bindCarouselControls` and has no imports either.

```html
<link rel="stylesheet" href="/assets/carousel/styles.css" />
<script type="module">
  import { createCarousel } from "/assets/carousel/browser/carousel.js";

  const carousel = createCarousel(document.querySelector("#prints"));
</script>
```

The server can print the options with the markup. `data-carousel-options` holds a JSON object that `createCarousel` reads under the options passed in code, and invalid JSON, an unknown key or a value of the wrong JSON type (`"loop":"false"`, `"align":"end"`, a `strings.slide` that needs a function) throws a `TypeError` that names the element and the key before the carousel touches the DOM.

```html
<div id="prints" class="re-carousel" data-carousel-options='{"loop":true,"autoplay":5000,"strings":{"previous":"Vorheriges Bild","next":"Nächstes Bild"}}'>
  …
</div>
```

`setOptions` changes any option except `slides` in place. A key set to `undefined` returns to its value from `data-carousel-options`, else the default, so `setOptions({ autoplay: undefined })` stops autoplay that code started, and `strings` merge over the current strings key by key, where a string set to `undefined` returns to its markup value, else the default. `useCarousel` compares strings field by field and function strings such as `goTo` by identity, so memoize them or define them outside the component; a new function on every render calls `setOptions` on every render.

A strip whose slides fit carries `data-re-static`. The package CSS hides the prev, next and dots controls that `bindCarouselControls` binds to it and no others. A page that renders its own controls hides them with its own rule:

```css
.gallery:has(> [data-re-static]) .arrows {
  display: none;
}
```

<!-- examples:start -->

## Usage

[Documentation](https://reuse.sh/carousel/getting-started)

### React

#### Package styles

Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.

```css
@import "@reuse-sh/carousel/styles.css" layer(components);
```

#### Usage

The viewport scrolls and each direct child snaps. Start with ordinary links and the package classes, then add the controller for dragging and local arrow keys.

```tsx
"use client";

import { Carousel } from "@reuse-sh/carousel/react";

export function PrintGallery() {
  return <Carousel tabIndex={0} aria-label="Prints">
    <a className="re-carousel__slide basis-4/5" href="/prints/blue"><img className="w-full" src="/images/blue.jpg" alt="Blue print" width="640" height="480" /></a>
    <a className="re-carousel__slide basis-4/5" href="/prints/sand"><img className="w-full" src="/images/sand.jpg" alt="Sand print" width="640" height="480" /></a>
  </Carousel>;
}
```

#### Integration

Touch and trackpad scrolling work before scripts run. Keep tabIndex on the viewport so keyboard users can reach local arrow navigation. The React component owns initialization and teardown.

### HTML + JavaScript

#### Usage

The viewport scrolls and each direct child snaps. Start with ordinary links and the package classes, then add the controller for dragging and local arrow keys.

```html
<div id="prints" class="re-carousel" tabindex="0" aria-label="Prints">
  <a class="re-carousel__slide" href="/prints/blue"><img src="/images/blue.jpg" alt="Blue print" width="640" height="480" /></a>
  <a class="re-carousel__slide" href="/prints/sand"><img src="/images/sand.jpg" alt="Sand print" width="640" height="480" /></a>
</div>
```

#### Styles

Import the package stylesheet once. Keep application layout styles scoped to this integration.

```css
@import "@reuse-sh/carousel/styles.css";

#prints { --re-carousel-slide-width: 80%; }
#prints img { display: block; width: 100%; height: auto; }
```

#### Initialize

Run this after the markup exists. Keep the returned controller for the lifetime of this content.

```javascript
import { createCarousel } from "@reuse-sh/carousel";

const carousel = createCarousel(document.querySelector("#prints"));
```

#### Integration

Touch and trackpad scrolling work before scripts run. Keep tabindex on the viewport so keyboard users can reach local arrow navigation.

#### Cleanup

Run this when the view is removed, before mounting another controller on the same element.

```javascript
carousel.destroy();
```

<!-- examples:end -->

## Documentation

- Examples and API: https://reuse.sh/carousel
- Guide for coding agents: https://reuse.sh/carousel/guide.md

## License

MIT
