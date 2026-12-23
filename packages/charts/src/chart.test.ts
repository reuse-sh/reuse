// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  barChart,
  createChart,
  donutChart,
  gaugeChart,
  lineChart,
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

function host(content = "<p>Before</p>") {
  const root = document.createElement("div");
  root.innerHTML = content;
  document.body.append(root);
  vi.spyOn(root, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    width: 300,
    height: 160,
  } as DOMRect);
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
    expect(legend.textContent).toBe("Personal75%3Agency25%1");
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
