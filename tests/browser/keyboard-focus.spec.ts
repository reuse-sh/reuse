import { expect, type Locator, type Page, test } from "@playwright/test";
import { framesUntilIdle, mount, photo } from "./harness";

async function carouselPage(
  page: Page,
  loop = false,
  authored = false,
  dotsWindow = authored ? undefined : 2,
  hiddenSecond = false,
) {
  if (!loop) await page.emulateMedia({ reducedMotion: "reduce" });
  await mount(
    page,
    ["a", "b"]
      .map(
        (id) => `<section id="${id}">
      <div id="${id}-strip" style="width: 645px">
        ${Array.from({ length: 4 }, (_, i) => `<div data-carousel-slide><a href="#photo">${id} photo ${i + 1}</a>${i === 0 ? '<input aria-label="Edit caption">' : ""}</div>`).join("")}
      </div>
      <button data-carousel-prev>Previous</button>
      <div data-carousel-dots aria-label="Choose a photo"> ${authored ? `<button disabled>One</button><button ${hiddenSecond ? "hidden" : ""}>Two</button><button disabled>Three</button><button>Four</button>` : ""}</div>
      <button data-carousel-next>Next</button>
    </section>`,
      )
      .join(""),
    ["carousel/styles.css"],
  );
  // Like the gallery, use a programmatically scrollable strip whose looped slides are translated.
  await page.addStyleTag({
    content:
      ".re-carousel { gap: 24px; overflow-y: hidden } .re-carousel [data-carousel-slide] > a { display: block; width: 100%; height: 100px }",
  });
  await page.evaluate(
    async ({ loop, dotsWindow }) => {
      const { createCarousel } = await import("/modules/carousel/index.js");
      const { bindCarouselControls } = await import(
        "/modules/carousel/controls.js"
      );
      for (const id of ["a", "b"]) {
        const root = document.getElementById(id);
        const strip = root?.querySelector<HTMLElement>(`#${id}-strip`);
        if (!root || !strip) throw new Error("Missing carousel fixture");
        const carousel = createCarousel(strip, {
          loop,
          align: "start",
          moveMotion: loop ? "spring" : "native",
        });
        const unbind = bindCarouselControls(root, carousel, { dotsWindow });
        carousel.subscribe((state) => {
          root.dataset.index = String(state.index);
        });
        root.dataset.index = String(carousel.getState().index);
        root.addEventListener("unbind", unbind);
        root.addEventListener("take", () => carousel.take("test-driver"));
      }
    },
    { loop, dotsWindow },
  );
}

async function visibleInside(control: Locator, viewport: Locator) {
  const box = await viewport.boundingBox();
  expect(box).toBeTruthy();
  await expect
    .poll(async () => {
      const target = await control.boundingBox();
      return Boolean(
        target &&
          box &&
          target.x < box.x + box.width &&
          target.x + target.width > box.x,
      );
    })
    .toBe(true);
}

test("carousel keyboard shortcuts keep the focus visible and leave fields and other instances alone", async ({
  page,
}) => {
  await carouselPage(page);
  await page.getByText("a photo 1").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#a")).toHaveAttribute("data-index", "1");
  await expect(page.locator("#a-strip")).toBeFocused();
  await expect(page.locator("#b")).toHaveAttribute("data-index", "0");
  const field = page.locator("#a input");
  await field.fill("abc");
  await page.keyboard.press("ArrowLeft");
  await expect(field).toBeFocused();
  await expect
    .poll(() =>
      field.evaluate((input: HTMLInputElement) => input.selectionStart),
    )
    .toBe(2);
});

test("carousel shortcuts work on a shadow button and leave a shadow field in charge", async ({
  page,
}) => {
  await carouselPage(page);
  await page
    .locator("#a-strip [data-carousel-slide]")
    .first()
    .evaluate((slide) => {
      const host = document.createElement("span");
      slide.append(host);
      const shadow = host.attachShadow({ mode: "open" });
      shadow.innerHTML =
        '<button>Show details</button><input aria-label="Shadow field">';
    });
  const button = page.getByRole("button", { name: "Show details" });
  await button.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#a")).toHaveAttribute("data-index", "1");
  await expect(page.locator("#a-strip")).toBeFocused();
  const field = page.getByRole("textbox", { name: "Shadow field" });
  await field.fill("abc");
  await page.keyboard.press("ArrowLeft");
  await expect
    .poll(() =>
      field.evaluate((input: HTMLInputElement) => input.selectionStart),
    )
    .toBe(2);
  await expect(field).toBeFocused();
});

test("carousel arrow keys leave the position where a driver put it", async ({
  page,
}) => {
  await carouselPage(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const strip = page.locator("#a-strip");
  await strip.focus();
  await page.locator("#a").dispatchEvent("take");
  await page.keyboard.press("ArrowRight");
  expect(
    (
      await framesUntilIdle(
        page,
        'document.getElementById("a-strip").scrollLeft',
      )
    ).at(-1),
  ).toBe(0);
});

test("Tab and Shift+Tab reveal clipped links in a looping carousel", async ({
  page,
  browserName,
}) => {
  await carouselPage(page, true);
  const strip = page.locator("#a-strip");
  await strip.focus();
  const links = strip.getByRole("link");
  for (const [key, index] of [
    ["Tab", 0],
    ["Tab", 1],
    ["Tab", 2],
    ["Tab", 3],
    ["Shift+Tab", 2],
    ["Shift+Tab", 1],
    ["Shift+Tab", 0],
  ] as const) {
    await page.keyboard.press(browserName === "webkit" ? `Alt+${key}` : key);
    if (
      await page
        .locator("#a input")
        .evaluate((input) => input === document.activeElement)
    ) {
      await page.keyboard.press(browserName === "webkit" ? `Alt+${key}` : key);
    }
    await expect(links.nth(index)).toBeFocused();
    await visibleInside(links.nth(index), strip);
  }
  await expect(page.locator("#b")).toHaveAttribute("data-index", "0");
});

test("carousel reveals a focused loop slide when native focus does not scroll", async ({
  page,
}) => {
  await carouselPage(page, true);
  const strip = page.locator("#a-strip");
  const link = strip.getByText("a photo 4");
  await link.evaluate((element: HTMLElement) =>
    element.focus({ preventScroll: true }),
  );
  await expect(link).toBeFocused();
  await visibleInside(link, strip);
});

test("carousel endpoint arrows retain focus and skip unavailable arrows on re-entry", async ({
  page,
}) => {
  await carouselPage(page);
  const next = page.locator("#a [data-carousel-next]");
  const previous = page.locator("#a [data-carousel-prev]");
  await expect(previous).toBeDisabled();
  await next.focus();
  for (const key of ["Enter", "Space", "Enter", "Enter"])
    await page.keyboard.press(key);
  await expect(page.locator("#a")).toHaveAttribute("data-index", "3");
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Tab");
  await expect(page.locator("#b-strip")).toBeFocused();
  await expect
    .poll(() => next.evaluate((button: HTMLButtonElement) => button.disabled))
    .toBe(true);
  await previous.focus();
  for (const key of ["Space", "Enter", "Space", "Space"])
    await page.keyboard.press(key);
  await expect(page.locator("#a")).toHaveAttribute("data-index", "0");
  await expect(previous).toBeFocused();
  await expect(previous).toHaveAttribute("aria-disabled", "true");
});

test("windowed carousel dots have one Tab stop and move focus before selection", async ({
  page,
}) => {
  await carouselPage(page);
  const root = page.locator("#a");
  const row = root.locator("[data-carousel-dots]");
  await row.evaluate((element) => {
    const button = document.createElement("button");
    button.textContent = "Before dots";
    element.before(button);
  });
  const dots = row.locator("button");
  await page.locator("#a [data-carousel-next]").focus();
  await page.keyboard.press("Shift+Tab");
  await expect(dots.nth(0)).toBeFocused();
  await page.keyboard.press("End");
  await expect(dots.nth(3)).toBeFocused();
  await expect(dots.nth(3)).toBeVisible();
  await expect(dots.nth(0)).toHaveAttribute("aria-current", "true");
  await expect(root).toHaveAttribute("data-index", "0");
  await page.keyboard.press("Shift+Tab");
  await expect(root.getByRole("button", { name: "Before dots" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dots.nth(0)).toBeFocused();
  await root.evaluate((el) => {
    el.setAttribute("dir", "rtl");
  });
  await page.keyboard.press("ArrowLeft");
  await expect(dots.nth(1)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(root).toHaveAttribute("data-index", "1");
  await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Tab");
  await expect(root.locator("[data-carousel-next]")).toBeFocused();
});

test("carousel focuses and reveals usable authored dots without selecting them", async ({
  page,
}) => {
  await carouselPage(page, false, true);
  await page.addStyleTag({
    content:
      "[data-carousel-dots] { display: flex; width: 100px; overflow-x: auto } [data-carousel-dots] button { flex: 0 0 100px }",
  });
  const row = page.locator("#a [data-carousel-dots]");
  await page.locator("#a [data-carousel-next]").focus();
  await page.keyboard.press("Shift+Tab");
  await expect(row.getByRole("button", { name: "Two" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const fourth = row.getByRole("button", { name: "Four" });
  await expect(fourth).toBeFocused();
  await visibleInside(fourth, row);
  await expect(row.getByRole("button", { name: "One" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.keyboard.press("Home");
  await expect(row.getByRole("button", { name: "Two" })).toBeFocused();
});

test("carousel accepts an authored dot after the host reveals it", async ({
  page,
}) => {
  await carouselPage(page, false, true, undefined, true);
  const dot = page.locator("#a [data-carousel-dots] button").nth(1);
  await dot.evaluate((button) => button.removeAttribute("hidden"));
  await dot.click();
  await expect(page.locator("#a")).toHaveAttribute("data-index", "1");
});

test("carousel moves in the requested direction when a focused dot becomes unavailable", async ({
  page,
}) => {
  await carouselPage(page);
  const dots = page.locator("#a [data-carousel-dots] button");
  await dots.nth(0).focus();
  await page.keyboard.press("ArrowRight");
  await expect(dots.nth(1)).toBeFocused();
  await dots
    .nth(1)
    .evaluate((dot) => dot.setAttribute("aria-disabled", "true"));
  await page.keyboard.press("ArrowRight");
  await expect(dots.nth(2)).toBeFocused();
});

test("a windowed row shows the unavailable current dot alongside a usable Tab stop", async ({
  page,
}) => {
  await carouselPage(page, false, true, 2);
  await page.locator("#a-strip").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const row = page.locator("#a [data-carousel-dots]");
  await expect(
    row.getByRole("button", { name: "Three", includeHidden: true }),
  ).toHaveAttribute("aria-current", "true");
  await expect(row.getByRole("button", { name: "Three" })).toBeVisible();
  await expect(row.getByRole("button", { name: "Two" })).toHaveAttribute(
    "tabindex",
    "0",
  );
});

test("unbinding carousel controls restores the author's state", async ({
  page,
}) => {
  await carouselPage(page);
  const root = page.locator("#b");
  await root.dispatchEvent("unbind");
  await expect(root.locator("[data-carousel-prev]")).toBeEnabled();
  await expect(root.locator("[data-carousel-prev]")).not.toHaveAttribute(
    "aria-controls",
  );
  const row = root.locator("[data-carousel-dots]");
  await expect(row.locator("button")).toHaveCount(0);
  await expect(row).not.toHaveAttribute("role");
});

async function lightboxPage(
  page: Page,
  linked = false,
  caption = "Caption",
  extra?: "radios" | "fixed-target" | "clipped-fixed-target",
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mount(
    page,
    `<div id="gallery" style="width: 320px; display:flex; overflow: hidden">
      <button data-carousel-slide id="opener" style="flex:none;width:320px">Photo 1</button>
      <button data-carousel-slide id="second" style="flex:none;width:320px">Photo 2</button>
    </div><button id="outside">Outside</button>
    <div style="width:0;height:0;overflow:hidden;${extra === "clipped-fixed-target" ? "transform:translateZ(0)" : ""}">
      <button id="fixed" style="position:fixed;top:200px;left:200px">Fixed target</button>
    </div>`,
    ["carousel/styles.css", "lightbox/base.css", "lightbox/theme.css"],
  );
  await page.evaluate(
    async ({ photos, linked, caption, extra }) => {
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const lightbox = createLightbox({
        history: false,
        slots:
          extra === "radios"
            ? {
                footer: ({ document }) => {
                  const node = document.createElement("div");
                  node.innerHTML =
                    '<label><input type="radio" name="choice">First</label><label><input type="radio" name="choice">Second</label>';
                  return { node };
                },
              }
            : undefined,
      });
      const gallery = document.getElementById("gallery");
      const opener = document.getElementById("opener");
      if (!gallery || !opener) throw new Error("Missing lightbox fixture");
      if (linked) {
        const { createCarousel } = await import("/modules/carousel/index.js");
        const { connectCarousel } = await import(
          "/modules/lightbox/carousel.js"
        );
        connectCarousel(lightbox, createCarousel(gallery));
      }
      const items = photos.map((src, index) => ({
        src,
        width: 1200,
        height: 800,
        caption,
        focusTarget: document.querySelector<HTMLElement>(
          index
            ? extra?.endsWith("fixed-target")
              ? "#fixed"
              : "#second"
            : "#opener",
        ),
      }));
      opener.addEventListener("click", () => lightbox.open(items));
    },
    { photos: [photo(0), photo(1)], linked, caption, extra },
  );
  await page.locator("#opener").press("Enter");
  await expect(page.locator(".re-lightbox-close")).toBeFocused();
}

test("lightbox Tab wraps directly in both directions and keeps background inert", async ({
  page,
}) => {
  await lightboxPage(page);
  const viewport = page.locator(".re-lightbox-viewport");
  const last = page.locator(".re-lightbox-next");
  await viewport.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(viewport).toBeFocused();
  await page
    .locator("#outside")
    .evaluate((button: HTMLElement) => button.focus());
  await expect(viewport).toBeFocused();
});

for (const linked of [false, true]) {
  test(`lightbox Escape returns to the visible ${linked ? "linked photo" : "opener when the current photo is clipped"}`, async ({
    page,
  }) => {
    await lightboxPage(page, linked);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog")).toHaveCount(0);
    const target = page.locator(linked ? "#second" : "#opener");
    await expect(target).toBeFocused();
    await visibleInside(target, page.locator("#gallery"));
  });
}

test("lightbox Tab includes a scrollable caption as its final action", async ({
  page,
}) => {
  await lightboxPage(page, false, "A description for the photo. ".repeat(120));
  const viewport = page.locator(".re-lightbox-viewport");
  await viewport.focus();
  await page.keyboard.press("Shift+Tab");
  const caption = page.locator(".re-lightbox-caption");
  await expect(caption).toBeFocused();
  await page.keyboard.press("End");
  await expect
    .poll(() => caption.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  await expect(viewport).toHaveAttribute("data-re-at-start", "");
  await page.keyboard.press("Tab");
  await expect(viewport).toBeFocused();
});

test("lightbox returns focus to another visible action if the opener disappears", async ({
  page,
}) => {
  await lightboxPage(page);
  await page.locator("#opener").evaluate((opener) => {
    (opener as HTMLElement).hidden = true;
  });
  await page.locator("#second").evaluate((tile) => {
    (tile as HTMLElement).hidden = true;
  });
  await page.keyboard.press("Escape");
  await expect(page.locator("#outside")).toBeFocused();
});

test("lightbox wraps forward from an unchecked radio group and keeps native radio keys", async ({
  page,
}) => {
  await lightboxPage(page, false, "Caption", "radios");
  await page.locator(".re-lightbox-next").focus();
  await page.keyboard.press("Tab");
  const first = page.getByRole("radio", { name: "First" });
  const second = page.getByRole("radio", { name: "Second" });
  await expect(first).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator(".re-lightbox-viewport")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(second).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(first).toBeChecked();
  await expect(first).toBeFocused();
});

test("lightbox returns focus to a fixed target that paints outside a clipping ancestor", async ({
  page,
}) => {
  await lightboxPage(page, false, "Caption", "fixed-target");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(page.locator("#fixed")).toBeFocused();
});

test("lightbox returns to the opener if a fixed target is inside a clipping containing block", async ({
  page,
}) => {
  await lightboxPage(page, false, "Caption", "clipped-fixed-target");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(page.locator("#opener")).toBeFocused();
});
