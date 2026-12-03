import type { UsageRecipe } from "./usage-types.js";

export const mediaUsage: Readonly<Record<string, UsageRecipe>> = {
  "lightbox/getting-started": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once in your main CSS: base.css holds the layout and theme.css the default theme. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "lightbox-getting-started-package-styles",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Keep a real image link as the trigger, then open its full-size image through useLightbox. The origin image gives the opening and closing transition its actual crop.",
          },
          {
            kind: "code",
            id: "lightbox-getting-started-react",
            language: "tsx",
            code: `"use client";

import { useLightbox } from "@reuse-sh/lightbox/react";

export function Gallery() {
  const lightbox = useLightbox({});
  return (
    <a href="/images/print-large.jpg" onClick={(event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lightbox.open([{
        src: event.currentTarget.href,
        alt: "Marble print",
        origin: event.currentTarget.querySelector("img"),
      }]);
    }}>
      <img src="/images/print.jpg" alt="Marble print" width="640" height="480" />
    </a>
  );
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Links still open the image without JavaScript. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile. The React hook closes its viewer at once and frees it on unmount or when Activity hides it, and opens the same viewer again when Activity shows it.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Keep a real image link as the trigger, then enhance the gallery with bindLightboxGallery. The origin image gives the opening and closing transition its actual crop.",
          },
          {
            kind: "code",
            id: "lightbox-getting-started-markup",
            language: "html",
            code: `<div id="gallery">
  <a href="/images/print-large.jpg">
    <img data-lightbox-src="/images/print-large.jpg" src="/images/print.jpg" alt="Marble print" width="640" height="480" />
  </a>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once: base.css holds the layout and theme.css the default theme. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "lightbox-getting-started-css",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the lightbox and the unbind function for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "lightbox-getting-started-initialize",
            language: "javascript",
            code: `import { bindLightboxGallery, createLightbox } from "@reuse-sh/lightbox";

const lightbox = createLightbox();
const unbind = bindLightboxGallery(document.querySelector("#gallery"), lightbox);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Links still open the image without JavaScript. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "lightbox-getting-started-cleanup",
            language: "javascript",
            code: `unbind();
lightbox.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "lightbox/examples/product": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once in your main CSS: base.css holds the layout and theme.css the default theme. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "lightbox-examples-product-package-styles",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Put the product hero and its detail images in one gallery. A click opens that image, and thumbnails let people inspect each view without leaving the viewer.",
          },
          {
            kind: "code",
            id: "lightbox-examples-product-react",
            language: "tsx",
            code: `"use client";

import { bindLightboxGallery } from "@reuse-sh/lightbox";
import { useLightbox } from "@reuse-sh/lightbox/react";
import { useEffect, useRef } from "react";

export function ProductGallery() {
  const gallery = useRef<HTMLDivElement>(null);
  const lightbox = useLightbox({ thumbnails: "bottom" });
  useEffect(() => {
    if (gallery.current) return bindLightboxGallery(gallery.current, lightbox);
  }, [lightbox]);
  return (
    <div ref={gallery}>
      <a href="/images/print-large.jpg"><img src="/images/print.jpg" alt="Whole print" width="320" height="240" /></a>
      <a href="/images/detail-large.jpg"><img src="/images/detail.jpg" alt="Paper detail" width="320" height="240" /></a>
    </div>
  );
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Keep image dimensions and alt text with each asset. The binding collects the gallery's images in DOM order. Links still open the image without JavaScript. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile. The React hook closes its viewer at once and frees it on unmount or when Activity hides it, and opens the same viewer again when Activity shows it.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Put the product hero and its detail images in one gallery. A click opens that image, and thumbnails let people inspect each view without leaving the viewer.",
          },
          {
            kind: "code",
            id: "lightbox-examples-product-markup",
            language: "html",
            code: `<div id="gallery">
  <a href="/images/print-large.jpg"><img data-lightbox-src="/images/print-large.jpg" src="/images/print.jpg" alt="Whole print" width="320" height="240" /></a>
  <a href="/images/detail-large.jpg"><img data-lightbox-src="/images/detail-large.jpg" src="/images/detail.jpg" alt="Paper detail" width="320" height="240" /></a>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once: base.css holds the layout and theme.css the default theme. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "lightbox-examples-product-css",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the lightbox and the unbind function for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "lightbox-examples-product-initialize",
            language: "javascript",
            code: `import { bindLightboxGallery, createLightbox } from "@reuse-sh/lightbox";

const lightbox = createLightbox({ thumbnails: "bottom" });
const unbind = bindLightboxGallery(document.querySelector("#gallery"), lightbox);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Keep image dimensions and alt text with each asset. The binding collects the gallery's images in DOM order. Links still open the image without JavaScript. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "lightbox-examples-product-cleanup",
            language: "javascript",
            code: `unbind();
lightbox.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "lightbox/examples/chat": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once in your main CSS: base.css holds the layout and theme.css the default theme. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "lightbox-examples-chat-package-styles",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Give each message's photos their own data-lightbox-group, so next and previous stay inside that message. One binding on the thread serves every message.",
          },
          {
            kind: "code",
            id: "lightbox-examples-chat-react",
            language: "tsx",
            code: `"use client";

import { bindLightboxGallery } from "@reuse-sh/lightbox";
import { useLightbox } from "@reuse-sh/lightbox/react";
import { useEffect, useRef } from "react";

export function Thread() {
  const thread = useRef<HTMLDivElement>(null);
  const lightbox = useLightbox({ thumbnails: "bottom" });
  useEffect(() => {
    if (thread.current) return bindLightboxGallery(thread.current, lightbox);
  }, [lightbox]);
  return (
    <div ref={thread}>
      <p>Here is the print proof.</p>
      <div data-lightbox-group="proofs">
        <a href="/images/proof.jpg"><img src="/images/proof.jpg" alt="Print proof" width="160" height="120" /></a>
        <a href="/images/detail.jpg"><img src="/images/detail.jpg" alt="Paper detail" width="160" height="120" /></a>
      </div>
      <div data-lightbox-group="reply">
        <a href="/images/framed.jpg"><img src="/images/framed.jpg" alt="Framed print" width="160" height="120" /></a>
      </div>
    </div>
  );
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The binding reads the links when one is clicked, so a message added later needs no new binding. Links still open the image without JavaScript. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile. The React hook closes its viewer at once and frees it on unmount or when Activity hides it, and opens the same viewer again when Activity shows it.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Give each message's photos their own data-lightbox-group, so next and previous stay inside that message. One binding on the thread serves every message.",
          },
          {
            kind: "code",
            id: "lightbox-examples-chat-markup",
            language: "html",
            code: `<div id="thread">
  <p>Here is the print proof.</p>
  <div data-lightbox-group="proofs">
    <a href="/images/proof.jpg"><img src="/images/proof.jpg" alt="Print proof" width="160" height="120" /></a>
    <a href="/images/detail.jpg"><img src="/images/detail.jpg" alt="Paper detail" width="160" height="120" /></a>
  </div>
  <div data-lightbox-group="reply">
    <a href="/images/framed.jpg"><img src="/images/framed.jpg" alt="Framed print" width="160" height="120" /></a>
  </div>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once: base.css holds the layout and theme.css the default theme. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "lightbox-examples-chat-css",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the lightbox and the unbind function for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "lightbox-examples-chat-initialize",
            language: "javascript",
            code: `import { bindLightboxGallery, createLightbox } from "@reuse-sh/lightbox";

const lightbox = createLightbox({ thumbnails: "bottom" });
const unbind = bindLightboxGallery(document.querySelector("#thread"), lightbox);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The binding reads the links when one is clicked, so a message added later needs no new binding. Links still open the image without JavaScript. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "lightbox-examples-chat-cleanup",
            language: "javascript",
            code: `unbind();
lightbox.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "lightbox/examples/journal": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once in your main CSS: base.css holds the layout and theme.css the default theme. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "lightbox-examples-journal-package-styles",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Bind the article's photos as one sequence, in reading order, with thumbnails to jump between them. The viewer keeps its default gestures: a click on the photo zooms it and a click beside it closes. On a phone a tap shows or hides the controls and a double tap zooms.",
          },
          {
            kind: "code",
            id: "lightbox-examples-journal-react",
            language: "tsx",
            code: `"use client";

import { bindLightboxGallery } from "@reuse-sh/lightbox";
import { useLightbox } from "@reuse-sh/lightbox/react";
import { useEffect, useRef } from "react";

export function Journal() {
  const article = useRef<HTMLElement>(null);
  const lightbox = useLightbox({ thumbnails: "bottom" });
  useEffect(() => {
    if (article.current) return bindLightboxGallery(article.current, lightbox);
  }, [lightbox]);
  return (
    <article ref={article}>
      <a href="/images/sea-large.jpg"><img src="/images/sea.jpg" alt="A calm sea" width="640" height="320" /></a>
      <p>Every print in this series starts as a walk and a single frame.</p>
      <a href="/images/snow-large.jpg"><img src="/images/snow.jpg" alt="A walk across snow" width="320" height="400" /></a>
    </article>
  );
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "A cropped article thumbnail does not constrain the full-size viewer image. Give captions with a figcaption or the image's data-lightbox-caption attribute, and keep nearby article text outside the gallery root if it contains unrelated images. Links still open the image without JavaScript. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile. The React hook closes its viewer at once and frees it on unmount or when Activity hides it, and opens the same viewer again when Activity shows it.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Bind the article's photos as one sequence, in reading order, with thumbnails to jump between them. The viewer keeps its default gestures: a click on the photo zooms it and a click beside it closes. On a phone a tap shows or hides the controls and a double tap zooms.",
          },
          {
            kind: "code",
            id: "lightbox-examples-journal-markup",
            language: "html",
            code: `<div id="gallery">
  <a href="/images/sea-large.jpg"><img src="/images/sea.jpg" alt="A calm sea" width="640" height="320" /></a>
  <p>Every print in this series starts as a walk and a single frame.</p>
  <a href="/images/snow-large.jpg"><img src="/images/snow.jpg" alt="A walk across snow" width="320" height="400" /></a>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once: base.css holds the layout and theme.css the default theme. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "lightbox-examples-journal-css",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the lightbox and the unbind function for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "lightbox-examples-journal-initialize",
            language: "javascript",
            code: `import { bindLightboxGallery, createLightbox } from "@reuse-sh/lightbox";

const lightbox = createLightbox({ thumbnails: "bottom" });
const unbind = bindLightboxGallery(document.querySelector("#gallery"), lightbox);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "A cropped article thumbnail does not constrain the full-size viewer image. Give captions with a figcaption or the image's data-lightbox-caption attribute, and keep nearby article text outside the gallery root if it contains unrelated images. Links still open the image without JavaScript. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "lightbox-examples-journal-cleanup",
            language: "javascript",
            code: `unbind();
lightbox.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "lightbox/examples/annotated": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Install @reuse-sh/annotations beside the lightbox. Import the stylesheets once in your main CSS, and give the layer that carries the notes in the viewer its place over the picture. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "lightbox-examples-annotated-package-styles",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);
@import "@reuse-sh/annotations/styles.css" layer(components);

.annotated-layer {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
  pointer-events: none;
}`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Open the screenshot with margins, the room its pointer labels take on the page as shares of its width, read from the stage's padding, so the photo and its labels fit, zoom and fly as one picture. Open it from the annotated stage, labels included, and let renderContent draw the notes at the page's size, scaled with the picture.",
          },
          {
            kind: "code",
            id: "lightbox-examples-annotated-react",
            language: "tsx",
            code: `"use client";

import { type Annotation, renderAnnotations } from "@reuse-sh/annotations";
import { AnnotatedImage } from "@reuse-sh/annotations/react";
import type { LightboxContentContext, LightboxImageItem } from "@reuse-sh/lightbox";
import { useLightbox } from "@reuse-sh/lightbox/react";

type Item = LightboxImageItem & { notes: Annotation[]; drawnAt: number; stage: number };

const ratio = 1280 / 1005;
const notes: Annotation[] = [
  { kind: "pointer", point: [16, 52], label: "Rename it here", side: "left" },
  { kind: "pointer", point: [82, 85], label: "Press and hold", side: "right" },
];

function drawNotes({ item, container }: LightboxContentContext<Item>) {
  const { stageStyle, overlay, drawing } = renderAnnotations(item.notes, {
    ratio,
    id: "settings-notes-viewer",
    imageWidth: item.drawnAt,
  });
  const layer = document.createElement("figure");
  layer.className = "annotated-layer";
  layer.setAttribute("data-re-annotations", "");
  layer.style.width = \`\${item.stage}px\`;
  layer.innerHTML = \`<div data-annot-stage style="\${stageStyle ?? ""}"><div data-annot-media style="aspect-ratio: \${ratio}"><div data-annotation-overlay>\${overlay}</div></div>\${drawing}</div>\`;
  container.append(layer);
  const observer = new ResizeObserver(() => {
    layer.style.scale = String(container.clientWidth / layer.offsetWidth);
  });
  observer.observe(container);
  return () => {
    observer.disconnect();
    layer.remove();
  };
}

export function SettingsScreenshot() {
  const lightbox = useLightbox<Item>({ renderContent: drawNotes });
  return (
    <a href="/images/settings-large.png" onClick={(event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const stage = event.currentTarget.querySelector<HTMLElement>("[data-annot-stage]");
      const width = event.currentTarget.querySelector("[data-annot-media]")?.clientWidth || 640;
      const style = stage ? getComputedStyle(stage) : null;
      const share = (side: string) => Number.parseFloat(style?.getPropertyValue(\`padding-\${side}\`) || "0") / width;
      lightbox.open([{
        src: event.currentTarget.href,
        width: 1280,
        height: 1005,
        alt: "The workspace settings page",
        origin: stage,
        margins: { top: share("top"), right: share("right"), bottom: share("bottom"), left: share("left") },
        notes,
        drawnAt: width,
        stage: stage?.clientWidth ?? width,
      }]);
    }}>
      <AnnotatedImage src="/images/settings.png" alt="The workspace settings page" width={1280} height={1005} annotations={notes} />
    </a>
  );
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Lay the notes out at the width the page shows the image, so the viewer's first frame matches the page and the labels only grow with the picture. A page too narrow for the labels shows numbered markers and no padding, and the viewer then shows the same markers; list their notes in a footer slot, whose height the photo leaves room for. The close lands a copy of the frame beside the tile, so style the notes without the dialog as their ancestor. A figcaption with a link or bold text reaches the viewer through captionContent, and caption keeps its text for the announcement. Links still open the image without JavaScript.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Keep a real image link around the annotated image. Its notes live in a list the annotations package reads.",
          },
          {
            kind: "code",
            id: "lightbox-examples-annotated-markup",
            language: "html",
            code: `<a id="settings" href="/images/settings-large.png">
  <img src="/images/settings.png" alt="The workspace settings page" width="1280" height="1005" />
  <ol data-annotations>
    <li data-kind="pointer" data-point="16 52" data-side="left">Rename it here</li>
    <li data-kind="pointer" data-point="82 85" data-side="right">Press and hold</li>
  </ol>
</a>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the stylesheets once, and give the layer that carries the notes in the viewer its place over the picture.",
          },
          {
            kind: "code",
            id: "lightbox-examples-annotated-css",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";
@import "@reuse-sh/annotations/styles.css";

.annotated-layer {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
  pointer-events: none;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. The photo opens with margins, the room its labels take on the page as shares of its width, read from the stage's padding, and renderContent draws the notes at the page's size, scaled with the picture.",
          },
          {
            kind: "code",
            id: "lightbox-examples-annotated-initialize",
            language: "javascript",
            code: `import { annotationsFromHtml, createAnnotatedImage, renderAnnotations } from "@reuse-sh/annotations";
import { createLightbox } from "@reuse-sh/lightbox";

const link = document.querySelector("#settings");
const notes = annotationsFromHtml(link);
const ratio = 1280 / 1005;
const image = createAnnotatedImage(link, { src: "/images/settings.png", alt: "The workspace settings page", width: 1280, height: 1005, annotations: notes });

const lightbox = createLightbox({
  renderContent: ({ item, container }) => {
    const { stageStyle, overlay, drawing } = renderAnnotations(notes, { ratio, id: "settings-notes-viewer", imageWidth: item.drawnAt });
    const layer = document.createElement("figure");
    layer.className = "annotated-layer";
    layer.setAttribute("data-re-annotations", "");
    layer.style.width = \`\${item.stage}px\`;
    layer.innerHTML = \`<div data-annot-stage style="\${stageStyle ?? ""}"><div data-annot-media style="aspect-ratio: \${ratio}"><div data-annotation-overlay>\${overlay}</div></div>\${drawing}</div>\`;
    container.append(layer);
    const observer = new ResizeObserver(() => {
      layer.style.scale = String(container.clientWidth / layer.offsetWidth);
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      layer.remove();
    };
  },
});

const open = (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const stage = link.querySelector("[data-annot-stage]");
  const width = link.querySelector("[data-annot-media]").clientWidth;
  const style = getComputedStyle(stage);
  const share = (side) => Number.parseFloat(style.getPropertyValue(\`padding-\${side}\`)) / width;
  lightbox.open([{
    src: link.href,
    width: 1280,
    height: 1005,
    alt: "The workspace settings page",
    origin: stage,
    margins: { top: share("top"), right: share("right"), bottom: share("bottom"), left: share("left") },
    drawnAt: width,
    stage: stage.clientWidth,
  }]);
};
link.addEventListener("click", open);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Lay the notes out at the width the page shows the image, so the viewer's first frame matches the page and the labels only grow with the picture. The close lands a copy of the frame beside the tile, so style the notes without the dialog as their ancestor. Links still open the image without JavaScript.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "lightbox-examples-annotated-cleanup",
            language: "javascript",
            code: `link.removeEventListener("click", open);
lightbox.destroy();
image.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "lightbox/examples/carousel": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Install @reuse-sh/carousel beside the lightbox. Import the package stylesheets once in your main CSS: the carousel's styles.css, then the lightbox's base.css for the layout and theme.css for the default theme. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "lightbox-examples-carousel-package-styles",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css" layer(components);
@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Each slide opens the viewer at its own index. connectCarousel moves the strip to the photo the viewer settles on and holds its autoplay while the viewer is open, so the close flies back into a tile that is already in view. Each item's origin is a function that returns its tile.",
          },
          {
            kind: "code",
            id: "lightbox-examples-carousel-react",
            language: "tsx",
            code: `"use client";

import { useCarousel } from "@reuse-sh/carousel/react";
import { connectCarousel } from "@reuse-sh/lightbox/carousel";
import { useLightbox } from "@reuse-sh/lightbox/react";
import { useEffect, useRef } from "react";

const photos = [
  { src: "/photos/coast.jpg", alt: "Coast at noon", width: 1600, height: 1200 },
  { src: "/photos/dunes.jpg", alt: "Dunes after rain", width: 1600, height: 1200 },
  { src: "/photos/harbor.jpg", alt: "Harbor at dusk", width: 1600, height: 1200 },
];

export function PhotoStrip() {
  const images = useRef<(HTMLImageElement | null)[]>([]);
  const lightbox = useLightbox();
  const items = photos.map((photo, index) => ({ ...photo, origin: () => images.current[index] ?? null }));
  const { ref, carousel } = useCarousel();
  useEffect(() => {
    if (carousel) return connectCarousel(lightbox, carousel);
  }, [lightbox, carousel]);
  return <div ref={ref} className="re-carousel" aria-label="Photos">
    {photos.map((photo, index) => (
      <button key={photo.src} type="button" className="re-carousel__slide basis-1/2" onClick={() => lightbox.open(items, index)}>
        <img ref={(image) => { images.current[index] = image; }} src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} />
      </button>
    ))}
  </div>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Pass slideOf to connectCarousel when the strip holds a different number of slides than the viewer holds photos, such as one slide per pair. The carousel suppresses the click that ends a mouse drag, so dragging the strip does not open the viewer. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's slide. The React hooks destroy their controllers on unmount, and connectCarousel's return value disconnects the two.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Each slide is a link to its photo, so it still opens without JavaScript. The gallery binding opens the slides as one set and connectCarousel keeps the strip on the photo the viewer shows.",
          },
          {
            kind: "code",
            id: "lightbox-examples-carousel-markup",
            language: "html",
            code: `<div id="photos" class="re-carousel" tabindex="0" aria-label="Photos">
  <a class="re-carousel__slide" href="/photos/coast.jpg"><img src="/photos/coast.jpg" alt="Coast at noon" width="1600" height="1200" /></a>
  <a class="re-carousel__slide" href="/photos/dunes.jpg"><img src="/photos/dunes.jpg" alt="Dunes after rain" width="1600" height="1200" /></a>
  <a class="re-carousel__slide" href="/photos/harbor.jpg"><img src="/photos/harbor.jpg" alt="Harbor at dusk" width="1600" height="1200" /></a>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Install @reuse-sh/carousel beside the lightbox. Import the package stylesheets once: the carousel's styles.css, then the lightbox's base.css for the layout and theme.css for the default theme. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "lightbox-examples-carousel-css",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css";
@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";

#photos { --re-carousel-slide-width: 45%; }
#photos img { display: block; width: 100%; height: auto; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the controllers and the unbind function for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "lightbox-examples-carousel-initialize",
            language: "javascript",
            code: `import { createCarousel } from "@reuse-sh/carousel";
import { bindLightboxGallery, createLightbox } from "@reuse-sh/lightbox";
import { connectCarousel } from "@reuse-sh/lightbox/carousel";

const strip = document.querySelector("#photos");
const carousel = createCarousel(strip);
const lightbox = createLightbox();
const unbind = bindLightboxGallery(strip, lightbox);
const disconnect = connectCarousel(lightbox, carousel);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Pass slideOf to connectCarousel when the strip holds a different number of slides than the viewer holds photos. The carousel suppresses the click that ends a mouse drag, so dragging the strip does not open the viewer. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's slide.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting other controllers on the same element.",
          },
          {
            kind: "code",
            id: "lightbox-examples-carousel-cleanup",
            language: "javascript",
            code: `disconnect();
unbind();
lightbox.destroy();
carousel.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "lightbox/examples/album": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once in your main CSS: base.css holds the layout and theme.css the default theme. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "lightbox-examples-album-package-styles",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "One viewer opens every photo in the conversation as one sequence. An album shows its first four photos and puts the count of the rest on the fourth tile. Each photo's origin is a function that returns that tile for every photo it stands for, so a close on a photo without a tile shrinks into it.",
          },
          {
            kind: "code",
            id: "lightbox-examples-album-react",
            language: "tsx",
            code: `"use client";

import { useLightbox } from "@reuse-sh/lightbox/react";
import { useRef } from "react";

type Photo = { src: string; alt: string };
type Message = { id: string; text?: string; photos: Photo[] };
const shown = 4;

export function Conversation({ messages }: { messages: Message[] }) {
  const photos = messages.flatMap((message) => message.photos);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const lightbox = useLightbox();
  const items = photos.map((photo, index) => ({ ...photo, origin: () => tiles.current[index] ?? null }));
  let start = 0;
  return <div>{messages.map((message) => {
    const first = start;
    start += message.photos.length;
    const hidden = message.photos.length - shown;
    return <article key={message.id}>
      {message.text ? <p>{message.text}</p> : null}
      <div className={message.photos.length > 1 ? "grid grid-cols-2 gap-1" : "grid"}>
        {message.photos.slice(0, shown).map((photo, index) => (
          <button key={photo.src} type="button" className="relative" ref={(tile) => {
            const last = index === shown - 1 ? message.photos.length : index + 1;
            for (let at = index; at < last; at++) tiles.current[first + at] = tile;
          }} onClick={() => lightbox.open(items, first + index)}>
            <img src={photo.src} alt={photo.alt} width="160" height="160" />
            {index === shown - 1 && hidden > 0 ? <span className="absolute inset-0 grid place-items-center">+{hidden}</span> : null}
          </button>
        ))}
      </div>
    </article>;
  })}</div>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "While the viewer shows a photo, its tile is hidden, so the +3 tile stays hidden for each of the three photos it stands for. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile. The React hook closes its viewer at once and frees it on unmount or when Activity hides it, and opens the same viewer again when Activity shows it.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Every photo in the conversation is a link to its file. The photos an album does not show are hidden links after its fourth tile, which carries the count of the rest.",
          },
          {
            kind: "code",
            id: "lightbox-examples-album-markup",
            language: "html",
            code: `<div id="conversation">
  <article>
    <p>The view from the cliff</p>
    <a href="/photos/cliff.jpg"><img src="/photos/cliff.jpg" alt="Cliff at dawn" width="320" height="180" /></a>
  </article>
  <article class="album">
    <p>And the whole roll from the beach</p>
    <a href="/photos/beach-1.jpg"><img src="/photos/beach-1.jpg" alt="Beach, photo 1" width="160" height="160" /></a>
    <a href="/photos/beach-2.jpg"><img src="/photos/beach-2.jpg" alt="Beach, photo 2" width="160" height="160" /></a>
    <a href="/photos/beach-3.jpg"><img src="/photos/beach-3.jpg" alt="Beach, photo 3" width="160" height="160" /></a>
    <a href="/photos/beach-4.jpg"><img src="/photos/beach-4.jpg" alt="Beach, photo 4" width="160" height="160" /><span>+3</span></a>
    <a href="/photos/beach-5.jpg" hidden><img src="/photos/beach-5.jpg" alt="Beach, photo 5" loading="lazy" /></a>
    <a href="/photos/beach-6.jpg" hidden><img src="/photos/beach-6.jpg" alt="Beach, photo 6" loading="lazy" /></a>
    <a href="/photos/beach-7.jpg" hidden><img src="/photos/beach-7.jpg" alt="Beach, photo 7" loading="lazy" /></a>
  </article>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once: base.css holds the layout and theme.css the default theme. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "lightbox-examples-album-css",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";

.album { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
.album p { grid-column: 1 / -1; }
.album a { position: relative; }
.album span { position: absolute; inset: 0; display: grid; place-items: center; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. A hidden link takes the visible tile before it as its origin, so the close lands on the +3 tile.",
          },
          {
            kind: "code",
            id: "lightbox-examples-album-initialize",
            language: "javascript",
            code: `import { createLightbox } from "@reuse-sh/lightbox";

const conversation = document.querySelector("#conversation");
const links = [...conversation.querySelectorAll("a[href]")];
let tile = null;
const tiles = links.map((link) => (tile = link.hidden ? tile : link));
const items = links.map((link, index) => ({ src: link.href, alt: link.querySelector("img").alt, origin: tiles[index] }));
const lightbox = createLightbox();
const onClick = (event) => {
  const link = event.target.closest("a[href]");
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  lightbox.open(items, links.indexOf(link));
};
conversation.addEventListener("click", onClick);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Links still open the photo without JavaScript. While the viewer shows a photo, its tile is hidden, so the +3 tile stays hidden for each of the three photos it stands for. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's tile.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "lightbox-examples-album-cleanup",
            language: "javascript",
            code: `conversation.removeEventListener("click", onClick);
lightbox.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "lightbox/guides/media": {
    react: [
      {
        title: "Supported media",
        blocks: [
          {
            kind: "prose",
            text: "Lightbox renders image URLs through the browser image element. JPEG, PNG, SVG and other formats work when the browser can decode them. Video, YouTube, Vimeo and iframe players are outside this image viewer.",
          },
        ],
      },
      {
        title: "Image metadata",
        blocks: [
          {
            kind: "prose",
            text: "`src` is the full-size image URL. `previewSrc` is an optional smaller image shown while that asset loads, when the origin thumbnail has not loaded. `width` and `height` describe the full-size asset, not the thumbnail crop; omit unknown dimensions so the viewer can learn them after loading.",
          },
          {
            kind: "prose",
            text: "Use `alt` for the image description and `caption` for additional visible text. `origin` is the thumbnail element used for the opening and closing crop animation; it is not the full-size image source.",
          },
        ],
      },
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheets once in your main CSS: base.css holds the layout and theme.css the default theme. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "lightbox-guides-media-package-styles",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Full-size images and previews",
        blocks: [
          {
            kind: "prose",
            text: "Open the full-size asset and pass the displayed thumbnail as `origin`. The link remains useful without JavaScript.",
          },
          {
            kind: "code",
            id: "lightbox-guides-media-react",
            language: "tsx",
            code: `"use client";

import { useLightbox } from "@reuse-sh/lightbox/react";

export function ImageLink() {
  const lightbox = useLightbox();
  return (
    <a
      href="/images/print-large.jpg"
      onClick={(event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        lightbox.open([{
          src: event.currentTarget.href,
          previewSrc: "/images/print.jpg",
          width: 2400,
          height: 1800,
          alt: "Blue marble print",
          caption: "Archival pigment on paper",
          origin: event.currentTarget.querySelector("img"),
        }]);
      }}
    >
      <img src="/images/print.jpg" alt="Blue marble print" width="640" height="480" />
    </a>
  );
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Thumbnail strip",
        blocks: [
          {
            kind: "prose",
            text: 'Set `thumbnails: "bottom"` to show the strip, or `"side"` for a column at the end edge. Each item uses `thumbnailSrc`, then `previewSrc`. Without either, its button shows the image number instead of downloading the full-size asset as a thumbnail. In the strip, an item with `width` and `height` gets a thumbnail in its own proportions; an item without them gets a square. A ring stays in the middle of the strip, and dragging or swiping the strip opens each photo as its thumbnail passes under the ring.',
          },
        ],
      },
      {
        title: "Loading and failure",
        blocks: [
          {
            kind: "prose",
            text: "A successful image load and decode replaces the preview with `src`. If the full-size image fails, the viewer shows “Image could not be loaded.” with a “Try again” button over the preview. Navigation and closing remain available.",
          },
          {
            kind: "prose",
            text: "`preload` controls neighboring images. It defaults to one neighbor on each side. Choose zero, one or two neighboring images per side. The current image is always included. Keep the full-size URL on the anchor so ordinary navigation and modified clicks still work.",
          },
        ],
      },
      {
        title: "Lifecycle",
        blocks: [
          {
            kind: "prose",
            text: "`useLightbox` destroys its controller when the component unmounts. Keep image links and meaningful alt text in the initial markup.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Supported media",
        blocks: [
          {
            kind: "prose",
            text: "Lightbox renders image URLs through the browser image element. JPEG, PNG, SVG and other formats work when the browser can decode them. Video, YouTube, Vimeo and iframe players are outside this image viewer.",
          },
        ],
      },
      {
        title: "Image metadata",
        blocks: [
          {
            kind: "prose",
            text: "`src` is the full-size image URL. `previewSrc` is an optional smaller image shown while that asset loads, when the origin thumbnail has not loaded. `width` and `height` describe the full-size asset, not the thumbnail crop; omit unknown dimensions so the viewer can learn them after loading.",
          },
          {
            kind: "prose",
            text: "Use `alt` for the image description and `caption` for additional visible text. `origin` is the thumbnail element used for the opening and closing crop animation; it is not the full-size image source.",
          },
        ],
      },
      {
        title: "Full-size images and previews",
        blocks: [
          {
            kind: "prose",
            text: "Keep the full-size URL on the anchor; gallery binding opens it when its path ends in an image extension, and `data-lightbox-src` names the file otherwise. The other data attributes below are application metadata, mapped by the `item` option during setup.",
          },
          {
            kind: "code",
            id: "lightbox-guides-media-markup",
            language: "html",
            code: `<div id="gallery">
  <a href="/images/print-large.jpg">
    <img src="/images/print.jpg" alt="Blue marble print" width="640" height="480"
      data-lightbox-caption="Archival pigment on paper" data-width="2400" data-height="1800" />
  </a>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "code",
            id: "lightbox-guides-media-css",
            language: "css",
            code: `@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "`lightboxItemFromElement` reads the clicked link and its image for the source, preview, alt text, caption and origin. It reads `data-lightbox-width` and `data-lightbox-height`, and the thumbnail's own size only when the thumbnail is the full file. Override the dimensions with your full-size metadata, or leave them undefined when unknown.",
          },
          {
            kind: "code",
            id: "lightbox-guides-media-initialize",
            language: "javascript",
            code: `import { bindLightboxGallery, createLightbox, lightboxItemFromElement } from "@reuse-sh/lightbox";

const lightbox = createLightbox();
const unbind = bindLightboxGallery(document.querySelector("#gallery"), lightbox, {
  item: (trigger) => {
    const item = lightboxItemFromElement(trigger);
    const image = trigger.querySelector("img");
    return item && image && {
      ...item,
      width: Number(image.dataset.width) || undefined,
      height: Number(image.dataset.height) || undefined,
    };
  },
});`,
            role: "setup",
          },
        ],
      },
      {
        title: "Thumbnail strip",
        blocks: [
          {
            kind: "prose",
            text: 'Set `thumbnails: "bottom"` to show the strip, or `"side"` for a column at the end edge. Each item uses `thumbnailSrc`, then `previewSrc`. Without either, its button shows the image number instead of downloading the full-size asset as a thumbnail. In the strip, an item with `width` and `height` gets a thumbnail in its own proportions; an item without them gets a square. A ring stays in the middle of the strip, and dragging or swiping the strip opens each photo as its thumbnail passes under the ring.',
          },
        ],
      },
      {
        title: "Loading and failure",
        blocks: [
          {
            kind: "prose",
            text: "A successful image load and decode replaces the preview with `src`. If the full-size image fails, the viewer shows “Image could not be loaded.” with a “Try again” button over the preview. Navigation and closing remain available.",
          },
          {
            kind: "prose",
            text: "`preload` controls neighboring images. It defaults to one neighbor on each side. Choose zero, one or two neighboring images per side. The current image is always included. Keep the full-size URL on the anchor so ordinary navigation and modified clicks still work.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Unbind the gallery and destroy the lightbox when this view is removed. Unbinding releases the click listener; destroy releases the viewer.",
          },
          {
            kind: "code",
            id: "lightbox-guides-media-cleanup",
            language: "javascript",
            code: `unbind();
lightbox.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "carousel/getting-started": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "carousel-getting-started-package-styles",
            language: "css",
            code: '@import "@reuse-sh/carousel/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "The viewport scrolls and each direct child snaps. Start with ordinary links and the package classes, then add the controller for dragging and local arrow keys.",
          },
          {
            kind: "code",
            id: "carousel-getting-started-react",
            language: "tsx",
            code: `"use client";

import { Carousel } from "@reuse-sh/carousel/react";

export function PrintGallery() {
  return <Carousel tabIndex={0} aria-label="Prints">
    <a className="re-carousel__slide basis-4/5" href="/prints/blue"><img className="w-full" src="/images/blue.jpg" alt="Blue print" width="640" height="480" /></a>
    <a className="re-carousel__slide basis-4/5" href="/prints/sand"><img className="w-full" src="/images/sand.jpg" alt="Sand print" width="640" height="480" /></a>
  </Carousel>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Touch and trackpad scrolling work before scripts run. Keep tabIndex on the viewport so keyboard users can reach local arrow navigation. The React component owns initialization and teardown.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "The viewport scrolls and each direct child snaps. Start with ordinary links and the package classes, then add the controller for dragging and local arrow keys.",
          },
          {
            kind: "code",
            id: "carousel-getting-started-markup",
            language: "html",
            code: `<div id="prints" class="re-carousel" tabindex="0" aria-label="Prints">
  <a class="re-carousel__slide" href="/prints/blue"><img src="/images/blue.jpg" alt="Blue print" width="640" height="480" /></a>
  <a class="re-carousel__slide" href="/prints/sand"><img src="/images/sand.jpg" alt="Sand print" width="640" height="480" /></a>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "carousel-getting-started-css",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css";

#prints { --re-carousel-slide-width: 80%; }
#prints img { display: block; width: 100%; height: auto; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "carousel-getting-started-initialize",
            language: "javascript",
            code: `import { createCarousel } from "@reuse-sh/carousel";

const carousel = createCarousel(document.querySelector("#prints"));`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Touch and trackpad scrolling work before scripts run. Keep tabindex on the viewport so keyboard users can reach local arrow navigation.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "carousel-getting-started-cleanup",
            language: "javascript",
            code: "carousel.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "carousel/examples/product-strip": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-strip-package-styles",
            language: "css",
            code: '@import "@reuse-sh/carousel/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Use page grouping for a product shelf so each arrow advances the visible group. bindCarouselControls wires the buttons marked data-carousel-prev and data-carousel-next and disables each one when the strip has nothing more to show in its direction.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-strip-react",
            language: "tsx",
            code: `"use client";

import { bindCarouselControls } from "@reuse-sh/carousel/controls";
import { useCarousel } from "@reuse-sh/carousel/react";
import { useEffect, useRef } from "react";

export function ProductStrip() {
  const root = useRef<HTMLElement>(null);
  const { ref, carousel } = useCarousel({ group: "page" });
  useEffect(() => {
    if (carousel && root.current) return bindCarouselControls(root.current, carousel);
  }, [carousel]);
  return <section ref={root} aria-label="Related prints">
    <div className="flex justify-between gap-4">
      <h2>Related prints</h2>
      <div>
        <button type="button" data-carousel-prev disabled>Previous</button>
        <button type="button" data-carousel-next disabled>Next</button>
      </div>
    </div>
    <div ref={ref} className="re-carousel" tabIndex={0}>
      <a className="re-carousel__slide basis-1/2" href="/prints/blue">Blue print</a>
      <a className="re-carousel__slide basis-1/2" href="/prints/sand">Sand print</a>
      <a className="re-carousel__slide basis-1/2" href="/prints/ink">Ink print</a>
    </div>
  </section>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The cards remain links during mouse dragging and the controller suppresses accidental drag clicks. The arrows stay disabled until the binder runs and hide while every card fits. Reduced motion changes movement to a jump. The function bindCarouselControls returns removes its listeners when the component unmounts.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Use page grouping for a product shelf so each arrow advances the visible group. bindCarouselControls wires the buttons marked data-carousel-prev and data-carousel-next and disables each one when the strip has nothing more to show in its direction.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-strip-markup",
            language: "html",
            code: `<section id="related" aria-label="Related prints">
  <h2>Related prints</h2>
  <button type="button" data-carousel-prev disabled>Previous</button>
  <button type="button" data-carousel-next disabled>Next</button>
  <div id="prints" class="re-carousel" tabindex="0">
    <a class="re-carousel__slide" href="/prints/blue">Blue print</a>
    <a class="re-carousel__slide" href="/prints/sand">Sand print</a>
    <a class="re-carousel__slide" href="/prints/ink">Ink print</a>
  </div>
</section>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-strip-css",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css";

#prints { --re-carousel-slide-width: 45%; }
#prints img { display: block; width: 100%; height: auto; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the controller and the unbind function for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-strip-initialize",
            language: "javascript",
            code: `import { createCarousel } from "@reuse-sh/carousel";
import { bindCarouselControls } from "@reuse-sh/carousel/controls";

const carousel = createCarousel(document.querySelector("#prints"), { group: "page" });
const unbind = bindCarouselControls(document.querySelector("#related"), carousel);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The cards remain links during mouse dragging and the controller suppresses accidental drag clicks. The arrows stay disabled until the binder runs and hide while every card fits. Reduced motion changes movement to a jump.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-strip-cleanup",
            language: "javascript",
            code: `unbind();
carousel.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "carousel/examples/editorial": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "carousel-examples-editorial-package-styles",
            language: "css",
            code: '@import "@reuse-sh/carousel/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Give editorial images most of the viewport width so the next image remains visible, keep alignment at the start, and loop so the last print leads back to the first. bindCarouselControls wires the dots, the counter and the arrows under the strip: the dot for the current photo gets aria-current and the counter reads its position.",
          },
          {
            kind: "code",
            id: "carousel-examples-editorial-react",
            language: "tsx",
            code: `"use client";

import { bindCarouselControls } from "@reuse-sh/carousel/controls";
import { useCarousel } from "@reuse-sh/carousel/react";
import { useEffect, useRef } from "react";

const prints = [
  { src: "/photos/coast.jpg", alt: "Coast at noon", title: "Coast" },
  { src: "/photos/dunes.jpg", alt: "Dunes after rain", title: "Dunes" },
  { src: "/photos/harbor.jpg", alt: "Harbor at dusk", title: "Harbor" },
];

export function PrintGallery() {
  const root = useRef<HTMLElement>(null);
  const { ref, carousel } = useCarousel({ align: "start", loop: true });
  useEffect(() => {
    if (carousel && root.current) return bindCarouselControls(root.current, carousel);
  }, [carousel]);
  return <section ref={root} aria-label="Prints">
    <div ref={ref} className="re-carousel" tabIndex={0}>
      {prints.map((print) => (
        <figure key={print.src} className="re-carousel__slide basis-4/5">
          <img className="w-full" src={print.src} alt={print.alt} width="640" height="480" />
          <figcaption>{print.title}</figcaption>
        </figure>
      ))}
    </div>
    <div className="flex items-center gap-3">
      <div className="flex gap-2" data-carousel-dots>
        {prints.map((print) => (
          <button key={print.src} type="button" className="size-2 rounded-full bg-current opacity-30 aria-[current=true]:opacity-100" aria-label={\`Show \${print.title}\`} />
        ))}
      </div>
      <span aria-live="polite" data-carousel-counter>{prints.length} prints</span>
      <button type="button" data-carousel-prev disabled>Previous</button>
      <button type="button" data-carousel-next disabled>Next</button>
    </div>
  </section>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Size the outer gallery from the article layout, not by measuring the carousel in JavaScript. A narrow slide remains visible through native scrolling without scripts. Arrow keys act only while focus is inside this strip. The dots, the counter and the arrows hide while every photo fits.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Give editorial images most of the viewport width so the next image remains visible, keep alignment at the start, and loop so the last print leads back to the first. bindCarouselControls wires the dots, the counter and the arrows under the strip: the dot for the current photo gets aria-current and the counter reads its position.",
          },
          {
            kind: "code",
            id: "carousel-examples-editorial-markup",
            language: "html",
            code: `<section id="gallery" aria-label="Prints">
  <div id="prints" class="re-carousel" tabindex="0">
    <figure class="re-carousel__slide"><img src="/photos/coast.jpg" alt="Coast at noon" width="640" height="480" /><figcaption>Coast</figcaption></figure>
    <figure class="re-carousel__slide"><img src="/photos/dunes.jpg" alt="Dunes after rain" width="640" height="480" /><figcaption>Dunes</figcaption></figure>
    <figure class="re-carousel__slide"><img src="/photos/harbor.jpg" alt="Harbor at dusk" width="640" height="480" /><figcaption>Harbor</figcaption></figure>
  </div>
  <div class="controls">
    <div class="dots" data-carousel-dots>
      <button type="button" aria-label="Show Coast"></button>
      <button type="button" aria-label="Show Dunes"></button>
      <button type="button" aria-label="Show Harbor"></button>
    </div>
    <span aria-live="polite" data-carousel-counter>3 prints</span>
    <button type="button" data-carousel-prev disabled>Previous</button>
    <button type="button" data-carousel-next disabled>Next</button>
  </div>
</section>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "carousel-examples-editorial-css",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css";

#prints { --re-carousel-slide-width: 80%; }
#prints img { display: block; width: 100%; height: auto; }
#gallery .controls { display: flex; align-items: center; gap: 12px; }
#gallery .dots { display: flex; gap: 8px; }
#gallery .dots button { width: 8px; height: 8px; padding: 0; border: 0; border-radius: 50%; background: currentColor; opacity: 0.3; }
#gallery .dots button[aria-current="true"] { opacity: 1; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the controller and the unbind function for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "carousel-examples-editorial-initialize",
            language: "javascript",
            code: `import { createCarousel } from "@reuse-sh/carousel";
import { bindCarouselControls } from "@reuse-sh/carousel/controls";

const carousel = createCarousel(document.querySelector("#prints"), { align: "start", loop: true });
const unbind = bindCarouselControls(document.querySelector("#gallery"), carousel);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Size the outer gallery from the article layout, not by measuring the carousel in JavaScript. A narrow slide remains visible through native scrolling without scripts. Arrow keys act only while focus is inside this strip. The dots, the counter and the arrows hide while every photo fits.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "carousel-examples-editorial-cleanup",
            language: "javascript",
            code: `unbind();
carousel.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "carousel/examples/press-to-grab": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "carousel-examples-press-to-grab-package-styles",
            language: "css",
            code: '@import "@reuse-sh/carousel/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Set --re-carousel-press-scale on the strip. While a mouse drags it, every slide scales to that value over --re-carousel-press-duration (300ms) and returns after the release. Without the property the slides keep their size.",
          },
          {
            kind: "code",
            id: "carousel-examples-press-to-grab-react",
            language: "tsx",
            code: `"use client";

import { Carousel } from "@reuse-sh/carousel/react";

export function PrintStrip() {
  return <Carousel className="[--re-carousel-press-scale:0.96]" tabIndex={0} aria-label="Prints">
    <a className="re-carousel__slide basis-1/2" href="/prints/blue"><img className="w-full" src="/images/blue.jpg" alt="Blue print" width="640" height="480" /></a>
    <a className="re-carousel__slide basis-1/2" href="/prints/sand"><img className="w-full" src="/images/sand.jpg" alt="Sand print" width="640" height="480" /></a>
    <a className="re-carousel__slide basis-1/2" href="/prints/ink"><img className="w-full" src="/images/ink.jpg" alt="Ink print" width="640" height="480" /></a>
  </Carousel>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Touch and trackpads scroll natively and leave the slides at their size. A drag never clicks the link under it, and an ordinary click still opens it. Under reduced motion the slides take the scale at once.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Set --re-carousel-press-scale on the strip. While a mouse drags it, every slide scales to that value over --re-carousel-press-duration (300ms) and returns after the release. Without the property the slides keep their size.",
          },
          {
            kind: "code",
            id: "carousel-examples-press-to-grab-markup",
            language: "html",
            code: `<div id="prints" class="re-carousel" tabindex="0" aria-label="Prints">
  <a class="re-carousel__slide" href="/prints/blue"><img src="/images/blue.jpg" alt="Blue print" width="640" height="480" /></a>
  <a class="re-carousel__slide" href="/prints/sand"><img src="/images/sand.jpg" alt="Sand print" width="640" height="480" /></a>
  <a class="re-carousel__slide" href="/prints/ink"><img src="/images/ink.jpg" alt="Ink print" width="640" height="480" /></a>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once, then set the press scale on this strip only.",
          },
          {
            kind: "code",
            id: "carousel-examples-press-to-grab-css",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css";

#prints {
  --re-carousel-slide-width: 45%;
  --re-carousel-press-scale: 0.96;
}
#prints img { display: block; width: 100%; height: auto; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "carousel-examples-press-to-grab-initialize",
            language: "javascript",
            code: `import { createCarousel } from "@reuse-sh/carousel";

const carousel = createCarousel(document.querySelector("#prints"), { loop: false });`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Touch and trackpads scroll natively and leave the slides at their size. A drag never clicks the link under it, and an ordinary click still opens it. Under reduced motion the slides take the scale at once.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "carousel-examples-press-to-grab-cleanup",
            language: "javascript",
            code: "carousel.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "carousel/examples/product-gallery": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Install @reuse-sh/lightbox beside the carousel. Import the package stylesheets once in your main CSS: the carousel's styles.css, then the lightbox's base.css for the layout and theme.css for the default theme. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-gallery-package-styles",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css" layer(components);
@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Make two carousels, one for the photos and one for the thumbnails, and join them with connectThumbnails: a thumbnail click moves the main strip, and paging the main strip centers its thumbnail and marks it with aria-current. Each main photo is a link that opens the viewer, and connectCarousel keeps the main strip on the photo the viewer shows, so a close lands on the photo it closed on.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-gallery-react",
            language: "tsx",
            code: `"use client";

import { connectThumbnails } from "@reuse-sh/carousel";
import { useCarousel } from "@reuse-sh/carousel/react";
import { bindLightboxGallery } from "@reuse-sh/lightbox";
import { connectCarousel } from "@reuse-sh/lightbox/carousel";
import { useLightbox } from "@reuse-sh/lightbox/react";
import { useEffect, useRef } from "react";

const photos = [
  { src: "/photos/coast.jpg", alt: "Coast at noon", width: 1600, height: 1200 },
  { src: "/photos/dunes.jpg", alt: "Dunes after rain", width: 1600, height: 1200 },
  { src: "/photos/harbor.jpg", alt: "Harbor at dusk", width: 1600, height: 1200 },
];

export function ProductGallery() {
  const gallery = useRef<HTMLDivElement>(null);
  const lightbox = useLightbox({ thumbnails: "bottom" });
  const main = useCarousel();
  const thumbnails = useCarousel();
  useEffect(() => {
    if (main.carousel && thumbnails.carousel) return connectThumbnails(main.carousel, thumbnails.carousel);
  }, [main.carousel, thumbnails.carousel]);
  useEffect(() => {
    if (main.carousel) return connectCarousel(lightbox, main.carousel);
  }, [lightbox, main.carousel]);
  useEffect(() => {
    if (gallery.current) return bindLightboxGallery(gallery.current, lightbox);
  }, [lightbox]);
  return <div>
    <div ref={gallery}>
      <div ref={main.ref} className="re-carousel" aria-label="Photos">
        {photos.map((photo) => (
          <a key={photo.src} className="re-carousel__slide" href={photo.src}>
            <img className="w-full" src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} />
          </a>
        ))}
      </div>
    </div>
    <div ref={thumbnails.ref} className="re-carousel" aria-label="Thumbnails">
      {photos.map((photo) => (
        <button key={photo.src} type="button" className="re-carousel__slide basis-16 opacity-50 aria-[current=true]:opacity-100" aria-label={\`Show \${photo.alt}\`}>
          <img className="w-full" src={photo.src} alt="" />
        </button>
      ))}
    </div>
  </div>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The carousel suppresses the click that ends a mouse drag, so dragging the main strip does not open the viewer. Arrow keys page the strip that holds focus. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's link. Each connect and bind call returns a function that undoes it.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Each main photo is a link to its full image, so it still opens without JavaScript. The thumbnails are buttons in a second carousel. connectThumbnails joins the two carousels, and connectCarousel keeps the main strip on the photo the viewer shows.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-gallery-markup",
            language: "html",
            code: `<div id="photos" class="re-carousel" aria-label="Photos">
  <a class="re-carousel__slide" href="/photos/coast.jpg"><img src="/photos/coast.jpg" alt="Coast at noon" width="1600" height="1200" /></a>
  <a class="re-carousel__slide" href="/photos/dunes.jpg"><img src="/photos/dunes.jpg" alt="Dunes after rain" width="1600" height="1200" /></a>
  <a class="re-carousel__slide" href="/photos/harbor.jpg"><img src="/photos/harbor.jpg" alt="Harbor at dusk" width="1600" height="1200" /></a>
</div>
<div id="thumbnails" class="re-carousel" aria-label="Thumbnails">
  <button class="re-carousel__slide" type="button" aria-label="Show Coast at noon"><img src="/photos/coast.jpg" alt="" /></button>
  <button class="re-carousel__slide" type="button" aria-label="Show Dunes after rain"><img src="/photos/dunes.jpg" alt="" /></button>
  <button class="re-carousel__slide" type="button" aria-label="Show Harbor at dusk"><img src="/photos/harbor.jpg" alt="" /></button>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Install @reuse-sh/lightbox beside the carousel. Import the package stylesheets once: the carousel's styles.css, then the lightbox's base.css for the layout and theme.css for the default theme. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-gallery-css",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css";
@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";

#photos img { display: block; width: 100%; height: auto; }
#thumbnails { --re-carousel-gap: 8px; --re-carousel-slide-width: 64px; margin-top: 8px; }
#thumbnails button { padding: 0; border: 0; opacity: 0.5; }
#thumbnails button[aria-current="true"] { opacity: 1; }
#thumbnails img { display: block; width: 100%; aspect-ratio: 3 / 2; object-fit: cover; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the controllers and the functions they return for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-gallery-initialize",
            language: "javascript",
            code: `import { connectThumbnails, createCarousel } from "@reuse-sh/carousel";
import { bindLightboxGallery, createLightbox } from "@reuse-sh/lightbox";
import { connectCarousel } from "@reuse-sh/lightbox/carousel";

const strip = document.querySelector("#photos");
const main = createCarousel(strip);
const thumbnails = createCarousel(document.querySelector("#thumbnails"));
const lightbox = createLightbox({ thumbnails: "bottom" });
const follow = connectThumbnails(main, thumbnails);
const unbind = bindLightboxGallery(strip, lightbox);
const disconnect = connectCarousel(lightbox, main);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The carousel suppresses the click that ends a mouse drag, so dragging the main strip does not open the viewer. Arrow keys page the strip that holds focus. The native dialog keeps focus inside, Escape closes it, and close returns focus to the current photo's link. Each connect and bind call returns a function that undoes it.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting other controllers on the same elements.",
          },
          {
            kind: "code",
            id: "carousel-examples-product-gallery-cleanup",
            language: "javascript",
            code: `disconnect();
unbind();
follow();
lightbox.destroy();
thumbnails.destroy();
main.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "carousel/guides/controls": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "carousel-guides-controls-package-styles",
            language: "css",
            code: '@import "@reuse-sh/carousel/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Controls call the carousel and read its state. The viewport owns paging, so arrows, counters and selected dots must follow state.index rather than keeping a second position.",
          },
          {
            kind: "code",
            id: "carousel-guides-controls-react",
            language: "tsx",
            code: `"use client";

import { useCarousel, useCarouselState } from "@reuse-sh/carousel/react";

export function ControlledStrip() {
  const { ref, carousel } = useCarousel({ group: "page" });
  const canPrev = useCarouselState(carousel, (state) => state.canPrev);
  const canNext = useCarouselState(carousel, (state) => state.canNext);
  return <section aria-label="Related prints">
    <div className="flex justify-between gap-4">
      <h2>Related prints</h2>
      <div>
        <button type="button" disabled={!canPrev} onClick={() => carousel?.prev()}>Previous</button>
        <button type="button" disabled={!canNext} onClick={() => carousel?.next()}>Next</button>
      </div>
    </div>
    <div ref={ref} className="re-carousel" tabIndex={0}>
      <a className="re-carousel__slide basis-1/2" href="/prints/blue">Blue print</a>
      <a className="re-carousel__slide basis-1/2" href="/prints/sand">Sand print</a>
      <a className="re-carousel__slide basis-1/2" href="/prints/ink">Ink print</a>
    </div>
  </section>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "For a counter, render state.index + 1 and state.count. For dots, call carousel.goTo(index), name each button with its destination, and expose the selected one with aria-current. useCarousel owns the carousel and its teardown and returns no state. useCarouselState(carousel, selector) subscribes a component to the part of the state it selects, such as state.index, so autoplay progress and scrolling re-render only what reads them.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Controls call the carousel and read its state. The viewport owns paging, so arrows, counters and selected dots must follow state.index rather than keeping a second position.",
          },
          {
            kind: "code",
            id: "carousel-guides-controls-markup",
            language: "html",
            code: `<section aria-label="Related prints">
  <h2>Related prints</h2>
  <button id="previous" type="button" hidden>Previous</button>
  <button id="next" type="button" hidden>Next</button>
  <div id="prints" class="re-carousel" tabindex="0">
    <a class="re-carousel__slide" href="/prints/blue">Blue print</a>
    <a class="re-carousel__slide" href="/prints/sand">Sand print</a>
    <a class="re-carousel__slide" href="/prints/ink">Ink print</a>
  </div>
</section>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "carousel-guides-controls-css",
            language: "css",
            code: `@import "@reuse-sh/carousel/styles.css";

#prints { --re-carousel-slide-width: 80%; }
#prints img { display: block; width: 100%; height: auto; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "carousel-guides-controls-initialize",
            language: "javascript",
            code: `import { createCarousel } from "@reuse-sh/carousel";

const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const carousel = createCarousel(document.querySelector("#prints"), { group: "page" });
const render = (state) => {
  previous.disabled = !state.canPrev;
  next.disabled = !state.canNext;
};
const stop = carousel.subscribe(render);
render(carousel.getState());
previous.hidden = next.hidden = false;
const prev = () => carousel.prev();
const advance = () => carousel.next();
previous.addEventListener("click", prev);
next.addEventListener("click", advance);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "For a counter, render state.index + 1 and state.count. For dots, call carousel.goTo(index), name each button with its destination, and expose the selected one with aria-current. Subscribe once, render getState immediately, then unsubscribe before destroy.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "carousel-guides-controls-cleanup",
            language: "javascript",
            code: `previous.removeEventListener("click", prev);
next.removeEventListener("click", advance);
previous.hidden = next.hidden = true;
stop();
carousel.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "justified-gallery/getting-started": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "justified-gallery-getting-started-package-styles",
            language: "css",
            code: '@import "@reuse-sh/gallery/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Every child is an item. Give each image its width and height and the same proportion as --re-ratio, so rows are right before the image loads and before the script runs. Set the target row height in CSS.",
          },
          {
            kind: "code",
            id: "justified-gallery-getting-started-react",
            language: "tsx",
            code: `"use client";

import { JustifiedGallery } from "@reuse-sh/gallery/react";
import type { CSSProperties } from "react";

const prints = [
  { src: "/images/coral-sky.jpg", alt: "Coral sky", width: 1600, height: 900 },
  { src: "/images/blue-hour.jpg", alt: "Blue hour", width: 800, height: 1200 },
  { src: "/images/amber.jpg", alt: "Amber", width: 1200, height: 1200 },
];

export function PrintRows() {
  return <JustifiedGallery className="[--re-justified-row-height:180px] max-sm:[--re-justified-row-height:120px]">
    {prints.map((print) => (
      <img key={print.src} src={print.src} alt={print.alt} width={print.width} height={print.height}
        style={{ "--re-ratio": print.width / print.height } as CSSProperties} />
    ))}
  </JustifiedGallery>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Without the script the stylesheet already lays the items out in rows. The controller then chooses the row breaks and sizes every row in percent, so a row scales with its container. The React component owns initialization and teardown.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Every child is an item. Give each image its width and height and the same proportion as --re-ratio, so rows are right before the image loads and before the script runs.",
          },
          {
            kind: "code",
            id: "justified-gallery-getting-started-markup",
            language: "html",
            code: `<div id="prints" class="re-justified">
  <img src="/images/coral-sky.jpg" alt="Coral sky" width="1600" height="900" style="--re-ratio: 1.7778" />
  <img src="/images/blue-hour.jpg" alt="Blue hour" width="800" height="1200" style="--re-ratio: 0.6667" />
  <img src="/images/amber.jpg" alt="Amber" width="1200" height="1200" style="--re-ratio: 1" />
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. The target row height is CSS, so a media query can change it.",
          },
          {
            kind: "code",
            id: "justified-gallery-getting-started-css",
            language: "css",
            code: `@import "@reuse-sh/gallery/styles.css";

#prints { --re-justified-row-height: 180px; }
@media (max-width: 640px) { #prints { --re-justified-row-height: 120px; } }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "justified-gallery-getting-started-initialize",
            language: "javascript",
            code: `import { createJustifiedGallery } from "@reuse-sh/gallery";

const gallery = createJustifiedGallery(document.querySelector("#prints"));`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Without the script the stylesheet already lays the items out in rows. The controller then chooses the row breaks and sizes every row in percent, so a row scales with its container. Adding, removing or reordering items lays out again.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "justified-gallery-getting-started-cleanup",
            language: "javascript",
            code: "gallery.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "justified-gallery/examples/captions": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-captions-package-styles",
            language: "css",
            code: '@import "@reuse-sh/gallery/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Wrap each image in a figure and mark the image with re-justified-media. The row height belongs to the picture, so a caption of any length sits under it without changing the rows. The last row is centered.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-captions-react",
            language: "tsx",
            code: `"use client";

import { JustifiedGallery } from "@reuse-sh/gallery/react";
import type { CSSProperties } from "react";

const prints = [
  { src: "/images/coral-sky.jpg", title: "Coral sky", note: "Coral, sand and blue", width: 1600, height: 900 },
  { src: "/images/blue-hour.jpg", title: "Blue hour", note: "Blue, lilac and gold", width: 800, height: 1200 },
  { src: "/images/amber.jpg", title: "Amber", note: "Orange, yellow and blue", width: 1200, height: 1200 },
];

export function CaptionedPrints() {
  return <JustifiedGallery options={{ lastRow: "center" }}>
    {prints.map((print) => (
      <figure key={print.src} className="m-0" style={{ "--re-ratio": print.width / print.height } as CSSProperties}>
        <img className="re-justified-media" src={print.src} alt="" width={print.width} height={print.height} />
        <figcaption className="pt-2">
          <strong className="block">{print.title}</strong>
          <span>{print.note}</span>
        </figcaption>
      </figure>
    ))}
  </JustifiedGallery>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Keep the figure margin at zero, since a margin adds to the item's width. The caption names the print, so the image alt stays empty.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Wrap each image in a figure and mark the image with re-justified-media. The row height belongs to the picture, so a caption of any length sits under it without changing the rows. The last row is centered.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-captions-markup",
            language: "html",
            code: `<div id="prints" class="re-justified">
  <figure style="--re-ratio: 1.7778">
    <img class="re-justified-media" src="/images/coral-sky.jpg" alt="" width="1600" height="900" />
    <figcaption><strong>Coral sky</strong> Coral, sand and blue</figcaption>
  </figure>
  <figure style="--re-ratio: 0.6667">
    <img class="re-justified-media" src="/images/blue-hour.jpg" alt="" width="800" height="1200" />
    <figcaption><strong>Blue hour</strong> Blue, lilac and gold</figcaption>
  </figure>
  <figure style="--re-ratio: 1">
    <img class="re-justified-media" src="/images/amber.jpg" alt="" width="1200" height="1200" />
    <figcaption><strong>Amber</strong> Orange, yellow and blue</figcaption>
  </figure>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep the figure margin at zero, since a margin adds to the item's width.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-captions-css",
            language: "css",
            code: `@import "@reuse-sh/gallery/styles.css";

#prints { --re-justified-row-height: 180px; }
#prints figure { margin: 0; }
#prints figcaption { padding-top: 8px; }
#prints strong { display: block; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-captions-initialize",
            language: "javascript",
            code: `import { createJustifiedGallery } from "@reuse-sh/gallery";

const gallery = createJustifiedGallery(document.querySelector("#prints"), { lastRow: "center" });`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The caption names the print, so the image alt stays empty. A caption that wraps to more lines makes only its own item taller.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-captions-cleanup",
            language: "javascript",
            code: "gallery.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "justified-gallery/examples/lightbox": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import both package stylesheets once in your main CSS. The components layer lets Tailwind utilities adapt their presentation.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-lightbox-package-styles",
            language: "css",
            code: `@import "@reuse-sh/gallery/styles.css" layer(components);
@import "@reuse-sh/lightbox/base.css" layer(components);
@import "@reuse-sh/lightbox/theme.css" layer(components);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Make each item a button around its image. A press opens the whole set in gallery order. Each image is the origin of its own photo, so the viewer grows out of the pressed image and a close returns to the tile of the photo on screen.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-lightbox-react",
            language: "tsx",
            code: `"use client";

import { JustifiedGallery } from "@reuse-sh/gallery/react";
import { useLightbox } from "@reuse-sh/lightbox/react";
import type { CSSProperties } from "react";

const prints = [
  { src: "/images/coral-sky.jpg", alt: "Coral sky", width: 1600, height: 900 },
  { src: "/images/blue-hour.jpg", alt: "Blue hour", width: 800, height: 1200 },
  { src: "/images/amber.jpg", alt: "Amber", width: 1200, height: 1200 },
];

export function PrintRows() {
  const lightbox = useLightbox({});
  return <JustifiedGallery>
    {prints.map((print, index) => (
      <button key={print.src} type="button" className="cursor-zoom-in"
        style={{ "--re-ratio": print.width / print.height } as CSSProperties}
        onClick={(event) => {
          const tiles = event.currentTarget.parentElement?.querySelectorAll("img");
          lightbox.open(prints.map((item, at) => ({ ...item, origin: tiles?.[at] ?? null })), index);
        }}>
        <img className="re-justified-media" src={print.src} alt={print.alt} width={print.width} height={print.height} />
      </button>
    ))}
  </JustifiedGallery>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The image alt names each button. The native dialog keeps focus inside, Escape closes it, and close returns focus to the button that opened it. The React components destroy the gallery and the viewer on unmount.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Make each item a button around its image, then bind the gallery to the lightbox. A press opens the whole set in gallery order, and the pressed image is the origin the viewer grows out of and returns to.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-lightbox-markup",
            language: "html",
            code: `<div id="prints" class="re-justified">
  <button type="button" style="--re-ratio: 1.7778">
    <img class="re-justified-media" src="/images/coral-sky.jpg" alt="Coral sky" width="1600" height="900" />
  </button>
  <button type="button" style="--re-ratio: 0.6667">
    <img class="re-justified-media" src="/images/blue-hour.jpg" alt="Blue hour" width="800" height="1200" />
  </button>
  <button type="button" style="--re-ratio: 1">
    <img class="re-justified-media" src="/images/amber.jpg" alt="Amber" width="1200" height="1200" />
  </button>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import both package stylesheets once. Reset the button box, since padding and a border add to the item's size.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-lightbox-css",
            language: "css",
            code: `@import "@reuse-sh/gallery/styles.css";
@import "@reuse-sh/lightbox/base.css";
@import "@reuse-sh/lightbox/theme.css";

#prints { --re-justified-row-height: 180px; }
#prints button { padding: 0; border: 0; background: none; cursor: zoom-in; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the controllers and the unbind function for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-lightbox-initialize",
            language: "javascript",
            code: `import { createJustifiedGallery } from "@reuse-sh/gallery";
import { bindLightboxGallery, createLightbox } from "@reuse-sh/lightbox";

const root = document.querySelector("#prints");
const gallery = createJustifiedGallery(root);
const viewer = createLightbox();
const unbind = bindLightboxGallery(root, viewer);`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The image alt names each button. The native dialog keeps focus inside, Escape closes it, and close returns focus to the button that opened it.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting other controllers on the same element.",
          },
          {
            kind: "code",
            id: "justified-gallery-examples-lightbox-cleanup",
            language: "javascript",
            code: `unbind();
viewer.destroy();
gallery.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "masonry/getting-started": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "masonry-getting-started-package-styles",
            language: "css",
            code: '@import "@reuse-sh/gallery/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Every child is an item. Set the column count with --re-masonry-columns, here three columns and two on narrow screens. Give images their width and height so a column does not shift when they load.",
          },
          {
            kind: "code",
            id: "masonry-getting-started-react",
            language: "tsx",
            code: `"use client";

import { Masonry } from "@reuse-sh/gallery/react";

const prints = [
  { src: "/images/coral-sky.jpg", title: "Coral sky", text: "Coral, sand and blue.", width: 1600, height: 900 },
  { src: "/images/blue-hour.jpg", title: "Blue hour", text: "Blue, lilac and gold.", width: 800, height: 1200 },
  { src: "/images/amber.jpg", title: "Amber", text: "Orange, yellow and blue.", width: 1200, height: 1200 },
];

export function PrintCards() {
  return <Masonry className="[--re-masonry-columns:3] [--re-masonry-gap:16px] max-md:[--re-masonry-columns:2]">
    {prints.map((print) => (
      <article key={print.src}>
        <img className="block h-auto w-full" src={print.src} alt="" width={print.width} height={print.height} />
        <h3>{print.title}</h3>
        <p>{print.text}</p>
      </article>
    ))}
  </Masonry>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Where the browser has display: grid-lanes, it stacks the cards itself and the controller writes nothing. Elsewhere the controller places each card in a column and places them again when a card changes height. The React component owns initialization and teardown.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Every child is an item. Give images their width and height so a column does not shift when they load.",
          },
          {
            kind: "code",
            id: "masonry-getting-started-markup",
            language: "html",
            code: `<div id="prints" class="re-masonry">
  <article>
    <img src="/images/coral-sky.jpg" alt="" width="1600" height="900" />
    <h3>Coral sky</h3>
    <p>Coral, sand and blue.</p>
  </article>
  <article>
    <img src="/images/blue-hour.jpg" alt="" width="800" height="1200" />
    <h3>Blue hour</h3>
    <p>Blue, lilac and gold.</p>
  </article>
  <article>
    <img src="/images/amber.jpg" alt="" width="1200" height="1200" />
    <h3>Amber</h3>
    <p>Orange, yellow and blue.</p>
  </article>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Columns and gaps are CSS, so a media query can change them.",
          },
          {
            kind: "code",
            id: "masonry-getting-started-css",
            language: "css",
            code: `@import "@reuse-sh/gallery/styles.css";

#prints { --re-masonry-columns: 3; --re-masonry-gap: 16px; }
@media (max-width: 768px) { #prints { --re-masonry-columns: 2; } }
#prints img { display: block; width: 100%; height: auto; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "masonry-getting-started-initialize",
            language: "javascript",
            code: `import { createMasonry } from "@reuse-sh/gallery";

const masonry = createMasonry(document.querySelector("#prints"));`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Where the browser has display: grid-lanes, it stacks the cards itself and masonry.native is true. Elsewhere the controller places each card in a column and places them again when a card changes height. The cards stay in document order either way.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "masonry-getting-started-cleanup",
            language: "javascript",
            code: "masonry.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "masonry/examples/spans": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "masonry-examples-spans-package-styles",
            language: "css",
            code: '@import "@reuse-sh/gallery/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Set your own grid-template-columns to fit as many columns as the width holds, and let the featured card span two of them once two fit. A container query keeps a single column from growing a second one for the span.",
          },
          {
            kind: "code",
            id: "masonry-examples-spans-react",
            language: "tsx",
            code: `"use client";

import { Masonry } from "@reuse-sh/gallery/react";

const prints = [
  { src: "/images/coral-sky.jpg", title: "Coral sky", width: 2100, height: 900, featured: true },
  { src: "/images/blue-hour.jpg", title: "Blue hour", width: 800, height: 1200, featured: false },
  { src: "/images/amber.jpg", title: "Amber", width: 1200, height: 1200, featured: false },
];

export function FeaturedPrints() {
  return <Masonry className="@container grid-cols-[repeat(auto-fill,minmax(180px,1fr))] [--re-masonry-gap:16px]">
    {prints.map((print) => (
      <article key={print.src} className={print.featured ? "@min-[376px]:col-span-2" : undefined}>
        <img className="block h-auto w-full" src={print.src} alt="" width={print.width} height={print.height} />
        <h3>{print.title}</h3>
      </article>
    ))}
  </Masonry>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The column count follows the width, and the controller reads the columns again after a resize. The featured card stays first in the document, so keyboard and reading order do not change.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Mark the featured card so it can span two columns once two fit.",
          },
          {
            kind: "code",
            id: "masonry-examples-spans-markup",
            language: "html",
            code: `<div id="prints" class="re-masonry">
  <article class="featured">
    <img src="/images/coral-sky.jpg" alt="" width="2100" height="900" />
    <h3>Coral sky</h3>
  </article>
  <article>
    <img src="/images/blue-hour.jpg" alt="" width="800" height="1200" />
    <h3>Blue hour</h3>
  </article>
  <article>
    <img src="/images/amber.jpg" alt="" width="1200" height="1200" />
    <h3>Amber</h3>
  </article>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Your own grid-template-columns replaces the column count, here as many 180px columns as fit. The span waits until two columns fit, since a span wider than the columns adds one in browsers with native grid lanes.",
          },
          {
            kind: "code",
            id: "masonry-examples-spans-css",
            language: "css",
            code: `@import "@reuse-sh/gallery/styles.css";

#prints { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); --re-masonry-gap: 16px; container-type: inline-size; }
@container (width >= 376px) { #prints .featured { grid-column: span 2; } }
#prints img { display: block; width: 100%; height: auto; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "masonry-examples-spans-initialize",
            language: "javascript",
            code: `import { createMasonry } from "@reuse-sh/gallery";

const masonry = createMasonry(document.querySelector("#prints"));`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The column count follows the width, and the controller reads the columns again after a resize. The featured card stays first in the document, so keyboard and reading order do not change.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "masonry-examples-spans-cleanup",
            language: "javascript",
            code: "masonry.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "annotations/getting-started": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "annotations-getting-started-package-styles",
            language: "css",
            code: '@import "@reuse-sh/annotations/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Pass image dimensions and a typed annotation list to AnnotatedImage. Coordinates are percentages of the image, so a mark keeps its position when the image becomes narrower.",
          },
          {
            kind: "code",
            id: "annotations-getting-started-react",
            language: "tsx",
            code: `import type { Annotation } from "@reuse-sh/annotations";
import { AnnotatedImage } from "@reuse-sh/annotations/react";

export function ReviewImage() {
  const annotations: Annotation[] = [
    { kind: "marker", point: [38, 46], text: "Check the paper texture." },
  ];
  return <AnnotatedImage src="/images/proof.jpg" alt="Print proof" width={1200} height={900} annotations={annotations} />;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The HTML list preserves the note before enhancement and the controller restores it on destroy. React renders the image and notes on the server. Give every image useful alt text; annotation labels add detail rather than replacing it.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Read the annotation list from the markup and pass it with the image dimensions to createAnnotatedImage. Coordinates are percentages of the image, so a mark keeps its position when the image becomes narrower.",
          },
          {
            kind: "code",
            id: "annotations-getting-started-markup",
            language: "html",
            code: `<div id="review-image">
  <img src="/images/proof.jpg" alt="Print proof" width="1200" height="900" />
  <ol data-annotations>
    <li data-kind="marker" data-point="38 46">Check the paper texture.</li>
  </ol>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "annotations-getting-started-css",
            language: "css",
            code: '@import "@reuse-sh/annotations/styles.css";',
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "annotations-getting-started-initialize",
            language: "javascript",
            code: `import { annotationsFromHtml, createAnnotatedImage } from "@reuse-sh/annotations";

const root = document.querySelector("#review-image");
const annotations = annotationsFromHtml(root);
const image = createAnnotatedImage(root, {
  src: "/images/proof.jpg", alt: "Print proof", width: 1200, height: 900, annotations,
});`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The HTML list preserves the note before enhancement and the controller restores it on destroy. Give every image useful alt text; annotation labels add detail rather than replacing it.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "annotations-getting-started-cleanup",
            language: "javascript",
            code: "image.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "annotations/examples/review-notes": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "annotations-examples-review-notes-package-styles",
            language: "css",
            code: '@import "@reuse-sh/annotations/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Publish read-only notes through AnnotatedImage. Choose the smallest annotation shape that describes the feedback, and keep review text in the stored document.",
          },
          {
            kind: "code",
            id: "annotations-examples-review-notes-react",
            language: "tsx",
            code: `import type { Annotation } from "@reuse-sh/annotations";
import { AnnotatedImage } from "@reuse-sh/annotations/react";

export function ReviewImage() {
  const annotations: Annotation[] = [
    { kind: "area", box: [72, 49, 19.5, 26], label: "Right-aligned" },
    { kind: "pointer", point: [93, 85.5], label: "Press and hold", side: "auto" },
  ];
  return <AnnotatedImage src="/images/settings.png" alt="Settings page" width={1280} height={1005} annotations={annotations} />;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Area boxes are left, top, width and height in percent. Pointer side auto lets labels choose available space, and narrow images use numbered notes below. Rendering adds no editing controls or writable state.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Publish read-only notes through createAnnotatedImage. Choose the smallest annotation shape that describes the feedback, and keep review text in the stored document.",
          },
          {
            kind: "code",
            id: "annotations-examples-review-notes-markup",
            language: "html",
            code: `<div id="review-image">
  <img src="/images/settings.png" alt="Settings page" width="1280" height="1005" />
  <ol data-annotations>
    <li data-kind="marker" data-point="39 26">Copy a prompt for your agent.</li>
  </ol>
</div>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "annotations-examples-review-notes-css",
            language: "css",
            code: '@import "@reuse-sh/annotations/styles.css";',
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "annotations-examples-review-notes-initialize",
            language: "javascript",
            code: `import { annotationsFromHtml, createAnnotatedImage } from "@reuse-sh/annotations";

const root = document.querySelector("#review-image");
const annotations = annotationsFromHtml(root);
const image = createAnnotatedImage(root, {
  src: "/images/settings.png", alt: "Settings page", width: 1280, height: 1005, annotations,
});`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Area boxes are left, top, width and height in percent. Pointer side auto lets labels choose available space, and narrow images use numbered notes below. Rendering adds no editing controls or writable state.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "annotations-examples-review-notes-cleanup",
            language: "javascript",
            code: "image.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "annotations/examples/editor": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "annotations-examples-editor-package-styles",
            language: "css",
            code: '@import "@reuse-sh/annotations/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "The editor is controlled. Keep its annotations in application state and accept every onChange update. Saving is a separate application action, so drawing does not silently write to a server.",
          },
          {
            kind: "code",
            id: "annotations-examples-editor-react",
            language: "tsx",
            code: `"use client";

import { useState } from "react";
import type { Annotation } from "@reuse-sh/annotations";
import { serializeAnnotations } from "@reuse-sh/annotations";
import { AnnotationEditor } from "@reuse-sh/annotations/react";

export function ProofEditor() {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  return <>
    <AnnotationEditor src="/images/proof.jpg" alt="Print proof" width={1200} height={900} annotations={annotations} onChange={setAnnotations} />
    <output>{serializeAnnotations(annotations)}</output>
  </>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The React wrapper includes tool buttons, label editing, undo and redo. Arrow keys move a selected mark, Delete removes it, and Escape cancels. Persist serializeAnnotations output at your application save boundary.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "The editor is controlled. Keep its annotations in application state and accept every onChange update. Saving is a separate application action, so drawing does not silently write to a server.",
          },
          {
            kind: "code",
            id: "annotations-examples-editor-markup",
            language: "html",
            code: `<section id="editor" aria-label="Edit proof">
  <div id="review-image"><img src="/images/proof.jpg" alt="Print proof" width="1200" height="900" /></div>
</section>
<button id="marker-tool" type="button" hidden>Add marker</button>
<output id="annotation-json"></output>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "annotations-examples-editor-css",
            language: "css",
            code: '@import "@reuse-sh/annotations/styles.css";',
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "annotations-examples-editor-initialize",
            language: "javascript",
            code: `import { createAnnotatedImage, createAnnotationEditor, serializeAnnotations } from "@reuse-sh/annotations";

const image = createAnnotatedImage(document.querySelector("#review-image"), {
  src: "/images/proof.jpg", alt: "Print proof", width: 1200, height: 900, annotations: [],
});
const output = document.querySelector("#annotation-json");
const editor = createAnnotationEditor(document.querySelector("#editor"), {
  annotations: [],
  onChange: (annotations) => {
    image.update({ src: "/images/proof.jpg", alt: "Print proof", width: 1200, height: 900, annotations });
    output.textContent = serializeAnnotations(annotations);
  },
});
const tool = document.querySelector("#marker-tool");
const chooseMarker = () => editor.setTool("marker");
tool.addEventListener("click", chooseMarker);
tool.hidden = false;`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The snippet adds a marker-tool button. createAnnotationEditor exposes setTool, undo and redo so the host can provide its own controls. Arrow keys move a selected mark, Delete removes it, and Escape cancels. Persist serializeAnnotations output at your application save boundary.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "annotations-examples-editor-cleanup",
            language: "javascript",
            code: `tool.removeEventListener("click", chooseMarker);
tool.hidden = true;
editor.destroy();
image.destroy();`,
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "annotations/guides/data-format": {
    react: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Use the versioned document at storage and network boundaries. parseAnnotations rejects unsupported versions and malformed top-level input; it drops invalid marks and clamps valid coordinates to the image.",
          },
          {
            kind: "code",
            id: "annotations-format",
            language: "javascript",
            code: `import { parseAnnotations, serializeAnnotations, annotationsToHtml } from "@reuse-sh/annotations";

const annotations = parseAnnotations({
  version: 1,
  annotations: [{ kind: "marker", point: [25, 60], text: "Check <strong>contrast</strong>." }],
});
const json = serializeAnnotations(annotations);
const html = annotationsToHtml(annotations);`,
            role: "usage",
          },
        ],
      },
      {
        title: "Choose coordinates",
        blocks: [
          {
            kind: "prose",
            text: "area and spotlight use box [left, top, width, height]. arrow and line use line [x1, y1, x2, y2]. pointer and marker use point [x, y]. Pointer adds label and side; marker adds text. Every coordinate is a percentage. Marker text permits strong, em and code; other markup is escaped or removed during parsing.",
          },
        ],
      },
      {
        title: "Handle invalid input",
        blocks: [
          {
            kind: "prose",
            text: "Catch JSON syntax, shape and version errors where the document enters your application. Show an import error and keep the current document rather than overwriting it with an empty list. annotationsToHtml produces a data-annotations list; annotationsFromHtml reads that list back.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Use the versioned document at storage and network boundaries. parseAnnotations rejects unsupported versions and malformed top-level input; it drops invalid marks and clamps valid coordinates to the image.",
          },
          {
            kind: "code",
            id: "annotations-format",
            language: "javascript",
            code: `import { parseAnnotations, serializeAnnotations, annotationsToHtml } from "@reuse-sh/annotations";

const annotations = parseAnnotations({
  version: 1,
  annotations: [{ kind: "marker", point: [25, 60], text: "Check <strong>contrast</strong>." }],
});
const json = serializeAnnotations(annotations);
const html = annotationsToHtml(annotations);`,
            role: "usage",
          },
        ],
      },
      {
        title: "Choose coordinates",
        blocks: [
          {
            kind: "prose",
            text: "area and spotlight use box [left, top, width, height]. arrow and line use line [x1, y1, x2, y2]. pointer and marker use point [x, y]. Pointer adds label and side; marker adds text. Every coordinate is a percentage. Marker text permits strong, em and code; other markup is escaped or removed during parsing.",
          },
        ],
      },
      {
        title: "Handle invalid input",
        blocks: [
          {
            kind: "prose",
            text: "Catch JSON syntax, shape and version errors where the document enters your application. Show an import error and keep the current document rather than overwriting it with an empty list. annotationsToHtml produces a data-annotations list; annotationsFromHtml reads that list back.",
          },
        ],
      },
    ],
  },
  "avatars/getting-started": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "avatars-getting-started-package-styles",
            language: "css",
            code: '@import "@reuse-sh/avatars/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Render a name, optional photo and meaningful badge label. The component keeps initials underneath the photo and enhances badge cutouts after mounting.",
          },
          {
            kind: "code",
            id: "avatars-getting-started-react",
            language: "tsx",
            code: `import { Avatar } from "@reuse-sh/avatars/react";

export function Person() {
  return <Avatar name="Alex Morgan" src="/images/alex.jpg" badge={{ type: "dot", label: "Available" }} />;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The badge label joins the accessible name. The image has empty alt because the avatar already names the person. Initials remain if the photo fails; without JavaScript the markup still shows the person and status. The React wrapper owns cleanup.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Render a name, optional photo and meaningful badge label. The component keeps initials underneath the photo and enhances badge cutouts after mounting.",
          },
          {
            kind: "code",
            id: "avatars-getting-started-markup",
            language: "html",
            code: `<span id="person" class="re-avatar" data-re-avatar role="img" aria-label="Alex Morgan, Available">
  <span class="re-avatar-face" data-re-avatar-face aria-hidden="true">AM<img class="re-avatar-image" src="/images/alex.jpg" alt="" /></span>
  <span class="re-avatar-badge" data-re-avatar-badge="dot" aria-hidden="true"></span>
</span>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "avatars-getting-started-css",
            language: "css",
            code: '@import "@reuse-sh/avatars/styles.css";',
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "avatars-getting-started-initialize",
            language: "javascript",
            code: `import { enhanceAvatar } from "@reuse-sh/avatars";

const avatar = enhanceAvatar(document.querySelector("#person"));`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The badge label joins the accessible name. The image has empty alt because the avatar already names the person. Initials remain if the photo fails; without JavaScript the markup still shows the person and status.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "avatars-getting-started-cleanup",
            language: "javascript",
            code: "avatar.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "avatars/examples/team": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "avatars-examples-team-package-styles",
            language: "css",
            code: '@import "@reuse-sh/avatars/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Put each avatar beside the visible member name. A status dot communicates availability visually and its label adds the same information to the accessible name.",
          },
          {
            kind: "code",
            id: "avatars-examples-team-react",
            language: "tsx",
            code: `import { Avatar } from "@reuse-sh/avatars/react";

export function TeamMember() {
  return <div className="flex items-center gap-3">
    <Avatar name="Alex Morgan" src="/images/alex.jpg" badge={{ type: "dot", label: "Available" }} />
    <span>Alex Morgan</span>
  </div>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Use badge labels such as Available or Away rather than relying on color. Cutouts reveal the actual surrounding background, so the row can change surface color without repainting a matching ring.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "Put each avatar beside the visible member name. A status dot communicates availability visually and its label adds the same information to the accessible name.",
          },
          {
            kind: "code",
            id: "avatars-examples-team-markup",
            language: "html",
            code: `<span id="person" class="re-avatar" data-re-avatar role="img" aria-label="Alex Morgan, Available">
  <span class="re-avatar-face" data-re-avatar-face aria-hidden="true">AM<img class="re-avatar-image" src="/images/alex.jpg" alt="" /></span>
  <span class="re-avatar-badge" data-re-avatar-badge="dot" aria-hidden="true"></span>
</span>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "avatars-examples-team-css",
            language: "css",
            code: `@import "@reuse-sh/avatars/styles.css";

#person { --re-avatar-status-color: #288c5d; }`,
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "avatars-examples-team-initialize",
            language: "javascript",
            code: `import { enhanceAvatar } from "@reuse-sh/avatars";

const avatar = enhanceAvatar(document.querySelector("#person"));`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "Use badge labels such as Available or Away rather than relying on color. Cutouts reveal the actual surrounding background, so the row can change surface color without repainting a matching ring.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "avatars-examples-team-cleanup",
            language: "javascript",
            code: "avatar.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
  "avatars/examples/stack": {
    react: [
      {
        title: "Package styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once in your main CSS. The components layer lets Tailwind utilities adapt its presentation.",
          },
          {
            kind: "code",
            id: "avatars-examples-stack-package-styles",
            language: "css",
            code: '@import "@reuse-sh/avatars/styles.css" layer(components);',
            role: "setup",
          },
        ],
      },
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "AvatarGroup overlaps real avatar elements and cuts each visible edge around the next avatar. End the group with a named count badge when additional people are omitted.",
          },
          {
            kind: "code",
            id: "avatars-examples-stack-react",
            language: "tsx",
            code: `import { Avatar, AvatarGroup } from "@reuse-sh/avatars/react";

export function Participants() {
  return <AvatarGroup overlap={12} clearance={2} aria-label="Project participants">
    <Avatar name="Alex Morgan" src="/images/alex.jpg" />
    <Avatar name="Sam Lee" badge={{ type: "count", count: 12, label: "12 more participants" }} />
  </AvatarGroup>;
}`,
            role: "usage",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The group enhances its avatars, including badges. Multi-digit counts receive a measured capsule cutout. Keep full participant names available in the surrounding application rather than hiding essential information in a hover-only popup.",
          },
        ],
      },
    ],
    html: [
      {
        title: "Usage",
        blocks: [
          {
            kind: "prose",
            text: "createAvatarGroup overlaps real avatar elements and cuts each visible edge around the next avatar. End the group with a named count badge when additional people are omitted.",
          },
          {
            kind: "code",
            id: "avatars-examples-stack-markup",
            language: "html",
            code: `<span id="participants" class="re-avatar-group" aria-label="Project participants">
  <span class="re-avatar" data-re-avatar role="img" aria-label="Alex Morgan"><span class="re-avatar-face" data-re-avatar-face aria-hidden="true">AM</span></span>
  <span class="re-avatar" data-re-avatar role="img" aria-label="Sam Lee, 12 more participants"><span class="re-avatar-face" data-re-avatar-face aria-hidden="true">SL</span><span class="re-avatar-badge" data-re-avatar-badge="count" aria-hidden="true">12</span></span>
</span>`,
            role: "usage",
          },
        ],
      },
      {
        title: "Styles",
        blocks: [
          {
            kind: "prose",
            text: "Import the package stylesheet once. Keep application layout styles scoped to this integration.",
          },
          {
            kind: "code",
            id: "avatars-examples-stack-css",
            language: "css",
            code: '@import "@reuse-sh/avatars/styles.css";',
            role: "usage",
          },
        ],
      },
      {
        title: "Initialize",
        blocks: [
          {
            kind: "prose",
            text: "Run this after the markup exists. Keep the returned controller for the lifetime of this content.",
          },
          {
            kind: "code",
            id: "avatars-examples-stack-initialize",
            language: "javascript",
            code: `import { createAvatarGroup } from "@reuse-sh/avatars";

const group = createAvatarGroup(document.querySelector("#participants"), { overlap: 12, clearance: 2 });`,
            role: "setup",
          },
        ],
      },
      {
        title: "Integration",
        blocks: [
          {
            kind: "prose",
            text: "The group enhances its avatars, including badges. Multi-digit counts receive a measured capsule cutout. Keep full participant names available in the surrounding application rather than hiding essential information in a hover-only popup.",
          },
        ],
      },
      {
        title: "Cleanup",
        blocks: [
          {
            kind: "prose",
            text: "Run this when the view is removed, before mounting another controller on the same element.",
          },
          {
            kind: "code",
            id: "avatars-examples-stack-cleanup",
            language: "javascript",
            code: "group.destroy();",
            role: "cleanup",
          },
        ],
      },
    ],
  },
};
