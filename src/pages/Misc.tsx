/** Simple public pages: free tools with an intro, company and legal pages, and 404. */
import { useEffect } from "react";
import { Mail } from "lucide-react";
import { setPageMeta } from "../../seo";
import CleaningWorkbench from "../features/CleaningWorkbench";
import HealthCheck from "../features/HealthCheck";
import SavingsCalculator from "../features/SavingsCalculator";
import { CONTENT_PAGES, LEGAL_UPDATED, SUPPORT_EMAIL, type ContentPage as Content, type ContentPageKey } from "../content/legal";
import { Link } from "../lib/router";
import { Intro } from "../site/MarketingLayout";

export function DataCleanerPage() {
  return (
    <>
      <Intro eyebrow="Free tools" title="Data cleaner" text="Clean contact lists and spreadsheets, convert files, fix formulas and read bank statements. Files are processed in your browser." />
      <div className="container-page py-10">
        <CleaningWorkbench basePath="/data-cleaner" />
      </div>
    </>
  );
}

export function HealthCheckPage() {
  return (
    <>
      <Intro eyebrow="Free data health check" title="How healthy is your spreadsheet?" text="Count duplicates, missing values and inconsistent formats in a CSV or Excel file, and get a quality summary. The file stays on your device." />
      <div className="container-page max-w-4xl py-10">
        <HealthCheck />
      </div>
    </>
  );
}

export function SavingsCalculatorPage() {
  return (
    <>
      <Intro eyebrow="Savings calculator" title="What is manual data work costing you?" text="Estimate the hours and rand value you could recover each year by automating repetitive spreadsheet work." />
      <div className="container-page py-10">
        <SavingsCalculator />
        <p className="mt-6 text-sm text-ink-3">
          Want to check a real process? <Link className="text-link underline" to="/automation#enquiry">Send an automation enquiry</Link>.
        </p>
      </div>
    </>
  );
}

const LEGAL = new Set<ContentPageKey>(["privacy", "terms", "cookies", "accessibility"]);

export function ContentPage({ page }: { page: ContentPageKey }) {
  const content: Content = CONTENT_PAGES[page];
  useEffect(() => {
    setPageMeta({ title: `${content.title} | MarqClean AI`, description: content.description, path: `/${page}` });
  }, [page, content]);
  return (
    <>
      <Intro title={content.title} text={content.description}>
        {page === "contact" ? (
          <>
            <a className="btn btn-primary" href={`mailto:${SUPPORT_EMAIL}`}><Mail className="h-4 w-4" aria-hidden="true" />Email support</a>
            <Link className="btn btn-secondary" to="/automation#enquiry">Automation enquiry</Link>
          </>
        ) : null}
      </Intro>
      <article className="container-page max-w-3xl space-y-8 py-12">
        {LEGAL.has(page) ? <p className="text-sm text-ink-3">Last updated {LEGAL_UPDATED}</p> : null}
        {content.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-xl font-bold">{section.heading}</h2>
            <div className="mt-3 space-y-3 text-ink-2">
              {section.body.map((paragraph) => <p key={paragraph} className="leading-relaxed">{paragraph}</p>)}
            </div>
          </section>
        ))}
      </article>
    </>
  );
}

export function NotFoundPage() {
  useEffect(() => {
    setPageMeta({ title: "Page not found | MarqClean AI", description: "That page does not exist.", path: window.location.pathname, noindex: true });
  }, []);
  return (
    <div className="container-page py-24 text-center">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-3 text-3xl font-bold">We could not find that page</h1>
      <p className="lead mx-auto mt-3 max-w-md">The address may be mistyped, or the page may have moved.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link className="btn btn-primary" to="/">Home</Link>
        <Link className="btn btn-secondary" to="/tools">Free tools</Link>
      </div>
    </div>
  );
}
