import type { Library } from "@reuse-sh/catalog";
import type { Metadata } from "next";

export const siteUrl = "https://reuse.sh";
export const siteTitle = "Reuse · Interface parts for any stack";
export const siteDescription =
  "A lightbox, a carousel, tooltips, loaders and more, as plain browser modules with React wrappers and guides your coding agent can follow on any stack.";

/** Titles, description, canonical address and preview image of one page. */
export function pageMetadata({
  title,
  description,
  path,
  library,
}: {
  /** Without one, the page takes the site's own title. */
  title?: string;
  description: string;
  path: string;
  library?: Library;
}): Metadata {
  const socialTitle = title ? `${title} · Reuse` : siteTitle;
  const image = {
    url: library ? `/${library.slug}/og.png` : "/og.png",
    width: 1200,
    height: 630,
    alt: library ? `${library.name}. ${library.description}` : siteTitle,
  };
  return {
    title: title ?? { absolute: siteTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "Reuse",
      locale: "en_US",
      url: path,
      title: socialTitle,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
  };
}
