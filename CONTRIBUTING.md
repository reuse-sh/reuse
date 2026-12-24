# Working on Reuse

Start with a concrete use case and read docs/catalogue.md. Implement one component at a time.

Put reusable browser behavior in packages/core. Put React integration in packages/react. Build the live example in apps/site, then update the shared catalogue and agent usage. Keep the implementation independent of the site.

Run pnpm lint, pnpm type-check, pnpm test, and pnpm build. Check the actual interaction at desktop and narrow widths, with keyboard input and reduced motion where relevant. Report browser or device behavior that has not been tested.

Every library lists its principles in packages/catalog. They are the rules the code keeps, and they matter more than the code itself, because an adaptation on another framework keeps them too. When you change how a component behaves, update its principles in the same pull request, then run `pnpm principles` to rewrite the package READMEs. `pnpm lint` fails while a README is out of date.

Do not change an entry to available until it has working code, a demo, usage, an agent guide, and verification. Do not publish packages or create a deployment as part of a local component change.

## Build cache

The Checks workflow uses GitHub OIDC to read and write the `nk-crew` Vercel Remote Cache. In an Amp orb, the root `pnpm` scripts get a short-lived token using the orb's workspace identity and only read the remote cache. Cache misses still write to the local cache. Use `TURBO_CACHE=local:rw` to work without remote access. Release checks use only the local cache, and the npm publish step builds from source without restoring any cached output.

## Browser tests

`pnpm test:browser` runs Playwright. Untagged tests in tests/browser run in the `packages` project, desktop Chromium at 1000×700. Tag a test `@touch` to run it in `chromium-touch` and `webkit-touch`, phones at 390×844 with touch, and `@desktop` to run it in `chromium-desktop` and `firefox-desktop`, laptops at 1440×900 with a mouse. Run `pnpm exec playwright install chromium firefox webkit` once. playwright.config.ts sets how many tests each browser runs at once: WebKit desktop tests get a quarter of the CPUs, because they fail when frames drop.

tests/browser/harness.ts holds the shared helpers: `mount` serves the built packages to a test page, `swipe` drags a finger or the mouse at a given speed with a pause before release or a cancel, `tap` taps a finger once or several times, `pinch` moves two fingers, `ctrlWheel` sends a wheel with ctrlKey, `safariPinch` sends Safari's gesture events, `countLayoutReads` counts getBoundingClientRect and getComputedStyle calls inside pointer move, wheel and scroll listeners, `recordFrames` records frame durations and long tasks, and `frameInterval` replaces requestAnimationFrame with a fixed frame rate. Chromium gets trusted touches; WebKit gets synthesized pointer events, which run handlers but cannot scroll natively; the harness makes setPointerCapture ignore them, since WebKit throws for a synthesized pointer.

tests/model holds the worlds that the package tests explore under every order of steps.

## Browser builds

Carousel and Lightbox build `dist/browser/`, one minified ES module per entry with no imports by name. scripts/browser-builds.json lists each package's entries and the gzip budget of every file in KB. The package build fails when a file passes its budget or has none. A change that adds behavior raises the budget to its new size plus 10% and gives the size before and after in its pull request. A stylesheet named base.css goes in `@layer re.base`, theme.css and themes/ in `@layer re.theme`, each with a copy without the layer in `dist/unlayered/`.

## Releasing

Packages publish through Changesets. Add a changeset with `pnpm changeset` in every pull request that changes a published package. The release workflow keeps a "chore: version packages" pull request open. Merging it bumps versions, writes each package's CHANGELOG.md, and publishes to npm with trusted publishing from GitHub Actions.

Run `pnpm check` locally before you open a pull request. To run the full suite on GitHub, start the Checks workflow by hand. When versions are missing from npm, the release workflow runs the package, site and timing checks as separate jobs. The package checks are lint, type checks, unit tests and `tests/browser`, and must pass before publication. The site checks build the site and run `tests/site`. The site and timing checks report their results independently.

On GitHub, `.github/workflows/check.yml` splits the browser tests over free GitHub runners by browser, and scripts/browser-shard.mjs picks the tests of each one. Add a shard to the matrix when one job takes much longer than the rest. The timing tests limit the CPU time of a single task, which GitHub's cores exceed, so they run one at a time on a Blacksmith runner.

The first publish of 0.0.1 is done once by hand, because npm only accepts a trusted publisher for a package that already exists:

1. Check out a clean, up-to-date main.
2. Run `npm login` with an account that can publish to the @reuse-sh scope.
3. Run `pnpm install`, then `pnpm build`.
4. Run `pnpm changeset publish`. It publishes every package version that is missing from npm.
5. On npmjs.com, open each published package, go to Settings, and add a trusted publisher: GitHub Actions, repository reuse-sh/reuse, workflow release.yml.

After that, releases only happen through the workflow.
