import { expect, test } from "@playwright/test";
import { mount } from "./harness";

test("scaled badges, faces and overlaps keep their clearance inside a tilted container", async ({
  page,
}) => {
  await mount(
    page,
    `<div id="scene">
      <span id="badge-scale"></span>
      <span id="face-scale"></span>
      <span id="group"><span></span><span class="larger"></span></span>
    </div>
    <style>
      #badge-scale .re-avatar-badge { transform: translate(-50%, -50%) scale(1.25); }
      #face-scale .re-avatar-face, .larger { transform: scale(1.25); }
    </style>`,
    ["avatars/styles.css"],
  );
  await page.addScriptTag({
    type: "module",
    content: `import { createAvatar, createAvatarGroup } from "@reuse-sh/avatars";
      for (const avatar of document.querySelectorAll("#badge-scale, #face-scale")) {
        createAvatar(avatar, { name: "Ada Lovelace", badge: { type: "dot", label: "Online" } });
      }
      const group = document.querySelector("#group");
      for (const avatar of group.children) createAvatar(avatar, { name: "Jonas Weber" });
      createAvatarGroup(group);`,
  });
  const cutouts = page.locator(
    "#badge-scale .re-avatar-face, #face-scale .re-avatar-face, #group .re-avatar:first-child",
  );
  await expect(cutouts).toHaveCount(3);
  const paths = () =>
    cutouts.evaluateAll((elements) => elements.map((el) => el.style.clipPath));
  const upright = await paths();
  expect(upright[0]).toMatch(/A 8\.25 8\.25 0 0 1/);
  expect(upright[1]).toMatch(/A 6 6 0 0 1/);
  expect(upright[2]).toMatch(/A 27 27 0 0 1/);
  await page.locator("#scene").evaluate((element) => {
    element.style.transform = "rotate(5deg) scale(0.75)";
    window.dispatchEvent(new Event("resize"));
  });
  expect(await paths()).toEqual(upright);

  const larger = page.locator(".larger");
  await larger.evaluate((element) => {
    element.style.transform =
      "translate(calc(25% + 1px), 2px) rotate(20deg) scale(1.25)";
    window.dispatchEvent(new Event("resize"));
  });
  const composed = await paths();
  expect(composed[2]).toMatch(/A 34\.043 34\.043 0 0 1/);
  await larger.evaluate((element) => {
    element.style.transform = "none";
    element.style.translate = "calc(25% + 1px) 2px";
    element.style.rotate = "20deg";
    element.style.scale = "1.25";
    window.dispatchEvent(new Event("resize"));
  });
  expect(await paths()).toEqual(composed);
});

test("cuts every badge in a list before it first paints, without a layout per avatar", async ({
  page,
}) => {
  await mount(
    page,
    `<div id="list">${"<p><span></span></p>".repeat(50)}</div>`,
    ["avatars/styles.css"],
  );
  await page.evaluate(() => import("/modules/avatars/index.js"));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const layouts = async () =>
    (await cdp.send("Performance.getMetrics")).metrics.find(
      ({ name }) => name === "LayoutCount",
    )?.value ?? Number.NaN;
  const before = await layouts();
  const uncut = await page.evaluate(async () => {
    const { createAvatar } = await import("/modules/avatars/index.js");
    for (const root of document.querySelectorAll<HTMLElement>("#list span"))
      createAvatar(root, {
        name: "Ada Lovelace",
        badge: { type: "count", count: 3, label: "3 new" },
      });
    const faces = [
      ...document.querySelectorAll<HTMLElement>("[data-re-avatar-face]"),
    ];
    // An observer made after the avatars runs after theirs, still before the paint.
    return new Promise<number>((resolve) =>
      new ResizeObserver(() =>
        resolve(faces.filter((face) => !face.style.clipPath).length),
      ).observe(faces[0]),
    );
  });
  expect(uncut).toBe(0);
  expect((await layouts()) - before).toBeLessThan(10);
});

test("measures a hidden list together when it is shown", async ({ page }) => {
  await mount(
    page,
    `<div id="list" style="display:none">${`<p>${"<span></span>".repeat(3)}</p>`.repeat(30)}</div>`,
    ["avatars/styles.css"],
  );
  await page.evaluate(async () => {
    const { createAvatar, createAvatarGroup } = await import(
      "/modules/avatars/index.js"
    );
    for (const group of document.querySelectorAll<HTMLElement>("#list p")) {
      for (const root of group.querySelectorAll("span"))
        createAvatar(root, {
          name: "Ada Lovelace",
          badge: { type: "count", count: 3, label: "3 new" },
        });
      createAvatarGroup(group);
    }
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const layouts = async () =>
    (await cdp.send("Performance.getMetrics")).metrics.find(
      ({ name }) => name === "LayoutCount",
    )?.value ?? Number.NaN;
  const before = await layouts();
  const uncut = await page.evaluate(async () => {
    const list = document.getElementById("list") as HTMLElement;
    list.style.display = "";
    for (let frame = 0; frame < 2; frame++)
      await new Promise((resolve) => requestAnimationFrame(resolve));
    return [
      ...list.querySelectorAll<HTMLElement>(
        "[data-re-avatar-face], [data-re-avatar]:not(:last-child)",
      ),
    ].filter((element) => !element.style.clipPath).length;
  });
  expect(uncut).toBe(0);
  expect((await layouts()) - before).toBeLessThan(10);
});
