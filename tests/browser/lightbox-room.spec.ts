import { expect, type Page, test } from "@playwright/test";
import { mount, photo } from "./harness";

type Item = Record<string, unknown>;
type Box = { left: number; top: number; width: number; height: number };
type Slot = (context: { document: Document }) => {
  node: HTMLElement;
  update(state: {
    index: number;
    item: { id?: string; slot?: number };
    zoom: { scale: number };
  }): void;
};

type Window = globalThis.Window &
  typeof globalThis & {
    lightbox: {
      open(items: Item[], index?: number): void;
      close(): Promise<void>;
      destroy(): void;
      next(): void;
      prev(): void;
      toggleZoom(): void;
      setItems(items: Item[]): void;
      setOptions(options: Item): void;
      getState(): {
        index: number;
        isOpen: boolean;
        isAnimating: boolean;
        zoom: { scale: number };
      };
    };
    create(options?: Item): Promise<void>;
    /** A footer slot as tall as its item's `slot`. */
    slot: Slot;
    calls: number[];
    reads: string[];
    places: Box[];
    sampling: boolean;
  };

const current = '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame';

async function start(page: Page, css = "") {
  await mount(page, css && `<style>${css}</style>`, [
    "lightbox/base.css",
    "lightbox/theme.css",
  ]);
  await page.evaluate(() => {
    const win = window as Window;
    win.calls = [];
    win.slot = ({ document }) => {
      const node = document.createElement("div");
      node.className = "slot";
      return {
        node,
        update: ({ item }) => {
          node.style.height = `${item.slot ?? 0}px`;
        },
      };
    };
    win.create = async (options) => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      win.lightbox = createLightbox({
        history: false,
        autoHide: false,
        ...options,
      }) as unknown as Window["lightbox"];
    };
  });
}

const opened = (page: Page) =>
  expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");

const still = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().isAnimating),
    )
    .toBe(false);

// Records the photo's place on every frame, from here until `stop`.
const sample = (page: Page, selector = current) =>
  page.evaluate((query) => {
    const win = window as Window;
    win.places = [];
    win.sampling = true;
    const tick = () => {
      if (!win.sampling) return;
      const box = document.querySelector(query)?.getBoundingClientRect();
      if (box) win.places.push(box.toJSON());
      requestAnimationFrame(tick);
    };
    tick();
  }, selector);

const stop = (page: Page) =>
  page.evaluate(() => {
    (window as Window).sampling = false;
    return (window as Window).places;
  });

const largestStep = (values: number[]) =>
  Math.max(
    0,
    ...values.slice(1).map((value, index) => Math.abs(value - values[index])),
  );

const file = (width: number, height: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#678"/></svg>`;

// Opens one photo without a known size whose file waits for the returned function.
async function openLate(page: Page, late: string, previewSrc?: string) {
  let release = () => {};
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/late.svg", async (route) => {
    await arrived;
    await route.fulfill({ contentType: "image/svg+xml", body: late });
  });
  await page.evaluate(async (previewSrc) => {
    const win = window as Window;
    await win.create();
    win.lightbox.open([{ src: "/late.svg", previewSrc }]);
  }, previewSrc);
  await opened(page);
  return release;
}

test("a close while a late file of another shape takes its size starts from the picture on the screen", async ({
  page,
}) => {
  await start(page);
  const release = await openLate(
    page,
    file(400, 400),
    `data:image/svg+xml,${encodeURIComponent(file(1000, 700))}`,
  );
  release();
  await page.waitForFunction(
    (query) => document.querySelector(query)?.getAnimations().length,
    current,
  );
  const [before, after] = await page.evaluate((query) => {
    const frame = document.querySelector(query) as HTMLElement;
    // The square picture stands whole in the middle of its frame.
    const side = () => {
      const { width, height } = frame.getBoundingClientRect();
      return Math.min(width, height);
    };
    const at = (time: number) => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = time;
      }
    };
    at(40);
    const before = side();
    void (window as Window).lightbox.close();
    at(0);
    return [before, side()];
  }, current);
  expect(before).toBeGreaterThan(410);
  expect(Math.abs(after - before)).toBeLessThan(1);
});

test("a late file of a tall photo grows into its window without leaving its place", async ({
  page,
}) => {
  await start(page);
  const release = await openLate(page, file(1000, 5000));
  await sample(page);
  release();
  await expect(page.locator(".re-lightbox-slide")).toHaveAttribute(
    "data-framed",
  );
  await still(page);
  await page.waitForTimeout(100);
  const frames = await stop(page);
  expect(frames.at(-1)).toMatchObject({ top: 72 });
  expect(frames.at(-1)?.height).toBeGreaterThan(4000);
  expect(largestStep(frames.map(({ top }) => top))).toBeLessThan(72);
});

test("a glide and a zoom whose clock starts after their first frame hold the old size in it", async ({
  page,
}) => {
  await start(page);
  const sizes = await page.evaluate(
    async ([src, query]) => {
      const win = window as Window;
      await win.create({ thumbnails: "bottom", thumbnailsVisible: false });
      win.lightbox.open([{ src, width: 3000, height: 2000 }]);
      await new Promise((resolve) => setTimeout(resolve, 800));
      const frame = document.querySelector(query) as HTMLElement;
      const width = () => frame.getBoundingClientRect().width;
      return [
        () => win.lightbox.setOptions({ thumbnailsVisible: true }),
        () => win.lightbox.toggleZoom(),
      ].map((act) => {
        for (const animation of frame.getAnimations()) animation.finish();
        const before = width();
        act();
        const moves = frame.getAnimations();
        for (const animation of moves) {
          animation.pause();
          animation.currentTime = -1;
        }
        return [moves.length > 0, Math.abs(width() - before) < 0.5];
      });
    },
    [photo(1), current] as const,
  );
  expect(sizes).toEqual([
    [true, true],
    [true, true],
  ]);
});

test("Ctrl and the wheel zoom while the photo glides to make room for the strip", {
  tag: "@desktop",
}, async ({ page }) => {
  await start(page);
  const scale = await page.evaluate(async (src) => {
    const win = window as Window;
    await win.create({ thumbnails: "bottom", thumbnailsVisible: false });
    win.lightbox.open([
      { src, width: 3000, height: 2000 },
      { src, width: 3000, height: 2000 },
    ]);
    await new Promise((resolve) => setTimeout(resolve, 800));
    win.lightbox.setOptions({ thumbnailsVisible: true });
    await new Promise(requestAnimationFrame);
    if (!win.lightbox.getState().isAnimating) throw new Error("No glide");
    document.querySelector(".re-lightbox-viewport")?.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: -50,
        ctrlKey: true,
        clientX: 400,
        clientY: 300,
        cancelable: true,
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 400));
    return win.lightbox.getState().zoom.scale;
  }, photo(1));
  expect(scale).toBeCloseTo(Math.exp(0.5), 2);
});
