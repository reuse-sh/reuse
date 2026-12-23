<p align="center">
  <a href="https://reuse.sh">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme-header-dark.png">
      <img src=".github/assets/readme-header.png" alt="Reuse: parts you stop writing twice. A toolbar with a tooltip, a menu with a moving highlight, a hold to delete button and a stack of avatars." width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://github.com/reuse-sh/reuse/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/reuse-sh/reuse/release.yml?branch=main&label=release" alt="Release"></a>
  <a href="https://www.npmjs.com/org/reuse-sh"><img src="https://img.shields.io/badge/npm-%40reuse--sh-111" alt="npm scope @reuse-sh"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/reuse-sh/reuse?color=111" alt="MIT license"></a>
  <a href="https://reuse.sh"><img src="https://img.shields.io/badge/docs-reuse.sh-111" alt="Documentation"></a>
  <a href="https://reuse.sh/for-agents"><img src="https://img.shields.io/badge/agent%20guides-llms.txt-111" alt="Agent guides"></a>
</p>

Reuse is a set of interface parts we use across many products: a lightbox, a carousel, tooltips, loaders and a few more. Each one is a small browser module with a thin React wrapper, so it works the same in React, Vue, Svelte or a page with no framework.

What carries from one product to the next is not the code but the rules behind it. Every part lists a few principles: how it scrolls, where focus goes, what it cleans up, how it moves. Each part also ships a guide written for coding agents, so your agent can use the part or rebuild it on another stack and keep those rules.

- **Built on the browser.** Native dialogs, CSS scroll snap and CSS animations do the heavy lifting.
- **Leaves the page alone.** Styles are scoped to `re-` classes, and `destroy()` puts back everything a part added.
- **Works from the keyboard.** Real buttons, dialogs and focus order, with reduced motion respected.

## Parts

### Media

- [Lightbox](https://reuse.sh/lightbox), an image viewer that grows out of the thumbnail and zooms into the detail.
- [Carousel](https://reuse.sh/carousel), a scroll-snap strip with drag, loop and autoplay, built on your own markup.
- [Annotations](https://reuse.sh/annotations), areas, arrows and notes on an image, kept in one format your tools can share.
- [Justified gallery](https://reuse.sh/justified-gallery), rows of pictures that keep their proportions and fill the width edge to edge.
- [Masonry](https://reuse.sh/masonry), cards stacked into columns, natively with grid lanes where the browser has them.

### Interface

- [Avatars](https://reuse.sh/avatars), photos and initials with badges and groups, cut out cleanly on any background.
- [Floating tooltip](https://reuse.sh/floating-tooltip), one shared hint that follows the pointer and slides between triggers.
- [Moving highlight](https://reuse.sh/moving-highlight), one background that slides to the row under the pointer, the focus or the selection.
- [Hold to confirm](https://reuse.sh/hold-to-confirm), a button that acts only after a full press.
- [Copy button](https://reuse.sh/copy-button), a button that copies text, swaps its icon for a check and says what happened.

### Motion and style

- [Loaders](https://reuse.sh/loaders), a few dots that change shape while an answer is on its way.
- [Shadows](https://reuse.sh/shadows), six shadow levels and a hairline ring in one stylesheet, with no JavaScript.
- [Easing gradients](https://reuse.sh/easing-gradients), gradients that follow an easing curve, so a fade ends without a hard edge.
- [Cursor preview](https://reuse.sh/cursor-preview), a picture of where a link leads, carried by the pointer and swapped as it moves down the list.
- [Charts](https://reuse.sh/charts), clean charts for cards, tables and dashboards, each with one clear job and one shared look.
- [Demo stage](https://reuse.sh/demo-stage), a scripted cursor that plays your real components in a live, looping product demo.

## Use it

Install the package for the part you need:

```sh
npm install @reuse-sh/carousel
```

Each library page has complete runnable examples. Choose React or HTML + JavaScript in the sidebar, then open Code to copy the actual files used by the preview.

- [React with Tailwind](https://reuse.sh/carousel/getting-started) shows installation, package imports and concise component usage.
- [HTML + JavaScript](https://reuse.sh/carousel/getting-started?framework=html) shows markup, necessary styles, initialization and lifecycle in order. The fragments enhance existing HTML.

## With a coding agent

Give your agent this prompt:

> Read https://reuse.sh/llms.txt. It lists the Reuse libraries and links a guide for each. Pick the library that fits what I am building and follow its guide. Keep the principles the guide lists.

Every guide opens with the library's principles, then covers the markup, the options, the cleanup and the checks to run. The full list is at [reuse.sh/for-agents](https://reuse.sh/for-agents).

## Develop

Use Node.js 26 (see `.nvmrc`) and pnpm.

```sh
pnpm install
pnpm dev
```

The site runs at http://127.0.0.1:4300 and needs no environment variables. Run `pnpm check` for lint, types, tests, the build and browser tests. [CONTRIBUTING.md](CONTRIBUTING.md) covers the workspace, principles and releases.

## License

MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
