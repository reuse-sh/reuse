import { expect, type Page, test } from "@playwright/test";
import { mount, photo } from "./harness";

type Window = globalThis.Window &
  typeof globalThis & {
    lightbox: {
      open(items: unknown[], index?: number): void;
      close(): Promise<void>;
      next(): void;
      append(items: unknown[]): void;
      setOptions(options: {
        loop?: boolean;
        thumbnailsVisible?: boolean;
      }): void;
      getState(): { index: number; count: number; isOpen: boolean };
    };
    destroyed: number;
  };

async function open(
  page: Page,
  count: number,
  index: number,
  options: Record<string, unknown> = {},
) {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(
    async ([total, start, extra]) => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const photo = (i: number) =>
        `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="hsl(${i * 47} 60% 55%)"/></svg>`)}`;
      const items = (from: number, length: number) =>
        Array.from({ length }, (_, i) => ({
          src: photo(from + i),
          width: 1200,
          height: 800,
          alt: `Photo ${from + i + 1}`,
        }));
      const lightbox = createLightbox(extra);
      Object.assign(window, { lightbox, items });
      lightbox.open(items(0, total), start);
    },
    [count, index, options] as const,
  );
  await page.waitForTimeout(400);
}

const current = (page: Page) =>
  page.locator('.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame');

test("loop pages from the last photo to the first, and turning it off disables next", async ({
  page,
}) => {
  await open(page, 3, 2, { loop: true });
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().index),
    )
    .toBe(0);
  await page.waitForTimeout(700);
  const box = await current(page).boundingBox();
  // A 1200x800 photo takes the whole width of the 1000x700 screen.
  expect(box).toMatchObject({ x: 0, width: 1000 });
  await expect(page.getByRole("button", { name: "Next image" })).toBeEnabled();
  await page.evaluate(() => (window as Window).lightbox.next());
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().index),
    )
    .toBe(2);
  await page.evaluate(() =>
    (window as Window).lightbox.setOptions({ loop: false }),
  );
  await expect(page.getByRole("button", { name: "Next image" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Previous image" }),
  ).toBeEnabled();
});

test("showing thumbnails in the open viewer makes room and keeps its current photo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 720 });
  await open(page, 5, 2, { thumbnails: "bottom", thumbnailsVisible: false });
  const dialog = page.getByRole("dialog");
  const strip = dialog.getByRole("group", { name: "Choose image" });
  const current = strip.getByRole("button", {
    name: "Show image 3",
    exact: true,
  });
  const setVisible = (visible: boolean) =>
    page.evaluate(
      (value) =>
        (window as Window).lightbox.setOptions({ thumbnailsVisible: value }),
      visible,
    );

  const photoHeight = () =>
    page
      .locator('.re-lightbox-slide[aria-hidden="false"] .re-lightbox-image')
      .evaluate((image) => image.getBoundingClientRect().height);

  await expect(strip).toHaveCount(0);
  const before = await photoHeight();
  await setVisible(true);
  await expect(dialog).toHaveAttribute("data-thumbnails", "bottom");
  await expect(current).toBeVisible();
  await expect.poll(photoHeight).toBeLessThan(before);
  await expect(current).toHaveAttribute("aria-current", "true");
  await current.focus();

  await setVisible(false);
  await expect(strip).toHaveCount(0);
  await expect.poll(photoHeight).toBe(before);
  await expect(dialog.locator(".re-lightbox-viewport")).toBeFocused();

  await setVisible(true);
  await expect(current).toBeVisible();
  expect(
    await page.evaluate(() => (window as Window).lightbox.getState().index),
  ).toBe(2);
});

test("the photo and the arrows glide to their new place when the strip shows or hides", async ({
  page,
}) => {
  await open(page, 5, 2, { thumbnails: "bottom", thumbnailsVisible: false });
  await page.addStyleTag({
    content: ".re-lightbox { --re-lightbox-zoom-duration: 1000ms; }",
  });
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(900);
  const toggle = (visible: boolean) =>
    page.evaluate(
      (value) =>
        new Promise<number[][]>((resolve) => {
          const { lightbox } = window as Window;
          const nodes = [
            '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
            ".re-lightbox-next",
          ].map((name) => document.querySelector(name) as Element);
          const read = () => {
            const [photo, arrow] = nodes.map((node) =>
              node.getBoundingClientRect(),
            );
            return [photo.height, photo.top + photo.height / 2, arrow.top];
          };
          const before = read();
          lightbox.setOptions({ thumbnailsVisible: value });
          requestAnimationFrame(() => {
            const first = read();
            setTimeout(() => resolve([before, first, read()]), 1300);
          });
        }),
      visible,
    );
  for (const visible of [true, false]) {
    const [before, first, after] = await toggle(visible);
    for (const [at, start] of before.entries()) {
      const way = after[at] - start;
      expect(Math.abs(way)).toBeGreaterThan(10);
      expect((first[at] - start) / way).toBeLessThan(0.2);
    }
  }
});

test("append keeps the current photo where it is and counts the new ones", async ({
  page,
}) => {
  await open(page, 10, 4);
  const before = await current(page).boundingBox();
  await page.evaluate(() => {
    const { lightbox, items } = window as Window & {
      items: (from: number, length: number) => unknown[];
    };
    lightbox.append(items(10, 10));
  });
  await page.waitForTimeout(100);
  expect(
    await page.evaluate(() => (window as Window).lightbox.getState()),
  ).toMatchObject({ index: 4, count: 20 });
  await expect(page.locator(".re-lightbox-counter")).toHaveText("5 / 20");
  expect(await current(page).boundingBox()).toEqual(before);
});

test("a toolbarEnd slot button shows, takes focus by Tab, hides with the controls and is destroyed once", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    Object.assign(window, { destroyed: 0 });
    const lightbox = createLightbox({
      history: false,
      slots: {
        toolbarEnd: ({ document }) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "re-lightbox-button";
          button.textContent = "S";
          button.setAttribute("aria-label", "Share");
          return {
            node: button,
            destroy: () => {
              (window as Window).destroyed++;
            },
          };
        },
      },
    });
    Object.assign(window, { lightbox });
    lightbox.open([{ src, width: 1200, height: 800 }]);
  }, photo(1));
  const share = page.getByRole("button", { name: "Share" });
  await expect(share).toBeVisible();
  await page.getByRole("button", { name: "Zoom in" }).focus();
  await page.keyboard.press("Tab");
  await expect(share).toBeFocused();
  await page.locator("dialog").evaluate((dialog) => {
    dialog.dataset.chrome = "hidden";
  });
  expect(
    await share.evaluate((button) =>
      button.checkVisibility({ opacityProperty: true }),
    ),
  ).toBe(false);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.evaluate(() => (window as Window).lightbox.open([{ src: "x" }]));
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => (window as Window).destroyed)).toBe(2);
});

test("Back closes the lightbox without leaving the page, and a close removes the entry", async ({
  page,
}) => {
  await open(page, 3, 0);
  await page.evaluate(() => Object.assign(window, { marker: true }));
  const length = await page.evaluate(() => history.length);
  const url = page.url();
  await page.goBack();
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(page.url()).toBe(url);
  await page.evaluate(() =>
    (
      window as Window & { items: (from: number, length: number) => unknown[] }
    ).lightbox.open(
      (
        window as Window & {
          items: (from: number, length: number) => unknown[];
        }
      ).items(0, 3),
    ),
  );
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  await page.getByRole("button", { name: "Close gallery" }).click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => history.length)).toBe(length);
  expect(page.url()).toBe(url);
  expect(
    await page.evaluate(
      () => "marker" in window && !history.state?.reuseLightbox,
    ),
  ).toBe(true);
});

test("close resolves after its history entry is gone, so a navigation right after it stays", async ({
  page,
}) => {
  await open(page, 3, 0);
  await page.evaluate(async () => {
    await (window as Window).lightbox.close();
    history.pushState(null, "", "/next");
  });
  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname).toBe("/next");
});

test("a viewer opened during another's close flight leaves no history entry behind", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const items = [0, 1].map(() => ({ src, width: 1200, height: 800 }));
    const a = createLightbox();
    const b = createLightbox();
    await new Promise<void>((resolve) => {
      const stop = a.on("opened", () => {
        stop();
        resolve();
      });
      a.open(items, 0);
    });
    const closing = a.close();
    b.open(items, 0);
    await closing;
    await b.close();
  }, photo(1));
  expect(
    await page.evaluate(() => JSON.stringify(history.state)),
  ).not.toContain("reuseLightbox");
});

test("a viewer destroyed under another one leaves no history entry behind", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const items = [0, 1].map(() => ({ src, width: 1200, height: 800 }));
    const a = createLightbox();
    const b = createLightbox();
    a.open(items, 0);
    b.open(items, 0);
    a.destroy();
    await b.close();
  }, photo(1));
  expect(
    await page.evaluate(() => JSON.stringify(history.state)),
  ).not.toContain("reuseLightbox");
});

test("a change listener that pages again sees each photo once", async ({
  page,
}) => {
  await open(page, 6, 0, { history: false });
  await page.waitForTimeout(500);
  const seen = await page.evaluate(async () => {
    const { lightbox } = window as Window & {
      lightbox: {
        on(type: string, listener: (event: { index: number }) => void): void;
        goTo(index: number): void;
      };
    };
    const seen: number[] = [];
    lightbox.on("change", (event) => {
      seen.push(event.index);
      if (event.index === 1) lightbox.goTo(4);
    });
    lightbox.next();
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const viewport = document.querySelector(
      ".re-lightbox-viewport",
    ) as HTMLElement;
    const slide =
      document.querySelectorAll<HTMLElement>(".re-lightbox-slide")[
        lightbox.getState().index
      ];
    return {
      seen,
      index: lightbox.getState().index,
      offset: Math.round(viewport.scrollLeft - slide.offsetLeft),
    };
  });
  expect(seen).toEqual({ seen: [1, 4], index: 4, offset: 0 });
});

test("settle comes once per move, not after opening at a later photo or during the close flight", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const frames = (count: number) =>
    page.evaluate(async (total) => {
      for (let frame = 0; frame < total; frame++)
        await new Promise(requestAnimationFrame);
    }, count);
  await page.evaluate(async (sources) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const lightbox = createLightbox({ history: false });
    const settled: string[] = [];
    lightbox.on("settle", (event) =>
      settled.push(
        `${event.index}${lightbox.getState().isClosing ? " closing" : ""}`,
      ),
    );
    Object.assign(window, { lightbox, settled });
    lightbox.open(
      sources.map((src) => ({ src, width: 1200, height: 800 })),
      2,
    );
  }, [0, 1, 2, 3, 4].map(photo));
  const settled = () =>
    page.evaluate(() => (window as Window & { settled: string[] }).settled);
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  await frames(20);
  expect(await settled()).toEqual([]);
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect.poll(settled).toEqual(["3"]);
  await frames(20);
  await page.evaluate(() => (window as Window).lightbox.close());
  await frames(5);
  expect(await settled()).toEqual(["3"]);
});

test("with two photos in a loop, previous moves the strip backward", async ({
  page,
}) => {
  await open(page, 2, 0, { loop: true });
  await page.waitForTimeout(300);
  const start = await page.evaluate(
    () => document.querySelector(".re-lightbox-viewport")?.scrollLeft ?? 0,
  );
  await page.evaluate(() =>
    (window as Window & { lightbox: { prev(): void } }).lightbox.prev(),
  );
  await page.waitForTimeout(100);
  const moving = await page.evaluate(
    () => document.querySelector(".re-lightbox-viewport")?.scrollLeft ?? 0,
  );
  expect(moving).toBeLessThan(start);
});

test("in RTL an aside keeps the arrow and the footer beside it, and the active thumbnail is centered", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(() =>
    document.documentElement.setAttribute("dir", "rtl"),
  );
  await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const lightbox = createLightbox({
      history: false,
      thumbnails: "bottom",
      slots: {
        aside: ({ document }) => ({ node: document.createElement("p") }),
      },
    });
    lightbox.open(
      Array.from({ length: 40 }, () => ({
        src,
        previewSrc: src,
        width: 1200,
        height: 800,
      })),
      25,
    );
  }, photo(3));
  await page.waitForTimeout(400);
  const aside = await page.locator(".re-lightbox-aside").boundingBox();
  const next = await page.locator(".re-lightbox-next").boundingBox();
  const footer = await page.locator(".re-lightbox-footer").boundingBox();
  const strip = await page.locator(".re-lightbox-thumbnails").boundingBox();
  const thumb = await page
    .locator('.re-lightbox-thumbnails [aria-current="true"]')
    .boundingBox();
  if (!aside || !next || !footer || !strip || !thumb)
    throw new Error("Missing part");
  const outside = (box: { x: number; width: number }) =>
    box.x + box.width <= aside.x || box.x >= aside.x + aside.width;
  expect(next.x - (aside.x + aside.width)).toBeCloseTo(16, 0);
  expect(outside(footer)).toBe(true);
  expect(
    Math.abs(thumb.x + thumb.width / 2 - (strip.x + strip.width / 2)),
  ).toBeLessThan(2);
});

for (const dir of ["ltr", "rtl"])
  test(`a browser without the :dir() selector opens the photo beside ${dir} side thumbnails`, async ({
    page,
  }) => {
    await page.addInitScript((direction) => {
      // Chrome before 120 and Safari before 16.4 throw for :dir().
      const matches = Element.prototype.matches;
      Object.assign(Element.prototype, {
        matches(this: Element, selector: string) {
          if (selector.includes(":dir("))
            throw new DOMException("Not a valid selector", "SyntaxError");
          return matches.call(this, selector);
        },
      });
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.dir = direction;
      });
    }, dir);
    await open(page, 3, 0, { thumbnails: "side" });
    await page.waitForTimeout(300);
    const box = await current(page).boundingBox();
    const strip = await page
      .getByRole("group", { name: "Choose image" })
      .boundingBox();
    if (!box || !strip) throw new Error("Missing photo or thumbnails");
    expect(strip.x > 500).toBe(dir === "ltr");
    if (dir === "ltr") expect(box.x + box.width).toBeLessThanOrEqual(strip.x);
    else expect(box.x).toBeGreaterThanOrEqual(strip.x + strip.width);
  });

test("inside a frame the lightbox leaves the page's history alone unless history is set", async ({
  page,
}) => {
  await mount(page, '<iframe srcdoc="<body></body>"></iframe>');
  const frame = page.frames()[1];
  const result = await frame.evaluate(async (src) => {
    const { createLightbox } = await import(
      "http://reuse.test/modules/lightbox/browser/lightbox.js"
    );
    const length = history.length;
    const lightbox = createLightbox();
    lightbox.open([{ src, width: 1200, height: 800 }]);
    const opened = history.length;
    await lightbox.close();
    return { length, opened };
  }, photo(1));
  expect(result.opened).toBe(result.length);
});

test("--re-lightbox-padding sets the space around the fitted photo, 32px without it", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css"]);
  await page.addStyleTag({
    content: ".re-lightbox{--re-lightbox-padding:100px}",
  });
  await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    createLightbox({ history: false }).open([
      { src, width: 1200, height: 800 },
    ]);
  }, photo(1));
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  expect(Math.round((await current(page).boundingBox())?.height ?? 0)).toBe(
    700 - 2 * 100,
  );
  await page.evaluate(() =>
    document.querySelector("style:last-of-type")?.remove(),
  );
  await page.setViewportSize({ width: 1000, height: 701 });
  await expect
    .poll(async () =>
      Math.round((await current(page).boundingBox())?.height ?? 0),
    )
    .toBe(((1000 - 2 * 32) * 800) / 1200);
});

for (const [padding, height] of [
  ["2rem", ((1000 - 2 * 32) * 800) / 1200],
  ["calc(50px + 2rem)", 700 - 2 * 82],
] as const)
  test(`--re-lightbox-padding: ${padding} is read as the length it computes to`, async ({
    page,
  }) => {
    await mount(page, "", ["lightbox/base.css"]);
    await page.addStyleTag({
      content: `.re-lightbox{--re-lightbox-padding:${padding}}`,
    });
    await page.evaluate(async (src) => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      createLightbox({ history: false }).open([
        { src, width: 1200, height: 800 },
      ]);
    }, photo(1));
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    expect(Math.round((await current(page).boundingBox())?.height ?? 0)).toBe(
      height,
    );
  });

// From the bottom up: the 16px inset, the strip's 44px thumbnails in 5px paddings, 10px, the 20px
// line of the caption, and 12px under the photo.
for (const [layout, options, height, strip] of [
  ["a caption under the photo", {}, 800 - 16 - 20 - 12, 0],
  [
    "the bottom strip",
    { thumbnails: "bottom" },
    800 - 16 - 54 - 10 - 20 - 12,
    16 + 54 + 12,
  ],
  ["a side caption", { caption: "side" }, 800, 0],
] as const)
  test(`theme.css fits a portrait photo above the room ${layout} keeps`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
    await page.evaluate(
      async ([src, options]) => {
        const { createLightbox } = await import("/modules/lightbox/index.js");
        createLightbox({ history: false, ...options }).open(
          [1, 2].map((n) => ({
            src,
            width: 800,
            height: 1200,
            caption: `${n}`,
          })),
        );
      },
      [photo(1), options] as const,
    );
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    await expect
      .poll(async () =>
        Math.round((await current(page).boundingBox())?.height ?? 0),
      )
      .toBe(height);
    const arrow = await page.locator(".re-lightbox-next").boundingBox();
    expect(Math.round((arrow?.y ?? 0) + (arrow?.height ?? 0) / 2)).toBe(
      (800 - strip) / 2,
    );
  });

test("theme.css gives a photo without a caption or thumbnails the whole screen, and one smaller than it its own pixels", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const lightbox = createLightbox({ history: false });
    Object.assign(window, { lightbox });
    lightbox.open(
      [
        [800, 1200],
        [600, 400],
      ].map(([width, height]) => ({ src, width, height })),
    );
  }, photo(1));
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  const size = async () => {
    const box = await current(page).boundingBox();
    return [Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)];
  };
  expect(await size()).toEqual([533, 800]);
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect.poll(size).toEqual([600, 400]);
});

const LONG =
  "A caption that takes several lines, with the place, the date, the lens and the story of how the picture was made. ".repeat(
    3,
  );

// Pages through a photo with a caption, one without and one with a long caption, and records where
// each photo stood on every frame it was on the screen.
async function pageThroughCaptions(
  page: Page,
  drawn: "caption" | "captionContent" | "slot",
) {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(
    async ([src, drawn, long]) => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const notes = ["One line", undefined, long];
      const lightbox = createLightbox({
        history: false,
        autoHide: false,
        slots:
          drawn === "slot"
            ? {
                footer: ({ document }) => {
                  const node = document.createElement("p");
                  node.className = "notes";
                  node.style.cssText =
                    "margin:0;max-width:60ch;line-height:20px";
                  return {
                    node,
                    update: ({ index }) => {
                      node.textContent = notes[index] ?? "";
                      node.hidden = !notes[index];
                    },
                  };
                },
              }
            : {},
      });
      Object.assign(window, { lightbox });
      lightbox.open(
        notes.map((caption) => ({
          src,
          width: 800,
          height: 1200,
          caption: drawn === "caption" ? caption : undefined,
          captionContent:
            drawn === "captionContent" && caption
              ? () => {
                  const node = document.createElement("span");
                  node.textContent = caption;
                  return node;
                }
              : undefined,
        })),
      );
    },
    [photo(1), drawn, LONG] as const,
  );
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  return page.evaluate(async () => {
    const { lightbox } = window as Window;
    const seen = new Map<number, Set<string>>();
    for (const target of [1, 2]) {
      lightbox.next();
      const start = performance.now();
      while (performance.now() - start < 900) {
        for (const [index, slide] of [
          ...document.querySelectorAll(".re-lightbox-slide"),
        ].entries()) {
          const box = slide
            .querySelector(".re-lightbox-frame")
            ?.getBoundingClientRect();
          if (!box || box.right <= 0 || box.left >= innerWidth) continue;
          const sizes = seen.get(index) ?? new Set();
          seen.set(
            index,
            sizes.add(`${Math.round(box.height)} from ${Math.round(box.top)}`),
          );
        }
        await new Promise(requestAnimationFrame);
      }
      if (lightbox.getState().index !== target) throw new Error("Not paged");
    }
    return [0, 1, 2].map((index) => [...(seen.get(index) ?? [])]);
  });
}

for (const drawn of ["caption", "captionContent", "slot"] as const)
  test(`each photo keeps room for its own ${drawn} only, and no photo changes size while paging`, async ({
    page,
  }) => {
    const [short, none, long] = await pageThroughCaptions(page, drawn);
    // One 20px line over the 16px inset, and 12px under the photo.
    expect(short).toEqual([`${700 - 16 - 20 - 12} from 0`]);
    expect(none).toEqual(["700 from 0"]);
    const text = await page
      .locator(drawn === "slot" ? ".notes" : ".re-lightbox-caption")
      .boundingBox();
    expect(text?.height).toBeGreaterThan(40);
    expect(long).toEqual([`${Math.round((text?.y ?? 0) - 12)} from 0`]);
  });

test("a caption that grows on its own pushes the photo up instead of covering it", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    createLightbox({ history: false, autoHide: false }).open([
      { src, width: 800, height: 1200, caption: "One line" },
    ]);
  }, photo(1));
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  await page.addStyleTag({
    content: ".re-lightbox-caption { line-height: 90px !important; }",
  });
  await expect
    .poll(async () => (await current(page).boundingBox())?.height)
    .toBe(700 - 16 - 90 - 12);
});

test("photos as wide as the screen stay 24px apart while paging", async ({
  page,
}) => {
  await open(page, 3, 0);
  const gaps = await page.evaluate(async () => {
    const [first, second] = document.querySelectorAll(".re-lightbox-frame");
    const seen: number[] = [];
    (window as Window).lightbox.next();
    const start = performance.now();
    while (performance.now() - start < 800) {
      const left = first.getBoundingClientRect();
      const right = second.getBoundingClientRect();
      if (left.right > 0 && right.left < innerWidth)
        seen.push(Math.round(right.left - left.right));
      await new Promise(requestAnimationFrame);
    }
    return [...new Set(seen)];
  });
  expect(gaps).toEqual([24]);
});

test("an item type of your own comes back as state.item, the object passed in", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const result = await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    type Photo = { id: string; src: string; width: number; height: number };
    const photos: Photo[] = [
      { id: "first", src, width: 1200, height: 800 },
      { id: "second", src, width: 1200, height: 800 },
    ];
    const lightbox = createLightbox<Photo>({ history: false });
    lightbox.open(photos, 1);
    const { item, canPrev, canNext } = lightbox.getState();
    return { id: item?.id, same: item === photos[1], canPrev, canNext };
  }, photo(1));
  expect(result).toEqual({
    id: "second",
    same: true,
    canPrev: true,
    canNext: false,
  });
});

test("a slot draws the built-in icons, or the ones the icons option gives", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const icons = await page.evaluate(async () => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const drawn: string[] = [];
    const lightbox = createLightbox({
      history: false,
      icons: {
        next: () => document.createTextNode("Next!"),
        slideshowPause: () => document.createTextNode("Pause!"),
      },
      slots: {
        toolbarEnd: ({ icon }) => {
          const node = document.createElement("span");
          for (const name of [
            "previous",
            "next",
            "zoomOut",
            "fullscreenExit",
            "slideshowPause",
          ] as const) {
            const shown = icon(name);
            drawn.push(
              shown instanceof SVGElement
                ? String(shown.querySelector("path")?.getAttribute("d"))
                : String(shown.textContent),
            );
            node.append(shown);
          }
          return { node };
        },
      },
    });
    lightbox.open([
      {
        src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
        width: 10,
        height: 10,
      },
    ]);
    return drawn;
  });
  expect(icons).toEqual([
    "m15 18-6-6 6-6",
    "Next!",
    "M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0M21 21l-4.35-4.35",
    "M13 4L13 7.00002C13 8.88563 13.0001 9.82843 13.5858 10.4142C14.1716 11 15.1144 11 17 11L20 11",
    "Pause!",
  ]);
});

test("a slot's icon() keeps a given first-state icon and points given arrows the reading way", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
  });
  const drawn = await page.evaluate(async () => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const svg = (label: string) => {
      const node = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg",
      );
      node.dataset.own = label;
      return node;
    };
    let zoomOut: Node | undefined;
    let previous: Node | undefined;
    const lightbox = createLightbox({
      history: false,
      icons: { zoom: () => svg("zoom"), previous: () => svg("previous") },
      slots: {
        footer: ({ icon }) => {
          zoomOut = icon("zoomOut");
          previous = icon("previous");
          const node = document.createElement("div");
          node.append(previous);
          return { node };
        },
      },
    });
    lightbox.open([
      {
        src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
        width: 10,
        height: 10,
      },
    ]);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return {
      zoomOut: (zoomOut as SVGElement).dataset.own,
      previousScale: getComputedStyle(previous as Element).scale,
    };
  });
  expect(drawn).toEqual({ zoomOut: "zoom", previousScale: "-1 1" });
});
