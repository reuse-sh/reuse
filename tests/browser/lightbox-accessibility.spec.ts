import { expect, type Page, test } from "@playwright/test";
import { mount, photo, swipe } from "./harness";

async function gallery(page: Page, dir = "ltr", thumbnails = true) {
  await mount(
    page,
    '<meta name="viewport" content="width=device-width, initial-scale=1"><button id="open">Open album</button><button id="return">Return to album</button>',
    ["lightbox/base.css", "lightbox/theme.css"],
  );
  await page.route("http://reuse.test/clip.mp4", (route) =>
    route.fulfill({
      path: "apps/site/public/videos/gestures/dismiss.mp4",
      contentType: "video/mp4",
    }),
  );
  await page.evaluate(
    async ([direction, sources, withThumbnails]) => {
      document.documentElement.dir = direction;
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const { video } = await import("/modules/lightbox/video.js");
      const lightbox = createLightbox({
        thumbnails: withThumbnails ? "bottom" : false,
        autoHide: false,
        autoplayMedia: false,
        content: [video()],
      });
      const open = document.querySelector<HTMLButtonElement>("#open");
      const focusTarget = document.querySelector<HTMLButtonElement>("#return");
      const [a, b, c, d] = sources.map((src) => ({
        src,
        previewSrc: src,
        width: 1200,
        height: 800,
      }));
      const changes: number[] = [];
      lightbox.on("change", ({ index }) => changes.push(index));
      const announcements: string[] = [];
      lightbox.on("open", () => {
        const status = document.querySelector(".re-lightbox-status");
        if (status)
          new MutationObserver(() => {
            announcements.push(status.textContent ?? "");
          }).observe(status, { childList: true });
      });
      Object.assign(window, { changes, announcements });
      open?.addEventListener("click", () =>
        lightbox.open([
          { ...a, caption: "At low tide", alt: "Boats on the sand" },
          { ...b, caption: "  ", alt: "Shuttered café", focusTarget },
          c,
          {
            ...d,
            type: "video",
            src: "/clip.mp4",
            alt: "Ferry crossing",
            focusTarget,
          },
        ]),
      );
    },
    [dir, [0, 1, 2, 3].map(photo), thumbnails] as const,
  );
}

function log(page: Page) {
  return page.evaluate(() => {
    const { announcements, changes } = window as unknown as {
      announcements: string[];
      changes: number[];
    };
    return { announcements, changes };
  });
}

test("the modal exposes the active slide and announces its caption or alt once in RTL", {
  tag: "@desktop",
}, async ({ page }) => {
  await gallery(page, "rtl");
  await page.locator("#open").press("Enter");
  const dialog = page.getByRole("dialog", { name: "Image gallery" });
  const close = dialog.getByRole("button", { name: "Close gallery" });
  const status = dialog.locator(".re-lightbox-status");
  await expect(close).toBeFocused();
  await expect(dialog).toHaveAttribute("data-phase", "open");
  await expect(
    dialog.getByRole("group", { name: "Image 1 of 4" }),
  ).toMatchAriaSnapshot(`- group "Image 1 of 4":\n  - img "Boats on the sand"`);
  await expect(dialog.getByRole("group", { name: "Image 2 of 4" })).toHaveCount(
    0,
  );
  await expect(status).toMatchAriaSnapshot(
    `- status: Image 1 of 4, At low tide`,
  );
  expect((await log(page)).changes).toEqual([]);

  await page.keyboard.press("ArrowLeft");
  await expect(
    dialog.getByRole("img", { name: "Shuttered café" }),
  ).toBeVisible();
  await expect(status).toHaveText("Image 2 of 4, Shuttered café");
  await dialog.getByRole("button", { name: "Show image 3" }).click();
  await expect(status).toHaveText("Image 3 of 4");
  const zoom = dialog.getByRole("button", { name: "Zoom in" });
  await zoom.press("Enter");
  await expect(
    dialog.getByRole("button", { name: "Zoom out" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("0");
  await expect(zoom).toHaveAttribute("aria-pressed", "false");
  const beforeVideo = await log(page);
  expect(beforeVideo).toEqual({
    announcements: [
      "Image 1 of 4, At low tide",
      "Image 2 of 4, Shuttered café",
      "Image 3 of 4",
    ],
    changes: [1, 2],
  });

  await dialog.getByRole("button", { name: "Show image 4" }).click();
  await expect(status).toHaveText("Image 4 of 4, Ferry crossing");
  await expect(dialog.locator("video[controls]")).toHaveAccessibleName(
    "Ferry crossing",
  );
  await expect(dialog.getByRole("img", { name: "Ferry crossing" })).toHaveCount(
    0,
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#return")).toBeFocused();
  for (const dismiss of [
    () => close.click(),
    () => page.evaluate(() => history.back()),
  ]) {
    await page.locator("#open").press("Enter");
    await expect(dialog).toHaveAttribute("data-phase", "open");
    await dismiss();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("#open")).toBeFocused();
  }
});

test("paging during the open flight announces only the slide it reaches", {
  tag: "@desktop",
}, async ({ page }) => {
  await gallery(page);
  await page.addStyleTag({
    content: ".re-lightbox { --re-lightbox-open-duration: 2s }",
  });
  const dialog = page.getByRole("dialog", { name: "Image gallery" });
  await page.locator("#open").press("Enter");
  await expect(dialog).toHaveAttribute("data-phase", "opening");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toHaveAttribute("data-phase", "open");
  expect(await log(page)).toEqual({
    announcements: ["Image 2 of 4, Shuttered café"],
    changes: [1],
  });
});

test("scrolling the thumbnail strip during open announces only where it comes to rest", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.addStyleTag({
    content: `.re-lightbox { --re-lightbox-open-duration: 2s }
              .re-lightbox-thumbnails { scroll-snap-type: none }`,
  });
  const result = await page.evaluate(async (source) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const lightbox = createLightbox({ history: false, thumbnails: "side" });
    const opened = new Promise<void>((resolve) =>
      lightbox.on("opened", () => resolve()),
    );
    const changes: number[] = [];
    lightbox.on("change", ({ index }) => changes.push(index));
    lightbox.open(
      Array.from({ length: 24 }, (_, index) => ({
        src: source,
        alt: `Photo ${index + 1}`,
        width: 1200,
        height: 800,
      })),
    );
    const strip = document.querySelector(
      ".re-lightbox-thumbnails",
    ) as HTMLElement;
    const status = document.querySelector(".re-lightbox-status") as HTMLElement;
    const [first, second] = strip.querySelectorAll("button");
    const nextFrame = () => new Promise(requestAnimationFrame);
    await nextFrame();
    strip.dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
    strip.scrollTop = second.offsetTop - first.offsetTop;
    await opened;
    const during = status.textContent;
    strip.scrollTop = 0;
    return { during, changes };
  }, photo(0));
  expect(result).toEqual({ during: "", changes: [] });
  await expect(page.locator(".re-lightbox-status")).toHaveText(
    "Image 1 of 24, Photo 1",
  );
});

test("an instant open starts with an empty status and moving a retained slide updates its position", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  await page.addStyleTag({
    content: ".re-lightbox { --re-lightbox-open-duration: 0ms }",
  });
  const initial = await page.evaluate(
    async ([a, b]) => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const lightbox = createLightbox({ history: false });
      const item = { src: b, alt: "Lighthouse" };
      const changes: number[] = [];
      lightbox.on("change", ({ index }) => changes.push(index));
      const firstFrame = new Promise(requestAnimationFrame);
      lightbox.open([{ src: a }, item], 1);
      const status = document.querySelector(
        ".re-lightbox-status",
      ) as HTMLElement;
      Object.assign(window, {
        changes,
        retain: () => lightbox.setItems([item]),
      });
      await firstFrame;
      return status.textContent;
    },
    [photo(0), photo(1)],
  );
  expect(initial).toBe("");
  const status = page.getByRole("status").filter({ hasText: /^Image/ });
  await expect(status).toHaveText("Image 2 of 2, Lighthouse");
  const changes = await page.evaluate(() => {
    const fixture = window as unknown as {
      changes: number[];
      retain: () => void;
    };
    fixture.retain();
    return fixture.changes;
  });
  expect(changes).toEqual([0]);
  await expect(status).toHaveText("Image 1 of 1, Lighthouse");
});

test("native paging announces the next slide and a touch dismissal returns focus to it", {
  tag: "@touch",
}, async ({ page, browserName }) => {
  await gallery(page, "ltr", false);
  await page.locator("#open").tap();
  const dialog = page.getByRole("dialog", { name: "Image gallery" });
  const status = dialog.locator(".re-lightbox-status");
  await expect(dialog).toHaveAttribute("data-phase", "open");
  await expect(status).toHaveText("Image 1 of 4, At low tide");
  if (browserName === "chromium") {
    await swipe(page, { x: 365, y: 420 }, { x: 20, y: 420 }, { speed: 0.5 });
  } else {
    // WebKit's synthetic touch pointers cannot drive native scrolling.
    await page.locator(".re-lightbox-viewport").evaluate((viewport) => {
      viewport.scrollLeft = viewport.clientWidth;
    });
  }
  await expect(status).toHaveText("Image 2 of 4, Shuttered café");
  await swipe(page, { x: 195, y: 350 }, { x: 195, y: 550 });
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#return")).toBeFocused();
  expect(await log(page)).toEqual({
    announcements: [
      "Image 1 of 4, At low tide",
      "Image 2 of 4, Shuttered café",
    ],
    changes: [1],
  });
});
