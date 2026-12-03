import { describe, expect, it } from "vitest";

import {
  type Annotation,
  annotationAttributes,
  annotationMarkup,
  annotationNumbers,
  annotationsHtml,
  drawingPointers,
  layoutPointers,
  markerHtml,
  type PlacedPointer,
  type PointerSide,
  parseAnnotationBox,
  parseAnnotationLine,
  parseAnnotationPoint,
  pointerDrawing,
  readAnnotation,
} from "./model.js";

describe("stored annotations", () => {
  it("keeps points and areas on the image", () => {
    expect(parseAnnotationPoint("21.234 -5")).toEqual([21.2, 0]);
    expect(parseAnnotationPoint("120 40")).toEqual([100, 40]);
    expect(parseAnnotationPoint("20")).toBeNull();
    expect(parseAnnotationPoint("a b")).toBeNull();
    expect(parseAnnotationBox("90 95 30 20")).toEqual([90, 95, 10, 5]);
    expect(parseAnnotationBox("10 10 0 0")).toEqual([10, 10, 1, 1]);
    expect(parseAnnotationLine("-5 20 40.04 120")).toEqual([0, 20, 40, 100]);
    expect(parseAnnotationLine("10 10 10 10")).toBeNull();
  });

  it("reads each kind, and drops a pointer without a label", () => {
    expect(
      readAnnotation({ kind: "area", box: "1 2 3 4", label: "  Save " }),
    ).toEqual({ kind: "area", box: [1, 2, 3, 4], label: "Save" });
    expect(
      readAnnotation({ kind: "spotlight", box: "1 2 3 4", label: "x" }),
    ).toEqual({ kind: "spotlight", box: [1, 2, 3, 4] });
    expect(
      readAnnotation({
        kind: "marker",
        point: "5 6",
        html: "<b>Accent</b> paints the <span>header</span>",
      }),
    ).toEqual({
      kind: "marker",
      point: [5, 6],
      text: "<strong>Accent</strong> paints the header",
    });
    expect(
      readAnnotation({
        kind: "pointer",
        point: "5 6",
        label: "a",
        side: "top",
      }),
    ).toEqual({ kind: "pointer", point: [5, 6], label: "a", side: "top" });
    expect(
      readAnnotation({ kind: "pointer", point: "5 6", label: "a", side: "up" }),
    ).toMatchObject({ side: "auto" });
    expect(readAnnotation({ kind: "pointer", point: "5 6", label: "" })).toBe(
      null,
    );
    expect(readAnnotation({ kind: "pin", point: "5 6", label: "x" })).toBe(
      null,
    );
    expect(
      readAnnotation({ kind: "arrow", line: "1 2 30 40", label: "x" }),
    ).toEqual({ kind: "arrow", line: [1, 2, 30, 40] });
    expect(readAnnotation({ kind: "line", line: "1 2 30" })).toBeNull();
  });

  it("writes them back", () => {
    expect(
      annotationAttributes({ kind: "marker", point: [5, 6], text: "a" }),
    ).toEqual({ "data-kind": "marker", "data-point": "5 6" });
    expect(
      annotationAttributes({ kind: "area", box: [1, 2, 3.25, 4], label: "" }),
    ).toEqual({ "data-kind": "area", "data-box": "1 2 3.3 4" });
    expect(
      annotationsHtml([
        { kind: "pointer", point: [1, 2], label: "a & b", side: "bottom" },
        { kind: "marker", point: [5, 6], text: "<em>x</em>" },
        { kind: "spotlight", box: [1, 2, 3, 4] },
        { kind: "line", line: [1, 2, 3, 4] },
      ]),
    ).toBe(
      '<ol data-annotations><li data-kind="pointer" data-point="1 2" data-side="bottom">a &amp; b</li><li data-kind="marker" data-point="5 6"><em>x</em></li><li data-kind="spotlight" data-box="1 2 3 4"></li><li data-kind="line" data-line="1 2 3 4"></li></ol>',
    );
  });

  it("keeps only bold, italic and code in a marker's text", () => {
    expect(
      markerHtml(
        '<b class="x">Bold</b> &amp; <i>it</i><br><code>c</code> <a href="javascript:x">link</a> <script>1</script>',
      ),
    ).toBe("<strong>Bold</strong> &amp; <em>it</em> <code>c</code> link 1");
    // Unclosed tags close, stray closers go, empty tags go.
    expect(markerHtml("<strong>open <em>both</strong>")).toBe(
      "<strong>open <em>both</em></strong>",
    );
    expect(markerHtml("</em>text<strong> </strong>")).toBe("text");
    expect(markerHtml("&lt;img src=x onerror=1&gt;")).toBe(
      "&lt;img src=x onerror=1&gt;",
    );
  });

  it("numbers markers first, then pointers", () => {
    const annotations: Annotation[] = [
      { kind: "pointer", point: [10, 10], label: "P", side: "auto" },
      { kind: "area", box: [1, 1, 5, 5], label: "" },
      { kind: "marker", point: [20, 20], text: "M" },
    ];
    expect([...annotationNumbers(annotations)]).toEqual([
      [2, 1],
      [0, 2],
    ]);
  });
});

describe("layoutPointers", () => {
  const pointer = (
    x: number,
    y: number,
    label: string,
    side: PointerSide = "auto",
    index = 0,
  ): PlacedPointer => ({ index, point: [x, y], label, side });

  it("adds a margin only on the sides that have labels, in pixels", () => {
    const layout = layoutPointers([pointer(90, 40, "Live preview")], 1.6, 600);
    expect(layout?.image).toEqual({
      left: 0,
      top: 0,
      width: 600,
      height: 375,
    });
    expect(layout?.width).toBe(750);

    expect(layout?.labels[0]).toMatchObject({
      side: "right",
      x: 624,
      lines: ["Live preview"],
      point: [540, 150],
      path: "M540 150H618",
    });
  });

  it("keeps the labels' size and margins whatever the image's width", () => {
    const wide = layoutPointers([pointer(10, 40, "Greeting")], 2, 600);
    const narrow = layoutPointers([pointer(10, 40, "Greeting")], 2, 200);
    expect(narrow?.fontSize).toBe(wide?.fontSize);
    expect(narrow?.image.left).toBe(150);
    expect(wide?.image.left).toBe(150);
    expect(narrow?.labels[0]?.x).toBe(wide?.labels[0]?.x);
    expect(narrow?.labels[0]?.point).toEqual([170, 40]);
  });

  it("puts labels above and below the image, a row further out when they meet", () => {
    const layout = layoutPointers(
      [
        pointer(50, 10, "Above", "top", 0),
        pointer(52, 20, "Also above", "top", 1),
        pointer(20, 90, "Below", "bottom", 2),
      ],
      2,
      600,
    );
    const [first, second, below] = layout?.labels ?? [];
    expect(layout?.image).toEqual({
      left: 0,
      top: 74,
      width: 600,
      height: 300,
    });
    expect(layout?.height).toBe(421);

    expect(first).toMatchObject({
      side: "top",
      x: 300,
      top: 31,
      point: [300, 104],
      path: "M300 104V56",
    });
    expect(second?.top).toBe(4);
    expect(below).toMatchObject({
      side: "bottom",
      x: 120,
      top: 398,
      path: "M120 344V392",
    });
  });

  it("keeps labels on one side apart and in order, bending only near them", () => {
    const layout = layoutPointers(
      [
        pointer(10, 50, "Second", "auto", 0),
        pointer(20, 49, "First", "auto", 1),
      ],
      2,
      600,
    );
    const [second, first] = layout?.labels ?? [];
    expect(first?.top).toBeLessThan(second?.top ?? 0);
    expect((second?.top ?? 0) - (first?.top ?? 0)).toBeGreaterThanOrEqual(27);
    expect(second?.path).toBe("M210 150H142L132 174");
  });

  it("widens a side's margin to keep its labels on one line", () => {
    const layout = layoutPointers(
      [
        pointer(10, 20, "Gallery Item Categories", "right", 0),
        pointer(10, 60, "Title", "left", 1),
      ],
      2,
      600,
    );
    expect(layout?.labels[0]?.lines).toEqual(["Gallery Item Categories"]);
    expect(layout?.image.left).toBe(150);
    expect(layout?.width).toBe(150 + 600 + 212);

    const both = layoutPointers(
      [
        pointer(10, 20, "Open the gallery item categories", "left", 0),
        pointer(90, 20, "Choose which categories appear", "right", 1),
      ],
      2,
      600,
    );
    expect(both?.image.left).toBe(200);
    expect(both?.width).toBe(200 + 600 + 200);
  });

  it("wraps a label past the widest margin and grows the drawing below the image for it", () => {
    const labels = Array.from({ length: 12 }, (_, index) =>
      pointer(
        80,
        95,
        `A much longer label that runs past the margin ${index}`,
        "auto",
        index,
      ),
    );
    const layout = layoutPointers(labels, 4, 600);
    expect(layout?.width).toBe(600 + 248);
    expect(layout?.labels[0]?.lines).toEqual([
      "A much longer label that runs",
      "past the margin 0",
    ]);
    expect(layout?.height).toBeGreaterThan(layout?.image.height ?? 0);
  });

  it("lays nothing out without a pointer or a known ratio", () => {
    expect(layoutPointers([], 1.5)).toBeNull();
    expect(layoutPointers([pointer(10, 10, "a")], Number.NaN)).toBeNull();
  });

  it("keeps what a drawing was drawn from, to draw it again", () => {
    const pointers = [pointer(94, 40, 'Say "hi" & go', "top", 3)];
    const drawn = pointerDrawing(pointers, 1.6, 500);
    const source = /data-pointers="([^"]*)"/.exec(drawn?.drawing ?? "")?.[1];
    expect(
      drawingPointers(source?.replace(/&quot;/g, '"').replace(/&amp;/g, "&")),
    ).toEqual(pointers);
    expect(drawn?.drawing).toContain('data-ratio="1.6" data-width="500"');
    expect(drawingPointers("not json")).toEqual([]);
  });
});

describe("annotationMarkup", () => {
  const annotations: Annotation[] = [
    { kind: "area", box: [20, 30, 40, 5], label: "Greeting & name" },
    { kind: "spotlight", box: [90, 2, 9, 4] },
    { kind: "pointer", point: [94, 40], label: "Live preview", side: "auto" },
    {
      kind: "marker",
      point: [21, 21],
      text: "<strong>Accent</strong> &lt;b&gt;",
    },
    { kind: "marker", point: [60, 60], text: "" },
  ];

  it("draws areas, spotlights, markers, pointers and the list", () => {
    const markup = annotationMarkup(annotations, 1.6, {
      id: "annot-1",
      imageWidth: 500,
    });
    expect(markup.stageStyle).toBe(
      "--annot-left: 0px; --annot-right: 150px; --annot-top: 0px; --annot-bottom: 0px",
    );
    // A spotlight cuts the shade with corners in CSS pixels.
    expect(markup.overlay).toContain('<mask id="annot-1">');
    expect(markup.overlay).toContain(
      '<rect x="90%" y="2%" width="9%" height="4%" rx="6" fill="black"></rect>',
    );
    expect(markup.overlay).not.toContain('x="20%"');
    expect(markup.overlay).toContain(
      '<span data-annot-tag="">Greeting &amp; name</span>',
    );
    expect(markup.overlay).toContain(
      '<span data-annot-spotlight="" data-index="1" style="left: 90%; top: 2%; width: 9%; height: 4%"></span>',
    );
    expect(markup.overlay).toContain(
      '<span data-annot-marker="" data-index="3" style="left: 21%; top: 21%" aria-hidden="true">1</span>',
    );
    expect(markup.overlay).toContain(
      '<span data-annot-marker="" data-pointer="" data-index="2" style="left: 94%; top: 40%" aria-hidden="true">3</span>',
    );
    expect(markup.drawing).toContain('viewBox="0 0 650 312.5"');
    expect(markup.drawing).toContain(
      '<path data-annot-tip="" d="M470 120.5L474.5 125L470 129.5L465.5 125Z"></path>',
    );
    expect(markup.drawing).toContain(">Live preview</tspan>");
    // The marker with no text keeps its number and has no row.
    expect(markup.overlay).toContain(
      'data-index="4" style="left: 60%; top: 60%" aria-hidden="true">2</span>',
    );
    expect(markup.list).toBe(
      '<ol data-annot-list=""><li data-index="3" value="1"><span data-annot-text=""><strong>Accent</strong> &lt;b&gt;</span></li><li data-index="2" data-pointer="" value="3"><span data-annot-text="">Live preview</span></li></ol>',
    );
    expect(markup.hasPointerMarkersOnly).toBe(false);
  });

  it("draws arrows and lines turned to the image's ratio, over its areas", () => {
    const markup = annotationMarkup(
      [
        { kind: "area", box: [1, 1, 5, 5], label: "" },
        { kind: "line", line: [10, 50, 30, 50] },
        { kind: "arrow", line: [0, 0, 50, 100] },
      ],
      1.6,
      { id: "a" },
    );
    expect(markup.overlay).toContain(
      '<span data-annot-shape="line" data-index="1" data-line="10 50 30 50" style="left: 10%; top: 50%; width: 20%; --angle: 0deg" aria-hidden="true"></span>',
    );

    expect(markup.overlay).toContain(
      'data-line="0 0 50 100" style="left: 0%; top: 0%; width: 80%; --angle: 51.3deg"',
    );
    expect(markup.overlay.indexOf("data-annot-area")).toBeLessThan(
      markup.overlay.indexOf("data-annot-shape"),
    );
    expect(markup.list).toBe("");
  });

  it("shows pointers as markers when the image's proportions are unknown", () => {
    const markup = annotationMarkup(annotations, 0, { id: "a" });
    expect(markup.stageStyle).toBeNull();
    expect(markup.drawing).toBe("");
    expect(markup.hasPointerMarkersOnly).toBe(true);
  });
});
