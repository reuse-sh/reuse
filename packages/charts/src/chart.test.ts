// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  barChart,
  calendarChart,
  compareChart,
  createChart,
  donutChart,
  gaugeChart,
  lineChart,
  liveChart,
  shareChart,
} from "./index.js";

type Entry = {
  target: Element;
  contentRect: { width: number; height: number };
};
let resize: (width: number, height?: number, of?: Element) => void;
let watched: Set<Element>;
let reduced = false;
let frames: FrameRequestCallback[] = [];
let now = 0;

/** Runs animation frames up to a time in ms. */
function advance(ms: number) {
  now += ms;
  for (const frame of frames.splice(0)) frame(now);
}

beforeEach(() => {
  now = 0;
  frames = [];
  reduced = false;
  watched ??= new Set();
  watched.clear();
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return reduced;
    },
  }));
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) =>
    frames.push(frame),
  );
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
  vi.spyOn(performance, "now").mockImplementation(() => now);
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});
// The module keeps one observer for its lifetime, so the stub lives as long.
globalThis.ResizeObserver = class {
  constructor(notify: (entries: Entry[]) => void) {
    resize = (width, height = 160, of) =>
      notify(
        [...watched]
          .filter((target) => !of || of === target)
          .map((target) => ({ target, contentRect: { width, height } })),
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

let isSeen: (seen: boolean) => void = () => {};
globalThis.IntersectionObserver = class {
  constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
    isSeen = (seen) => notify([{ isIntersecting: seen }]);
  }
  observe() {}
  disconnect() {}
} as unknown as typeof IntersectionObserver;

function host(content = "<p>Before</p>") {
  const root = document.createElement("div");
  root.innerHTML = content;
  document.body.append(root);
  vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 300, 160),
  );
  return root;
}
const labels = ["Mon", "Tue", "Wed"];
const line = (values: (number | null)[], more = {}) =>
  lineChart({ label: "Sales", labels, values, ...more });
const press = (root: Element, key: string) =>
  root.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
const move = (root: Element, clientX: number, pointerType = "mouse") => {
  const event = new MouseEvent("pointermove", { clientX, clientY: 40 });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  root.dispatchEvent(event);
};
const leave = (root: Element) => {
  const event = new MouseEvent("pointerleave");
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  root.dispatchEvent(event);
};
const path = (root: Element) =>
  root.querySelector(".re-chart-marks g path[stroke]")?.getAttribute("d");
const tip = (root: Element) => root.querySelector(".re-chart-tip");

describe("createChart", () => {
  it("waits for a width, then draws in place of the content", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    expect(root.textContent).toBe("Before");
    resize(0);
    expect(root.textContent).toBe("Before");
    resize(300);
    expect(root.querySelectorAll("svg")).toHaveLength(3);
    expect(root.querySelector("svg")?.getAttribute("viewBox")).toBe(
      "0 0 300 160",
    );
    chart.destroy();
  });

  it("reads by key as one slider and says each point", () => {
    const root = host();
    const read: (number | null)[] = [];
    const chart = createChart(root, line([10, null, 30]), {
      onRead: (index) => read.push(index),
    });
    resize(300);
    expect(root.getAttribute("role")).toBe("slider");
    expect(root.getAttribute("aria-valuetext")).toBe("Wed: Sales 30");
    press(root, "ArrowLeft");
    press(root, "ArrowLeft");
    expect(root.getAttribute("aria-valuetext")).toBe("Tue: Sales No data");
    press(root, "Home");
    press(root, "ArrowLeft");
    expect(root.getAttribute("aria-valuenow")).toBe("0");
    expect(tip(root)?.textContent).toBe("MonSales10");
    press(root, "Escape");
    expect(tip(root)).toBeNull();
    expect(read).toEqual([2, 1, 0, null]);
    chart.destroy();
  });

  it("moves down a list and forward along an axis", () => {
    const list = host();
    const axis = host();
    const one = createChart(
      list,
      donutChart({
        label: "Plans",
        items: labels.map((name) => ({ name, value: 1 })),
      }),
    );
    const two = createChart(axis, line([1, 2, 3]));
    resize(300);
    press(list, "Home");
    press(list, "ArrowDown");
    expect(list.getAttribute("aria-valuenow")).toBe("1");
    press(axis, "Home");
    press(axis, "ArrowUp");
    expect(axis.getAttribute("aria-valuenow")).toBe("1");
    one.destroy();
    two.destroy();
  });

  it("leaves the page its shortcuts and an unread Escape", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    const event = new KeyboardEvent("keydown", {
      key: "ArrowLeft",
      altKey: true,
      cancelable: true,
    });
    root.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    const outer = vi.fn();
    document.body.addEventListener("keydown", outer, { once: true });
    press(root, "Escape");
    expect(outer).toHaveBeenCalled();
    chart.destroy();
  });

  it("reads the nearest point, and a tap elsewhere ends it", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    move(root, 4);
    expect(root.getAttribute("aria-valuenow")).toBe("0");
    move(root, 290, "touch");
    expect(root.getAttribute("aria-valuenow")).toBe("2");
    root.dispatchEvent(new MouseEvent("pointerleave"));
    expect(tip(root)).not.toBeNull();
    document.body.dispatchEvent(
      new MouseEvent("pointerdown", { bubbles: true }),
    );
    expect(tip(root)).toBeNull();
    chart.destroy();
  });

  it("travels to new values, also from the middle of a move", () => {
    const root = host();
    const chart = createChart(root, line([0, 100, 0], { fill: false }));
    resize(300);
    const start = path(root);
    chart.update(line([100, 0, 100], { fill: false }));
    expect(path(root)).toBe(start);
    advance(100);
    const middle = path(root);
    expect(middle).not.toBe(start);
    chart.update(line([0, 100, 0], { fill: false }));
    expect(path(root)).toBe(middle);
    advance(400);
    expect(path(root)).toBe(start);
    expect(frames).toHaveLength(0);
    chart.destroy();
  });

  it("puts other names under the plot at once, and moves the same ones", () => {
    const root = host();
    const month = (now: number, count = 30) =>
      barChart({
        label: "Sales",
        labels: Array.from({ length: count }, (_, index) => `Sep ${index + 1}`),
        values: Array.from({ length: count }, () => 1),
        highlight: now,
      });
    const axis = () =>
      [...root.querySelectorAll('.re-chart-grid text[y="155"]')].map(
        (node) => `${node.textContent} ${node.getAttribute("x")}`,
      );
    const chart = createChart(root, month(12));
    resize(600);
    const before = axis();
    chart.update(month(14));
    const during = axis();
    advance(400);
    expect(axis()).toHaveLength(before.length);
    expect(axis()).not.toEqual(before);
    expect(during).toEqual(axis());

    const week = (values: number[]) =>
      barChart({ label: "Sales", labels, values, axis: (value) => `${value}` });
    chart.update(week([1, 2, 3]));
    advance(400);
    const narrow = axis();
    chart.update(week([1000, 2000, 3000]));
    expect(axis()).toEqual(narrow);
    advance(400);
    expect(axis()).not.toEqual(narrow);
    chart.destroy();
  });

  it("puts other months over a calendar's columns at once", () => {
    const root = host();
    const days = (from: string) =>
      calendarChart({ label: "Sales", from, values: Array(91).fill(1) });
    const names = () =>
      [...root.querySelectorAll(".re-chart-grid text")].map(
        (node) => `${node.textContent} ${node.getAttribute("x")}`,
      );
    const chart = createChart(root, days("2026-01-11"));
    resize(180);
    const before = names();
    chart.update(days("2026-01-12"));
    const during = names();
    advance(400);
    expect(names()).toHaveLength(before.length);
    expect(names()).not.toEqual(before);
    expect(during).toEqual(names());
    chart.destroy();
  });

  it("moves what is left of a quota beside its parts, also to and from a full one", () => {
    const root = host();
    const quota = (...values: number[]) =>
      shareChart({
        label: "Quota",
        whole: 100,
        items: values.map((value, index) => ({ name: `Part ${index}`, value })),
      });
    const ends = () => {
      const [rest] = root.querySelectorAll(".re-chart-grid rect");
      const last = [...root.querySelectorAll(".re-chart-marks rect")].at(-1);
      const at = (node: Element | undefined, name: string) =>
        Number(node?.getAttribute(name));
      return {
        parts: at(last, "x") + at(last, "width"),
        rest: at(rest, "x"),
        end: at(rest, "x") + at(rest, "width"),
        corner: at(rest, "rx"),
      };
    };
    const chart = createChart(root, quota(60, 40));
    resize(300, 8);
    for (const next of [quota(50, 30), quota(60, 40)]) {
      chart.update(next);
      for (let step = 0; step < 4; step += 1) {
        advance(60);
        const { parts, rest, end, corner } = ends();
        expect(rest).toBeGreaterThan(parts);
        expect(rest - parts).toBeLessThanOrEqual(2);
        expect(end).toBeCloseTo(300);
        expect(corner).toBe(4);
      }
      advance(400);
    }
    chart.destroy();
  });

  it("swaps what is left of a quota together with another number of parts", () => {
    const root = host();
    const quota = (...values: number[]) =>
      shareChart({
        label: "Quota",
        whole: 100,
        items: values.map((value, index) => ({ name: `Part ${index}`, value })),
      });
    const boxes = () =>
      [...root.querySelectorAll("rect")].map((node) => [
        node.getAttribute("x"),
        node.getAttribute("width"),
      ]);
    const chart = createChart(root, quota(100));
    resize(300, 8);
    for (const next of [quota(50, 30), quota(60), quota(70, 30), quota(100)]) {
      chart.update(next);
      advance(60);
      const early = boxes();
      advance(400);
      expect(early).toEqual(boxes());
    }
    chart.destroy();
  });

  it("swaps at once under reduced motion, and rests when nothing changed", () => {
    const root = host();
    const chart = createChart(root, line([0, 100, 0]));
    resize(300);
    chart.update(line([0, 100, 0]));
    expect(frames).toHaveLength(0);
    reduced = true;
    const before = path(root);
    chart.update(line([100, 0, 100]));
    expect(path(root)).not.toBe(before);
    expect(frames).toHaveLength(0);
    chart.destroy();
  });

  it("keeps the point being read through an update, and drops one that is gone", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    chart.read(2);
    chart.update(line([4, 5, 6]));
    expect(tip(root)?.textContent).toBe("WedSales6");
    chart.update(lineChart({ label: "Sales", labels: ["Mon"], values: [9] }));
    expect(tip(root)).toBeNull();
    chart.destroy();
  });

  it("reads a group together with one tooltip", () => {
    const first = host();
    const second = host();
    const one = createChart(first, line([1, 2, 3]), { group: "page" });
    const two = createChart(second, line([4, 5, 6]), { group: "page" });
    resize(300);
    move(first, 4);
    expect(second.getAttribute("aria-valuetext")).toBe("Mon: Sales 4");
    expect(tip(first)).not.toBeNull();
    expect(tip(second)).toBeNull();
    one.destroy();
    expect(second.getAttribute("aria-valuetext")).toBe("Wed: Sales 6");
    two.destroy();
  });

  it("lists every chart of a group in the order of the page, and keeps up with their data", () => {
    const first = host();
    const second = host();
    const stack = (rent: number) =>
      barChart({
        label: "Costs",
        labels,
        series: [
          { name: "Rent", values: [rent, 1, 1] },
          { name: "Tools", values: [2, 1, 1] },
        ],
      });
    // Drawn last first, as when a part of the page mounts again.
    const two = createChart(second, stack(5), { group: "list" });
    const one = createChart(first, line([1, 2, 3]), { group: "list" });
    resize(300);
    move(first, 4);
    // Another chart adds its total, not its parts.
    expect(tip(first)?.textContent).toBe("MonSales1Costs7");
    two.update(stack(8));
    expect(tip(first)?.textContent).toBe("MonSales1Costs10");
    move(second, 4);
    expect(tip(second)?.textContent).toBe("MonSales1Rent8Tools2Total10");
    one.destroy();
    expect(tip(second)?.textContent).toBe("MonRent8Tools2Total10");
    two.destroy();
  });

  it("moves the tooltip with the mouse, also between two points", () => {
    const root = host();
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
      1000,
    );
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 300, 300, 160),
    );
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    const left = () =>
      Number(
        (tip(root) as HTMLElement).style.transform.match(/\((\d+)px/)?.[1],
      );
    const seen = [8, 14, 20, 26].map((x) => {
      move(root, x);
      return left();
    });
    expect(root.getAttribute("aria-valuenow")).toBe("0");
    expect(seen.map((at) => at - seen[0])).toEqual([0, 6, 12, 18]);
    chart.destroy();
  });

  it("takes a chart that mounts or loads during a reading into it", () => {
    const [first, second] = [host(), host()];
    const one = createChart(first, line([1, 2, 3]), { group: "late" });
    resize(300);
    one.read(0);
    let read: number | null = null;
    const two = createChart(second, line([4, 5, 6]), {
      group: "late",
      onRead: (index) => {
        read = index;
      },
    });
    resize(300, 160, second);
    expect(second.getAttribute("aria-valuetext")).toBe("Mon: Sales 4");
    expect(tip(first)?.textContent).toBe("MonSales1Sales4");
    expect(tip(second)).toBeNull();
    two.update(line([4, 5, 6], { loading: true }));
    expect(tip(first)?.textContent).toBe("MonSales1");
    two.update(line([7, 5, 6]));
    expect(second.getAttribute("aria-valuetext")).toBe("Mon: Sales 7");
    expect(tip(first)?.textContent).toBe("MonSales1Sales7");
    // A chart the product told to stop does not start again with its next data.
    expect(read).toBe(0);
    two.read(null);
    two.update(line([8, 5, 6]));
    expect(read).toBeNull();
    one.destroy();
    two.destroy();
  });

  it("stands above the chart under a finger and under it for the mouse and keys", () => {
    const root = host();
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 300, 300, 160),
    );
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    const top = () =>
      Number(
        (tip(root) as HTMLElement).style.transform.match(/(\d+)px\)/)?.[1],
      );
    move(root, 20, "touch");
    expect(top()).toBeLessThan(300);
    move(root, 40);
    expect(top()).toBeGreaterThan(460);
    move(root, 20, "touch");
    press(root, "ArrowRight");
    expect(top()).toBeGreaterThan(460);
    chart.destroy();
  });

  it("glides on a step by key, not when a call or the mouse places it", () => {
    const animate = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value: animate,
    });
    // Every tooltip is seen away from its new place, so only the rule decides.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(900, 0, 100, 40),
    );
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    chart.read(0);
    chart.read(1);
    move(root, 160);
    move(root, 240);
    expect(animate).not.toHaveBeenCalled();
    press(root, "ArrowLeft");
    expect(animate).toHaveBeenCalledTimes(1);
    chart.destroy();
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  it("keeps a reading when a chart that only follows it changes or leaves", () => {
    const first = host();
    const second = host();
    const one = createChart(first, line([1, 2, 3]), { group: "page" });
    const two = createChart(second, line([4, 5, 6]), { group: "page" });
    resize(300);
    one.read(2);
    two.update(line([4]));
    expect(tip(first)).not.toBeNull();
    two.destroy();
    expect(tip(first)).not.toBeNull();
    expect(first.getAttribute("aria-valuenow")).toBe("2");
    one.destroy();
  });

  it("leaves nothing behind when its listener destroys it", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]), {
      onRead: () => chart.destroy(),
    });
    resize(300);
    chart.read(0);
    expect(root.outerHTML).toBe("<div><p>Before</p></div>");
  });

  it("arrives on time when the same data is handed over again on the way", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    chart.update(line([3, 2, 1]));
    advance(200);
    chart.update(line([3, 2, 1]));
    advance(120);
    expect(frames).toHaveLength(0);
    chart.destroy();
  });

  it("gives a stretched height back to a chart that does not grow", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    resize(300, 250);
    const box = () => root.querySelector("svg")?.getAttribute("viewBox");
    expect(box()).toBe("0 0 300 250");
    const items = [{ name: "All", value: 1 }];
    chart.update(donutChart({ label: "Plans", items }));
    expect(box()).toBe("0 0 300 160");
    chart.destroy();
  });

  it("keeps the height of its box when a chart of another height comes", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3], { height: 200 }));
    resize(300, 200);
    vi.spyOn(root, "clientHeight", "get").mockReturnValue(200);
    chart.update(line([1, 2, 3], { height: 100 }));
    expect(root.querySelector("svg")?.getAttribute("viewBox")).toBe(
      "0 0 300 200",
    );
    chart.destroy();
  });

  it("scrolls under a vertical swipe that drifts sideways", () => {
    const root = host();
    const read = vi.fn();
    const chart = createChart(root, line([1, 2, 3]), { onRead: read });
    resize(300);
    const touch = (type: string, clientX: number, clientY: number) => {
      const event = new MouseEvent(type, { clientX, clientY, bubbles: true });
      Object.defineProperty(event, "pointerType", { value: "touch" });
      root.dispatchEvent(event);
    };
    touch("pointerdown", 100, 100);
    touch("pointermove", 117, 55);
    expect(read).not.toHaveBeenCalled();
    touch("pointercancel", 117, 55);
    touch("pointerdown", 100, 100);
    touch("pointermove", 145, 117);
    expect(read).toHaveBeenCalled();
    chart.destroy();
  });

  it("moves the point being read from where it is, also from the middle of a move", () => {
    const root = host();
    const chart = createChart(root, line([0, 10, 0]));
    resize(300);
    chart.read(1);
    const dot = () =>
      root.querySelector(".re-chart-live circle")?.getAttribute("cy");
    chart.update(line([0, 90, 0]));
    advance(80);
    const middle = dot();
    chart.update(line([0, 20, 0]));
    expect(dot()).toBe(middle);
    chart.destroy();
  });

  it("ends a reading of a day that an update pushes out of a narrow calendar", () => {
    const root = host();
    const read: (number | null)[] = [];
    const days = (count: number) =>
      calendarChart({
        label: "Sales",
        from: "2026-01-05",
        values: Array.from({ length: count }, () => 1),
      });
    const chart = createChart(root, days(21), {
      onRead: (index) => read.push(index),
    });
    resize(120);
    chart.read(1);
    chart.update(days(140));
    advance(400);
    expect(read).toEqual([1, null]);
    expect(tip(root)).toBeNull();
    chart.destroy();
  });

  it("stays gone when its listener destroys it during an update", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]), {
      onRead: (index) => index === null && chart.destroy(),
    });
    resize(300);
    chart.read(2);
    chart.update(lineChart({ label: "Sales", labels: ["Mon"], values: [9] }));
    expect(root.outerHTML).toBe("<div><p>Before</p></div>");
  });

  it("lets only the chart that leads end the reading of its group", () => {
    const first = host();
    const second = host();
    const one = createChart(first, line([1, 2, 3]), { group: "page" });
    const two = createChart(second, line([4, 5, 6]), { group: "page" });
    resize(300);
    one.read(0);
    two.read(null);
    expect(tip(first)).not.toBeNull();
    one.read(null);
    expect(tip(first)).toBeNull();
    one.destroy();
    two.destroy();
  });

  it("ends a reading without a tooltip on scroll, unless something else scrolled", () => {
    const root = host();
    const beside = document.body.appendChild(document.createElement("div"));
    const items = [{ name: "All", value: 1 }];
    const chart = createChart(root, donutChart({ label: "Plans", items }));
    resize(160);
    chart.read(0);
    beside.dispatchEvent(new Event("scroll"));
    expect(root.dataset.quiet).toBe("others");
    document.dispatchEvent(new Event("scroll"));
    expect(root.dataset.quiet).toBeUndefined();
    chart.destroy();
  });

  it("reads only the days a narrow calendar has room for", () => {
    const root = host();
    const values = Array.from({ length: 365 }, () => 1);
    const chart = createChart(
      root,
      calendarChart({ label: "Sales", from: "2026-01-01", values }),
    );
    resize(200);
    press(root, "Home");
    expect(root.getAttribute("aria-valuenow")).not.toBe("0");
    expect(root.getAttribute("aria-valuemin")).toBe(
      root.getAttribute("aria-valuenow"),
    );
    expect(root.querySelector(".re-chart-ring")).not.toBeNull();
    chart.destroy();
  });

  it("keeps the keyboard reader's place after Escape, a mouse and a load", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    root.tabIndex = 0;
    root.focus();
    press(root, "Home");
    press(root, "Escape");
    expect(root.getAttribute("aria-valuenow")).toBe("0");
    move(root, 298);
    root.dispatchEvent(new MouseEvent("pointerleave"));
    chart.read(null);
    chart.update(line([1, 2, 3], { loading: true }));
    expect(document.activeElement).toBe(root);
    press(root, "ArrowRight");
    expect(tip(root)).toBeNull();
    chart.update(line([1, 2, 3]));
    press(root, "ArrowRight");
    expect(root.getAttribute("aria-valuenow")).toBe("0");
    press(root, "ArrowRight");
    expect(root.getAttribute("aria-valuenow")).toBe("1");
    chart.destroy();
  });

  it("takes Escape for itself only while something is read", () => {
    const root = host();
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    const pressEscape = (target: Element) => {
      const event = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };
    chart.read(1);
    expect(pressEscape(root)).toBe(true);
    expect(pressEscape(root)).toBe(false);
    chart.read(1);
    pressEscape(document.body);
    expect(tip(root)).toBeNull();
    chart.destroy();
  });

  it("pages a list the way its arrows go", () => {
    const root = host();
    const items = Array.from({ length: 30 }, (_, index) => ({
      name: `Row ${index}`,
      value: 1,
    }));
    const chart = createChart(root, compareChart({ label: "Rows", items }));
    resize(300);
    press(root, "Home");
    press(root, "PageDown");
    expect(root.getAttribute("aria-valuenow")).toBe("3");
    press(root, "PageUp");
    expect(root.getAttribute("aria-valuenow")).toBe("0");
    chart.destroy();
  });

  it("fills a legend and lights the part under the pointer both ways", () => {
    const root = host();
    const legend = document.createElement("ul");
    document.body.append(legend);
    const chart = createChart(
      root,
      donutChart({
        label: "Plans",
        items: [
          { name: "Personal", value: 3 },
          { name: "Agency", value: 1 },
        ],
      }),
      { legend },
    );
    resize(160);
    expect(legend.textContent).toBe("Personal3Agency1");
    const over = new MouseEvent("pointerover", { bubbles: true });
    Object.defineProperty(over, "pointerType", { value: "mouse" });
    legend.children[1].dispatchEvent(over);
    expect(root.querySelector("[data-lit]")?.getAttribute("data-name")).toBe(
      "Agency",
    );
    chart.focus(null);
    chart.read(0);
    expect(legend.querySelector("[data-lit]")?.getAttribute("data-name")).toBe(
      "Personal",
    );
    chart.destroy();
    expect(legend.innerHTML).toBe("");
  });

  it("keeps its height and says so without data, and cannot be read while loading", () => {
    const root = host();
    const chart = createChart(
      root,
      barChart({ label: "Sales", labels, values: [] }),
    );
    resize(300);
    expect(root.getAttribute("role")).toBe("img");
    expect(root.getAttribute("aria-label")).toBe("Sales: No data");
    expect(root.hasAttribute("tabindex")).toBe(false);
    expect(root.style.getPropertyValue("--re-chart-height")).toBe("160px");
    chart.update(line([1, 2, 3], { loading: true }));
    expect(root.getAttribute("aria-busy")).toBe("true");
    move(root, 10);
    expect(tip(root)).toBeNull();
    chart.destroy();
  });

  it("says the value of a chart with nothing to read", () => {
    const root = host();
    const chart = createChart(
      root,
      gaugeChart({ label: "Page speed", value: 87, note: "of 100" }),
    );
    expect(root.getAttribute("aria-label")).toBe("Page speed: 87, of 100");
    chart.destroy();
  });

  it("puts names in as text", () => {
    const root = host();
    const name = "<img src=x>";
    const chart = createChart(
      root,
      lineChart({ label: name, labels: [name], values: [1] }),
    );
    resize(300);
    chart.read(0);
    expect(root.querySelector("img")).toBeNull();
    expect(tip(root)?.textContent).toContain(name);
    chart.destroy();
  });

  it("restores the markup, also in the middle of a reading and a move", () => {
    const root = host();
    root.className = "mine";
    root.style.color = "red";
    root.setAttribute("aria-label", "Own");
    const before = root.outerHTML;
    const chart = createChart(root, line([1, 2, 3]));
    resize(300);
    chart.read(1);
    chart.update(line([3, 2, 1]));
    chart.destroy();
    chart.destroy();
    expect(root.outerHTML).toBe(before);
    expect(watched.size).toBe(0);
    press(root, "Home");
    chart.update(line([1, 2, 3]));
    expect(root.outerHTML).toBe(before);
  });
});

describe("a chart that moves with the clock", () => {
  const live = (values: number[], more = {}) =>
    liveChart({
      label: "Requests",
      // A server clock far from the one of the page.
      times: values.map((_, index) => 1_800_000_000_000 + index * 1000),
      values,
      seconds: 10,
      gap: 60,
      ...more,
    });
  const run = (ms: number) => {
    for (let passed = 0; passed < ms; passed += 20) advance(20);
  };

  it("moves on its own, and only while someone can see it", () => {
    const root = host();
    const chart = createChart(root, live([1, 5, 3]));
    resize(300);
    const first = path(root);
    run(400);
    expect(path(root)).not.toBe(first);
    isSeen(false);
    expect(frames).toHaveLength(0);
    isSeen(true);
    expect(frames).toHaveLength(1);
    chart.update(live([1, 5, 3], { paused: true }));
    run(2000);
    expect(frames).toHaveLength(0);
    chart.update(live([1, 5, 3]));
    expect(frames).toHaveLength(1);
    chart.destroy();
    expect(frames).toHaveLength(0);
    expect(root.innerHTML).toBe("<p>Before</p>");
  });

  it("stands still while it is read and then takes the data that came", () => {
    const root = host();
    const chart = createChart(root, live([1, 5, 3]));
    resize(300);
    run(100);
    chart.read(1);
    run(40);
    const held = path(root);
    // The oldest point is gone, so every other one has another index.
    chart.update(
      liveChart({
        label: "Requests",
        times: [1, 2, 3].map((index) => 1_800_000_000_000 + index * 1000),
        values: [5, 3, 9],
        seconds: 10,
      }),
    );
    run(3000);
    expect(path(root)).toBe(held);
    expect(frames).toHaveLength(0);
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 5");
    chart.read(null);
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 9");
    run(2000);
    expect(path(root)).not.toBe(held);
    chart.destroy();
  });

  it("draws what came out of view when it is back, or when it is read there", () => {
    const root = host();
    const chart = createChart(root, live([1, 5, 3]));
    resize(300);
    isSeen(false);
    const first = path(root);
    chart.update(live([1, 5, 3, 7]));
    expect(path(root)).toBe(first);
    chart.read(3);
    expect(path(root)).not.toBe(first);
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 7");
    chart.read(null);
    const second = path(root);
    chart.update(live([1, 5, 3, 7, 2]));
    expect(path(root)).toBe(second);
    isSeen(true);
    advance(20);
    expect(path(root)).not.toBe(second);
    chart.destroy();
  });

  it("keeps the point being read through another width and an empty feed", () => {
    const root = host();
    const chart = createChart(root, live([1, 5, 3], { seconds: 5 }));
    resize(300);
    chart.read(0);
    now += 11_000;
    resize(301);
    expect(tip(root)?.textContent).toContain("Requests1");
    chart.update(
      liveChart({ label: "Requests", times: [1, 2], values: [null, null] }),
    );
    expect(tip(root)?.textContent).toContain("Requests1");
    chart.read(null);
    expect(root.textContent).toContain("No data");
    chart.destroy();
  });

  it("marks the newest point inside the plot, also while the line is on its way to it", () => {
    const root = host();
    const chart = createChart(root, live([10, 20]));
    resize(300);
    run(100);
    chart.update(live([10, 20, 20, 900]));
    advance(16);
    press(root, "End");
    press(root, "End");
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 900");
    const marker = root.querySelector(".re-chart-live circle");
    expect(Number(marker?.getAttribute("cy"))).toBeGreaterThan(13.9);
    chart.destroy();
  });

  it("says that a focused chart loads, and how many points another kind has", () => {
    const root = host();
    const chart = createChart(root, live([1, 5]));
    resize(300);
    root.focus();
    press(root, "ArrowLeft");
    press(root, "Escape");
    chart.update(live([1, 5], { loading: true }));
    expect(root.getAttribute("aria-busy")).toBe("true");
    chart.update(
      calendarChart({
        label: "Days",
        from: "2026-12-21",
        values: [1, 2, 3, 4],
      }),
    );
    run(400);
    expect(root.getAttribute("aria-valuemax")).toBe("3");
    chart.destroy();
  });

  it("keeps what a pause holds back out of the tooltip of its group", () => {
    const [one, two] = [host(), host()];
    const first = createChart(one, live([1, 5], { paused: true }), {
      group: "held",
    });
    const second = createChart(two, line([1, 2, 3]), { group: "held" });
    resize(300);
    first.update(live([1, 5, 900], { paused: true }));
    second.read(2);
    expect(tip(two)?.textContent).not.toContain("900");
    first.destroy();
    second.destroy();
  });

  it("shows the first data also when it comes to a paused chart", () => {
    const root = host();
    const chart = createChart(root, live([], { paused: true }));
    resize(300);
    expect(root.textContent).toContain("No data");
    chart.update(live([1, 5], { paused: true }));
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 5");
    chart.destroy();
  });

  it("holds the picture of a feed that grows in one array", () => {
    const root = host();
    const times = [1000, 2000];
    const values = [1, 5];
    const feed = () => liveChart({ label: "Requests", times, values });
    const chart = createChart(root, feed());
    resize(300);
    chart.read(0);
    times.push(3000);
    values.push(9);
    chart.update(feed());
    resize(310);
    expect(root.innerHTML).not.toContain("NaN");
    expect(root.getAttribute("aria-valuemax")).toBe("1");
    chart.read(null);
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 9");
    chart.destroy();
  });

  it("reads no point that a pause keeps out of the picture", () => {
    const root = host();
    const chart = createChart(root, live([1, 5, 3], { paused: true }));
    resize(300);
    chart.update(live([1, 5, 3, 900], { paused: true }));
    press(root, "End");
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 3");
    expect(root.getAttribute("aria-valuemax")).toBe("2");
    chart.read(3);
    expect(tip(root)).toBeNull();
    chart.destroy();
  });

  it("gives a paused chart its new color, and another feed at once", () => {
    const root = host();
    const chart = createChart(root, live([1, 5], { paused: true }));
    resize(300);
    chart.update(live([1, 5, 900], { paused: true, color: "red" }));
    expect(root.querySelector(".re-chart-marks")?.innerHTML).toContain(
      'stroke="var(--re-chart-red)"',
    );
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 5");
    chart.update(live([7, 8, 9], { paused: true, label: "Errors" }));
    expect(root.getAttribute("aria-valuetext")).toContain("Errors 9");
    expect(root.querySelector(".re-chart-live")?.textContent).toBe("9");
    expect(path(root)).toBeTruthy();
    chart.destroy();
  });

  it("meets the others of its group by time, also when one is paused", () => {
    const feed = (label: string, from: number, more = {}) =>
      liveChart({
        label,
        times: series(from).map((second) => 1_800_000_000_000 + second * 1000),
        values: series(from),
        seconds: 30,
        ...more,
      });
    const series = (from: number) =>
      Array.from({ length: 10 }, (_, index) => from + index);
    const [one, two] = [host(), host()];
    const a = createChart(one, feed("A", 0), { group: "time" });
    const b = createChart(two, feed("B", 0, { paused: true }), {
      group: "time",
    });
    resize(300);
    a.update(feed("A", 5));
    b.update(feed("B", 5, { paused: true }));
    run(6000);
    a.read(4);
    expect(tip(one)?.textContent).toMatch(/A9B9$/);
    expect(two.getAttribute("aria-valuetext")).toContain("B 9");
    a.read(9);
    expect(tip(one)?.textContent).toMatch(/A14$/);
    a.destroy();
    b.destroy();
  });

  it("joins the reading of a group at the time of the chart that leads it", () => {
    const feed = (label: string, ...times: number[]) =>
      liveChart({ label, times, values: times, seconds: 30 });
    const roots = [host(), host(), host()];
    const [b, a, c] = [
      feed("B", 0, 1600, 3200),
      feed("A", 0, 1000, 2000, 3000),
      feed("C", 200, 1200, 2200, 3200),
    ].map((chart, index) => {
      const mounted = createChart(roots[index], chart, { group: "late" });
      if (index < 2) resize(300);
      if (index === 1) mounted.read(2);
      return mounted;
    });
    resize(300, 160, roots[2]);
    expect(roots[0].getAttribute("aria-valuetext")).toContain("B 1,600");
    expect(roots[2].getAttribute("aria-valuetext")).toContain("C 2,200");
    // Between two points of its own a chart says what its line says there.
    expect(tip(roots[1])?.textContent).toMatch(/B2,000A2,000C2,000$/);
    for (const chart of [a, b, c]) chart.destroy();
  });

  it("gives a point its own color when it says the same as the one before", () => {
    const root = host();
    const chart = createChart(
      root,
      lineChart({
        label: "Time",
        labels: ["14:03", "14:03"],
        values: [99.6, 100.4],
        goal: { value: 100, split: true },
        format: (value) => `${Math.round(value)} ms`,
      }),
    );
    resize(300);
    const swatch = () => tip(root)?.querySelector("i")?.style.background;
    move(root, 0);
    const first = swatch();
    move(root, 299);
    expect(first).toBeTruthy();
    expect(swatch()).not.toBe(first);
    chart.destroy();
  });

  it("follows its group to a point that came while it was read", () => {
    const feed = (label: string, ...times: number[]) =>
      liveChart({ label, times, values: times, seconds: 30 });
    const [one, two] = [host(), host()];
    const a = createChart(one, feed("A", 0, 1000, 2000, 3000), {
      group: "behind",
    });
    const b = createChart(two, feed("B", 0, 1000, 2000), { group: "behind" });
    resize(300);
    a.read(1);
    b.update(feed("B", 0, 1000, 2000, 3000));
    a.read(3);
    expect(tip(one)?.textContent).toMatch(/A3,000B3,000$/);
    expect(
      two.querySelector(".re-chart-live line, .re-chart-live path"),
    ).not.toBeNull();
    expect(two.dataset.quiet).toBe("after");
    a.destroy();
    b.destroy();
  });

  it("meets its group at a time several points share", () => {
    const feed = (label: string, ...times: number[]) =>
      liveChart({ label, times, values: times, seconds: 30 });
    const [one, two] = [host(), host()];
    const a = createChart(one, feed("A", 0, 1000), { group: "same" });
    const b = createChart(two, feed("B", 0, 0, 0, 1000), { group: "same" });
    resize(300);
    a.read(0);
    expect(tip(one)?.textContent).toMatch(/A0B0$/);
    a.destroy();
    b.destroy();
  });

  it("opens the tooltip of a long feed without a walk over every point", () => {
    const root = host();
    const format = vi.fn(String);
    const count = 20_000;
    const chart = createChart(
      root,
      live(
        Array.from({ length: count }, (_, index) => index),
        {
          seconds: count,
          format,
        },
      ),
    );
    resize(300);
    format.mockClear();
    chart.read(count - 1);
    expect(tip(root)).not.toBeNull();
    expect(format.mock.calls.length).toBeLessThan(count / 10);
    chart.destroy();
  });

  it("under reduced motion shows a color at once, and values not before their second", () => {
    reduced = true;
    const root = host();
    const chart = createChart(root, live([1, 5]));
    resize(300);
    const said = () => root.querySelector(".re-chart-live text")?.textContent;
    chart.update(live([1, 5, 7]));
    for (const key of [" ", "Tab"]) press(root, key);
    expect(said()).toBe("5");
    chart.update(live([1, 5, 7], { color: "red" }));
    expect(root.querySelector(".re-chart-marks")?.innerHTML).toContain(
      'stroke="var(--re-chart-red)"',
    );
    chart.destroy();
  });

  it("takes another height also when it comes out of view or between two steps", () => {
    for (const calm of [true, false]) {
      reduced = calm;
      const root = host();
      const chart = createChart(root, live([1, 5, 3]));
      resize(300);
      if (!calm) isSeen(false);
      chart.update(live([1, 5, 3], { height: 240 }));
      resize(300, 240);
      if (!calm) isSeen(true);
      advance(20);
      for (const layer of root.querySelectorAll("svg"))
        expect(layer.getAttribute("viewBox")).toBe("0 0 300 240");
      chart.destroy();
    }
  });

  it("reads the oldest point in view by Home, also when the drawing is behind", () => {
    const root = host();
    const chart = createChart(root, live([1, 2, 3, 4], { seconds: 3 }));
    resize(300);
    isSeen(false);
    now += 3000;
    chart.update(live([1, 2, 3, 4, 5, 6, 7], { seconds: 3 }));
    press(root, "Home");
    expect(tip(root)).not.toBeNull();
    expect(root.getAttribute("aria-valuenow")).toBe("3");
    chart.read(null);
    isSeen(false);
    now += 2000;
    isSeen(true);
    press(root, "Home");
    expect(root.getAttribute("aria-valuenow")).toBe("5");
    chart.destroy();
  });

  it("says the newest value at once after a reading, and one value only", () => {
    const root = host();
    const chart = createChart(root, live([10, 20, 30]));
    resize(300);
    chart.read(1);
    now += 5000;
    chart.update(live([10, 20, 30, 40, 50, 60, 70, 80]));
    chart.read(null);
    const said = new Set<string | null | undefined>();
    for (let frame = 0; frame < 60; frame += 1) {
      advance(16);
      said.add(root.querySelector(".re-chart-live text")?.textContent);
    }
    expect([...said]).toEqual(["80"]);
    chart.destroy();
  });

  const cross = (root: Element) =>
    Number(
      root
        .querySelector(".re-chart-cross")
        ?.getAttribute("d")
        ?.match(/M([\d.]+)/)?.[1],
    );

  it("goes on under the mouse, which reads the line between its points as well", () => {
    const root = host();
    const onRead = vi.fn();
    // One value a second and about 25 px between two of them.
    const values = [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100];
    const chart = createChart(root, live(values), { onRead });
    resize(300);
    const said = new Set<string | null | undefined>();
    for (let x = 100; x <= 150; x += 1) {
      move(root, x);
      expect(cross(root)).toBeCloseTo(x, 0);
      said.add(tip(root)?.querySelector("b")?.textContent);
    }
    expect(said.size).toBeGreaterThan(40);
    // The caller still hears of points, and of each one once.
    expect(onRead.mock.calls.length).toBeLessThan(5);
    const first = path(root);
    const before = Number(
      tip(root)?.querySelector("b")?.textContent?.replace(",", ""),
    );
    run(1000);
    expect(path(root)).not.toBe(first);
    expect(cross(root)).toBeCloseTo(150, 0);
    const after = Number(
      tip(root)?.querySelector("b")?.textContent?.replace(",", ""),
    );
    expect(after - before).toBeGreaterThan(90);
    expect(after - before).toBeLessThan(110);
    // New data shows at once, and the marker of the present stays.
    chart.update(live([...values, 1200]));
    run(20);
    expect(root.querySelector(".re-chart-live")?.textContent).toContain(
      "1,200",
    );
    expect(cross(root)).toBeCloseTo(150, 0);
    leave(root);
    expect(tip(root)).toBeNull();
    expect(frames).toHaveLength(1);
    chart.destroy();
    expect(frames).toHaveLength(0);
  });

  it("says nothing between two points that no line joins", () => {
    const root = host();
    const chart = createChart(root, live([5, 5, 5, 5, 5, 5], { gap: 0.5 }));
    resize(300);
    const said = new Set<string | null | undefined>();
    for (let x = 160; x <= 230; x += 1) {
      move(root, x);
      said.add(tip(root)?.querySelector("b")?.textContent);
    }
    expect([...said].sort()).toEqual(["5", "No data"]);
    chart.destroy();
  });

  it("keeps the mouse on the line when the feed is cut or the chart is moved, and off an empty plot", () => {
    const root = host();
    const chart = createChart(root, live([1, 2, 3, 4, 5]));
    resize(300);
    move(root, 250);
    chart.update(
      liveChart({
        label: "Requests",
        times: [3, 4, 5].map((index) => 1_800_000_000_000 + index * 1000),
        values: [4, 5, 6],
        seconds: 10,
      }),
    );
    expect(tip(root)).not.toBeNull();
    expect(cross(root)).toBeCloseTo(250, 0);
    vi.mocked(root.getBoundingClientRect).mockReturnValue(
      new DOMRect(50, 0, 300, 160),
    );
    run(100);
    expect(cross(root)).toBeCloseTo(200, 0);
    move(root, 100);
    expect(cross(root)).toBeCloseTo(50, 0);
    expect(tip(root)?.textContent).toContain("No data");
    chart.destroy();
  });

  it("marks a chart of the group once its value has come", () => {
    const feed = (label: string, count: number, more = {}) =>
      liveChart({
        label,
        times: Array.from({ length: count }, (_, index) => index * 1000),
        values: Array.from({ length: count }, (_, index) => index),
        seconds: 30,
        gap: 1,
        ...more,
      });
    const [one, two] = [host(), host()];
    const a = createChart(one, feed("A", 10, { paused: true }), {
      group: "slow",
    });
    const b = createChart(two, feed("B", 5), { group: "slow" });
    resize(300);
    move(one, 270);
    expect(two.querySelector(".re-chart-cross")).toBeNull();
    b.update(feed("B", 10));
    run(100);
    expect(two.querySelector(".re-chart-cross")).not.toBeNull();
    a.destroy();
    b.destroy();
  });

  it("stands still again for a key, and for reduced motion", () => {
    const root = host();
    const chart = createChart(root, live([1, 5, 3]));
    resize(300);
    move(root, 200);
    expect(frames).toHaveLength(1);
    press(root, "ArrowLeft");
    expect(frames).toHaveLength(0);
    chart.update(live([1, 5, 3, 9]));
    expect(root.getAttribute("aria-valuemax")).toBe("2");
    move(root, 210);
    expect(root.getAttribute("aria-valuemax")).toBe("3");
    expect(frames).toHaveLength(1);
    chart.destroy();
    reduced = true;
    const calm = host();
    const still = createChart(calm, live([1, 5, 3]));
    resize(300);
    move(calm, 230);
    const held = path(calm);
    still.update(live([1, 5, 3, 9]));
    now += 3000;
    expect(path(calm)).toBe(held);
    move(calm, 233);
    expect(cross(calm)).toBeCloseTo(233, 0);
    still.destroy();
  });

  it("keeps a group on one moment while the mouse reads one of its charts", () => {
    const feed = (label: string, late: number, count = 12) =>
      liveChart({
        label,
        times: Array.from({ length: count }, (_, index) => index * 1000 + late),
        values: Array.from(
          { length: count },
          (_, index) => index * 1000 + late,
        ),
        seconds: 10,
      });
    const [one, two] = [host(), host()];
    const a = createChart(one, feed("A", 0), { group: "flow" });
    const b = createChart(two, feed("B", 400), { group: "flow" });
    resize(300);
    move(one, 120);
    for (let second = 0; second < 5; second += 1) {
      run(1000);
      a.update(feed("A", 0, 13 + second));
      b.update(feed("B", 400, 13 + second));
      const [first, other] = Array.from(
        tip(one)?.querySelectorAll("b") ?? [],
        (value) => Number(value.textContent?.replace(",", "")),
      );
      // The value of both feeds is their time, so one moment is one value.
      expect(Math.abs(first - other)).toBeLessThan(2);
      expect(cross(two)).toBeGreaterThan(0);
    }
    expect(tip(two)).toBeNull();
    leave(one);
    expect(two.querySelector(".re-chart-cross")).toBeNull();
    a.destroy();
    b.destroy();
  });

  it("leaves a focused slider quiet after Escape", () => {
    const root = host();
    const chart = createChart(root, live([1, 5, 3]));
    resize(300);
    root.focus();
    press(root, "ArrowLeft");
    press(root, "ArrowLeft");
    press(root, "Escape");
    const said = root.getAttribute("aria-valuetext");
    chart.update(live([1, 5, 3, 7]));
    expect(root.getAttribute("aria-valuetext")).toBe(said);
    press(root, "ArrowRight");
    expect(root.getAttribute("aria-valuetext")).toContain("Requests 7");
    chart.destroy();
  });

  it("steps by the second under reduced motion", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    reduced = true;
    const root = host();
    const chart = createChart(root, live([1, 5, 3]));
    resize(300);
    const first = path(root);
    now += 900;
    vi.advanceTimersByTime(900);
    // Values come ten times a second, and none of them moves the line early.
    chart.update(live([1, 5, 3, 7]));
    chart.update(live([1, 5, 3, 7, 8]));
    expect(path(root)).toBe(first);
    vi.advanceTimersByTime(100);
    // A hidden tab holds the frame back, so nothing is drawn there.
    expect(path(root)).toBe(first);
    advance(100);
    const second = path(root);
    expect(second).not.toBe(first);
    expect(frames).toHaveLength(0);
    chart.update(live([1, 5, 3, 7, 8], { seconds: 60 }));
    expect(path(root)).not.toBe(second);
    chart.destroy();
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  it("gives way to a chart of another kind and comes back", () => {
    const root = host();
    const chart = createChart(root, live([1, 5, 3]));
    resize(300);
    chart.update(line([1, 2, 3], { height: 160 }));
    run(1000);
    expect(frames).toHaveLength(0);
    chart.update(live([1, 5, 3]));
    expect(frames).toHaveLength(1);
    chart.destroy();
  });
});
