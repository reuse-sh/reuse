import { previewImage } from "../../lib/preview-image";

export const dynamic = "force-static";

export function GET() {
  return previewImage({
    title: "Parts you stop writing twice",
    text: "A lightbox, a carousel, tooltips, loaders and more, for any stack and for your coding agent.",
  });
}
