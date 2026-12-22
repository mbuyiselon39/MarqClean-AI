/** Site-wide and per-page search metadata. */
import { PLANS } from "./shared/plans";

const SITE_URL = "https://marqcleanai.vertexsg.co.za";
export { SITE_URL };

const TITLE = "MarqClean AI | Your Business Operations, Simplified";
const DESCRIPTION =
  "Clean messy data, reconcile transactions, automate repetitive work and report from one place. Built for South African businesses, with plans priced in rand.";
const OG_IMAGE = `${SITE_URL}/og-card.png`;

function upsertMeta(name: string, content: string, property = false) {
  const attr = property ? "property" : "name";
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

function setSchema(id: string, data: object | undefined) {
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!data) return el?.remove();
  if (!el) {
    el = document.createElement("script");
    el.id = id;
    el.type = "application/ld+json";
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

export type PageMeta = {
  title: string;
  description: string;
  /** Canonical path, for example "/pricing". */
  path: string;
  noindex?: boolean;
  keywords?: string;
  /** Extra structured data for this page only. */
  schema?: object;
};

export function setPageMeta({ title, description, path, noindex, keywords, schema }: PageMeta) {
  const url = `${SITE_URL}${path === "/" ? "/" : path}`;
  document.title = title;
  upsertMeta("description", description);
  upsertMeta("robots", noindex ? "noindex, nofollow" : "index, follow");
  if (keywords) upsertMeta("keywords", keywords);
  else document.head.querySelector('meta[name="keywords"]')?.remove();
  upsertMeta("og:title", title, true);
  upsertMeta("og:description", description, true);
  upsertMeta("og:type", "website", true);
  upsertMeta("og:url", url, true);
  upsertMeta("twitter:title", title);
  upsertMeta("twitter:description", description);
  upsertLink("canonical", url);
  // Page-specific schema written by other routes must not linger.
  setSchema("marqclean-learning-schema", undefined);
  setSchema("marqclean-cheat-schema", undefined);
  setSchema("marqclean-service-schema", schema);
}

/** Values that never change between pages. */
export function installBrandSeo() {
  upsertMeta("author", "Vertex Stream Technologies");
  upsertMeta("og:site_name", "MarqClean AI", true);
  upsertMeta("og:image", OG_IMAGE, true);
  upsertMeta("og:locale", "en_ZA", true);
  upsertMeta("twitter:card", "summary_large_image");
  upsertMeta("twitter:image", OG_IMAGE);
  setSchema("marqclean-schema", {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Vertex Stream Technologies", url: SITE_URL, logo: `${SITE_URL}/brand-logo.svg` },
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "MarqClean AI", url: SITE_URL, publisher: { "@id": `${SITE_URL}/#organization` }, inLanguage: "en-ZA" },
      {
        "@type": "SoftwareApplication",
        name: "MarqClean AI",
        url: SITE_URL,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description: DESCRIPTION,
        offers: PLANS.filter((plan) => plan.priceCents !== null).map((plan) => ({ "@type": "Offer", name: plan.name, price: (plan.priceCents! / 100).toFixed(2), priceCurrency: "ZAR" })),
        featureList: [
          "CSV and Excel data cleaning",
          "Duplicate detection and data health checks",
          "Bank, supplier and ledger reconciliation",
          "PDF bank statement conversion",
          "Excel templates with working formulas",
          "Projects, service desk, CRM and invoicing records",
          "Saved reports and dashboards",
          "Custom automation services",
        ],
      },
    ],
  });
}
export { TITLE as DEFAULT_TITLE, DESCRIPTION as DEFAULT_DESCRIPTION };
