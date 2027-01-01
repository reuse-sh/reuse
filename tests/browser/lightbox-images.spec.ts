import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, type Page, test } from "@playwright/test";
import { framesUntilIdle, html, moduleFile } from "./harness";

type Lightbox = {
  open(items: unknown[], index?: number): void;
  close(): Promise<void>;
  next(): void;
  goTo(index: number): void;
  zoomTo(scale: number, focus?: { x: number; y: number }): void;
  getState(): { index: number; isAnimating: boolean; zoom: { scale: number } };
};
type Window = globalThis.Window &
  typeof globalThis & {
    lightbox: Lightbox;
    marks: Record<string, number>;
  };

type Reply = { delay?: number; status?: number };
type Answer = {
  status?: number;
  contentType?: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
};
// Answers a request, or returns nothing to leave it to the handler added before it.
type Handler = (
  url: URL,
  method: string,
) => Answer | undefined | Promise<Answer | undefined>;

// Chromium 161 fetches an image again on every use while a Playwright route is registered, so
// this file serves its pages through a proxy instead, and the browser keeps its image cache.
let handlers: Handler[] = [];
let body = "";
const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://reuse.test");
  const method = request.method ?? "GET";
  let reply: Answer | undefined;
  for (const handler of handlers.toReversed()) {
    reply = await handler(url, method);
    if (reply) break;
  }
  if (!reply && url.pathname === "/")
    reply = { contentType: "text/html", body };
  reply ??= (await moduleFile(url.pathname)) ?? { status: 404 };
  response.writeHead(reply.status ?? 200, {
    ...(reply.contentType && { "content-type": reply.contentType }),
    ...reply.headers,
  });
  response.end(method === "HEAD" ? undefined : reply.body);
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
server.unref();
test.use({
  proxy: {
    server: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
  },
});
test.beforeEach(() => {
  handlers = [];
});

function route(handler: Handler) {
  handlers.push(handler);
}

async function mount(page: Page, content: string, styles: string[]) {
  body = html(content, styles);
  await page.goto("http://reuse.test/");
}

// Serves /img/<name>-<width>x<height>.jpg as an image of that size, so a test reads which file a
// request asked for and can slow or fail it.
function serveImages(reply: (path: string) => Reply) {
  const requests: string[] = [];
  route(async ({ pathname }) => {
    if (!pathname.startsWith("/img/")) return undefined;
    requests.push(pathname);
    const { delay = 0, status = 200 } = reply(pathname);
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    if (status !== 200) return { status, body: "" };
    const [, width, height] = /(\d+)x(\d+)/.exec(pathname) ?? [
      "",
      "1200",
      "800",
    ];
    return {
      contentType: "image/svg+xml",
      headers: { "cache-control": "max-age=3600" },
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#5a8"/></svg>`,
    };
  });
  return requests;
}

async function create(page: Page, options: Record<string, unknown> = {}) {
  await page.evaluate(async (extra) => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    Object.assign(window, {
      lightbox: createLightbox({ history: false, ...extra }),
      marks: {},
    });
  }, options);
}

function open(page: Page, items: unknown[], index = 0) {
  return page.evaluate(
    ([list, at]) => {
      (window as Window).marks.open = performance.now();
      (window as Window).lightbox.open(list as unknown[], at as number);
    },
    [items, index] as const,
  );
}

const shown = (page: Page) =>
  page
    .locator('.re-lightbox-slide[aria-hidden="false"] .re-lightbox-image')
    .evaluate((image: HTMLImageElement) =>
      image.src ? new URL(image.currentSrc || image.src).pathname : "",
    );

test.describe("responsive sources on a 390px screen at 3x", () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });

  test("loads the candidate that fits, a larger one after a zoom, and keeps it after zooming out", async ({
    page,
  }) => {
    await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
    let slow = 0;
    const requests = serveImages((path) => ({
      delay: path.includes("3600") ? slow : 0,
    }));
    await create(page);
    await open(page, [
      {
        src: "/img/p-3600x2400.jpg",
        srcset:
          "/img/p-900x600.jpg 900w, /img/p-1800x1200.jpg 1800w, /img/p-3600x2400.jpg 3600w",
        width: 3600,
        height: 2400,
      },
    ]);
    await expect.poll(() => shown(page)).toBe("/img/p-1800x1200.jpg");
    expect(requests).toEqual(["/img/p-1800x1200.jpg"]);

    slow = 1200;
    await page.evaluate(() => (window as Window).lightbox.zoomTo(2));
    await expect.poll(() => requests).toContain("/img/p-3600x2400.jpg");
    expect(await shown(page)).toBe("/img/p-1800x1200.jpg");
    await expect
      .poll(() => shown(page), { timeout: 5000 })
      .toBe("/img/p-3600x2400.jpg");

    await page.evaluate(() => (window as Window).lightbox.zoomTo(1));
    await page.waitForTimeout(500);
    expect(await shown(page)).toBe("/img/p-3600x2400.jpg");
  });
});

test("shows the spinner only after 300ms of loading, and never for a cached file", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  serveImages(() => ({ delay: 1000 }));
  await create(page);
  await page.evaluate(() => {
    new MutationObserver(() => {
      const marks = (window as Window).marks;
      if (!marks.spinner && document.querySelector(".re-lightbox-loading"))
        marks.spinner = performance.now();
    }).observe(document.body, { childList: true, subtree: true });
  });
  const item = { src: "/img/slow-1200x800.jpg", width: 1200, height: 800 };
  await open(page, [item]);
  const spinner = page.getByRole("status", { name: "Loading" });
  await expect(spinner).toBeVisible();
  const { open: opened, spinner: appeared } = await page.evaluate(
    () => (window as Window).marks,
  );
  expect(appeared - opened).toBeGreaterThanOrEqual(300);
  expect(appeared - opened).toBeLessThan(700);
  expect(
    await spinner.evaluate((element) =>
      element.getAnimations().map((animation) => ({
        name: (animation as CSSAnimation).animationName,
        duration: animation.effect?.getTiming().duration,
      })),
    ),
  ).toEqual([{ name: "re-lightbox-loading-in", duration: 150 }]);
  expect(
    await page
      .locator(".re-lightbox-frame")
      .evaluate((frame) => getComputedStyle(frame).backgroundColor),
  ).toBe("rgba(0, 0, 0, 0.05)");
  await expect(page.locator(".re-lightbox-loading")).toHaveCount(0, {
    timeout: 3000,
  });
  await expect.poll(() => shown(page)).toBe("/img/slow-1200x800.jpg");

  await page.evaluate(() => (window as Window).lightbox.close());
  await page.evaluate(() => {
    (window as Window).marks.spinner = 0;
  });
  await open(page, [item]);
  await expect.poll(() => shown(page)).toBe("/img/slow-1200x800.jpg");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as Window).marks.spinner)).toBe(0);
});

test("a file without a known size that arrives during the close keeps the flight on course", async ({
  page,
}) => {
  let release = () => {};
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  serveImages(() => ({}));
  route(async ({ pathname }) => {
    if (pathname.startsWith("/img/late")) await arrived;
    return undefined;
  });
  await mount(
    page,
    '<img id="tile" src="/img/tile-300x200.jpg" alt="" style="position:absolute;left:600px;top:400px;width:150px;height:100px">',
    ["lightbox/base.css", "lightbox/theme.css"],
  );
  await page.addStyleTag({
    content:
      ".re-lightbox { --re-lightbox-close-duration: 1500ms !important; }",
  });
  await expect
    .poll(() =>
      page
        .locator("#tile")
        .evaluate((tile: HTMLImageElement) => tile.naturalWidth),
    )
    .toBe(300);
  await create(page);
  await page.evaluate(() => {
    const origin = document.querySelector("#tile");
    (window as Window).lightbox.open([
      { src: "/img/late-600x400.jpg", origin: () => origin },
    ]);
  });
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  const landed = page.evaluate(async () => {
    const frame = document.querySelector(".re-lightbox-frame") as HTMLElement;
    let box = frame.getBoundingClientRect();
    const sample = () => {
      if (!frame.isConnected) return;
      box = frame.getBoundingClientRect();
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    await (window as Window).lightbox.close();
    return [box.left, box.top, box.width, box.height];
  });
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "closing");
  release();
  const [left, top, width, height] = await landed;
  expect(Math.abs(left - 600)).toBeLessThan(3);
  expect(Math.abs(top - 400)).toBeLessThan(3);
  expect(Math.abs(width - 150)).toBeLessThan(3);
  expect(Math.abs(height - 100)).toBeLessThan(3);
});

// marks.rise becomes the most the buttons at the end of the bar regain on any frame from here on.
const recordButtons = (page: Page) =>
  page.evaluate(() => {
    const marks = (window as Window).marks;
    marks.rise = 0;
    const [bar, end] = ["toolbar", "toolbar-end"].map((name) =>
      getComputedStyle(
        document.querySelector(`.re-lightbox-${name}`) as Element,
      ),
    );
    const read = () => Number(bar.opacity) * Number(end.opacity);
    let last = read();
    const sample = () => {
      const now = read();
      marks.rise = Math.max(marks.rise, now - last);
      last = now;
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });

// How far an element moves sideways over the next two seconds.
const travelOf = (page: Page, selector: string) =>
  page.evaluate(
    (name) =>
      new Promise<number>((resolve) => {
        const element = document.querySelector(name) as Element;
        const seen: number[] = [];
        const start = performance.now();
        const sample = () => {
          seen.push(element.getBoundingClientRect().x);
          if (performance.now() - start < 2000) requestAnimationFrame(sample);
          else resolve(Math.max(...seen) - Math.min(...seen));
        };
        sample();
      }),
    selector,
  );

const slowItems = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    src: `/img/slow${index}-1200x800.jpg`,
    width: 1200,
    height: 800,
  }));

test("the counter widens around the spinner, which stays while the other controls hide", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  let release = () => {};
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  serveImages(() => ({}));
  route(async ({ pathname }) => {
    if (pathname.startsWith("/img/slow")) await arrived;
    return undefined;
  });
  await create(page, { autoHide: 2000 });
  await open(page, slowItems(3));
  const dialog = page.locator("dialog");
  const read = () =>
    page.evaluate(() => {
      const find = (name: string) =>
        document.querySelector(`.re-lightbox-${name}`) as HTMLElement;
      const ring = getComputedStyle(
        find("toolbar-start > .re-lightbox-counter"),
        "::after",
      );
      return {
        counter: Math.round(find("counter").getBoundingClientRect().width),
        ring: [ring.content, ring.width, ring.animationName],
        bar: getComputedStyle(find("toolbar")).opacity,
        end: getComputedStyle(find("toolbar-end")).opacity,
      };
    });
  const rest = await read();
  expect(rest.ring[0]).toBe("none");
  await expect(dialog).toHaveAttribute("data-spinner", "counter");
  await expect.poll(read).toEqual({
    counter: rest.counter + 20,
    ring: ['""', "14px", "re-lightbox-spin, re-lightbox-ring-in"],
    bar: "1",
    end: "1",
  });
  await expect(
    page.locator(".re-lightbox-frame .re-lightbox-loading"),
  ).toHaveCount(0);

  await page.mouse.move(400, 300);
  await page.mouse.move(440, 340);
  await expect(dialog).toHaveAttribute("data-chrome", "hidden");
  await expect.poll(read).toMatchObject({ bar: "1", end: "0" });

  // The bar fades out with the spinner, and the hidden buttons in it must not flash meanwhile.
  await recordButtons(page);
  release();
  await expect(dialog).not.toHaveAttribute("data-spinner");
  await expect.poll(read).toEqual({
    counter: rest.counter,
    ring: rest.ring,
    bar: "0",
    end: "0",
  });
  expect(await page.evaluate(() => (window as Window).marks.rise)).toBe(0);
});

test("a spinner that starts while the controls fade out does not bring the buttons back", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  serveImages(() => ({ delay: 60_000 }));
  // The spinner comes at 300ms, about halfway through the fade.
  await create(page, { autoHide: 150 });
  await page.addStyleTag({
    content: ".re-lightbox { --re-lightbox-open-duration: 0ms !important; }",
  });
  await open(page, slowItems(3));
  const dialog = page.locator("dialog");
  await expect(dialog).toHaveAttribute("data-chrome", "hidden");
  await recordButtons(page);
  await expect(dialog).toHaveAttribute("data-spinner", "counter");
  await expect(page.locator(".re-lightbox-toolbar")).toHaveCSS("opacity", "1");
  await expect(page.locator(".re-lightbox-toolbar-end")).toHaveCSS(
    "opacity",
    "0",
  );
  expect(await page.evaluate(() => (window as Window).marks.rise)).toBe(0);
});

test("without a counter in the corner the spinner stands there alone, after the page's own slot", async ({
  page,
}) => {
  await mount(
    page,
    "<style>.no-counter .re-lightbox-counter{display:none}</style>",
    ["lightbox/base.css", "lightbox/theme.css"],
  );
  serveImages(() => ({ delay: 60_000 }));
  const dialog = page.locator("dialog");
  const spinner = page.getByRole("status", { name: "Loading" });
  const cases: [Record<string, unknown>, number][] = [
    [{ controls: { counter: false } }, 3],
    [{ className: "no-counter" }, 3],
    [{}, 1],
  ];
  for (const [options, count] of cases) {
    await create(page, options);
    await open(page, slowItems(count));
    await expect(dialog).toHaveAttribute("data-spinner", "corner");
    expect(await spinner.boundingBox()).toEqual({
      x: 16,
      y: 23,
      width: 26,
      height: 26,
    });
    await page.evaluate(() => (window as Window).lightbox.close());
  }

  await page.evaluate(async () => {
    const { createLightbox } = await import("/modules/lightbox/index.js");
    const lightbox = createLightbox({
      history: false,
      controls: { counter: false },
      slots: {
        toolbarStart: ({ document }: { document: Document }) => {
          const node = document.createElement("p");
          node.className = "title";
          node.textContent = "Monday";
          return { node };
        },
      },
    });
    Object.assign(window, { lightbox });
  });
  await open(page, slowItems(3));
  await expect(dialog).toHaveAttribute("data-spinner", "corner");
  const title = page.locator(".title");
  const right = (box: { x: number; width: number } | null) =>
    (box?.x ?? 0) + (box?.width ?? 0);
  expect((await spinner.boundingBox())?.x).toBeCloseTo(
    right(await title.boundingBox()) + 8,
    0,
  );
  await page.setViewportSize({ width: 320, height: 640 });
  const zoom = page.locator(".re-lightbox-zoom");
  for (const whiteSpace of ["normal", "nowrap"]) {
    await title.evaluate((node, value) => {
      node.textContent = "Monday, 25 September 2026";
      node.style.whiteSpace = value;
    }, whiteSpace);
    const disc = await spinner.boundingBox();
    const text = await title.boundingBox();
    const button = await zoom.boundingBox();
    expect(right(disc)).toBeLessThanOrEqual(button?.x ?? 0);
    expect(disc?.y).toBeGreaterThanOrEqual(
      (text?.y ?? 0) + (text?.height ?? 0),
    );
  }
});

test("the spinner leaves a counter that a narrower screen hides", async ({
  page,
}) => {
  await mount(
    page,
    "<style>@media (max-width:400px){.re-lightbox-counter{display:none}}</style>",
    ["lightbox/base.css", "lightbox/theme.css"],
  );
  serveImages(() => ({ delay: 60_000 }));
  await create(page);
  await open(page, slowItems(3));
  const dialog = page.locator("dialog");
  await expect(dialog).toHaveAttribute("data-spinner", "counter");
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(dialog).toHaveAttribute("data-spinner", "corner");
});

test("the counter's digits stay in place beside the spinner on a right-to-left page", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  serveImages((path) => ({ delay: path.includes("slow") ? 60_000 : 0 }));
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
  });
  await create(page);
  await open(page, [
    ...slowItems(1),
    { src: "/img/quick-1200x800.jpg", width: 1200, height: 800 },
  ]);
  const dialog = page.locator("dialog");
  const travel = travelOf(page, ".re-lightbox-counter-number:last-child");
  await expect(dialog).toHaveAttribute("data-spinner", "counter");
  await page.waitForTimeout(300);
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect(dialog).not.toHaveAttribute("data-spinner");
  expect(await travel).toBeLessThan(0.5);
});

test("the spinner never moves the buttons on a 320px screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  serveImages(() => ({ delay: 60_000 }));
  await create(page, {
    controls: { download: true, fullscreen: true, slideshow: true },
  });
  await open(page, [
    ...slowItems(1),
    { src: "/img/quick-1200x800.jpg", width: 1200, height: 800 },
  ]);
  const dialog = page.locator("dialog");
  const travel = travelOf(page, ".re-lightbox-close");
  await expect(dialog).toHaveAttribute("data-spinner", "counter");
  await page.waitForTimeout(300);
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect(dialog).not.toHaveAttribute("data-spinner");
  expect(await travel).toBeLessThan(0.5);
});

test("the spinner follows the current photo and shows while it is zoomed", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  serveImages((path) => ({ delay: path.includes("slow") ? 60_000 : 0 }));
  await create(page);
  await open(page, [
    { src: "/img/quick-1200x800.jpg", width: 1200, height: 800 },
    ...slowItems(1),
  ]);
  const dialog = page.locator("dialog");
  const spinner = page.getByRole("status", { name: "Loading" });
  await expect.poll(() => shown(page)).toBe("/img/quick-1200x800.jpg");
  await page.waitForTimeout(500);
  await expect(spinner).toHaveCount(0);

  await page.evaluate(() => (window as Window).lightbox.next());
  await expect(spinner).toHaveCount(1);
  await page.evaluate(() => (window as Window).lightbox.zoomTo(2));
  await expect(dialog).toHaveAttribute("data-zoomed", "true");
  await page.waitForTimeout(400);
  await expect(page.locator(".re-lightbox-counter")).toBeVisible();
  await expect(page.locator(".re-lightbox-toolbar-start")).toHaveCSS(
    "opacity",
    "1",
  );
  await page.evaluate(() => (window as Window).lightbox.zoomTo(1));

  await page.evaluate(() => (window as Window).lightbox.goTo(0));
  await expect(spinner).toHaveCount(0);
  await expect(dialog).not.toHaveAttribute("data-spinner");
});

test("a failed image offers a retry that loads the same file, while paging goes on", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  let status = 404;
  const requests = serveImages((path) => ({
    status: path.includes("broken") ? status : 200,
  }));
  await create(page);
  await open(page, [
    { src: "/img/broken-1200x800.jpg", width: 1200, height: 800 },
    { src: "/img/next-1200x800.jpg", width: 1200, height: 800 },
  ]);
  const error = page.locator('.re-lightbox-error[role="status"]');
  await expect(error).toContainText("Image could not be loaded.");
  const retry = error.getByRole("button", { name: "Try again" });
  await expect(retry).toBeVisible();

  await page.evaluate(() => (window as Window).lightbox.next());
  await expect.poll(() => shown(page)).toBe("/img/next-1200x800.jpg");
  await page.keyboard.press("ArrowLeft");
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().index),
    )
    .toBe(0);

  // A press on a strip that still glides, or scrolled in the last 100ms, stops it and is not a click.
  await expect
    .poll(() =>
      page
        .locator(".re-lightbox-viewport")
        .evaluate(
          (viewport: HTMLElement) =>
            viewport.scrollLeft === 0 && !viewport.style.scrollSnapType,
        ),
    )
    .toBe(true);
  await page.waitForTimeout(150);
  status = 200;
  await retry.click();
  await expect(error).toHaveCount(0);
  await expect.poll(() => shown(page)).toBe("/img/broken-1200x800.jpg");
  await expect(page.locator(".re-lightbox-frame[data-error]")).toHaveCount(0);
  expect(requests.filter((path) => path.includes("broken"))).toHaveLength(2);
});

test("the open flight shows the tile's pixels on every frame when the item has no preview", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  serveImages((path) => ({
    delay: path.includes("full") ? 1500 : 0,
  }));
  await page.evaluate(async () => {
    const tile = document.createElement("img");
    tile.className = "tile";
    tile.src = "/img/tile-300x200.jpg";
    tile.style.cssText =
      "display:block;width:300px;height:200px;margin:40px;object-fit:cover";
    document.body.append(tile);
    await tile.decode();
  });
  await create(page);
  const frames = page.evaluate(
    () =>
      new Promise<{ pixels: boolean; tile: boolean }[]>((resolve) => {
        const samples: { pixels: boolean; tile: boolean }[] = [];
        const tile = document.querySelector<HTMLImageElement>(".tile");
        const tick = () => {
          const image =
            document.querySelector<HTMLImageElement>(".re-lightbox-image");
          if (image)
            samples.push({
              pixels: image.complete && image.naturalWidth > 0,
              tile: image.currentSrc === tile?.currentSrc,
            });
          if (document.querySelector("dialog")?.dataset.phase === "open")
            resolve(samples);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.evaluate(() =>
    (window as Window).lightbox.open([
      {
        src: "/img/full-1200x800.jpg",
        width: 1200,
        height: 800,
        origin: document.querySelector(".tile"),
      },
    ]),
  );
  const samples = await frames;
  expect(samples.length).toBeGreaterThan(5);
  expect(samples.filter((sample) => !sample.pixels || !sample.tile)).toEqual(
    [],
  );
});

test("without a size the frame fits the screen at the tile's proportions, then takes the file's around the same center", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css"]);
  let release = () => {};
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  serveImages(() => ({}));
  route(async ({ pathname }) => {
    if (pathname === "/img/wide-1200x600.jpg") await arrived;
    return undefined;
  });
  await page.evaluate(async () => {
    const tile = document.createElement("img");
    tile.className = "tile";
    tile.src = "/img/tile-300x200.jpg";
    tile.style.cssText =
      "display:block;width:150px;height:150px;object-fit:cover";
    document.body.append(tile);
    await tile.decode();
  });
  await create(page);
  await page.evaluate(() =>
    (window as Window).lightbox.open([
      {
        src: "/img/wide-1200x600.jpg",
        origin: document.querySelector(".tile"),
      },
    ]),
  );
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  const frame = page.locator(".re-lightbox-frame");
  const before = await frame.boundingBox();
  release();
  await expect(frame).not.toHaveAttribute("data-loading");
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().isAnimating),
    )
    .toBe(false);
  const after = await frame.boundingBox();
  if (!before || !after) throw new Error("Missing frame");
  expect(Math.round(before.width)).toBe(936);
  expect(before.width / before.height).toBeCloseTo(1.5, 2);
  expect(after.width / after.height).toBeCloseTo(2, 2);
  expect(after.x + after.width / 2).toBeCloseTo(before.x + before.width / 2, 0);
  expect(after.y + after.height / 2).toBeCloseTo(
    before.y + before.height / 2,
    0,
  );
});

test("a file without a size that is smaller than the screen shrinks the frame to it on landing instead of snapping", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  serveImages(() => ({}));
  await create(page);
  await open(page, [
    {
      src: "/img/small-400x300.jpg",
      previewSrc:
        "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='40'%20height='30'/%3E",
    },
  ]);
  const widths = await framesUntilIdle(
    page,
    "Math.round(document.querySelector('.re-lightbox-frame')?.getBoundingClientRect().width ?? 0)",
    600,
  );
  expect(widths[0]).toBeGreaterThan(800);
  expect(widths.at(-1)).toBe(400);
  expect(
    widths.filter((width) => width > 410 && width < widths[0] - 10).length,
  ).toBeGreaterThan(2);
});

test("bindLightboxGallery opens the file a link points to", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const requests = serveImages(() => ({}));
  await page.evaluate(async () => {
    const root = document.createElement("div");
    root.innerHTML = `<a href="/img/large-1200x800.jpg"><img src="/img/small-300x200.jpg" alt="Small" style="width:300px"></a>`;
    document.body.append(root);
    await root.querySelector("img")?.decode();
    const { bindLightboxGallery, createLightbox, lightboxItemFromElement } =
      await import("/modules/lightbox/index.js");
    const lightbox = createLightbox({ history: false });
    bindLightboxGallery(root, lightbox);
    Object.assign(window, {
      lightbox,
      item: lightboxItemFromElement(root.querySelector("a") as HTMLElement),
    });
  });
  expect(
    await page.evaluate(
      () => (window as unknown as { item: { src: string } }).item.src,
    ),
  ).toBe("/img/large-1200x800.jpg");
  await page.getByRole("img", { name: "Small" }).click();
  await expect.poll(() => shown(page)).toBe("/img/large-1200x800.jpg");
  expect(requests).toContain("/img/large-1200x800.jpg");
});

test.describe("sizes from a srcset on a 1440px screen", () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

  const responsive = {
    src: "/img/p-3600x2400.jpg",
    srcset:
      "/img/p-900x600.jpg 900w, /img/p-1800x1200.jpg 1800w, /img/p-3600x2400.jpg 3600w",
  };

  test("a srcset photo without a size opened from a small tile fits the screen and skips the tile-sized file", async ({
    page,
  }) => {
    await mount(page, "", ["lightbox/base.css"]);
    const requests = serveImages(() => ({}));
    await page.evaluate(async () => {
      const tile = document.createElement("img");
      tile.className = "tile";
      tile.src = "/img/tile-300x200.jpg";
      tile.style.cssText = "display:block;width:150px;height:100px";
      document.body.append(tile);
      await tile.decode();
    });
    await create(page);
    await page.evaluate(
      (item) =>
        (window as Window).lightbox.open([
          { ...item, origin: document.querySelector(".tile") },
        ]),
      responsive,
    );
    const frame = page.locator(".re-lightbox-frame");
    await expect(frame).not.toHaveAttribute("data-loading");
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    const box = await frame.boundingBox();
    expect([Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)]).toEqual(
      [1254, 836],
    );
    expect(requests).not.toContain("/img/p-900x600.jpg");
  });

  test("a srcset photo whose sizes picks a small candidate still takes its size from the widest one", async ({
    page,
  }) => {
    await mount(page, "", ["lightbox/base.css"]);
    serveImages(() => ({}));
    await create(page);
    await open(page, [{ ...responsive, sizes: "300px" }]);
    const frame = page.locator(".re-lightbox-frame");
    await expect(frame).not.toHaveAttribute("data-loading");
    await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
    await expect.poll(() => shown(page)).toBe("/img/p-900x600.jpg");
    const box = await frame.boundingBox();
    expect([Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)]).toEqual(
      [1254, 836],
    );
  });
});

test.describe("a responsive tile at 2x", () => {
  test.use({ deviceScaleFactor: 2 });

  test("lightboxItemFromElement reads the shown file's own width, not the tile's CSS size", async ({
    page,
  }) => {
    await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
    serveImages(() => ({}));
    const item = await page.evaluate(async () => {
      const image = document.createElement("img");
      image.srcset = "/img/a-300x200.jpg 300w, /img/a-1200x800.jpg 1200w";
      image.sizes = "300px";
      image.src = "/img/a-300x200.jpg";
      image.style.width = "300px";
      document.body.append(image);
      await image.decode();
      const { lightboxItemFromElement } = await import(
        "/modules/lightbox/index.js"
      );
      const item = lightboxItemFromElement(image);
      if (!item) throw new Error("No item");
      const { src, width, height } = item;
      return { src: new URL(src ?? "").pathname, width, height };
    });
    expect(item).toEqual({
      src: "/img/a-1200x800.jpg",
      width: 1200,
      height: 800,
    });
  });
});

test("a sharper file that decodes during a drag waits for the release before it moves the zoomed photo", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  let release = () => {};
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  serveImages(() => ({}));
  route(async ({ pathname }) => {
    if (pathname === "/img/p-3600x2700.jpg") await arrived;
    return undefined;
  });
  await create(page);
  await open(page, [
    {
      src: "/img/p-3600x2700.jpg",
      srcset: "/img/p-1200x900.jpg 1200w, /img/p-3600x2700.jpg 3600w",
      width: 3600,
      height: 2700,
    },
  ]);
  await expect.poll(() => shown(page)).toBe("/img/p-1200x900.jpg");
  const asked = page.waitForRequest("http://reuse.test/img/p-3600x2700.jpg");
  await page.evaluate(() =>
    (window as Window).lightbox.zoomTo(2, { x: 5000, y: 0 }),
  );
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().isAnimating),
    )
    .toBe(false);
  await asked;
  const frame = page.locator(".re-lightbox-frame");
  const right = async () => {
    const box = await frame.boundingBox();
    return Math.round((box?.x ?? 0) + (box?.width ?? 0));
  };
  const edge = await right();
  await page.mouse.move(500, 350);
  await page.mouse.down();
  for (let step = 1; step <= 10; step++)
    await page.mouse.move(500 - step * 20, 350);
  const stretched = await right();
  expect(stretched).toBeLessThan(edge);
  const answered = page.waitForResponse(
    "http://reuse.test/img/p-3600x2700.jpg",
  );
  release();
  await answered;
  await page.evaluate(async () => {
    const image = new Image();
    image.src = "/img/p-3600x2700.jpg";
    await image.decode();
    for (let frame = 0; frame < 3; frame++)
      await new Promise(requestAnimationFrame);
  });
  expect(await right()).toBe(stretched);
  await page.mouse.up();
  await expect.poll(() => shown(page)).toBe("/img/p-3600x2700.jpg");
  await expect.poll(right).toBe(edge);
});

test("an SVG at a URL without an extension takes its viewBox size and zooms like a vector", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  route(({ pathname }) =>
    pathname === "/vector"
      ? {
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="#5a8"/></svg>',
        }
      : undefined,
  );
  await create(page);
  await open(page, [{ src: "/vector" }]);
  const frame = page.locator(".re-lightbox-frame");
  await expect(frame).not.toHaveAttribute("data-loading");
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  const box = await frame.boundingBox();
  expect([Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)]).toEqual([
    800, 400,
  ]);
  await page.evaluate(() => (window as Window).lightbox.zoomTo(4));
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window).lightbox.getState().zoom.scale),
    )
    .toBe(4);
});

test("a photo at a URL without an extension costs no HEAD request", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const methods: string[] = [];
  route((url, method) => {
    if (`${url.pathname}${url.search}` !== "/cdn/photo?w=1200")
      return undefined;
    methods.push(method);
    return {
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#5a8"/></svg>',
    };
  });
  await create(page);
  await open(page, [
    { src: "/cdn/photo?w=1200", previewSrc: "/cdn/photo?w=1200" },
  ]);
  const frame = page.locator(".re-lightbox-frame");
  await expect(frame).not.toHaveAttribute("data-loading");
  await expect(page.locator("dialog")).toHaveAttribute("data-phase", "open");
  expect(methods.filter((method) => method === "HEAD")).toEqual([]);
});

test("a raster at a URL without an extension replaces its preview after one GET", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const png = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 800;
      const context = canvas.getContext("2d");
      if (context) context.fillStyle = "#5a8";
      context?.fillRect(0, 0, 1200, 800);
      return canvas.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );
  const methods: string[] = [];
  route(async (url, method) => {
    if (`${url.pathname}${url.search}` !== "/cdn/raster?w=1200")
      return undefined;
    methods.push(method);
    if (method === "HEAD")
      await new Promise((resolve) => setTimeout(resolve, 3000));
    return { contentType: "image/png", body: png };
  });
  await create(page);
  await open(page, [
    {
      src: "/cdn/raster?w=1200",
      previewSrc:
        "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='120'%20height='80'/%3E",
      width: 1200,
      height: 800,
    },
  ]);
  await expect.poll(() => shown(page), { timeout: 2000 }).toBe("/cdn/raster");
  expect(methods).toEqual(["GET"]);
});

const photos = Array.from({ length: 8 }, (_, index) => ({
  src: `/img/photo-${index + 1}-1200x800.jpg`,
  width: 1200,
  height: 800,
}));

test("neighbors load only after the current photo has decoded", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const requests = serveImages((path) => ({
    delay: path.includes("photo-5") ? 600 : 0,
  }));
  await create(page);
  await open(page, photos, 4);
  await page.waitForTimeout(400);
  expect(requests).toEqual(["/img/photo-5-1200x800.jpg"]);
  await expect
    .poll(() => [...requests].sort())
    .toEqual([
      "/img/photo-4-1200x800.jpg",
      "/img/photo-5-1200x800.jpg",
      "/img/photo-6-1200x800.jpg",
    ]);
});

test("neighbors load nearest first in the direction of the last move", async ({
  page,
}) => {
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const requests = serveImages(() => ({}));
  await create(page, { preload: 2 });
  const gallery = Array.from({ length: 30 }, (_, index) => ({
    src: `/img/photo-${index + 1}-1200x800.jpg`,
    width: 1200,
    height: 800,
  }));
  const loaded = async (total: number) => {
    await expect.poll(() => requests.length).toBe(total);
    return requests
      .slice(total - 5)
      .map((path) => Number(/photo-(\d+)-/.exec(path)?.[1]));
  };
  await open(page, gallery, 10);
  expect(await loaded(5)).toEqual([11, 12, 10, 13, 9]);
  await page.evaluate(() => (window as Window).lightbox.goTo(20));
  expect(await loaded(10)).toEqual([21, 22, 20, 23, 19]);
  await page.evaluate(() => (window as Window).lightbox.goTo(5));
  expect(await loaded(15)).toEqual([6, 5, 7, 4, 8]);
  await page.waitForTimeout(300);
  expect(requests).toHaveLength(15);
});

test("Save-Data loads only the current photo", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, "connection", {
      configurable: true,
      get: () => ({ saveData: true }),
    }),
  );
  await mount(page, "", ["lightbox/base.css", "lightbox/theme.css"]);
  const requests = serveImages(() => ({}));
  await create(page);
  await open(page, photos, 4);
  await expect.poll(() => shown(page)).toBe("/img/photo-5-1200x800.jpg");
  await page.waitForTimeout(500);
  expect(requests).toEqual(["/img/photo-5-1200x800.jpg"]);
  await page.evaluate(() => (window as Window).lightbox.next());
  await expect.poll(() => shown(page)).toBe("/img/photo-6-1200x800.jpg");
  expect(requests).toEqual([
    "/img/photo-5-1200x800.jpg",
    "/img/photo-6-1200x800.jpg",
  ]);
});
