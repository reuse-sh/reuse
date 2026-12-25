import type { CarouselInternals } from "./internal.js";

export interface CarouselStrings {
  previous: string;
  next: string;
  goTo(index: number, count: number): string;
  counter(index: number, count: number): string;
  slide(index: number, count: number): string;
  play: string;
  pause: string;
  progress: string;
  carouselRole: string;
  slideRole: string;
}

export interface CarouselOptions {
  slides?: string;
  align?: "start" | "center";
  loop?: boolean;
  drag?: boolean;
  group?: number | "page";
  autoplay?: number;
  releaseMotion?: "spring" | "native";
  releaseDuration?: number;
  moveMotion?: "spring" | "native";
  wheel?: "vertical";
  strings?: Partial<CarouselStrings>;
}

export interface CarouselState {
  readonly index: number;
  readonly count: number;
  readonly progress: number;
  readonly canPrev: boolean;
  readonly canNext: boolean;
  readonly isPlaying: boolean;
  readonly isDragging: boolean;
  readonly isLooping: boolean;
  readonly isPaused: boolean;
  readonly pageCount: number;
  readonly pageIndex: number;
  readonly pages: readonly number[];
  readonly visible: readonly number[];
  readonly autoplayProgress: number;
  readonly seamSlides: readonly number[];
}

export interface CarouselEvent {
  readonly state: CarouselState;
}

export interface CarouselEventMap {
  change: CarouselEvent;
  settle: CarouselEvent;
  play: CarouselEvent;
  pause: CarouselEvent;
}

export interface CarouselListenerOptions {
  signal?: AbortSignal;
}

export interface CarouselHandle {
  setPosition(px: number): void;
  release(): void;
}

export interface Carousel {
  next(): void;
  prev(): void;
  goTo(index: number, behavior?: ScrollBehavior): void;
  getState(): CarouselState;
  subscribe(
    listener: (state: CarouselState) => void,
    options?: CarouselListenerOptions,
  ): () => void;
  on<K extends keyof CarouselEventMap>(
    type: K,
    listener: (event: CarouselEventMap[K]) => void,
    options?: CarouselListenerOptions,
  ): () => void;
  refresh(): void;
  setEnabled(enabled: boolean): void;
  play(): void;
  pause(): void;
  hold(reason: string, isHeld: boolean): void;
  take(owner: string, options?: { onInterrupt?: () => void }): CarouselHandle;
  setOptions(options: Partial<Omit<CarouselOptions, "slides">>): void;
  destroy(): void;
}

function offsetLeft(element: HTMLElement): number {
  let position = 0;
  let current: HTMLElement | null = element;
  while (current) {
    position += current.offsetLeft;
    current = current.offsetParent as HTMLElement | null;
  }
  return position;
}

// Computed scroll padding keeps percentages and calc() unresolved, so a probe lays it out against the scrollport width.
function scrollPadding(viewport: HTMLElement, value: string): number {
  if (/^[\d.]+px$/.test(value)) return Number.parseFloat(value);
  if (!/\d/.test(value)) return 0;
  const box = document.createElement("div");
  const probe = document.createElement("div");
  box.style.cssText = `position: absolute; visibility: hidden; width: ${viewport.clientWidth}px; height: 0; overflow: hidden;`;
  probe.style.width = value;
  box.append(probe);
  viewport.append(box);
  const padding = probe.offsetWidth;
  box.remove();
  return padding;
}

function generic(element: HTMLElement) {
  return (
    !element.hasAttribute("role") &&
    (element.localName === "div" || element.localName === "span")
  );
}

function report(error: unknown) {
  if (typeof globalThis.reportError === "function")
    globalThis.reportError(error);
  else
    setTimeout(() => {
      throw error;
    });
}

// The last stretch a hand moved in one direction. A hand recoils as it lets go, so it turns only
// once it comes back by more than a quarter of the stretch, and at least 20px.
function follow(stroke: { from: number; to: number; at: number }, at: number) {
  const back = (at - stroke.to) * Math.sign(stroke.from - stroke.to);
  stroke.at = at;
  if (back <= 0) stroke.to = at;
  else if (back > Math.max(20, Math.abs(stroke.to - stroke.from) / 4)) {
    stroke.from = stroke.to;
    stroke.to = at;
  }
}

function clamp(value: number, max: number): number {
  return Math.max(0, Math.min(value, max));
}

// Scroll speed in px/ms above which a released mouse drag moves on to the next slide.
const FLICK_VELOCITY = 0.4;
// How far ahead in ms a released drag's speed carries it, close to trackpad momentum.
const GLIDE = 260;
// Rubber band constant for a mouse drag past either end.
const STRETCH = 0.55;
// The furthest a strip stretches past an end, in px, close to trackpad overscroll.
const STRETCH_LIMIT = 120;
const RELEASE_SAMPLE_WINDOW = 80;
// How far a mouse drag goes past a slide that fills the strip to move on to the next, in px, and
// how far it goes when it is still moving faster than PAGE_VELOCITY at the release.
const PAGE_DISTANCE = 50;
const PAGE_FLICK_DISTANCE = 20;
const PAGE_VELOCITY = 0.15;
const MAX_SPRING_STEP = 64;
const REST_DISTANCE = 0.5;
const MOVE_DURATION = 500;
const INPUT_WINDOW = 100;
const SPEED_WINDOW = 64;
const SLOW_SCROLL = 0.1;
const FAST_SCROLL = 0.5;
const SCROLL_QUIET = 150;
const WHEEL_NOTCH = 50;

// Solves (1 + u)e^-u = REST_DISTANCE / distance, so a spring from rest arrives after the duration.
function settleFrequency(distance: number, duration: number) {
  const ratio = Math.log(Math.max(Math.abs(distance) / REST_DISTANCE, 1));
  let u = ratio;
  for (let step = 0; step < 4; step++) u = ratio + Math.log(1 + u);
  return Math.max(u, 1) / duration;
}

const stateAttributes = [
  "data-re-dragging",
  "data-re-scrolling",
  "data-re-static",
  "data-re-at-start",
  "data-re-at-end",
];

const internalKey = Symbol.for("@reuse-sh/carousel internals");

function internalsOf(carousel: Carousel) {
  return (carousel as unknown as Record<symbol, CarouselInternals | undefined>)[
    internalKey
  ];
}

const defaultStrings: CarouselStrings = {
  previous: "Previous slide",
  next: "Next slide",
  goTo: (index, count) => `Go to slide ${index + 1} of ${count}`,
  counter: (index, count) => `${index + 1} / ${count}`,
  slide: (index, count) => `${index + 1} of ${count}`,
  play: "Play slideshow",
  pause: "Pause slideshow",
  progress: "Slide position",
  carouselRole: "carousel",
  slideRole: "slide",
};

function mergeStrings(
  base: Partial<CarouselStrings> = {},
  fallback: Partial<CarouselStrings> = {},
  next: Partial<CarouselStrings> = {},
) {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(next)) {
    const restored = value ?? fallback[key as keyof CarouselStrings];
    if (restored === undefined) delete merged[key];
    else merged[key] = restored;
  }
  return merged as Partial<CarouselStrings>;
}

function validate(options: CarouselOptions) {
  if (
    options.group !== undefined &&
    options.group !== "page" &&
    (!Number.isInteger(options.group) || options.group < 1)
  ) {
    throw new RangeError("Carousel group must be a positive integer or page.");
  }
  if (
    options.autoplay !== undefined &&
    (!Number.isFinite(options.autoplay) || options.autoplay <= 0)
  ) {
    throw new RangeError("Carousel autoplay must be a positive interval.");
  }
  for (const name of ["releaseMotion", "moveMotion"] as const) {
    const motion = options[name];
    if (motion !== undefined && motion !== "spring" && motion !== "native")
      throw new RangeError(`Carousel ${name} must be spring or native.`);
  }
  if (options.wheel !== undefined && options.wheel !== "vertical") {
    throw new RangeError("Carousel wheel must be vertical.");
  }
  const duration = options.releaseDuration;
  if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0)) {
    throw new RangeError("Carousel releaseDuration must be a positive time.");
  }
}

const liveOptions = [
  "autoplay",
  "loop",
  "group",
  "align",
  "drag",
  "releaseMotion",
  "releaseDuration",
  "moveMotion",
  "wheel",
  "strings",
] as const;

const motions = ["spring", "native"] as const;

const markupValues: {
  [K in Exclude<keyof CarouselOptions, "strings">]-?: readonly (
    | NonNullable<CarouselOptions[K]>
    | typeof Number
    | typeof String
    | typeof Boolean
  )[];
} = {
  slides: [String],
  align: ["start", "center"],
  loop: [Boolean],
  drag: [Boolean],
  group: [Number, "page"],
  autoplay: [Number],
  releaseMotion: motions,
  releaseDuration: [Number],
  moveMotion: motions,
  wheel: ["vertical"],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function markupOptions(viewport: HTMLElement): CarouselOptions {
  const json = viewport.dataset.carouselOptions;
  if (json === undefined) return {};
  const name = `Carousel data-carousel-options on ${viewport.localName}${
    viewport.id
      ? `#${viewport.id}`
      : viewport.classList[0]
        ? `.${viewport.classList[0]}`
        : ""
  }`;
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {}
  if (!isRecord(value)) throw new TypeError(`${name} is not a JSON object.`);
  const check = (key: string, valid: boolean) => {
    if (!valid) throw new TypeError(`${name} has an invalid "${key}".`);
  };
  for (const [key, option] of Object.entries(value)) {
    if (key === "strings") {
      check(key, isRecord(option));
      for (const [text, string] of Object.entries(option as object))
        check(
          `strings.${text}`,
          Object.hasOwn(defaultStrings, text) &&
            typeof defaultStrings[text as keyof CarouselStrings] ===
              typeof string,
        );
    } else
      check(
        key,
        Object.hasOwn(markupValues, key) &&
          markupValues[key as keyof typeof markupValues].some(
            (allowed) =>
              allowed === option || allowed === Object(option).constructor,
          ),
      );
  }
  return value as CarouselOptions;
}

export function createCarousel(
  viewport: HTMLElement,
  initialOptions: CarouselOptions = {},
): Carousel {
  const document = viewport.ownerDocument;
  const browserWindow = document.defaultView;
  if (!browserWindow) throw new Error("Carousel requires a browser document.");
  const window = browserWindow;
  const markup = markupOptions(viewport);
  const options = {
    ...markup,
    ...initialOptions,
    strings: mergeStrings(
      markup.strings,
      markup.strings,
      initialOptions.strings,
    ),
  };
  validate(options);
  const created: CarouselOptions = { ...markup };
  const strings = { ...defaultStrings, ...options.strings };

  const initialTabIndex = viewport.getAttribute("tabindex");
  const hadClass = viewport.classList.contains("re-carousel");
  const previousOverflow = viewport.style.overflowX;
  const previousSnap = viewport.style.scrollSnapType;
  const previousCursor = viewport.style.cursor;
  const ownedSlides = new Set<HTMLElement>();
  const slideStyles = new Map<
    HTMLElement,
    { translate: string; snap: string }
  >();
  const rendered = new Map<HTMLElement, string>();
  const laps = new Map<HTMLElement, number>();
  const spacers: HTMLElement[] = [];
  const observedSlides = new Set<HTMLElement>();
  const measured = new Map<Element, string | number>();
  let span = 0;
  let gap = 0;
  let starts: number[] = [];
  let aligned: number[] = [];
  let anchor = 0;
  let seam: readonly number[] = Object.freeze([]);
  let taken: {
    owner: string;
    base: number;
    px: number;
    onInterrupt?: () => void;
  } | null = null;
  let stops: boolean[] = [];
  const listeners = new Set<{
    type?: string;
    listener: (value: never) => void;
    off: () => void;
  }>();
  const holds = new Set<string>();
  const internalHolds = new Set<string>();
  const cleanup: (() => void)[] = [];
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia?.("(hover: hover) and (pointer: fine)");
  let slides: HTMLElement[] = [];
  let targets: number[] = [];
  let max = 0;
  let rtl = false;
  let destroyed = false;
  let enabled = true;
  let requestedPlaying = options.autoplay !== undefined;
  const optionListeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settleTimer: ReturnType<typeof setTimeout> | undefined;
  let pendingIndex: number | undefined;
  let pendingPosition: number | undefined;
  let disabledPosition = 0;
  let stretch = 0;
  let lastScroll = Number.NEGATIVE_INFINITY;
  let lastInput = Number.NEGATIVE_INFINITY;
  let userScroll: { time: number; position: number } | null = null;
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let written = 0;
  let snapMode: "mandatory" | "proximity" | "none" = "mandatory";
  let snapport = 0;
  let dragReady = false;
  // Covers the slides during a drag and holds its pointer capture. Browsers hover the capturing
  // element and show its cursor, so a slide there would stay hovered, and a cursor on the viewport
  // would restyle every slide, since they inherit it.
  const shield = document.createElement("span");
  shield.style.cssText =
    "all: initial; position: absolute; user-select: none; inset: 0; z-index: 9999; cursor: grabbing";
  let held: HTMLElement = viewport;
  let shieldTimer: ReturnType<typeof setTimeout> | undefined;
  let refreshFrame = 0;
  let refreshQueued = false;
  let pointer: {
    id: number;
    x: number;
    position: number;
    moved: boolean;
    caught: boolean;
    stroke: { from: number; to: number; at: number };
    samples: { time: number; position: number }[];
  } | null = null;
  let grabbedTouch: number | undefined;
  let fingers = 0;
  let instantFrame = 0;
  let deferredSmooth: number | undefined;
  let smoothTarget: number | undefined;
  let spring: {
    frame: number;
    value: number;
    velocity: number;
    target: number;
    time: number;
    started: number;
    takeover: boolean;
    frequency: number;
    fresh: boolean;
  } | null = null;
  let scrolling = false;
  let suppressClick = false;
  let widths: number[] = [];
  let width = 0;
  let pages: readonly number[] = Object.freeze([]);
  let pageIndices = new Set<number>();
  let waited = 0;
  let runningSince: number | undefined;
  let clockFrame = 0;
  let unsettled = false;
  let stopping = false;
  // Screen readers announce changes to a live region already in the page, not one inserted with its text.
  let silent = false;
  let catchesClicks = true;
  const publishesOffsets =
    Reflect.get(initialOptions, internalKey) !== "omitOffsets";
  const live = document.createElement("div");
  live.setAttribute("aria-live", "polite");
  live.setAttribute("aria-atomic", "true");
  live.style.cssText =
    "position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap;";
  const ownsRole = generic(viewport);
  const roled = new Map<HTMLElement, boolean>();
  let state: CarouselState = Object.freeze({
    index: 0,
    count: 0,
    progress: 0,
    canPrev: false,
    canNext: false,
    isPlaying: false,
    isDragging: false,
    isLooping: false,
    isPaused: false,
    pageCount: 0,
    pageIndex: 0,
    pages,
    visible: Object.freeze([]),
    autoplayProgress: 0,
    seamSlides: seam,
  });
  let emitted = state;
  const events: [string, CarouselState][] = [];
  let dispatching = false;

  function listen(
    target: EventTarget,
    type: string,
    listener: EventListener,
    options?: AddEventListenerOptions | boolean,
  ) {
    target.addEventListener(type, listener, options);
    cleanup.push(() => target.removeEventListener(type, listener, options));
  }

  function position() {
    return clamp(rtl ? -viewport.scrollLeft : viewport.scrollLeft, max);
  }

  function lapOf(index: number, current: number) {
    return span
      ? Math.round(
          (current + width / 2 - starts[index] - (widths[index] ?? 0) / 2) /
            span,
        )
      : 0;
  }

  function render() {
    if (!span && !publishesOffsets) return;
    const current = position() + stretch;
    slides.forEach((slide, index) => {
      const size = widths[index] ?? 0;
      const cycle = laps.get(slide) ?? lapOf(index, current);
      const offset =
        publishesOffsets && size
          ? Math.round(
              ((aligned[index] + cycle * span - current) / size) * 1000,
            ) / 1000
          : 0;
      const key = `${cycle}|${offset}`;
      if (rendered.get(slide) === key) return;
      rendered.set(slide, key);
      if (span) {
        slide.style.setProperty(
          "--re-carousel-shift",
          `${cycle * span * (rtl ? -1 : 1)}px`,
        );
        slide.setAttribute("data-re-cycle", String(cycle));
      }
      if (publishesOffsets)
        slide.style.setProperty("--re-carousel-offset", String(offset));
    });
  }

  function setStretch(value: number) {
    if (value === stretch) return;
    stretch = value;
    for (const slide of slides) {
      slide.style.translate = value
        ? `${rtl ? value : -value}px`
        : (slideStyles.get(slide)?.translate ?? "");
    }
    render();
  }

  function moveTo(virtual: number) {
    if (span || max <= 0) {
      scrollTo(virtual, "instant");
      return;
    }
    const edge = clamp(virtual, max);
    scrollTo(edge, "instant");
    setStretch(virtual - edge);
  }

  function stretchLimit() {
    return Math.min(STRETCH_LIMIT, viewport.clientWidth * 0.3) || 1;
  }

  function rubberBand(overflow: number) {
    const limit = stretchLimit();
    const damped =
      (1 - 1 / ((Math.abs(overflow) * STRETCH) / limit + 1)) * limit;
    return Math.sign(overflow) * damped;
  }

  function undoRubberBand(shown: number) {
    const limit = stretchLimit();
    const size = Math.min(Math.abs(shown), limit * 0.95);
    return (Math.sign(shown) * size * limit) / ((limit - size) * STRETCH);
  }

  function updateCursor() {
    viewport.style.cursor =
      enabled && dragReady && options.drag !== false && max > 0 && !destroyed
        ? "grab"
        : previousCursor;
  }

  function wrap(offset: number) {
    return ((offset % span) + span) % span;
  }

  // Browsers round scrollLeft, so the lap boundary sits midway between snap points, not on one.
  function loopPosition(current: number) {
    const first = targets[0] ?? span;
    const origin = first - (first + span - (targets.at(-1) ?? first)) / 2;
    return origin + wrap(current - origin);
  }

  function jumpLoop(target: number) {
    const turns = Math.round((target - position()) / span);
    for (const [slide, lap] of laps) laps.set(slide, lap + turns);
    const snap = viewport.style.scrollSnapType;
    viewport.style.scrollSnapType = "none";
    scrollTo(target, "instant");
    render();
    position();
    viewport.style.scrollSnapType = snap;
  }

  function recenterLoop() {
    if (!span || !enabled) return;
    const current = position();
    if (current >= span / 2 && current <= span * 2) return;
    const centered = loopPosition(current);
    const shift = centered - current;
    jumpLoop(centered);
    shiftPointer(shift);
    if (pendingPosition !== undefined) pendingPosition += shift;
    if (spring) {
      spring.value += shift;
      spring.target += shift;
    }
  }

  function shiftPointer(shift: number) {
    if (!pointer || !shift) return;
    pointer.position += shift;
    for (const sample of pointer.samples) sample.position += shift;
  }

  function targetAt(index: number, reference = position()) {
    const target = targets[index] ?? 0;
    if (!span) return target;
    return target + Math.round((reference - target) / span) * span;
  }

  function isPlaying() {
    return (
      requestedPlaying &&
      options.autoplay !== undefined &&
      !reducedMotion?.matches &&
      !document.hidden &&
      enabled &&
      !holds.size &&
      !internalHolds.size &&
      targets.some((target) => target > 0)
    );
  }

  function autoplayFraction() {
    if (options.autoplay === undefined) return 0;
    const running =
      runningSince === undefined ? 0 : window.performance.now() - runningSince;
    return Math.min(1, (waited + running) / options.autoplay);
  }

  function pageOf(index: number) {
    let page = 0;
    pages.forEach((start, at) => {
      if ((targets[start] ?? 0) <= (targets[index] ?? 0) + 1) page = at;
    });
    return page;
  }

  function slideVisibleAt(index: number, current: number) {
    const size = widths[index] ?? 0;
    if (size === 0) return false;
    let left = starts[index] - current;
    if (span) left += Math.round((width / 2 - left - size / 2) / span) * span;
    const overlap = Math.min(left + size, width) - Math.max(left, 0);
    return overlap >= size / 2 - 0.5;
  }

  function visibleSlides(current: number) {
    const shown: number[] = [];
    slides.forEach((_slide, index) => {
      if (slideVisibleAt(index, current)) shown.push(index);
    });
    return shown;
  }

  function attach(
    type: string | undefined,
    listener: (value: never) => void,
    { signal }: CarouselListenerOptions = {},
  ) {
    if (destroyed || signal?.aborted) return () => {};
    const off = () => {
      listeners.delete(entry);
      signal?.removeEventListener("abort", off);
    };
    const entry = { type, listener, off };
    listeners.add(entry);
    signal?.addEventListener("abort", off);
    return off;
  }

  // A listener that moves the strip publishes again, so later listeners read the newest state.
  function call(type?: string, detail?: CarouselState) {
    for (const entry of listeners)
      if (entry.type === type)
        try {
          (entry.listener as (value: unknown) => void)(
            type ? { state: detail } : state,
          );
        } catch (error) {
          report(error);
        }
  }

  function emit(type: string, detail: CarouselState) {
    call(type, detail);
    viewport.dispatchEvent(
      new window.CustomEvent(`re-carousel:${type}`, {
        bubbles: true,
        detail,
      }),
    );
  }

  function restartWait() {
    waited = 0;
    if (runningSince !== undefined) runningSince = window.performance.now();
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = setTimeout(advance, options.autoplay);
    }
    if (options.autoplay !== undefined)
      viewport.style.setProperty("--re-carousel-autoplay-progress", "0");
  }

  function publish(index = state.index) {
    if (destroyed) return;
    if (index !== state.index) restartWait();
    const current = position();
    viewport.toggleAttribute("data-re-static", max <= 0);
    viewport.toggleAttribute("data-re-at-start", !span && current < 1);
    viewport.toggleAttribute("data-re-at-end", !span && current > max - 1);
    const visible = visibleSlides(current);
    // Browsers round scrollLeft, so a strip resting on the first slide can sit just below it.
    const lap = span > 0 ? wrap(current - (targets[0] ?? span)) : 0;
    const next: CarouselState = {
      index,
      count: slides.length,
      progress:
        span > 0
          ? lap > span - 1
            ? 0
            : lap / span
          : max > 0
            ? current / max
            : 0,
      canPrev: enabled && max > 0 && (span > 0 || (targets[index] ?? 0) > 0),
      canNext:
        enabled && max > 0 && (span > 0 || (targets[index] ?? 0) < max - 1),
      isPlaying: isPlaying(),
      isDragging: pointer?.moved ?? false,
      isLooping: span > 0,
      isPaused: options.autoplay !== undefined && !requestedPlaying,
      pageCount: pages.length,
      pageIndex: pageOf(index),
      pages,
      visible:
        visible.length === state.visible.length &&
        visible.every((slide, at) => slide === state.visible[at])
          ? state.visible
          : Object.freeze(visible),
      autoplayProgress: Math.floor(autoplayFraction() * 100) / 100,
      seamSlides: seam,
    };
    if (
      (Object.keys(next) as (keyof CarouselState)[]).every(
        (key) => next[key] === state[key],
      )
    ) {
      return;
    }
    state = Object.freeze(next);
    call();
    const from = emitted;
    const to = state;
    emitted = to;
    if (to.index !== from.index) events.push(["change", to]);
    if (to.isPlaying !== from.isPlaying)
      events.push([to.isPlaying ? "play" : "pause", to]);
    if (dispatching) return;
    dispatching = true;
    try {
      for (let event = events.shift(); event; event = events.shift())
        emit(...event);
    } finally {
      dispatching = false;
      events.length = 0;
    }
  }

  function tick() {
    clockFrame = window.requestAnimationFrame(tick);
    const fraction = autoplayFraction();
    viewport.style.setProperty(
      "--re-carousel-autoplay-progress",
      String(fraction),
    );
    if (Math.floor(fraction * 100) / 100 !== state.autoplayProgress) publish();
  }

  function advance() {
    timer = undefined;
    waited = 0;
    runningSince = undefined;
    if (span || state.canNext) step(1);
    else goTo(0);
    schedule();
  }

  function schedule() {
    const playing = !destroyed && isPlaying();
    const now = window.performance.now();
    if (runningSince !== undefined) waited += now - runningSince;
    runningSince = playing ? now : undefined;
    clearTimeout(timer);
    timer = undefined;
    window.cancelAnimationFrame(clockFrame);
    clockFrame = 0;
    if (playing) {
      timer = setTimeout(
        advance,
        Math.max(0, (options.autoplay ?? 0) - waited),
      );
      clockFrame = window.requestAnimationFrame(tick);
    }
    publish();
  }

  function snaps(index: number) {
    return (
      (options.group ?? 1) === 1 || index === anchor || pageIndices.has(index)
    );
  }

  function alignSnap(index: number) {
    const slide = slides[index];
    if (slide)
      slide.style.scrollSnapAlign = snaps(index)
        ? (options.align ?? "start")
        : "none";
  }

  function setAnchor(index: number) {
    if (index === anchor) return;
    const previous = anchor;
    anchor = index;
    alignSnap(previous);
    alignSnap(index);
  }

  function nearestIndex(current = position()) {
    const distance = (index: number) =>
      Math.abs(targetAt(index, current) - current);
    let nearest = 0;
    for (let index = 1; index < targets.length; index++) {
      if (snaps(index) && distance(index) < distance(nearest) - 0.5)
        nearest = index;
    }
    const shown = state.index;
    return shown < targets.length &&
      snaps(shown) &&
      distance(shown) <= distance(nearest) + 0.5
      ? shown
      : nearest;
  }

  function nearestAhead(
    from: number,
    direction: 1 | -1,
    accepts: (index: number, distance: number) => boolean,
  ) {
    let best = -1;
    let nearest = Number.POSITIVE_INFINITY;
    targets.forEach((_target, index) => {
      if (!snaps(index)) return;
      const base = targetAt(index, from);
      for (const candidate of span
        ? [base - span, base, base + span]
        : [base]) {
        const distance = (candidate - from) * direction;
        if (distance > 1 && distance < nearest && accepts(index, distance)) {
          best = index;
          nearest = distance;
        }
      }
    });
    return best;
  }

  function indexAhead(direction: 1 | -1) {
    const best = nearestAhead(position(), direction, () => true);
    return best < 0 ? nearestIndex() : best;
  }

  function firstStop(from: number, to: number, direction: 1 | -1) {
    return nearestAhead(
      from,
      direction,
      (index, distance) =>
        stops[index] && distance < (to - from) * direction + 0.5,
    );
  }

  function meanVelocity(
    samples: { time: number; position: number }[],
    since: number,
  ) {
    const recent = samples.filter((sample) => sample.time >= since);
    const first = recent[0];
    const last = recent.at(-1);
    if (!first || !last || last.time - first.time < 1) return 0;
    return (last.position - first.position) / (last.time - first.time);
  }

  function stopSpring() {
    if (!spring) return;
    window.cancelAnimationFrame(spring.frame);
    spring = null;
  }

  function springFrame(now: number) {
    if (!spring) return;
    // Chrome's wheel animation and a touch fling keep scrolling after a spring's first
    // write, so a spring started during one writes over it until new input arrives.
    if (spring.fresh) {
      spring.value = position() + stretch;
      spring.fresh = false;
    } else if (
      Math.abs(position() - written) > 1 &&
      (!spring.takeover || lastInput > spring.started)
    ) {
      yieldToScroll();
      return;
    }
    const dt = Math.min(Math.max(now - spring.time, 0), MAX_SPRING_STEP);
    const { frequency } = spring;
    const offset = spring.value - spring.target;
    const slope = spring.velocity + frequency * offset;
    const decay = Math.exp(-frequency * dt);
    spring.value = spring.target + (offset + slope * dt) * decay;
    spring.velocity = (spring.velocity - frequency * slope * dt) * decay;
    spring.time = now;
    if (
      Math.abs(spring.target - spring.value) < REST_DISTANCE &&
      Math.abs(spring.velocity) < 0.02
    ) {
      const { target } = spring;
      spring = null;
      moveTo(target);
      render();
      settle();
      return;
    }
    moveTo(spring.value);
    recenterLoop();
    render();
    spring.frame = window.requestAnimationFrame(springFrame);
  }

  function startSpring(
    target: number,
    velocity: number,
    floor: number,
    rest: number,
    moving: typeof spring = null,
  ) {
    const value = moving?.value ?? position() + stretch;
    const distance = target - value;
    const speed = Math.abs(distance) < REST_DISTANCE ? 0 : velocity;
    spring = {
      frame: moving?.frame ?? window.requestAnimationFrame(springFrame),
      value,
      velocity: speed,
      target,
      time: moving?.time ?? window.performance.now(),
      started: window.performance.now(),
      takeover:
        moving?.takeover ??
        (window.performance.now() - lastScroll < INPUT_WINDOW &&
          Math.abs(position() - written) > 1),
      fresh: moving?.fresh ?? true,
      frequency:
        speed * distance > 0
          ? Math.max(floor, Math.abs((2 * speed) / distance))
          : rest,
    };
  }

  function yieldToScroll() {
    stopSpring();
    clearTimeout(settleTimer);
    pendingIndex = undefined;
    pendingPosition = undefined;
    viewport.style.scrollSnapType = previousSnap;
    settleTimer = setTimeout(settle, 180);
    publish(nearestIndex());
  }

  function viewportBox(styles: CSSStyleDeclaration) {
    return `${viewport.clientWidth} ${styles.paddingLeft} ${styles.paddingRight}`;
  }

  function settle() {
    stopping = false;
    if (pointer || spring || taken || fingers || grabbedTouch !== undefined)
      return;
    // A touch fling outlives an instant move, so only a native smooth scroll still heads for pendingPosition.
    if (
      pendingPosition !== undefined &&
      Math.abs(position() - pendingPosition) > 1 &&
      (smoothTarget !== undefined || deferredSmooth !== undefined)
    )
      return;
    clearTimeout(settleTimer);
    pendingIndex = undefined;
    pendingPosition = undefined;
    const index = enabled ? nearestIndex() : state.index;
    if (stretch && enabled) {
      goTo(index, "smooth", undefined, 0);
      return;
    }
    // Restoring mandatory snap away from a snap point makes the browser jump there
    // in one frame, so travel to the point first.
    if (
      enabled &&
      snapMode === "mandatory" &&
      viewport.style.scrollSnapType === "none" &&
      previousSnap !== "none" &&
      Math.abs(position() - targetAt(index)) > 1
    ) {
      goTo(index, "smooth", undefined, 0);
      return;
    }
    // Snap areas follow transforms, so snapping waits for a pressed slide to scale back.
    if (
      slides[index]
        ?.getAnimations?.()
        .some(
          (animation) =>
            (animation as CSSTransition).transitionProperty === "scale",
        )
    ) {
      settleTimer = setTimeout(settle, 50);
      return;
    }
    scrolling = false;
    setAnchor(index);
    if (span && enabled) {
      const current = position();
      const centered = loopPosition(current);
      if (Math.abs(current - centered) > 0.5) jumpLoop(centered);
    }
    viewport.style.scrollSnapType = previousSnap;
    publish(index);
    schedule();
    if (unsettled) {
      unsettled = false;
      emit("settle", state);
    }
  }

  function interrupt(restoreSnap = true) {
    stopSpring();
    clearTimeout(settleTimer);
    pendingIndex = undefined;
    pendingPosition = undefined;
    if (!restoreSnap) viewport.style.scrollSnapType = "none";
    scrollTo(position(), "instant");
    if (restoreSnap && !taken) viewport.style.scrollSnapType = previousSnap;
    if (stretch) settleTimer = setTimeout(settle, 180);
    publish(nearestIndex());
  }

  function stopMove() {
    interrupt(false);
    stopping = true;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 180);
  }

  function scrollTo(target: number, behavior: ScrollBehavior) {
    const resolved = reducedMotion?.matches ? "instant" : behavior;
    if (resolved === "smooth" && instantFrame) {
      deferredSmooth = target;
      return;
    }
    const interrupted =
      resolved !== "smooth" &&
      smoothTarget !== undefined &&
      Math.abs(position() - smoothTarget) > 1;
    viewport.scrollTo({ left: rtl ? -target : target, behavior: resolved });
    if (resolved === "smooth") {
      smoothTarget = target;
      return;
    }
    smoothTarget = undefined;
    deferredSmooth = undefined;
    written = position();
    // Chrome drops a smooth scroll that starts in the same frame as an instant
    // scroll which interrupted another smooth scroll, so it waits a frame.
    if (interrupted && !instantFrame && window.requestAnimationFrame) {
      instantFrame = window.requestAnimationFrame(() => {
        instantFrame = 0;
        if (deferredSmooth === undefined || destroyed) return;
        const left = deferredSmooth;
        deferredSmooth = undefined;
        viewport.scrollTo({ left: rtl ? -left : left, behavior: "smooth" });
        smoothTarget = left;
      });
    }
  }

  function goTo(
    index: number,
    behavior: ScrollBehavior = "smooth",
    direction?: 1 | -1,
    releaseSpeed?: number,
    from?: number,
  ) {
    if (pointer?.moved && !destroyed && enabled) {
      endDrag(false);
      suppressClick = true;
    }
    if (
      destroyed ||
      !enabled ||
      taken ||
      !slides.length ||
      !Number.isFinite(index)
    )
      return;
    const rounded = Math.round(index);
    const next =
      span > 0
        ? ((rounded % slides.length) + slides.length) % slides.length
        : clamp(rounded, slides.length - 1);
    if (max <= 0) {
      publish(next);
      return;
    }
    const reference = from ?? pendingPosition ?? position();
    let target = targetAt(next, reference);
    if (span && direction === 1 && target <= reference + 0.5) target += span;
    if (span && direction === -1 && target >= reference - 0.5) target -= span;
    travel(next, target, behavior, releaseSpeed);
  }

  function travel(
    index: number,
    destination: number,
    behavior: ScrollBehavior,
    releaseSpeed?: number,
    glideFree = false,
  ) {
    const motion =
      releaseSpeed === undefined ? options.moveMotion : options.releaseMotion;
    const glide =
      !reducedMotion?.matches &&
      behavior === "smooth" &&
      (stretch !== 0 || motion !== "native");
    const moving = glide && releaseSpeed === undefined ? spring : null;
    if (!moving) stopSpring();
    unsettled = true;
    stopping = false;
    setAnchor(index);
    let target = destination;
    pendingPosition = target;
    pendingIndex = index;
    if (span && !glide && (target < 0 || target > max)) {
      target = loopPosition(target);
      pendingPosition = target;
    }
    viewport.style.scrollSnapType = "none";
    if (glide && releaseSpeed === undefined) {
      const value = moving?.value ?? position() + stretch;
      const frequency = settleFrequency(target - value, MOVE_DURATION);
      startSpring(target, moving?.velocity ?? 0, frequency, frequency, moving);
    } else if (glide) {
      const settleRate = 6 / (options.releaseDuration ?? 260);
      startSpring(
        target,
        releaseSpeed ?? 0,
        glideFree ? 2 / GLIDE : settleRate,
        settleRate,
      );
    } else {
      setStretch(0);
      scrollTo(target, behavior);
    }
    render();
    publish(pendingIndex);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 180);
    schedule();
  }

  function stepIndex(current: number, direction: 1 | -1) {
    const at = targets[current] ?? 0;
    if (span && options.group === "page") {
      let count = 1;
      let distance = 0;
      while (count < slides.length) {
        const index =
          (current + direction * count + slides.length) % slides.length;
        const previous = (index - direction + slides.length) % slides.length;
        distance += (direction === 1 ? widths[previous] : widths[index]) + gap;
        if (distance >= width) break;
        count++;
      }
      return current + direction * count;
    }
    if (options.group === "page") {
      const distance = clamp(at + direction * width, max);
      let target = current;
      if (direction === 1) {
        target = targets.findIndex((value) => value >= distance - 1);
        if (target < 0) target = slides.length - 1;
      } else {
        for (let index = 0; index < targets.length; index++) {
          if (targets[index] <= distance + 1) target = index;
        }
      }
      return target;
    }
    return current + direction * (options.group ?? 1);
  }

  function measurePages() {
    if (!slides.length) return [];
    const found = [0];
    if (max <= 0) return found;
    for (let index = 0; ; ) {
      const next = span
        ? stepIndex(index, 1)
        : Math.min(stepIndex(index, 1), slides.length - 1);
      if (span ? next >= slides.length : next <= index) break;
      index = next;
      if (span || targets[index] > targets[found[found.length - 1]] + 1)
        found.push(index);
    }
    return found;
  }

  function step(direction: 1 | -1) {
    if (!enabled || destroyed || !slides.length || max === 0) return;
    goTo(
      span && (options.group ?? 1) !== 1
        ? pageAhead(state.index, direction)
        : stepIndex(state.index, direction),
      "smooth",
      direction,
    );
  }

  function pageAhead(current: number, direction: 1 | -1) {
    const ahead =
      direction === 1
        ? pages.find((start) => start > current)
        : [...pages].reverse().find((start) => start < current);
    return ahead ?? (direction === 1 ? pages[0] : (pages.at(-1) ?? 0));
  }

  function describeRole() {
    if (ownsRole)
      viewport.setAttribute("aria-roledescription", strings.carouselRole);
  }

  // A non-passive wheel listener makes the browser wait for script before scrolling, so it is added only for wheel: "vertical".
  let wheelPassive: boolean | undefined;
  function bindWheel() {
    const passive = options.wheel !== "vertical";
    if (passive === wheelPassive) return;
    wheelPassive = passive;
    viewport.removeEventListener("wheel", onWheel);
    viewport.addEventListener("wheel", onWheel, { passive });
  }

  function say(text: string) {
    if (silent) return;
    if (!live.isConnected) viewport.after(live);
    live.textContent = text;
  }

  function announced(move: () => void) {
    const before = state.index;
    move();
    if (state.index !== before) say(strings.slide(state.index, state.count));
  }

  function readSlides() {
    const selector = options.slides ?? "[data-carousel-slide]";
    const selected = Array.from(
      viewport.querySelectorAll<HTMLElement>(selector),
    ).filter((slide) => {
      const outer = slide.parentElement?.closest(selector);
      return !outer || !viewport.contains(outer);
    });
    const found =
      options.slides || selected.length
        ? selected
        : Array.from(viewport.children).filter(
            (child) => child instanceof window.HTMLElement,
          );
    return found.filter(
      (slide) => slide !== shield && !spacers.includes(slide),
    );
  }

  function requestRefresh() {
    if (refreshFrame) refreshQueued = true;
    else refresh();
  }

  function refresh() {
    if (destroyed) return;
    refreshQueued = false;
    if (!refreshFrame)
      refreshFrame = window.requestAnimationFrame(() => {
        refreshFrame = 0;
        if (refreshQueued) refresh();
      });
    const active = slides[state.index];
    const before = position();
    const offset = active ? before - targetAt(state.index, before) : 0;
    const goal = pendingIndex === undefined ? undefined : slides[pendingIndex];
    const glidingFree =
      spring !== null &&
      pendingIndex !== undefined &&
      Math.abs(spring.target - targetAt(pendingIndex, spring.target)) > 1;
    const snap = viewport.style.scrollSnapType;
    if (snap === previousSnap) {
      const snapType = window.getComputedStyle(viewport).scrollSnapType;
      snapMode =
        snapType === "none"
          ? "none"
          : !snapType || snapType.includes("mandatory")
            ? "mandatory"
            : "proximity";
    }
    viewport.style.scrollSnapType = "none";
    const viewportWidth = viewport.clientWidth;
    mutation?.disconnect();
    for (const spacer of spacers) spacer.remove();
    spacers.length = 0;
    // Slides may leave during a drag, so the strip is measured without its shield.
    shield.style.width = "0";
    for (const [slide, original] of slideStyles) {
      slide.style.translate = original.translate;
      slide.style.removeProperty("--re-carousel-shift");
      slide.style.removeProperty("--re-carousel-offset");
      slide.removeAttribute("data-re-cycle");
    }
    rendered.clear();
    laps.clear();
    stretch = 0;
    span = 0;
    slides = readSlides();
    const currentSlides = new Set(slides);
    for (const slide of slides) {
      if (!slide.classList.contains("re-carousel__slide")) {
        slide.classList.add("re-carousel__slide");
        ownedSlides.add(slide);
      }
      if (!slideStyles.has(slide))
        slideStyles.set(slide, {
          translate: slide.style.translate,
          snap: slide.style.scrollSnapAlign,
        });
    }
    rtl = window.getComputedStyle(viewport).direction === "rtl";
    max = Math.max(0, viewport.scrollWidth - viewportWidth);
    const origin = offsetLeft(viewport) + viewport.clientLeft;
    const styles = window.getComputedStyle(viewport);
    const padding = scrollPadding(viewport, styles.scrollPaddingInlineStart);
    snapport =
      viewportWidth -
      padding -
      scrollPadding(viewport, styles.scrollPaddingInlineEnd);
    widths = slides.map((slide) => slide.offsetWidth);
    stops = slides.map(
      (slide) => window.getComputedStyle(slide).scrollSnapStop === "always",
    );
    starts = slides.map((slide, index) => {
      const left = offsetLeft(slide) - origin;
      return rtl ? viewportWidth - left - widths[index] : left;
    });
    aligned = starts.map(
      (start, index) =>
        start -
        (options.align === "center"
          ? (viewportWidth - widths[index]) / 2
          : padding),
    );
    targets = aligned.map((target) => clamp(target, max));
    gap = Number.parseFloat(styles.columnGap) || 0;
    const cycle = slides.length
      ? (starts.at(-1) ?? 0) - starts[0] + (widths.at(-1) ?? 0) + gap
      : 0;
    if (
      options.loop &&
      max > 0 &&
      !widths.includes(0) &&
      cycle >= viewportWidth + Math.max(0, ...widths)
    ) {
      span = cycle;
      for (let index = 0; index < 2; index++) {
        const spacer = document.createElement("span");
        spacer.setAttribute("aria-hidden", "true");
        spacer.dataset.carouselSpacer = "";
        spacer.style.cssText = `flex: 0 0 ${span - gap}px; pointer-events: none; scroll-snap-align: none;`;
        spacers.push(spacer);
      }
      viewport.prepend(spacers[0]);
      viewport.append(spacers[1]);
      starts = starts.map((start) => start + span);
      aligned = aligned.map((target) => target + span);
      targets = aligned;
      max = Math.max(
        viewport.scrollWidth - viewportWidth,
        span * 3 - viewportWidth - gap,
      );
    }
    width = viewportWidth;
    shield.style.width = `${max + width - 1}px`;
    measured.clear();
    measured.set(viewport, viewportBox(styles));
    slides.forEach((slide, index) => {
      measured.set(slide, widths[index]);
    });
    const measuredPages = measurePages();
    if (measuredPages.join() !== pages.join()) {
      pages = Object.freeze(measuredPages);
      pageIndices = new Set(pages);
    }
    const seen = span
      ? slides
          .map((_slide, index) => index)
          .filter(
            (index) =>
              starts[index] - starts[0] < width ||
              starts[index] + widths[index] - starts[0] > span - gap - width,
          )
      : [];
    if (seen.join() !== seam.join()) seam = Object.freeze(seen);
    label(currentSlides);
    for (const slide of observedSlides) {
      if (!currentSlides.has(slide)) {
        observer?.unobserve(slide);
        observedSlides.delete(slide);
      }
    }
    for (const slide of slides) {
      if (observedSlides.has(slide)) continue;
      observer?.observe(slide);
      observedSlides.add(slide);
    }
    const index = active ? slides.indexOf(active) : -1;
    const retained = index < 0 ? clamp(state.index, slides.length - 1) : index;
    const goalIndex = goal ? slides.indexOf(goal) : -1;
    const moving =
      goalIndex >= 0 || Boolean(pointer?.moved) || scrolling || taken !== null;
    clearTimeout(settleTimer);
    pendingIndex = undefined;
    pendingPosition = undefined;
    anchor = retained;
    for (let at = 0; at < slides.length; at++) alignSnap(at);
    if (enabled)
      scrollTo((targets[retained] ?? 0) + (moving ? offset : 0), "instant");
    else disabledPosition = clamp(disabledPosition, max);
    if (taken) taken.base = position() - taken.px;
    render();
    shiftPointer(position() - before);
    viewport.style.scrollSnapType = snap;
    updateCursor();
    publish(retained);
    schedule();
    mutation?.observe(viewport, { childList: true, subtree: true });
    if (goalIndex >= 0 && enabled && spring) {
      const shift = position() - before;
      spring.value += shift;
      spring.target = !glidingFree
        ? targetAt(goalIndex, spring.target + shift)
        : span
          ? spring.target + shift
          : clamp(spring.target + shift, max);
      pendingIndex = goalIndex;
      pendingPosition = spring.target;
      publish(goalIndex);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 180);
    } else if (goalIndex >= 0 && enabled) goTo(goalIndex);
    else if (moving) {
      stopSpring();
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 180);
    }
  }

  function label(currentSlides = new Set(slides)) {
    for (const [slide, ownsLabel] of roled) {
      if (currentSlides.has(slide)) continue;
      unlabel(slide, ownsLabel);
      roled.delete(slide);
    }
    slides.forEach((slide, index) => {
      if (!roled.has(slide)) {
        if (!generic(slide)) return;
        slide.setAttribute("role", "group");
        roled.set(slide, !slide.hasAttribute("aria-label"));
      }
      slide.setAttribute("aria-roledescription", strings.slideRole);
      if (roled.get(slide))
        slide.setAttribute("aria-label", strings.slide(index, slides.length));
    });
  }

  function unlabel(slide: HTMLElement, ownsLabel: boolean) {
    slide.removeAttribute("role");
    slide.removeAttribute("aria-roledescription");
    if (ownsLabel) slide.removeAttribute("aria-label");
  }

  function hold(reason: string, isHeld: boolean) {
    if (destroyed) return;
    if (isHeld) holds.add(reason);
    else holds.delete(reason);
    schedule();
  }

  function internalHold(reason: string, isHeld: boolean) {
    if (destroyed) return;
    if (isHeld) internalHolds.add(reason);
    else internalHolds.delete(reason);
    schedule();
  }

  function untake() {
    taken = null;
    internalHold("take", false);
  }

  function interruptTake() {
    const hand = taken;
    if (!hand) return;
    untake();
    unsettled = true;
    hand.onInterrupt?.();
  }

  function endDrag(snap: boolean, time = window.performance.now()) {
    if (!pointer) return;
    const { moved, caught, stroke, samples } = pointer;
    const last = samples.at(-1)?.time ?? 0;
    const velocity = time - last <= 80 ? meanVelocity(samples, last - 100) : 0;
    const speed = meanVelocity(samples, time - RELEASE_SAMPLE_WINDOW);
    pointer = null;
    viewport.removeAttribute("data-re-dragging");
    suppressClick = (moved || caught) && snap;
    internalHold("pointer", false);
    const current = position() + stretch;
    const stop = current + speed * GLIDE;
    const projected = nearestIndex(stop);
    const direction = velocity > 0 ? 1 : -1;
    const nearest = nearestIndex(current);
    const rest = targetAt(nearest, current);
    const heading = stroke.to < stroke.from !== rtl ? 1 : -1;
    // A drag taken back can overshoot the press a little.
    const takenBack =
      stroke.from * stroke.to < 0 &&
      Math.abs(stroke.to) <= Math.abs(stroke.from);
    if (
      moved &&
      snap &&
      (snapMode === "none" ||
        (snapMode === "proximity" &&
          Math.abs(targetAt(projected, stop) - stop) > snapport / 3))
    ) {
      const end = span ? stop : clamp(stop, max);
      travel(nearestIndex(end), end, "smooth", speed, true);
    } else if (
      moved &&
      snap &&
      (takenBack || velocity * heading < FLICK_VELOCITY) &&
      widths[nearest] > snapport / 2
    ) {
      // Half of a slide that fills the strip is a long way for a mouse, so where the hand was
      // heading decides, not the nearest slide or the recoil at the release.
      const past = (current - rest) * heading + Math.abs(stroke.to - stroke.at);
      if (
        !takenBack &&
        past >
          (velocity * heading > PAGE_VELOCITY
            ? PAGE_FLICK_DISTANCE
            : PAGE_DISTANCE)
      )
        goTo(indexAhead(heading), "smooth", heading, speed, current);
      else goTo(nearest, "smooth", undefined, speed, current);
    } else if (moved && snap && Math.abs(velocity) >= FLICK_VELOCITY) {
      const end = targetAt(projected, stop);
      const blocked = firstStop(current, end, direction);
      if (blocked >= 0) goTo(blocked, "smooth", direction, speed, current);
      else if ((end - current) * direction > 1)
        goTo(projected, "smooth", undefined, speed, stop);
      else goTo(indexAhead(direction), "smooth", direction, speed, current);
    } else if (moved && snap)
      goTo(nearest, "smooth", undefined, speed, current);
    else if (moved || snap || stretch) settle();
    else if (!taken) viewport.style.scrollSnapType = previousSnap;
    publish();
  }

  const controller: Carousel = {
    next: () => announced(() => step(1)),
    prev: () => announced(() => step(-1)),
    goTo: (index, behavior) => goTo(index, behavior),
    getState: () => state,
    subscribe: (listener, options) => attach(undefined, listener, options),
    on: (type, listener, options) => attach(type, listener, options),
    refresh,
    setEnabled(value) {
      if (destroyed || value === enabled) return;
      endDrag(false);
      if (!value) {
        setStretch(0);
        interrupt();
      }
      enabled = value;
      disabledPosition = position();
      viewport.style.overflowX = value ? previousOverflow : "hidden";
      if (!value) scrollTo(disabledPosition, "instant");
      updateCursor();
      schedule();
    },
    play() {
      if (destroyed) return;
      requestedPlaying = true;
      schedule();
    },
    pause() {
      if (destroyed) return;
      requestedPlaying = false;
      schedule();
    },
    hold,
    take(owner, { onInterrupt } = {}) {
      const inert = { setPosition() {}, release() {} };
      if (destroyed || reducedMotion?.matches) return inert;
      if (pointer || fingers || grabbedTouch !== undefined) {
        unsettled = true;
        return inert;
      }
      const previous = taken;
      stopSpring();
      setStretch(0);
      clearTimeout(settleTimer);
      pendingIndex = undefined;
      pendingPosition = undefined;
      const hand = { owner, base: position(), px: 0, onInterrupt };
      taken = hand;
      viewport.style.scrollSnapType = "none";
      internalHold("take", true);
      if (previous && previous.owner !== owner) previous.onInterrupt?.();
      return {
        setPosition(px) {
          if (taken !== hand || !enabled || reducedMotion?.matches) return;
          if (!Number.isFinite(px)) return;
          hand.px = px;
          const goal = hand.base + px;
          scrollTo(span ? loopPosition(goal) : clamp(goal, max), "instant");
          render();
          publish(nearestIndex());
        },
        release() {
          if (taken !== hand) return;
          untake();
          if (snapMode !== "none" && enabled && max > 0 && slides.length)
            goTo(nearestIndex(), "smooth");
          else viewport.style.scrollSnapType = previousSnap;
        },
      };
    },
    setOptions(next) {
      if (destroyed) return;
      validate(next);
      const resolved: CarouselOptions = {};
      for (const name of liveOptions)
        if (Object.hasOwn(next, name))
          Object.assign(resolved, {
            [name]:
              next[name] === undefined
                ? created[name]
                : name === "strings"
                  ? mergeStrings(options.strings, created.strings, next.strings)
                  : next[name],
          });
      const changed = liveOptions.filter(
        (name) =>
          Object.hasOwn(resolved, name) && resolved[name] !== options[name],
      );
      if (!changed.length) return;
      const hadAutoplay = options.autoplay !== undefined;
      for (const name of changed)
        Object.assign(options, { [name]: resolved[name] });
      if (changed.includes("autoplay")) {
        if (options.autoplay === undefined) {
          requestedPlaying = false;
          viewport.style.removeProperty("--re-carousel-autoplay-progress");
        } else if (!hadAutoplay) requestedPlaying = true;
        waited = 0;
        runningSince = undefined;
      }
      if (options.drag === false) endDrag(false);
      Object.assign(strings, defaultStrings, options.strings);
      describeRole();
      label();
      bindWheel();
      if (
        changed.some(
          (name) => name === "loop" || name === "group" || name === "align",
        )
      )
        refresh();
      updateCursor();
      schedule();
      for (const listener of optionListeners) listener();
    },
    destroy() {
      if (destroyed) return;
      endDrag(false);
      clearTimeout(shieldTimer);
      letGo();
      destroyed = true;
      taken = null;
      clearTimeout(timer);
      clearTimeout(settleTimer);
      clearTimeout(quietTimer);
      window.cancelAnimationFrame(clockFrame);
      window.cancelAnimationFrame(instantFrame);
      window.cancelAnimationFrame(refreshFrame);
      stopSpring();
      observer?.disconnect();
      borderObserver?.disconnect();
      mutation?.disconnect();
      intersection?.disconnect();
      for (const remove of cleanup) remove();
      for (const entry of listeners) entry.off();
      optionListeners.clear();
      if (!hadClass) viewport.classList.remove("re-carousel");
      for (const name of stateAttributes) viewport.removeAttribute(name);
      viewport.style.removeProperty("--re-carousel-autoplay-progress");
      if (ownsRole) {
        viewport.removeAttribute("role");
        viewport.removeAttribute("aria-roledescription");
      }
      for (const [slide, ownsLabel] of roled) unlabel(slide, ownsLabel);
      live.remove();
      const restoredPosition = span
        ? (targets[state.index] ?? span) - span
        : position();
      for (const spacer of spacers) spacer.remove();
      if (span) {
        scrollTo(
          clamp(restoredPosition, viewport.scrollWidth - viewport.clientWidth),
          "instant",
        );
      }
      for (const [slide, original] of slideStyles) {
        slide.style.translate = original.translate;
        slide.style.scrollSnapAlign = original.snap;
        slide.style.removeProperty("--re-carousel-shift");
        slide.style.removeProperty("--re-carousel-offset");
        slide.removeAttribute("data-re-cycle");
      }
      for (const slide of ownedSlides) {
        slide.classList.remove("re-carousel__slide");
      }
      if (initialTabIndex === null) viewport.removeAttribute("tabindex");
      else viewport.setAttribute("tabindex", initialTabIndex);
      viewport.style.overflowX = previousOverflow;
      viewport.style.scrollSnapType = previousSnap;
      updateCursor();
    },
  };

  const resized = (entries: ResizeObserverEntry[]) => {
    if (
      entries.some(
        ({ target }) =>
          measured.get(target) !==
          (target === viewport
            ? viewportBox(window.getComputedStyle(viewport))
            : (target as HTMLElement).offsetWidth),
      )
    )
      requestRefresh();
  };
  const observer = window.ResizeObserver
    ? new window.ResizeObserver(resized)
    : undefined;
  const borderObserver = window.ResizeObserver
    ? new window.ResizeObserver(resized)
    : undefined;
  const mutation = window.MutationObserver
    ? new window.MutationObserver(() => {
        const next = readSlides();
        if (
          next.length === slides.length &&
          next.every((slide, index) => slide === slides[index])
        )
          return;
        requestRefresh();
      })
    : undefined;
  const intersection = window.IntersectionObserver
    ? new window.IntersectionObserver(
        ([entry]) => internalHold("offscreen", entry.intersectionRatio < 0.5),
        { threshold: 0.5 },
      )
    : undefined;

  function setScrolling(value: boolean) {
    viewport.toggleAttribute("data-re-scrolling", value);
  }

  function trackScroll() {
    const now = window.performance.now();
    const current = position();
    if (!userScroll) {
      if (now - lastInput > INPUT_WINDOW) return;
      userScroll = { time: now, position: current };
      setScrolling(true);
    } else if (now - userScroll.time >= SPEED_WINDOW) {
      const speed =
        Math.abs(current - userScroll.position) / (now - userScroll.time);
      if (speed < SLOW_SCROLL) setScrolling(false);
      else if (speed > FAST_SCROLL) setScrolling(true);
      userScroll = { time: now, position: current };
    }
    clearTimeout(quietTimer);
    quietTimer = setTimeout(() => {
      userScroll = null;
      setScrolling(false);
    }, SCROLL_QUIET);
  }

  // WebKit refreshes the cursor of a still mouse only when a cursor changes under it, so the mark
  // leaves with the shield.
  function letGo() {
    held.removeAttribute("data-re-held");
    shield.remove();
  }

  function moveDrag(event: Event) {
    const input = event as PointerEvent;
    if (input.pointerId !== pointer?.id) return;
    const delta = input.clientX - pointer.x;
    follow(pointer.stroke, delta);
    if (!pointer.moved) {
      // The page takes this move for a gesture of its own, such as the lightbox's vertical drag.
      if (input.defaultPrevented) return;
      if (Math.abs(delta) < 5) return;
      // A driver or a move from code that started during the press moved the strip, so the drag starts from there.
      if (taken || pendingIndex !== undefined) {
        if (taken) interruptTake();
        else interrupt(false);
        if (!pointer) return;
        pointer.position = position() + (rtl ? -delta : delta);
      }
      pointer.moved = true;
      held.setAttribute("data-re-held", "");
      viewport.append(shield);
      // Synthesized pointers, such as WebKit's touch emulation, are not active and cannot be captured.
      try {
        shield.setPointerCapture(pointer.id);
      } catch {}
      viewport.style.scrollSnapType = "none";
      viewport.setAttribute("data-re-dragging", "");
    }
    input.preventDefault();
    const goal = pointer.position + (rtl ? delta : -delta);
    const edge = clamp(goal, max);
    scrollTo(edge, "instant");
    if (!span && max > 0) setStretch(rubberBand(goal - edge));
    pointer.samples = [
      ...pointer.samples.slice(-7),
      { time: input.timeStamp, position: position() + stretch },
    ];
    recenterLoop();
    render();
    publish(nearestIndex());
  }

  function readyDrag() {
    if (
      dragReady ||
      options.drag === false ||
      max <= 0 ||
      (finePointer && !finePointer.matches)
    )
      return;
    dragReady = true;
    listen(window, "pointermove", moveDrag);
    // A shield that a page removes with the slides loses the capture at the document. WebKit sends the
    // click after a release to the page if the shield leaves before it, so the shield waits for this task.
    for (const type of ["pointerup", "lostpointercapture", "pointercancel"])
      listen(window, type, (event) => {
        // A page that captured the pointer on the viewport loses it to the shield as a drag starts.
        if (
          type === "lostpointercapture" &&
          event.target === viewport &&
          pointer?.moved
        )
          return;
        if ((event as PointerEvent).pointerId === pointer?.id)
          endDrag(type !== "pointercancel", event.timeStamp);
        clearTimeout(shieldTimer);
        shieldTimer = setTimeout(() => {
          if (!pointer) letGo();
        });
      });
    listen(window, "blur", () => {
      endDrag(false);
      letGo();
    });
    listen(viewport, "dragstart", (event) => {
      if (pointer) event.preventDefault();
    });
    listen(
      viewport,
      "click",
      (event) => {
        // A drag ended by a move can leave its suppression unused, so a click from a key (detail 0) passes.
        if (!suppressClick || (event as MouseEvent).detail === 0) return;
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
      },
      true,
    );
    updateCursor();
  }

  viewport.classList.add("re-carousel");
  if (initialTabIndex === null) viewport.tabIndex = 0;
  if (ownsRole) viewport.setAttribute("role", "region");
  describeRole();
  viewport.after(live);
  listen(viewport, "scroll", () => {
    if (!enabled) {
      if (Math.abs(position() - disabledPosition) > 0.5) {
        scrollTo(disabledPosition, "instant");
      }
      return;
    }
    if (taken) {
      render();
      publish(nearestIndex());
      return;
    }
    if (pointer?.moved) recenterLoop();
    scrolling = true;
    unsettled = true;
    if (Math.abs(position() - written) > 0.5)
      lastScroll = window.performance.now();
    trackScroll();
    render();
    publish(pendingIndex ?? nearestIndex());
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 180);
  });
  listen(viewport, "scrollend", () => {
    if (!stopping) settle();
  });
  const onWheel = (event: Event) => {
    const wheel = event as WheelEvent;
    lastInput = window.performance.now();
    if (wheel.defaultPrevented) return;
    if (
      options.wheel === "vertical" &&
      enabled &&
      !wheel.ctrlKey &&
      !wheel.shiftKey &&
      Math.abs(wheel.deltaY) > Math.abs(wheel.deltaX) &&
      (wheel.deltaMode !== 0 || Math.abs(wheel.deltaY) >= WHEEL_NOTCH)
    ) {
      const direction = wheel.deltaY > 0 ? 1 : -1;
      if (direction === 1 ? !state.canNext : !state.canPrev) return;
      wheel.preventDefault();
      step(direction);
      return;
    }
    if (pendingIndex !== undefined && !stretch) stopMove();
  };
  bindWheel();
  cleanup.push(() => viewport.removeEventListener("wheel", onWheel));
  const slideContaining = (target: Node) =>
    slides.findIndex((slide) => slide.contains(target));
  listen(viewport, "keydown", (event) => {
    const key = event as KeyboardEvent;
    const target = key.target as HTMLElement;
    if (
      !enabled ||
      key.defaultPrevented ||
      key.altKey ||
      key.ctrlKey ||
      key.metaKey
    )
      return;
    const owner = key
      .composedPath()
      .find(
        (node) =>
          node instanceof window.Element &&
          node.matches(
            ".re-carousel, input, textarea, select, [contenteditable], [data-lightbox-interactive], [data-carousel-dots], [role=toolbar], [role=slider], [role=tablist], [role=menu], [role=listbox], [role=combobox], [role=grid], [role=tree], [role=spinbutton]",
          ),
      );
    if (owner !== viewport) return;
    const before = state.index;
    if (key.key === "Home") announced(() => goTo(0));
    else if (key.key === "End") announced(() => goTo(slides.length - 1));
    else if (key.key === (rtl ? "ArrowLeft" : "ArrowRight"))
      announced(() => step(1));
    else if (key.key === (rtl ? "ArrowRight" : "ArrowLeft"))
      announced(() => step(-1));
    else return;
    key.preventDefault();
    if (state.index !== before && slideContaining(target) >= 0)
      viewport.focus({ preventScroll: true });
  });
  listen(viewport, "pointerenter", () => internalHold("hover", true));
  listen(viewport, "pointerleave", () => internalHold("hover", false));
  const holdFocus = (event: Event) => {
    const focused = event.composedPath()[0] as Element;
    internalHold("focus", focused.matches(":focus-visible"));
  };
  listen(viewport, "focusin", (event) => {
    holdFocus(event);
    const { target, relatedTarget } = event as FocusEvent;
    if (
      !enabled ||
      taken ||
      !(target instanceof window.HTMLElement) ||
      target === viewport ||
      (relatedTarget instanceof window.Element &&
        relatedTarget.closest("dialog:not([open])"))
    )
      return;
    const index = slideContaining(target);
    if (index < 0 || pendingIndex === index) return;
    const strip = viewport.getBoundingClientRect();
    const item = target.getBoundingClientRect();
    if (item.right <= strip.left || item.left >= strip.right)
      goTo(index, "instant");
  });
  listen(viewport, "keyup", holdFocus);
  listen(viewport, "focusout", (event) => {
    const next = (event as FocusEvent).relatedTarget as Node | null;
    if (!next || !viewport.contains(next)) internalHold("focus", false);
  });
  listen(document, "visibilitychange", schedule);
  if (reducedMotion) listen(reducedMotion, "change", schedule);
  if (!observer) listen(window, "resize", requestRefresh);
  listen(
    viewport,
    "pointermove",
    (event) => {
      if ((event as PointerEvent).buttons) lastInput = window.performance.now();
      readyDrag();
    },
    { passive: true },
  );
  listen(viewport, "pointerdown", (event) => {
    const input = event as PointerEvent;
    const target = input.target as HTMLElement;
    suppressClick = false;
    if (taken && input.pointerType !== "mouse") {
      grabbedTouch = input.pointerId;
      interrupt(false);
      interruptTake();
      return;
    }
    if (!enabled || input.button !== 0) return;
    if (input.pointerType !== "mouse") {
      // A touch on a moving strip stops it; release continues to a snap point.
      if (pendingIndex === undefined) return;
      interrupt(false);
      grabbedTouch = input.pointerId;
      return;
    }
    const inner = target.closest(".re-carousel");
    if (inner && inner !== viewport && inner.scrollWidth > inner.clientWidth)
      return;
    const draggable =
      options.drag !== false &&
      !target.closest(
        "input, select, textarea, [contenteditable], [role=slider], [data-carousel-no-drag]",
      );
    if (draggable) readyDrag();
    if (!draggable || !dragReady) {
      if (pendingIndex !== undefined) stopMove();
      return;
    }
    const caught =
      catchesClicks &&
      (spring !== null || window.performance.now() - lastScroll < 100);
    interrupt(false);
    suppressClick = false;
    // The release of an earlier press may never have arrived. A shield left by it stays until this
    // press ends: removing it here loses its capture, which would end the new drag.
    held.removeAttribute("data-re-held");
    held = slides.find((slide) => slide.contains(target)) ?? viewport;
    pointer = {
      id: input.pointerId,
      x: input.clientX,
      position: position() + (stretch && undoRubberBand(stretch)),
      moved: false,
      caught,
      stroke: { from: 0, to: 0, at: 0 },
      samples: [],
    };
    // A slide with a cursor of its own keeps it until the drag starts.
    if (window.getComputedStyle(held).cursor === "grab")
      held.setAttribute("data-re-held", "");
    internalHold("pointer", true);
  });
  // Touch pointers are captured by the element they pressed, so their release reaches the viewport.
  const releaseTouch = (event: Event) => {
    if ((event as PointerEvent).pointerId !== grabbedTouch) return;
    grabbedTouch = undefined;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 180);
  };
  for (const type of ["pointerup", "pointercancel"])
    listen(viewport, type, releaseTouch);
  // A native pan cancels its pointer while the finger stays down, so fingers are counted from touch events.
  const countFingers = (event: Event) => {
    const before = fingers;
    fingers = Array.from((event as TouchEvent).touches).filter((touch) =>
      viewport.contains(touch.target as Node),
    ).length;
    if (fingers || !before || !unsettled) return;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 180);
  };
  listen(viewport, "touchstart", countFingers, { passive: true });
  for (const type of ["touchend", "touchcancel"])
    listen(window, type, countFingers, { passive: true });
  observer?.observe(viewport);
  borderObserver?.observe(viewport, { box: "border-box" });
  refresh();
  mutation?.observe(viewport, { childList: true, subtree: true });
  intersection?.observe(viewport);
  const reach: CarouselInternals = {
    viewport,
    strings,
    slides: () => slides,
    pagePositions: () =>
      pages.map((index) =>
        span
          ? ((targets[index] ?? 0) - (targets[0] ?? 0)) / span
          : max > 0
            ? (targets[index] ?? 0) / max
            : 0,
      ),
    settling: () => unsettled,
    willKeepVisible: (index) =>
      slideVisibleAt(index, position()) &&
      (pendingPosition === undefined || slideVisibleAt(index, pendingPosition)),
    align: () => options.align,
    goTo: (index, behavior, announce) =>
      announce ? announced(() => goTo(index, behavior)) : goTo(index, behavior),
    autoplays: () => options.autoplay !== undefined,
    onOptions: (listener) => {
      optionListeners.add(listener);
      return () => optionListeners.delete(listener);
    },
    silence: () => {
      silent = true;
      live.remove();
    },
    passClicks: () => {
      catchesClicks = false;
      return () => {
        catchesClicks = true;
      };
    },
    keepLaps: (kept) => {
      laps.clear();
      const current = position() + stretch;
      for (const slide of kept) {
        const index = slides.indexOf(slide);
        if (span && index >= 0) laps.set(slide, lapOf(index, current));
      }
      render();
    },
  };
  Object.defineProperty(controller, internalKey, { value: reach });
  return controller;
}

export function syncCarousels(...carousels: Carousel[]): () => void {
  let syncing = false;
  const unsubscribes = carousels.map((source) => {
    let index = source.getState().index;
    return source.subscribe((state) => {
      if (state.index === index) return;
      index = state.index;
      if (syncing) return;
      syncing = true;
      try {
        for (const target of carousels) {
          if (target !== source) target.goTo(state.index, "instant");
        }
      } finally {
        syncing = false;
      }
    });
  });
  return () => {
    for (const unsubscribe of unsubscribes) unsubscribe();
  };
}

export function connectThumbnails(
  main: Carousel,
  thumbnails: Carousel,
): () => void {
  const strip = internalsOf(thumbnails);
  if (!strip) throw new TypeError("connectThumbnails needs two carousels.");
  const align = strip.align();
  thumbnails.setOptions({ align: "center" });
  const catchClicks = strip.passClicks();
  let shown = -1;
  let count = -1;
  const mark = () => {
    strip.slides().forEach((slide, index) => {
      if (index === shown) slide.setAttribute("aria-current", "true");
      else slide.removeAttribute("aria-current");
    });
  };
  const follow = (state: CarouselState) => {
    if (state.index === shown) return;
    strip.goTo(state.index, shown < 0 ? "instant" : "smooth");
    shown = state.index;
    mark();
  };
  const unsubscribe = main.subscribe(follow);
  const recount = thumbnails.subscribe((state) => {
    if (state.count === count) return;
    count = state.count;
    mark();
  });
  follow(main.getState());
  const choose = (event: Event) => {
    const index = strip
      .slides()
      .findIndex((slide) => slide.contains(event.target as Node));
    if (index >= 0) internalsOf(main)?.goTo(index, "smooth", true);
  };
  strip.viewport.addEventListener("click", choose);
  return () => {
    unsubscribe();
    recount();
    strip.viewport.removeEventListener("click", choose);
    catchClicks();
    shown = -1;
    mark();
    thumbnails.setOptions({ align });
  };
}
