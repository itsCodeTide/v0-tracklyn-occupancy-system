import { notFound } from "next/navigation";
import { SitePage } from "@/components/site-page";
import { sitePages } from "@/lib/app-data";

const staticSlugs = Object.keys(sitePages);

export function generateStaticParams() {
  return staticSlugs.map((slug) => ({ slug }));
}

export default async function MarketingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const content = sitePages[slug];

  if (!content) {
    notFound();
  }

  return <SitePage content={content} />;
}
