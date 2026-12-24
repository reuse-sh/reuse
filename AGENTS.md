# Reuse repository instructions

Read DESIGN.md before visible UI work and docs/catalogue.md before expanding the collection.

- Keep code, documentation, and product copy in English.
- Use pnpm. The site uses Next.js App Router. Read the relevant guide in apps/site/node_modules/next/dist/docs before changing Next.js code.
- Keep browser logic independent of React. React wrappers own React lifecycle and composition.
- Import individual package entry points. Add a runtime dependency only for a concrete capability the browser and current packages cannot provide.
- Scope styles with re- classes and --re- custom properties. Never reset a host page from a library stylesheet.
- Reuse native browser interactions when they meet the documented scope. Do not recreate accessible state handling without a reason.
- Every selected library needs an implementation, a live example, a usage snippet, an agent guide, and meaningful verification. Do not add a broad planned component catalogue. Keep the selected scope in docs/catalogue.md.
- The catalogue is the shared inventory. Keep generated human and agent documentation consistent by reading it from packages/catalog.
- Principles are the core of the set. Every library lists its principles in packages/catalog. They are short rules its code keeps, and any adaptation must keep them too.
- A change that alters a component's behavior updates its principles in the same pull request.
- A change to a package's behavior updates its packages/<name>/CONTRACT.md together with its principles and README.
- pnpm principles rewrites the Principles section of each package README from the catalog. pnpm lint fails when a README drifts from it.
- Test behavior and observable output. Cover failure, teardown, repeated input, reduced motion, keyboard access, and narrow layouts where relevant.
- Use synthetic examples. Do not copy customer data, credentials, environment files, or product-specific services into this repository.
- Original code is MIT. Packages publish to npm through Changesets. Every user-visible package change adds a changeset with pnpm changeset.
- For a quick check from the repo root after setup, run `node_modules/.bin/vitest run --root packages/core src/core.test.ts` (under 1s). This tests core source without a site build. Rebuild just core with `pnpm --filter @reuse-sh/core build`.
- Run these after relevant changes. Times are from a 4-CPU Amp orb; Turbo replays a task whose inputs did not change in under a second.
  - `pnpm lint`: Biome, the design-system check, and the README sync checks. About 1s.
  - `pnpm type-check`: builds the packages, then `bun check` per project. About 2s. `next build` skips its duplicate type check.
  - `pnpm test`: Vitest in every package. About 15s.
  - `pnpm build`: packages and the site. About 5s, up to 15s without the Next.js cache.
  - `pnpm test:browser`: Playwright in Chromium, WebKit, and Firefox against the built site, so run `pnpm build` first. About 8 minutes; pass a file, such as `pnpm test:browser tests/browser/gallery.spec.ts`, to run part of it.
  - `pnpm check`: all of the above plus the timing tests, which run alone. About 10 minutes. The Checks workflow on GitHub runs the same in under 3 minutes: `gh workflow run ci.yml --ref <branch>`.
- Verify visible changes in a running browser. The local site uses port 4300. In an orb, `amp orb services ensure` starts it from .amp/services.yaml and prints its portal link. Reuse its server when it already belongs to this checkout.
