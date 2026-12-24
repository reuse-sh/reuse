// @vitest-environment jsdom

import { act, StrictMode, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { barChart, goalChart } from "./index.js";
import { Chart, ChartCard } from "./react.js";

const watched = new Set<Element>();
let resize = () => {};
globalThis.ResizeObserver = class {
  constructor(notify: ResizeObserverCallback) {
    resize = () =>
      notify(
        [...watched].map(
          (target) =>
            ({
              target,
              contentRect: { width: 300, height: 160 },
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

const bars = (values: number[]) =>
  barChart({
    label: "Orders",
    labels: ["Mon", "Tue"],
    series: [
      { name: "Shop", values },
      { name: "Fair", values: [1, 1] },
    ],
  });

it("hydrates the server drawing, updates in place and cleans up in StrictMode", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const errors = vi.spyOn(console, "error");
  const read = vi.fn();
  let change = () => {};
  function Page() {
    const [values, setValues] = useState([3, 5]);
    change = () => setValues([8, 2]);
    return (
      <ChartCard
        title="Orders"
        value="8"
        delta={{ value: "2%", trend: "down" }}
        color="teal"
      >
        <Chart
          chart={bars(values)}
          legend="rows"
          className="mine"
          onRead={read}
        />
      </ChartCard>
    );
  }
  const page = (
    <StrictMode>
      <Page />
    </StrictMode>
  );
  const host = document.createElement("div");
  host.innerHTML = renderToString(page);
  document.body.append(host);
  const root = host.querySelector(".re-chart") as HTMLElement;
  expect(root.querySelectorAll("svg")).toHaveLength(3);
  expect(root.querySelector("text")).toBeNull();
  expect(host.querySelector(".re-chart-legend")?.textContent).toContain(
    "Shop80%8",
  );
  expect(host.querySelector("[role=group]")?.textContent).toContain("Down 2%");

  const app = await act(async () => hydrateRoot(host, page));
  act(() => resize());
  expect(errors).not.toHaveBeenCalled();
  expect(host.querySelector(".re-chart")).toBe(root);
  expect(root.querySelector("text")).not.toBeNull();
  expect(root.className).toBe("re-chart mine");
  expect(watched.size).toBe(1);

  act(() => change());
  expect(host.querySelector(".re-chart-legend")?.textContent).toContain(
    "Shop83%10",
  );
  root.dispatchEvent(new KeyboardEvent("keydown", { key: "Home" }));
  expect(root.getAttribute("aria-valuetext")).toBe(
    "Mon: Shop 8, Fair 1, Total 9",
  );
  expect(read).toHaveBeenLastCalledWith(0);

  act(() => app.unmount());
  expect(host.innerHTML).toBe("");
  expect(watched.size).toBe(0);
});

it("keeps the lit part when the chart moves to another group", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const chart = bars([3, 5]);
  const host = document.body.appendChild(document.createElement("div"));
  const page = (group: string) => (
    <Chart chart={chart} group={group} focus="Fair" />
  );
  host.innerHTML = renderToString(page("one"));
  const app = await act(async () => hydrateRoot(host, page("one")));
  act(() => app.render(page("two")));
  act(() => resize());
  expect(host.querySelector("[data-lit]")?.getAttribute("data-name")).toBe(
    "Fair",
  );
  act(() => app.unmount());
});

it("draws on the server at a known width, and waits when a guess would jump", () => {
  const goals = goalChart({
    label: "Goals",
    items: [{ name: "Articles", value: 3, goal: 4 }],
  });
  expect(renderToString(<Chart chart={goals} />)).not.toContain("<svg");
  expect(renderToString(<Chart chart={goals} width={320} />)).toContain(
    "Articles",
  );
});
