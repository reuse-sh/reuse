import { expect, test } from "@playwright/test";
import { mount } from "./harness";

test("a layout mutation keeps the highlight on the selected row before the next paint", async ({
  page,
}) => {
  await mount(
    page,
    `<style>
      #root { height: 400px; width: 240px; }
      #spacer.expanded { height: 200px; }
      button { display: block; width: 120px; height: 32px; }
    </style>
    <div id="root"><div id="spacer"></div><button data-re-row data-current>One</button></div>`,
    ["interactions/styles.css"],
  );
  await page.addScriptTag({
    type: "module",
    content: `import { createMovingHighlight } from "@reuse-sh/interactions";
      createMovingHighlight(document.getElementById("root"), { mode: "selected" });`,
  });
  await expect(page.locator(".re-moving-highlight")).toHaveAttribute(
    "data-visible",
    "true",
  );
  const fill = await page.evaluate(async () => {
    const frame = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    await frame();
    document.getElementById("spacer")?.classList.add("expanded");
    await frame();
    const highlight = document.querySelector<HTMLElement>(
      ".re-moving-highlight",
    );
    return {
      visible: highlight?.dataset.visible,
      y: highlight?.style.translate,
    };
  });
  expect(fill).toEqual({ visible: "true", y: "0px 200px" });
});
