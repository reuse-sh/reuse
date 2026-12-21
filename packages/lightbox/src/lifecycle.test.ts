// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { embed } from "./embed.js";
import {
  bindLightboxGallery,
  createLightbox,
  type Lightbox,
  type LightboxState,
  lightboxItemFromElement,
} from "./index.js";
import { video } from "./video.js";

const gallery = Array.from({ length: 6 }, (_, i) => ({
  src: `https://example.test/full-${i}.jpg`,
  previewSrc: `https://example.test/preview-${i}.jpg`,
  width: 1600,
  height: 1200,
  alt: `Synthetic image ${i}`,
  caption: `Caption ${i}`,
}));
let controllers: Lightbox[] = [];
let reduced = false;

function create(options: Parameters<typeof createLightbox>[0] = {}) {
  const controller = createLightbox({ maxZoom: 4, ...options });
  controllers.push(controller);
  return controller;
}

// The zoom on screen, which a gesture or a wheel moves before the state reports it.
function shownZoom() {
  const frame = document.querySelector<HTMLElement>(
    '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
  );
  // translate(x) is how jsdom serializes translate(x, 0).
  const [, x, y = "0", scale] =
    /translate\((\S+?)px(?:, (\S+?)px)?\) scale\((\S+)\)/.exec(
      frame?.style.transform ?? "",
    ) ?? [];
  return { scale: Number(scale), x: Number(x), y: Number(y) };
}

function dialog() {
  const element = document.querySelector<HTMLDialogElement>("dialog");
  if (!element) throw new Error("Missing dialog");
  return element;
}

beforeEach(() => {
  reduced = false;
  history.scrollRestoration = "auto";
  const styles = document.createElement("style");
  styles.textContent =
    ".re-lightbox-viewport { scroll-snap-type: x mandatory; }";
  document.head.append(styles);
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    },
  });
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: media.includes("reduced-motion") ? reduced : true,
    media,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const index = this.classList.contains("re-lightbox-slide")
        ? [...(this.parentElement?.children ?? [])].indexOf(this)
        : 0;
      return new DOMRect(index * 1024, 0, 1024, 768);
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1024);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(1024);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.classList.contains("re-lightbox-slide")
        ? [...(this.parentElement?.children ?? [])].indexOf(this) * 1024
        : 0;
    },
  );
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.classList.contains("re-lightbox-viewport")
        ? this.children.length * 1024
        : 1024;
    },
  );
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value(this: HTMLElement, options: ScrollToOptions) {
      this.scrollLeft = options.left ?? this.scrollLeft;
    },
  });
});

afterEach(async () => {
  vi.useRealTimers();
  for (const controller of controllers) controller.destroy();
  controllers = [];
  document.head.replaceChildren();
  document.body.replaceChildren();
  document.body.removeAttribute("style");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await vi.waitFor(() => {
    expect(history.state?.reuseLightbox).toBeUndefined();
    expect(history.scrollRestoration).toBe("auto");
  });
});

describe("lightbox lifecycle", () => {
  it("opens at the requested image, renders bounded neighbors and navigates with shared carousel", async () => {
    const controller = create();
    controller.open(gallery, 2);
    expect(controller.getState()).toMatchObject({
      isOpen: true,
      index: 2,
      count: 6,
    });
    expect(dialog().querySelector(".re-lightbox-counter")?.textContent).toBe(
      "3 / 6",
    );
    expect(dialog().querySelector(".re-lightbox-caption")?.textContent).toBe(
      "Caption 2",
    );
    expect(dialog().querySelectorAll(".re-lightbox-image")).toHaveLength(3);
    controller.next();
    expect(controller.getState().index).toBe(3);
    expect(dialog().querySelector(".re-lightbox-counter")?.textContent).toBe(
      "4 / 6",
    );
    expect(
      [
        ...dialog().querySelectorAll<HTMLImageElement>(".re-lightbox-image"),
      ].map((image) => image.alt),
    ).toEqual(["Synthetic image 2", "Synthetic image 3", "Synthetic image 4"]);
    controller.goTo(100);
    expect(controller.getState().index).toBe(5);
    expect(
      dialog().querySelector<HTMLButtonElement>(".re-lightbox-next")?.disabled,
    ).toBe(true);
    await controller.close();
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("pages with a mouse drag beside the image without turning the drag into zoom", () => {
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
    });
    const controller = create();
    controller.open(gallery);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    const slide = dialog().querySelector(".re-lightbox-slide");
    if (!viewport || !slide) throw new Error("Missing slide");
    const pointer = (target: EventTarget, type: string, x: number) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: 384,
        button: 0,
      });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: "mouse" },
      });
      target.dispatchEvent(event);
    };
    pointer(slide, "pointerdown", 850);
    pointer(window, "pointermove", 150);
    pointer(window, "pointerup", 150);
    viewport.dispatchEvent(new Event("scrollend"));
    vi.advanceTimersByTime(1000);
    vi.useRealTimers();
    expect(controller.getState()).toMatchObject({
      index: 1,
      zoom: { scale: 1, x: 0, y: 0 },
    });
    expect(viewport.scrollLeft).toBe(1024);
    expect(dialog().querySelector(".re-lightbox-counter")?.textContent).toBe(
      "2 / 6",
    );
  });

  it("stops a paging move under a touch on the photo, and leaves a mouse press on it to the strip's drag", () => {
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
    });
    const controller = create();
    controller.open(gallery);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    const image = dialog().querySelector(".re-lightbox-image");
    if (!viewport || !image) throw new Error("Missing image");
    const press = (pointerType: string) => {
      const event = new MouseEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        clientX: 512,
        clientY: 384,
        button: 0,
      });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: pointerType },
      });
      image.dispatchEvent(event);
    };
    press("mouse");
    expect(image.hasAttribute("data-carousel-no-drag")).toBe(false);
    window.dispatchEvent(new MouseEvent("pointerup", { button: 0 }));
    controller.next();
    vi.advanceTimersByTime(48);
    press("touch");
    const held = viewport.scrollLeft;
    vi.advanceTimersByTime(1000);
    vi.useRealTimers();
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThan(1024);
    expect(viewport.scrollLeft).toBe(held);
  });

  it("jumps to the slot beside a distant image without traversing unloaded pages in either direction", () => {
    const controller = create();
    controller.open(gallery);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    if (!viewport) throw new Error("Missing viewport");
    Object.defineProperty(viewport, "scrollTo", {
      value: (options: ScrollToOptions) => {
        if (options.behavior !== "smooth")
          viewport.scrollLeft = options.left ?? 0;
      },
    });
    controller.goTo(5);
    expect(viewport.scrollLeft).toBe(4096);
    expect(dialog().querySelector(".re-lightbox-counter")?.textContent).toBe(
      "6 / 6",
    );
    expect(
      [
        ...dialog().querySelectorAll<HTMLImageElement>(".re-lightbox-image"),
      ].map((image) => image.alt),
    ).toEqual(["Synthetic image 4", "Synthetic image 5"]);
    controller.prev();
    viewport.scrollLeft = 4600;
    controller.goTo(0);
    expect(viewport.scrollLeft).toBe(1024);
    expect(controller.getState()).toMatchObject({
      index: 0,
      zoom: { scale: 1, x: 0, y: 0 },
    });
    expect(dialog().querySelector(".re-lightbox-counter")?.textContent).toBe(
      "1 / 6",
    );
  });

  it("finishes paging to the active image before disabling scroll for zoom", () => {
    const controller = create();
    controller.open(gallery);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    if (!viewport) throw new Error("Missing viewport");
    Object.defineProperty(viewport, "scrollTo", {
      value: (options: ScrollToOptions) => {
        if (options.behavior !== "smooth")
          viewport.scrollLeft = options.left ?? 0;
      },
    });
    controller.next();
    viewport.scrollLeft = 300;
    controller.zoomTo(2);
    expect(viewport.scrollLeft).toBe(1024);
    expect(viewport.style.overflowX).toBe("hidden");
    expect(controller.getState()).toMatchObject({
      index: 1,
      zoom: { scale: 2, x: 0, y: 0 },
    });
  });

  it("lands the last keyframe when the timeline has not advanced by the deadline", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value(this: HTMLElement, values: Keyframe[]) {
        let ended = false;
        return {
          finished: new Promise<void>(() => {}),
          finish() {
            ended = true;
          },
          commitStyles: () => {
            const value = (ended ? values.at(-1) : values[0])?.transform;
            if (typeof value === "string") this.style.transform = value;
          },
          cancel() {},
        };
      },
    });
    const controller = create();
    controller.open(gallery);
    controller.zoomTo(2);
    vi.advanceTimersByTime(1000);
    const frame = dialog().querySelector<HTMLElement>(".re-lightbox-frame");
    expect(frame?.style.transform).toBe("translate(0px) scale(2)");
    controller.destroy();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
    vi.useRealTimers();
  });

  it("opens onto the resting photo when the timeline stalls past the deadline", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      // WebKit commits the first keyframe of an animation that never got a frame, even after finish().
      value(this: HTMLElement, values: Keyframe[]) {
        return {
          finished: new Promise<void>(() => {}),
          finish() {},
          commitStyles: () => Object.assign(this.style, values[0]),
          cancel() {},
        };
      },
    });
    const controller = create();
    controller.open(gallery);
    vi.advanceTimersByTime(1000);
    const frame = dialog().querySelector<HTMLElement>(".re-lightbox-frame");
    const backdrop = dialog().querySelector<HTMLElement>(
      ".re-lightbox-backdrop",
    );
    expect(frame?.style.transform).toBe("translate(0px) scale(1)");
    expect(frame?.style.opacity).toBe("1");
    expect(backdrop?.style.opacity).toBe("1");
    controller.destroy();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
    vi.useRealTimers();
  });

  it("does not let a prior animated zoom overwrite newer wheel geometry", async () => {
    const finishes: Array<() => void> = [];
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value(this: HTMLElement, values: Keyframe[]) {
        return {
          finished: new Promise<void>((resolve) => finishes.push(resolve)),
          commitStyles: () => {
            const final = values.at(-1)?.transform;
            if (typeof final === "string") this.style.transform = final;
          },
          cancel() {},
        };
      },
    });
    const controller = create();
    controller.open(gallery);
    controller.zoomTo(2);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    const frame = dialog().querySelector<HTMLElement>(".re-lightbox-frame");
    if (!viewport || !frame) throw new Error("Missing image");
    viewport.dispatchEvent(
      new WheelEvent("wheel", {
        ctrlKey: true,
        deltaY: -Math.log(1.5) * 100,
        clientX: 512,
        clientY: 384,
        cancelable: true,
      }),
    );
    expect(shownZoom().scale).toBeCloseTo(3);
    for (const finish of finishes) finish();
    await Promise.resolve();
    expect(frame.style.transform).toBe("translate(0px) scale(3)");
    controller.destroy();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it("reverses an interrupted opening from the current image transform", async () => {
    const frames: Array<{ node: HTMLElement; frames: Keyframe[] }> = [];
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value(this: HTMLElement, values: Keyframe[]) {
        frames.push({ node: this, frames: values });
        return {
          finished: new Promise<void>(() => {}),
          commitStyles: () => {
            if (this.classList.contains("re-lightbox-frame"))
              this.style.transform = "translate(42px, 30px) scale(0.8)";
          },
          cancel() {},
        };
      },
    });
    const controller = create();
    controller.open(gallery);
    const closing = controller.close();
    const imageFrames = frames.filter((value) =>
      value.node.classList.contains("re-lightbox-frame"),
    );
    expect(imageFrames.at(-1)?.frames[0].transform).toBe(
      "translate(42px, 30px) scale(0.8)",
    );
    controller.destroy();
    await closing;
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it("tears down fully when the browser closes the dialog during an animation", () => {
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value() {
        return {
          finished: new Promise<void>(() => {}),
          commitStyles() {
            throw new DOMException(
              "Target element is not rendered.",
              "InvalidStateError",
            );
          },
          cancel() {},
        };
      },
    });
    const trigger = document.createElement("button");
    document.body.append(trigger);
    const controller = create();
    controller.open([{ ...gallery[0], origin: trigger }]);
    expect(trigger.style.visibility).toBe("hidden");
    dialog().close();
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(trigger.style.visibility).toBe("");
    expect(controller.getState().isOpen).toBe(false);
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it("locks and restores scroll styles, focus and source visibility", async () => {
    const trigger = document.createElement("button");
    trigger.style.visibility = "visible";
    document.body.append(trigger);
    trigger.focus();
    document.body.style.overflow = "clip";
    document.body.style.paddingRight = "7px";
    const controller = create();
    controller.open([{ ...gallery[0], origin: trigger }]);
    expect(document.body.style.overflow).toBe("hidden");
    expect(trigger.style.visibility).toBe("hidden");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Close gallery",
    );
    await controller.close();
    expect(trigger.style.visibility).toBe("visible");
    expect(document.body.style.overflow).toBe("clip");
    expect(document.body.style.paddingRight).toBe("7px");
    expect(document.activeElement).toBe(trigger);
  });

  it("reports the current item, where it can page and the slideshow that play() and pause() run", () => {
    const controller = create({ history: false });
    const items = gallery.slice(0, 3);
    const flags = () => {
      const { canPrev, canNext, isPlaying } = controller.getState();
      return { canPrev, canNext, isPlaying };
    };
    controller.open(items, 0);
    expect(controller.getState().item).toBe(items[0]);
    expect(flags()).toEqual({
      canPrev: false,
      canNext: true,
      isPlaying: false,
    });
    controller.play();
    expect(flags().isPlaying).toBe(true);
    expect(dialog().dataset.slideshow).toBe("playing");
    controller.goTo(2);
    expect(controller.getState().item).toBe(items[2]);
    expect(flags()).toEqual({ canPrev: true, canNext: false, isPlaying: true });
    controller.pause();
    expect(flags().isPlaying).toBe(false);
    expect(dialog().dataset.slideshow).toBeUndefined();
    controller.setOptions({ loop: true });
    expect(flags().canNext).toBe(true);
  });

  it("notifies before a different photo becomes active", () => {
    const controller = create({ history: false });
    const transitions: number[][] = [];
    controller.on("beforechange", (event) =>
      transitions.push([
        event.index,
        event.nextIndex,
        controller.getState().index,
      ]),
    );
    controller.on("change", (event) => transitions.push([event.index]));
    controller.open(gallery, 0);
    controller.goTo(2);

    expect(transitions).toEqual([[0, 2, 0], [2]]);
  });

  it("keeps the current photo when a beforechange listener closes the viewer", async () => {
    const controller = create({ history: false });
    const change = vi.fn();
    let closing: Promise<void> | undefined;
    controller.on("beforechange", () => {
      closing = controller.close();
    });
    controller.on("change", change);
    controller.open(gallery, 0);
    controller.goTo(2);

    expect(closing).toBeDefined();
    expect(controller.getState().index).toBe(0);
    await closing;
    expect(controller.getState().isOpen).toBe(false);
    expect(change).not.toHaveBeenCalled();
  });

  it("copies its options, applies setOptions at the next open, and strings at once", async () => {
    const options: Parameters<typeof createLightbox>[0] = { history: false };
    const controller = createLightbox(options);
    controllers.push(controller);
    options.thumbnails = "bottom";
    controller.open(gallery);
    const strip = () => dialog().querySelector(".re-lightbox-thumbnails");
    const label = (selector: string) =>
      dialog().querySelector(selector)?.getAttribute("aria-label");
    expect(strip()).toBeNull();
    controller.setOptions({
      thumbnails: "bottom",
      strings: { dialog: "Galerie", close: "Schließen", next: "Weiter" },
    });
    expect(strip()).toBeNull();
    expect([
      dialog().getAttribute("aria-label"),
      label(".re-lightbox-close"),
      label(".re-lightbox-next"),
      label(".re-lightbox-prev"),
    ]).toEqual(["Galerie", "Schließen", "Weiter", "Previous image"]);
    await controller.close();
    controller.open(gallery);
    expect(strip()).not.toBeNull();
    expect(label(".re-lightbox-close")).toBe("Schließen");
  });

  it("toggles an open thumbnail strip without changing the current slide", () => {
    const controller = create({
      history: false,
      thumbnails: "bottom",
      thumbnailsVisible: false,
    });
    const change = vi.fn();
    controller.on("change", change);
    controller.open(gallery, 1);
    const strip = () => dialog().querySelector(".re-lightbox-thumbnails");
    const active = () =>
      strip()?.querySelector<HTMLButtonElement>('[aria-current="true"]');

    expect(strip()).toBeNull();
    controller.setOptions({ thumbnailsVisible: true });
    expect(active()?.getAttribute("aria-label")).toBe("Show image 2");
    active()?.focus();
    expect(document.activeElement).toBe(active());

    controller.setOptions({ thumbnailsVisible: false });
    expect(strip()).toBeNull();
    expect(document.activeElement).toBe(
      dialog().querySelector(".re-lightbox-viewport"),
    );

    controller.setOptions({ thumbnailsVisible: true });
    expect(active()?.getAttribute("aria-label")).toBe("Show image 2");
    expect(controller.getState().index).toBe(1);
    expect(change).not.toHaveBeenCalled();
  });

  it("labels thumbnails rebuilt by append and setItems from the current strings", () => {
    const controller = create({ history: false, thumbnails: "bottom" });
    controller.open(gallery.slice(0, 2), 0);
    controller.setOptions({
      strings: { thumbnail: (index) => `Bild ${index + 1} zeigen` },
    });
    const thumbs = () =>
      [...dialog().querySelectorAll(".re-lightbox-thumbnails button")].map(
        (thumb) => thumb.getAttribute("aria-label"),
      );
    controller.append([gallery[2]]);
    expect(thumbs()).toEqual([
      "Bild 1 zeigen",
      "Bild 2 zeigen",
      "Bild 3 zeigen",
    ]);
    controller.setItems(gallery.slice(0, 2));
    expect(thumbs()).toEqual(["Bild 1 zeigen", "Bild 2 zeigen"]);
  });

  it("renames the open strip's role when setOptions changes carouselRole", () => {
    const controller = create({ history: false });
    controller.open(gallery.slice(0, 2), 0);
    controller.setOptions({ strings: { carouselRole: "Karussell" } });
    expect(
      [...dialog().querySelectorAll("[aria-roledescription]")].map((element) =>
        element.getAttribute("aria-roledescription"),
      ),
    ).toEqual(["Karussell"]);
  });
  it("stops a subscription and a listener when their signal aborts, and only beforeclose can cancel", () => {
    const stop = new AbortController();
    const states: number[] = [];
    const changes: number[] = [];
    const cancelable: Record<string, boolean> = {};
    const controller = create({ history: false });
    controller.subscribe((state) => states.push(state.index), {
      signal: stop.signal,
    });
    controller.on("change", (event) => changes.push(event.index), {
      signal: stop.signal,
    });
    for (const type of ["change", "beforeclose"] as const)
      controller.on(type, (event) => {
        cancelable[type] = "cancelable" in event && event.cancelable;
      });
    controller.on("open", () => {}, { signal: AbortSignal.abort() });
    controller.open(gallery);
    controller.next();
    stop.abort();
    controller.next();
    void controller.close();
    expect([states.at(-1), changes, cancelable]).toEqual([
      1,
      [1],
      { change: false, beforeclose: true },
    ]);
  });

  it("takes its abort listeners off the callers' signals on destroy", () => {
    const stop = new AbortController();
    const added = new Set<unknown>();
    const { signal } = stop;
    const add = signal.addEventListener.bind(signal);
    const remove = signal.removeEventListener.bind(signal);
    type Args = [
      string,
      EventListenerOrEventListenerObject,
      (boolean | AddEventListenerOptions)?,
    ];
    signal.addEventListener = (...args: Args) => {
      added.add(args[1]);
      add(...args);
    };
    signal.removeEventListener = (...args: Args) => {
      added.delete(args[1]);
      remove(...args);
    };
    const controller = create({ history: false });
    controller.subscribe(() => {}, { signal });
    controller.on("change", () => {}, { signal });
    expect(added.size).toBe(2);
    controller.destroy();
    expect(added.size).toBe(0);
  });

  it("handles native cancel and repeated destroy without stale DOM", async () => {
    const controller = create();
    controller.open(gallery);
    const event = new Event("cancel", { cancelable: true });
    dialog().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    await controller.close();
    expect(controller.getState().isOpen).toBe(false);
    controller.open(gallery);
    controller.destroy();
    controller.destroy();
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(() => controller.open(gallery)).toThrow("destroyed");
  });

  it("does not let an interrupted close remove a newly opened gallery", async () => {
    const controller = create();
    controller.open(gallery);
    const closing = controller.close();
    controller.open(gallery, 4);
    await closing;
    expect(controller.getState()).toMatchObject({
      isOpen: true,
      isClosing: false,
      index: 4,
    });
    expect(dialog().querySelector(".re-lightbox-counter")?.textContent).toBe(
      "5 / 6",
    );
    expect(document.querySelectorAll("dialog")).toHaveLength(1);
  });

  it("uses zooming image clicks by default and explicit Fantasma close semantics", async () => {
    const controller = create();
    controller.open(gallery);
    dialog()
      .querySelector(".re-lightbox-image")
      ?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, clientX: 512, clientY: 384 }),
      );
    expect(controller.getState().zoom.scale).toBe(2.5);
    controller.next();
    expect(controller.getState()).toMatchObject({
      index: 1,
      zoom: { scale: 1, x: 0, y: 0 },
    });
    await controller.close();
    const fantasma = create({ imageClick: "close", doubleTapZoom: false });
    fantasma.open(gallery);
    dialog()
      .querySelector(".re-lightbox-image")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await fantasma.close();
    expect(fantasma.getState().isOpen).toBe(false);
  });

  it("supports keyboard controls while leaving editable presenter content alone", () => {
    const controller = create({
      renderContent: ({ container }) => {
        const input = document.createElement("input");
        container.append(input);
      },
    });
    controller.open(gallery);
    dialog().dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    expect(controller.getState().index).toBe(1);
    const input = dialog().querySelectorAll("input")[1];
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }),
    );
    expect(controller.getState().index).toBe(1);
    dialog().dispatchEvent(
      new KeyboardEvent("keydown", { key: "+", bubbles: true }),
    );
    expect(controller.getState().zoom.scale).toBe(1.5);
  });

  it("returns the snapshot subscribe delivered, with wheel zoom once the wheel rests", () => {
    vi.useFakeTimers();
    const controller = create();
    const seen: LightboxState[] = [];
    controller.subscribe((state) => seen.push(state));
    controller.open(gallery);
    expect(controller.getState()).toBe(seen.at(-1));
    dialog()
      .querySelector(".re-lightbox-viewport")
      ?.dispatchEvent(
        new WheelEvent("wheel", {
          ctrlKey: true,
          deltaY: -100,
          clientX: 512,
          clientY: 384,
          cancelable: true,
        }),
      );
    expect(controller.getState().zoom.scale).toBe(1);
    vi.advanceTimersByTime(150);
    expect(controller.getState().zoom.scale).toBeCloseTo(Math.E);
    expect(controller.getState()).toBe(seen.at(-1));
    vi.useRealTimers();
  });

  it("zooms on ctrl-wheel and pans on an ordinary wheel at zoom", () => {
    const controller = create();
    controller.open(gallery);
    const viewport = dialog().querySelector(".re-lightbox-viewport");
    const wheel = new WheelEvent("wheel", {
      ctrlKey: true,
      deltaY: -100,
      clientX: 512,
      clientY: 384,
      cancelable: true,
    });
    viewport?.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);
    expect(shownZoom().scale).toBeCloseTo(Math.E);
    viewport?.dispatchEvent(
      new WheelEvent("wheel", { deltaY: 60, deltaX: -20, cancelable: true }),
    );
    expect(shownZoom()).toMatchObject({ x: 20, y: -60 });
  });

  it("zooms on Safari's gesture events within the limits, except while a finger is down", () => {
    const controller = create();
    controller.open(gallery);
    const viewport = dialog().querySelector(".re-lightbox-viewport");
    const gesture = (type: string, scale: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(event, { scale, clientX: 512, clientY: 384 });
      viewport?.dispatchEvent(event);
      return event;
    };
    expect(gesture("gesturestart", 1).defaultPrevented).toBe(true);
    gesture("gesturechange", 2);
    expect(shownZoom().scale).toBe(2);
    gesture("gesturechange", 100);
    expect(shownZoom().scale).toBeCloseTo(6.818);
    gesture("gestureend", 100);
    controller.zoomTo(1);
    const down = new MouseEvent("pointerdown", { bubbles: true, button: 0 });
    Object.defineProperties(down, {
      pointerId: { value: 7 },
      pointerType: { value: "touch" },
    });
    viewport?.dispatchEvent(down);
    gesture("gesturestart", 1);
    gesture("gesturechange", 2);
    expect(shownZoom().scale).toBe(1);
  });

  it("cleans presenter resources when slides leave the bounded window", async () => {
    let mounted = 0;
    let cleaned = 0;
    const controller = create({
      renderContent: () => {
        mounted++;
        return () => {
          cleaned++;
        };
      },
    });
    controller.open(gallery);
    expect(mounted).toBe(2);
    controller.goTo(5);
    expect(mounted).toBe(4);
    expect(cleaned).toBe(2);
    await controller.close();
    expect(cleaned).toBe(mounted);
  });

  it("rejects invalid input before replacing the active gallery", () => {
    const controller = create();
    controller.open(gallery, 2);
    expect(() => controller.open([])).toThrow("at least one");
    expect(() => controller.open([{ src: "" }])).toThrow("source");
    expect(() =>
      controller.open([{ src: "image.jpg", width: Number.NaN }]),
    ).toThrow("dimensions");
    expect(controller.getState().index).toBe(2);
  });

  it("fades in place for reduced motion, without moving or scaling the photo", async () => {
    reduced = true;
    const animated: Keyframe[][] = [];
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value(frames: Keyframe[], timing: KeyframeAnimationOptions) {
        animated.push(frames);
        const finished = new Promise<void>((resolve) =>
          setTimeout(resolve, Number(timing.duration)),
        );
        return { finished, cancel() {}, commitStyles() {} };
      },
    });
    const controller = create();
    controller.open(gallery);
    await controller.close();
    expect(animated.length).toBeGreaterThan(0);
    expect(
      animated
        .flat()
        .filter((frame) => "transform" in frame || "clipPath" in frame),
    ).toEqual([]);
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it("binds a native gallery without URL side effects and detaches on unbind", async () => {
    const root = document.createElement("div");
    const image = document.createElement("img");
    image.src = "https://example.test/gallery.jpg";
    root.append(image);
    document.body.append(root);
    const controller = create();
    const unbind = bindLightboxGallery(root, controller);
    const href = window.location.href;
    image.click();
    expect(controller.getState().count).toBe(1);
    expect(
      dialog().querySelector<HTMLImageElement>(".re-lightbox-image")?.src,
    ).toBe(image.src);
    expect(window.location.href).toBe(href);
    unbind();
    await controller.close();
    image.click();
    expect(document.querySelector("dialog")).toBeNull();
  });
  it("keeps the preview until the full image has decoded and ignores late decodes after teardown", async () => {
    const loaders: HTMLImageElement[] = [];
    const source = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    );
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
      function (this: HTMLImageElement, value: string) {
        source?.set?.call(this, value);
        if (!this.className) loaders.push(this);
      },
    );
    let resolveDecode: () => void = () => {};
    Object.defineProperty(HTMLImageElement.prototype, "decode", {
      configurable: true,
      value: () =>
        new Promise<void>((resolve) => {
          resolveDecode = resolve;
        }),
    });
    const controller = create({ preload: 0 });
    controller.open(gallery);
    const image =
      dialog().querySelector<HTMLImageElement>(".re-lightbox-image");
    expect(image?.src).toBe(gallery[0].previewSrc);
    loaders[0].dispatchEvent(new Event("load"));
    expect(image?.src).toBe(gallery[0].previewSrc);
    resolveDecode();
    await vi.waitFor(() => expect(image?.src).toBe(gallery[0].src));
    controller.goTo(1);
    loaders[1].dispatchEvent(new Event("load"));
    controller.destroy();
    resolveDecode();
    await Promise.resolve();
    expect(document.querySelector("dialog")).toBeNull();
    expect(image?.hasAttribute("src")).toBe(false);
    delete (HTMLImageElement.prototype as { decode?: unknown }).decode;
  });

  it("shows a load failure instead of silently displaying a missing image", () => {
    const loaders: HTMLImageElement[] = [];
    const source = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    );
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
      function (this: HTMLImageElement, value: string) {
        source?.set?.call(this, value);
        if (!this.className) loaders.push(this);
      },
    );
    const controller = create();
    controller.open([{ src: "https://example.test/missing.jpg" }]);
    loaders[0].dispatchEvent(new Event("error"));
    const error = dialog().querySelector('.re-lightbox-error[role="status"]');
    expect(error?.querySelector("p")?.textContent).toBe(
      "Image could not be loaded.",
    );
    error?.querySelector("button")?.click();
    expect(dialog().querySelector(".re-lightbox-error")).toBeNull();
    expect(loaders.at(-1)).not.toBe(loaders[0]);
    expect(loaders.at(-1)?.src).toBe("https://example.test/missing.jpg");
  });

  it("drops the zoom of a photo whose first load failed and asks for no other file", () => {
    const loaders: HTMLImageElement[] = [];
    const source = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    );
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
      function (this: HTMLImageElement, value: string) {
        source?.set?.call(this, value);
        if (!this.className) loaders.push(this);
      },
    );
    const controller = create({ maxZoom: undefined });
    controller.open([
      {
        src: "https://example.test/3600.jpg",
        srcset:
          "https://example.test/900.jpg 900w, https://example.test/3600.jpg 3600w",
        width: 3600,
        height: 2400,
      },
    ]);
    const zoom = dialog().querySelector<HTMLButtonElement>(".re-lightbox-zoom");
    expect(zoom?.hidden).toBe(false);
    controller.zoomTo(2);
    expect(controller.getState().zoom.scale).toBe(2);
    const sizes = loaders[0].getAttribute("sizes");
    loaders[0].dispatchEvent(new Event("error"));
    expect(controller.getState().zoom.scale).toBe(1);
    expect(zoom?.hidden).toBe(true);
    expect(dialog().dataset.zoomable).toBe("false");
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 640, 480),
    );
    window.dispatchEvent(new Event("resize"));
    controller.zoomTo(2);
    expect(controller.getState().zoom.scale).toBe(1);
    expect(sizes).toBe("960px");
    expect(loaders[0].getAttribute("sizes")).toBe(sizes);
  });

  it("handles touch double tap, pinch, cancellation and pull dismissal", async () => {
    const controller = create();
    controller.open(gallery);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    if (!viewport) throw new Error("Missing viewport");
    // jsdom rejects capture for these synthetic pointers, which it never saw go down.
    viewport.setPointerCapture = () => {};
    const pointer = (type: string, id: number, x: number, y: number) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: x,
        clientY: y,
      });
      Object.defineProperties(event, {
        pointerId: { value: id },
        pointerType: { value: "touch" },
      });
      viewport.dispatchEvent(event);
    };
    pointer("pointerdown", 1, 512, 384);
    pointer("pointerup", 1, 512, 384);
    pointer("pointerdown", 1, 512, 384);
    pointer("pointerup", 1, 512, 384);
    expect(controller.getState().zoom.scale).toBe(2.5);
    controller.zoomTo(1);
    pointer("pointerdown", 1, 400, 384);
    pointer("pointerdown", 2, 600, 384);
    pointer("pointermove", 2, 800, 384);
    expect(shownZoom().scale).toBe(2);
    pointer("pointercancel", 2, 800, 384);
    pointer("pointercancel", 1, 400, 384);
    expect(controller.getState().isOpen).toBe(true);
    controller.zoomTo(1);
    pointer("pointerdown", 1, 512, 384);
    pointer("pointermove", 1, 512, 550);
    const closed = new Promise((resolve) => controller.on("closed", resolve));
    pointer("pointerup", 1, 512, 550);
    expect(controller.getState().isClosing).toBe(true);
    await closed;
    expect(controller.getState().isOpen).toBe(false);
  });

  it("honors disabled double-tap zoom", () => {
    const controller = create({ imageClick: "none", doubleTapZoom: false });
    controller.open(gallery);
    const viewport = dialog().querySelector(".re-lightbox-viewport");
    for (let tap = 0; tap < 2; tap++) {
      for (const type of ["pointerdown", "pointerup"]) {
        const event = new MouseEvent(type, {
          bubbles: true,
          button: 0,
          clientX: 512,
          clientY: 384,
        });
        Object.defineProperties(event, {
          pointerId: { value: 1 },
          pointerType: { value: "touch" },
        });
        viewport?.dispatchEvent(event);
      }
    }
    expect(controller.getState().zoom.scale).toBe(1);
  });
  it("settles canceled WAAPI transitions before reopening and clears animation deadlines", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let active = 0;
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value() {
        active++;
        let rejectAnimation: (reason: Error) => void = () => {};
        const finished = new Promise<void>((_resolve, reject) => {
          rejectAnimation = reject;
        });
        let canceled = false;
        return {
          finished,
          cancel() {
            if (canceled) return;
            canceled = true;
            active--;
            rejectAnimation(new Error("Canceled"));
          },
        };
      },
    });
    const controller = create();
    controller.open(gallery);
    expect(active).toBe(2);
    const closing = controller.close();
    controller.open(gallery, 3);
    await closing;
    expect(controller.getState()).toMatchObject({ isOpen: true, index: 3 });
    controller.destroy();
    await Promise.resolve();
    expect(active).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
    vi.useRealTimers();
  });

  it("restores document styles when native dialog refuses to open", () => {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value() {
        throw new DOMException("Not connected");
      },
    });
    const controller = create();
    expect(() => controller.open(gallery)).toThrow("Not connected");
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(controller.getState().isOpen).toBe(false);
  });
  it("updates native pan geometry live and notifies observers only when the pointer finishes", () => {
    const subscribed: Array<{ scale: number; x: number; y: number }> = [];
    const controller = create();
    controller.subscribe((next) => {
      subscribed.push({ ...next.zoom });
    });
    controller.open(gallery);
    controller.zoomTo(2);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    const frame = dialog().querySelector<HTMLElement>(
      '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
    );
    if (!viewport || !frame) throw new Error("Missing native image");
    let time = 0;
    const pointer = (type: string, x: number, y: number) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientX: x,
        clientY: y,
      });
      time += 100;
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: "mouse" },
        timeStamp: { value: time },
      });
      viewport.dispatchEvent(event);
    };
    const discrete = [
      { scale: 1, x: 0, y: 0 },
      { scale: 2, x: 0, y: 0 },
    ];
    expect(subscribed).toEqual(discrete);
    pointer("pointerdown", 512, 384);
    for (const [x, y] of [
      [532, 394],
      [552, 404],
      [572, 414],
    ]) {
      pointer("pointermove", x, y);
      expect(controller.getState().zoom).toEqual(discrete[1]);
      expect(frame.style.transform).toBe(
        `translate(${x - 512}px, ${y - 384}px) scale(2)`,
      );
      expect(subscribed).toEqual(discrete);
    }
    pointer("pointerup", 572, 414);
    const completed = [...discrete, { scale: 2, x: 60, y: 30 }];
    expect(subscribed).toEqual(completed);
    expect(controller.getState().zoom).toEqual(completed[2]);
    expect(frame.style.transform).toBe("translate(60px, 30px) scale(2)");
  });

  it("keeps wheel zoom and pan native until wheel input settles and cancels its deadline on destroy", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const observed: Array<{ scale: number; x: number; y: number }> = [];
    const controller = create();
    controller.subscribe((next) => {
      observed.push({ ...next.zoom });
    });
    controller.open(gallery);
    controller.zoomTo(2);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    const frame = dialog().querySelector<HTMLElement>(
      '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
    );
    if (!viewport || !frame) throw new Error("Missing native image");
    const discrete = [
      { scale: 1, x: 0, y: 0 },
      { scale: 2, x: 0, y: 0 },
    ];
    for (let sample = 0; sample < 3; sample++) {
      viewport.dispatchEvent(
        new WheelEvent("wheel", { deltaX: -20, deltaY: 10, cancelable: true }),
      );
      vi.advanceTimersByTime(50);
      expect(observed).toEqual(discrete);
    }
    expect(controller.getState().zoom).toEqual(discrete[1]);
    expect(frame.style.transform).toBe("translate(60px, -30px) scale(2)");
    vi.advanceTimersByTime(100);
    expect(observed).toEqual([...discrete, { scale: 2, x: 60, y: -30 }]);
    viewport.dispatchEvent(
      new WheelEvent("wheel", {
        ctrlKey: true,
        deltaY: -Math.log(1.5) * 100,
        clientX: 512,
        clientY: 384,
        cancelable: true,
      }),
    );
    expect(shownZoom().scale).toBeCloseTo(3);
    expect(observed).toHaveLength(3);
    vi.advanceTimersByTime(150);
    expect(observed.at(-1)?.scale).toBeCloseTo(3);
    expect(observed.at(-1)?.x).toBeCloseTo(90);
    expect(observed.at(-1)?.y).toBeCloseTo(-45);
    viewport.dispatchEvent(
      new WheelEvent("wheel", { deltaY: 10, cancelable: true }),
    );
    controller.destroy();
    const completed = observed.map((zoom) => ({ ...zoom }));
    vi.advanceTimersByTime(500);
    expect(observed).toEqual(completed);
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });
});

describe("lightbox public API", () => {
  const german = {
    dialog: "Bildergalerie",
    slide: (index: number, count: number) => `Bild ${index + 1} von ${count}`,
    counter: (index: number, count: number) => `${index + 1} von ${count}`,
    close: "Schließen",
    previous: "Vorheriges Bild",
    next: "Nächstes Bild",
    zoomIn: "Vergrößern",
    zoomOut: "Verkleinern",
    fullscreenEnter: "Vollbild",
    fullscreenExit: "Vollbild beenden",
    download: "Herunterladen",
    thumbnails: "Bild wählen",
    thumbnail: (index: number) => `Bild ${index + 1} zeigen`,
    slideshowStart: "Diashow starten",
    slideshowStop: "Diashow beenden",
    loading: "Wird geladen",
    error: "Das Bild konnte nicht geladen werden.",
    retry: "Erneut versuchen",
    carouselRole: "Karussell",
  };

  it("names and labels everything from strings, the failed image included", () => {
    const loaders: HTMLImageElement[] = [];
    const source = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    );
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
      function (this: HTMLImageElement, value: string) {
        source?.set?.call(this, value);
        if (value.endsWith("missing.jpg")) loaders.push(this);
      },
    );
    const controller = create({ strings: german, thumbnails: "bottom" });
    controller.open(
      [
        { src: "https://example.test/missing.jpg", width: 1600, height: 1200 },
        ...gallery.slice(1, 3),
      ],
      0,
    );
    loaders[0].dispatchEvent(new Event("error"));
    controller.zoomTo(2);
    expect(controller.getState().zoom.scale).toBe(1);
    controller.goTo(1);
    controller.zoomTo(2);
    const texts = [
      ...dialog().querySelectorAll<HTMLElement>("*"),
      dialog(),
    ].flatMap((element) => [
      element.getAttribute("aria-label") ?? "",
      element.children.length ? "" : (element.textContent ?? ""),
    ]);
    expect(
      texts.filter((text) =>
        /image|gallery|close|previous|next|zoom|show|choose|could not/i.test(
          text,
        ),
      ),
    ).toEqual([]);
    expect(
      [...dialog().querySelectorAll("[aria-roledescription]")].map((element) =>
        element.getAttribute("aria-roledescription"),
      ),
    ).toEqual(["Karussell"]);
    expect(dialog().getAttribute("aria-label")).toBe("Bildergalerie");
    expect(dialog().querySelector(".re-lightbox-counter")?.textContent).toBe(
      "2 von 3",
    );
    expect(dialog().querySelector(".re-lightbox-error")?.textContent).toBe(
      "Das Bild konnte nicht geladen werden.Erneut versuchen",
    );
    expect(
      dialog().querySelector(".re-lightbox-zoom")?.getAttribute("aria-label"),
    ).toBe("Verkleinern");
  });

  it("reports open, change, beforeclose and closed in order and lets beforeclose keep the dialog", async () => {
    const controller = create({ history: false });
    const events: string[] = [];
    for (const type of [
      "open",
      "opened",
      "change",
      "beforeclose",
      "closed",
    ] as const)
      controller.on(type, (event) =>
        events.push(`${event.type} ${event.index}`),
      );
    const stop = controller.on("beforeclose", (event) =>
      event.preventDefault(),
    );
    controller.open(gallery, 1);
    await Promise.resolve();
    await Promise.resolve();
    controller.next();
    await controller.close();
    expect(dialog().open).toBe(true);
    expect(controller.getState().isOpen).toBe(true);
    stop();
    await controller.close();
    expect(document.querySelector("dialog")).toBeNull();
    expect(events).toEqual([
      "open 1",
      "opened 1",
      "change 2",
      "beforeclose 2",
      "beforeclose 2",
      "closed 2",
    ]);
  });

  it("returns focus to the current photo's tile, read after beforeclose, else to the opener", async () => {
    const [opener, first, second, swapped, picked] = Array.from(
      { length: 5 },
      () => document.createElement("button"),
    );
    document.body.append(opener, first, second, swapped, picked);
    opener.focus();
    let tile = second;
    const controller = create({ history: false });
    controller.on("beforeclose", () => {
      tile = swapped;
    });
    const items = [
      { ...gallery[0], origin: first },
      { ...gallery[1], origin: () => tile },
      { ...gallery[2], origin: () => picked },
      gallery[3],
    ];
    controller.open(items, 1);
    expect(second.style.visibility).toBe("hidden");
    await controller.close();
    expect(document.activeElement).toBe(swapped);
    expect(second.style.visibility).toBe("");

    opener.focus();
    controller.open(items, 2);
    expect(picked.style.visibility).toBe("hidden");
    await controller.close();
    expect(document.activeElement).toBe(picked);

    opener.focus();
    controller.open(items, 3);
    await controller.close();
    expect(document.activeElement).toBe(opener);
  });

  it("closes once when beforeclose calls close, and reports closed when open replaces a viewer", async () => {
    const controller = create({ history: false });
    const events: string[] = [];
    for (const type of ["open", "beforeclose", "closed"] as const)
      controller.on(type, (event) => events.push(event.type));
    controller.on("beforeclose", () => {
      void controller.close();
    });
    controller.open(gallery, 0);
    controller.open(gallery, 1);
    await controller.close();
    expect(document.querySelector("dialog")).toBeNull();
    expect(events).toEqual(["open", "closed", "open", "beforeclose", "closed"]);
  });

  it("puts a pulled photo back when beforeclose keeps the dialog", () => {
    const controller = create({ history: false });
    controller.on("beforeclose", (event) => event.preventDefault());
    controller.open(gallery);
    const viewport = dialog().querySelector<HTMLElement>(
      ".re-lightbox-viewport",
    );
    if (!viewport) throw new Error("Missing viewport");
    const pointer = (type: string, y: number) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 512,
        clientY: y,
      });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: "touch" },
      });
      viewport.dispatchEvent(event);
    };
    pointer("pointerdown", 300);
    pointer("pointermove", 500);
    pointer("pointerup", 500);
    expect(controller.getState()).toMatchObject({
      isOpen: true,
      isClosing: false,
      zoom: { scale: 1, x: 0, y: 0 },
    });
  });

  it("drops the zoom when setItems moves the current image", () => {
    const controller = create({ history: false });
    const items = gallery.slice(0, 5);
    controller.open(items, 2);
    controller.zoomTo(2);
    controller.setItems([gallery[5], ...items]);
    expect(controller.getState()).toMatchObject({
      index: 3,
      zoom: { scale: 1 },
    });
    expect(dialog().dataset.zoomed).toBe("false");
    controller.setOptions({ loop: true });
    controller.zoomTo(2);
    controller.append(gallery.slice(0, 1));
    expect(controller.getState()).toMatchObject({
      index: 3,
      count: 7,
      zoom: { scale: 1 },
    });
  });

  it("mounts slots in their places, updates them with the state and destroys them once", async () => {
    const updates: number[] = [];
    let destroyed = 0;
    const controller = create({
      history: false,
      slots: {
        toolbarEnd: ({ document: doc }) => {
          const share = doc.createElement("button");
          share.className = "re-lightbox-button";
          share.textContent = "Share";
          return {
            node: share,
            update: (state) => updates.push(state.index),
            destroy: () => {
              destroyed++;
            },
          };
        },
        footer: ({ document: doc }) => ({ node: doc.createElement("nav") }),
        aside: ({ document: doc }) => ({ node: doc.createElement("aside") }),
      },
    });
    controller.open(gallery, 0);
    const share =
      dialog().querySelector(".re-lightbox-close")?.previousElementSibling;
    expect(share?.textContent).toBe("Share");
    expect(share?.parentElement?.className).toBe("re-lightbox-toolbar-end");
    expect(dialog().querySelector(".re-lightbox-caption + nav")).not.toBeNull();
    expect(dialog().querySelector(".re-lightbox-aside > aside")).not.toBeNull();
    controller.next();
    expect(updates.slice(0, 1)).toEqual([0]);
    expect(updates).toContain(1);
    await controller.close();
    controller.destroy();
    expect(destroyed).toBe(1);
  });

  it("keeps the current image when the list grows or changes around it", () => {
    const controller = create({ history: false });
    const items = gallery.slice(0, 5);
    controller.open(items, 4);
    const current = controller.getSlide(4);
    controller.append(gallery.slice(5));
    expect(controller.getState()).toMatchObject({ index: 4, count: 6 });
    expect(controller.getSlide(4)).toBe(current);
    expect(dialog().querySelector(".re-lightbox-counter")?.textContent).toBe(
      "5 / 6",
    );
    expect(
      dialog().querySelector<HTMLButtonElement>(".re-lightbox-next")?.disabled,
    ).toBe(false);
    const extra = { src: "https://example.test/extra.jpg" };
    controller.setItems([extra, ...items, gallery[5]]);
    expect(controller.getState()).toMatchObject({ index: 5, count: 7 });
    expect(controller.getSlide(5)).toBe(current);
    expect(current?.isConnected).toBe(true);
  });

  it("shows index, or else the nearest image left, when the current one is removed", () => {
    const controller = create({ history: false });
    controller.open(gallery, 3);
    controller.setItems([...gallery.slice(0, 3), ...gallery.slice(4)]);
    expect(controller.getState()).toMatchObject({ index: 3, count: 5 });
    expect(controller.getSlide(3)?.getAttribute("aria-label")).toBe(
      "Image 4 of 5",
    );
    controller.setItems(gallery.slice(0, 2), 0);
    expect(controller.getState()).toMatchObject({ index: 0, count: 2 });
    expect(dialog().querySelectorAll(".re-lightbox-slide")).toHaveLength(2);
  });

  it("reports, announces and plays the item that replaces the current one at its index", async () => {
    const resume = vi.fn();
    const clip = {
      type: "clip",
      mount: () => ({ resume, pause() {}, unmount() {} }),
    };
    const controller = create({ history: false, content: [clip] });
    const changes: number[] = [];
    controller.on("change", (event) => changes.push(event.index));
    const items = [...gallery.slice(0, 3), { type: "clip" }, gallery[4]];
    controller.open(items, 2);
    await Promise.resolve();
    await Promise.resolve();
    expect(resume).not.toHaveBeenCalled();
    controller.setItems(items.filter((_, index) => index !== 2));
    expect(controller.getState()).toMatchObject({ index: 2, count: 4 });
    expect(changes).toEqual([2]);
    expect(dialog().querySelector(".re-lightbox-status")?.textContent).toBe(
      "Image 3 of 4",
    );
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it("keeps the closing photo's list for the close flight and counts the new one after it", async () => {
    const tiles = gallery.slice(0, 3).map(() => {
      const tile = document.createElement("button");
      document.body.append(tile);
      return tile;
    });
    const controller = create({ history: false });
    const items = gallery
      .slice(0, 3)
      .map((item, index) => ({ ...item, origin: tiles[index] }));
    controller.subscribe((state) => {
      if (state.isClosing && controller.getState().count === 3)
        controller.setItems([items[0]]);
    });
    controller.open(items, 2);
    await Promise.resolve();
    await Promise.resolve();
    const closing = controller.close();
    expect(controller.getState()).toMatchObject({ index: 2, count: 3 });
    await closing;
    expect(document.activeElement).toBe(tiles[2]);
    expect(controller.getState()).toMatchObject({
      isOpen: false,
      index: 0,
      count: 1,
    });
  });

  it("closes with the usual close when setItems empties the list", async () => {
    const controller = create({ history: false });
    const events: string[] = [];
    for (const type of ["beforeclose", "closed"] as const)
      controller.on(type, (event) => events.push(event.type));
    controller.open(gallery, 1);
    controller.setItems([]);
    expect(controller.getState().isClosing).toBe(true);
    await controller.close();
    expect(document.querySelector("dialog")).toBeNull();
    expect(events).toEqual(["beforeclose", "closed"]);
    expect(controller.getState()).toMatchObject({ isOpen: false, count: 0 });
    expect(() => controller.open([])).toThrow(TypeError);
  });

  it("builds append during the close flight on the list that waits for the close", async () => {
    const controller = create({ history: false });
    controller.open(gallery.slice(0, 2), 0);
    let closing = controller.close();
    expect(controller.getState().isClosing).toBe(true);
    controller.append([gallery[2]]);
    controller.append([gallery[3]]);
    await closing;
    expect(controller.getState()).toMatchObject({ isOpen: false, count: 4 });
    controller.open(gallery.slice(0, 2), 0);
    closing = controller.close();
    controller.setItems([gallery[4]]);
    controller.append([gallery[5]]);
    await closing;
    expect(controller.getState()).toMatchObject({
      count: 2,
      item: gallery[4],
    });
  });

  it("closes when setItems empties the list although beforeclose vetoes, and says that close cannot be cancelled", async () => {
    const controller = create({ history: false });
    const cancelable: boolean[] = [];
    controller.on("beforeclose", (event) => {
      event.preventDefault();
      cancelable.push(event.cancelable, event.defaultPrevented);
    });
    controller.open(gallery, 1);
    controller.setItems([]);
    expect(controller.getState().isClosing).toBe(true);
    await controller.close();
    expect(document.querySelector("dialog")).toBeNull();
    expect(cancelable).toEqual([false, false]);
    expect(controller.getState()).toMatchObject({ isOpen: false, count: 0 });
  });

  it("closes when a beforeclose listener empties the list and then vetoes", async () => {
    const controller = create({ history: false });
    const cancelable: boolean[] = [];
    controller.on("beforeclose", (event) => {
      cancelable.push(event.cancelable);
      controller.setItems([]);
      event.preventDefault();
    });
    controller.open(gallery, 1);
    void controller.close();
    expect(controller.getState().isClosing).toBe(true);
    await controller.close();
    expect(document.querySelector("dialog")).toBeNull();
    expect(cancelable).toEqual([true]);
    expect(controller.getState()).toMatchObject({ isOpen: false, count: 0 });
  });

  it("leaves no dialog, scroll lock or open state when a slot, renderContent or an origin throws in open()", () => {
    const fail = (): never => {
      throw new Error("Broken");
    };
    for (const [options, items] of [
      [{ slots: { toolbarEnd: fail } }, gallery],
      [{ renderContent: fail }, gallery],
      [{}, gallery.map((item) => ({ ...item, origin: fail }))],
    ] as const) {
      const controller = create({ history: false, ...options });
      expect(() => controller.open(items, 1)).toThrow("Broken");
      expect(document.querySelector("dialog")).toBeNull();
      expect(document.body.style.overflow).toBe("");
      expect(controller.getState()).toMatchObject({
        isOpen: false,
        isClosing: false,
      });
    }
  });

  it("keeps embed providers to the module they were passed to", () => {
    const provider = {
      name: "videos",
      pattern: /^https:\/\/videos\.test\/(\w+)/,
      url: (match: RegExpExecArray) => `https://player.videos.test/${match[1]}`,
    };
    const frame = (module: ReturnType<typeof embed>) => {
      const box = document.createElement("div");
      module.mount(box, {
        item: { type: "embed", src: "https://videos.test/abc" },
        index: 0,
        signal: new AbortController().signal,
        autoplay: false,
      });
      return box.querySelector("iframe")?.src;
    };
    expect([frame(embed({ providers: [provider] })), frame(embed())]).toEqual([
      "https://player.videos.test/abc",
      "about:blank",
    ]);
  });

  it("plays a video item from src with previewSrc as its poster", async () => {
    const controller = create({
      history: false,
      content: [video()],
      autoplayMedia: false,
    });
    controller.open([
      {
        type: "video",
        src: "https://example.test/clip.webm",
        previewSrc: "https://example.test/poster.jpg",
      },
    ]);
    await new Promise((resolve) => setTimeout(resolve));
    const player = document.querySelector("video");
    expect([player?.getAttribute("src"), player?.poster]).toEqual([
      "https://example.test/clip.webm",
      "https://example.test/poster.jpg",
    ]);
  });

  it("reads an item from the link, data attributes, the tile and its figure", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <figure><a href="/large.JPG?w=2000" data-lightbox-caption="Link caption"><img src="/small.jpg" alt="a"></a><figcaption> Figure caption </figcaption></figure>
      <a href="/photos/2" data-lightbox-caption="Link caption"><img src="/tile.jpg" data-lightbox-src="/full.jpg" data-lightbox-srcset="/900.jpg 900w, /1800.jpg 1800w" data-lightbox-sizes="50vw" data-lightbox-width="1800" data-lightbox-height="1200" alt="b"></a>
      <img src="/same.jpg" data-lightbox-caption="Image caption" alt="c">`;
    document.body.append(root);
    const images = [...root.querySelectorAll("img")];
    for (const image of images) {
      Object.defineProperty(image, "naturalWidth", { value: 300 });
      Object.defineProperty(image, "naturalHeight", { value: 200 });
    }
    const triggers = [...root.querySelectorAll<HTMLElement>("a"), images[2]];
    expect(triggers.map((trigger) => lightboxItemFromElement(trigger))).toEqual(
      [
        {
          src: "/large.JPG?w=2000",
          srcset: undefined,
          sizes: undefined,
          previewSrc: images[0].src,
          width: undefined,
          height: undefined,
          alt: "a",
          caption: "Figure caption",
          origin: images[0],
        },
        {
          src: "/full.jpg",
          srcset: "/900.jpg 900w, /1800.jpg 1800w",
          sizes: "50vw",
          previewSrc: images[1].src,
          width: 1800,
          height: 1200,
          alt: "b",
          caption: "Link caption",
          origin: images[1],
        },
        {
          src: images[2].src,
          srcset: undefined,
          sizes: undefined,
          previewSrc: images[2].src,
          width: 300,
          height: 200,
          alt: "c",
          caption: "Image caption",
          origin: images[2],
        },
      ],
    );
  });

  it("opens a linked image's full file from bindLightboxGallery", () => {
    const loaded: string[] = [];
    const source = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    );
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
      function (this: HTMLImageElement, value: string) {
        source?.set?.call(this, value);
        if (!this.className) loaded.push(this.getAttribute("src") ?? "");
      },
    );
    const root = document.createElement("div");
    root.innerHTML = `<a href="/large.jpg"><img src="/small.jpg" alt=""></a>`;
    document.body.append(root);
    bindLightboxGallery(root, create({ history: false }));
    root.querySelector("img")?.click();
    expect(loaded).toContain("/large.jpg");
    expect(loaded).not.toContain("/small.jpg");
  });

  it("opens only the images of the clicked group", () => {
    const root = document.createElement("div");
    root.innerHTML = ["a", "b", "a", "b", "b"]
      .map(
        (group, index) =>
          `<a data-lightbox-group="${group}"><img src="https://example.test/${index}.jpg" alt="${group}${index}"></a>`,
      )
      .join("");
    document.body.append(root);
    const controller = create({ history: false });
    bindLightboxGallery(root, controller);
    root.querySelectorAll("img")[3].click();
    expect(controller.getState()).toMatchObject({ count: 3, index: 1 });
    expect(
      [
        ...dialog().querySelectorAll<HTMLImageElement>(".re-lightbox-image"),
      ].map((image) => image.alt),
    ).toEqual(["b1", "b3", "b4"]);
  });

  it("reads a trigger without an image as a media item, and leaves a page link to the page", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <a href="/item/7" data-lightbox-type="iframe">Quick view</a>
      <a href="/about">About</a>
      <button type="button" data-lightbox-src="/full.jpg"><img src="/tile.jpg" alt="Tile"></button>`;
    document.body.append(root);
    const [quick, about] = root.querySelectorAll("a");
    const button = root.querySelector("button") as HTMLElement;
    expect([
      lightboxItemFromElement(quick),
      lightboxItemFromElement(about),
      lightboxItemFromElement(button),
    ]).toEqual([
      {
        type: "iframe",
        src: "/item/7",
        previewSrc: undefined,
        width: undefined,
        height: undefined,
        alt: "Quick view",
        caption: undefined,
        origin: quick,
      },
      null,
      expect.objectContaining({ src: "/full.jpg", alt: "Tile" }),
    ]);
  });

  it("fills options the lightbox lacks from data-lightbox-options and rejects bad JSON by name", () => {
    const root = document.createElement("div");
    root.id = "prints";
    root.dataset.lightboxOptions = JSON.stringify({
      thumbnails: "bottom",
      loop: true,
      strings: { close: "Fermer" },
    });
    root.innerHTML = `<a href="/0.jpg"><img src="/0.jpg"></a><a href="/1.jpg"><img src="/1.jpg"></a>`;
    document.body.append(root);
    const controller = create({ history: false, loop: false });
    bindLightboxGallery(root, controller);
    root.querySelector("img")?.click();
    expect([
      Boolean(dialog().querySelector(".re-lightbox-thumbnails")),
      controller.getState().canPrev,
      dialog().querySelector(".re-lightbox-close")?.getAttribute("aria-label"),
    ]).toEqual([true, false, "Fermer"]);
    for (const value of ["{thumbnails:", '"bottom"', '{"container":1}'])
      expect(() => {
        root.dataset.lightboxOptions = value;
        bindLightboxGallery(root, create());
      }).toThrow(/data-lightbox-options on div#prints/);
  });

  it("takes a link as a trigger only for an image or lightbox data, and never a download link", () => {
    const root = document.createElement("div");
    root.innerHTML = `<figure>
      <a href="/full-0.jpg"><img src="/tile-0.jpg" alt="Tile"></a>
      <figcaption><a href="/full-0.jpg" download>Download full size</a> <a href="/full-0.jpg">Full size</a></figcaption>
    </figure>
    <a href="/full-1.jpg" download><img src="/tile-1.jpg" alt="Saved"></a>
    <a href="/clip.html" data-lightbox-src="/full-2.jpg">Third</a>`;
    document.body.append(root);
    const controller = create({ history: false });
    bindLightboxGallery(root, controller);
    const click = (element: Element) => {
      const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      element.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const [, download, text, saved] = root.querySelectorAll("a");
    expect([
      click(download),
      click(text),
      click(saved.querySelector("img") as HTMLImageElement),
    ]).toEqual([false, false, false]);
    expect(document.querySelector("dialog")).toBeNull();
    expect(click(root.querySelector("img") as HTMLImageElement)).toBe(true);
    expect(controller.getState()).toMatchObject({ index: 0, count: 2 });
    expect(controller.getState().item?.src).toBe("/full-0.jpg");
  });

  it("refuses a second argument that is no lightbox, and leaves clicks to the page once the lightbox is destroyed", () => {
    const root = document.createElement("div");
    root.innerHTML = `<a href="/0.jpg"><img src="/0.jpg"></a>`;
    document.body.append(root);
    expect(() =>
      bindLightboxGallery(root, { history: false } as unknown as Parameters<
        typeof bindLightboxGallery
      >[1]),
    ).toThrow(TypeError);
    const click = () => {
      const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      root.querySelector("img")?.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const errors: unknown[] = [];
    const report = (event: ErrorEvent) => {
      event.preventDefault();
      errors.push(event.error);
    };
    window.addEventListener("error", report);
    const unbind = bindLightboxGallery(root, create({ history: false }), {
      item: () => ({ src: "/0.jpg", width: -1 }),
    });
    expect(click()).toBe(false);
    window.removeEventListener("error", report);
    unbind();
    expect(errors).toEqual([expect.any(TypeError)]);
    const controller = create({ history: false });
    bindLightboxGallery(root, controller);
    controller.destroy();
    expect(click()).toBe(false);
  });

  it("applies a gallery's data-lightbox-options only while one of its photos is open", async () => {
    const galleries = [
      { loop: true, thumbnails: "bottom" },
      undefined,
      { loop: false, thumbnails: false, strings: { close: "Fermer" } },
    ].map((options) => {
      const root = document.createElement("div");
      if (options) root.dataset.lightboxOptions = JSON.stringify(options);
      root.innerHTML = `<a href="/0.jpg"><img src="/0.jpg"></a><a href="/1.jpg"><img src="/1.jpg"></a>`;
      document.body.append(root);
      return root;
    });
    const controller = create({ history: false, strings: { next: "Onward" } });
    for (const root of galleries) bindLightboxGallery(root, controller);
    const seen = [];
    for (const at of [0, 1, 2, 0]) {
      galleries[at].querySelector("img")?.click();
      seen.push([
        controller.getState().canPrev,
        Boolean(dialog().querySelector(".re-lightbox-thumbnails")),
        dialog()
          .querySelector(".re-lightbox-close")
          ?.getAttribute("aria-label"),
        dialog().querySelector(".re-lightbox-next")?.getAttribute("aria-label"),
      ]);
      await controller.close();
      seen.push(controller.getState().canPrev);
    }
    expect(seen).toEqual([
      [true, true, "Close gallery", "Onward"],
      false,
      [false, false, "Close gallery", "Onward"],
      false,
      [false, false, "Fermer", "Onward"],
      false,
      [true, true, "Close gallery", "Onward"],
      false,
    ]);
  });

  it("knows the modules of a lightbox made by another copy of the package", async () => {
    const copy = (await import(
      "./index.js?second-copy" as string
    )) as typeof import("./index.js");
    expect(copy.bindLightboxGallery).not.toBe(bindLightboxGallery);
    const root = document.createElement("div");
    root.innerHTML = `<a href="/0.jpg"><img src="/0.jpg"></a><a href="/clip.mp4" data-lightbox-type="video">Clip</a>`;
    document.body.append(root);
    const controller = create({ history: false });
    copy.bindLightboxGallery(root, controller);
    const clip = new MouseEvent("click", { bubbles: true, cancelable: true });
    root.querySelectorAll("a")[1].dispatchEvent(clip);
    expect(clip.defaultPrevented).toBe(false);
    root.querySelector("img")?.click();
    expect(controller.getState()).toMatchObject({ isOpen: true, count: 1 });
  });

  it("opens what item(trigger) returns and leaves a trigger it returns null for to the page", () => {
    const root = document.createElement("div");
    root.innerHTML = `<a href="/0.jpg"><img src="/0.jpg"></a><a href="/1.jpg"><img src="/1.jpg"></a><a href="/2.jpg"><img src="/2.jpg"></a>`;
    document.body.append(root);
    const links = [...root.querySelectorAll("a")];
    const controller = create({ history: false });
    bindLightboxGallery(root, controller, {
      item: (trigger) =>
        trigger === links[1]
          ? null
          : { src: `${trigger.getAttribute("href")}?large`, origin: trigger },
    });
    const skipped = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
    });
    links[1].dispatchEvent(skipped);
    expect(skipped.defaultPrevented).toBe(false);
    expect(document.querySelector("dialog")).toBeNull();
    links[2].querySelector("img")?.click();
    expect(controller.getState()).toMatchObject({ count: 2, index: 1 });
    expect(controller.getState().item?.src).toBe("/2.jpg?large");
  });

  it("adds one history entry, closes on Back and goes back after another close", async () => {
    const controller = create();
    controller.open(gallery, 0);
    const opened = history.length;
    const entry = (history.state as Record<string, unknown>).reuseLightbox;
    expect(entry).toEqual(expect.any(String));
    controller.open(gallery, 2);
    expect(history.length).toBe(opened);
    history.back();
    await vi.waitFor(() => expect(document.querySelector("dialog")).toBeNull());
    controller.open(gallery, 1);
    expect(history.length).toBe(opened);
    expect((history.state as Record<string, unknown>).reuseLightbox).toBe(
      entry,
    );
    const popped = new Promise((resolve) =>
      addEventListener("popstate", resolve, { once: true }),
    );
    await controller.close();
    await popped;
    expect(history.length).toBe(opened);
    expect(
      (history.state as Record<string, unknown> | null)?.reuseLightbox,
    ).not.toBe(entry);
  });

  it("reports closed once the back lands, or before a new open, and stops when a closed listener destroys", async () => {
    const controller = create();
    const events: string[] = [];
    for (const type of ["open", "closed"] as const)
      controller.on(type, (event) => events.push(event.type));
    controller.open(gallery, 0);
    void controller.close();
    for (let tick = 0; tick < 5; tick++) await Promise.resolve();
    expect(controller.getState().isOpen).toBe(false);
    expect(events).toEqual(["open"]);
    controller.open(gallery, 1);
    expect(events).toEqual(["open", "closed", "open"]);
    dialog().close();
    expect(events).toEqual(["open", "closed", "open"]);
    await vi.waitFor(() =>
      expect(events).toEqual(["open", "closed", "open", "closed"]),
    );
    const destroying = create({ history: false });
    destroying.on("closed", () => destroying.destroy());
    destroying.open(gallery, 0);
    destroying.open(gallery, 1);
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("waits for a back on its way instead of closing the next lightbox or going back twice", async () => {
    const first = create();
    const second = create();
    first.open(gallery, 0);
    const opened = history.length;
    const pops: unknown[] = [];
    const count = (event: Event) => pops.push(event);
    addEventListener("popstate", count);
    first.destroy();
    second.open(gallery, 1);
    await second.close();
    second.open(gallery, 2);
    await new Promise((resolve) => setTimeout(resolve, 10));
    removeEventListener("popstate", count);
    expect(pops).toHaveLength(1);
    expect(second.getState().isOpen).toBe(true);
    expect(history.length).toBe(opened);
    expect((history.state as Record<string, unknown>).reuseLightbox).toEqual(
      expect.any(String),
    );
  });
});

describe("lightbox chrome, taps and keys", () => {
  const touch = (type: string, x = 512, y = 384, target?: Element) => {
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX: x,
      clientY: y,
    });
    Object.defineProperties(event, {
      pointerId: { value: 1 },
      pointerType: { value: "touch" },
    });
    (target ?? dialog().querySelector(".re-lightbox-viewport"))?.dispatchEvent(
      event,
    );
  };
  const tap = (x = 512, y = 384) => {
    touch("pointerdown", x, y);
    touch("pointerup", x, y);
  };
  const key = (init: KeyboardEventInit) =>
    dialog().dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    );

  it("toggles the controls 300ms after a single tap, and a second tap brings them back", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const controller = create();
    controller.open(gallery);
    tap();
    vi.advanceTimersByTime(299);
    expect(dialog().dataset.chrome).toBe("shown");
    vi.advanceTimersByTime(1);
    expect(dialog().dataset.chrome).toBe("hidden");
    expect(controller.getState().chrome).toBe("hidden");
    vi.advanceTimersByTime(500);
    tap();
    vi.advanceTimersByTime(300);
    expect(controller.getState().chrome).toBe("shown");
  });

  it("zooms on a double tap without the single tap's toggle", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const controller = create();
    controller.open(gallery);
    tap();
    vi.advanceTimersByTime(120);
    tap();
    expect(controller.getState().zoom.scale).toBe(2.5);
    expect(controller.getState().chrome).toBe("hidden");
    vi.advanceTimersByTime(1000);
    expect(controller.getState().chrome).toBe("hidden");
    tap();
    vi.advanceTimersByTime(100);
    tap();
    expect(controller.getState()).toMatchObject({
      zoom: { scale: 1 },
      chrome: "shown",
    });
    vi.advanceTimersByTime(1000);
    expect(controller.getState().chrome).toBe("shown");
  });

  it("closes on a tap beside the photo, and on any tap with imageClick close", async () => {
    const controller = create({ history: false });
    controller.open(gallery);
    const frame = dialog().querySelector<HTMLElement>(
      '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
    );
    if (!frame) throw new Error("Missing frame");
    frame.getBoundingClientRect = () => new DOMRect(212, 159, 600, 450);
    tap(512, 100);
    expect(controller.getState().isClosing).toBe(true);
    await controller.close();
    const closer = create({ imageClick: "close", history: false });
    closer.open(gallery);
    tap();
    expect(closer.getState()).toMatchObject({
      isClosing: true,
      zoom: { scale: 1 },
    });
  });

  it("hides a still mouse's controls after autoHide and never with autoHide false", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const controller = create();
    controller.open(gallery);
    vi.advanceTimersByTime(2499);
    expect(dialog().dataset.chrome).toBe("shown");
    vi.advanceTimersByTime(1);
    expect(dialog().dataset.chrome).toBe("hidden");
    controller.destroy();
    expect(vi.getTimerCount()).toBe(0);
    const pinned = create({ autoHide: false });
    pinned.open(gallery);
    vi.advanceTimersByTime(10_000);
    expect(dialog().dataset.chrome).toBe("shown");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows hidden controls on any key and pages with Home and End", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const controller = create();
    controller.open(gallery, 2);
    vi.advanceTimersByTime(2500);
    expect(dialog().dataset.chrome).toBe("hidden");
    key({ key: "Shift" });
    expect(dialog().dataset.chrome).toBe("shown");
    key({ key: "End" });
    expect(controller.getState().index).toBe(5);
    key({ key: "Home" });
    expect(controller.getState().index).toBe(0);
  });

  it("hides the controls on zoom after a tap, though the tapped control keeps :hover", () => {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      return selector === ":hover"
        ? this.classList.contains("re-lightbox-toolbar")
        : matches.call(this, selector);
    });
    const controller = create();
    controller.open(gallery);
    controller.zoomTo(2);
    expect(controller.getState().chrome).toBe("shown");
    controller.zoomTo(1);
    touch("pointerdown");
    touch("pointercancel");
    controller.zoomTo(2);
    expect(controller.getState().chrome).toBe("hidden");
  });

  it("keeps a held dismiss drag where the finger is when the photo lays out again", () => {
    const controller = create();
    controller.open(gallery);
    const frame = dialog().querySelector<HTMLElement>(
      '.re-lightbox-slide[aria-hidden="false"] .re-lightbox-frame',
    );
    touch("pointerdown", 512, 300);
    touch("pointermove", 512, 400);
    const dragged = frame?.style.transform;
    expect(dragged).toContain("translate(0px, 100px)");
    window.dispatchEvent(new Event("resize"));
    expect(frame?.style.transform).toBe(dragged);
    touch("pointerup", 512, 400);
    expect(controller.getState().isOpen).toBe(true);
  });

  it("keeps grouped and non-Latin numbers whole in the counter", () => {
    const controller = create({
      strings: {
        counter: (index, count) =>
          `${(index + 1234).toLocaleString("en")} / ${(count + 6).toLocaleString("ar-EG")}`,
      },
    });
    controller.open(gallery);
    const numbers = [
      ...dialog().querySelectorAll(".re-lightbox-counter-number"),
    ].map((number) => number.textContent);
    expect(numbers).toEqual(["1,234", (12).toLocaleString("ar-EG")]);
  });

  it("zooms a photo up to its file pixels and an SVG up to 4x the fit", () => {
    const controller = create({ maxZoom: undefined });
    controller.open(gallery);
    controller.toggleZoom();
    expect(controller.getState().zoom.scale).toBeCloseTo(
      1600 / ((704 * 4) / 3),
    );
    controller.zoomTo(10);
    expect(controller.getState().zoom.scale).toBeCloseTo(1.7045);
    controller.open([
      { src: "https://example.test/plan.svg", width: 1600, height: 1200 },
    ]);
    controller.toggleZoom();
    expect(controller.getState().zoom.scale).toBe(2.5);
    controller.zoomTo(10);
    expect(controller.getState().zoom.scale).toBe(4);
  });

  it("offers no zoom for a photo the screen already shows whole, or one of unknown size", () => {
    const controller = create({ maxZoom: undefined });
    for (const item of [
      { src: "https://example.test/small.jpg", width: 800, height: 600 },
      { src: "https://example.test/unknown.jpg" },
    ]) {
      controller.open([item]);
      expect(
        dialog().querySelector<HTMLButtonElement>(".re-lightbox-zoom")?.hidden,
      ).toBe(true);
      expect(dialog().dataset.zoomable).toBe("false");
      controller.toggleZoom();
      key({ key: "=" });
      expect(controller.getState().zoom.scale).toBe(1);
    }
  });

  it("pans 10% of the screen with the arrows while zoomed and pages with them at fit", () => {
    const controller = create();
    controller.open(gallery, 2);
    controller.zoomTo(4);
    key({ key: "ArrowRight" });
    key({ key: "ArrowDown" });
    const { index, zoom } = controller.getState();
    expect(index).toBe(2);
    expect(zoom.x).toBeCloseTo(-102.4);
    expect(zoom.y).toBeCloseTo(-76.8);
    key({ key: "ArrowLeft" });
    key({ key: "ArrowUp" });
    expect(controller.getState().zoom.x).toBeCloseTo(0);
    expect(controller.getState().zoom.y).toBeCloseTo(0);
    key({ key: "0" });
    key({ key: "ArrowRight" });
    expect(controller.getState().index).toBe(3);
  });

  it("keeps the zoom across a resize and drops it when the photo changes", () => {
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
    });
    const controller = create();
    controller.open(gallery, 2);
    controller.zoomTo(2, { x: 100, y: 50 });
    const zoomed = controller.getState().zoom;
    window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(new Event("resize"));
    vi.advanceTimersByTime(32);
    vi.useRealTimers();
    expect(controller.getState().zoom).toEqual(zoomed);
    expect(zoomed.scale).toBe(2);
    const frame = dialog().querySelectorAll<HTMLElement>(".re-lightbox-frame");
    controller.next();
    expect(frame[1].style.transform).toBe("");
    expect(controller.getState().zoom).toEqual({ scale: 1, x: 0, y: 0 });
  });

  it("closes on Escape while zoomed", () => {
    const controller = create({ history: false });
    controller.open(gallery);
    controller.zoomTo(2);
    dialog().dispatchEvent(new Event("cancel", { cancelable: true }));
    expect(controller.getState().isClosing).toBe(true);
  });

  it("leaves keys with Alt, Ctrl or Meta to the browser", () => {
    const controller = create();
    controller.open(gallery, 2);
    for (const modifier of ["altKey", "ctrlKey", "metaKey"]) {
      key({ key: "ArrowRight", [modifier]: true });
      key({ key: "=", [modifier]: true });
    }
    expect(controller.getState()).toMatchObject({
      index: 2,
      zoom: { scale: 1 },
    });
  });

  it("shows one photo without arrows, counter or paging", () => {
    const controller = create();
    controller.open(gallery.slice(0, 1));
    for (const selector of [
      ".re-lightbox-prev",
      ".re-lightbox-next",
      ".re-lightbox-counter",
    ])
      expect(dialog().querySelector<HTMLElement>(selector)?.hidden).toBe(true);
    controller.append(gallery.slice(1, 2));
    expect(
      dialog().querySelector<HTMLElement>(".re-lightbox-next")?.hidden,
    ).toBe(false);
  });

  it("rewrites only the counter characters that change and announces the slide once in its own region", () => {
    const controller = create();
    controller.open(
      Array.from({ length: 12 }, (_, i) => ({ ...gallery[0], src: `${i}` })),
      8,
    );
    const counter = dialog().querySelector(".re-lightbox-counter");
    const status = dialog().querySelector('[role="status"]');
    expect(counter?.getAttribute("aria-hidden")).toBe("true");
    expect(counter?.textContent).toBe("9 / 12");
    const tail = [...(counter?.children ?? [])].slice(1);
    controller.next();
    expect(counter?.textContent).toBe("10 / 12");
    const after = [...(counter?.children ?? [])].slice(1);
    for (const [index, node] of tail.entries()) expect(after[index]).toBe(node);
    expect(status?.textContent).toBe("Image 10 of 12, Caption 0");
    const nodes = [...(counter?.querySelectorAll("span") ?? [])].map(
      (cell) => cell.firstChild,
    );
    controller.setOptions({ loop: true });
    const kept = [...(counter?.querySelectorAll("span") ?? [])].map(
      (cell) => cell.firstChild,
    );
    for (const [index, node] of nodes.entries()) expect(kept[index]).toBe(node);
    expect(
      dialog().querySelectorAll("[aria-live], [role=status]"),
    ).toHaveLength(1);
    controller.setOptions({
      strings: {
        slide: (index, count, caption) =>
          `写真 ${index + 1}/${count}${caption ? `：${caption}` : ""}`,
      },
    });
    controller.next();
    expect(status?.textContent).toBe("写真 11/12：Caption 0");
  });
});
