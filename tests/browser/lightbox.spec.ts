import { expect, type Page, test } from "@playwright/test";
import { mount, photo } from "./harness";

async function open(
  page: Page,
  options: Record<string, unknown> = {},
  start = 0,
) {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(
    async ([sources, extra, first]) => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const lightbox = createLightbox(extra);
      lightbox.open(
        sources.map((src, index) => ({
          src,
          width: 1200,
          height: 800,
          alt: `Photo ${index + 1}`,
        })),
        first,
      );
      Object.assign(window, { lightbox });
    },
    [
      Array.from({ length: 8 }, (_, index) => photo(index)),
      options,
      start,
    ] as const,
  );
  await page.waitForTimeout(400);
}

// Samples, on every frame for `duration` ms, what the visible part of the strip shows.
function sampleStrip(page: Page, duration: number) {
  return page.evaluate(
    (ms) =>
      new Promise<
        { left: number; opacity: number; emptyVisible: number; index: number }[]
      >((resolve) => {
        const viewport = document.querySelector<HTMLElement>(
          ".re-lightbox-viewport",
        ) as HTMLElement;
        const samples: {
          left: number;
          opacity: number;
          emptyVisible: number;
          index: number;
        }[] = [];
        const start = performance.now();
        const tick = () => {
          const box = viewport.getBoundingClientRect();
          const slides = [
            ...viewport.querySelectorAll<HTMLElement>(".re-lightbox-slide"),
          ];
          const emptyVisible = slides.filter((slide) => {
            const rect = slide.getBoundingClientRect();
            const visible =
              rect.right > box.left + 1 && rect.left < box.right - 1;
            return visible && !slide.querySelector(".re-lightbox-frame");
          }).length;
          samples.push({
            left: Math.round(viewport.scrollLeft),
            opacity: Number(getComputedStyle(viewport).opacity),
            emptyVisible,
            index: (
              window as unknown as {
                lightbox: { getState(): { index: number } };
              }
            ).lightbox.getState().index,
          });
          if (performance.now() - start < ms) requestAnimationFrame(tick);
          else resolve(samples);
        };
        requestAnimationFrame(tick);
      }),
    duration,
  );
}

test("rapid paging never leaves an empty page on screen", async ({ page }) => {
  await open(page);
  const samples = sampleStrip(page, 1200);
  for (let step = 0; step < 3; step++) {
    await page.evaluate(() =>
      (window as unknown as { lightbox: { next(): void } }).lightbox.next(),
    );
    await page.waitForTimeout(60);
  }
  const frames = await samples;
  expect(frames.at(-1)?.index).toBe(3);
  expect(frames.filter((frame) => frame.emptyVisible > 0)).toHaveLength(0);
});

// Samples, on every frame for `duration` ms and then until ten frames show the same, which photos
// are on screen and where. A slow machine draws fewer frames, which stretches the motion.
function sampleShown(page: Page, duration: number) {
  return page.evaluate(
    (ms) =>
      new Promise<{ opacity: number; shown: Record<number, number> }[]>(
        (resolve) => {
          const viewport = document.querySelector<HTMLElement>(
            ".re-lightbox-viewport",
          ) as HTMLElement;
          const slides = [
            ...viewport.querySelectorAll<HTMLElement>(".re-lightbox-slide"),
          ];
          const port = viewport.getBoundingClientRect();
          const frames: { opacity: number; shown: Record<number, number> }[] =
            [];
          const start = performance.now();
          let last = "";
          let still = 0;
          const tick = () => {
            const shown: Record<number, number> = {};
            slides.forEach((slide, index) => {
              const rect = slide.getBoundingClientRect();
              if (
                rect.right > port.left + 1 &&
                rect.left < port.right - 1 &&
                getComputedStyle(slide).visibility !== "hidden" &&
                slide.querySelector(".re-lightbox-frame")
              )
                shown[index] = Math.round(rect.left - port.left);
            });
            frames.push({
              opacity: Number(getComputedStyle(viewport).opacity),
              shown,
            });
            const now = JSON.stringify(shown);
            still = now === last ? still + 1 : 0;
            last = now;
            if (performance.now() - start < ms || still < 10)
              requestAnimationFrame(tick);
            else resolve(frames);
          };
          requestAnimationFrame(tick);
        },
      ),
    duration,
  );
}

function untilOnScreen(page: Page, index: number) {
  return page.waitForFunction(
    (at) => {
      const viewport = document.querySelector(".re-lightbox-viewport");
      const slide = viewport?.querySelectorAll(".re-lightbox-slide")[at];
      if (!viewport || !slide?.querySelector(".re-lightbox-frame")) return;
      const port = viewport.getBoundingClientRect();
      const { left, right } = slide.getBoundingClientRect();
      return right > port.left + 1 && left < port.right - 1;
    },
    index,
    { polling: "raf" },
  );
}

// From photo 6 to photo 1 in a loop of 8, the slot beside the target is half a lap from photo 6.
for (const { loop, from, to } of [
  { loop: false, from: 0, to: 6 },
  { loop: true, from: 0, to: 6 },
  { loop: true, from: 5, to: 0 },
])
  test(`a distant thumbnail jump pages in like the next photo, showing only the two photos${loop ? `, in a loop from ${from + 1} to ${to + 1}` : ""}`, {
    tag: "@desktop",
  }, async ({ page }) => {
    await open(page, { thumbnails: "bottom", loop }, from);
    const width = await page.evaluate(
      () =>
        document.querySelector<HTMLElement>(".re-lightbox-viewport")
          ?.clientWidth ?? 0,
    );
    const samples = sampleShown(page, 1200);
    await page.getByRole("button", { name: `Show image ${to + 1}` }).click();
    const frames = await samples;
    expect(frames.every((frame) => frame.opacity === 1)).toBe(true);
    const indices = new Set(
      frames.flatMap((frame) => Object.keys(frame.shown).map(Number)),
    );
    expect([...indices].sort()).toEqual([from, to].sort());
    const [left, right] = to > from ? [from, to] : [to, from];
    const both = frames.filter(
      (frame) => left in frame.shown && right in frame.shown,
    );
    expect(both.length).toBeGreaterThan(0);
    for (const frame of both)
      expect(
        Math.abs(frame.shown[right] - frame.shown[left] - width),
      ).toBeLessThan(2);
    expect(frames.at(-1)?.shown).toEqual({ [to]: 0 });
    expect(
      await page.evaluate(
        () =>
          (
            window as unknown as { lightbox: { getState(): { index: number } } }
          ).lightbox.getState().index,
      ),
    ).toBe(to);
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".re-lightbox-slide")].map(
          (slide) => slide.style.transform + slide.style.visibility,
        ),
      ),
    ).toEqual(Array(8).fill(""));
  });

for (const loop of [false, true])
  test(`a jump back during a distant jump keeps the arriving photo in place and brings the new one from its side${loop ? ", in a loop" : ""}`, {
    tag: "@desktop",
  }, async ({ page }) => {
    await open(page, { thumbnails: "bottom", loop });
    const width = await page.evaluate(
      () =>
        document.querySelector<HTMLElement>(".re-lightbox-viewport")
          ?.clientWidth ?? 0,
    );
    const samples = sampleShown(page, 2200);
    await page.getByRole("button", { name: "Show image 7" }).click();
    await untilOnScreen(page, 6);
    await page.waitForTimeout(120);
    await page.getByRole("button", { name: "Show image 3" }).click();
    const frames = await samples;
    const indices = new Set(
      frames.flatMap((frame) => Object.keys(frame.shown).map(Number)),
    );
    expect([...indices].sort()).toEqual([0, 2, 6]);
    for (const frame of frames.filter(
      (frame) => 2 in frame.shown && 6 in frame.shown,
    ))
      expect(Math.abs(frame.shown[6] - frame.shown[2] - width)).toBeLessThan(2);
    expect(frames.at(-1)?.shown).toEqual({ 2: 0 });
  });

test("a loop fills the viewport while it pages from the last photo to the first", async ({
  page,
}) => {
  await open(page, { loop: true }, 7);
  const width = await page.evaluate(
    () =>
      document.querySelector<HTMLElement>(".re-lightbox-viewport")
        ?.clientWidth ?? 0,
  );
  const samples = sampleShown(page, 900);
  await page.evaluate(() =>
    (window as unknown as { lightbox: { next(): void } }).lightbox.next(),
  );
  const frames = await samples;
  const gaps = frames.filter((frame) => {
    const lefts = Object.values(frame.shown).sort((a, b) => a - b);
    return !(
      lefts.length &&
      lefts[0] <= 1 &&
      (lefts.at(-1) ?? 0) >= -1 &&
      lefts.every((left, at) => at === 0 || left - lefts[at - 1] <= width + 1)
    );
  });
  expect(gaps).toEqual([]);
  expect(frames.at(-1)?.shown).toEqual({ 0: 0 });
});

test("a distant jump from a zoomed photo pages to the new photo", {
  tag: "@desktop",
}, async ({ page }) => {
  await open(page, { thumbnails: "bottom" });
  await page.evaluate(() =>
    (
      window as unknown as { lightbox: { toggleZoom(): void } }
    ).lightbox.toggleZoom(),
  );
  await page.waitForTimeout(500);
  const samples = sampleShown(page, 1500);
  await page.evaluate(() =>
    (
      window as unknown as { lightbox: { goTo(index: number): void } }
    ).lightbox.goTo(5),
  );
  const frames = await samples;
  expect(frames.at(-1)?.shown).toEqual({ 5: 0 });
});

for (const loop of [false, true])
  test(`a step back during a distant jump ends on the photo before the target${loop ? ", in a loop" : ""}`, {
    tag: "@desktop",
  }, async ({ page }) => {
    await open(page, { thumbnails: "bottom", loop });
    const samples = sampleShown(page, 2000);
    await page.getByRole("button", { name: "Show image 7" }).click();
    await untilOnScreen(page, 6);
    await page.waitForTimeout(120);
    await page.evaluate(() =>
      (window as unknown as { lightbox: { prev(): void } }).lightbox.prev(),
    );
    const frames = await samples;
    const indices = new Set(
      frames.flatMap((frame) => Object.keys(frame.shown).map(Number)),
    );
    expect([...indices].sort()).toEqual([0, 5, 6]);
    expect(frames.at(-1)?.shown).toEqual({ 5: 0 });
    expect(
      await page.evaluate(
        () =>
          (
            window as unknown as { lightbox: { getState(): { index: number } } }
          ).lightbox.getState().index,
      ),
    ).toBe(5);
  });

test("a distant jump under reduced motion lands at once without fading", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, { thumbnails: "bottom" });
  const samples = sampleStrip(page, 300);
  await page.getByRole("button", { name: "Show image 7" }).click();
  const frames = await samples;
  expect(frames.every((frame) => frame.opacity === 1)).toBe(true);
  expect(frames.at(-1)?.index).toBe(6);
});

test("a resize during the opening flight still ends with an opaque photo and backdrop", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.addStyleTag({
    content: ".re-lightbox{--re-lightbox-open-duration:1000ms}",
  });
  await page.evaluate(async (src) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    createLightbox().open([{ src, width: 1200, height: 800, alt: "Photo" }]);
  }, photo(0));
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 800, height: 600 });
  await page.waitForTimeout(1200);
  const opacity = await page.evaluate(() =>
    [".re-lightbox-frame", ".re-lightbox-backdrop"].map(
      (selector) =>
        getComputedStyle(document.querySelector(selector) as Element).opacity,
    ),
  );
  expect(opacity).toEqual(["1", "1"]);
});

for (const [name, act] of [
  ["next()", "next"],
  ["ArrowRight", "ArrowRight"],
  ["End", "End"],
] as const)
  test(`${name} during the opening flight ends with an opaque backdrop`, async ({
    page,
  }) => {
    await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
    await page.addStyleTag({
      content: ".re-lightbox{--re-lightbox-open-duration:1000ms}",
    });
    await page.evaluate(
      async (sources) => {
        const { createLightbox } = await import("/modules/lightbox/index.js");
        const lightbox = createLightbox({ history: false });
        Object.assign(window, { lightbox });
        lightbox.open(
          sources.map((src) => ({ src, width: 1200, height: 800 })),
        );
      },
      Array.from({ length: 4 }, (_, index) => photo(index)),
    );
    await page.waitForTimeout(300);
    if (act === "next")
      await page.evaluate(() =>
        (window as unknown as { lightbox: { next(): void } }).lightbox.next(),
      );
    else await page.keyboard.press(act);
    await page.waitForFunction(() => document.getAnimations().length === 0);
    expect(
      await page.evaluate(
        () =>
          getComputedStyle(
            document.querySelector(".re-lightbox-backdrop") as Element,
          ).opacity,
      ),
    ).toBe("1");
  });
