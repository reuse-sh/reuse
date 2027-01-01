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

// How far the current photo ends above the element under it.
const gapOver = (page: Page, under: string) =>
  page.evaluate(
    ([frame, below]) => {
      const box = (query: string) =>
        (document.querySelector(query) as Element).getBoundingClientRect();
      return Math.round(box(below).top - box(frame).bottom);
    },
    [current, under] as const,
  );

const heightOf = (page: Page) =>
  page
    .locator(current)
    .evaluate((frame) => Math.round(frame.getBoundingClientRect().height));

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

test("captionContent runs once for each photo shown, and a node or a fragment it returns again stays on the screen", async ({
  page,
}) => {
  await start(page);
  const caption = page.locator(".re-lightbox-caption");
  const open = (kind: "own" | "shared" | "fragment", count: number, at = 0) =>
    page.evaluate(
      async ([src, kind, count, at]) => {
        const win = window as Window;
        win.lightbox?.destroy();
        await win.create();
        win.calls = [];
        const shared = document.createElement("b");
        shared.textContent = "Shared";
        const fragment = document.createDocumentFragment();
        fragment.append("From a fragment");
        win.lightbox.open(
          Array.from({ length: count }, (_, index) => ({
            src,
            width: 800,
            height: 1200,
            captionContent: () => {
              win.calls.push(index);
              if (kind === "shared") return shared;
              if (kind === "fragment") return fragment;
              const node = document.createElement("b");
              node.textContent = `Photo ${index}`;
              return node;
            },
          })),
          at,
        );
      },
      [photo(1), kind, count, at] as const,
    );
  const calls = () => page.evaluate(() => (window as Window).calls);

  await open("shared", 6);
  await expect(caption).toHaveText("Shared");
  await opened(page);
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect.poll(calls).toEqual([0, 1]);
  await still(page);
  await expect(caption).toHaveText("Shared");

  await open("fragment", 1);
  await opened(page);
  await expect(caption).toHaveText("From a fragment");

  await open("own", 9, 6);
  await opened(page);
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForTimeout(200);
  expect(await calls()).toEqual([6]);
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect(caption).toHaveText("Photo 7");
  await still(page);
  expect(await calls()).toEqual([6, 7]);
});

test("a captionContent that throws on open leaves no dialog and no scroll lock, and one that throws later pages without a caption", async ({
  page,
}) => {
  await start(page);
  const left = await page.evaluate(async (src) => {
    const win = window as Window;
    await win.create();
    const before = document.documentElement.style.cssText;
    let message = "";
    try {
      win.lightbox.open([
        {
          src,
          width: 800,
          height: 1200,
          captionContent: () => {
            throw new Error("No caption");
          },
        },
      ]);
    } catch (error) {
      message = (error as Error).message;
    }
    return {
      message,
      dialogs: document.querySelectorAll("dialog").length,
      locked: document.documentElement.style.cssText !== before,
      isOpen: win.lightbox.getState().isOpen,
    };
  }, photo(1));
  expect(left).toEqual({
    message: "No caption",
    dialogs: 0,
    locked: false,
    isOpen: false,
  });

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.evaluate((src) => {
    const item = { src, width: 800, height: 1200 };
    const { lightbox } = window as Window;
    lightbox.open([
      { ...item, caption: "First" },
      {
        ...item,
        captionContent: () => {
          throw new Error("No later caption");
        },
      },
    ]);
  }, photo(1));
  await opened(page);
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect.poll(() => errors).toEqual(["No later caption"]);
  await still(page);
  await expect(page.locator(".re-lightbox-caption")).toBeHidden();
  expect(await page.locator(current).boundingBox()).toMatchObject({
    y: 0,
    height: 700,
  });
});

test("a caption filled after captionContent returned it ends below the photo", async ({
  page,
}) => {
  await start(page);
  await page.evaluate(async (src) => {
    const win = window as Window;
    await win.create();
    win.lightbox.open(
      [0, 1, 2].map((index) => ({
        src,
        width: 800,
        height: 1200,
        captionContent: () => {
          const node = document.createElement("span");
          queueMicrotask(() => {
            node.textContent = `Photo ${index}`;
          });
          return node;
        },
      })),
    );
  }, photo(1));
  await opened(page);
  for (const index of [0, 1, 2]) {
    await expect(page.locator(".re-lightbox-caption")).toHaveText(
      `Photo ${index}`,
    );
    await expect.poll(() => gapOver(page, ".re-lightbox-caption")).toBe(12);
    await page.evaluate(() => (window as Window).lightbox.next());
  }
});

test("a mouse drag past the screen's width builds and measures no caption in its moves", {
  tag: "@desktop",
}, async ({ page }) => {
  // A viewer narrower than the window, since Firefox sends no moves from outside the window.
  await page.setViewportSize({ width: 1440, height: 500 });
  await start(
    page,
    ".re-lightbox { left: 1100px !important; width: 300px !important; }",
  );
  await page.evaluate(async (src) => {
    const win = window as Window;
    win.reads = [];
    const note = (what: string) => {
      if (win.event?.type === "pointermove") win.reads.push(what);
    };
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      if (this.matches(".re-lightbox-caption")) note("rect");
      return rect.call(this);
    };
    const height = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight",
    );
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        if (this.matches(".re-lightbox-caption")) note("offsetHeight");
        return height?.get?.call(this);
      },
    });
    await win.create();
    win.lightbox.open(
      Array.from({ length: 8 }, (_, index) => ({
        src,
        width: 800,
        height: 1520,
        caption: `Photo ${index}, ${"which has more to say. ".repeat(index * 2)}`,
        captionContent:
          index % 2
            ? () => {
                note("captionContent");
                const node = document.createElement("b");
                node.textContent = `Photo ${index}`;
                return node;
              }
            : undefined,
      })),
    );
  }, photo(1));
  await opened(page);
  await page.mouse.move(1300, 250);
  await page.mouse.down();
  for (let x = 1300; x > 20; x -= 40) {
    await page.mouse.move(x, 250);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  expect(
    await page.evaluate(() => (window as Window).lightbox.getState().index),
  ).toBeGreaterThan(1);
  expect(await page.evaluate(() => (window as Window).reads)).toEqual([]);
  await still(page);
  await expect.poll(() => gapOver(page, ".re-lightbox-caption")).toBe(12);
});

test("a footer slot that hides while zoomed leaves the zoom on one course in and out", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await start(page);
  await page.evaluate(async (src) => {
    const win = window as Window;
    await win.create({
      slots: {
        footer: () => {
          const node = document.createElement("div");
          node.style.height = "150px";
          return {
            node,
            update: ({ zoom }: { zoom: { scale: number } }) => {
              node.hidden = zoom.scale > 1;
            },
          };
        },
      },
    });
    win.lightbox.open([{ src, width: 3000, height: 2000 }]);
  }, photo(1));
  await opened(page);
  await still(page);
  for (const direction of [1, -1]) {
    await sample(page);
    await page.evaluate(() => (window as Window).lightbox.toggleZoom());
    await page.waitForTimeout(900);
    const widths = (await stop(page)).map(({ width }) => width);
    expect(widths.length).toBeGreaterThan(5);
    const back = widths
      .slice(1)
      .filter((width, index) => (width - widths[index]) * direction < -1);
    expect(back).toEqual([]);
  }
});

test("a caption that grows over several frames or during the open flight never throws the photo about", async ({
  page,
}) => {
  await start(
    page,
    ".re-lightbox-caption { display: block; height: 20px; overflow: hidden; } .tall .re-lightbox-caption { height: 140px; } .eased .re-lightbox-caption { transition: height 250ms !important; }",
  );
  const open = (className: string) =>
    page.evaluate(
      async ([src, className]) => {
        const win = window as Window;
        win.lightbox?.destroy();
        await win.create({ className });
        win.lightbox.open([
          { src, width: 1200, height: 1200, caption: "Two" },
          { src, width: 1200, height: 1200, caption: "One" },
        ]);
      },
      [photo(1), className] as const,
    );
  const grow = () =>
    page.evaluate(() =>
      document.querySelector("dialog")?.classList.add("tall"),
    );
  const grown = 700 - 16 - 140 - 12;

  await open("eased");
  await opened(page);
  await still(page);
  await sample(page);
  await grow();
  await expect.poll(() => heightOf(page)).toBe(grown);
  await still(page);
  const frames = await stop(page);
  expect(Math.min(...frames.map(({ top }) => top))).toBeGreaterThan(-1);
  expect(
    Math.max(...frames.map(({ top, height }) => top + height)),
  ).toBeLessThan(700 - 16 - 20 - 12 + 1);

  await open("");
  await page.waitForTimeout(100);
  await sample(page);
  await grow();
  await expect.poll(() => heightOf(page)).toBe(grown);
  await still(page);
  const flight = await stop(page);
  expect(largestStep(flight.map(({ width }) => width))).toBeLessThan(60);
});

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

test("a photo keeps the room of its own slot when the list is reordered, grows or shrinks", async ({
  page,
}) => {
  await start(page);
  const list = (ids: string) =>
    [...ids].map((id) => ({
      id,
      src: photo(id.charCodeAt(0)),
      width: 800,
      height: 1200,
      slot: id === "b" ? 200 : 40,
    }));
  await page.evaluate(async (items) => {
    const win = window as Window;
    await win.create({ slots: { footer: win.slot } });
    win.lightbox.open(items);
  }, list("abc"));
  await opened(page);
  await page.evaluate(() => (window as Window).lightbox.next());
  await still(page);
  const height = 700 - 16 - 200 - 12;
  for (const ids of ["bac", "xabc", "b"]) {
    await page.evaluate(
      (items) => (window as Window).lightbox.setItems(items),
      list(ids),
    );
    await still(page);
    await page.waitForTimeout(100);
    expect(await page.locator(current).boundingBox(), ids).toMatchObject({
      y: 0,
      height,
    });
  }
});

test("a photo swiped in by the browser's own scrolling eases to the room of its slot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await page.evaluate(async (src) => {
    const win = window as Window;
    await win.create({ slots: { footer: win.slot } });
    win.lightbox.open([
      { src, width: 1200, height: 1800, slot: 20 },
      { src, width: 1200, height: 1800, slot: 420 },
    ]);
  }, photo(1));
  await opened(page);
  await still(page);
  await sample(page, ".re-lightbox-slide:nth-child(2) .re-lightbox-frame");
  await page.evaluate(() =>
    document
      .querySelector(".re-lightbox-viewport")
      ?.scrollTo({ left: 414, behavior: "smooth" }),
  );
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().index),
    )
    .toBe(1);
  await expect.poll(() => gapOver(page, ".slot")).toBe(12);
  await still(page);
  const widths = (await stop(page)).map(({ width }) => width);
  expect(Math.round(widths[0])).toBe(390);
  // A 2:3 photo over the 12px inset, the 420px slot and 12px.
  expect(Math.round(widths.at(-1) ?? 0)).toBe(
    Math.round(((844 - 12 - 420 - 12) * 2) / 3),
  );
  expect(largestStep(widths)).toBeLessThan(60);
});

test("an arrow key pressed on the photo brings the next one in at its final size", async ({
  page,
}) => {
  await start(page);
  await page.evaluate(async (src) => {
    const win = window as Window;
    await win.create({ slots: { footer: win.slot } });
    win.lightbox.open([
      { src, width: 1200, height: 1800 },
      { src, width: 1200, height: 1800, slot: 200 },
    ]);
  }, photo(1));
  await opened(page);
  await still(page);
  await page.locator(".re-lightbox-viewport").focus();
  await sample(page, ".re-lightbox-slide:nth-child(2) .re-lightbox-frame");
  await page.keyboard.press("ArrowRight");
  const room = page.viewportSize()?.width ?? 0;
  await expect
    .poll(async () => {
      const box = await page.locator(current).boundingBox();
      return box && Math.round(box.x + box.width / 2);
    })
    .toBe(room / 2);
  await still(page);
  const places = await stop(page);
  const widths = places
    .filter(({ left }) => left < room)
    .map(({ width }) => Math.round(width));
  expect(widths.length).toBeGreaterThan(3);
  // A 2:3 photo over the 16px inset, the 200px slot and 12px.
  expect([...new Set(widths)]).toEqual([
    Math.round(((700 - 16 - 200 - 12) * 2) / 3),
  ]);
});

test("a captionContent that throws after a swipe leaves its photo current and without a caption", async ({
  page,
}) => {
  await start(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const caption of [undefined, "First"]) {
    errors.length = 0;
    await page.evaluate(
      async ([src, caption]) => {
        const win = window as Window;
        win.lightbox?.destroy();
        await win.create();
        const item = { src, width: 800, height: 1200 };
        win.lightbox.open([
          { ...item, caption },
          {
            ...item,
            captionContent: () => {
              throw new Error("No swiped caption");
            },
          },
        ]);
      },
      [photo(1), caption] as const,
    );
    await opened(page);
    await still(page);
    await page.evaluate(() => {
      const viewport = document.querySelector(".re-lightbox-viewport");
      viewport?.scrollTo({
        left: viewport.clientWidth + 24,
        behavior: "smooth",
      });
    });
    await expect.poll(() => errors).toEqual(["No swiped caption"]);
    await still(page);
    await expect(page.locator(".re-lightbox-slide").nth(1)).toHaveAttribute(
      "aria-hidden",
      "false",
    );
    await expect(page.locator(".re-lightbox-caption")).toBeHidden();
    await expect
      .poll(() => page.locator(current).boundingBox())
      .toMatchObject({ y: 0, height: 700 });
  }
});

test("the margins of a footer slot count toward its room, and a strip a stylesheet hides takes none", async ({
  page,
}) => {
  await start(
    page,
    ".slot { margin: 20px 0; } .bare .re-lightbox-thumbnails { display: none; }",
  );
  const open = (className: string, slot?: number) =>
    page.evaluate(
      async ([src, className, slot]) => {
        const win = window as Window;
        win.lightbox?.destroy();
        await win.create({
          className,
          thumbnails: slot ? undefined : "bottom",
          slots: slot ? { footer: win.slot } : undefined,
        });
        win.lightbox.open([{ src, width: 800, height: 1200, slot }]);
      },
      [photo(1), className, slot] as const,
    );
  await open("", 80);
  await opened(page);
  await expect.poll(() => gapOver(page, ".slot")).toBe(20 + 12);
  await open("bare");
  await opened(page);
  expect(await page.locator(current).boundingBox()).toMatchObject({
    y: 0,
    height: 700,
  });
});
