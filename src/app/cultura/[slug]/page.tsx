import type { Metadata } from "next";
import { getArticle, getArticleSlugs } from "@/lib/content";
import { Article, articleMetadata } from "@/components/Article";
import { Reportaje } from "@/components/Reportaje";
import { ReportajeCoria } from "@/components/ReportajeCoria";
import { ReportajeLectura } from "@/components/ReportajeLectura";

const PILLAR = "cultura";

export function generateStaticParams() {
  return getArticleSlugs(PILLAR).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return await articleMetadata(PILLAR, slug);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticle(PILLAR, slug);
  if (article?.meta.formato === "lectura") return <ReportajeLectura pillar={PILLAR} slug={slug} />;
  if (article?.meta.formato === "reportaje" && slug === "coria-del-rio-japon") return <ReportajeCoria pillar={PILLAR} slug={slug} />;
  if (article?.meta.formato === "reportaje") return <Reportaje pillar={PILLAR} slug={slug} />;
  // El BreadcrumbList JSON-LD lo emite <Breadcrumbs> dentro de <Article>.
  return <Article pillar={PILLAR} slug={slug} />;
}
