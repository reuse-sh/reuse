import { expect, type Page, test } from "@playwright/test";
import {
  dragAlong,
  mount,
  photo,
  pull,
  swipe,
  synthesizeTouches,
  tap,
  traceStyleRecalcs,
} from "./harness";

type Lightbox = {
  close(): Promise<void>;
  getState(): {
    index: number;
    isOpen: boolean;
    isClosing: boolean;
    chrome: string;
    zoom: { scale: number };
  };
  on(type: string, listener: () => void): () => void;
};
type Window = globalThis.Window &
  typeof globalThis & { lightbox: Lightbox; settles: number };

async function open(
  page: Page,
  options: Record<string, unknown> & { count?: number } = {},
) {
  await mount(page, "", ["lightbox/base.css"]);
  await openMounted(page, options);
}

async function openMounted(
  page: Page,
  { count = 6, ...options }: Record<string, unknown> & { count?: number } = {},
) {
  await page.evaluate(
    async ([sources, extra]) => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const lightbox = createLightbox({ history: false, ...extra });
      Object.assign(window, { lightbox, settles: 0 });
      lightbox.on("settle", () => {
        (window as Window).settles++;
      });
      lightbox.open(
        sources.map((src, index) => ({
          src,
          width: 1200,
          height: 800,
          alt: `Photo ${index + 1}`,
        })),
        0,
      );
    },
    [
      Array.from({ length: count }, (_, index) => photo(index)),
      options,
    ] as const,
  );
}

const state = (page: Page) =>
  page.evaluate(() => (window as Window).lightbox.getState());
const chrome = (page: Page) =>
  page.locator("dialog").getAttribute("data-chrome");
const opacity = (page: Page, selector: string) =>
  page.evaluate(
    (query) =>
      Number(
        getComputedStyle(document.querySelector(query) as Element).opacity,
      ),
    selector,
  );

test.describe("lightbox controls with a mouse and keys", () => {
  test("a still mouse hides the controls after 2500ms, and only a move past 24px shows them", async ({
    page,
  }) => {
    await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
    await page.mouse.move(490, 350);
    await page.mouse.move(500, 350);
    await openMounted(page);
    const hiddenAfter = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const start = performance.now();
          const dialog = document.querySelector("dialog") as HTMLElement;
          new MutationObserver(() => {
            if (dialog.dataset.chrome === "hidden")
              resolve(performance.now() - start);
          }).observe(dialog, { attributes: true });
        }),
    );
    expect(hiddenAfter).toBeGreaterThan(2300);
    expect(hiddenAfter).toBeLessThan(3000);
    await page.mouse.move(520, 350);
    await page.waitForTimeout(100);
    expect(await chrome(page)).toBe("hidden");
    await page.mouse.move(530, 350);
    await expect(page.locator("dialog")).toHaveAttribute(
      "data-chrome",
      "shown",
    );
  });

  test("a control under the mouse keeps the controls up", async ({ page }) => {
    await open(page);
    const box = await page
      .getByRole("button", { name: "Close gallery" })
      .boundingBox();
    if (!box) throw new Error("Missing close button");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(3200);
    expect(await chrome(page)).toBe("shown");
  });

  test("hidden controls hide a disabled arrow too", async ({ page }) => {
    await open(page, { autoHide: 50 });
    await expect(page.locator("dialog")).toHaveAttribute(
      "data-chrome",
      "hidden",
    );
    await expect.poll(() => opacity(page, ".re-lightbox-prev")).toBe(0);
  });

  test("the controls fade in 160ms after the photo starts and are gone before it lands on close", async ({
    page,
  }) => {
    await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
    const samples = await page.evaluate(
      async ([source]) => {
        const { createLightbox } = await import("/modules/lightbox/index.js");
        const lightbox = createLightbox({ history: false });
        const read = () =>
          Number(
            getComputedStyle(
              document.querySelector(".re-lightbox-toolbar") as Element,
            ).opacity,
          );
        const record = (until: Promise<unknown> | number) =>
          new Promise<{ time: number; opacity: number }[]>((resolve) => {
            const start = performance.now();
            const out: { time: number; opacity: number }[] = [];
            let done = false;
            if (typeof until !== "number")
              void until.then(() => {
                done = true;
              });
            const tick = () => {
              const time = performance.now() - start;
              if (!done) out.push({ time, opacity: read() });
              if (done || (typeof until === "number" && time > until))
                resolve(out);
              else requestAnimationFrame(tick);
            };
            tick();
          });
        lightbox.open([{ src: source, width: 1200, height: 800 }]);
        const opening = await record(700);
        const closing = record(lightbox.close());
        return { opening, closing: await closing };
      },
      [photo(1)] as const,
    );
    expect(
      samples.opening.filter(
        (sample) => sample.time < 150 && sample.opacity > 0,
      ),
    ).toEqual([]);
    expect(samples.opening.at(-1)?.opacity).toBe(1);
    const gone = samples.closing.find((sample) => sample.opacity === 0);
    const landed = samples.closing.at(-1)?.time ?? 0;
    expect(gone?.time).toBeLessThan(220);
    expect(landed).toBeGreaterThan(250);
  });

  test("ArrowLeft pages forward on a right-to-left page", async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    await page.keyboard.press("ArrowLeft");
    await expect.poll(async () => (await state(page)).index).toBe(1);
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await state(page)).index).toBe(0);
  });

  test("a right-to-left page keeps each number of the counter in reading order", async ({
    page,
  }) => {
    await open(page, { count: 12 });
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    const cells = page.locator(
      ".re-lightbox-counter-number:last-child .re-lightbox-counter-cell",
    );
    const [one, two] = await Promise.all([
      cells.nth(0).boundingBox(),
      cells.nth(1).boundingBox(),
    ]);
    expect(await cells.allTextContents()).toEqual(["1", "2"]);
    expect(one && two && one.x < two.x).toBe(true);
  });

  for (const ease of ["bounce", "ease, linear"])
    test(`a theme easing the browser rejects (${ease}) still lets the viewer close`, async ({
      page,
    }) => {
      await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
      await page.addStyleTag({
        content: `.re-lightbox { --re-lightbox-ease: ${ease}; }`,
      });
      await openMounted(page);
      await page.evaluate(() => (window as Window).lightbox.close());
      await expect(page.locator("dialog")).toHaveCount(0);
    });

  test("three quick ArrowRight presses travel three photos in one direction", async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(500);
    const positions = page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const viewport = document.querySelector(
            ".re-lightbox-viewport",
          ) as HTMLElement;
          const out: number[] = [];
          const start = performance.now();
          const tick = () => {
            out.push(Math.abs(viewport.scrollLeft));
            if (performance.now() - start < 1400) requestAnimationFrame(tick);
            else resolve(out);
          };
          tick();
        }),
    );
    for (let press = 0; press < 3; press++) {
      await page.keyboard.press("ArrowRight");
      expect(await page.locator(".re-lightbox-counter").textContent()).toBe(
        `${press + 2} / 6`,
      );
      await page.waitForTimeout(80);
    }
    const strip = await positions;
    expect((await state(page)).index).toBe(3);
    // Each step is the 1000px screen and the 24px between two photos.
    expect(strip.at(-1)).toBe(3 * (1000 + 24));
    expect(
      strip.filter((left, i) => i > 0 && left < strip[i - 1] - 0.5),
    ).toEqual([]);
  });

  test("one photo opens without arrows, counter or paging", async ({
    page,
  }) => {
    await open(page, { count: 1 });
    await expect(
      page.getByRole("button", { name: "Previous image" }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Next image" })).toHaveCount(
      0,
    );
    await expect(page.locator(".re-lightbox-counter")).toBeHidden();
    await page.keyboard.press("ArrowRight");
    expect((await state(page)).index).toBe(0);
  });

  test("reduced motion fades the photo in place on open and close", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
    const boxes = await page.evaluate(
      async ([source]) => {
        const { createLightbox } = await import("/modules/lightbox/index.js");
        const lightbox = createLightbox({ history: false });
        const tile = document.createElement("img");
        tile.src = source;
        tile.style.cssText = "width:120px;height:80px;margin:20px";
        document.body.append(tile);
        const out = new Set<string>();
        let running = true;
        const tick = () => {
          const frame = document.querySelector(".re-lightbox-frame");
          if (frame) {
            const box = frame.getBoundingClientRect();
            out.add(
              [box.x, box.y, box.width, box.height].map(Math.round).join(),
            );
          }
          if (running) requestAnimationFrame(tick);
        };
        lightbox.open([
          { src: source, width: 1200, height: 800, origin: tile },
        ]);
        tick();
        await new Promise((resolve) => setTimeout(resolve, 400));
        await lightbox.close();
        running = false;
        return [...out];
      },
      [photo(2)] as const,
    );
    expect(boxes).toHaveLength(1);
  });
});

// The harness page has no viewport meta, so a phone lays it out 980px wide; read the photo's place.
async function photoCenter(page: Page) {
  const box = await page
    .locator('.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame')
    .boundingBox();
  if (!box) throw new Error("Missing photo");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe("lightbox dismiss and taps", { tag: "@touch" }, () => {
  const center = { x: 195, y: 422 };

  test("a quick 60px flick down closes", async ({ page }) => {
    await open(page);
    await page.waitForTimeout(500);
    await swipe(page, center, { x: 195, y: 482 }, { speed: 0.8 });
    await expect.poll(async () => (await state(page)).isOpen).toBe(false);
  });

  test("a close during a held dismiss drag ignores the finger that lifts after it", async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(500);
    await synthesizeTouches(page, "start", [center]);
    for (let step = 1; step <= 5; step++)
      await synthesizeTouches(page, "move", [{ x: 195, y: 422 + step * 10 }]);
    await expect(page.locator("dialog")).toHaveAttribute(
      "data-phase",
      "dragging",
    );
    await page.evaluate(() => {
      const dialog = document.querySelector("dialog") as HTMLElement;
      const phases: string[] = [];
      Object.assign(window, { phases });
      new MutationObserver((records) => {
        for (const _ of records) phases.push(dialog.dataset.phase ?? "");
      }).observe(dialog, { attributeFilter: ["data-phase"] });
      void (window as Window).lightbox.close();
    });
    // Stamped 300ms later, the lift carries no speed that would close by itself.
    await synthesizeTouches(
      page,
      "end",
      [{ x: 195, y: 472 }],
      0,
      Date.now() + 300,
    );
    await page.waitForTimeout(100);
    expect(
      await page.evaluate(
        () => (window as unknown as { phases: string[] }).phases,
      ),
    ).toEqual(["closing"]);
  });

  test("a second finger during a dismiss drag leaves the photo and the backdrop where they are", async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(500);
    await synthesizeTouches(page, "start", [{ x: 195, y: 300 }]);
    for (let step = 1; step <= 10; step++)
      await synthesizeTouches(page, "move", [{ x: 195, y: 300 + step * 10 }]);
    const read = () =>
      page.evaluate(() => ({
        top: (
          document.querySelector(
            '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
          ) as Element
        ).getBoundingClientRect().top,
        backdrop: Number(
          getComputedStyle(
            document.querySelector(".re-lightbox-backdrop") as Element,
          ).opacity,
        ),
      }));
    const before = await read();
    await synthesizeTouches(page, "start", [{ x: 275, y: 400 }], 1);
    const after = await read();
    await synthesizeTouches(page, "end", [{ x: 275, y: 400 }], 1);
    await synthesizeTouches(page, "end", [{ x: 195, y: 400 }]);
    expect(Math.abs(after.top - before.top)).toBeLessThan(2);
    expect(Math.abs(after.backdrop - before.backdrop)).toBeLessThan(0.02);
  });

  test("a slow 30px drag puts the photo back", async ({ page }) => {
    await open(page);
    await page.waitForTimeout(500);
    const before = await page
      .locator('.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame')
      .boundingBox();
    await swipe(page, center, { x: 195, y: 452 }, { speed: 0.05 });
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    expect((await state(page)).isOpen).toBe(true);
    const after = await page
      .locator('.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame')
      .boundingBox();
    expect(after).toEqual(before);
    expect(await opacity(page, ".re-lightbox-backdrop")).toBe(1);
    expect(await opacity(page, ".re-lightbox-toolbar")).toBe(1);
  });

  test("a 150px drag up closes", async ({ page }) => {
    await open(page);
    await page.waitForTimeout(500);
    await swipe(page, center, { x: 195, y: 272 }, { speed: 0.3 });
    await expect.poll(async () => (await state(page)).isOpen).toBe(false);
  });

  test("a cancelled pointer never closes, even 300px down", async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(500);
    await swipe(
      page,
      { x: 195, y: 300 },
      { x: 195, y: 600 },
      { speed: 0.8, cancel: true },
    );
    await page.waitForTimeout(700);
    expect((await state(page)).isOpen).toBe(true);
  });

  test("a quarter of the way down the backdrop is at 0.75 and the controls at 0.5, with no settle while held", async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(500);
    const half = await page.evaluate(
      () =>
        (document.querySelector(".re-lightbox-viewport") as HTMLElement)
          .clientHeight / 2,
    );
    const drag = swipe(
      page,
      center,
      { x: center.x, y: center.y + half / 4 },
      { speed: 0.6, hold: 1500 },
    );
    await expect
      .poll(() => opacity(page, ".re-lightbox-backdrop"))
      .toBeCloseTo(0.75, 2);
    expect(await opacity(page, ".re-lightbox-toolbar")).toBeCloseTo(0.5, 2);
    const settles = await page.evaluate(() => (window as Window).settles);
    await drag;
    expect(settles).toBe(0);
  });

  test("a single tap hides the controls after 300ms and a second tap brings them back", async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(500);
    const hiddenAfter = page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const start = performance.now();
          const dialog = document.querySelector("dialog") as HTMLElement;
          new MutationObserver(() => {
            if (dialog.dataset.chrome === "hidden")
              resolve(performance.now() - start);
          }).observe(dialog, { attributes: true });
        }),
    );
    const target = await photoCenter(page);
    await tap(page, target);
    expect(await hiddenAfter).toBeGreaterThan(250);
    await page.waitForTimeout(100);
    await tap(page, target);
    await expect(page.locator("dialog")).toHaveAttribute(
      "data-chrome",
      "shown",
    );
  });

  test("a double tap zooms and does not toggle the controls", async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(500);
    const target = await photoCenter(page);
    await tap(page, target, { count: 2 });
    await expect
      .poll(async () => (await state(page)).zoom.scale)
      .toBeGreaterThan(1);
    await page.waitForTimeout(500);
    expect(await chrome(page)).toBe("hidden");
    await tap(page, target, { count: 2 });
    await expect.poll(async () => (await state(page)).zoom.scale).toBe(1);
    await page.waitForTimeout(500);
    expect(await chrome(page)).toBe("shown");
  });

  test("a tap beside the photo closes at once", async ({ page }) => {
    await open(page);
    await page.waitForTimeout(500);
    const target = await photoCenter(page);
    await tap(page, { x: target.x, y: 60 });
    expect((await state(page)).isClosing).toBe(true);
  });
});

// Only touchscreen.tap sends trusted taps in every engine, and only those are followed by a click.
test.describe("lightbox closed by a tap over the page", {
  tag: "@desktop",
}, () => {
  test.use({ hasTouch: true });
  const beside = { x: 60, y: 700 };

  const tile = (id: string, index: number) =>
    `<a id="${id}" href="${photo(index)}"><img src="${photo(index)}" alt=""></a>`;

  // The element in `under` fills the page below the first tile, so it lies under every tap.
  async function openOver(page: Page, under: string) {
    await mount(
      page,
      `<style>.re-lightbox{--re-lightbox-close-duration:1s}a{display:block;height:900px}#first{height:100px}img{width:100%;height:100%}</style>${tile("first", 0)}${under}`,
      ["lightbox/base.css"],
    );
    await page.evaluate(async () => {
      const { bindLightboxGallery, createLightbox } = await import(
        "/modules/lightbox/index.js"
      );
      const lightbox = createLightbox({ history: false });
      const clicks: string[] = [];
      Object.assign(window, { lightbox, clicks });
      bindLightboxGallery(document.body, lightbox);
      document.getElementById("first")?.click();
      for (const type of ["mousedown", "click"])
        document.addEventListener(
          type,
          (event) => {
            const target = event.target as Element;
            if (!target.closest("dialog"))
              clicks.push(`${type} ${target.closest("a")?.id}`);
          },
          true,
        );
    });
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  }
  const clicks = (page: Page) =>
    page.evaluate(() => (window as unknown as { clicks: string[] }).clicks);
  const secondTile = tile("second", 1);
  const link = '<a id="link" href="#followed">A link</a>';

  for (const [name, under] of [
    ["another photo", secondTile],
    ["a link", link],
  ])
    test(`a tap beside the photo does not click ${name} under it`, async ({
      page,
    }) => {
      await openOver(page, under);
      await page.touchscreen.tap(beside.x, beside.y);
      await expect(page.locator("dialog")).toHaveCount(0);
      expect(await clicks(page)).toEqual([]);
      expect(new URL(page.url()).hash).toBe("");
    });

  test("a tap whose beforeclose destroys the viewer does not click the link under it", async ({
    page,
  }) => {
    await openOver(page, link);
    await page.evaluate(() => {
      const { lightbox } = window as unknown as {
        lightbox: Lightbox & { destroy(): void };
      };
      lightbox.on("beforeclose", () => lightbox.destroy());
    });
    await page.touchscreen.tap(beside.x, beside.y);
    await expect(page.locator("dialog")).toHaveCount(0);
    await page.waitForTimeout(100);
    expect(await clicks(page)).toEqual([]);
  });

  test("a tap on content that stops its touchend does not click the link under it", async ({
    page,
  }) => {
    await openOver(page, link);
    await page.evaluate(() => {
      for (const slide of document.querySelectorAll(".re-lightbox-slide"))
        slide.addEventListener("touchend", (event) => event.stopPropagation());
    });
    await page.touchscreen.tap(beside.x, beside.y);
    await expect(page.locator("dialog")).toHaveCount(0);
    expect(await clicks(page)).toEqual([]);
  });

  test("a second tap during the close flight clicks the photo under it", async ({
    page,
  }) => {
    await openOver(page, secondTile);
    await page.touchscreen.tap(beside.x, beside.y);
    await expect(page.locator("dialog")).toHaveAttribute(
      "data-phase",
      "closing",
    );
    expect(await clicks(page)).toEqual([]);
    await page.touchscreen.tap(beside.x, beside.y);
    await expect.poll(async () => (await state(page)).index).toBe(1);
    expect(await clicks(page)).toEqual(["mousedown second", "click second"]);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  });
});

test.describe("lightbox dismiss by the hand's movement", {
  tag: ["@desktop", "@touch"],
}, () => {
  for (const [name, legs, hold, closes] of [
    ["a 60px swipe that stops 90ms before the release", [[60, 200]], 90, true],
    [
      "a 100px swipe that stops 60ms before the release",
      [[100, 100]],
      60,
      true,
    ],
    ["a 119px swipe released as it stops", [[119, 200]], 0, true],
    ["a 150px pull held for 300ms", [[150, 600]], 300, true],
    [
      "a 160px pull after a 5px tremble",
      [
        [160, 500],
        [155, 100],
      ],
      30,
      true,
    ],
    ["a 100px pull over 500ms", [[100, 500]], 0, true],
    ["a 100px swipe held for 300ms", [[100, 100]], 300, true],
    ["a 30px flick", [[30, 100]], 0, true],
    ["a 40px swipe held for 300ms", [[40, 100]], 300, false],
    [
      "a 250px swipe that recoils 40px",
      [
        [250, 200],
        [210, 80],
      ],
      0,
      true,
    ],
    [
      "a 100px swipe taken back to 40px",
      [
        [100, 120],
        [40, 100],
      ],
      60,
      false,
    ],
    [
      "a 200px pull taken back to 80px",
      [
        [200, 200],
        [80, 150],
      ],
      0,
      false,
    ],
    [
      "a 60px pull taken back 3px past the start",
      [
        [60, 300],
        [-3, 150],
      ],
      60,
      false,
    ],
    ["a 15px twitch", [[15, 40]], 0, false],
    [
      "a 160px jerk taken back to 30px at once",
      [
        [8, 50],
        [160, 33],
        [46, 33],
        [30, 17],
      ],
      175,
      false,
    ],
    [
      "a 160px pull taken back to 30px and then flicked out",
      [
        [160, 300],
        [30, 200],
        [110, 100],
      ],
      30,
      true,
    ],
  ] as const)
    test(`${name} ${closes ? "closes" : "returns the photo"}`, async ({
      page,
    }, info) => {
      await open(page);
      const dialog = page.locator("dialog");
      await expect(dialog).toHaveAttribute("data-phase", "open");
      const from = await photoCenter(page);
      const direction = info.project.use.hasTouch ? 1 : -1;
      await pull(
        page,
        from,
        legs.map(([offset, time]) => [offset * direction, time] as const),
        hold,
      );
      if (closes) await expect(dialog).toHaveCount(0);
      else {
        await expect(dialog).toHaveAttribute("data-phase", "open");
        expect((await photoCenter(page)).y).toBeCloseTo(from.y, 0);
      }
    });
});

test.describe("lightbox drags that change direction", {
  tag: ["@desktop", "@touch"],
}, () => {
  // Offsets from the start of the press.
  for (const [name, path, ends] of [
    [
      "a drag that starts 12px sideways and goes down",
      [
        [-12, 1],
        [-15, 150],
      ],
      "closed",
    ],
    ["a sideways swipe that slopes down", [[-220, 120]], "paged"],
    [
      "a sideways swipe that starts with a hook down",
      [
        [-11, 2],
        [-16, 14],
        [-220, 40],
      ],
      "paged",
    ],
  ] as const)
    test(`${name} ends ${ends}`, async ({ page, hasTouch, browserName }) => {
      test.skip(
        ends === "paged" && hasTouch && browserName !== "chromium",
        "Only a trusted touch scrolls the strip.",
      );
      await open(page);
      const dialog = page.locator("dialog");
      await expect(dialog).toHaveAttribute("data-phase", "open");
      const from = await photoCenter(page);
      const points = [[0, 0], ...path].map(([x, y]) => ({
        x: from.x + x,
        y: from.y + y,
      }));
      await dragAlong(page, points, 180);
      if (ends === "closed") await expect(dialog).toHaveCount(0);
      else {
        await expect.poll(async () => (await state(page)).index).toBe(1);
        expect((await state(page)).isClosing).toBe(false);
      }
    });
});

test.describe("lightbox dismiss with a mouse", { tag: "@desktop" }, () => {
  test("a drag that turns down after 6px sideways carries the photo straight down and puts it back in place", async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 6, from.y);
    await page.mouse.move(from.x - 10, from.y + 40, { steps: 8 });
    const held = await photoCenter(page);
    expect(held.x).toBeCloseTo(from.x, 0);
    expect(held.y - from.y).toBeCloseTo(40, 0);
    await page.waitForTimeout(300);
    await page.mouse.up();
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const back = await photoCenter(page);
    expect(back.x).toBeCloseTo(from.x, 0);
    expect(back.y).toBeCloseTo(from.y, 0);
    expect((await state(page)).index).toBe(0);
  });

  test("a sideways swipe with a 10px hitch up at its start pages", async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 5, from.y);
    await page.mouse.move(from.x - 6, from.y - 10);
    await page.mouse.move(from.x - 280, from.y - 60, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).index).toBe(1);
    expect((await state(page)).isClosing).toBe(false);
  });

  test("a drag held through goTo does not close the new photo", async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 7, from.y);
    await page.evaluate(() =>
      (
        window as unknown as { lightbox: { goTo(index: number): void } }
      ).lightbox.goTo(1),
    );
    await expect.poll(async () => (await state(page)).index).toBe(1);
    await page.waitForTimeout(600);
    await page.mouse.move(from.x - 7, from.y + 160, { steps: 8 });
    await page.mouse.up();
    expect((await state(page)).isClosing).toBe(false);
    expect((await state(page)).isOpen).toBe(true);
  });

  test("a drag that has paged 60px sideways keeps paging when it turns down", async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 60, from.y, { steps: 6 });
    await page.mouse.move(from.x - 60, from.y + 200, { steps: 8 });
    expect((await photoCenter(page)).y).toBeCloseTo(from.y, 0);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    await page.mouse.up();
    expect((await state(page)).isOpen).toBe(true);
  });

  for (const [direction, distance] of [
    ["up", -160],
    ["down", 160],
  ] as const)
    test(`a drag ${direction} carries the photo and closes on release`, async ({
      page,
    }) => {
      await open(page, { count: direction === "up" ? 6 : 1 });
      await expect(page.locator("dialog")).toHaveAttribute(
        "data-phase",
        "open",
      );
      const from = await photoCenter(page);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      // This first step is vertical, even though it crosses carousel's 5px horizontal slop.
      await page.mouse.move(from.x - 6, from.y + Math.sign(distance) * 7);
      await page.mouse.move(from.x - 45, from.y + distance, { steps: 12 });
      const held = await photoCenter(page);
      expect(held.y - from.y).toBeCloseTo(distance, 0);
      expect(held.x).toBeCloseTo(from.x, 0);
      expect(await opacity(page, ".re-lightbox-backdrop")).toBeCloseTo(
        1 - Math.abs(distance) / 450,
        2,
      );
      expect(
        await page
          .locator(".re-lightbox-viewport")
          .evaluate((el) => el.scrollLeft),
      ).toBe(0);
      await page.waitForTimeout(120);
      await page.mouse.up();
      await expect(page.locator("dialog")).toHaveCount(0);
    });

  // Chrome on macOS loses the capture before the pointerup of a button released in motion, and
  // sometimes sends no pointerup at all.
  for (const [name, up] of [
    ["before the pointerup", true],
    ["without a pointerup", false],
  ] as const)
    test(`a capture lost ${name} releases the drag`, async ({ page }) => {
      await page.addInitScript((keep) => {
        window.addEventListener(
          "pointerdown",
          (event) => Object.assign(window, { pressed: event.pointerId }),
          { capture: true },
        );
        if (keep) return;
        for (const type of ["pointerup", "click"])
          window.addEventListener(
            type,
            (event) => event.stopImmediatePropagation(),
            { capture: true },
          );
      }, up);
      await open(page);
      const dialog = page.locator("dialog");
      await expect(dialog).toHaveAttribute("data-phase", "open");
      const from = await photoCenter(page);
      const release = async () => {
        await page.evaluate(() =>
          document
            .querySelector(".re-lightbox-viewport")
            ?.releasePointerCapture(
              (window as unknown as { pressed: number }).pressed,
            ),
        );
        await page.mouse.up();
      };
      // A short pull that stops returns, and the free mouse then moves nothing.
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, from.y - 30, { steps: 5 });
      await page.waitForTimeout(300);
      await release();
      await expect(dialog).toHaveAttribute("data-phase", "open");
      await page.mouse.move(from.x - 200, from.y - 40, { steps: 8 });
      await page.mouse.move(from.x - 200, from.y + 200, { steps: 8 });
      expect(
        await page
          .locator(".re-lightbox-viewport")
          .evaluate((el) => el.scrollLeft),
      ).toBe(0);
      const rest = await photoCenter(page);
      expect(rest.x).toBeCloseTo(from.x, 0);
      expect(rest.y).toBeCloseTo(from.y, 0);

      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, from.y - 200, { steps: 8 });
      await release();
      await page.mouse.move(from.x, from.y - 260, { steps: 3 });
      await expect(dialog).toHaveCount(0);
    });

  test("a swipe that starts beside the photo closes", async ({ page }) => {
    await open(page);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const { x } = await photoCenter(page);
    await page.mouse.move(x, 12);
    await page.mouse.down();
    await page.mouse.move(x, 160, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator("dialog")).toHaveCount(0);
  });

  test("a click beside the photo closes although the hand moves 7px", async ({
    page,
  }) => {
    await open(page);
    const dialog = page.locator("dialog");
    await expect(dialog).toHaveAttribute("data-phase", "open");
    const { x } = await photoCenter(page);
    await page.mouse.move(x, 12);
    await page.mouse.down();
    await page.mouse.move(x, 19, { steps: 3 });
    await page.mouse.up();
    await expect(dialog).toHaveCount(0);
  });

  test("a swipe right after a change of photo closes from the middle", async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(250);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y - 200, { steps: 8 });
    expect((await photoCenter(page)).x).toBeCloseTo(from.x, 0);
    await page.mouse.up();
    await expect(page.locator("dialog")).toHaveCount(0);
  });

  test("a short pull returns the photo and the next horizontal drag can page", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const frame = page.locator(
      '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
    );
    const before = await frame.boundingBox();
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + 40, { steps: 10 });
    expect((await frame.boundingBox())?.width).toBe(before?.width);
    expect((await photoCenter(page)).y - from.y).toBeCloseTo(40, 0);
    await page.waitForTimeout(300);
    await page.mouse.up();
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    expect(await frame.boundingBox()).toEqual(before);
    expect(await opacity(page, ".re-lightbox-backdrop")).toBe(1);
    expect((await state(page)).zoom.scale).toBe(1);

    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 9, from.y + 6);
    await page.mouse.move(8, from.y + 150, { steps: 12 });
    await expect
      .poll(() =>
        page.locator(".re-lightbox-viewport").evaluate((el) => el.scrollLeft),
      )
      .toBeGreaterThan(500);
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).index).toBe(1);
    expect((await state(page)).isOpen).toBe(true);
  });
});

test.describe("lightbox under a held mouse", { tag: "@desktop" }, () => {
  test("a press, a swipe and a release restyle a few elements among 300 photos", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Styles are traced in Chromium.");
    await open(page, { count: 300 });
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.waitForTimeout(400);
    const swiped = await traceStyleRecalcs(page);
    await swipe(page, from, { x: from.x - 300, y: from.y }, { speed: 2 });
    await expect.poll(async () => (await state(page)).index).toBe(1);
    await page.waitForTimeout(500);
    const paging = await swiped.stop();
    expect(paging.length).toBeGreaterThan(5);
    expect(Math.max(...paging)).toBeLessThan(100);

    await page.evaluate(() =>
      (
        window as unknown as { lightbox: { zoomTo(scale: number): void } }
      ).lightbox.zoomTo(2),
    );
    await page.mouse.move(from.x, from.y);
    await page.waitForTimeout(600);
    const pressed = await traceStyleRecalcs(page);
    await page.mouse.down();
    await page.waitForTimeout(100);
    const pressing = await pressed.stop();
    await page.mouse.up();
    expect(pressing.length).toBeGreaterThan(0);
    expect(Math.max(...pressing)).toBeLessThan(100);
  });
});

test.describe("lightbox paging during a held mouse drag", {
  tag: "@desktop",
}, () => {
  async function holdDrag(page: Page) {
    await open(page);
    await page.waitForTimeout(500);
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let step = 1; step <= 10; step++) {
      await page.mouse.move(from.x - step * 22, from.y);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(100);
    return from;
  }
  const settled = (page: Page) =>
    page.evaluate(() => {
      const viewport = document.querySelector(
        ".re-lightbox-viewport",
      ) as HTMLElement;
      return {
        index: (window as Window).lightbox.getState().index,
        page: Math.abs(viewport.scrollLeft) / (viewport.clientWidth + 24),
      };
    });

  for (const [name, act] of [
    ["End", (page: Page) => page.keyboard.press("End")],
    ["ArrowRight", (page: Page) => page.keyboard.press("ArrowRight")],
    [
      "goTo(3)",
      (page: Page) =>
        page.evaluate(() =>
          (
            window as unknown as { lightbox: { goTo(index: number): void } }
          ).lightbox.goTo(3),
        ),
    ],
    [
      "next()",
      (page: Page) =>
        page.evaluate(() =>
          (window as unknown as { lightbox: { next(): void } }).lightbox.next(),
        ),
    ],
  ] as const)
    test(`${name} goes straight to the new photo and the release leaves it there`, async ({
      page,
    }) => {
      const from = await holdDrag(page);
      const frames = page.evaluate(
        () =>
          new Promise<number[]>((resolve) => {
            const viewport = document.querySelector(
              ".re-lightbox-viewport",
            ) as HTMLElement;
            const values = [viewport.scrollLeft];
            const start = performance.now();
            const tick = () => {
              values.push(viewport.scrollLeft);
              if (performance.now() - start < 700) requestAnimationFrame(tick);
              else resolve(values);
            };
            requestAnimationFrame(tick);
          }),
      );
      await act(page);
      const values = await frames;
      expect(
        values.filter((value, at) => at && value < values[at - 1] - 1),
      ).toEqual([]);
      await page.mouse.move(from.x - 260, from.y);
      await page.mouse.up();
      const target = { End: 5, ArrowRight: 1, "goTo(3)": 3, "next()": 1 }[name];
      await expect
        .poll(() => settled(page))
        .toEqual({ index: target, page: target });
    });

  test("End while the mouse is pressed on the photo but has not moved is kept by the drag that follows", async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(500);
    const from = await photoCenter(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.keyboard.press("End");
    await expect.poll(() => settled(page)).toEqual({ index: 5, page: 5 });
    await page.mouse.move(from.x - 20, from.y, { steps: 4 });
    expect((await settled(page)).page).toBeGreaterThanOrEqual(5);
    await page.mouse.up();
    await expect.poll(() => settled(page)).toEqual({ index: 5, page: 5 });
  });
});
