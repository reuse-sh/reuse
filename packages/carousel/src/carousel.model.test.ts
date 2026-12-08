// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { explore, type World } from "../../../tests/model/explore.js";
import { bindCarouselControls } from "./controls.js";
import { createCarousel } from "./index.js";

const slideWidth = 310;
const viewportWidth = 1000;
const count = 8;

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function strip() {
  const viewport = document.createElement("div");
  for (let index = 0; index < count; index++) {
    const slide = document.createElement("div");
    slide.dataset.carouselSlide = "";
    Object.defineProperty(slide, "offsetWidth", { get: () => slideWidth });
    Object.defineProperty(slide, "offsetParent", { get: () => viewport });
    Object.defineProperty(slide, "offsetLeft", {
      get: () => index * slideWidth,
    });
    viewport.append(slide);
  }
  Object.defineProperty(viewport, "clientWidth", { get: () => viewportWidth });
  Object.defineProperty(viewport, "scrollWidth", {
    get: () => count * slideWidth,
  });
  viewport.scrollTo = ((options: ScrollToOptions) => {
    viewport.scrollLeft = options.left ?? 0;
    viewport.dispatchEvent(new Event("scroll"));
  }) as typeof viewport.scrollTo;
  document.body.append(viewport);
  return viewport;
}

function world(): World {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () =>
    Object.assign(new EventTarget(), { matches: false }),
  );
  const viewport = strip();
  const carousel = createCarousel(viewport);
  let shown: number | undefined;
  const lightbox = (index: number) => () => {
    shown = index;
    carousel.goTo(index);
  };
  return {
    steps: {
      "lightbox shows photo 1": lightbox(0),
      "lightbox shows photo 6": lightbox(5),
      "lightbox shows photo 7": lightbox(6),
      "lightbox shows photo 8": lightbox(7),
      "next arrow": () => {
        shown = undefined;
        carousel.next();
      },
      "time: next timer": () => {
        vi.advanceTimersToNextTimer();
      },
    },
    checks: {
      "the carousel's active slide is the lightbox's photo": () =>
        shown === undefined || carousel.getState().index === shown,
    },
    fingerprint: () =>
      [
        shown,
        carousel.getState().index,
        viewport.scrollLeft,
        vi.getTimerCount(),
      ].join("|"),
    teardown: () => carousel.destroy(),
  };
}

// Exhaustive: 225ms locally, 3.1-5.2s on the 2-vCPU Checks runner beside the
// other packages' model checks, past vitest's 5s default.
it("agrees with the lightbox under every order of four events", {
  timeout: 30_000,
}, async () => {
  const verdict = await explore(world, 4);
  expect(
    verdict.ok ? "holds" : `${verdict.broke}: ${verdict.path.join(" → ")}`,
  ).toBe("holds");
});

it("keeps windowed dot focus separate from selection under every order of four inputs", async () => {
  const verdict = await explore(() => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () =>
      Object.assign(new EventTarget(), { matches: true }),
    );
    const viewport = strip();
    const row = document.createElement("div");
    row.setAttribute("data-carousel-dots", "");
    viewport.after(row);
    const carousel = createCarousel(viewport);
    const unbind = bindCarouselControls(row, carousel, { dotsWindow: 2 });
    const dots = [...row.querySelectorAll("button")];
    const focused = () => dots.findIndex((dot) => dot.matches(":focus"));
    const active = () => carousel.getState().pageIndex;
    const key = (key: string) => () => {
      dots[focused()]?.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    };
    let selected = active();
    return {
      steps: {
        enter: () => dots.find((dot) => dot.tabIndex === 0)?.focus(),
        leave: () => viewport.focus(),
        "move left": key("ArrowLeft"),
        "move right": key("ArrowRight"),
        "move to last": key("End"),
        select: () => {
          const index = focused();
          if (index < 0) return;
          selected = index;
          dots[index].click();
        },
      },
      checks: {
        "only selection changes the current page": () =>
          active() === selected &&
          dots.findIndex(
            (dot) => dot.getAttribute("aria-current") === "true",
          ) === selected,
        "the tab stop follows focus or returns to the current dot": () => {
          const expected = focused() < 0 ? selected : focused();
          return dots.every((dot, index) =>
            index === expected
              ? dot.tabIndex === 0 && !dot.hidden
              : dot.tabIndex === -1,
          );
        },
      },
      fingerprint: () =>
        [
          active(),
          focused(),
          viewport.scrollLeft,
          dots.map((dot) => dot.hidden),
        ].join("|"),
      teardown() {
        unbind();
        carousel.destroy();
        document.body.replaceChildren();
        vi.clearAllTimers();
      },
    };
  }, 4);
  expect(
    verdict.ok ? "holds" : `${verdict.broke}: ${verdict.path.join(" → ")}`,
  ).toBe("holds");
});
