import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import type { Page } from "@playwright/test";

const root = join(import.meta.dirname, "../..");
const types: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
};

// The page every browser test starts from: an import map to the built packages and the given styles.
export function html(body: string, styles: string[] = []) {
  return `<!doctype html><html><head><meta charset="utf-8">
<script type="importmap">{"imports":{
  "@reuse-sh/carousel":"/modules/carousel/index.js",
  "@reuse-sh/carousel/controls":"/modules/carousel/controls.js",
  "@reuse-sh/annotations":"/modules/annotations/index.js",
  "@reuse-sh/avatars":"/modules/avatars/index.js",
  "@reuse-sh/interactions":"/modules/interactions/index.js",
  "@reuse-sh/loaders":"/modules/loaders/index.js",
  "@reuse-sh/gradients":"/modules/gradients/index.js",
  "@reuse-sh/lightbox":"/modules/lightbox/index.js",
  "@reuse-sh/lightbox/carousel":"/modules/lightbox/carousel.js",
  "@reuse-sh/lightbox/video":"/modules/lightbox/video.js",
  "@reuse-sh/lightbox/embed":"/modules/lightbox/embed.js",
  "@reuse-sh/gallery":"/modules/gallery/index.js",
  "@reuse-sh/stage":"/modules/stage/index.js",
  "@reuse-sh/charts":"/modules/charts/index.js",
  "@reuse-sh/core/escape-html":"/modules/core/escape-html.js"
}}</script>
${styles.map((href) => `<link rel="stylesheet" href="/modules/${href}">`).join("")}
<style>body{margin:0}</style></head><body>${body}</body></html>`;
}

// Reads the built packages at /modules/<package>/<file>, the way a plain page would load them.
export async function moduleFile(pathname: string) {
  const match = /^\/modules\/([a-z-]+)\/(.+)$/.exec(pathname);
  if (!match) return undefined;
  const file = normalize(join(root, "packages", match[1], "dist", match[2]));
  if (!file.startsWith(join(root, "packages"))) return undefined;
  return {
    contentType: types[extname(file)] ?? "application/octet-stream",
    body: await readFile(file),
  };
}

export async function mount(
  page: Page,
  body: string,
  styles: string[] = [],
  origin = "http://reuse.test",
) {
  await page.route(`${origin}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") {
      await route.fulfill({
        contentType: "text/html",
        body: html(body, styles),
      });
      return;
    }
    await route.fulfill((await moduleFile(pathname)) ?? { status: 404 });
  });
  await page.goto(`${origin}/`);
}

// Samples a numeric expression on every animation frame until it stays unchanged for `idle` ms.
export async function framesUntilIdle(
  page: Page,
  expression: string,
  idle = 300,
): Promise<number[]> {
  return page.evaluate(
    ([source, quiet]) =>
      new Promise<number[]>((resolve) => {
        const read = new Function(`return (${source})`) as () => number;
        const values: number[] = [];
        let changed = performance.now();
        const tick = () => {
          const value = read();
          if (values.at(-1) !== value) {
            values.push(value);
            changed = performance.now();
          }
          if (performance.now() - changed > quiet) resolve(values);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    [expression, idle] as const,
  );
}

export function photo(index: number) {
  const hue = (index * 47) % 360;
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="hsl(${hue} 60% 55%)"/></svg>`,
  )}`;
}

export type Point = { x: number; y: number };

// WebKit reports no maxTouchPoints under touch emulation, so ask for a coarse pointer instead.
async function hasTouch(page: Page) {
  return page.evaluate(() => matchMedia("(pointer: coarse)").matches);
}

function isChromium(page: Page) {
  return page.context().browser()?.browserType().name() === "chromium";
}

type TouchPhase = "start" | "move" | "end" | "cancel";

export async function synthesizeTouches(
  page: Page,
  type: TouchPhase,
  points: Point[],
  first = 0,
  time?: number,
) {
  await page.evaluate(
    ([phase, fingers, offset, due]) => {
      // WebKit throws when a page captures a synthesized pointer, which a real finger never does.
      const capture = Element.prototype.setPointerCapture;
      if (!("synthesized" in capture))
        Element.prototype.setPointerCapture = Object.assign(
          function (this: Element, id: number) {
            try {
              capture.call(this, id);
            } catch {}
          },
          { synthesized: true },
        );
      const pointer = {
        start: "pointerdown",
        move: "pointermove",
        end: "pointerup",
        cancel: "pointercancel",
      }[phase];
      const touch = {
        start: "touchstart",
        move: "touchmove",
        end: "touchend",
        cancel: "touchcancel",
      }[phase];
      const target = document.elementFromPoint(fingers[0].x, fingers[0].y);
      if (!target) return;
      const stamped = <T extends Event>(event: T) => {
        if (due !== undefined)
          Object.defineProperty(event, "timeStamp", {
            value: due - performance.timeOrigin,
          });
        return event;
      };
      let touches: Touch[] = [];
      try {
        touches = fingers.map(
          (finger, identifier) =>
            new Touch({
              identifier,
              target,
              clientX: finger.x,
              clientY: finger.y,
            }),
        );
      } catch {
        // WebKit has no Touch constructor; its pages get the pointer events alone.
      }
      fingers.forEach((finger, index) => {
        target.dispatchEvent(
          stamped(
            new PointerEvent(pointer, {
              bubbles: true,
              cancelable: true,
              composed: true,
              pointerId: 100 + offset + index,
              pointerType: "touch",
              isPrimary: offset + index === 0,
              clientX: finger.x,
              clientY: finger.y,
              buttons: phase === "end" || phase === "cancel" ? 0 : 1,
            }),
          ),
        );
      });
      if (touches.length > 0)
        target.dispatchEvent(
          stamped(
            new TouchEvent(touch, {
              bubbles: true,
              cancelable: true,
              composed: true,
              touches: phase === "end" || phase === "cancel" ? [] : touches,
              targetTouches:
                phase === "end" || phase === "cancel" ? [] : touches,
              changedTouches: touches,
            }),
          ),
        );
    },
    [type, points, first, time] as const,
  );
}

// Steps follow the clock because some engines' input calls take longer than a frame. A fixed step
// keeps every point of a path whose shape matters, and a late call then only starts later.
async function* timeline(page: Page, duration: number, step = 0) {
  yield 0;
  const start = Date.now();
  if (step) {
    for (let due = step; due < duration; due += step) {
      await page.waitForTimeout(Math.max(0, start + due - Date.now()));
      yield due / duration;
    }
    yield 1;
    return;
  }
  for (let share = 0; share < 1; ) {
    await page.waitForTimeout(16);
    share = Math.min(1, (Date.now() - start) / duration);
    yield share;
  }
}

// Only CDP touches are trusted, and browsers scroll natively only for trusted input.
async function touchPath(
  page: Page,
  duration: number,
  at: (share: number) => Point[],
  hold: number,
  last: "end" | "cancel" = "end",
  step?: number,
) {
  const cdp = isChromium(page)
    ? await page.context().newCDPSession(page)
    : undefined;
  // A busy machine delivers input late, so each touch carries the time its point was due.
  const start = Date.now();
  let previous: Point[] = [];
  const send = async (phase: TouchPhase, points: Point[], due: number) => {
    // CDP keeps a finger that a touchMove leaves out, so a dropped finger ends on its own.
    const lifted =
      phase === "move" ? previous.slice(points.length) : ([] as Point[]);
    previous = points;
    if (!cdp) {
      if (lifted.length)
        await synthesizeTouches(
          page,
          "end",
          lifted,
          points.length,
          start + due,
        );
      return synthesizeTouches(page, phase, points, 0, start + due);
    }
    const type = {
      start: "touchStart",
      move: "touchMove",
      end: "touchEnd",
      cancel: "touchCancel",
    } as const;
    const timestamp = (start + due) / 1000;
    if (lifted.length)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        timestamp,
        touchPoints: lifted.map((point, index) => ({
          ...point,
          id: points.length + index,
        })),
      });
    await cdp.send("Input.dispatchTouchEvent", {
      type: type[phase],
      timestamp,
      touchPoints:
        phase === "end" || phase === "cancel"
          ? []
          : points.map((point, id) => ({ ...point, id })),
    });
  };
  for await (const share of timeline(page, duration, step))
    await send(share === 0 ? "start" : "move", at(share), share * duration);
  if (hold > 0) await page.waitForTimeout(hold);
  await send(last, at(1), duration + hold);
  await cdp?.detach();
}

// Taps in one input session, so a double tap stays inside its time window.
export async function tap(
  page: Page,
  point: Point,
  { count = 1, gap = 60 }: { count?: number; gap?: number } = {},
) {
  const cdp = isChromium(page)
    ? await page.context().newCDPSession(page)
    : undefined;
  for (let index = 0; index < count; index++) {
    if (index > 0) await page.waitForTimeout(gap);
    for (const phase of ["start", "end"] as const) {
      if (!cdp) await synthesizeTouches(page, phase, [point]);
      else
        await cdp.send("Input.dispatchTouchEvent", {
          type: phase === "start" ? "touchStart" : "touchEnd",
          touchPoints: phase === "start" ? [{ ...point, id: 0 }] : [],
        });
    }
  }
  await cdp?.detach();
}

export async function swipe(
  page: Page,
  from: Point,
  to: Point,
  {
    speed = 1,
    hold = 0,
    cancel = false,
  }: { speed?: number; hold?: number; cancel?: boolean } = {},
) {
  const duration = Math.hypot(to.x - from.x, to.y - from.y) / speed;
  const at = (share: number): Point => ({
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
  });
  if (await hasTouch(page)) {
    await touchPath(
      page,
      duration,
      (share) => [at(share)],
      hold,
      cancel ? "cancel" : "end",
    );
    return;
  }
  await mousePath(page, duration, at, hold);
}

// One vertical drag of a hand: each leg goes to an offset from the start in the given time,
// speeding up and slowing down the way a wrist does, and the release comes `hold` ms later.
export async function pull(
  page: Page,
  from: Point,
  legs: readonly (readonly [offset: number, duration: number])[],
  hold: number,
) {
  const total = legs.reduce((sum, [, duration]) => sum + duration, 0);
  const at = (share: number): Point => {
    let time = share * total;
    let y = 0;
    for (const [offset, duration] of legs) {
      const t = Math.min(1, time / duration);
      if (t > 0) y += (offset - y) * t ** 3 * (10 - 15 * t + 6 * t * t);
      time -= duration;
      if (time <= 0) break;
    }
    return { x: from.x, y: from.y + y };
  };
  const frame = 1000 / 60;
  if (await hasTouch(page))
    await touchPath(page, total, (share) => [at(share)], hold, "end", frame);
  else await mousePath(page, total, at, hold, frame);
}

// Each mouse event carries the time its point was due, as touches do; only CDP sets that
// time on trusted input, so the other engines get synthesized pointer events.
async function mousePath(
  page: Page,
  duration: number,
  at: (share: number) => Point,
  hold: number,
  step?: number,
) {
  const cdp = isChromium(page)
    ? await page.context().newCDPSession(page)
    : undefined;
  const start = Date.now();
  const send = async (phase: "down" | "move" | "up", due: number) => {
    const point = at(Math.min(1, due / duration));
    const pressed = phase === "down" || (phase === "move" && due > 0);
    if (cdp) {
      await cdp.send("Input.dispatchMouseEvent", {
        type: { down: "mousePressed", move: "mouseMoved", up: "mouseReleased" }[
          phase
        ] as "mouseMoved",
        x: point.x,
        y: point.y,
        button: phase === "move" && !pressed ? "none" : "left",
        buttons: pressed ? 1 : 0,
        clickCount: phase === "move" ? 0 : 1,
        timestamp: (start + due) / 1000,
      });
      return;
    }
    await page.evaluate(
      ([type, x, y, buttons, time]) => {
        const capture = Element.prototype.setPointerCapture;
        if (!("synthesized" in capture))
          Element.prototype.setPointerCapture = Object.assign(
            function (this: Element, id: number) {
              try {
                capture.call(this, id);
              } catch {}
            },
            { synthesized: true },
          );
        const event = new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          clientX: x,
          clientY: y,
          button: type === "pointermove" ? -1 : 0,
          buttons,
        });
        Object.defineProperty(event, "timeStamp", {
          value: time - performance.timeOrigin,
        });
        document.elementFromPoint(x, y)?.dispatchEvent(event);
      },
      [
        { down: "pointerdown", move: "pointermove", up: "pointerup" }[phase],
        point.x,
        point.y,
        pressed ? 1 : 0,
        start + due,
      ] as const,
    );
  };
  for await (const share of timeline(page, duration, step)) {
    await send("move", share * duration);
    if (share === 0) await send("down", 0);
  }
  if (hold > 0) await page.waitForTimeout(hold);
  await send("up", duration + hold);
  await cdp?.detach();
}

export async function pinch(
  page: Page,
  center: Point,
  { from, to, duration = 160 }: { from: number; to: number; duration?: number },
) {
  await touchPath(
    page,
    duration,
    (share) => {
      const gap = from + (to - from) * share;
      return [
        { x: center.x - gap / 2, y: center.y },
        { x: center.x + gap / 2, y: center.y },
      ];
    },
    0,
  );
}

// Two fingers pinch from one gap to another, then the second lifts and the first moves by pan.
export async function pinchThenPan(
  page: Page,
  center: Point,
  {
    from,
    to,
    pan,
    duration = 400,
  }: { from: number; to: number; pan: Point; duration?: number },
) {
  await touchPath(
    page,
    duration,
    (share) => {
      if (share < 0.5) {
        const gap = from + (to - from) * share * 2;
        return [
          { x: center.x - gap / 2, y: center.y },
          { x: center.x + gap / 2, y: center.y },
        ];
      }
      const moved = (share - 0.5) * 2;
      return [
        { x: center.x - to / 2 + pan.x * moved, y: center.y + pan.y * moved },
      ];
    },
    0,
  );
}

// Browsers report a trackpad pinch as a wheel event with ctrlKey set.
export async function ctrlWheel(page: Page, point: Point, deltaY: number) {
  if (await hasTouch(page)) {
    await page.evaluate(
      ([at, delta]) =>
        document.elementFromPoint(at.x, at.y)?.dispatchEvent(
          new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            ctrlKey: true,
            clientX: at.x,
            clientY: at.y,
            deltaY: delta,
          }),
        ),
      [point, deltaY] as const,
    );
    return;
  }
  await page.mouse.move(point.x, point.y);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, deltaY);
  await page.keyboard.up("Control");
}

// Safari reports a trackpad pinch as gesture events; plain events carry their fields here.
export async function safariPinch(
  page: Page,
  point: Point,
  { scale, steps = 10 }: { scale: number; steps?: number },
) {
  for (let step = 0; step <= steps + 1; step++) {
    const type =
      step === 0
        ? "gesturestart"
        : step > steps
          ? "gestureend"
          : "gesturechange";
    const current = 1 + ((scale - 1) * Math.min(step, steps)) / steps;
    await page.evaluate(
      ([name, at, value]) => {
        const event = new Event(name, { bubbles: true, cancelable: true });
        Object.defineProperties(event, {
          scale: { value },
          rotation: { value: 0 },
          clientX: { value: at.x },
          clientY: { value: at.y },
        });
        document.elementFromPoint(at.x, at.y)?.dispatchEvent(event);
      },
      [type, point, current] as const,
    );
    if (step <= steps) await page.waitForTimeout(16);
  }
}

export type LayoutReads = {
  total: number;
  insideListener: Record<string, number>;
  eventsHandled: Record<string, number>;
};

// Call before mount: it wraps listeners as the page adds them.
export async function countLayoutReads(page: Page) {
  await page.addInitScript(() => {
    const watched = new Set([
      "pointermove",
      "wheel",
      "scroll",
      "gesturechange",
    ]);
    const reads = {
      total: 0,
      insideListener: {} as Record<string, number>,
      eventsHandled: {} as Record<string, number>,
    };
    const seen = new WeakSet<Event>();
    let current: string | undefined;
    const counted = <T extends (...args: never[]) => unknown>(read: T) =>
      function (this: unknown, ...args: Parameters<T>): ReturnType<T> {
        reads.total++;
        if (current)
          reads.insideListener[current] =
            (reads.insideListener[current] ?? 0) + 1;
        return read.apply(this, args) as ReturnType<T>;
      };
    Element.prototype.getBoundingClientRect = counted(
      Element.prototype.getBoundingClientRect,
    );
    window.getComputedStyle = counted(window.getComputedStyle);
    const wrappers = new WeakMap<object, Map<string, EventListener>>();
    const wrapperOf = (
      type: string,
      listener: EventListenerOrEventListenerObject,
    ) => {
      const byType = wrappers.get(listener) ?? new Map<string, EventListener>();
      wrappers.set(listener, byType);
      let wrapper = byType.get(type);
      if (!wrapper) {
        wrapper = function (this: unknown, event: Event) {
          if (!seen.has(event)) {
            seen.add(event);
            reads.eventsHandled[type] = (reads.eventsHandled[type] ?? 0) + 1;
          }
          const outer = current;
          current = type;
          try {
            return typeof listener === "function"
              ? listener.call(this, event)
              : listener.handleEvent(event);
          } finally {
            current = outer;
          }
        };
        byType.set(type, wrapper);
      }
      return wrapper;
    };
    const add = EventTarget.prototype.addEventListener;
    const remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (
      type,
      listener,
      options,
    ) {
      if (!listener || !watched.has(type))
        return add.call(this, type, listener, options);
      return add.call(this, type, wrapperOf(type, listener), options);
    };
    EventTarget.prototype.removeEventListener = function (
      type,
      listener,
      options,
    ) {
      if (!listener || !watched.has(type))
        return remove.call(this, type, listener, options);
      return remove.call(this, type, wrapperOf(type, listener), options);
    };
    Object.assign(window, { __layoutReads: reads });
  });
  return {
    read: () =>
      page.evaluate(() =>
        structuredClone(
          (window as unknown as { __layoutReads: LayoutReads }).__layoutReads,
        ),
      ),
  };
}

export async function recordFrames(page: Page) {
  await page.evaluate(() => {
    const record = {
      frames: [] as number[],
      longTasks: [] as number[],
      on: true,
    };
    let last: number | undefined;
    const tick = (time: number) => {
      if (last !== undefined) record.frames.push(time - last);
      last = time;
      if (record.on) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    if (PerformanceObserver.supportedEntryTypes.includes("longtask"))
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          record.longTasks.push(entry.duration);
      }).observe({ type: "longtask" });
    Object.assign(window, { __frames: record });
  });
  return {
    stop: () =>
      page.evaluate(() => {
        const record = (
          window as unknown as {
            __frames: { frames: number[]; longTasks: number[]; on: boolean };
          }
        ).__frames;
        record.on = false;
        return { frames: record.frames, longTasks: record.longTasks };
      }),
  };
}

type TraceEvent = {
  name: string;
  ph: string;
  pid: number;
  tid: number;
  tdur?: number;
  args?: { name?: string; elementCount?: number };
};

async function traceMain(page: Page, category: string) {
  const browser = page.context().browser();
  if (!browser) throw new Error("Tracing needs a browser");
  await browser.startTracing(page, { categories: [category] });
  return async (name: string) => {
    const { traceEvents } = JSON.parse(
      (await browser.stopTracing()).toString(),
    ) as { traceEvents: TraceEvent[] };
    const main = new Set(
      traceEvents
        .filter(
          (event) =>
            event.name === "thread_name" &&
            event.args?.name === "CrRendererMain",
        )
        .map((event) => `${event.pid}:${event.tid}`),
    );
    return traceEvents.filter(
      (event) =>
        event.ph === "X" &&
        event.name === name &&
        main.has(`${event.pid}:${event.tid}`),
    );
  };
}

// A busy runner stretches frames and tasks by wall time, so this reads the CPU time each
// task took on the page's main thread from a Chromium trace.
export async function traceMainThread(page: Page) {
  const stop = await traceMain(page, "disabled-by-default-devtools.timeline");
  return {
    stop: async () =>
      (await stop("RunTask")).flatMap(({ tdur }) =>
        tdur === undefined ? [] : [tdur / 1000],
      ),
  };
}

// How many elements each style recalculation went over, from a Chromium trace.
export async function traceStyleRecalcs(page: Page) {
  const stop = await traceMain(page, "devtools.timeline");
  return {
    stop: async () =>
      (await stop("UpdateLayoutTree")).map(
        ({ args }) => args?.elementCount ?? 0,
      ),
  };
}

// Call before mount, so the page's first frame already runs on the fixed interval.
export async function frameInterval(page: Page, interval: number) {
  await page.addInitScript((ms) => {
    const queue = new Map<number, FrameRequestCallback>();
    let id = 0;
    let pending = false;
    let next = performance.now() + ms;
    const flush = () => {
      pending = false;
      const time = performance.now();
      next = time + ms;
      const callbacks = [...queue.values()];
      queue.clear();
      for (const callback of callbacks) callback(time);
      if (queue.size > 0) schedule();
    };
    const schedule = () => {
      if (pending) return;
      pending = true;
      setTimeout(flush, Math.max(0, next - performance.now()));
    };
    window.requestAnimationFrame = (callback) => {
      queue.set(++id, callback);
      schedule();
      return id;
    };
    window.cancelAnimationFrame = (handle) => {
      queue.delete(handle);
    };
  }, interval);
}

// One finger or a mouse along a polyline, at a constant speed over the whole path.
export async function dragAlong(page: Page, path: Point[], duration: number) {
  const lengths = path
    .slice(1)
    .map((point, index) =>
      Math.hypot(point.x - path[index].x, point.y - path[index].y),
    );
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const at = (share: number): Point => {
    let left = share * total;
    for (const [index, length] of lengths.entries()) {
      if (left <= length || index === lengths.length - 1) {
        const part = length ? Math.min(1, left / length) : 1;
        const from = path[index];
        const to = path[index + 1];
        return {
          x: from.x + (to.x - from.x) * part,
          y: from.y + (to.y - from.y) * part,
        };
      }
      left -= length;
    }
    return path[path.length - 1];
  };
  if (await hasTouch(page))
    await touchPath(page, duration, (share) => [at(share)], 0);
  else await mousePath(page, duration, at, 0);
}

// Call before mount. Records which elements matching the selector had their geometry read
// between start() and read().
export async function countGeometryReads(page: Page, selector: string) {
  await page.addInitScript((match) => {
    const record = { on: false, elements: new Set<Element>(), total: 0 };
    const note = (element: Element) => {
      if (!record.on || !element.matches(match)) return;
      record.total++;
      record.elements.add(element);
    };
    for (const name of [
      "offsetLeft",
      "offsetTop",
      "offsetWidth",
      "offsetHeight",
    ] as const) {
      const property = Object.getOwnPropertyDescriptor(
        HTMLElement.prototype,
        name,
      );
      const get = property?.get;
      if (!get) continue;
      Object.defineProperty(HTMLElement.prototype, name, {
        ...property,
        get(this: HTMLElement) {
          note(this);
          return get.call(this);
        },
      });
    }
    for (const name of [
      "clientWidth",
      "clientHeight",
      "scrollWidth",
      "scrollLeft",
    ] as const) {
      const property = Object.getOwnPropertyDescriptor(Element.prototype, name);
      const get = property?.get;
      if (!get) continue;
      Object.defineProperty(Element.prototype, name, {
        ...property,
        get(this: Element) {
          note(this);
          return get.call(this);
        },
      });
    }
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      note(this);
      return rect.call(this);
    };
    Object.assign(window, { __geometryReads: record });
  }, selector);
  type Record = { on: boolean; elements: Set<Element>; total: number };
  return {
    start: () =>
      page.evaluate(() => {
        (window as unknown as { __geometryReads: Record }).__geometryReads.on =
          true;
      }),
    read: () =>
      page.evaluate(() => {
        const record = (window as unknown as { __geometryReads: Record })
          .__geometryReads;
        record.on = false;
        return { elements: record.elements.size, total: record.total };
      }),
  };
}
