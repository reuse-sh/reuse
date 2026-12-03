// @vitest-environment jsdom

import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Annotation } from "./model.js";
import { AnnotationEditor } from "./react.js";

let container: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function pointer(target: EventTarget, type: string, clientX: number) {
  act(() => {
    target.dispatchEvent(
      new MouseEvent(type, { bubbles: true, button: 0, clientX, clientY: 30 }),
    );
  });
}

it("holds a pointer's margins still while it is dragged to the other side", () => {
  const initial: Annotation[] = [
    { kind: "pointer", point: [10, 20], label: "A", side: "auto" },
    { kind: "pointer", point: [90, 20], label: "B", side: "auto" },
    {
      kind: "pointer",
      point: [60, 60],
      label: "Gallery Item Categories",
      side: "auto",
    },
  ];
  function Host() {
    const [annotations, setAnnotations] = useState(initial);
    return createElement(AnnotationEditor, {
      src: "https://example.test/panel.png",
      alt: "Panel",
      width: 880,
      height: 440,
      annotations,
      onChange: setAnnotations,
    });
  }
  act(() => root.render(createElement(Host)));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 50 }),
  );
  const margins = () => {
    const stage = container.querySelector<HTMLElement>("[data-annot-stage]");
    return [
      stage?.style.getPropertyValue("--annot-left"),
      stage?.style.getPropertyValue("--annot-right"),
    ];
  };
  expect(margins()).toEqual(["150px", "212px"]);

  const handle = container.querySelector('[data-re-annotation-index="2"]');
  if (!handle) throw new Error("The pointer's handle is missing");
  pointer(handle, "pointerdown", 60);
  pointer(window, "pointermove", 55);
  pointer(window, "pointermove", 40);
  expect(margins()).toEqual(["150px", "212px"]);

  pointer(window, "pointerup", 40);
  expect(margins()).toEqual(["212px", "150px"]);
});

it("holds the margins it draws at rest for a label the parser trims", () => {
  const annotations: Annotation[] = [
    {
      kind: "pointer",
      point: [80, 40],
      label: "Choose the categories ",
      side: "auto",
    },
  ];
  act(() =>
    root.render(
      createElement(AnnotationEditor, {
        src: "https://example.test/panel.png",
        alt: "Panel",
        width: 880,
        height: 440,
        annotations,
        onChange: () => {},
      }),
    ),
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 50 }),
  );
  const right = () =>
    container
      .querySelector<HTMLElement>("[data-annot-stage]")
      ?.style.getPropertyValue("--annot-right");
  expect(right()).toBe("196px");
  const handle = container.querySelector('[data-re-annotation-index="0"]');
  if (!handle) throw new Error("The pointer's handle is missing");
  pointer(handle, "pointerdown", 80);
  pointer(window, "pointermove", 75);
  expect(right()).toBe("196px");
});
