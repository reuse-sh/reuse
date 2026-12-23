import { expect, test } from "@playwright/test";
import { mount } from "./harness";

test("a new press while the fill falls back takes the whole hold to fill", async ({
  page,
}) => {
  await mount(page, "<button>Delete</button>", ["interactions/styles.css"]);
  const { from, fills } = await page.evaluate(async () => {
    const { createHoldToConfirm } = await import(
      "/modules/interactions/index.js"
    );
    const button = document.querySelector("button") as HTMLButtonElement;
    createHoldToConfirm(button, { holdMs: 1000, onConfirm() {} });
    const fill = button.querySelector(".re-hold-fill") as HTMLElement;
    const filled = () => new DOMMatrix(getComputedStyle(fill).transform).a;
    const pointer = (type: string) =>
      button.dispatchEvent(
        new PointerEvent(type, { bubbles: true, isPrimary: true }),
      );
    filled();
    pointer("pointerdown");
    while (filled() < 0.4)
      await new Promise((resolve) => requestAnimationFrame(resolve));
    pointer("pointerup");
    const from = filled();
    pointer("pointerdown");
    const fills = fill
      .getAnimations()
      .map((animation) => animation.effect?.getComputedTiming().endTime);
    return { from, fills };
  });
  expect(from).toBeGreaterThan(0.3);
  expect(fills).toEqual([1000]);
});
