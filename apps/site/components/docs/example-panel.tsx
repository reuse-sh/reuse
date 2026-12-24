import { notFound } from "next/navigation";
import { examples } from "../../lib/example-registry";
import { Stage } from "./parts";

const unframed = [
  "carousel-controls",
  "loaders-figures",
  "shadows-scale",
  "gradients-easing-curves",
  "charts-start",
  "charts-number-cards",
  "charts-detailed-cards",
  "charts-usage",
  "charts-dashboard",
  "charts-trends",
  "charts-live",
  "charts-forecasts",
  "charts-stacks",
  "charts-breakdown",
  "charts-goals",
  "charts-calendar",
  "charts-funnel",
  "charts-spread",
  "charts-states",
  "charts-themes",
];
const edgeToEdge = [
  "lightbox-product",
  "lightbox-journal",
  "lightbox-chat",
  "carousel-product-gallery",
  "carousel-coverflow",
  "carousel-marquee",
  "carousel-stories",
];
const narrow = ["lightbox-chat", "carousel-stories"];
const stageClass: Record<string, string> = {
  "tooltip-shortcuts": "overflow-hidden p-0",
  "annotations-review-notes": "max-sm:p-4",
};

export function ExamplePanel({ id }: { id: string }) {
  const Component = examples[id];
  if (!Component) notFound();
  return (
    <section
      data-slot="example-preview"
      aria-label="Example"
      className={narrow.includes(id) ? "mx-auto w-full max-w-sm" : undefined}
      data-re-tooltip-scope={id.startsWith("tooltip-") ? "" : undefined}
    >
      {unframed.includes(id) ? (
        <Component />
      ) : (
        <Stage
          className={
            edgeToEdge.includes(id)
              ? "content-stretch gap-0 overflow-hidden rounded-panel p-0"
              : stageClass[id]
          }
        >
          <Component />
        </Stage>
      )}
    </section>
  );
}
