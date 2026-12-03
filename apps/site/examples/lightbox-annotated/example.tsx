"use client";
import { type Annotation, renderAnnotations } from "@reuse-sh/annotations";
import { AnnotatedImage } from "@reuse-sh/annotations/react";
import type {
  LightboxContentContext,
  LightboxImageItem,
  LightboxSlot,
} from "@reuse-sh/lightbox";
import { useLightbox } from "@reuse-sh/lightbox/react";
import type { MouseEvent, ReactNode } from "react";
import "./mechanics.css";
import { type Photo, photo } from "@/lib/photos";

type Figure = { photo: Photo; notes: Annotation[]; caption: ReactNode };

const figures: Figure[] = [
  {
    photo: photo("reuse-settings-page"),
    notes: [
      {
        kind: "pointer",
        point: [19.5, 25.5],
        label: "Copy the setup",
        side: "left",
      },
      {
        kind: "pointer",
        point: [16, 52.6],
        label: "Rename it here",
        side: "left",
      },
      {
        kind: "pointer",
        point: [86.5, 62.3],
        label: "Invite people",
        side: "right",
      },
      {
        kind: "pointer",
        point: [81.7, 85.3],
        label: "Press and hold",
        side: "right",
      },
    ],
    caption: (
      <>
        The <strong>Workspace</strong> settings.{" "}
        <a href="/hold-to-confirm/examples/settings">Open the page</a>
      </>
    ),
  },
  {
    photo: photo("pink-summit"),
    notes: [
      {
        kind: "pointer",
        point: [50.3, 53.4],
        label: "Keep the ridge sharp",
        side: "right",
      },
      { kind: "pointer", point: [4, 62.8], label: "Soft peak", side: "left" },
      { kind: "area", box: [8, 72, 84, 20], label: "No banding" },
    ],
    caption: "A proof checked before printing.",
  },
];

// stage is the page's width with the labels' room, as the page laid the notes out.
type Item = LightboxImageItem & {
  notes: Annotation[];
  shownAt: number;
  stage: number;
};

let drawings = 0;

// The notes as the page draws them, at the page's size, scaled with the picture.
function drawNotes({ item, container }: LightboxContentContext<Item>) {
  const ratio = (item.width ?? 1) / (item.height ?? 1);
  const { stageStyle, overlay, drawing } = renderAnnotations(item.notes, {
    ratio,
    id: `annotated-lightbox-${++drawings}`,
    imageWidth: item.shownAt,
  });
  const layer = document.createElement("figure");
  layer.className = "re-annotated-layer";
  layer.setAttribute("data-re-annotations", "");
  layer.style.width = `${item.stage}px`;
  layer.innerHTML = `<div data-annot-stage style="${stageStyle ?? ""}"><div data-annot-media style="aspect-ratio: ${ratio}"><div data-annotation-overlay>${overlay}</div></div>${drawing}</div>`;
  const fit = () => {
    layer.style.scale = String(container.clientWidth / item.stage);
  };
  fit();
  container.append(layer);
  const observer = new ResizeObserver(fit);
  observer.observe(container);
  return () => {
    observer.disconnect();
    layer.remove();
  };
}

// Where the page shows numbered markers, the viewer lists what they say under the photo.
const noteList: LightboxSlot<Item> = ({ document }) => {
  const node = document.createElement("figure");
  node.className = "re-annotated-list";
  node.setAttribute("data-re-annotations", "");
  let shown: Item | undefined;
  return {
    node,
    update: ({ item }) => {
      if (item === shown) return;
      shown = item;
      const { list } =
        item && !item.margins
          ? renderAnnotations(item.notes, { ratio: 1, id: "annotated-list" })
          : { list: "" };
      node.innerHTML = list
        ? `<figure data-pointer-markers>${list}</figure>`
        : "";
    },
  };
};

// The share of the photo's width each side of the stage takes on the page.
function marginsOf(stage: HTMLElement, width: number) {
  const style = getComputedStyle(stage);
  const sides = ["top", "right", "bottom", "left"] as const;
  const [top, right, bottom, left] = sides.map(
    (side) =>
      Number.parseFloat(style.getPropertyValue(`padding-${side}`)) / width,
  );
  return top || right || bottom || left
    ? { top, right, bottom, left }
    : undefined;
}

export function Example() {
  const lightbox = useLightbox<Item>({
    className: "re-annotated-viewer",
    renderContent: drawNotes,
    slots: { footer: noteList },
  });
  const open = (event: MouseEvent<HTMLAnchorElement>, index: number) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    const article = event.currentTarget.closest("article");
    const shown = [...(article?.querySelectorAll("figure.re-annotated") ?? [])];
    lightbox.open(
      figures.flatMap(({ photo, notes }, at) => {
        const figure = shown[at];
        const stage = figure?.querySelector<HTMLElement>("[data-annot-stage]");
        const media = stage?.querySelector("[data-annot-media]");
        if (!stage || !media) return [];
        const caption = figure.querySelector(":scope > figcaption");
        return {
          src: photo.src,
          srcset: photo.srcSet,
          width: photo.width,
          height: photo.height,
          alt: photo.alt,
          caption: caption?.textContent ?? undefined,
          captionContent: caption
            ? () => {
                const nodes = document.createDocumentFragment();
                nodes.append(...caption.cloneNode(true).childNodes);
                return nodes;
              }
            : undefined,
          origin: stage,
          margins: marginsOf(stage, media.clientWidth),
          notes,
          shownAt: media.clientWidth,
          stage: stage.clientWidth,
        };
      }),
      index,
    );
  };
  return (
    <article className="w-full min-w-0 py-8 max-sm:py-5">
      <div className="px-8 max-sm:px-5">
        <p className="text-label text-subtle-foreground">Help · Workspace</p>
        <h2 className="mt-1.5 text-2xl leading-8 font-semibold tracking-tight text-balance">
          Set up your workspace
        </h2>
        <p className="mt-3 max-w-xl text-body leading-7 text-muted-foreground text-pretty">
          Every setting lives on one page. Open a screen to read its notes up
          close, then zoom in to check a detail.
        </p>
      </div>
      {figures.map((figure, index) => (
        <figure key={figure.photo.id} className="re-annotated mt-6">
          <a
            href={figure.photo.src}
            className="block cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            onClick={(event) => open(event, index)}
          >
            <AnnotatedImage
              className="re-annot"
              src={figure.photo.src}
              alt={figure.photo.alt}
              width={figure.photo.width}
              height={figure.photo.height}
              annotations={figure.notes}
            />
          </a>
          <figcaption className="mt-2 px-8 text-ui text-muted-foreground max-sm:px-5 [&_a]:underline [&_a]:underline-offset-2">
            {figure.caption}
          </figcaption>
        </figure>
      ))}
    </article>
  );
}
