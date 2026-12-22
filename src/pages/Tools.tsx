/** Free tools directory, smart file drop and the individual tool landing pages. */
import { lazy, Suspense, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Calculator, GitCompareArrows, Grid3x3, HeartPulse, Search, Sparkles, Wrench, type LucideIcon } from "lucide-react";
import { SEO_TOOL_PAGES, type SeoToolPage, type ToolPageKey } from "../content/seo-tools";
import { RETIRED_TOOL_PAGES, TOOL_TARGETS } from "../content/tool-links";
import { handOffFile } from "../lib/handoff";
import { Link, navigate } from "../lib/router";
import { Intro } from "../site/MarketingLayout";
import { EmptyState, PageLoading } from "../ui/kit";

const SmartDropzone = lazy(() => import("../legacy/SmartDropzone"));

const LIVE_TOOLS = Object.values(SEO_TOOL_PAGES).filter((t) => !RETIRED_TOOL_PAGES.includes(t.slug));
const CATEGORIES = ["All", ...Array.from(new Set(LIVE_TOOLS.map((t) => t.category))).sort()];

const WORKSPACES: [LucideIcon, string, string, string][] = [
  [Sparkles, "Data cleaning", "Health check, cleaning rules, lead lists and converters.", "/data-cleaner"],
  [GitCompareArrows, "Reconciliation Hub", "Bank, client, mailing and file comparison workflows.", "/reconciliation-hub"],
  [Grid3x3, "Excel automation", "Group, subtotal and format reference-based workbooks.", "/excel-automation"],
  [Wrench, "Data Toolbox", "Functions, merge, de-duplicate, fuzzy match and more.", "/data-toolbox"],
  [HeartPulse, "Data health check", "Count duplicates, blanks and type problems.", "/health-check"],
  [Calculator, "Savings calculator", "Estimate what manual work costs.", "/savings-calculator"],
  [BookOpen, "Learn Excel", "Free course, formula cheat sheet and academy.", "/excel-learning"],
];

function smartTarget(id: string) {
  if (id === "bank") return "/data-cleaner#tool=bank";
  if (id === "cleaner") return "/data-cleaner#tool=leads";
  if (id === "converter") return "/data-cleaner#tool=converter";
  if (id === "formulas") return "/data-cleaner#tool=formulas";
  if (id === "reconciliation") return "/reconciliation-hub";
  return "/data-toolbox";
}

export default function ToolsDirectory() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LIVE_TOOLS.filter((tool) => (category === "All" || tool.category === category) && (!q || `${tool.cardTitle} ${tool.keyword} ${tool.category}`.toLowerCase().includes(q)));
  }, [query, category]);

  return (
    <>
      <Intro eyebrow="Free tools" title="Spreadsheet and data tools" text="Open a workspace, drop in a file, or pick a tool. Files are processed in your browser." />
      <div className="container-page space-y-12 py-12">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORKSPACES.map(([Icon, title, text, path]) => (
            <li key={path}>
              <Link to={path} className="card card-link block h-full p-4">
                <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
                <span className="mt-2 block font-semibold">{title}</span>
                <span className="mt-1 block text-sm text-ink-3">{text}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="ws-scope">
          <Suspense fallback={<PageLoading />}>
            <SmartDropzone
              onFile={(file, actions) => {
                handOffFile(file, actions.map((a) => a.id));
                navigate("/data-cleaner#tool=leads");
              }}
              onRecommendation={(r) => navigate(smartTarget(r.id))}
            />
          </Suspense>
        </div>

        <section aria-labelledby="directory-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="directory-heading" className="text-2xl font-bold">All tools</h2>
            <label className="relative w-full max-w-sm">
              <span className="sr-only">Search tools</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <input type="search" className="input !pl-9" placeholder="Search data and Excel tools" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {CATEGORIES.map((c) => (
              <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`btn btn-sm ${category === c ? "btn-primary" : "btn-secondary"}`}>
                {c}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-3" role="status">{filtered.length} tools</p>
          {filtered.length ? (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((tool) => (
                <li key={tool.slug}>
                  <Link to={`/${tool.slug}`} className="card card-link flex h-full flex-col p-4">
                    <span className="eyebrow">{tool.category}</span>
                    <span className="mt-2 text-base font-semibold">{tool.cardTitle}</span>
                    <span className="mt-1 line-clamp-3 flex-1 text-sm text-ink-3">{tool.description}</span>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-link">View tool<ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No tools match" text="Try a different word or category.">
              <button type="button" className="btn btn-secondary" onClick={() => { setQuery(""); setCategory("All"); }}>Clear search</button>
            </EmptyState>
          )}
        </section>
      </div>
    </>
  );
}

export function ToolPage({ slug }: { slug: ToolPageKey }) {
  const page: SeoToolPage = SEO_TOOL_PAGES[slug];
  const target = TOOL_TARGETS[slug] ?? "/tools";
  const related = LIVE_TOOLS.filter((t) => t.category === page.category && t.slug !== slug).slice(0, 4);
  return (
    <>
      <Intro eyebrow={page.category} title={page.h1} text={page.description}>
        <Link to={target} className="btn btn-primary btn-lg">Open the tool<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link to="/tools" className="btn btn-secondary btn-lg">All tools</Link>
      </Intro>
      <div className="container-page space-y-10 py-12">
        <section>
          <h2 className="text-2xl font-bold">{page.h2}</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {page.sections.map((section) => (
              <div key={section.h3} className="card card-pad">
                <h3 className="font-semibold">{section.h3}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{section.body}</p>
              </div>
            ))}
          </div>
        </section>
        {related.length ? (
          <section aria-labelledby="related-heading">
            <h2 id="related-heading" className="text-lg font-semibold">Related tools</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {related.map((t) => (
                <li key={t.slug}><Link to={`/${t.slug}`} className="btn btn-secondary btn-sm">{t.cardTitle}</Link></li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
