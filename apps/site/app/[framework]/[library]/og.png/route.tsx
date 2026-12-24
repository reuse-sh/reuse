import { findLibrary, libraries } from "@reuse-sh/catalog";
import { notFound } from "next/navigation";
import type { iconData } from "../../../../components/icons";
import { previewImage } from "../../../../lib/preview-image";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return libraries.map((library) => ({
    framework: "react",
    library: library.slug,
  }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ library: string }> },
) {
  const library = findLibrary((await params).library);
  if (!library) notFound();
  return previewImage({
    title: library.name,
    text: library.description,
    icon: library.slug as keyof typeof iconData,
  });
}
