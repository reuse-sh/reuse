import {
  docHref,
  docParams,
  findDocPage,
  findLibrary,
  getUsage,
  libraries,
} from "@reuse-sh/catalog";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { recipeId } from "../../lib/example-manifest";
import { type Framework, frameworkFrom, frameworks } from "../../lib/framework";
import { FrameworkOnly } from "../../lib/framework-context";
import { pageMetadata, siteUrl } from "../../lib/metadata";
import { searchDescriptions } from "../../lib/search-descriptions";
import { JsonLd } from "../json-ld";
import { SiteFrame } from "../site-frame";
import { ChartChooser } from "./chart-chooser";
import { DocActions } from "./doc-actions";
import { ExamplePanel } from "./example-panel";
import { FrameworkChooser } from "./framework-chooser";
import { GettingStarted } from "./getting-started";
import { LibraryFrame } from "./library-frame";
import { Install, Pager, PageTitle, Section } from "./parts";
import { docBody } from "./registry";
import { UsageContent } from "./usage-content";

export type DocParams = Promise<{
  framework: string;
  library: string;
  page?: string;
}>;

function resolve(slug: string, path: string) {
  const library = findLibrary(slug);
  const page = library && findDocPage(library, path);
  return library && page ? { library, page } : null;
}

const pathOf = async (params: DocParams, prefix: string) => {
  const values = await params;
  return {
    framework: frameworkFrom(values.framework),
    slug: values.library,
    path: prefix + (values.page ?? ""),
  };
};

export const libraryParams = () =>
  libraries.map((library) => ({ library: library.slug }));

/** Route parameters for the pages under a prefix such as "examples/". */
export const pageParams = (prefix: string) => () => docParams(prefix);

export async function docMetadata(
  params: DocParams,
  prefix: string,
): Promise<Metadata> {
  const { slug, path } = await pathOf(params, prefix);
  const found = resolve(slug, path);
  if (!found) return {};
  const { library, page } = found;
  const href = docHref(library, path);
  return pageMetadata({
    title: path ? `${page.title} · ${library.name}` : library.name,
    description: searchDescriptions[href] ?? page.lead,
    path: href,
    library,
  });
}

export async function DocRoute({
  params,
  prefix,
}: {
  params: DocParams;
  prefix: string;
}) {
  const { framework, slug, path } = await pathOf(params, prefix);
  const found = resolve(slug, path);
  if (!found) notFound();
  const pathname = docHref(found.library, path);
  const id = recipeId(slug, path || "getting-started");
  const example = id ? <ExamplePanel id={id} /> : null;
  // Both variants render, so the framework chooser swaps them without remounting the example.
  const byFramework = (render: (framework: Framework) => ReactNode) =>
    frameworks.map((option) => (
      <FrameworkOnly key={option} value={option}>
        {render(option)}
      </FrameworkOnly>
    ));
  const body =
    path === "getting-started" ? (
      byFramework((option) => (
        <GettingStarted library={found.library} framework={option} />
      ))
    ) : path === "guides/choosing" ? (
      // The agent guide has this page as text. Here each question shows its chart.
      <ChartChooser library={found.library} />
    ) : path && getUsage(slug, path, "react") ? (
      <>
        {path.startsWith("examples/") || path.startsWith("guides/")
          ? example
          : null}
        {path.startsWith("examples/") ? (
          <Section title="Install">
            <Install library={found.library} />
          </Section>
        ) : null}
        {byFramework((option) => (
          <UsageContent sections={getUsage(slug, path, option) ?? []} />
        ))}
      </>
    ) : (
      docBody(found.library, path, path === "" ? example : undefined)
    );
  const breadcrumbs = path && {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      [found.library.name, docHref(found.library, "")],
      [found.page.title, pathname],
    ].map(([name, href], index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: siteUrl + href,
    })),
  };
  return (
    <SiteFrame framework={framework} layout="docs">
      {breadcrumbs ? <JsonLd data={breadcrumbs} /> : null}
      <LibraryFrame
        slug={slug}
        before={<FrameworkChooser pathname={pathname} />}
      >
        <PageTitle
          title={path ? found.page.title : found.library.name}
          lead={found.page.lead}
        >
          <DocActions library={found.library} path={path} />
        </PageTitle>
        <article className="space-y-10" data-slot="doc-content">
          {body}
        </article>
        <Pager library={found.library} path={path} />
      </LibraryFrame>
    </SiteFrame>
  );
}
