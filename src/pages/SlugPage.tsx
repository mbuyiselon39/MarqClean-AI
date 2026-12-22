/** Single-segment addresses: tool landing pages and services, plus solutions. */
import { useEffect } from "react";
import { setPageMeta } from "../../seo";
import { SEO_TOOL_PAGES, type ToolPageKey } from "../content/seo-tools";
import { solutionBySlug } from "../content/solutions";
import { getServicePageData, SERVICE_SLUGS } from "../content/services";
import { NotFoundPage } from "./Misc";
import ServicesPage from "./Services";
import SolutionPage from "./SolutionPage";
import { ToolPage } from "./Tools";

const PRODUCT = "MarqClean AI";

const isToolSlug = (slug: string): slug is ToolPageKey => Object.prototype.hasOwnProperty.call(SEO_TOOL_PAGES, slug);
const isServiceSlug = (slug: string) => slug === "services" || (SERVICE_SLUGS as readonly string[]).includes(slug);

export default function SlugPage({ slug: raw }: { slug: string }) {
  const slug = raw.toLowerCase();
  const tool = isToolSlug(slug) ? SEO_TOOL_PAGES[slug] : null;
  const service = !tool && isServiceSlug(slug) ? getServicePageData(slug) : null;

  useEffect(() => {
    if (tool) {
      setPageMeta({ title: tool.title, description: tool.description, path: `/${slug}`, keywords: `${tool.keyword}, data cleaning, Excel, CSV` });
    } else if (service) {
      setPageMeta({
        title: service.title,
        description: service.description,
        path: `/${slug}`,
        keywords: service.keyword,
        schema: {
          "@context": "https://schema.org",
          "@type": slug === "services" ? "CollectionPage" : "Service",
          name: service.title.replace(` | ${PRODUCT}`, ""),
          description: service.description,
          url: `https://marqcleanai.vertexsg.co.za/${slug}`,
          provider: { "@type": "Organization", name: "Vertex Stream Technologies", url: "https://marqcleanai.vertexsg.co.za" },
          areaServed: "ZA",
        },
      });
    } else {
      setPageMeta({ title: `Page not found | ${PRODUCT}`, description: "That page does not exist.", path: `/${slug}`, noindex: true });
    }
  }, [slug, tool, service?.title, service?.description, service?.keyword]); // eslint-disable-line react-hooks/exhaustive-deps

  if (tool) return <ToolPage slug={slug as ToolPageKey} />;
  if (service) return <ServicesPage slug={slug} />;
  return <NotFoundPage />;
}

export function SolutionRoute({ slug }: { slug: string }) {
  const solution = solutionBySlug(slug);
  useEffect(() => {
    if (solution) setPageMeta({ title: solution.seoTitle, description: solution.description, path: `/solutions/${slug}` });
    else setPageMeta({ title: `Page not found | ${PRODUCT}`, description: "That page does not exist.", path: `/solutions/${slug}`, noindex: true });
  }, [solution, slug]);
  return solution ? <SolutionPage solution={solution} /> : <NotFoundPage />;
}
