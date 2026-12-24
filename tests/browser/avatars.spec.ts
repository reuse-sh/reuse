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

test("an avatar moved to another group is cut around its new neighbor, until the groups go", async ({
  page,
}) => {
  await mount(
    page,
    `<style>p { width: 200px; height: 40px; }</style>
    <p id="to"><span></span></p><p id="from"><span></span><span></span></p>`,
    ["avatars/styles.css"],
  );
  const [clips, styles] = await page.evaluate(async () => {
    const { createAvatar, createAvatarGroup } = await import(
      "/modules/avatars/index.js"
    );
    const frames = async () => {
      for (let frame = 0; frame < 2; frame++)
        await new Promise((resolve) => requestAnimationFrame(resolve));
    };
    for (const root of document.querySelectorAll<HTMLElement>("p span"))
      createAvatar(root, {
        name: "Ada Lovelace",
        badge: { type: "dot", label: "Online" },
      });
    const to = document.getElementById("to") as HTMLElement;
    const from = document.getElementById("from") as HTMLElement;
    const groups = [createAvatarGroup(to), createAvatarGroup(from)];
    // The page nudges the new neighbor after the group has looked at it.
    new MutationObserver(() => {
      (to.lastElementChild as HTMLElement).style.translate = "8px";
    }).observe(to, { childList: true });
    const authored = from.firstElementChild?.getAttribute("style");
    await frames();
    const moved = from.firstElementChild as HTMLElement;
    to.prepend(moved);
    await frames();
    const { clipPath } = moved.style;
    groups[0].refresh();
    const fresh = moved.style.clipPath;
    for (const group of groups.reverse()) group.destroy();
    return [
      [clipPath, fresh],
      [moved.getAttribute("style"), authored],
    ];
  });
  expect(clips[0]).toContain("path(");
  expect(clips[0]).toBe(clips[1]);
  expect(styles[0]).toBe(styles[1]);
});

test("a badge the page moves on a window resize is cut where it lands", async ({
  page,
}) => {
  await mount(page, "<p><span></span></p><p><span></span></p>", [
    "avatars/styles.css",
  ]);
  await page.evaluate(async () => {
    const { createAvatar } = await import("/modules/avatars/index.js");
    const [first, second] = document.querySelectorAll<HTMLElement>("p > span");
    const badge = { type: "dot", label: "Online" } as const;
    createAvatar(first, { name: "Ada Lovelace", badge });
    // Chromium may send more than one resize event, so the first one's frame counts.
    window.addEventListener(
      "resize",
      () => {
        const dot = second.querySelector("[data-re-avatar-badge]");
        dot?.setAttribute("data-corner", "top-right");
        requestAnimationFrame(() => {
          const face = second.querySelector<HTMLElement>(
            "[data-re-avatar-face]",
          );
          document.body.dataset.clip = face?.style.clipPath;
        });
      },
      { once: true },
    );
    createAvatar(second, { name: "Jonas Weber", badge });
  });
  await page.setViewportSize({ width: 800, height: 700 });
  await expect(page.locator("body")).toHaveAttribute("data-clip", /path/);
  const [shown, expected] = await page.evaluate(async () => {
    const { createAvatar } = await import("/modules/avatars/index.js");
    const fresh = document.body.appendChild(document.createElement("span"));
    createAvatar(fresh, {
      name: "Jonas Weber",
      badge: { type: "dot", label: "Online", corner: "top-right" },
    });
    await Promise.resolve();
    return [
      document.body.dataset.clip,
      fresh.querySelector<HTMLElement>("[data-re-avatar-face]")?.style.clipPath,
    ];
  });
  expect(shown).toBe(expected);
});

test("avatars in a frame that navigated follow their badge after the old page's avatars go", async ({
  page,
}) => {
  await mount(page, "<iframe></iframe>", []);
  const [before, after] = await page.evaluate(async () => {
    const { enhanceAvatar } = await import("/modules/avatars/index.js");
    const frame = document.querySelector("iframe") as HTMLIFrameElement;
    const load = async () => {
      const loaded = new Promise((resolve) =>
        frame.addEventListener("load", resolve, { once: true }),
      );
      frame.srcdoc = `<span id="root" style="position:relative;display:block;width:40px;height:40px"><span data-re-avatar-face style="display:block;height:40px"></span><span data-re-avatar-badge style="position:absolute;right:0;bottom:0;width:10px;height:10px"></span></span>`;
      await loaded;
      return frame.contentDocument?.getElementById("root") as HTMLElement;
    };
    const old = enhanceAvatar(await load());
    const root = await load();
    enhanceAvatar(root);
    old.destroy();
    const frames = async () => {
      for (let count = 0; count < 3; count++)
        await new Promise((resolve) => requestAnimationFrame(resolve));
      return root.querySelector<HTMLElement>("[data-re-avatar-face]")?.style
        .clipPath;
    };
    const small = await frames();
    const badge = root.querySelector("[data-re-avatar-badge]") as HTMLElement;
    badge.style.width = badge.style.height = "20px";
    return [small, await frames()];
  });
  expect(before).toContain("A 7 7");
  expect(after).toContain("A 12 12");
});

test("a cutout written after its group was destroyed leaves nothing behind", async ({
  page,
}) => {
  await mount(page, "<p><x-face></x-face></p><p id='group'></p>", [
    "avatars/styles.css",
  ]);
  const clips = await page.evaluate(async () => {
    const { enhanceAvatar, createAvatarGroup } = await import(
      "/modules/avatars/index.js"
    );
    const group = document.getElementById("group") as HTMLElement;
    group.innerHTML =
      '<span class="re-avatar" data-re-avatar></span><span class="re-avatar" data-re-avatar></span>';
    let destroy = () => {};
    customElements.define(
      "x-face",
      class extends HTMLElement {
        static observedAttributes = ["style"];
        attributeChangedCallback() {
          destroy();
        }
      },
    );
    const root = document.querySelector("p") as HTMLElement;
    root.style.cssText = "position:relative;width:40px;height:40px";
    root.innerHTML =
      '<x-face data-re-avatar-face style="display:block;height:40px"></x-face><span data-re-avatar-badge style="position:absolute;right:0;bottom:0;width:10px;height:10px"></span>';
    enhanceAvatar(root);
    const controller = createAvatarGroup(group);
    destroy = controller.destroy;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return [...group.children].map((child) => child.getAttribute("style"));
  });
  expect(clips).toEqual([null, null]);
});
