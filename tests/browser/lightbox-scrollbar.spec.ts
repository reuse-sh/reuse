import { expect, type Page, test } from "@playwright/test";
import { framesUntilIdle, mount, photo } from "./harness";

// Headless Chromium hides scrollbars unless this flag goes, and WebKit draws a classic one only
// for a styled scrollbar. A launch option must sit at the top of a file.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

type Box = { x: number; y: number; width: number; height: number };
type Lightbox = {
  open(items: unknown[], index?: number): void;
  close(): Promise<void>;
  getState(): { index: number; isAnimating: boolean };
  on(type: string, listener: () => void): () => void;
};
type Window = globalThis.Window &
  typeof globalThis & {
    lightbox: Lightbox;
    items: unknown[];
    tiles: HTMLImageElement[];
    closing?: Promise<void>;
  };

async function gridPage(page: Page) {
  await mount(
    page,
    `<style>html::-webkit-scrollbar{width:15px;background:#ddd}html::-webkit-scrollbar-thumb{background:#999}</style><div style="display:flex;flex-wrap:wrap;width:800px;padding:16px 32px">${Array.from(
      { length: 6 },
      (_, index) =>
        `<img class="tile" src="${photo(index)}" alt="Photo ${index + 1}" style="display:block;width:240px;height:160px;object-fit:cover;border-radius:12px;margin:8px">`,
    ).join("")}</div><div style="height:2000px"></div>`,
    ["lightbox/base.css", "lightbox/theme.css"],
  );
  await page.evaluate(async () => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const tiles = [...document.querySelectorAll<HTMLImageElement>(".tile")];
    const lightbox = createLightbox({ history: false, autoHide: false });
    const items = tiles.map((image) => ({
      src: image.src,
      width: 1200,
      height: 800,
      alt: image.alt,
      origin: () => image,
    }));
    Object.assign(window, { lightbox, items, tiles });
    await new Promise<void>((resolve) => {
      const stop = lightbox.on("opened", () => {
        stop();
        resolve();
      });
      lightbox.open(items, 1);
    });
  });
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().isAnimating),
    )
    .toBe(false);
}

const current = '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame';

// Starts the close and reads the photo on its first and last frames.
function closeFrames(page: Page) {
  return page.evaluate((selector) => {
    const win = window as Window;
    const box = (element: Element | null): Box | null => {
      if (!element) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    const before = box(document.querySelector(selector));
    win.closing = win.lightbox.close();
    const seek = (end: boolean) => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = end
          ? Number(animation.effect?.getComputedTiming().endTime ?? 0)
          : 0;
      }
    };
    seek(false);
    const first = box(document.querySelector(selector));
    seek(true);
    return {
      before,
      first,
      last: box(document.querySelector(selector)),
      copy: box(document.querySelector(".re-lightbox-landing")),
      tile: box(win.tiles[win.lightbox.getState().index]),
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  }, current);
}

function expectOn(actual: Box | null, expected: Box | null) {
  expect(actual).not.toBeNull();
  expect(expected).not.toBeNull();
  for (const key of ["x", "y", "width", "height"] as const)
    expect(
      Math.abs((actual as Box)[key] - (expected as Box)[key]),
      key,
    ).toBeLessThanOrEqual(1);
}

test.describe("a page with a classic scrollbar", { tag: "@desktop" }, () => {
  test("the close starts where the photo rests and lands on its tile", async ({
    page,
  }) => {
    await gridPage(page);
    const frames = await closeFrames(page);
    expectOn(frames.first, frames.before);
    expectOn(frames.last, frames.tile);
    expectOn(frames.copy, frames.tile);
    expect(frames.scrollWidth).toBe(frames.clientWidth);
  });

  test("after a mouse drag to the next photo, the close flies to that photo's tile", async ({
    page,
  }) => {
    await gridPage(page);
    const frame = await page.locator(current).boundingBox();
    if (!frame) throw new Error("Missing photo");
    const from = {
      x: frame.x + frame.width / 2,
      y: frame.y + frame.height / 2,
    };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let step = 1; step <= 10; step++) {
      await page.mouse.move(from.x - step * 40, from.y);
      await page.waitForTimeout(16);
    }
    await page.mouse.up();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const { index, isAnimating } = (window as Window).lightbox.getState();
          return { index, isAnimating };
        }),
      )
      .toEqual({ index: 2, isAnimating: false });
    await framesUntilIdle(
      page,
      'document.querySelector(".re-lightbox-viewport").scrollLeft',
    );
    const frames = await closeFrames(page);
    expectOn(frames.last, frames.tile);
    expectOn(frames.copy, frames.tile);
  });
});

for (const gutter of ["auto", "stable"])
  test(`the page does not move on open or close with scrollbar-gutter: ${gutter}`, {
    tag: "@desktop",
  }, async ({ page }) => {
    await mount(
      page,
      `<style>html{scrollbar-gutter:${gutter}}html::-webkit-scrollbar{width:15px;background:#ddd}html::-webkit-scrollbar-thumb{background:#999}</style><div style="display:flex;justify-content:space-between;padding:16px"><img class="tile" src="${photo(0)}" alt="Photo 1" style="display:block;width:240px;height:160px"><span class="end" style="width:40px;height:40px;background:#999"></span></div><div style="height:2000px"></div>`,
      ["lightbox/base.css", "lightbox/theme.css"],
    );
    const lefts = await page.evaluate(async () => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const tile = document.querySelector(".tile") as HTMLImageElement;
      const end = document.querySelector(".end") as HTMLElement;
      const lightbox = createLightbox({ history: false, autoHide: false });
      const seen = new Set<number>();
      const read = () => seen.add(end.getBoundingClientRect().left);
      read();
      let flying = true;
      const sample = () => {
        read();
        if (flying) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      await new Promise<void>((resolve) => {
        const stop = lightbox.on("opened", () => {
          stop();
          resolve();
        });
        lightbox.open([
          { src: tile.src, width: 1200, height: 800, origin: () => tile },
        ]);
        read();
      });
      await lightbox.close();
      flying = false;
      read();
      return [...seen];
    });
    expect(lefts).toHaveLength(1);
  });

test("a page wider than the window but not taller keeps its width through the close", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name === "firefox-desktop",
    "headless Firefox draws overlay scrollbars",
  );
  await mount(
    page,
    `<style>html::-webkit-scrollbar{width:15px;height:15px;background:#ddd}html::-webkit-scrollbar-thumb{background:#999}</style><div style="width:3000px;height:300px;padding:40px"><img class="tile" src="${photo(0)}" alt="Photo 1" style="display:block;width:240px;height:160px"></div>`,
    ["lightbox/base.css", "lightbox/theme.css"],
  );
  const widths = await page.evaluate(async () => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const tile = document.querySelector(".tile") as HTMLImageElement;
    const lightbox = createLightbox({ history: false, autoHide: false });
    await new Promise<void>((resolve) => {
      const stop = lightbox.on("opened", () => {
        stop();
        resolve();
      });
      lightbox.open([
        { src: tile.src, width: 1200, height: 800, origin: () => tile },
      ]);
    });
    const seen: number[] = [];
    let flying = true;
    const sample = () => {
      seen.push(document.documentElement.clientWidth);
      if (flying) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    await lightbox.close();
    flying = false;
    return {
      during: [...new Set(seen)],
      after: document.documentElement.clientWidth,
    };
  });
  expect(widths.during).toEqual([widths.after]);
});
