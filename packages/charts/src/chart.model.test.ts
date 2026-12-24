// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { explore, type World } from "../../../tests/model/explore.js";
import {
  type Chart,
  createChart,
  lineChart,
  liveChart,
  renderChart,
  renderLegend,
} from "./index.js";

const watched = new Set<Element>();
let resize = (_width: number) => {};
globalThis.ResizeObserver = class {
  constructor(notify: ResizeObserverCallback) {
    resize = (width) =>
      notify(
        [...watched].map(
          (target) =>
            ({
              target,
              contentRect: { width, height: 160 },
            }) as unknown as ResizeObserverEntry,
        ),
        this as unknown as ResizeObserver,
      );
  }
  observe(target: Element) {
    watched.add(target);
  }
  unobserve(target: Element) {
    watched.delete(target);
  }
  disconnect() {}
} as unknown as typeof ResizeObserver;

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const chart = (values: number[], more = {}) =>
  lineChart({
    label: "Sales",
    labels: values.map((_, index) => `Day ${index + 1}`),
    values,
    ...more,
  });
const long = chart([1, 5, 3]);
const other = chart([4, 2, 6]);
const short = chart([7, 2]);
const loading = chart([1, 5, 3], { loading: true });
const names = new Map<Chart, string>([
  [long, "long"],
  [other, "other"],
  [short, "short"],
  [loading, "loading"],
]);

/** Two charts read as one group. The first is updated, resized and destroyed under the reader. */
function world(): World {
  let now = 0;
  let width = 300;
  let current = long;
  let isGone = false;
  let frames: FrameRequestCallback[] = [];
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) =>
    frames.push(frame),
  );
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
  vi.spyOn(performance, "now").mockImplementation(() => now);
  document.body.innerHTML = "<div>Own</div><div></div><ul></ul>";
  const [first, second] = Array.from(document.querySelectorAll("div"));
  const legend = document.querySelector("ul") as HTMLUListElement;
  for (const root of [first, second])
    root.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width, height: 160 }) as DOMRect;
  const before = first.outerHTML;
  const reads: (number | null)[] = [null, null];
  const one = createChart(first, long, {
    group: "page",
    legend,
    id: "one",
    onRead: (index) => {
      reads[0] = index;
    },
  });
  const two = createChart(second, other, {
    group: "page",
    onRead: (index) => {
      reads[1] = index;
    },
  });
  resize(width);
  const point = (
    root: Element,
    type: string,
    clientX: number,
    pointerType = "mouse",
  ) => {
    const event = new MouseEvent(type, { clientX, clientY: 40, bubbles: true });
    Object.defineProperty(event, "pointerType", { value: pointerType });
    root.dispatchEvent(event);
  };
  const update = (next: Chart) => () => {
    if (!isGone) current = next;
    one.update(next);
  };
  const time = (ms: number) => () => {
    now += ms;
    for (const frame of frames.splice(0)) frame(now);
  };
  const shown = () => reads.filter((read) => read !== null);
  return {
    steps: {
      "mouse on the first": () => point(first, "pointermove", 4),
      "mouse leaves": () => point(first, "pointerleave", 4),
      "mouse on the other chart": () => point(second, "pointermove", 280),
      "mouse leaves the other chart": () => point(second, "pointerleave", 4),
      "finger lands on the first": () =>
        point(first, "pointerdown", 4, "touch"),
      "finger lifts": () => point(first, "pointerup", 4, "touch"),
      "the page takes the finger": () =>
        point(first, "pointercancel", 4, "touch"),
      "press elsewhere": () => point(document.body, "pointerdown", 900),
      Escape: () =>
        first.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        ),
      scroll: () => window.dispatchEvent(new Event("scroll")),
      "new data": update(other),
      "fewer points": update(short),
      loading: update(loading),
      "time: a frame": time(100),
      "time: the move ends": time(400),
      narrower: () => {
        width = 200;
        resize(width);
      },
      destroy: () => {
        isGone = true;
        one.destroy();
      },
    },
    checks: {
      "a tooltip shows exactly while a point is read, and only one": () =>
        document.querySelectorAll(".re-chart-tip").length ===
        (shown().length > 0 ? 1 : 0),
      "both charts read the same point, or the one that has it": () =>
        shown().length < 2 || reads[0] === reads[1],
      "the point read out is the point shown": () =>
        [first, second].every(
          (root, at) =>
            reads[at] === null ||
            root.getAttribute("aria-valuenow") === String(reads[at]),
        ),
      "a chart that is loading is not read": () =>
        current !== loading || reads[0] === null,
      "at rest the drawing is the one its data asks for": () => {
        if (isGone || frames.length > 0 || reads[0] !== null) return true;
        const fresh = document.createElement("div");
        fresh.innerHTML = renderChart(current, { width, id: "one" });
        return Array.from(fresh.children).every(
          (layer, at) => layer.innerHTML === first.children[at].innerHTML,
        );
      },
      "the legend is the one its data asks for": () =>
        legend.innerHTML === (isGone ? "" : renderLegend(current.legend ?? [])),
      "a destroyed chart leaves the markup it found": () =>
        !isGone || (first.outerHTML === before && !watched.has(first)),
    },
    fingerprint: () =>
      [
        names.get(current),
        isGone,
        width,
        reads,
        frames.length,
        first.innerHTML,
        second.innerHTML,
      ].join("|"),
    home: () => shown().length === 0 && frames.length === 0,
    teardown: () => {
      one.destroy();
      two.destroy();
      document.body.replaceChildren();
      vi.restoreAllMocks();
    },
  };
}

it("keeps one reading and an honest drawing through every order of events", async () => {
  expect(await explore(world, 3)).toMatchObject({ ok: true });
}, 60_000);

/** A live chart beside a plain one of its group. Data comes, the page scrolls, and a reader comes and goes. */
function liveWorld(): World {
  let now = 0;
  let head = 3;
  let paused = false;
  let isSeen = true;
  let isGone = false;
  let frames = new Map<number, FrameRequestCallback>();
  let ids = 0;
  let see = (_seen: boolean) => {};
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => {
    frames.set(++ids, frame);
    return ids;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(notify: IntersectionObserverCallback) {
        see = (isIntersecting) =>
          notify(
            [{ isIntersecting } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
      }
      observe() {}
      disconnect() {
        see = () => {};
      }
    },
  );
  vi.spyOn(performance, "now").mockImplementation(() => now);
  document.body.innerHTML = "<div>Own</div><div></div>";
  const [root, beside] = Array.from(document.querySelectorAll("div"));
  for (const node of [root, beside])
    node.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 300, height: 160 }) as DOMRect;
  const before = root.outerHTML;
  // The last three points, so the oldest leaves whenever one comes. The value names its point.
  const feed = () =>
    liveChart({
      label: "Feed",
      times: [2, 1, 0].map((back) => (head - back) * 1000),
      values: [2, 1, 0].map((back) => 100 + head - back),
      seconds: 10,
      gap: 600,
      paused,
    });
  let read: number | null = null;
  let said = "";
  /** A key, and the chart beside it that has no clock, hold the time. The mouse on the chart itself does not. */
  let holds = false;
  const live = createChart(root, feed(), {
    group: "live",
    onRead: (index) => {
      read = index;
      said = "";
    },
  });
  const plain = createChart(beside, long, { group: "live" });
  resize(300);
  const hand = () => {
    live.update(feed());
  };
  const point = (type: string, target: Element, clientX = 290) => {
    const event = new MouseEvent(type, { clientX, clientY: 40, bubbles: true });
    Object.defineProperty(event, "pointerType", { value: "mouse" });
    target.dispatchEvent(event);
  };
  return {
    steps: {
      "a value comes": () => {
        head += 1;
        hand();
      },
      "pause or go on": () => {
        paused = !paused;
        hand();
      },
      "a frame": () => {
        now += 16;
        const due = [...frames.values()];
        frames = new Map();
        for (const frame of due) frame(now);
      },
      "a long sleep": () => {
        now += 5000;
      },
      "in or out of view": () => {
        isSeen = !isSeen;
        see(isSeen);
      },
      "mouse on it": () => {
        holds = false;
        point("pointermove", root);
      },
      "a key": () => {
        holds = true;
        said = "";
        root.dispatchEvent(
          new KeyboardEvent("keydown", { key: "End", bubbles: true }),
        );
      },
      "mouse leaves": () => point("pointerleave", root),
      "mouse on the other": () => {
        holds = true;
        said = "";
        point("pointermove", beside, 4);
      },
      "mouse leaves the other": () => point("pointerleave", beside),
      destroy: () => {
        isGone = true;
        live.destroy();
      },
    },
    checks: {
      "it moves in view, also under the mouse, and holds for a key, out of view or gone":
        () => {
          if (frames.size > 1) return false;
          if (isGone || !isSeen || (read !== null && holds))
            return frames.size === 0;
          return paused || frames.size === 1;
        },
      "a held reading keeps its value whatever comes": () => {
        if (read === null || isGone) return true;
        const text = root.getAttribute("aria-valuetext") ?? "";
        if (!said || !holds) said = text;
        return (
          said === text && root.getAttribute("aria-valuenow") === `${read}`
        );
      },
      "one crosshair stands while it is read, and none after": () =>
        isGone ||
        root.querySelectorAll(".re-chart-cross").length ===
          (read === null ? 0 : 1),
      "after a reading it has the newest value": () =>
        isGone ||
        paused ||
        read !== null ||
        root.getAttribute("aria-valuetext")?.endsWith(`Feed ${100 + head}`) ===
          true,
      "it leaves the markup it found": () =>
        !isGone || root.outerHTML === before,
    },
    fingerprint: () =>
      [
        paused,
        isSeen,
        isGone,
        read,
        holds,
        frames.size,
        root.getAttribute("aria-valuetext"),
        root.innerHTML,
      ].join("|"),
    home: () => read === null,
    teardown: () => {
      live.destroy();
      plain.destroy();
      document.body.replaceChildren();
      vi.restoreAllMocks();
    },
  };
}

it("moves, waits and catches up through every order of events", async () => {
  expect(await explore(liveWorld, 3)).toMatchObject({ ok: true });
}, 60_000);
