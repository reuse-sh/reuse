import { expect, type Page, test } from "@playwright/test";
import { mount } from "./harness";

type Box = { x: number; y: number; width: number; height: number };
type Lightbox = {
  open(items: unknown[], index?: number): void;
  close(): Promise<void>;
  zoomTo(scale: number): void;
  getState(): { zoom: { scale: number }; item?: { caption?: string } };
  on(type: string, listener: () => void): () => void;
};
type Window = globalThis.Window &
  typeof globalThis & {
    lightbox: Lightbox;
    items: unknown[];
    closing?: Promise<void>;
  };

const margins = { left: 0.25, right: 0.25 };

// The picture on the page: a 400x200 photo with 100px of labels on each side.
const body = `
<div id="tile" style="position:absolute;left:80px;top:60px;width:600px;height:200px">
  <img alt="" style="position:absolute;left:100px;top:0;width:400px;height:200px">
</div>
<img id="thumb" alt="" style="position:absolute;left:760px;top:60px;width:160px;height:160px;object-fit:cover">
<figure style="position:absolute;left:80px;top:400px;margin:0"><img id="figured" alt="Field" width="200" height="100"><figcaption>Seen from <a href="#north">the north</a></figcaption></figure>`;

// A 800x400 raster photo, so zoom stops at its pixels; labels take a quarter of its width on each side.
async function contentPage(page: Page, footer = false) {
  await page.setViewportSize({ width: 1000, height: 700 });
  await mount(page, body, ["lightbox/base.css", "lightbox/theme.css"]);
  await page.evaluate(
    async ({ margins, footer }) => {
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 400;
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      context.fillStyle = "#2a6";
      context.fillRect(0, 0, 800, 400);
      const src = canvas.toDataURL("image/png");
      for (const image of document.querySelectorAll("img")) image.src = src;
      await Promise.all(
        [...document.querySelectorAll("img")].map((image) => image.decode()),
      );
      const { createLightbox } = await import("/modules/lightbox/index.js");
      const lightbox = createLightbox({
        history: false,
        autoHide: false,
        slots: footer
          ? {
              // A fragment, so the room counts what the slot put in the footer.
              footer: () => {
                const nodes = document.createDocumentFragment();
                const notes = document.createElement("div");
                notes.className = "notes";
                notes.style.height = "120px";
                nodes.append(notes);
                return { node: nodes };
              },
            }
          : {},
        renderContent: ({ container }: { container: HTMLElement }) => {
          const labels = document.createElement("div");
          labels.className = "labels";
          labels.style.cssText = "position:absolute;inset:0";
          for (const side of ["left", "right"]) {
            const label = document.createElement("span");
            label.className = `label-${side}`;
            label.style.cssText = `position:absolute;top:40%;${side}:0;width:12%;height:20%;background:#c33`;
            labels.append(label);
          }
          container.append(labels);
          return () => labels.remove();
        },
      });
      const origin = (id: string) => document.getElementById(id);
      Object.assign(window, {
        lightbox,
        items: ["tile", "thumb"].map((id) => ({
          src,
          width: 800,
          height: 400,
          margins,
          origin: () => origin(id),
        })),
      });
    },
    { margins, footer },
  );
}

async function openAt(page: Page, index: number) {
  await page.evaluate(
    (start) =>
      new Promise<void>((resolve) => {
        const { lightbox, items } = window as Window;
        const stop = lightbox.on("opened", () => {
          stop();
          resolve();
        });
        lightbox.open(items, start);
      }),
    index,
  );
}

// The rects the open flight starts from, read with every animation held at its first frame.
async function openingFrame(page: Page, index: number) {
  return page.evaluate((start) => {
    const { lightbox, items } = window as Window;
    lightbox.open(items, start);
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = 0;
    }
    const box = (element: Element | null) => {
      if (!element) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    const frame = document.querySelector(
      '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
    );
    return {
      frame: box(frame),
      image: box(frame?.querySelector(".re-lightbox-image") ?? null),
      clip: frame ? getComputedStyle(frame).clipPath : "",
    };
  }, index);
}

const boxOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    });

const shown = '.re-lightbox-slide[aria-hidden="false"]';

function expectNear(actual: Box | null, expected: Box, within = 1) {
  expect(actual).not.toBeNull();
  for (const key of ["x", "y", "width", "height"] as const)
    expect(
      Math.abs((actual as Box)[key] - expected[key]),
      `${key}: ${JSON.stringify(actual)} against ${JSON.stringify(expected)}`,
    ).toBeLessThanOrEqual(within);
}

test.describe("lightbox content beside the photo", () => {
  test("margins make the photo and its labels one picture: it fits whole, the photo sits inside it, and the frame keeps no clip at rest", async ({
    page,
  }) => {
    await contentPage(page);
    await openAt(page, 0);
    const frame = await boxOf(page, `${shown} .re-lightbox-frame`);
    const image = await boxOf(page, `${shown} .re-lightbox-image`);
    // 1200x400 at most as wide as the 1000px screen.
    expect(Math.round(frame.width)).toBe(1000);
    expect(frame.width / frame.height).toBeCloseTo(3, 2);
    expectNear(image, {
      x: frame.x + frame.width / 6,
      y: frame.y,
      width: (frame.width * 2) / 3,
      height: frame.height,
    });
    const left = await boxOf(page, `${shown} .label-left`);
    expect(left.x).toBeGreaterThanOrEqual(frame.x - 0.5);
    expect(left.x + left.width).toBeLessThanOrEqual(image.x + 0.5);
    expect(
      await page
        .locator(`${shown} .re-lightbox-frame`)
        .evaluate((element) => getComputedStyle(element).clipPath),
    ).toBe("none");
  });

  test("while the file loads, the placeholder shows under the photo and not in the margins", async ({
    page,
  }) => {
    await contentPage(page);
    await page.route("http://reuse.test/slow.png", () => {});
    await page.evaluate(() => {
      const { lightbox } = window as Window;
      lightbox.open([
        {
          src: "http://reuse.test/slow.png",
          width: 800,
          height: 400,
          margins: { left: 0.25, right: 0.25 },
        },
      ]);
    });
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const frame = await boxOf(page, `${shown} .re-lightbox-frame`);
    // Above the test's labels, which sit at 40% to 60% of the height.
    const middle = frame.y + frame.height / 5;
    const color = async (x: number, y = middle) => {
      const shot = await page.screenshot({
        clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 },
      });
      return shot.toString("base64");
    };
    const margin = await color(frame.x + frame.width / 12);
    const photo = await color(frame.x + frame.width / 3);
    const backdrop = await color(frame.x + frame.width / 2, frame.y - 12);
    expect(margin).toBe(backdrop);
    expect(photo).not.toBe(backdrop);
  });

  test("zoom stops at the photo's own pixels, not the picture's", async ({
    page,
  }) => {
    await contentPage(page);
    await openAt(page, 0);
    await expect(page.locator("dialog")).toHaveAttribute(
      "data-zoomable",
      "true",
    );
    await page.evaluate(() => (window as Window).lightbox.zoomTo(10));
    // The photo rests 666.67px wide and has 800 pixels.
    expect(
      await page.evaluate(
        () => (window as Window).lightbox.getState().zoom.scale,
      ),
    ).toBeCloseTo(800 / (1000 * (2 / 3)), 2);
  });

  test("the open flight starts as the picture tile itself, labels included", async ({
    page,
  }) => {
    await contentPage(page);
    const start = await openingFrame(page, 0);
    expectNear(start.frame, { x: 80, y: 60, width: 600, height: 200 });
    expectNear(start.image, { x: 180, y: 60, width: 400, height: 200 });
  });

  test("an image tile shows the photo alone: the flight starts from its crop and the labels outside it are clipped", async ({
    page,
  }) => {
    await contentPage(page);
    const start = await openingFrame(page, 1);
    // A 160px square covered by the 2:1 photo shows its middle half.
    expectNear(start.image, { x: 680, y: 60, width: 320, height: 160 });
    expectNear(start.frame, { x: 600, y: 60, width: 480, height: 160 });
    // The clip is in the resting frame's pixels, 1000px wide and flown at 480/1000: top and bottom 0, the sides 160/(480/1000).
    const [vertical, horizontal = vertical] = (
      /^inset\(([^)]*?)(?: round|\))/.exec(start.clip)?.[1] ?? ""
    )
      .split(" ")
      .map(Number.parseFloat);
    expect(vertical).toBe(0);
    expect(horizontal).toBeCloseTo((160 * 1000) / 480, 0);
  });

  test("the close lands a copy of the whole picture, labels included, on the tile", async ({
    page,
  }) => {
    await contentPage(page);
    await openAt(page, 0);
    const landing = await page.evaluate(() => {
      const win = window as Window;
      win.closing = win.lightbox.close();
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = Number(
          animation.effect?.getComputedTiming().endTime ?? 0,
        );
      }
      const copy = document.querySelector(".re-lightbox-landing");
      const box = (element: Element | null | undefined) => {
        if (!element) return null;
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      return {
        inert: Boolean(copy?.closest("[inert]")),
        copy: box(copy),
        photo: box(copy?.querySelector("img")),
        label: box(copy?.querySelector(".label-right")),
      };
    });
    expectNear(landing.copy, { x: 80, y: 60, width: 600, height: 200 });
    expectNear(landing.photo, { x: 180, y: 60, width: 400, height: 200 });
    expect(landing.label?.x).toBeGreaterThan(580);
    // Whatever renderContent drew, links included, stays out of the tab order while it lands.
    expect(landing.inert).toBe(true);
    await page.evaluate(async () => {
      for (const animation of document.getAnimations()) animation.play();
      await (window as Window).closing;
    });
    await expect(page.locator(".re-lightbox-landing")).toHaveCount(0);
  });

  test("a footer slot's height joins the room under the photo, also after it grows", async ({
    page,
  }) => {
    await contentPage(page, true);
    await page.setViewportSize({ width: 600, height: 700 });
    await page.evaluate(() => {
      const { lightbox } = window as Window;
      lightbox.open([
        {
          src: document.getElementById("figured")?.getAttribute("src"),
          width: 400,
          height: 800,
        },
      ]);
    });
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const notes = await boxOf(page, ".notes");
    const image = await boxOf(page, `${shown} .re-lightbox-frame`);
    expect(image.y + image.height).toBeLessThanOrEqual(notes.y - 12 + 0.5);
    await page.locator(".notes").evaluate((element) => {
      (element as HTMLElement).style.height = "200px";
    });
    await expect
      .poll(async () => {
        const grown = await boxOf(page, ".notes");
        const photo = await boxOf(page, `${shown} .re-lightbox-frame`);
        return photo.y + photo.height - (grown.y - 12);
      })
      .toBeLessThanOrEqual(0.5);
  });

  test("a caption built as nodes keeps its link, and a figcaption with a link is read as one", async ({
    page,
  }) => {
    await contentPage(page);
    await page.evaluate(async () => {
      const { bindLightboxGallery } = await import(
        "/modules/lightbox/index.js"
      );
      bindLightboxGallery(
        document.querySelector("figure") as HTMLElement,
        (window as Window).lightbox as unknown as Parameters<
          typeof bindLightboxGallery
        >[1],
      );
    });
    await page.locator("#figured").click();
    const caption = page.locator(".re-lightbox-caption");
    await expect(
      caption.getByRole("link", { name: "the north" }),
    ).toHaveAttribute("href", "#north");
    await expect(caption).toHaveText("Seen from the north");
    expect(
      await page.evaluate(
        () => (window as Window).lightbox.getState().item?.caption,
      ),
    ).toBe("Seen from the north");
  });
});
