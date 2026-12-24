import { expect, type Page, test } from "@playwright/test";
import { mount } from "./harness";

const styles = ["charts/styles.css"];
const box = (id: string, style = "") =>
  `<div style="width:320px;${style}"><div id="${id}"></div></div>`;

/** Mounts charts from source that sees the package as `charts` and `root(id)`. */
async function draw(page: Page, body: string, script: string) {
  await mount(page, body, styles);
  await page.addScriptTag({
    type: "module",
    content: `import * as charts from "@reuse-sh/charts";
const root = (id) => document.getElementById(id);
const labels = Array.from({ length: 30 }, (_, index) => "Dec " + (index + 1));
const values = labels.map((_, index) => 40 + ((index * 13) % 31));
const line = (more) => charts.lineChart({ label: "Visitors", labels, values, ...more });
${script}
window.ready = true;`,
  });
  await page.waitForFunction("window.ready");
  await expect(page.locator(".re-chart text").first()).toBeVisible();
}

test("the pointer reads the nearest point and the rest steps back @desktop", async ({
  page,
}) => {
  await draw(
    page,
    box("chart", "margin:200px 0 0 300px"),
    `charts.createChart(root("chart"), line());`,
  );
  const chart = page.locator("#chart");
  const area = await chart.boundingBox();
  if (!area) throw new Error("The chart has no box.");
  await page.mouse.move(area.x + 2, area.y + 5);
  await expect(chart).toHaveAttribute("aria-valuetext", "Dec 1: Visitors 40");
  await expect(chart.locator(".re-chart-tip")).toBeVisible();
  await expect(chart).toHaveAttribute("data-quiet", "after");
  await page.mouse.move(area.x + area.width / 2, area.y + 140);
  await expect(chart).toHaveAttribute("aria-valuetext", /Dec 1[5-8]:/);
  await page.mouse.move(5, 5);
  await expect(chart.locator(".re-chart-tip")).toHaveCount(0);
  await expect(chart).not.toHaveAttribute("data-quiet");
});

test("a chart is one tab stop and arrows, Home, End and Escape read it @desktop", async ({
  page,
  browserName,
}) => {
  await draw(
    page,
    `<button>Before</button>${box("chart")}<button>After</button>`,
    `charts.createChart(root("chart"), line());`,
  );
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  const chart = page.locator("#chart");
  await page.getByText("Before").focus();
  await page.keyboard.press(tab);
  await expect(chart).toBeFocused();
  await expect(chart.locator(".re-chart-tip")).toContainText("Dec 30");
  await page.keyboard.press("ArrowLeft");
  await expect(chart.locator(".re-chart-tip")).toContainText("Dec 29");
  await page.keyboard.press("Home");
  await expect(chart.locator(".re-chart-tip")).toContainText("Dec 1");
  await page.keyboard.press("Escape");
  await expect(chart.locator(".re-chart-tip")).toHaveCount(0);
  await expect(chart).toBeFocused();
  await page.keyboard.press(tab);
  await expect(page.getByText("After")).toBeFocused();
});

test("tabbing to a chart below the fold keeps its reading while the page scrolls @desktop", async ({
  page,
  browserName,
}) => {
  await draw(
    page,
    `<button>Before</button><div style="height:3000px"></div>${box("chart")}<div style="height:900px"></div>`,
    `charts.createChart(root("chart"), line());`,
  );
  const tip = page.locator("#chart .re-chart-tip");
  await page.getByText("Before").focus();
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  await expect(tip).toBeVisible();
  const chart = await page.locator("#chart").boundingBox();
  await expect
    .poll(async () => {
      const own = await tip.boundingBox();
      if (!own || !chart) return false;
      const under = own.y - chart.y - chart.height;
      return under > -chart.height && under < 20;
    })
    .toBe(true);
});

test("the tooltip stays inside the window at every edge", async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 260 });
  await draw(
    page,
    box("chart"),
    `charts.createChart(root("chart"), line({ label: "Visitors from every channel together" }));`,
  );
  const chart = page.locator("#chart");
  for (const x of [1, 100, 200, 318]) {
    await page.mouse.move(x, 150);
    const tip = await chart.locator(".re-chart-tip").boundingBox();
    expect(tip?.x ?? -1).toBeGreaterThanOrEqual(7);
    expect((tip?.x ?? 0) + (tip?.width ?? 999)).toBeLessThanOrEqual(333);
    expect((tip?.y ?? 0) + (tip?.height ?? 999)).toBeLessThanOrEqual(253);
  }
});

test("a chart in a hidden tab draws at its size once shown, and follows a resize", async ({
  page,
}) => {
  await mount(page, box("chart", "display:none"), styles);
  await page.addScriptTag({
    type: "module",
    content: `import { barChart, createChart } from "@reuse-sh/charts";
createChart(document.getElementById("chart"), barChart({ label: "Orders", labels: ["Mon", "Tue"], values: [3, 5] }));`,
  });
  const drawing = page.locator("#chart svg").first();
  await expect(drawing).toHaveCount(0);
  const resize = (style: string) =>
    page.evaluate((next) => {
      const parent = document.getElementById("chart")?.parentElement;
      if (parent) parent.style.cssText = next;
    }, style);
  await resize("width:320px");
  await expect(drawing).toHaveAttribute("viewBox", "0 0 320 160");
  await resize("width:180px");
  await expect(drawing).toHaveAttribute("viewBox", "0 0 180 160");
});

test("pointing at a legend row lights its series and quiets the others @desktop", async ({
  page,
}) => {
  await draw(
    page,
    `${box("chart")}<ul id="legend" class="re-chart-legend"></ul>`,
    `charts.createChart(root("chart"), charts.lineChart({ label: "Visits", labels, series: [
      { name: "Search", values }, { name: "Direct", values: values.map((value) => value / 2) },
    ] }), { legend: root("legend") });`,
  );
  await page.locator("#legend li").nth(1).hover();
  await expect(page.locator('#chart g[data-name="Search"]')).toHaveCSS(
    "opacity",
    "0.2",
  );
  await expect(page.locator('#chart g[data-name="Direct"]')).toHaveCSS(
    "opacity",
    "1",
  );
  await page.mouse.move(600, 500);
  await expect(page.locator('#chart g[data-name="Search"]')).toHaveCSS(
    "opacity",
    "1",
  );
});

test("a chart that names no color takes the accent, and dark changes every color", async ({
  page,
}) => {
  await draw(
    page,
    `${box("light")}<div data-re-theme="dark">${box("dark")}</div><div style="--re-chart-blue:rgb(1, 2, 3)">${box("own")}</div>`,
    `for (const id of ["light", "dark", "own"]) charts.createChart(root(id), line({ fill: false }));`,
  );
  const stroke = (id: string) =>
    page
      .locator(`#${id} .re-chart-marks path[stroke]`)
      .first()
      .evaluate((node) => getComputedStyle(node).stroke);
  expect(await stroke("light")).toBe("rgb(57, 123, 233)");
  expect(await stroke("dark")).toBe("rgb(101, 157, 251)");
  expect(await stroke("own")).toBe("rgb(1, 2, 3)");
});

test("a tap reads a point and a tap elsewhere ends it @touch", async ({
  page,
}) => {
  await draw(
    page,
    `<meta name="viewport" content="width=device-width">${box("chart")}<p style="margin-top:100px">Elsewhere</p>`,
    `charts.createChart(root("chart"), line());`,
  );
  const chart = page.locator("#chart");
  await expect(chart).toHaveCSS("touch-action", "pan-y");
  await chart.tap({ position: { x: 3, y: 60 } });
  await expect(chart.locator(".re-chart-tip")).toContainText("Dec 1");
  await chart.tap({ position: { x: 305, y: 60 } });
  await expect(chart.locator(".re-chart-tip")).toContainText("Dec 30");
  await page.getByText("Elsewhere").tap();
  await expect(chart.locator(".re-chart-tip")).toHaveCount(0);
});

test("a press on the next chart of a group reads it at once @desktop", async ({
  page,
}) => {
  await draw(
    page,
    box("one") + box("two"),
    `for (const id of ["one", "two"]) charts.createChart(root(id), line(), { group: "page" });`,
  );
  await page.locator("#one").click({ position: { x: 40, y: 60 } });
  await expect(page.locator("#one .re-chart-tip")).toBeVisible();
  await page.locator("#two").click({ position: { x: 200, y: 60 } });
  await expect(page.locator("#two")).toBeFocused();
  await expect(page.locator("#two .re-chart-tip")).toBeVisible();
  await expect(page.locator("#one .re-chart-tip")).toHaveCount(0);
});

test("Escape ends the reading and leaves the dialog around it open @desktop", async ({
  page,
}) => {
  await draw(
    page,
    `<dialog id="dialog"><button id="close">Close</button>${box("chart")}</dialog>`,
    `root("dialog").showModal(); charts.createChart(root("chart"), line());`,
  );
  await page.locator("#chart").focus();
  await page.keyboard.press("Home");
  await expect(page.locator(".re-chart-tip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".re-chart-tip")).toHaveCount(0);
  await expect(page.locator("#dialog")).toBeVisible();
  // The same goes for a mouse that rests on the chart while the focus is on a button.
  await page.locator("#close").focus();
  await page.locator("#chart").hover();
  await expect(page.locator(".re-chart-tip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".re-chart-tip")).toHaveCount(0);
  await expect(page.locator("#dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#dialog")).toBeHidden();
});

test("reading keeps the dots on both edges whole and the tooltip off the axis values @desktop", async ({
  page,
}) => {
  await draw(
    page,
    `<div style="padding:0 200px">${box("chart")}</div>`,
    `charts.createChart(root("chart"), charts.lineChart({ label: "Visitors", labels: labels.slice(0, 8), values: values.slice(0, 8) }));`,
  );
  const chart = page.locator("#chart");
  await chart.hover({ position: { x: 200, y: 60 } });
  const own = await chart.boundingBox();
  const tip = await chart.locator(".re-chart-tip").boundingBox();
  const value = await chart
    .locator(".re-chart-grid text", { hasText: /^\d+$/ })
    .first()
    .boundingBox();
  if (!own || !tip || !value) throw new Error("Nothing is shown.");
  expect(tip.x + tip.width).toBeLessThanOrEqual(value.x);
  const shot = await page.screenshot({
    clip: { x: own.x - 4, y: own.y, width: 4, height: own.height },
  });
  const isDrawn = await page.evaluate(
    async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      context?.drawImage(image, 0, 0);
      const { data } = context?.getImageData(
        0,
        0,
        image.width,
        image.height,
      ) ?? {
        data: [],
      };
      return Array.from(data).some((part, at) => at % 4 === 0 && part < 200);
    },
    `data:image/png;base64,${shot.toString("base64")}`,
  );
  expect(isDrawn).toBe(true);
});

test("the tooltip stands right of a point that has room there, also when the data ends early", async ({
  page,
}) => {
  await draw(
    page,
    `<div style="padding:0 300px">${box("chart", "width:480px")}</div>`,
    `charts.createChart(root("chart"), charts.areaChart({ label: "Spending", labels: labels.slice(0, 30), values: values.slice(0, 30).map((value, index) => index < 12 ? value : null) }));`,
  );
  const chart = page.locator("#chart");
  await chart.hover({ position: { x: 90, y: 60 } });
  const own = await chart.boundingBox();
  const tip = await chart.locator(".re-chart-tip").boundingBox();
  if (!own || !tip) throw new Error("Nothing is shown.");
  expect(tip.x).toBeGreaterThan(own.x + 90);
});

test("without room beside the pointer the tooltip keeps under the chart, off the number of its card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await draw(
    page,
    `<div style="height:200px"></div><div id="chart"></div>`,
    `charts.createChart(root("chart"), charts.lineChart({ label: "Tickets solved this month", labels: labels.slice(0, 30), values: values.slice(0, 30) }));`,
  );
  const chart = page.locator("#chart");
  for (const x of [4, 60, 140, 200, 270]) {
    await chart.hover({ position: { x, y: 60 } });
    const own = await chart.boundingBox();
    const tip = await chart.locator(".re-chart-tip").boundingBox();
    if (!own || !tip) throw new Error("Nothing is shown.");
    expect(tip.y, `at ${x}`).toBeGreaterThanOrEqual(own.y + own.height - 1);
  }
});

test("under a finger the tooltip keeps above the chart, clear of the hand @touch", async ({
  page,
}) => {
  await draw(
    page,
    `<meta name="viewport" content="width=device-width"><div style="height:200px"></div><div id="chart"></div>`,
    `charts.createChart(root("chart"), charts.lineChart({ label: "Tickets solved this month", labels: labels.slice(0, 30), values: values.slice(0, 30) }));`,
  );
  const chart = page.locator("#chart");
  for (const x of [20, 140, 260]) {
    await chart.tap({ position: { x, y: 60 } });
    const own = await chart.boundingBox();
    const tip = await chart.locator(".re-chart-tip").boundingBox();
    if (!own || !tip) throw new Error("Nothing is shown.");
    expect(tip.y + tip.height, `at ${x}`).toBeLessThanOrEqual(own.y + 1);
  }
});

test("the tooltip keeps one place for short and long texts, and off the next card", async ({
  page,
}) => {
  await draw(
    page,
    `<div style="display:flex;gap:56px;padding:200px 40px 0">${box("other")}${box("chart")}</div>`,
    `charts.createChart(root("other"), line());
const names = ["Paid", "Refunded to the customer"];
charts.createChart(root("chart"), charts.barChart({ label: "Balance", labels, series: names.map((name, at) => ({ name, values: values.map((value, index) => at && index % 5 ? 0 : value) })) }));`,
  );
  const chart = page.locator("#chart");
  const own = await chart.boundingBox();
  if (!own) throw new Error("Nothing is shown.");
  for (let x = 4; x < 280; x += 9) {
    await chart.hover({ position: { x, y: 60 } });
    // The tooltip travels to a new height, so its place counts once it arrives.
    await expect
      .poll(
        async () => {
          const tip = await chart.locator(".re-chart-tip").boundingBox();
          return tip ? tip.y : 0;
        },
        { message: `at ${x}` },
      )
      .toBeGreaterThanOrEqual(own.y + own.height - 1);
    await expect
      .poll(
        async () => {
          const tip = await chart.locator(".re-chart-tip").boundingBox();
          return tip
            ? Math.max(own.x - tip.x, tip.x + tip.width - own.x - own.width)
            : Infinity;
        },
        { message: `beside the card at ${x}` },
      )
      .toBeLessThanOrEqual(17);
  }
});

test("the tooltip keeps up with the mouse in a list and along an axis @desktop", async ({
  page,
}) => {
  await draw(
    page,
    `<div style="padding:200px 200px 0">${box("goals")}${box("wide", "width:560px")}</div>`,
    `charts.createChart(root("goals"), charts.goalChart({ label: "Done", items: [{ name: "Articles", value: 18, goal: 24 }, { name: "Themes", value: 1, goal: 5 }] }));
charts.createChart(root("wide"), line());`,
  );
  const place = async (id: string, x: number, y: number) => {
    const chart = page.locator(`#${id}`);
    const box = await chart.boundingBox();
    if (!box) throw new Error("The chart has no box.");
    await page.mouse.move(box.x + x, box.y + y);
    const tip = await chart.locator(".re-chart-tip").boundingBox();
    if (!tip) throw new Error("Nothing is shown.");
    return tip;
  };
  // From one goal to the next straight down: the ends of the bars are far apart, the tooltip is not.
  const first = await place("goals", 160, 20);
  const second = await place("goals", 160, 60);
  expect(Math.abs(second.x - first.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(second.y - first.y - 40)).toBeLessThanOrEqual(1);
  const from = await place("wide", 40, 60);
  for (const x of [45, 52, 61, 90, 130]) {
    const now = await place("wide", x, 60);
    expect(Math.abs(now.x - from.x - (x - 40)), `at ${x}`).toBeLessThanOrEqual(
      1,
    );
    expect(now.width, `at ${x}`).toBe(from.width);
  }
});

test("the tooltip does not flip under a hand that trembles, and leaves the axis free @desktop", async ({
  page,
}) => {
  await draw(
    page,
    `<div style="padding:200px 200px 0">${box("small")}${box("wide", "width:620px")}</div>`,
    `charts.createChart(root("small"), line({ height: 132 }));
charts.createChart(root("wide"), line({ format: (value) => "$" + value + ",000,000.00", axis: (value) => "$" + value + ",000,000.00" }));`,
  );
  const small = await page.locator("#small").boundingBox();
  const wide = await page.locator("#wide").boundingBox();
  if (!small || !wide) throw new Error("The chart has no box.");
  const tip = page.locator(".re-chart-tip");
  for (let from = 60; from < 260; from += 14) {
    const seen: number[] = [];
    for (const x of [from, from + 12, from, from + 12, from]) {
      await page.mouse.move(small.x + x, small.y + 60);
      seen.push((await tip.boundingBox())?.x ?? Number.NaN);
    }
    const jumps = seen.slice(1).map((x, at) => Math.abs(x - seen[at]));
    // One change of sides on the way is fine, one for every tremble is not.
    expect(jumps.filter((jump) => jump > 14).length, `at ${from}`).toBeLessThan(
      2,
    );
  }
  // Over the values of the axis themselves.
  await page.mouse.move(wide.x + 300, wide.y + 60);
  await page.mouse.move(wide.x + 612, wide.y + 60, { steps: 12 });
  await expect
    .poll(async () => {
      const own = await tip.boundingBox();
      const axis = await page
        .locator("#wide .re-chart-grid text[text-anchor=end]")
        .evaluateAll((items) =>
          Math.min(
            ...items
              .filter((item) => item.textContent?.startsWith("$"))
              .map((item) => item.getBoundingClientRect().left),
          ),
        );
      return own ? own.x + own.width - axis : Infinity;
    })
    .toBeLessThanOrEqual(0);
});

test("the name of the point stands out on its pill, and the tooltip leaves the point free", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await draw(
    page,
    `<div style="height:200px"></div><div id="chart"></div><div id="spark"></div>`,
    `const names = ["Replies to customers in the widget", "Answers by the agent"];
charts.createChart(root("chart"), charts.barChart({ label: "Spending", labels, series: names.map((name) => ({ name, values })) }));
charts.createChart(root("spark"), charts.sparkline({ label: "Sales of the theme", values }));`,
  );
  const chart = page.locator("#chart");
  await chart.hover({ position: { x: 140, y: 60 } });
  await expect(chart.locator(".re-chart-text-pill")).toHaveCSS(
    "fill",
    "rgb(255, 255, 255)",
  );
  for (const id of ["chart", "spark"]) {
    const root = page.locator(`#${id}`);
    await root.hover({ position: { x: 140, y: 10 } });
    const tip = await root.locator(".re-chart-tip").boundingBox();
    const own = await root.boundingBox();
    if (!tip || !own) throw new Error("Nothing is shown.");
    const isClear =
      tip.y + tip.height <= own.y + 1 || tip.y >= own.y + own.height - 1;
    expect(isClear, id).toBe(true);
  }
});

test("a chart in a table lets the table scroll sideways @touch", async ({
  page,
}) => {
  await draw(
    page,
    `<table><tr><td>${box("cell")}</td></tr></table>${box("chart")}`,
    `for (const id of ["cell", "chart"]) charts.createChart(root(id), line());`,
  );
  await expect(page.locator("#cell")).toHaveCSS("touch-action", "auto");
  await expect(page.locator("#chart")).toHaveCSS("touch-action", "pan-y");
});

test("the message of an empty chart stands in its middle, also in a card", async ({
  page,
}) => {
  await draw(
    page,
    `<div class="re-chart-card">${box("chart")}</div>`,
    `charts.createChart(root("chart"), line({ values: [] }));`,
  );
  const message = await page.locator(".re-chart-message").boundingBox();
  const own = await page.locator("#chart").boundingBox();
  if (!message || !own) throw new Error("Nothing is shown.");
  const middle = message.x + message.width / 2;
  expect(Math.abs(middle - own.x - own.width / 2)).toBeLessThan(2);
  expect(message.y).toBeGreaterThan(own.y + 30);
});

test("four cards in a group never leave one alone in a row", async ({
  page,
}) => {
  const card = '<div class="re-chart-card">1</div>';
  await draw(
    page,
    `${box("chart")}<div id="group" class="re-chart-group">${card.repeat(4)}</div>`,
    `charts.createChart(root("chart"), line());`,
  );
  for (const [width, columns] of [
    [900, 4],
    [620, 2],
    [340, 2],
  ]) {
    const found = await page.locator("#group").evaluate((group, wide) => {
      group.style.width = `${wide}px`;
      return getComputedStyle(group).gridTemplateColumns.split(" ").length;
    }, width);
    expect(found, `at ${width}`).toBe(columns);
  }
});

test("a live chart moves while it is watched, also under the mouse, waits for a key and rests off screen @desktop", async ({
  page,
}) => {
  await draw(
    page,
    `${box("chart", "margin:200px 0 1600px 300px")}`,
    `let count = 20;
const start = Date.now() - count * 1000;
const feed = () => charts.liveChart({
  label: "Requests",
  times: Array.from({ length: count }, (_, index) => start + index * 1000),
  values: Array.from({ length: count }, (_, index) => 100 + index),
  seconds: 15,
});
window.chart = charts.createChart(root("chart"), feed());
window.push = () => { count += 1; window.chart.update(feed()); };`,
  );
  const chart = page.locator("#chart");
  /** How many times the drawing changes in 400 ms. */
  const changes = () =>
    chart.evaluate(
      (root) =>
        new Promise<number>((resolve) => {
          let count = 0;
          const watch = new MutationObserver(() => {
            count += 1;
          });
          watch.observe(root, { subtree: true, attributes: true });
          setTimeout(() => {
            watch.disconnect();
            resolve(count);
          }, 400);
        }),
    );
  await expect.poll(changes).toBeGreaterThan(5);

  const area = await chart.boundingBox();
  if (!area) throw new Error("The chart has no box.");
  await page.mouse.move(area.x + 100, area.y + 60);
  await expect(chart.locator(".re-chart-tip")).toBeVisible();
  const cross = () =>
    chart
      .locator(".re-chart-cross")
      .evaluate((line) =>
        Number(line.getAttribute("d")?.match(/M([\d.]+)/)?.[1]),
      );
  // Two points are about 20 px apart, and the line stands at every pixel between them.
  for (let step = 0; step <= 25; step += 1) {
    await page.mouse.move(area.x + 100 + step, area.y + 60);
    expect(Math.abs((await cross()) - 100 - step)).toBeLessThan(0.6);
  }
  await expect.poll(changes).toBeGreaterThan(5);
  expect(Math.abs((await cross()) - 125)).toBeLessThan(0.6);

  await chart.press("ArrowLeft");
  const said = await chart.getAttribute("aria-valuetext");
  await page.evaluate("push()");
  expect(await changes()).toBe(0);
  await expect(chart).toHaveAttribute("aria-valuetext", said ?? "");
  await page.mouse.move(5, 5);
  await expect(chart.locator(".re-chart-live")).toHaveText("120");
  await expect.poll(changes).toBeGreaterThan(5);

  await page.evaluate("scrollTo(0, 1400)");
  await expect.poll(changes).toBe(0);
  await page.evaluate("scrollTo(0, 0)");
  await expect.poll(changes).toBeGreaterThan(5);
});
