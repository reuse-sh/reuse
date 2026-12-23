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
      return own && chart ? Math.abs(own.y - chart.y) < 60 : false;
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
